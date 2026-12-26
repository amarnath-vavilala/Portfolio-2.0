import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  BookMarked,
  ExternalLink,
  GitFork,
  Github,
  Loader2,
  RefreshCw,
  Star,
  Users,
} from 'lucide-react';
import { PORTFOLIO_CONFIG } from '../../data/portfolioConfig';
import { isConfiguredValue, isValidHttpUrl } from '../../utils/configHelpers';

type GitHubUser = {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
  bio: string | null;
  public_repos: number;
  followers: number;
  following: number;
};

type GitHubRepo = {
  id: number;
  name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  fork: boolean;
  updated_at: string;
};

type LanguageStat = {
  language: string;
  count: number;
  percentage: number;
};

type CachedGitHubPayload = {
  timestamp: number;
  user: GitHubUser | null;
  repos: GitHubRepo[];
  languages: LanguageStat[];
  repoWarning: string | null;
};

const CACHE_TTL_MS = 10 * 60 * 1000;

function computeLanguageStats(repos: GitHubRepo[]): LanguageStat[] {
  const counts = new Map<string, number>();
  repos.forEach((repo) => {
    if (repo.language) {
      counts.set(repo.language, (counts.get(repo.language) ?? 0) + 1);
    }
  });

  const total = Array.from(counts.values()).reduce((sum, n) => sum + n, 0);
  if (total === 0) return [];

  const top = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const topTotal = top.reduce((sum, [, count]) => sum + count, 0);
  const raw = top.map(([language, count]) => ({
    language,
    count,
    exact: (count / topTotal) * 100,
    percentage: Math.floor((count / topTotal) * 100),
  }));

  let remainder = 100 - raw.reduce((sum, item) => sum + item.percentage, 0);
  const byFraction = [...raw].sort((a, b) => (b.exact - b.percentage) - (a.exact - a.percentage));
  for (let i = 0; i < byFraction.length && remainder > 0; i++) {
    byFraction[i].percentage += 1;
    remainder -= 1;
  }

  return raw.map(({ language, count, percentage }) => ({ language, count, percentage }));
}

function getRateLimitMessage(response: Response): string | null {
  if (response.status !== 403 && response.status !== 429) return null;
  const remaining = response.headers.get('X-RateLimit-Remaining');
  if (remaining !== '0' && response.status !== 429) return null;

  const resetHeader = response.headers.get('X-RateLimit-Reset');
  if (resetHeader) {
    const resetMs = Number(resetHeader) * 1000;
    if (Number.isFinite(resetMs)) {
      const formatted = new Date(resetMs).toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
      });
      return `GitHub API rate limit reached. Try again around ${formatted}.`;
    }
  }
  return 'GitHub API rate limit reached. Please try again in a few minutes.';
}

function readCache(key: string): CachedGitHubPayload | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedGitHubPayload;
    if (Date.now() - parsed.timestamp > CACHE_TTL_MS) {
      sessionStorage.removeItem(key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(key: string, payload: CachedGitHubPayload): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

const LANGUAGE_BAR_COLORS = [
  'bg-blue-500',
  'bg-cyan-400',
  'bg-purple-500',
  'bg-indigo-400',
  'bg-emerald-400',
  'bg-slate-400',
];

export function GitHubSection() {
  const { githubUsername, githubUrl } = PORTFOLIO_CONFIG.profile;
  const isUsernameConfigured = isConfiguredValue(githubUsername);
  const profileLink = isValidHttpUrl(githubUrl)
    ? githubUrl
    : isUsernameConfigured
      ? `https://github.com/${encodeURIComponent(githubUsername)}`
      : '';
  const cacheKey = `portfolio_gh_v1_${githubUsername.toLowerCase()}`;

  const [user, setUser] = useState<GitHubUser | null>(null);
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [languages, setLanguages] = useState<LanguageStat[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [repoWarning, setRepoWarning] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const handleRefresh = useCallback(() => {
    try {
      sessionStorage.removeItem(cacheKey);
    } catch {
      // Ignore storage errors
    }
    setRefreshTick((prev) => prev + 1);
  }, [cacheKey]);

  useEffect(() => {
    if (!isUsernameConfigured) return;

    if (refreshTick === 0) {
      const cached = readCache(cacheKey);
      if (cached) {
        setUser(cached.user);
        setRepos(cached.repos);
        setLanguages(cached.languages);
        setRepoWarning(cached.repoWarning);
        setError(null);
        setLoading(false);
        return;
      }
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setRepoWarning(null);

    const headers: HeadersInit = {
      Accept: 'application/vnd.github+json',
    };

    const fetchGitHubData = async () => {
      try {
        const [userRes, reposRes] = await Promise.all([
          fetch(`https://api.github.com/users/${encodeURIComponent(githubUsername)}`, {
            signal: controller.signal,
            headers,
          }),
          fetch(
            `https://api.github.com/users/${encodeURIComponent(githubUsername)}/repos?sort=updated&per_page=30`,
            { signal: controller.signal, headers },
          ),
        ]);

        let nextUser: GitHubUser | null = null;
        let nextRepos: GitHubRepo[] = [];
        let nextLanguages: LanguageStat[] = [];
        let nextWarning: string | null = null;

        if (!userRes.ok) {
          const rateMsg = getRateLimitMessage(userRes);
          if (rateMsg) {
            throw new Error(rateMsg);
          }
          if (userRes.status === 404) {
            throw new Error(`GitHub user "@${githubUsername}" was not found.`);
          }
          throw new Error(`Unable to load GitHub profile (HTTP ${userRes.status}).`);
        }

        nextUser = (await userRes.json()) as GitHubUser;

        if (!reposRes.ok) {
          const rateMsg = getRateLimitMessage(reposRes);
          nextWarning = rateMsg ?? `Repository list is temporarily unavailable (HTTP ${reposRes.status}).`;
        } else {
          const repoData = (await reposRes.json()) as GitHubRepo[];
          const ownRepos = Array.isArray(repoData) ? repoData.filter((r) => !r.fork) : [];
          nextRepos = ownRepos.slice(0, 6);
          nextLanguages = computeLanguageStats(ownRepos);
        }

        if (controller.signal.aborted) return;

        setUser(nextUser);
        setRepos(nextRepos);
        setLanguages(nextLanguages);
        setRepoWarning(nextWarning);

        if (!nextWarning) {
          writeCache(cacheKey, {
            timestamp: Date.now(),
            user: nextUser,
            repos: nextRepos,
            languages: nextLanguages,
            repoWarning: null,
          });
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setUser(null);
          setRepos([]);
          setLanguages([]);
          setRepoWarning(null);
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to fetch GitHub profile data right now.',
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void fetchGitHubData();
    return () => controller.abort();
  }, [githubUsername, isUsernameConfigured, cacheKey, refreshTick]);

  return (
    <section
      id="github"
      aria-labelledby="github-showcase-heading"
      className="relative py-20 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto scroll-mt-24"
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.5 }}
        className="mb-10 flex flex-wrap items-end justify-between gap-4"
      >
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-400/20 text-xs font-mono uppercase tracking-widest text-cyan-300 mb-4">
            <Github className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Open Source &amp; Code</span>
          </div>
          <h2
            id="github-showcase-heading"
            className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-50"
          >
            GitHub Activity &amp; Repositories
          </h2>
          <p className="mt-3 text-base text-slate-400">
            Live public repositories and language distribution fetched directly from GitHub.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isUsernameConfigured && (
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              aria-label="Refresh GitHub data"
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl glass-panel glass-panel-hover text-sm font-medium text-slate-200 disabled:opacity-60 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <RefreshCw
                className={`w-4 h-4 text-cyan-300 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          )}

          {profileLink && (
            <a
              href={profileLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl glass-panel glass-panel-hover text-sm font-medium text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <Github className="w-4 h-4 text-cyan-300" aria-hidden="true" />
              <span>View GitHub Profile</span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            </a>
          )}
        </div>
      </motion.div>

      <div aria-live="polite">
        {!isUsernameConfigured ? (
          <div className="glass-panel rounded-2xl p-6 sm:p-8 border border-blue-400/20">
            <p className="text-sm text-slate-300">
              GitHub profile showcase is currently unavailable.
            </p>
          </div>
        ) : loading ? (
          <div className="glass-panel rounded-2xl p-10 flex items-center justify-center gap-3 text-slate-300">
            <Loader2 className="w-5 h-5 animate-spin text-cyan-400" aria-hidden="true" />
            <span className="text-sm font-mono">
              Fetching public GitHub data for @{githubUsername}...
            </span>
          </div>
        ) : error ? (
          <div className="glass-panel rounded-2xl p-6 border border-red-400/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-red-200">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-sm space-y-1">
                <p className="font-medium">Could not load GitHub data</p>
                <p className="text-slate-300">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs sm:text-sm font-medium text-slate-100 hover:border-cyan-400/50 cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Profile Summary & Language Distribution */}
            {user && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 glass-panel rounded-2xl p-6 flex items-center gap-4">
                  {isValidHttpUrl(user.avatar_url) && (
                    <img
                      src={user.avatar_url}
                      alt={`${user.name || user.login} GitHub avatar`}
                      loading="lazy"
                      className="w-16 h-16 rounded-2xl border border-blue-400/30 object-cover shrink-0"
                    />
                  )}
                  <div className="space-y-1.5 min-w-0">
                    <h3 className="font-display text-lg font-semibold text-white truncate">
                      {user.name || user.login}
                    </h3>
                    <p className="text-xs font-mono text-cyan-300">@{user.login}</p>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300 pt-1">
                      <span className="inline-flex items-center gap-1">
                        <BookMarked className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
                        {user.public_repos} repos
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-purple-400" aria-hidden="true" />
                        {user.followers} followers
                      </span>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-7 glass-panel rounded-2xl p-6 space-y-3">
                  <h4 className="text-xs font-mono uppercase tracking-wider text-slate-400">
                    Language Distribution (Recent Public Repositories)
                  </h4>
                  {languages.length > 0 ? (
                    <div className="space-y-2.5">
                      <div
                        className="flex h-2.5 w-full rounded-full overflow-hidden bg-slate-900"
                        role="img"
                        aria-label={`Language breakdown: ${languages.map((l) => `${l.language} ${l.percentage}%`).join(', ')}`}
                      >
                        {languages.map((lang, idx) => (
                          <div
                            key={lang.language}
                            style={{ width: `${lang.percentage}%` }}
                            className={LANGUAGE_BAR_COLORS[idx % LANGUAGE_BAR_COLORS.length]}
                            title={`${lang.language}: ${lang.percentage}%`}
                          />
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-300 font-mono">
                        {languages.map((lang, idx) => (
                          <span key={lang.language} className="inline-flex items-center gap-1.5">
                            <span
                              aria-hidden="true"
                              className={`w-2 h-2 rounded-full ${LANGUAGE_BAR_COLORS[idx % LANGUAGE_BAR_COLORS.length]}`}
                            />
                            <span>{lang.language}</span>
                            <span className="text-slate-500">{lang.percentage}%</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400">
                      {repoWarning
                        ? 'Language breakdown unavailable while repositories cannot be loaded.'
                        : 'No language metadata available yet.'}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Partial failure notice for repos */}
            {repoWarning && (
              <div className="glass-panel rounded-2xl p-4 border border-amber-400/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-200 text-sm">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{repoWarning}</span>
                </div>
                <button
                  type="button"
                  onClick={handleRefresh}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 hover:border-cyan-400/50 cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              </div>
            )}

            {/* Repository Grid */}
            {repos.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {repos.map((repo) => {
                  const safeUrl = isValidHttpUrl(repo.html_url) ? repo.html_url : profileLink;
                  return (
                    <a
                      key={repo.id}
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="glass-panel glass-panel-hover rounded-2xl p-5 flex flex-col justify-between space-y-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-display font-semibold text-white truncate">
                            {repo.name}
                          </h4>
                          <ExternalLink className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                        </div>
                        <p className="text-xs sm:text-sm text-slate-400 line-clamp-2">
                          {repo.description || 'No description provided.'}
                        </p>
                      </div>
                      <div className="flex items-center justify-between text-xs font-mono text-slate-400 pt-2 border-t border-slate-800/80">
                        <span>{repo.language || 'Code'}</span>
                        <div className="flex items-center gap-3">
                          <span className="inline-flex items-center gap-1" aria-label={`${repo.stargazers_count} stars`}>
                            <Star className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                            {repo.stargazers_count}
                          </span>
                          <span className="inline-flex items-center gap-1" aria-label={`${repo.forks_count} forks`}>
                            <GitFork className="w-3.5 h-3.5 text-blue-300" aria-hidden="true" />
                            {repo.forks_count}
                          </span>
                        </div>
                      </div>
                    </a>
                  );
                })}
              </div>
            ) : (
              !repoWarning &&
              user && (
                <div className="glass-panel rounded-2xl p-6 text-center text-sm text-slate-400">
                  No public non-fork repositories found for @{user.login}.
                </div>
              )
            )}
          </div>
        )}
      </div>
    </section>
  );
}

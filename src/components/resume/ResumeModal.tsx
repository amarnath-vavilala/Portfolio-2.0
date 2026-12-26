import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FileText, LayoutTemplate, Printer, SlidersHorizontal, X } from 'lucide-react';
import { ACHIEVEMENTS_DATA } from '../../data/achievementsData';
import { PORTFOLIO_CONFIG } from '../../data/portfolioConfig';
import { PROJECTS_DATA } from '../../data/projectsData';
import { SKILL_CATEGORIES } from '../../data/skillsData';
import { TIMELINE_DATA } from '../../data/timelineData';
import { isConfiguredValue, isValidEmail, isValidHttpUrl } from '../../utils/configHelpers';

type ResumeTemplateId = 'ats-classic' | 'modern-tech' | 'two-column';

type ResumeModalProps = {
  open: boolean;
  onClose: () => void;
};

const TEMPLATE_OPTIONS: {
  id: ResumeTemplateId;
  label: string;
  bestFor: string;
}[] = [
  {
    id: 'ats-classic',
    label: 'ATS Classic',
    bestFor: 'Online portals & strict ATS parsers',
  },
  {
    id: 'modern-tech',
    label: 'Modern Tech',
    bestFor: 'Startups, recruiters & AI/ML roles',
  },
  {
    id: 'two-column',
    label: 'Two-Column',
    bestFor: 'Career fairs & direct PDFs',
  },
];

export function ResumeModal({ open, onClose }: ResumeModalProps) {
  const { profile, about } = PORTFOLIO_CONFIG;
  const [template, setTemplate] = useState<ResumeTemplateId>('ats-classic');
  const [showCustomize, setShowCustomize] = useState(false);

  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Quick overrides for interview tailoring before printing to PDF
  const [targetHeadline, setTargetHeadline] = useState(profile.headline);
  const [contactEmail, setContactEmail] = useState(
    isConfiguredValue(profile.email) ? profile.email : '',
  );
  const [contactPhone, setContactPhone] = useState('');
  const [contactLocation, setContactLocation] = useState(
    isConfiguredValue(profile.location) ? profile.location : '',
  );
  const [institution, setInstitution] = useState(
    isConfiguredValue(about.education.institution) ? about.education.institution : '',
  );
  const [gradPeriod, setGradPeriod] = useState(
    isConfiguredValue(about.education.period) ? about.education.period : '',
  );
  const defaultInternship = TIMELINE_DATA.find((item) => item.type === 'internship');
  const [internshipOrg, setInternshipOrg] = useState(
    defaultInternship && !defaultInternship.isPlaceholder && isConfiguredValue(defaultInternship.organization)
      ? defaultInternship.organization
      : '',
  );

  useEffect(() => {
    if (!open) {
      if (lastTriggerRef.current) {
        lastTriggerRef.current.focus();
        lastTriggerRef.current = null;
      }
      return;
    }

    lastTriggerRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 30);

    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.offsetParent !== null);
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    const handleAfterPrint = () => {
      document.body.removeAttribute('data-printing-resume');
    };

    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('afterprint', handleAfterPrint);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      document.body.removeAttribute('data-printing-resume');
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, [open, onClose]);

  const handlePrint = () => {
    document.body.setAttribute('data-printing-resume', 'true');
    window.print();
    // Fallback cleanup in case a browser does not fire afterprint reliably
    window.setTimeout(() => {
      document.body.removeAttribute('data-printing-resume');
    }, 1000);
  };

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = -1;
    if (e.key === 'ArrowRight') {
      nextIndex = (index + 1) % TEMPLATE_OPTIONS.length;
    } else if (e.key === 'ArrowLeft') {
      nextIndex = (index - 1 + TEMPLATE_OPTIONS.length) % TEMPLATE_OPTIONS.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = TEMPLATE_OPTIONS.length - 1;
    }

    if (nextIndex >= 0) {
      e.preventDefault();
      setTemplate(TEMPLATE_OPTIONS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const hasGithub = isValidHttpUrl(profile.githubUrl);
  const hasLinkedin = isValidHttpUrl(profile.linkedinUrl);

  const githubDisplay = hasGithub ? `github.com/${profile.githubUsername}` : '';
  const linkedinDisplay = hasLinkedin
    ? profile.linkedinUrl.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
    : '';

  const contactEntries: { key: string; label: string; href?: string }[] = [
    ...(contactLocation.trim() ? [{ key: 'location', label: contactLocation.trim() }] : []),
    ...(contactEmail.trim()
      ? [
          {
            key: 'email',
            label: contactEmail.trim(),
            href: isValidEmail(contactEmail) ? `mailto:${contactEmail.trim()}` : undefined,
          },
        ]
      : []),
    ...(contactPhone.trim() ? [{ key: 'phone', label: contactPhone.trim() }] : []),
    ...(githubDisplay ? [{ key: 'github', label: githubDisplay, href: profile.githubUrl }] : []),
    ...(linkedinDisplay
      ? [{ key: 'linkedin', label: linkedinDisplay, href: profile.linkedinUrl }]
      : []),
  ];

  const verifiedAchievements = ACHIEVEMENTS_DATA.filter((item) => !item.isPlaceholder);

  // Exclude education & internship from sidebar highlights so the two-column template never duplicates them
  const timelineHighlights = TIMELINE_DATA.filter(
    (item) => !item.isPlaceholder && item.type !== 'education' && item.type !== 'internship',
  );

  const experienceItems = TIMELINE_DATA.filter((item) => item.type === 'internship').map((item) => {
    const customOrg = internshipOrg.trim();
    const resolvedOrg = isConfiguredValue(customOrg)
      ? customOrg
      : !item.isPlaceholder && isConfiguredValue(item.organization)
        ? item.organization
        : '';
    return {
      ...item,
      resolvedOrg,
    };
  });

  const hasUnfilledInternshipOrg = experienceItems.some((item) => !item.resolvedOrg);

  const modalNode = (
    <AnimatePresence>
      {open && (
        <motion.div
          data-resume-portal
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none' }}
          transition={{ duration: 0.18 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="resume-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-black/80 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            ref={dialogRef}
            data-resume-dialog
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 14 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-panel rounded-2xl max-w-5xl w-full max-h-[94vh] flex flex-col overflow-hidden border border-blue-400/25"
          >
            {/* Modal Toolbar (hidden when printing) */}
            <div className="print-hide flex flex-col gap-3 px-4 sm:px-5 py-3.5 border-b border-slate-800 bg-slate-950/90">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <FileText className="w-5 h-5 text-cyan-300 shrink-0" aria-hidden="true" />
                  <div>
                    <h2
                      id="resume-modal-title"
                      className="font-display text-base font-semibold text-white"
                    >
                      Interview-Ready Resume Builder
                    </h2>
                    <p className="text-xs text-slate-400">
                      Choose a template suited for your application, tailor details if needed, and save as PDF.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCustomize((prev) => !prev)}
                    aria-expanded={showCustomize}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                      showCustomize
                        ? 'bg-blue-500/20 border-blue-400/40 text-cyan-200'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tailor Details</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePrint}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <Printer className="w-4 h-4" aria-hidden="true" />
                    <span>Print / Save as PDF</span>
                  </button>

                  <button
                    ref={closeButtonRef}
                    type="button"
                    onClick={onClose}
                    aria-label="Close resume preview"
                    className="p-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 hover:text-white cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Template Selector */}
              <div
                className="flex flex-wrap items-center gap-2"
                role="tablist"
                aria-label="Resume template format"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-400 mr-1">
                  <LayoutTemplate className="w-3.5 h-3.5" aria-hidden="true" />
                  Format:
                </span>
                {TEMPLATE_OPTIONS.map((opt, idx) => {
                  const active = template === opt.id;
                  return (
                    <button
                      key={opt.id}
                      ref={(el) => {
                        tabRefs.current[idx] = el;
                      }}
                      id={`resume-tab-${opt.id}`}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-controls="printable-resume-sheet"
                      tabIndex={active ? 0 : -1}
                      onClick={() => setTemplate(opt.id)}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                      className={`px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer border focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                        active
                          ? 'bg-blue-500/20 border-blue-400/50 text-cyan-200 font-medium'
                          : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span className="hidden sm:inline text-[10px] text-slate-400 ml-1.5">
                        ({opt.bestFor})
                      </span>
                    </button>
                  );
                })}
              </div>

              {hasUnfilledInternshipOrg && !showCustomize && (
                <p className="text-[11px] text-amber-200/90 font-mono">
                  Tip: Open &ldquo;Tailor Details&rdquo; to add your internship organization name or phone number before exporting to PDF.
                </p>
              )}

              {/* Quick Tailor Panel */}
              {showCustomize && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-800/80">
                  <input
                    type="text"
                    value={targetHeadline}
                    onChange={(e) => setTargetHeadline(e.target.value)}
                    placeholder="Target Role / Headline"
                    aria-label="Target Role or Headline"
                    className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
                  />
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="Email address"
                    aria-label="Email for resume"
                    className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
                  />
                  <input
                    type="text"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="Phone (optional)"
                    aria-label="Phone number for resume"
                    className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
                  />
                  <input
                    type="text"
                    value={contactLocation}
                    onChange={(e) => setContactLocation(e.target.value)}
                    placeholder="City, Country"
                    aria-label="Location for resume"
                    className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
                  />
                  <input
                    type="text"
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    placeholder="University / College Name"
                    aria-label="University or College Name"
                    className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
                  />
                  <input
                    type="text"
                    value={gradPeriod}
                    onChange={(e) => setGradPeriod(e.target.value)}
                    placeholder="Graduation Period (e.g. 2024 – 2028)"
                    aria-label="Graduation Period"
                    className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
                  />
                  <input
                    type="text"
                    value={internshipOrg}
                    onChange={(e) => setInternshipOrg(e.target.value)}
                    placeholder="Research internship organization (optional)"
                    aria-label="Research internship organization name"
                    className="sm:col-span-3 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
                  />
                </div>
              )}
            </div>

            {/* Printable Resume Sheet */}
            <div data-resume-scroll className="overflow-y-auto p-4 sm:p-8 bg-slate-900/70">
              <div
                id="printable-resume-sheet"
                role="tabpanel"
                aria-labelledby={`resume-tab-${template}`}
                className="bg-white text-slate-900 rounded-xl shadow-2xl p-6 sm:p-9 max-w-[820px] mx-auto text-[12.5px] leading-[1.45]"
              >
                {/* ============================================================
                    TEMPLATE 1: ATS CLASSIC (Single-Column, Strict Parser Friendly)
                   ============================================================ */}
                {template === 'ats-classic' && (
                  <div className="space-y-4 font-sans">
                    <header className="text-center border-b border-slate-800 pb-3">
                      <h1 className="text-2xl font-bold tracking-tight text-slate-950 uppercase">
                        {profile.name}
                      </h1>
                      <p className="text-xs font-semibold text-slate-700 mt-0.5">
                        {targetHeadline}
                      </p>
                      {contactEntries.length > 0 && (
                        <p className="text-[11px] text-slate-700 mt-1.5">
                          {contactEntries.map((entry, idx) => (
                            <span key={entry.key}>
                              {idx > 0 && '  |  '}
                              {entry.href ? (
                                <a
                                  href={entry.href}
                                  target={entry.href.startsWith('http') ? '_blank' : undefined}
                                  rel={entry.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                                  className="hover:underline"
                                >
                                  {entry.label}
                                </a>
                              ) : (
                                entry.label
                              )}
                            </span>
                          ))}
                        </p>
                      )}
                    </header>

                    <section>
                      <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-950 border-b border-slate-400 pb-0.5 mb-1.5">
                        Summary
                      </h2>
                      <p className="text-slate-800">{about.lead}</p>
                    </section>

                    <section>
                      <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-950 border-b border-slate-400 pb-0.5 mb-1.5">
                        Education
                      </h2>
                      <div className="flex justify-between gap-2 font-semibold text-slate-950">
                        <span>
                          {about.education.degree} — {about.education.specialization}
                        </span>
                        {gradPeriod && <span className="font-normal text-slate-700 shrink-0">{gradPeriod}</span>}
                      </div>
                      {institution && <p className="text-slate-800">{institution}</p>}
                      <p className="text-[11.5px] text-slate-700 mt-0.5">
                        <span className="font-semibold">Relevant Coursework:</span>{' '}
                        {about.education.focusAreas.join(', ')}
                      </p>
                    </section>

                    <section>
                      <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-950 border-b border-slate-400 pb-0.5 mb-1.5">
                        Technical Skills
                      </h2>
                      <div className="space-y-0.5">
                        {SKILL_CATEGORIES.map((category) => (
                          <div key={category.id}>
                            <span className="font-semibold text-slate-950">{category.title}: </span>
                            <span className="text-slate-800">
                              {category.skills.map((s) => s.name).join(', ')}
                            </span>
                          </div>
                        ))}
                      </div>
                    </section>

                    {experienceItems.length > 0 && (
                      <section>
                        <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-950 border-b border-slate-400 pb-0.5 mb-1.5">
                          Experience
                        </h2>
                        <div className="space-y-2">
                          {experienceItems.map((exp) => (
                            <div key={exp.id}>
                              <div className="flex justify-between gap-2 font-semibold text-slate-950">
                                <span>
                                  {exp.title}
                                  {exp.resolvedOrg && (
                                    <span className="font-normal text-slate-700">
                                      {' '}
                                      | {exp.resolvedOrg}
                                    </span>
                                  )}
                                </span>
                                <span className="font-normal text-slate-700 shrink-0">{exp.period}</span>
                              </div>
                              <p className="text-slate-800 mt-0.5">{exp.description}</p>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    <section>
                      <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-950 border-b border-slate-400 pb-0.5 mb-1.5">
                        Technical Projects
                      </h2>
                      <div className="space-y-2.5">
                        {PROJECTS_DATA.map((project) => (
                          <div key={project.id}>
                            <div className="flex flex-wrap justify-between gap-2">
                              <span className="font-bold text-slate-950">
                                {project.title}{' '}
                                <span className="font-normal text-slate-700">
                                  | {project.subtitle}
                                </span>
                              </span>
                              <span className="text-[11px] font-medium text-slate-700">
                                {project.technologies.join(', ')}
                              </span>
                            </div>
                            <ul className="list-disc list-inside text-slate-800 mt-0.5 space-y-0.5">
                              {project.features.slice(0, 3).map((feat) => (
                                <li key={feat}>{feat}</li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </section>

                    <section>
                      <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-950 border-b border-slate-400 pb-0.5 mb-1.5">
                        Hackathons &amp; Achievements
                      </h2>
                      <ul className="list-disc list-inside text-slate-800 space-y-0.5">
                        {verifiedAchievements.map((item) => (
                          <li key={item.id}>
                            <span className="font-semibold text-slate-950">{item.title}</span> (
                            {item.issuer}) — {item.description}
                          </li>
                        ))}
                      </ul>
                    </section>
                  </div>
                )}

                {/* ============================================================
                    TEMPLATE 2: MODERN TECH (Clean Navy Accent, Scannable)
                   ============================================================ */}
                {template === 'modern-tech' && (
                  <div className="space-y-4">
                    <header className="border-l-4 border-blue-700 pl-4 py-0.5">
                      <h1 className="text-2xl font-bold tracking-tight text-slate-950">
                        {profile.name}
                      </h1>
                      <p className="text-sm font-semibold text-blue-800 mt-0.5">
                        {targetHeadline}
                      </p>
                      {contactEntries.length > 0 && (
                        <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-600 mt-1.5">
                          {contactEntries.map((entry) =>
                            entry.href ? (
                              <a
                                key={entry.key}
                                href={entry.href}
                                target={entry.href.startsWith('http') ? '_blank' : undefined}
                                rel={entry.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                                className="hover:underline"
                              >
                                {entry.label}
                              </a>
                            ) : (
                              <span key={entry.key}>{entry.label}</span>
                            ),
                          )}
                        </div>
                      )}
                    </header>

                    <section>
                      <h2 className="text-xs font-bold uppercase tracking-wider text-blue-900 border-b border-blue-200 pb-1 mb-1.5">
                        Profile Summary
                      </h2>
                      <p className="text-slate-700">{about.lead}</p>
                    </section>

                    <section>
                      <h2 className="text-xs font-bold uppercase tracking-wider text-blue-900 border-b border-blue-200 pb-1 mb-1.5">
                        Technical Stack
                      </h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
                        {SKILL_CATEGORIES.map((category) => (
                          <div key={category.id}>
                            <span className="font-semibold text-slate-900">{category.title}: </span>
                            <span className="text-slate-700">
                              {category.skills.map((s) => s.name).join(' · ')}
                            </span>
                          </div>
                        ))}
                      </div>
                    </section>

                    {experienceItems.length > 0 && (
                      <section>
                        <h2 className="text-xs font-bold uppercase tracking-wider text-blue-900 border-b border-blue-200 pb-1 mb-1.5">
                          Research Experience
                        </h2>
                        <div className="space-y-2">
                          {experienceItems.map((exp) => (
                            <div key={exp.id}>
                              <div className="flex justify-between gap-2 font-semibold text-slate-950">
                                <span>
                                  {exp.title}
                                  {exp.resolvedOrg && (
                                    <span className="font-normal text-blue-800">
                                      {' '}
                                      — {exp.resolvedOrg}
                                    </span>
                                  )}
                                </span>
                                <span className="text-xs font-normal text-slate-600 shrink-0">{exp.period}</span>
                              </div>
                              <p className="text-slate-700 mt-0.5">{exp.description}</p>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    <section>
                      <h2 className="text-xs font-bold uppercase tracking-wider text-blue-900 border-b border-blue-200 pb-1 mb-2">
                        Featured Engineering Projects
                      </h2>
                      <div className="space-y-3">
                        {PROJECTS_DATA.map((project) => (
                          <div key={project.id}>
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <span className="font-bold text-slate-950">
                                {project.title}{' '}
                                <span className="font-medium text-blue-800 text-[11.5px]">
                                  — {project.subtitle}
                                </span>
                              </span>
                              <span className="text-[10.5px] font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                                {project.technologies.join(' · ')}
                              </span>
                            </div>
                            <ul className="list-disc list-inside text-slate-700 mt-1 space-y-0.5">
                              {project.features.slice(0, 3).map((feat) => (
                                <li key={feat}>{feat}</li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </section>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-1">
                      <section>
                        <h2 className="text-xs font-bold uppercase tracking-wider text-blue-900 border-b border-blue-200 pb-1 mb-1.5">
                          Education
                        </h2>
                        <p className="font-semibold text-slate-950">{about.education.degree}</p>
                        <p className="text-slate-700 text-[11.5px]">
                          {about.education.specialization}
                        </p>
                        {(institution || gradPeriod) && (
                          <p className="text-slate-600 text-[11px] mt-0.5">
                            {[institution, gradPeriod].filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </section>

                      <section>
                        <h2 className="text-xs font-bold uppercase tracking-wider text-blue-900 border-b border-blue-200 pb-1 mb-1.5">
                          Achievements &amp; Milestones
                        </h2>
                        <ul className="list-disc list-inside text-slate-700 space-y-0.5 text-[11.5px]">
                          {verifiedAchievements.map((item) => (
                            <li key={item.id}>
                              <span className="font-semibold text-slate-900">{item.title}</span> —{' '}
                              {item.issuer}
                            </li>
                          ))}
                        </ul>
                      </section>
                    </div>
                  </div>
                )}

                {/* ============================================================
                    TEMPLATE 3: TWO-COLUMN EXECUTIVE (Compact 1-Page Overview)
                   ============================================================ */}
                {template === 'two-column' && (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-6">
                    {/* Left Sidebar */}
                    <aside className="sm:col-span-4 sm:border-r border-slate-200 sm:pr-4 space-y-4">
                      <div>
                        <h1 className="text-xl font-bold tracking-tight text-slate-950 leading-tight">
                          {profile.name}
                        </h1>
                        <p className="text-[11px] font-semibold text-blue-800 mt-1">
                          {targetHeadline}
                        </p>
                      </div>

                      {contactEntries.length > 0 && (
                        <section>
                          <h2 className="text-[10.5px] font-bold uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-0.5 mb-1.5">
                            Contact &amp; Links
                          </h2>
                          <ul className="space-y-1 text-[11px] text-slate-700 break-words">
                            {contactEntries.map((entry) => (
                              <li key={entry.key}>
                                {entry.href ? (
                                  <a
                                    href={entry.href}
                                    target={entry.href.startsWith('http') ? '_blank' : undefined}
                                    rel={entry.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                                    className="hover:underline"
                                  >
                                    {entry.label}
                                  </a>
                                ) : (
                                  entry.label
                                )}
                              </li>
                            ))}
                          </ul>
                        </section>
                      )}

                      <section>
                        <h2 className="text-[10.5px] font-bold uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-0.5 mb-1.5">
                          Education
                        </h2>
                        <p className="font-semibold text-slate-900 text-[11.5px]">
                          {about.education.degree}
                        </p>
                        <p className="text-[11px] text-slate-700">
                          {about.education.specialization}
                        </p>
                        {institution && (
                          <p className="text-[11px] text-slate-600 mt-0.5">{institution}</p>
                        )}
                        {gradPeriod && (
                          <p className="text-[10.5px] text-slate-500">{gradPeriod}</p>
                        )}
                      </section>

                      <section>
                        <h2 className="text-[10.5px] font-bold uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-0.5 mb-1.5">
                          Skills
                        </h2>
                        <div className="space-y-1.5 text-[11px]">
                          {SKILL_CATEGORIES.map((category) => (
                            <div key={category.id}>
                              <p className="font-semibold text-slate-900">{category.title}</p>
                              <p className="text-slate-700">
                                {category.skills.map((s) => s.name).join(', ')}
                              </p>
                            </div>
                          ))}
                        </div>
                      </section>
                    </aside>

                    {/* Main Content */}
                    <div className="sm:col-span-8 space-y-4">
                      <section>
                        <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-0.5 mb-1.5">
                          Profile
                        </h2>
                        <p className="text-slate-700 text-[12px]">{about.lead}</p>
                      </section>

                      {experienceItems.length > 0 && (
                        <section>
                          <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-0.5 mb-1.5">
                            Experience
                          </h2>
                          <div className="space-y-1.5 text-[11.5px]">
                            {experienceItems.map((exp) => (
                              <div key={exp.id}>
                                <div className="flex justify-between gap-1 font-semibold text-slate-950">
                                  <span>
                                    {exp.title}
                                    {exp.resolvedOrg && (
                                      <span className="font-normal text-slate-700">
                                        {' '}
                                        — {exp.resolvedOrg}
                                      </span>
                                    )}
                                  </span>
                                  <span className="font-normal text-slate-600 shrink-0">{exp.period}</span>
                                </div>
                                <p className="text-slate-700">{exp.description}</p>
                              </div>
                            ))}
                          </div>
                        </section>
                      )}

                      <section>
                        <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-0.5 mb-2">
                          Projects
                        </h2>
                        <div className="space-y-2.5">
                          {PROJECTS_DATA.map((project) => (
                            <div key={project.id}>
                              <div className="flex flex-wrap justify-between gap-1">
                                <span className="font-bold text-slate-950 text-[12px]">
                                  {project.title}
                                </span>
                                <span className="text-[10.5px] text-slate-600">
                                  {project.technologies.slice(0, 4).join(' · ')}
                                </span>
                              </div>
                              <ul className="list-disc list-inside text-slate-700 mt-0.5 space-y-0.5 text-[11.5px]">
                                {project.features.slice(0, 2).map((feat) => (
                                  <li key={feat}>{feat}</li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      </section>

                      <section>
                        <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-0.5 mb-1.5">
                          Hackathons &amp; Focus Areas
                        </h2>
                        <ul className="list-disc list-inside text-slate-700 space-y-1 text-[11.5px]">
                          {verifiedAchievements.map((item) => (
                            <li key={item.id}>
                              <span className="font-semibold text-slate-900">{item.title}</span> —{' '}
                              {item.description}
                            </li>
                          ))}
                          {timelineHighlights.slice(0, 2).map((item) => (
                            <li key={item.id}>
                              <span className="font-semibold text-slate-900">{item.title}</span> —{' '}
                              {item.description}
                            </li>
                          ))}
                        </ul>
                      </section>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : null;
}

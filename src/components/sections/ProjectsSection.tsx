import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, ExternalLink, Eye, Github, X } from 'lucide-react';
import { PROJECTS_DATA } from '../../data/projectsData';
import type { ProjectItem } from '../../types/portfolio';
import { isValidHttpUrl } from '../../utils/configHelpers';
import { ProjectIllustration } from '../projects/ProjectIllustration';
import { SectionWrapper } from '../ui/SectionWrapper';

const CATEGORIES = ['All', 'Full-Stack', 'Systems & Architecture', 'AI / ML', 'Operating Systems'] as const;

export function ProjectsSection() {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeProject, setActiveProject] = useState<ProjectItem | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);

  const filteredProjects =
    selectedCategory === 'All'
      ? PROJECTS_DATA
      : PROJECTS_DATA.filter((project) => project.category === selectedCategory);

  const openProject = (project: ProjectItem) => {
    lastTriggerRef.current = document.activeElement as HTMLElement | null;
    setActiveProject(project);
  };

  const closeProject = () => {
    setActiveProject(null);
  };

  useEffect(() => {
    if (!activeProject) {
      if (lastTriggerRef.current) {
        lastTriggerRef.current.focus();
        lastTriggerRef.current = null;
      }
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 30);

    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeProject();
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

    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [activeProject]);

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = -1;
    if (e.key === 'ArrowRight') {
      nextIndex = (index + 1) % CATEGORIES.length;
    } else if (e.key === 'ArrowLeft') {
      nextIndex = (index - 1 + CATEGORIES.length) % CATEGORIES.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = CATEGORIES.length - 1;
    }

    if (nextIndex >= 0) {
      e.preventDefault();
      setSelectedCategory(CATEGORIES[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const modalContent = (
    <AnimatePresence>
      {activeProject && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none' }}
          transition={{ duration: 0.18 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={closeProject}
        >
          <motion.div
            ref={dialogRef}
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-panel rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-blue-400/25"
          >
            <ProjectIllustration theme={activeProject.visualTheme} />

            <div className="p-6 sm:p-8 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-mono text-cyan-300">
                    {activeProject.category} · {activeProject.subtitle}
                  </span>
                  <h3
                    id="project-modal-title"
                    className="font-display text-2xl sm:text-3xl font-bold text-white mt-1"
                  >
                    {activeProject.title}
                  </h3>
                </div>
                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={closeProject}
                  aria-label="Close project details"
                  className="p-2 rounded-xl bg-slate-900/80 border border-slate-700 text-slate-300 hover:text-white cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <p className="text-slate-300 leading-relaxed text-sm sm:text-base">
                {activeProject.longDescription}
              </p>

              <div>
                <h4 className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-3">
                  Key Features
                </h4>
                <ul className="space-y-2">
                  {activeProject.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-sm text-slate-200">
                      <CheckCircle2
                        className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-2.5">
                  Tech Stack
                </h4>
                <div className="flex flex-wrap gap-2">
                  {activeProject.technologies.map((tech) => (
                    <span
                      key={tech}
                      className="text-xs font-mono px-2.5 py-1 rounded-lg bg-slate-900/90 border border-slate-800 text-slate-300"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-800">
                {isValidHttpUrl(activeProject.githubUrl) ? (
                  <a
                    href={activeProject.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <Github className="w-4 h-4" aria-hidden="true" />
                    <span>View Source on GitHub</span>
                  </a>
                ) : (
                  <span className="text-xs font-mono text-slate-400">
                    Repository link coming soon.
                  </span>
                )}

                {isValidHttpUrl(activeProject.liveDemoUrl) && (
                  <a
                    href={activeProject.liveDemoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-cyan-200 bg-cyan-500/15 border border-cyan-400/30 hover:bg-cyan-500/25 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    <span>Open Live Demo</span>
                  </a>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <SectionWrapper
      id="projects"
      eyebrow="Featured Projects"
      title="Engineered Systems & Applications"
      subtitle="Selected builds spanning cryptography games, computer architecture simulation, AI-assisted travel planning, and multi-CPU OS scheduling."
    >
      {/* Category Filter */}
      <div
        role="tablist"
        aria-label="Filter projects by domain"
        className="flex flex-wrap gap-2 mb-10"
      >
        {CATEGORIES.map((category, idx) => {
          const isSelected = selectedCategory === category;
          return (
            <button
              key={category}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`projects-tab-${idx}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls="projects-tabpanel"
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setSelectedCategory(category)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                isSelected
                  ? 'bg-blue-500/20 text-cyan-200 border border-blue-400/40'
                  : 'glass-panel text-slate-400 hover:text-slate-200'
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {/* Project Grid */}
      <div
        id="projects-tabpanel"
        role="tabpanel"
        aria-labelledby={`projects-tab-${Math.max(0, CATEGORIES.indexOf(selectedCategory as (typeof CATEGORIES)[number]))}`}
        className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8"
      >
        {filteredProjects.map((project, idx) => {
          const hasGithub = isValidHttpUrl(project.githubUrl);
          const hasDemo = isValidHttpUrl(project.liveDemoUrl);

          return (
            <motion.article
              key={project.id}
              layout
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.45, delay: idx * 0.06 }}
              className="glass-panel glass-panel-hover rounded-2xl flex flex-col overflow-hidden group"
            >
              <ProjectIllustration theme={project.visualTheme} />

              <div className="p-6 sm:p-7 flex flex-col flex-1 justify-between space-y-5">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-mono text-cyan-300">
                      {project.category}
                    </span>
                    <span className="text-xs font-mono text-slate-500">
                      {project.subtitle}
                    </span>
                  </div>

                  <h3 className="font-display text-xl sm:text-2xl font-bold text-white group-hover:text-cyan-200 transition-colors">
                    {project.title}
                  </h3>

                  <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
                    {project.description}
                  </p>

                  {/* Tech Tags */}
                  <div className="flex flex-wrap gap-2 pt-2">
                    {project.technologies.map((tech) => (
                      <span
                        key={tech}
                        className="text-xs font-mono px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-800 text-slate-300"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => openProject(project)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium text-white bg-gradient-to-r from-blue-600/90 to-purple-600/90 hover:from-blue-500 hover:to-purple-500 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <Eye className="w-4 h-4" aria-hidden="true" />
                    <span>View Project</span>
                  </button>

                  {hasGithub && (
                    <a
                      href={project.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium text-slate-200 glass-panel hover:border-blue-400/40 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    >
                      <Github className="w-4 h-4" aria-hidden="true" />
                      <span>GitHub</span>
                    </a>
                  )}

                  {hasDemo && (
                    <a
                      href={project.liveDemoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium text-cyan-200 bg-cyan-500/10 border border-cyan-400/25 hover:bg-cyan-500/20 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    >
                      <ExternalLink className="w-4 h-4" aria-hidden="true" />
                      <span>Live Demo</span>
                    </a>
                  )}
                </div>
              </div>
            </motion.article>
          );
        })}
      </div>

      {typeof document !== 'undefined' ? createPortal(modalContent, document.body) : null}
    </SectionWrapper>
  );
}

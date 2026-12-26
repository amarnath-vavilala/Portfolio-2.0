import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, Terminal, X } from 'lucide-react';
import { NAV_ITEMS, PORTFOLIO_CONFIG } from '../../data/portfolioConfig';
import type { NavSectionId } from '../../types/portfolio';
import { scrollToSectionById } from '../../utils/configHelpers';

export function Navbar() {
  const [activeSection, setActiveSection] = useState<NavSectionId>('home');
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const scrollLockRef = useRef<{ id: NavSectionId; until: number } | null>(null);

  // Compact display derived from the configured full name for narrow screens
  const nameParts = PORTFOLIO_CONFIG.profile.name.trim().split(/\s+/);
  const compactName =
    nameParts.length >= 2
      ? `${nameParts[nameParts.length - 2]} ${nameParts[nameParts.length - 1]}`
      : PORTFOLIO_CONFIG.profile.name;

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);

      if (scrollLockRef.current && Date.now() < scrollLockRef.current.until) {
        return;
      }

      if (y < 100) {
        setActiveSection('home');
        return;
      }

      const nearBottom =
        window.innerHeight + y >= document.documentElement.scrollHeight - 40;
      if (nearBottom) {
        setActiveSection(NAV_ITEMS[NAV_ITEMS.length - 1].id);
      }
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const sectionIds = NAV_ITEMS.map((item) => item.id);
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (scrollLockRef.current && Date.now() < scrollLockRef.current.until) {
          return;
        }

        const nearBottom =
          window.innerHeight + window.scrollY >=
          document.documentElement.scrollHeight - 40;
        if (nearBottom) {
          setActiveSection(NAV_ITEMS[NAV_ITEMS.length - 1].id);
          return;
        }

        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);

        if (visible.length > 0) {
          const id = visible[0].target.id as NavSectionId;
          setActiveSection(id);
        }
      },
      {
        rootMargin: '-22% 0px -58% 0px',
        threshold: [0.05, 0.2, 0.4, 0.6],
      },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        menuButtonRef.current?.focus();
      }
    };

    const onClickOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMobileOpen(false);
      }
    };

    const desktopQuery = window.matchMedia('(min-width: 1024px)');
    const onResize = (e: MediaQueryListEvent) => {
      if (e.matches) setMobileOpen(false);
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    desktopQuery.addEventListener('change', onResize);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
      desktopQuery.removeEventListener('change', onResize);
    };
  }, [mobileOpen]);

  const handleNavClick = (id: NavSectionId) => {
    setMobileOpen(false);
    scrollLockRef.current = { id, until: Date.now() + 900 };
    setActiveSection(id);
    scrollToSectionById(id);
  };

  return (
    <header
      ref={headerRef}
      className="fixed top-0 inset-x-0 z-40 px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 pointer-events-none"
    >
      <nav
        aria-label="Primary Navigation"
        className={`max-w-7xl mx-auto rounded-2xl transition-all duration-300 pointer-events-auto ${
          scrolled || mobileOpen
            ? 'glass-panel py-2.5 px-4 sm:px-5 shadow-lg shadow-black/40'
            : 'bg-transparent py-3 px-2 sm:px-4 border border-transparent'
        }`}
      >
        <div className="flex items-center justify-between gap-3 min-w-0">
          {/* Brand */}
          <a
            href="#home"
            title={PORTFOLIO_CONFIG.profile.name}
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('home');
            }}
            className="flex items-center gap-2.5 min-w-0 shrink group focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-lg"
          >
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500/20 to-purple-500/20 border border-blue-400/30 flex items-center justify-center text-cyan-300 shrink-0 group-hover:border-cyan-400/60 transition-colors">
              <Terminal className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="font-display font-semibold text-sm sm:text-base text-slate-100 tracking-tight truncate xl:hidden">
              {compactName}
            </span>
            <span className="font-display font-semibold text-base text-slate-100 tracking-tight whitespace-nowrap hidden xl:inline">
              {PORTFOLIO_CONFIG.profile.name}
            </span>
          </a>

          {/* Desktop links (shown at lg+ so full nav never collides on tablets) */}
          <ul className="hidden lg:flex items-center gap-0.5 shrink-0">
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      handleNavClick(item.id);
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative isolate px-3.5 py-2 text-sm font-medium rounded-xl whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 inline-flex items-center ${
                      isActive
                        ? 'text-white'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="nav-active-pill"
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-white/[0.08] border border-blue-400/30 -z-10"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </a>
                </li>
              );
            })}
          </ul>

          {/* Mobile / Tablet Menu Toggle */}
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-menu"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden p-2 rounded-xl glass-panel text-slate-200 hover:text-white shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            {mobileOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Mobile / Tablet Dropdown */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              id="mobile-nav-menu"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="lg:hidden overflow-hidden"
            >
              <ul className="pt-3 pb-2 mt-3 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-1">
                {NAV_ITEMS.map((item) => {
                  const isActive = activeSection === item.id;
                  return (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={(e) => {
                          e.preventDefault();
                          handleNavClick(item.id);
                        }}
                        className={`block px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                          isActive
                            ? 'bg-blue-500/15 text-cyan-300 border border-blue-400/25'
                            : 'text-slate-300 hover:bg-white/5 hover:text-white border border-transparent'
                        }`}
                      >
                        {item.label}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>
    </header>
  );
}

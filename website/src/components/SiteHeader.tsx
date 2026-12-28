import {useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {ArrowUpRight, ChevronRight, Download, Menu, X} from 'lucide-react';

import {RELEASE} from '../data/release';
import {Brand} from './Logo';
import {GitHubIcon} from './GitHubIcon';

export type PageId =
  | 'home'
  | 'features'
  | 'download'
  | 'documentation'
  | 'changelog'
  | 'privacy'
  | 'about'
  | 'not-found';

const NAV_ITEMS: Array<{href: string; label: string; id: PageId}> = [
  {href: '/', label: 'Home', id: 'home'},
  {href: '/features', label: 'Features', id: 'features'},
  {href: '/download', label: 'Download', id: 'download'},
  {href: '/documentation', label: 'Documentation', id: 'documentation'},
  {href: '/changelog', label: 'Changelog', id: 'changelog'},
  {href: '/about', label: 'About', id: 'about'},
];

export function SiteHeader({current}: {current: PageId}) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.classList.toggle('menu-open', open);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('menu-open');
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <header
        className={`site-header${scrolled ? ' is-scrolled' : ''}${open ? ' is-open' : ''}`}>
        <div className="shell header-inner">
          <a href="/" aria-label="POCKET AI home" onClick={() => setOpen(false)}>
            <Brand />
          </a>

          <nav className="nav-desktop" aria-label="Main navigation">
            {NAV_ITEMS.map(item => (
              <a
                key={item.id}
                href={item.href}
                className={`nav-link${current === item.id ? ' is-active' : ''}`}
                aria-current={current === item.id ? 'page' : undefined}>
                {item.label}
              </a>
            ))}
          </nav>

          <div className="header-actions">
            <a
              className="icon-btn"
              href={RELEASE.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="POCKET AI on GitHub">
              <GitHubIcon size={17} />
            </a>
            <a href="/download" className="btn btn-violet btn-sm header-download">
              <Download size={14} />
              Download
            </a>
            <button
              type="button"
              className="icon-btn menu-toggle"
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              aria-controls="mobile-menu"
              onClick={() => setOpen(value => !value)}>
              {open ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {open ? (
          <>
            <motion.button
              type="button"
              aria-label="Close menu"
              className="fixed inset-0 z-[48] bg-black/55 lg:hidden"
              style={{top: 'var(--nav-height)'}}
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              exit={{opacity: 0}}
              onClick={() => setOpen(false)}
            />
            <motion.nav
              id="mobile-menu"
              aria-label="Mobile navigation"
              className="mobile-menu lg:hidden"
              initial={{opacity: 0, y: -10, scale: 0.985}}
              animate={{opacity: 1, y: 0, scale: 1}}
              exit={{opacity: 0, y: -8, scale: 0.985}}
              transition={{duration: 0.22, ease: [0.22, 1, 0.36, 1]}}>
              {NAV_ITEMS.map(item => (
                <a
                  key={item.id}
                  href={item.href}
                  className={`mobile-link${current === item.id ? ' is-active' : ''}`}
                  aria-current={current === item.id ? 'page' : undefined}
                  onClick={() => setOpen(false)}>
                  {item.label}
                  <ChevronRight size={17} className="opacity-45" />
                </a>
              ))}
              <a
                href="/privacy"
                className={`mobile-link${current === 'privacy' ? ' is-active' : ''}`}
                onClick={() => setOpen(false)}>
                Privacy policy
                <ChevronRight size={17} className="opacity-45" />
              </a>
              <div className="mobile-menu-foot">
                <a
                  href="/download"
                  className="btn btn-violet flex-1"
                  onClick={() => setOpen(false)}>
                  <Download size={15} />
                  Download for Android
                </a>
                <a
                  href={RELEASE.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="icon-btn h-[50px] w-[50px]"
                  aria-label="GitHub repository">
                  <GitHubIcon size={18} />
                </a>
              </div>
              <div className="px-2 pb-2 pt-3 text-center">
                <a
                  href={RELEASE.releaseNotesUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-[var(--muted)]">
                  Version {RELEASE.version} release notes
                  <ArrowUpRight size={11} />
                </a>
              </div>
            </motion.nav>
          </>
        ) : null}
      </AnimatePresence>
    </>
  );
}

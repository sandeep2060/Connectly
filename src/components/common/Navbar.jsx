import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, m } from 'motion/react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';
import { Button } from './Button';
import { useScrolled } from '../../hooks/useScrolled';
import { useAuth } from '../../context/AuthContext';

const NAV_LINKS = [
  { label: 'Home', hash: 'top' },
  { label: 'How it works', hash: 'how-it-works' },
  { label: 'Features', hash: 'features' },
  { label: 'Safety', hash: 'safety' },
];

export function Navbar({ theme, onToggleTheme }) {
  const { isAuthenticated, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isScrolled = useScrolled(12);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!mobileOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen]);

  const handleSectionClick = (event, hash) => {
    event.preventDefault();
    setMobileOpen(false);

    if (location.pathname !== '/') {
      navigate(hash === 'top' ? '/' : `/#${hash}`);
      return;
    }

    if (hash === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      window.history.replaceState(null, '', '/');
      return;
    }

    const target = document.getElementById(hash);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.history.replaceState(null, '', `/#${hash}`);
    }
  };

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-all duration-200 ${
        isScrolled
          ? 'border-b border-[var(--color-border)] bg-[var(--nav-bg-scrolled)] backdrop-blur-md'
          : 'border-b border-transparent bg-transparent'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:h-[72px] sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <div className="sm:hidden">
            <Logo compact />
          </div>
          <div className="hidden sm:block">
            <Logo />
          </div>
        </div>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
          {NAV_LINKS.map((item) => (
            <a
              key={item.hash}
              href={item.hash === 'top' ? '/' : `/#${item.hash}`}
              onClick={(e) => handleSectionClick(e, item.hash)}
              className="rounded-xl px-3.5 py-2 text-sm font-medium text-[var(--color-text-secondary)] transition-colors duration-150 hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text-primary)]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          {isAuthenticated ? (
            <>
              <Button variant="ghost" size="sm" onClick={() => logout()}>
                Sign out
              </Button>
              <Button variant="primary" size="sm" to="/dashboard">
                Dashboard
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" to="/login">
                Sign in
              </Button>
              <Button variant="primary" size="sm" to="/register">
                Create account
              </Button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          <Button
            variant="primary"
            size="sm"
            to={isAuthenticated ? '/dashboard' : '/register'}
            className="px-3 text-xs sm:text-sm"
          >
            {isAuthenticated ? 'Dashboard' : 'Create account'}
          </Button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] transition-colors duration-150 hover:bg-[var(--color-surface-muted)] cursor-pointer"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <>
            <m.div
              key="drawer-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 top-16 z-40 bg-black/35 backdrop-blur-[2px] sm:top-[72px] lg:hidden"
              aria-hidden="true"
            />
            <m.nav
              id="mobile-nav-drawer"
              key="drawer-panel"
              aria-label="Mobile navigation"
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-x-0 top-16 z-50 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4 pb-6 pt-4 shadow-xl sm:top-[72px] sm:px-6 lg:hidden"
            >
              <div className="mx-auto max-w-lg space-y-1">
                {NAV_LINKS.map((item) => (
                  <a
                    key={item.hash}
                    href={item.hash === 'top' ? '/' : `/#${item.hash}`}
                    onClick={(e) => handleSectionClick(e, item.hash)}
                    className="flex items-center justify-between rounded-xl px-3.5 py-3 text-base font-medium text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-surface-muted)]"
                  >
                    <span>{item.label}</span>
                  </a>
                ))}
              </div>

              <div className="mx-auto mt-4 max-w-lg border-t border-[var(--color-border)] pt-4">
                {isAuthenticated ? (
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        logout();
                      }}
                      className="inline-flex h-11 items-center justify-center rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 text-sm font-semibold text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-surface-muted)] cursor-pointer"
                    >
                      Sign out
                    </button>
                    <Link
                      to="/dashboard"
                      onClick={() => setMobileOpen(false)}
                      className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl connectly-gradient-bg px-4 text-sm font-semibold text-white shadow-sm"
                    >
                      <span>Dashboard</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <Link
                      to="/login"
                      onClick={() => setMobileOpen(false)}
                      className="inline-flex h-11 items-center justify-center rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 text-sm font-semibold text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-surface-muted)]"
                    >
                      Sign in
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setMobileOpen(false)}
                      className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl connectly-gradient-bg px-4 text-sm font-semibold text-white shadow-sm"
                    >
                      <span>Get started</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                )}
                <p className="mt-3 text-center text-xs text-[var(--color-text-secondary)]">
                  Connectly is an adults-only (18+) social discovery community.
                </p>
              </div>
            </m.nav>
          </>
        )}
      </AnimatePresence>
    </header>
  );
}

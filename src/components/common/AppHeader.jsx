import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { AnimatePresence, m } from 'motion/react';
import { Camera, LayoutDashboard, LogOut, Menu, MessageCircle, Shield, User, X } from 'lucide-react';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';
import { Button } from './Button';
import { useAuth } from '../../context/AuthContext';

const APP_NAV_LINKS = [
  { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { to: '/inbox', label: 'Inbox', icon: MessageCircle },
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/profile/photos', label: 'Photos', icon: Camera },
  { to: '/settings/privacy', label: 'Privacy', icon: Shield },
];

export function AppHeader({ theme, onToggleTheme, onNotify, minimal = false }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logout();
      onNotify?.({
        tone: 'info',
        title: 'Signed out',
        description: 'Your session has been closed securely.',
      });
      navigate('/login', { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--nav-bg-scrolled)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:h-[72px] sm:px-6">
        <div className="flex items-center gap-2">
          <div className="sm:hidden">
            <Logo to={minimal ? '/onboarding' : '/dashboard'} compact />
          </div>
          <div className="hidden sm:block">
            <Logo to={minimal ? '/onboarding' : '/dashboard'} />
          </div>
        </div>

        {!minimal && (
          <nav className="hidden items-center gap-1 md:flex" aria-label="Member navigation">
            {APP_NAV_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/profile'}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors duration-150 ${
                      isActive
                        ? 'bg-[#8B5CF6]/12 text-[#8B5CF6]'
                        : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text-primary)]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        )}

        <div className="flex items-center gap-2">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          <Button
            variant="secondary"
            size="sm"
            onClick={handleLogout}
            loading={signingOut}
            className={minimal ? '' : 'hidden md:inline-flex'}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
          </Button>

          {!minimal && (
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] md:hidden cursor-pointer"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {!minimal && mobileOpen && (
          <m.nav
            aria-label="Mobile member navigation"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="border-t border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-4 shadow-lg md:hidden"
          >
            <div className="space-y-1">
              {APP_NAV_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)]"
                  >
                    <Icon className="h-4 w-4 text-[#8B5CF6]" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  handleLogout();
                }}
                disabled={signingOut}
                className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium text-[#EF4444] hover:bg-[#EF4444]/8 cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
              </button>
            </div>
          </m.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

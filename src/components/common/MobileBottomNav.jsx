import { NavLink } from 'react-router-dom';
import { Home, MessageCircle, Plus, Shield, User } from 'lucide-react';

export function MobileBottomNav({ unreadInboxCount = 2 }) {
  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-[var(--color-border)] bg-[var(--nav-bg-scrolled)] backdrop-blur-lg md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center px-2">
        <NavLink
          to="/dashboard"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium transition-colors ${
              isActive
                ? 'text-[var(--color-text-primary)] font-semibold'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <Home
                className={`h-5 w-5 ${isActive ? 'text-[#8B5CF6]' : ''}`}
                strokeWidth={isActive ? 2.4 : 1.9}
                aria-hidden="true"
              />
              <span>Home</span>
            </>
          )}
        </NavLink>

        <NavLink
          to="/settings/privacy"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium transition-colors ${
              isActive
                ? 'text-[var(--color-text-primary)] font-semibold'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <Shield
                className={`h-5 w-5 ${isActive ? 'text-[#8B5CF6]' : ''}`}
                strokeWidth={isActive ? 2.4 : 1.9}
                aria-hidden="true"
              />
              <span>Privacy</span>
            </>
          )}
        </NavLink>

        <NavLink
          to="/profile/photos"
          aria-label="Add or manage photos"
          className="flex flex-col items-center justify-center py-1"
        >
          <span className="relative inline-flex h-9 w-12 items-center justify-center rounded-xl connectly-gradient-bg text-white shadow-md transition-transform active:scale-95">
            <span
              className="pointer-events-none absolute -left-0.5 inset-y-0.5 w-2 rounded-l-xl bg-[#22D3EE]/70 -z-10"
              aria-hidden="true"
            />
            <span
              className="pointer-events-none absolute -right-0.5 inset-y-0.5 w-2 rounded-r-xl bg-[#EC4899]/80 -z-10"
              aria-hidden="true"
            />
            <Plus className="h-5 w-5" strokeWidth={2.6} aria-hidden="true" />
          </span>
        </NavLink>

        <NavLink
          to="/inbox"
          className={({ isActive }) =>
            `relative flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium transition-colors ${
              isActive
                ? 'text-[var(--color-text-primary)] font-semibold'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <span className="relative inline-flex">
                <MessageCircle
                  className={`h-5 w-5 ${isActive ? 'text-[#8B5CF6]' : ''}`}
                  strokeWidth={isActive ? 2.4 : 1.9}
                  aria-hidden="true"
                />
                {unreadInboxCount > 0 && (
                  <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#EC4899] px-1 text-[9px] font-bold leading-none text-white">
                    {unreadInboxCount > 9 ? '9+' : unreadInboxCount}
                  </span>
                )}
              </span>
              <span>Inbox</span>
            </>
          )}
        </NavLink>

        <NavLink
          to="/profile"
          end
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium transition-colors ${
              isActive
                ? 'text-[var(--color-text-primary)] font-semibold'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <User
                className={`h-5 w-5 ${isActive ? 'text-[#8B5CF6]' : ''}`}
                strokeWidth={isActive ? 2.4 : 1.9}
                aria-hidden="true"
              />
              <span>Profile</span>
            </>
          )}
        </NavLink>
      </div>
    </nav>
  );
}

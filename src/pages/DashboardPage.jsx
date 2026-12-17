import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, CheckCircle2, Clock, LogOut, Mail, ShieldCheck, User } from 'lucide-react';
import { Logo } from '../components/common/Logo';
import { ThemeToggle } from '../components/common/ThemeToggle';
import { Button } from '../components/common/Button';
import { useAuth } from '../context/AuthContext';

function formatTimestamp(value) {
  if (!value) return 'Just now';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default function DashboardPage({ theme, onToggleTheme, onNotify }) {
  const { user, logout, refreshCurrentUser } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    document.title = 'Dashboard — Connectly';
  }, []);

  useEffect(() => {
    refreshCurrentUser().catch(() => {
      // Handled gracefully by auth interceptor if session ended.
    });
  }, [refreshCurrentUser]);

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
    <div className="flex min-h-dvh flex-col bg-[var(--color-bg)] text-[var(--color-text-primary)]">
      <header className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:h-[72px] sm:px-6">
          <Logo />
          <div className="flex items-center gap-2.5">
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
            <Button
              variant="secondary"
              size="sm"
              onClick={handleLogout}
              loading={signingOut}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <div className="rounded-3xl connectly-card p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 border-b border-[var(--color-border)] pb-6 sm:flex-row sm:items-center">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#22C55E]/12 px-3 py-1 text-xs font-semibold text-[#22C55E]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Authenticated Session Active
              </span>
              <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
                Welcome, {user?.fullName || 'Member'}
              </h1>
              <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                This protected Connectly dashboard confirms your JWT + HttpOnly refresh cookie session is working.
              </p>
            </div>
            <Button variant="outline" size="sm" to="/">
              Back to Landing Page
            </Button>
          </div>

          <dl className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
              <dt className="flex items-center gap-2 text-xs font-medium text-[var(--color-text-secondary)]">
                <User className="h-3.5 w-3.5 text-[#8B5CF6]" aria-hidden="true" />
                Full Name
              </dt>
              <dd className="mt-1.5 text-sm font-semibold text-[var(--color-text-primary)]">
                {user?.fullName}
              </dd>
            </div>

            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
              <dt className="flex items-center gap-2 text-xs font-medium text-[var(--color-text-secondary)]">
                <Mail className="h-3.5 w-3.5 text-[#EC4899]" aria-hidden="true" />
                Email &amp; Verification
              </dt>
              <dd className="mt-1.5 truncate text-sm font-semibold text-[var(--color-text-primary)]">
                {user?.email}
              </dd>
              <span className="mt-1 inline-block text-xs font-medium text-[#F59E0B]">
                {user?.emailVerified ? 'Verified' : 'Email verification pending'}
              </span>
            </div>

            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
              <dt className="flex items-center gap-2 text-xs font-medium text-[var(--color-text-secondary)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#22C55E]" aria-hidden="true" />
                Account Status
              </dt>
              <dd className="mt-1.5 text-sm font-semibold capitalize text-[var(--color-text-primary)]">
                {user?.accountStatus || 'active'} (18+)
              </dd>
            </div>

            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
              <dt className="flex items-center gap-2 text-xs font-medium text-[var(--color-text-secondary)]">
                <Clock className="h-3.5 w-3.5 text-[#8B5CF6]" aria-hidden="true" />
                Last Sign-In
              </dt>
              <dd className="mt-1.5 text-sm font-semibold text-[var(--color-text-primary)]">
                {formatTimestamp(user?.lastLoginAt)}
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-[#8B5CF6]/25 bg-[#8B5CF6]/8 p-4 text-xs leading-relaxed text-[var(--color-text-secondary)]">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#8B5CF6]" aria-hidden="true" />
            <div>
              <strong className="font-semibold text-[var(--color-text-primary)]">
                Step 2 Milestone Placeholder:
              </strong>{' '}
              Discovery feeds, friend requests, matching, and real-time messaging are intentionally excluded from this authentication milestone and will be built next on top of this protected route.
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

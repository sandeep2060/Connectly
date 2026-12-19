import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  CheckCircle2,
  Clock,
  Mail,
  Pencil,
  Shield,
  ShieldCheck,
  User,
} from 'lucide-react';
import { AppHeader } from '../components/common/AppHeader';
import { MobileBottomNav } from '../components/common/MobileBottomNav';
import { Button } from '../components/common/Button';
import { useAuth } from '../context/AuthContext';
import { profileApi } from '../utils/profileApi';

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
  const { user, refreshCurrentUser } = useAuth();
  const [profileBundle, setProfileBundle] = useState(null);

  useEffect(() => {
    document.title = 'Dashboard — Connectly';
  }, []);

  useEffect(() => {
    refreshCurrentUser().catch(() => {});
    profileApi
      .getMyProfile()
      .then((res) => setProfileBundle(res))
      .catch(() => {});
  }, [refreshCurrentUser]);

  const primaryPhoto =
    profileBundle?.photos?.find((p) => p.isPrimary) ||
    profileBundle?.photos?.[0] ||
    null;

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--color-bg)] text-[var(--color-text-primary)]">
      <AppHeader theme={theme} onToggleTheme={onToggleTheme} onNotify={onNotify} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 pb-24 sm:px-6 sm:pt-12 md:pb-12">
        <div className="rounded-3xl connectly-card p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 border-b border-[var(--color-border)] pb-6 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              {primaryPhoto ? (
                <img
                  src={primaryPhoto.imageUrl}
                  alt={user?.fullName || 'Profile'}
                  className="h-14 w-14 rounded-2xl border border-[var(--color-border)] object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl connectly-gradient-bg text-lg font-bold text-white">
                  {(user?.fullName || 'M').charAt(0).toUpperCase()}
                </div>
              )}

              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#22C55E]/12 px-3 py-0.5 text-xs font-semibold text-[#22C55E]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Profile Ready
                </span>
                <h1 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
                  Welcome, {user?.fullName || 'Member'}
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Button variant="primary" size="sm" to="/profile">
                View Profile
              </Button>
              <Button variant="secondary" size="sm" to="/inbox">
                Inbox
              </Button>
              <Button variant="outline" size="sm" to="/profile/edit">
                Edit Profile
              </Button>
            </div>
          </div>

          <dl className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
              <dt className="flex items-center gap-2 text-xs font-medium text-[var(--color-text-secondary)]">
                <User className="h-3.5 w-3.5 text-[#8B5CF6]" aria-hidden="true" />
                Profile Completion
              </dt>
              <dd className="mt-1.5 text-sm font-semibold text-[var(--color-text-primary)]">
                {profileBundle?.completion?.percentage ?? 100}% complete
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

          {/* Quick profile management cards */}
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <Link
              to="/profile/edit"
              className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 transition-colors hover:border-[#8B5CF6]"
            >
              <Pencil className="h-5 w-5 text-[#8B5CF6]" aria-hidden="true" />
              <p className="mt-3 text-sm font-bold">Edit Bio &amp; Interests</p>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                Update your city, bio, hobbies, intentions, and match preferences.
              </p>
            </Link>

            <Link
              to="/profile/photos"
              className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 transition-colors hover:border-[#EC4899]"
            >
              <Camera className="h-5 w-5 text-[#EC4899]" aria-hidden="true" />
              <p className="mt-3 text-sm font-bold">Manage Photos</p>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                Upload new photos, change your primary image, or reorder your gallery.
              </p>
            </Link>

            <Link
              to="/settings/privacy"
              className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 transition-colors hover:border-[#8B5CF6]"
            >
              <Shield className="h-5 w-5 text-[#8B5CF6]" aria-hidden="true" />
              <p className="mt-3 text-sm font-bold">Privacy Controls</p>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                Adjust profile visibility, online indicators, and contact permissions.
              </p>
            </Link>
          </div>

          <div className="mt-6 rounded-2xl border border-[#8B5CF6]/25 bg-[#8B5CF6]/8 p-4 text-xs leading-relaxed text-[var(--color-text-secondary)]">
            <strong className="font-semibold text-[var(--color-text-primary)]">
              Step 3 Milestone Active:
            </strong>{' '}
            Onboarding, TikTok-style profile, and Inbox preview are live. Discovery feeds, matching, and real-time multi-user chat will connect in upcoming milestones.
          </div>
        </div>
      </main>

      <MobileBottomNav />
    </div>
  );
}

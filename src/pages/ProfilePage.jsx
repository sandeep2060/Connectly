import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, m } from 'motion/react';
import {
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Grid3X3,
  Lock,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Pencil,
  Plus,
  Share2,
  Shield,
  Sparkles,
  Sun,
  UserPlus,
  X,
} from 'lucide-react';
import { AppHeader } from '../components/common/AppHeader';
import { MobileBottomNav } from '../components/common/MobileBottomNav';
import { useAuth } from '../context/AuthContext';
import { profileApi } from '../utils/profileApi';

function buildHandle(fullName, email) {
  const base = (fullName || email?.split('@')[0] || 'member')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `@${base || 'connectly_member'}`;
}

export default function ProfilePage({ theme, onToggleTheme, onNotify }) {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('photos'); // 'photos' | 'about' | 'privacy'
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    document.title = 'Profile — Connectly';
  }, []);

  useEffect(() => {
    let active = true;
    profileApi
      .getMyProfile()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const photos = useMemo(() => data?.photos || [], [data?.photos]);
  const primaryPhoto = useMemo(
    () => photos.find((p) => p.isPrimary) || photos[0] || null,
    [photos]
  );
  const visibleIntentions = useMemo(
    () =>
      data?.privacy?.showIntentionsOnProfile
        ? (data?.intentions || []).filter((i) => i.isVisible)
        : [],
    [data?.intentions, data?.privacy?.showIntentionsOnProfile]
  );
  const handle = useMemo(
    () =>
      data?.user?.username
        ? `@${data.user.username}`
        : buildHandle(data?.user?.fullName, data?.user?.email),
    [data?.user?.username, data?.user?.fullName, data?.user?.email]
  );

  const handleShareProfile = async () => {
    const shareUrl = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${data?.user?.fullName || 'Connectly'} (${handle})`,
          text: `Connect with ${data?.user?.fullName || 'me'} on Connectly`,
          url: shareUrl,
        });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      onNotify?.({
        tone: 'success',
        title: 'Profile link copied',
        description: 'Share your Connectly profile link anywhere.',
      });
    } catch {
      onNotify?.({
        tone: 'info',
        title: 'Profile link ready',
        description: shareUrl,
      });
    }
  };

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

  const selectedPhoto =
    selectedPhotoIndex !== null ? photos[selectedPhotoIndex] || null : null;

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--color-bg)] text-[var(--color-text-primary)]">
      {/* Desktop Top Navigation */}
      <div className="hidden md:block">
        <AppHeader theme={theme} onToggleTheme={onToggleTheme} onNotify={onNotify} />
      </div>

      {/* Mobile TikTok-style Top Profile Bar */}
      <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--nav-bg-scrolled)] backdrop-blur-lg md:hidden">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <Link
            to="/settings/privacy"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-[11px] font-semibold capitalize text-[var(--color-text-secondary)]"
            aria-label="Privacy settings"
          >
            <Lock className="h-3 w-3 text-[#8B5CF6]" aria-hidden="true" />
            <span>{data?.privacy?.profileVisibility || 'members'}</span>
          </Link>

          <div className="flex items-center gap-1.5 truncate px-2">
            <span className="truncate text-sm font-bold tracking-tight">
              {data?.user?.fullName || 'Profile'}
            </span>
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22D3EE]" aria-hidden="true" />
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open profile menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)] cursor-pointer"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 pb-24 pt-4 sm:px-4 sm:pt-8 md:pb-12">
        {loading ? (
          <div className="mx-4 rounded-3xl connectly-card p-10 text-center text-sm text-[var(--color-text-secondary)]">
            Loading your profile...
          </div>
        ) : error ? (
          <div className="mx-4 rounded-3xl connectly-card p-8 text-center">
            <p className="text-sm font-medium text-[#EF4444]">{error}</p>
          </div>
        ) : (
          <div className="sm:rounded-3xl sm:border sm:border-[var(--color-border)] sm:bg-[var(--color-surface)] sm:shadow-[var(--shadow-card)] sm:overflow-hidden">
            {/* TikTok-style Centered Profile Identity */}
            <section className="px-4 pt-3 pb-5 text-center sm:px-8 sm:pt-7">
              {/* Avatar with gradient ring & quick add badge */}
              <div className="relative mx-auto inline-block">
                <Link
                  to="/profile/photos"
                  aria-label="Update profile photos"
                  className="block rounded-full p-[3px] connectly-gradient-bg shadow-md transition-transform active:scale-95"
                >
                  {primaryPhoto ? (
                    <img
                      src={primaryPhoto.imageUrl}
                      alt={`${data.user.fullName}'s profile avatar`}
                      className="h-24 w-24 rounded-full border-2 border-[var(--color-surface)] object-cover sm:h-28 sm:w-28"
                    />
                  ) : (
                    <div className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-[var(--color-surface)] bg-[var(--color-surface-muted)] text-3xl font-extrabold text-[var(--color-text-primary)] sm:h-28 sm:w-28">
                      {data.user.fullName.charAt(0).toUpperCase()}
                    </div>
                  )}
                </Link>
                {data.privacy?.showOnlineStatus ? (
                  <span
                    title="Online status visible"
                    className="absolute bottom-1 right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--color-surface)] bg-[#22C55E]"
                  />
                ) : (
                  <Link
                    to="/profile/photos"
                    aria-label="Add photo"
                    className="absolute bottom-0.5 right-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[var(--color-surface)] bg-[#22D3EE] text-slate-950 shadow-sm"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={2.8} aria-hidden="true" />
                  </Link>
                )}
              </div>

              {/* Handle + Name + Location */}
              <div className="mt-3">
                <p className="text-sm font-bold text-[var(--color-text-primary)]">{handle}</p>
                <h1 className="mt-0.5 text-lg font-extrabold tracking-tight sm:text-xl">
                  {data.user.fullName}, {data.user.age}
                </h1>
                <p className="mt-1 inline-flex flex-wrap items-center justify-center gap-1.5 text-xs text-[var(--color-text-secondary)]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#EC4899]" aria-hidden="true" />
                    {data.profile?.city || 'City not set'}
                  </span>
                  <span>·</span>
                  <span className="capitalize">{data.profile?.gender || 'Member'}</span>
                </p>
              </div>

              {/* TikTok 3-column Stats Row */}
              <div className="mx-auto mt-4 grid max-w-xs grid-cols-3 divide-x divide-[var(--color-border)]">
                <button
                  type="button"
                  onClick={() => setActiveTab('photos')}
                  className="px-2 py-1 text-center cursor-pointer"
                >
                  <p className="text-base font-extrabold tracking-tight sm:text-lg">
                    {photos.length}
                  </p>
                  <p className="text-[11px] font-medium text-[var(--color-text-secondary)]">
                    Photos
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('about')}
                  className="px-2 py-1 text-center cursor-pointer"
                >
                  <p className="text-base font-extrabold tracking-tight sm:text-lg">
                    {data.interests?.length ?? 0}
                  </p>
                  <p className="text-[11px] font-medium text-[var(--color-text-secondary)]">
                    Interests
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('about')}
                  className="px-2 py-1 text-center cursor-pointer"
                >
                  <p className="text-base font-extrabold tracking-tight text-[#8B5CF6] sm:text-lg">
                    {data.completion?.percentage ?? 0}%
                  </p>
                  <p className="text-[11px] font-medium text-[var(--color-text-secondary)]">
                    Complete
                  </p>
                </button>
              </div>

              {/* TikTok Action Buttons Row */}
              <div className="mt-4 flex items-center justify-center gap-2">
                <Link
                  to="/profile/edit"
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[var(--color-surface-muted)] px-5 text-xs font-bold text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-border)] sm:text-sm"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit profile</span>
                </Link>
                <Link
                  to="/profile/photos"
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[var(--color-surface-muted)] px-5 text-xs font-bold text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-border)] sm:text-sm"
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add photos</span>
                </Link>
                <button
                  type="button"
                  onClick={handleShareProfile}
                  aria-label="Share profile"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-surface-muted)] text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-border)] cursor-pointer"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Bio */}
              <p className="mx-auto mt-4 max-w-md whitespace-pre-line text-xs leading-relaxed text-[var(--color-text-primary)] sm:text-sm">
                {data.profile?.bio || 'Tap "Edit profile" to add a short bio about yourself.'}
              </p>

              {/* Visible Intentions pills */}
              {visibleIntentions.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                  {visibleIntentions.map((item) => (
                    <span
                      key={item.id}
                      className="inline-flex items-center gap-1 rounded-full bg-[#8B5CF6]/12 px-2.5 py-1 text-[11px] font-semibold text-[#8B5CF6]"
                    >
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      {item.name}
                    </span>
                  ))}
                </div>
              )}
            </section>

            {/* TikTok-style Tab Bar */}
            <div
              role="tablist"
              aria-label="Profile sections"
              className="grid grid-cols-3 border-y border-[var(--color-border)] bg-[var(--color-surface)]"
            >
              {[
                { id: 'photos', label: 'Photos', icon: Grid3X3 },
                { id: 'about', label: 'About', icon: Sparkles },
                { id: 'privacy', label: 'Privacy', icon: Lock },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative flex h-11 items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'text-[var(--color-text-primary)]'
                        : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{tab.label}</span>
                    {active && (
                      <span
                        className="absolute bottom-0 left-1/2 h-0.5 w-12 -translate-x-1/2 rounded-full connectly-gradient-bg"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Tab Content */}
            {activeTab === 'photos' && (
              <section className="min-h-[260px] p-0.5 sm:p-2">
                {photos.length > 0 ? (
                  <div className="grid grid-cols-3 gap-0.5 sm:gap-1.5">
                    {photos.map((photo, index) => (
                      <button
                        key={photo.id}
                        type="button"
                        onClick={() => setSelectedPhotoIndex(index)}
                        className="group relative aspect-[3/4] w-full overflow-hidden bg-[var(--color-surface-muted)] sm:rounded-xl cursor-pointer"
                      >
                        <img
                          src={photo.imageUrl}
                          alt={`Profile photo ${index + 1}`}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/65 via-black/15 to-transparent p-2 text-[10px] font-semibold text-white">
                          {photo.isPrimary ? (
                            <span className="rounded-full bg-[#8B5CF6] px-2 py-0.5 text-[10px] font-bold">
                              Primary
                            </span>
                          ) : (
                            <span>#{index + 1}</span>
                          )}
                        </div>
                      </button>
                    ))}
                    {photos.length < 6 && (
                      <Link
                        to="/profile/photos"
                        className="flex aspect-[3/4] flex-col items-center justify-center gap-1.5 border border-dashed border-[var(--color-border-strong)] bg-[var(--color-bg)] text-center text-xs font-semibold text-[var(--color-text-secondary)] transition-colors hover:border-[#8B5CF6] hover:text-[#8B5CF6] sm:rounded-xl"
                      >
                        <Camera className="h-5 w-5" aria-hidden="true" />
                        <span>Add photo</span>
                      </Link>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--color-surface-muted)] text-[#8B5CF6]">
                      <Camera className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h2 className="mt-4 text-base font-bold">Share your first photo</h2>
                    <p className="mt-1 max-w-xs text-xs text-[var(--color-text-secondary)]">
                      Upload up to 6 photos so your profile grid looks complete.
                    </p>
                    <Link
                      to="/profile/photos"
                      className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl connectly-gradient-bg px-5 text-xs font-bold text-white shadow-sm"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Upload photo</span>
                    </Link>
                  </div>
                )}
              </section>
            )}

            {activeTab === 'about' && (
              <section className="space-y-5 p-4 sm:p-6">
                <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-secondary)]">
                    Interests
                  </h2>
                  {data.interests?.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {data.interests.map((item) => (
                        <span
                          key={item.id}
                          className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1 text-xs font-semibold"
                        >
                          {item.name}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                      No interests selected yet.
                    </p>
                  )}
                </div>

                <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-secondary)]">
                    Discovery Preferences
                  </h2>
                  <p className="mt-2 flex items-center gap-2 text-sm font-medium">
                    <Compass className="h-4 w-4 text-[#EC4899]" aria-hidden="true" />
                    <span>
                      Ages {data.preferences?.minAge}–{data.preferences?.maxAge} · Within{' '}
                      {data.preferences?.preferredDistance} km
                    </span>
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[var(--color-text-secondary)]">Profile completion</span>
                    <span className="text-[#8B5CF6]">{data.completion?.percentage ?? 0}%</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--color-surface)]">
                    <div
                      className="h-full rounded-full connectly-gradient-bg"
                      style={{ width: `${data.completion?.percentage ?? 0}%` }}
                    />
                  </div>
                </div>
              </section>
            )}

            {activeTab === 'privacy' && (
              <section className="space-y-4 p-4 sm:p-6">
                <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[var(--color-text-secondary)]">Profile visibility</span>
                    <span className="font-semibold capitalize">
                      {data.privacy?.profileVisibility}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[var(--color-text-secondary)]">Online status</span>
                    <span className="font-semibold">
                      {data.privacy?.showOnlineStatus ? 'Visible' : 'Hidden'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[var(--color-text-secondary)]">Friend requests</span>
                    <span className="font-semibold capitalize">
                      {String(data.privacy?.friendRequestPermission || '').replace('_', ' ')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[var(--color-text-secondary)]">Messages</span>
                    <span className="font-semibold capitalize">
                      {String(data.privacy?.messagePermission || '').replace('_', ' ')}
                    </span>
                  </div>
                </div>

                <Link
                  to="/settings/privacy"
                  className="flex items-center justify-between rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3.5 text-sm font-semibold transition-colors hover:border-[#8B5CF6]"
                >
                  <span className="inline-flex items-center gap-2">
                    <Shield className="h-4 w-4 text-[#8B5CF6]" aria-hidden="true" />
                    Edit privacy settings
                  </span>
                  <ChevronRight className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />
                </Link>
              </section>
            )}
          </div>
        )}
      </main>

      {/* Mobile Profile Top-Right Drawer Menu */}
      <AnimatePresence>
        {menuOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMenuOpen(false)}
              className="absolute inset-0 bg-black/50 backdrop-blur-xs"
            />
            <m.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className="absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-[var(--color-border)] bg-[var(--color-surface)] px-5 pt-3 pb-8 shadow-2xl"
              style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 1.5rem)' }}
            >
              <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[var(--color-border-strong)]" />
              <div className="flex items-center justify-between pb-3">
                <span className="text-sm font-bold">Profile Menu</span>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close menu"
                  className="rounded-full p-1.5 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="space-y-1.5">
                <Link
                  to="/profile/edit"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium hover:bg-[var(--color-surface-muted)]"
                >
                  <Pencil className="h-4 w-4 text-[#8B5CF6]" aria-hidden="true" />
                  <span>Edit profile</span>
                </Link>
                <Link
                  to="/profile/photos"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium hover:bg-[var(--color-surface-muted)]"
                >
                  <Camera className="h-4 w-4 text-[#EC4899]" aria-hidden="true" />
                  <span>Manage photos</span>
                </Link>
                <Link
                  to="/settings/privacy"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium hover:bg-[var(--color-surface-muted)]"
                >
                  <Shield className="h-4 w-4 text-[#8B5CF6]" aria-hidden="true" />
                  <span>Privacy settings</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    onToggleTheme?.();
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-medium hover:bg-[var(--color-surface-muted)] cursor-pointer"
                >
                  {theme === 'dark' ? (
                    <Sun className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
                  ) : (
                    <Moon className="h-4 w-4 text-[#8B5CF6]" aria-hidden="true" />
                  )}
                  <span>Switch to {theme === 'dark' ? 'light' : 'dark'} mode</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={signingOut}
                  className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-semibold text-[#EF4444] hover:bg-[#EF4444]/10 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
                </button>
              </div>
            </m.div>
          </div>
        )}
      </AnimatePresence>

      {/* Fullscreen Photo Lightbox Modal */}
      <AnimatePresence>
        {selectedPhoto && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-4">
            <button
              type="button"
              onClick={() => setSelectedPhotoIndex(null)}
              aria-label="Close photo preview"
              className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>

            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedPhotoIndex((idx) => (idx - 1 + photos.length) % photos.length)
                  }
                  aria-label="Previous photo"
                  className="absolute left-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedPhotoIndex((idx) => (idx + 1) % photos.length)
                  }
                  aria-label="Next photo"
                  className="absolute right-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </>
            )}

            <div className="max-h-[85dvh] max-w-md overflow-hidden rounded-2xl">
              <img
                src={selectedPhoto.imageUrl}
                alt="Expanded profile photo"
                className="max-h-[78dvh] w-full object-contain"
              />
              <div className="mt-3 flex items-center justify-between px-2 text-xs text-white/80">
                <span>
                  Photo {selectedPhotoIndex + 1} of {photos.length}
                  {selectedPhoto.isPrimary ? ' · Primary' : ''}
                </span>
                <Link
                  to="/profile/photos"
                  className="font-semibold text-[#C4B5FD] hover:underline"
                >
                  Manage photos
                </Link>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

      <MobileBottomNav />
    </div>
  );
}

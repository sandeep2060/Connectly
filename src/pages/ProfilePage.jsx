import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, CheckCircle2, Eye, MapPin, Pencil, Shield, Sparkles } from 'lucide-react';
import { AppHeader } from '../components/common/AppHeader';
import { Button } from '../components/common/Button';
import { profileApi } from '../utils/profileApi';

export default function ProfilePage({ theme, onToggleTheme, onNotify }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'My Profile — Connectly';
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

  const primaryPhoto =
    data?.photos?.find((p) => p.isPrimary) || data?.photos?.[0] || null;
  const additionalPhotos = (data?.photos || []).filter(
    (p) => !primaryPhoto || p.id !== primaryPhoto.id
  );
  const visibleIntentions = data?.privacy?.showIntentionsOnProfile
    ? (data?.intentions || []).filter((i) => i.isVisible)
    : [];

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--color-bg)] text-[var(--color-text-primary)]">
      <AppHeader theme={theme} onToggleTheme={onToggleTheme} onNotify={onNotify} />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {loading ? (
          <div className="rounded-3xl connectly-card p-10 text-center text-sm text-[var(--color-text-secondary)]">
            Loading your profile...
          </div>
        ) : error ? (
          <div className="rounded-3xl connectly-card p-8 text-center">
            <p className="text-sm font-medium text-[#EF4444]">{error}</p>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left column: primary photo + completion + actions */}
            <div className="space-y-4 lg:col-span-5">
              <div className="overflow-hidden rounded-3xl connectly-card">
                {primaryPhoto ? (
                  <img
                    src={primaryPhoto.imageUrl}
                    alt={`${data.user.fullName}'s primary profile photo`}
                    className="aspect-[3/4] w-full object-cover"
                  />
                ) : (
                  <div className="flex aspect-[4/4.2] flex-col items-center justify-center bg-[var(--color-surface-muted)] p-6 text-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full connectly-gradient-bg text-2xl font-bold text-white">
                      {data.user.fullName.charAt(0).toUpperCase()}
                    </div>
                    <p className="mt-3 text-sm font-semibold">No primary photo yet</p>
                    <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                      Add photos to help people recognize you.
                    </p>
                  </div>
                )}

                <div className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--color-text-secondary)]">
                      Profile completion
                    </span>
                    <span className="text-xs font-bold text-[#8B5CF6]">
                      {data.completion?.percentage ?? 0}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--color-bg)]">
                    <div
                      className="h-full rounded-full connectly-gradient-bg transition-all"
                      style={{ width: `${data.completion?.percentage ?? 0}%` }}
                    />
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-2.5">
                    <Button variant="primary" size="sm" to="/profile/edit">
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit profile</span>
                    </Button>
                    <Button variant="secondary" size="sm" to="/profile/photos">
                      <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Photos</span>
                    </Button>
                  </div>
                </div>
              </div>

              <Link
                to="/settings/privacy"
                className="flex items-center justify-between rounded-2xl connectly-card px-5 py-4 transition-colors hover:border-[var(--color-border-strong)]"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#8B5CF6]/10 text-[#8B5CF6]">
                    <Shield className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold">Privacy settings</p>
                    <p className="text-xs capitalize text-[var(--color-text-secondary)]">
                      Visibility: {data.privacy?.profileVisibility}
                    </p>
                  </div>
                </div>
                <Eye className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />
              </Link>
            </div>

            {/* Right column: bio, interests, intentions, additional photos */}
            <div className="space-y-6 lg:col-span-7">
              <section className="rounded-3xl connectly-card p-6 sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                      {data.user.fullName}, {data.user.age}
                    </h1>
                    <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-[var(--color-text-secondary)]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-4 w-4 text-[#EC4899]" aria-hidden="true" />
                        {data.profile?.city || 'City not set'}
                      </span>
                      <span>·</span>
                      <span className="capitalize">{data.profile?.gender || '—'}</span>
                    </p>
                  </div>

                  {data.privacy?.showOnlineStatus && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#22C55E]/12 px-3 py-1 text-xs font-semibold text-[#22C55E]">
                      <span className="h-2 w-2 rounded-full bg-[#22C55E]" aria-hidden="true" />
                      Online visible
                    </span>
                  )}
                </div>

                <div className="mt-6">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                    About
                  </h2>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[var(--color-text-primary)] sm:text-[0.9375rem]">
                    {data.profile?.bio || 'Add an introduction so people can get to know you.'}
                  </p>
                </div>

                <div className="mt-6">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                    Interests
                  </h2>
                  {data.interests?.length > 0 ? (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {data.interests.map((item) => (
                        <span
                          key={item.id}
                          className="rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1 text-xs font-semibold text-[var(--color-text-primary)]"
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

                <div className="mt-6">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                    Connection Intentions (Privacy-Aware)
                  </h2>
                  {visibleIntentions.length > 0 ? (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {visibleIntentions.map((item) => (
                        <span
                          key={item.id}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#8B5CF6]/12 px-3 py-1 text-xs font-semibold text-[#8B5CF6]"
                        >
                          <Sparkles className="h-3 w-3" aria-hidden="true" />
                          {item.name}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                      {data.privacy?.showIntentionsOnProfile
                        ? 'No visible intentions selected.'
                        : 'Intentions are hidden by your privacy settings.'}
                    </p>
                  )}
                </div>
              </section>

              {additionalPhotos.length > 0 && (
                <section className="rounded-3xl connectly-card p-6 sm:p-8">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold">Additional Photos</h2>
                    <Link
                      to="/profile/photos"
                      className="text-xs font-semibold text-[#8B5CF6] hover:underline"
                    >
                      Manage photos
                    </Link>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {additionalPhotos.map((photo, idx) => (
                      <img
                        key={photo.id}
                        src={photo.imageUrl}
                        alt={`Additional photo ${idx + 1}`}
                        loading="lazy"
                        className="aspect-[3/4] w-full rounded-2xl border border-[var(--color-border)] object-cover"
                      />
                    ))}
                  </div>
                </section>
              )}

              <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4">
                <div className="flex items-center gap-2.5 text-xs text-[var(--color-text-secondary)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22C55E]" aria-hidden="true" />
                  <span>
                    Discovery preferences: Ages {data.preferences?.minAge}–{data.preferences?.maxAge} · Within{' '}
                    {data.preferences?.preferredDistance} km
                  </span>
                </div>
              </section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

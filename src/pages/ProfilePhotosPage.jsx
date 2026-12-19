import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { AppHeader } from '../components/common/AppHeader';
import { MobileBottomNav } from '../components/common/MobileBottomNav';
import { PhotoManager } from '../components/profile/PhotoManager';
import { profileApi } from '../utils/profileApi';

export default function ProfilePhotosPage({ theme, onToggleTheme, onNotify }) {
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Manage Photos — Connectly';
  }, []);

  useEffect(() => {
    let active = true;
    profileApi
      .getMyProfile()
      .then((res) => {
        if (active) setPhotos(res.photos || []);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load photos.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--color-bg)] text-[var(--color-text-primary)]">
      <AppHeader theme={theme} onToggleTheme={onToggleTheme} onNotify={onNotify} />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-8 pb-24 sm:px-6 sm:pt-10 md:pb-12">
        <div className="mb-6">
          <Link
            to="/profile"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Profile
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">Manage Profile Photos</h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            Upload up to 6 photos, choose your primary portrait, or reorder how they appear.
          </p>
        </div>

        <div className="rounded-3xl connectly-card p-6 sm:p-8">
          {loading ? (
            <p className="text-sm text-[var(--color-text-secondary)]">Loading photos...</p>
          ) : error ? (
            <p className="text-sm font-medium text-[#EF4444]">{error}</p>
          ) : (
            <PhotoManager
              photos={photos}
              onPhotosChange={setPhotos}
              onNotify={onNotify}
            />
          )}
        </div>
      </main>

      <MobileBottomNav />
    </div>
  );
}

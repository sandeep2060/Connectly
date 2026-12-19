import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { AppHeader } from '../components/common/AppHeader';
import { MobileBottomNav } from '../components/common/MobileBottomNav';
import { Button } from '../components/common/Button';
import { PrivacyEditor } from '../components/profile/PrivacyEditor';
import { profileApi } from '../utils/profileApi';

export default function PrivacySettingsPage({ theme, onToggleTheme, onNotify }) {
  const [privacy, setPrivacy] = useState({
    profileVisibility: 'members',
    showOnlineStatus: true,
    showLastActive: false,
    friendRequestPermission: 'everyone',
    messagePermission: 'connections',
    showIntentionsOnProfile: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Privacy Settings — Connectly';
  }, []);

  useEffect(() => {
    let active = true;
    profileApi
      .getPrivacySettings()
      .then((res) => {
        if (active && res.privacy) setPrivacy(res.privacy);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load privacy settings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (event) => {
    event.preventDefault();
    if (saving) return;
    setError('');
    setSaving(true);
    try {
      const res = await profileApi.updatePrivacySettings(privacy);
      setPrivacy(res.privacy);
      onNotify?.({
        tone: 'success',
        title: 'Privacy settings saved',
        description: 'Your visibility and contact preferences are updated.',
      });
    } catch (err) {
      const message = err?.message || 'Unable to update privacy settings.';
      setError(message);
      onNotify?.({
        tone: 'error',
        title: 'Update failed',
        description: message,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--color-bg)] text-[var(--color-text-primary)]">
      <AppHeader theme={theme} onToggleTheme={onToggleTheme} onNotify={onNotify} />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-8 pb-24 sm:px-6 sm:pt-10 md:pb-12">
        <div className="mb-6">
          <Link
            to="/profile"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Profile
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">Privacy Settings</h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            Control who sees your profile, activity status, friend requests, and messages.
          </p>
        </div>

        <form onSubmit={handleSave} className="rounded-3xl connectly-card p-6 sm:p-8">
          {loading ? (
            <p className="text-sm text-[var(--color-text-secondary)]">
              Loading privacy settings...
            </p>
          ) : (
            <div className="space-y-6">
              {error && (
                <p role="alert" className="text-xs font-medium text-[#EF4444]">
                  {error}
                </p>
              )}

              <PrivacyEditor privacy={privacy} onChange={setPrivacy} />

              <div className="flex justify-end border-t border-[var(--color-border)] pt-5">
                <Button type="submit" variant="primary" size="md" loading={saving}>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>{saving ? 'Saving...' : 'Save Privacy Settings'}</span>
                </Button>
              </div>
            </div>
          )}
        </form>
      </main>

      <MobileBottomNav />
    </div>
  );
}

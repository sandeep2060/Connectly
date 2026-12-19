import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, MapPin, Save, User } from 'lucide-react';
import { AppHeader } from '../components/common/AppHeader';
import { MobileBottomNav } from '../components/common/MobileBottomNav';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { InterestSelector } from '../components/profile/InterestSelector';
import { IntentionSelector } from '../components/profile/IntentionSelector';
import { PreferencesEditor } from '../components/profile/PreferencesEditor';
import { useAuth } from '../context/AuthContext';
import { profileApi } from '../utils/profileApi';

export default function EditProfilePage({ theme, onToggleTheme, onNotify }) {
  const { updateUser } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [interestsCatalog, setInterestsCatalog] = useState([]);
  const [intentionsCatalog, setIntentionsCatalog] = useState([]);

  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState('prefer-not-to-say');
  const [city, setCity] = useState('');
  const [bio, setBio] = useState('');
  const [interestIds, setInterestIds] = useState([]);
  const [intentions, setIntentions] = useState([]);
  const [preferences, setPreferences] = useState({
    minAge: 18,
    maxAge: 45,
    preferredGenders: ['everyone'],
    preferredDistance: 25,
    preferredIntentions: [],
  });

  useEffect(() => {
    document.title = 'Edit Profile — Connectly';
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      profileApi.getInterests(),
      profileApi.getIntentions(),
      profileApi.getMyProfile(),
    ])
      .then(([intRes, intentRes, meRes]) => {
        if (!active) return;
        setInterestsCatalog(intRes.interests || []);
        setIntentionsCatalog(intentRes.intentions || []);

        setFullName(meRes.user.fullName || '');
        setGender(meRes.profile?.gender || 'prefer-not-to-say');
        setCity(meRes.profile?.city || '');
        setBio(meRes.profile?.bio || '');
        setInterestIds((meRes.interests || []).map((i) => i.id));
        setIntentions(
          (meRes.intentions || []).map((i) => ({
            intentionId: i.id,
            isVisible: i.isVisible,
          }))
        );
        if (meRes.preferences) {
          setPreferences(meRes.preferences);
        }
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load profile editor.');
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
    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (city.trim().length < 2) {
      setError('City must be at least 2 characters.');
      return;
    }
    if (bio.trim().length < 10) {
      setError('Bio must be at least 10 characters.');
      return;
    }
    if (interestIds.length === 0) {
      setError('Select at least 1 interest.');
      return;
    }
    if (intentions.length === 0) {
      setError('Select at least 1 connection intention.');
      return;
    }
    if (preferences.minAge < 18 || preferences.maxAge < preferences.minAge) {
      setError('Please provide a valid 18+ age preference range.');
      return;
    }

    setSaving(true);
    try {
      const [updatedProfile] = await Promise.all([
        profileApi.updateMyProfile({
          fullName: fullName.trim(),
          gender,
          city: city.trim(),
          bio: bio.trim(),
          interestIds,
          intentions,
        }),
        profileApi.updatePreferences(preferences),
      ]);

      updateUser({ fullName: updatedProfile.user.fullName });
      onNotify?.({
        tone: 'success',
        title: 'Profile updated',
        description: 'Your changes have been saved.',
      });
      navigate('/profile');
    } catch (err) {
      const message = err?.message || 'Unable to save profile updates.';
      setError(message);
      onNotify?.({
        tone: 'error',
        title: 'Save failed',
        description: message,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--color-bg)] text-[var(--color-text-primary)]">
      <AppHeader theme={theme} onToggleTheme={onToggleTheme} onNotify={onNotify} />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-8 pb-24 sm:px-6 sm:pt-10 md:pb-12">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              to="/profile"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Profile
            </Link>
            <h1 className="mt-2 text-2xl font-bold tracking-tight">Edit Profile</h1>
          </div>
          <Button variant="secondary" size="sm" to="/settings/privacy">
            Manage Privacy
          </Button>
        </div>

        {loading ? (
          <div className="rounded-3xl connectly-card p-10 text-center text-sm text-[var(--color-text-secondary)]">
            Loading editor...
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-[#EF4444]/35 bg-[#EF4444]/10 px-4 py-3 text-xs font-medium text-[#EF4444]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <section className="rounded-3xl connectly-card p-6 sm:p-8 space-y-4">
              <h2 className="text-lg font-bold">Basic Details</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Full name"
                  name="fullName"
                  icon={User}
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
                <Input
                  label="City"
                  name="city"
                  icon={MapPin}
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="edit-gender"
                  className="block text-sm font-medium text-[var(--color-text-primary)]"
                >
                  Gender
                </label>
                <select
                  id="edit-gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text-primary)] focus:border-[#8B5CF6] focus:outline-none"
                >
                  <option value="woman">Woman</option>
                  <option value="man">Man</option>
                  <option value="non-binary">Non-binary</option>
                  <option value="prefer-not-to-say">Prefer not to say</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="edit-bio"
                    className="text-sm font-medium text-[var(--color-text-primary)]"
                  >
                    Bio
                  </label>
                  <span className="text-xs text-[var(--color-text-muted)]">
                    {bio.length}/500
                  </span>
                </div>
                <textarea
                  id="edit-bio"
                  rows={4}
                  maxLength={500}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 text-sm text-[var(--color-text-primary)] focus:border-[#8B5CF6] focus:outline-none"
                />
              </div>
            </section>

            <section className="rounded-3xl connectly-card p-6 sm:p-8 space-y-4">
              <h2 className="text-lg font-bold">Interests</h2>
              <InterestSelector
                catalog={interestsCatalog}
                selectedIds={interestIds}
                onChange={setInterestIds}
              />
            </section>

            <section className="rounded-3xl connectly-card p-6 sm:p-8 space-y-4">
              <h2 className="text-lg font-bold">Connection Intentions</h2>
              <IntentionSelector
                catalog={intentionsCatalog}
                selectedIntentions={intentions}
                onChange={setIntentions}
              />
            </section>

            <section className="rounded-3xl connectly-card p-6 sm:p-8 space-y-4">
              <h2 className="text-lg font-bold">Discovery Preferences</h2>
              <PreferencesEditor
                preferences={preferences}
                intentionsCatalog={intentionsCatalog}
                onChange={setPreferences}
              />
            </section>

            <div className="flex justify-end gap-3">
              <Button variant="secondary" size="md" to="/profile">
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="md" loading={saving}>
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{saving ? 'Saving...' : 'Save Changes'}</span>
              </Button>
            </div>
          </form>
        )}
      </main>

      <MobileBottomNav />
    </div>
  );
}

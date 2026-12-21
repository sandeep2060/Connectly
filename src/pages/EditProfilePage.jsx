import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  AtSign,
  Camera,
  CheckCircle2,
  Clock,
  Compass,
  Heart,
  Loader2,
  MapPin,
  Save,
  Shield,
  Sparkles,
  Star,
  User,
} from 'lucide-react';
import { AppHeader } from '../components/common/AppHeader';
import { MobileBottomNav } from '../components/common/MobileBottomNav';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { InterestSelector } from '../components/profile/InterestSelector';
import { IntentionSelector } from '../components/profile/IntentionSelector';
import { PreferencesEditor } from '../components/profile/PreferencesEditor';
import { useAuth } from '../context/AuthContext';
import { prepareProfilePhotoForUpload } from '../utils/imageCompression';
import { profileApi } from '../utils/profileApi';

function formatLockDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { dateStyle: 'medium' });
}

export default function EditProfilePage({ theme, onToggleTheme, onNotify }) {
  const { updateUser } = useAuth();
  const navigate = useNavigate();
  const photoInputRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [switchingPrimaryId, setSwitchingPrimaryId] = useState(null);
  const [error, setError] = useState('');
  const [activeSection, setActiveSection] = useState('all'); // 'all' | 'identity' | 'interests' | 'intentions' | 'preferences'

  const [interestsCatalog, setInterestsCatalog] = useState([]);
  const [intentionsCatalog, setIntentionsCatalog] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [completionPct, setCompletionPct] = useState(100);

  const [fullName, setFullName] = useState('');
  const [initialUsername, setInitialUsername] = useState('');
  const [username, setUsername] = useState('');
  const [canChangeUsername, setCanChangeUsername] = useState(true);
  const [usernameDaysRemaining, setUsernameDaysRemaining] = useState(0);
  const [nextUsernameChangeAt, setNextUsernameChangeAt] = useState(null);
  const [usernameCheck, setUsernameCheck] = useState({
    status: 'idle', // 'idle' | 'checking' | 'available' | 'taken' | 'invalid'
    message: '',
  });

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
        setPhotos(meRes.photos || []);
        setCompletionPct(meRes.completion?.percentage ?? 100);

        setFullName(meRes.user.fullName || '');
        const currentUsername = meRes.user.username || '';
        setInitialUsername(currentUsername);
        setUsername(currentUsername);
        setCanChangeUsername(
          meRes.user.canChangeUsername !== undefined
            ? Boolean(meRes.user.canChangeUsername)
            : true
        );
        setUsernameDaysRemaining(meRes.user.usernameDaysRemaining || 0);
        setNextUsernameChangeAt(meRes.user.nextUsernameChangeAt || null);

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

  const normalizedDraftUsername = useMemo(
    () => username.trim().replace(/^@+/, '').toLowerCase(),
    [username]
  );

  // Live username uniqueness check
  useEffect(() => {
    if (loading) return undefined;

    if (!normalizedDraftUsername || normalizedDraftUsername === initialUsername) {
      setUsernameCheck({ status: 'idle', message: '' });
      return undefined;
    }

    if (!/^[a-z0-9_]{3,30}$/.test(normalizedDraftUsername)) {
      setUsernameCheck({
        status: 'invalid',
        message: 'Use 3–30 lowercase letters, numbers, or underscores.',
      });
      return undefined;
    }

    let active = true;
    setUsernameCheck({ status: 'checking', message: 'Checking availability...' });

    const timer = window.setTimeout(async () => {
      try {
        const res = await profileApi.checkUsernameAvailability(normalizedDraftUsername);
        if (!active) return;
        if (res.available) {
          setUsernameCheck({
            status: 'available',
            message: `@${res.username} is available`,
          });
        } else {
          setUsernameCheck({
            status: res.valid ? 'taken' : 'invalid',
            message: res.message || 'User already exists.',
          });
        }
      } catch {
        if (active) setUsernameCheck({ status: 'idle', message: '' });
      }
    }, 280);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [normalizedDraftUsername, initialUsername, loading]);

  const primaryPhoto = useMemo(
    () => photos.find((p) => p.isPrimary) || photos[0] || null,
    [photos]
  );

  const handleProfilePicUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || uploadingPhoto) return;

    setUploadingPhoto(true);
    setError('');
    try {
      const prepared = await prepareProfilePhotoForUpload(file);
      const uploadRes = await profileApi.uploadPhoto(prepared);
      let nextPhotos = uploadRes.photos || [];

      // Immediately make the newly uploaded photo the primary profile picture
      if (uploadRes.photo?.id && !uploadRes.photo.isPrimary) {
        const primaryRes = await profileApi.setPrimaryPhoto(uploadRes.photo.id);
        nextPhotos = primaryRes.photos || nextPhotos;
      }

      setPhotos(nextPhotos);
      onNotify?.({
        tone: 'success',
        title: 'Profile photo updated',
        description: 'Your new profile picture is now active.',
      });
    } catch (err) {
      const message = err?.message || 'Unable to update profile picture.';
      setError(message);
      onNotify?.({
        tone: 'error',
        title: 'Photo upload failed',
        description: message,
      });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleQuickSwitchPrimary = async (photoId) => {
    if (switchingPrimaryId || uploadingPhoto) return;
    setSwitchingPrimaryId(photoId);
    try {
      const res = await profileApi.setPrimaryPhoto(photoId);
      setPhotos(res.photos || []);
      onNotify?.({
        tone: 'success',
        title: 'Profile picture changed',
        description: 'Selected photo is now your primary profile picture.',
      });
    } catch (err) {
      onNotify?.({
        tone: 'error',
        title: 'Could not switch photo',
        description: err?.message || 'Please try again.',
      });
    } finally {
      setSwitchingPrimaryId(null);
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (saving) return;

    setError('');
    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }

    const usernameChanged = normalizedDraftUsername !== initialUsername;
    if (usernameChanged) {
      if (!canChangeUsername) {
        setError(
          `You can only change your username once every 45 days. Try again in ${usernameDaysRemaining} day(s).`
        );
        return;
      }
      if (!/^[a-z0-9_]{3,30}$/.test(normalizedDraftUsername)) {
        setError('Username must be 3–30 characters using letters, numbers, or underscores.');
        return;
      }
      if (usernameCheck.status === 'taken') {
        setError('User already exists. Please choose a different username.');
        return;
      }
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
      const payload = {
        fullName: fullName.trim(),
        gender,
        city: city.trim(),
        bio: bio.trim(),
        interestIds,
        intentions,
      };
      if (usernameChanged) {
        payload.username = normalizedDraftUsername;
      }

      const [updatedProfile] = await Promise.all([
        profileApi.updateMyProfile(payload),
        profileApi.updatePreferences(preferences),
      ]);

      updateUser({
        fullName: updatedProfile.user.fullName,
        username: updatedProfile.user.username,
      });

      onNotify?.({
        tone: 'success',
        title: 'Profile updated',
        description: usernameChanged
          ? `Saved! Your username is now @${updatedProfile.user.username}.`
          : 'Your profile changes have been saved.',
      });
      navigate('/profile');
    } catch (err) {
      const message =
        err?.fieldErrors?.username ||
        err?.message ||
        'Unable to save profile updates.';
      setError(message);
      if (err?.code === 'USERNAME_ALREADY_EXISTS') {
        setUsernameCheck({ status: 'taken', message: 'User already exists.' });
      }
      onNotify?.({
        tone: 'error',
        title: 'Save failed',
        description: message,
      });
    } finally {
      setSaving(false);
    }
  };

  const showSection = (id) => activeSection === 'all' || activeSection === id;

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--color-bg)] text-[var(--color-text-primary)]">
      <AppHeader theme={theme} onToggleTheme={onToggleTheme} onNotify={onNotify} />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-6 pb-28 sm:px-6 sm:pt-8 md:pb-14">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              to="/profile"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Profile
            </Link>
            <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Edit Profile
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/settings/privacy"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 text-xs font-semibold text-[var(--color-text-primary)] hover:border-[#8B5CF6]"
            >
              <Shield className="h-3.5 w-3.5 text-[#8B5CF6]" aria-hidden="true" />
              <span>Privacy</span>
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="rounded-3xl connectly-card p-10 text-center text-sm text-[var(--color-text-secondary)]">
            Loading editor...
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            {/* Attractive Profile Pic & Identity Hero Card */}
            <section className="overflow-hidden rounded-3xl connectly-card">
              <div className="h-24 w-full connectly-gradient-bg opacity-90 sm:h-28" />
              <div className="px-5 pb-6 sm:px-8">
                <div className="-mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
                  <div className="flex items-end gap-4">
                    <div className="relative shrink-0">
                      <div className="rounded-full bg-[var(--color-surface)] p-1 shadow-lg">
                        {primaryPhoto ? (
                          <img
                            src={primaryPhoto.imageUrl}
                            alt="Current profile picture"
                            className="h-24 w-24 rounded-full object-cover sm:h-28 sm:w-28"
                          />
                        ) : (
                          <div className="flex h-24 w-24 items-center justify-center rounded-full connectly-gradient-bg text-3xl font-extrabold text-white sm:h-28 sm:w-28">
                            {(fullName || 'M').charAt(0).toUpperCase()}
                          </div>
                        )}
                      </div>

                      <input
                        ref={photoInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleProfilePicUpload}
                        className="sr-only"
                        id="edit-profile-pic-input"
                      />
                      <button
                        type="button"
                        disabled={uploadingPhoto}
                        onClick={() => photoInputRef.current?.click()}
                        aria-label="Change profile picture"
                        className="absolute bottom-1 right-1 inline-flex h-9 w-9 items-center justify-center rounded-full border-2 border-[var(--color-surface)] connectly-gradient-bg text-white shadow-md transition-transform hover:scale-105 cursor-pointer"
                      >
                        {uploadingPhoto ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Camera className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    <div className="pb-1">
                      <p className="text-lg font-extrabold tracking-tight sm:text-xl">
                        {fullName || 'Member'}
                      </p>
                      <p className="text-xs font-semibold text-[#8B5CF6]">
                        @{normalizedDraftUsername || initialUsername || 'member'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={uploadingPhoto || photos.length >= 6}
                      onClick={() => photoInputRef.current?.click()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl connectly-gradient-bg px-4 text-xs font-bold text-white shadow-xs transition-opacity disabled:opacity-55 cursor-pointer"
                    >
                      <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {uploadingPhoto
                          ? 'Uploading...'
                          : photos.length >= 6
                            ? '6/6 Photos Full'
                            : 'Change Profile Pic'}
                      </span>
                    </button>
                    <Link
                      to="/profile/photos"
                      className="inline-flex h-9 items-center rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 text-xs font-semibold hover:border-[#8B5CF6]"
                    >
                      Manage gallery ({photos.length}/6)
                    </Link>
                  </div>
                </div>

                {/* Quick Switch Primary Avatar Strip */}
                {photos.length > 0 && (
                  <div className="mt-5 border-t border-[var(--color-border)] pt-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-secondary)]">
                      Tap a photo to set as your Profile Picture
                    </p>
                    <div className="mt-2.5 flex gap-2.5 overflow-x-auto pb-1">
                      {photos.map((photo) => (
                        <button
                          key={photo.id}
                          type="button"
                          disabled={switchingPrimaryId === photo.id}
                          onClick={() => handleQuickSwitchPrimary(photo.id)}
                          className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 transition-all cursor-pointer ${
                            photo.isPrimary
                              ? 'border-[#8B5CF6] ring-2 ring-[#8B5CF6]/30'
                              : 'border-[var(--color-border)] opacity-80 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={photo.imageUrl}
                            alt="Uploaded profile option"
                            className="h-full w-full object-cover"
                          />
                          {photo.isPrimary && (
                            <span className="absolute bottom-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#8B5CF6] text-white shadow-xs">
                              <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Completion Bar */}
                <div className="mt-4 flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--color-bg)]">
                    <div
                      className="h-full rounded-full connectly-gradient-bg transition-all"
                      style={{ width: `${completionPct}%` }}
                    />
                  </div>
                  <span className="text-xs font-bold text-[#8B5CF6]">
                    {completionPct}% complete
                  </span>
                </div>
              </div>
            </section>

            {/* Quick Section Filter Pills */}
            <div className="flex gap-2 overflow-x-auto pb-1">
              {[
                { id: 'all', label: 'All Sections', icon: Sparkles },
                { id: 'identity', label: 'Identity & @Username', icon: User },
                { id: 'interests', label: 'Interests', icon: Heart },
                { id: 'intentions', label: 'Intentions', icon: Star },
                { id: 'preferences', label: 'Discovery', icon: Compass },
              ].map((pill) => {
                const Icon = pill.icon;
                const active = activeSection === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setActiveSection(pill.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'connectly-gradient-bg text-white shadow-xs'
                        : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{pill.label}</span>
                  </button>
                );
              })}
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-[#EF4444]/35 bg-[#EF4444]/10 px-4 py-3 text-xs font-medium text-[#EF4444]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {showSection('identity') && (
              <section className="rounded-3xl connectly-card p-6 sm:p-8 space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold">Identity &amp; Username</h2>
                    <p className="text-xs text-[var(--color-text-secondary)]">
                      Keep your name, unique @username, city, and bio meaningful so matches know who you are.
                    </p>
                  </div>
                </div>

                {/* Unique Username Input + 45-Day Policy */}
                <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="edit-username"
                      className="text-sm font-bold text-[var(--color-text-primary)]"
                    >
                      Unique Username
                    </label>
                    {canChangeUsername ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#22C55E]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#22C55E]">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        Changeable once every 45 days
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F59E0B]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#F59E0B]">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        Locked · {usernameDaysRemaining}d left
                      </span>
                    )}
                  </div>

                  <div className="relative flex items-center">
                    <AtSign
                      className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#8B5CF6]"
                      aria-hidden="true"
                    />
                    <input
                      id="edit-username"
                      name="username"
                      type="text"
                      value={username}
                      disabled={!canChangeUsername}
                      onChange={(e) =>
                        setUsername(
                          e.target.value.replace(/^@+/, '').toLowerCase().replace(/\s+/g, '')
                        )
                      }
                      maxLength={30}
                      placeholder="your_unique_username"
                      className="h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] pl-10 pr-4 text-sm font-medium text-[var(--color-text-primary)] focus:border-[#8B5CF6] focus:outline-none disabled:cursor-not-allowed disabled:opacity-65"
                    />
                  </div>

                  {!canChangeUsername ? (
                    <p className="text-xs text-[var(--color-text-secondary)]">
                      You already changed your username recently. Next change unlocks in{' '}
                      <strong>{usernameDaysRemaining} day(s)</strong>
                      {nextUsernameChangeAt ? ` (${formatLockDate(nextUsernameChangeAt)})` : ''}.
                    </p>
                  ) : usernameCheck.status === 'checking' ? (
                    <p className="flex items-center gap-1.5 text-xs text-[var(--color-text-secondary)]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#8B5CF6]" aria-hidden="true" />
                      <span>{usernameCheck.message}</span>
                    </p>
                  ) : usernameCheck.status === 'available' ? (
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-[#22C55E]">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{usernameCheck.message}</span>
                    </p>
                  ) : usernameCheck.status === 'taken' || usernameCheck.status === 'invalid' ? (
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-[#EF4444]">
                      <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{usernameCheck.message}</span>
                    </p>
                  ) : (
                    <p className="text-xs text-[var(--color-text-muted)]">
                      Letters, numbers, and underscores only (3–30 chars). Must be unique across all Connectly users.
                    </p>
                  )}
                </div>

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
                      About You (Bio)
                    </label>
                    <span className="text-xs text-[var(--color-text-muted)]">
                      {bio.length}/500
                    </span>
                  </div>
                  <textarea
                    id="edit-bio"
                    rows={4}
                    maxLength={500}
                    placeholder="Share your favorite weekend plans, hobbies, or what makes a great conversation..."
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 text-sm text-[var(--color-text-primary)] focus:border-[#8B5CF6] focus:outline-none"
                  />
                </div>
              </section>
            )}

            {showSection('interests') && (
              <section className="rounded-3xl connectly-card p-6 sm:p-8 space-y-4">
                <div>
                  <h2 className="text-lg font-bold">Interests</h2>
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    Used to highlight shared passions and rank better matches on Discover.
                  </p>
                </div>
                <InterestSelector
                  catalog={interestsCatalog}
                  selectedIds={interestIds}
                  onChange={setInterestIds}
                />
              </section>
            )}

            {showSection('intentions') && (
              <section className="rounded-3xl connectly-card p-6 sm:p-8 space-y-4">
                <div>
                  <h2 className="text-lg font-bold">Connection Intentions</h2>
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    Let people know what you are looking for and control visibility per badge.
                  </p>
                </div>
                <IntentionSelector
                  catalog={intentionsCatalog}
                  selectedIntentions={intentions}
                  onChange={setIntentions}
                />
              </section>
            )}

            {showSection('preferences') && (
              <section className="rounded-3xl connectly-card p-6 sm:p-8 space-y-4">
                <div>
                  <h2 className="text-lg font-bold">Discovery Preferences</h2>
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    Tailors who appears first for you in Discover.
                  </p>
                </div>
                <PreferencesEditor
                  preferences={preferences}
                  intentionsCatalog={intentionsCatalog}
                  onChange={setPreferences}
                />
              </section>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm">
              <Button variant="secondary" size="md" to="/profile">
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={saving}
                disabled={usernameCheck.status === 'taken'}
              >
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

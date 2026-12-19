import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, m } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lock,
  MapPin,
  Pencil,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AppHeader } from '../components/common/AppHeader';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { PhotoManager } from '../components/profile/PhotoManager';
import { InterestSelector } from '../components/profile/InterestSelector';
import { IntentionSelector } from '../components/profile/IntentionSelector';
import { PreferencesEditor } from '../components/profile/PreferencesEditor';
import { PrivacyEditor } from '../components/profile/PrivacyEditor';
import { useAuth } from '../context/AuthContext';
import { profileApi } from '../utils/profileApi';

const STEPS = [
  { id: 1, label: 'Basic Info', title: 'Tell us about yourself' },
  { id: 2, label: 'Photos', title: 'Add your profile photos' },
  { id: 3, label: 'Interests', title: 'Pick what you enjoy' },
  { id: 4, label: 'Intentions', title: 'What brings you to Connectly?' },
  { id: 5, label: 'Preferences', title: 'Set discovery preferences' },
  { id: 6, label: 'Privacy', title: 'Choose your privacy defaults' },
  { id: 7, label: 'Review', title: 'Review & complete profile' },
];

const GENDER_CHOICES = [
  { value: 'woman', label: 'Woman' },
  { value: 'man', label: 'Man' },
  { value: 'non-binary', label: 'Non-binary' },
  { value: 'prefer-not-to-say', label: 'Prefer not to say' },
  { value: 'other', label: 'Other' },
];

const DEFAULT_DRAFT = {
  step: 1,
  gender: '',
  city: '',
  bio: '',
  interestIds: [],
  intentions: [],
  preferences: {
    minAge: 21,
    maxAge: 38,
    preferredGenders: ['everyone'],
    preferredDistance: 25,
    preferredIntentions: [],
  },
  privacy: {
    profileVisibility: 'members',
    showOnlineStatus: true,
    showLastActive: false,
    friendRequestPermission: 'everyone',
    messagePermission: 'connections',
    showIntentionsOnProfile: true,
  },
};

function getDraftStorageKey(userId) {
  return userId ? `connectly-onboarding-draft:${userId}` : null;
}

export default function OnboardingPage({ theme, onToggleTheme, onNotify }) {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [stepError, setStepError] = useState('');

  const [interestsCatalog, setInterestsCatalog] = useState([]);
  const [intentionsCatalog, setIntentionsCatalog] = useState([]);
  const [profileBundle, setProfileBundle] = useState(null);
  const [photos, setPhotos] = useState([]);

  const [draft, setDraft] = useState(() => {
    const key = getDraftStorageKey(user?.id);
    if (key) {
      try {
        const raw = window.sessionStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          return {
            ...DEFAULT_DRAFT,
            ...parsed,
            preferences: { ...DEFAULT_DRAFT.preferences, ...(parsed.preferences || {}) },
            privacy: { ...DEFAULT_DRAFT.privacy, ...(parsed.privacy || {}) },
          };
        }
      } catch {
        // Ignore invalid draft storage.
      }
    }
    return DEFAULT_DRAFT;
  });

  useEffect(() => {
    document.title = 'Onboarding — Connectly';
  }, []);

  useEffect(() => {
    let active = true;

    async function loadInitialData() {
      setLoading(true);
      setLoadError('');
      try {
        const [interestsRes, intentionsRes, meRes] = await Promise.all([
          profileApi.getInterests(),
          profileApi.getIntentions(),
          profileApi.getMyProfile(),
        ]);

        if (!active) return;

        if (meRes?.user?.onboardingCompleted) {
          updateUser({ onboardingCompleted: true });
          navigate('/dashboard', { replace: true });
          return;
        }

        setInterestsCatalog(interestsRes.interests || []);
        setIntentionsCatalog(intentionsRes.intentions || []);
        setProfileBundle(meRes);
        setPhotos(meRes.photos || []);

        setDraft((prev) => ({
          ...prev,
          gender: prev.gender || meRes.profile?.gender || '',
          city: prev.city || meRes.profile?.city || '',
          bio: prev.bio || meRes.profile?.bio || '',
          interestIds:
            prev.interestIds.length > 0
              ? prev.interestIds
              : (meRes.interests || []).map((i) => i.id),
          intentions:
            prev.intentions.length > 0
              ? prev.intentions
              : (meRes.intentions || []).map((i) => ({
                  intentionId: i.id,
                  isVisible: i.isVisible,
                })),
        }));
      } catch (err) {
        if (active) {
          setLoadError(err?.message || 'Unable to load onboarding details.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadInitialData();
    return () => {
      active = false;
    };
  }, [navigate, updateUser]);

  // Persist non-sensitive onboarding draft across browser refreshes.
  useEffect(() => {
    const key = getDraftStorageKey(user?.id);
    if (!key || loading) return;
    try {
      window.sessionStorage.setItem(key, JSON.stringify(draft));
    } catch {
      // Ignore storage quota errors.
    }
  }, [draft, user?.id, loading]);

  const currentStep = draft.step;
  const currentStepMeta = STEPS[currentStep - 1] || STEPS[0];

  const completionPreview = useMemo(() => {
    const parts = [
      Boolean(draft.gender && draft.city.trim().length >= 2 && draft.bio.trim().length >= 10),
      photos.length > 0,
      draft.interestIds.length > 0,
      draft.intentions.length > 0,
      draft.preferences.minAge >= 18 && draft.preferences.maxAge >= draft.preferences.minAge,
      Boolean(draft.privacy.profileVisibility),
    ];
    const doneCount = parts.filter(Boolean).length;
    return Math.round((doneCount / parts.length) * 100);
  }, [draft, photos.length]);

  const validateCurrentStep = (stepNumber) => {
    if (stepNumber === 1) {
      if (!draft.gender) return 'Please select a gender option.';
      if (draft.city.trim().length < 2) return 'Please enter your city (at least 2 characters).';
      if (draft.bio.trim().length < 10) return 'Please write a short introduction (at least 10 characters).';
    }
    if (stepNumber === 3 && draft.interestIds.length === 0) {
      return 'Please select at least 1 interest to continue.';
    }
    if (stepNumber === 4 && draft.intentions.length === 0) {
      return 'Please choose at least 1 connection intention.';
    }
    if (stepNumber === 5) {
      if (draft.preferences.minAge < 18) return 'Minimum preferred age must be at least 18.';
      if (draft.preferences.maxAge < draft.preferences.minAge) {
        return 'Maximum age must be greater than or equal to minimum age.';
      }
      if (draft.preferences.maxAge > 100) return 'Maximum age must be 100 or under.';
    }
    return '';
  };

  const goToStep = (nextStep) => {
    setStepError('');
    setDraft((prev) => ({ ...prev, step: Math.max(1, Math.min(STEPS.length, nextStep)) }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNext = () => {
    const err = validateCurrentStep(currentStep);
    if (err) {
      setStepError(err);
      return;
    }
    goToStep(currentStep + 1);
  };

  const handleCompleteOnboarding = async () => {
    if (submitting) return;

    for (const stepNum of [1, 3, 4, 5]) {
      const err = validateCurrentStep(stepNum);
      if (err) {
        setStepError(err);
        goToStep(stepNum);
        return;
      }
    }

    setStepError('');
    setSubmitting(true);

    try {
      const completed = await profileApi.completeOnboarding({
        gender: draft.gender,
        city: draft.city.trim(),
        bio: draft.bio.trim(),
        interestIds: draft.interestIds,
        intentions: draft.intentions,
        preferences: draft.preferences,
        privacy: draft.privacy,
      });

      const key = getDraftStorageKey(user?.id);
      if (key) {
        try {
          window.sessionStorage.removeItem(key);
        } catch {
          // Ignore cleanup errors.
        }
      }

      updateUser({ onboardingCompleted: true, fullName: completed.user.fullName });
      onNotify?.({
        tone: 'success',
        title: 'Profile setup complete',
        description: 'Welcome to Connectly! Your profile is now saved.',
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const message = err?.message || 'Unable to complete onboarding right now.';
      setStepError(message);
      onNotify?.({
        tone: 'error',
        title: 'Could not complete onboarding',
        description: message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const selectedInterests = interestsCatalog.filter((item) =>
    draft.interestIds.includes(item.id)
  );
  const selectedIntentionsDetailed = draft.intentions
    .map((entry) => {
      const meta = intentionsCatalog.find((i) => i.id === entry.intentionId);
      return meta ? { ...meta, isVisible: entry.isVisible } : null;
    })
    .filter(Boolean);

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--color-bg)] text-[var(--color-text-primary)]">
      <AppHeader
        theme={theme}
        onToggleTheme={onToggleTheme}
        onNotify={onNotify}
        minimal
      />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
        {loading ? (
          <div className="flex min-h-[320px] items-center justify-center rounded-3xl connectly-card p-8">
            <p className="text-sm font-medium text-[var(--color-text-secondary)]">
              Loading your onboarding setup...
            </p>
          </div>
        ) : loadError ? (
          <div className="rounded-3xl connectly-card p-8 text-center">
            <p className="text-sm font-medium text-[#EF4444]">{loadError}</p>
            <div className="mt-4">
              <Button variant="primary" size="md" onClick={() => window.location.reload()}>
                Retry
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Step progress header */}
            <div className="rounded-3xl connectly-card p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#8B5CF6]">
                    Step {currentStep} of {STEPS.length}
                  </p>
                  <h1 className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">
                    {currentStepMeta.title}
                  </h1>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1 text-xs font-semibold text-[var(--color-text-secondary)]">
                  <Sparkles className="h-3.5 w-3.5 text-[#EC4899]" aria-hidden="true" />
                  {completionPreview}% profile ready
                </span>
              </div>

              <div className="mt-4 grid grid-cols-7 gap-1.5" aria-label="Onboarding progress">
                {STEPS.map((step) => {
                  const active = step.id === currentStep;
                  const passed = step.id < currentStep;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => step.id <= currentStep && goToStep(step.id)}
                      disabled={step.id > currentStep}
                      aria-label={`Step ${step.id}: ${step.label}`}
                      className={`h-2 rounded-full transition-colors ${
                        active
                          ? 'connectly-gradient-bg'
                          : passed
                            ? 'bg-[#8B5CF6]/55 cursor-pointer'
                            : 'bg-[var(--color-border)]'
                      }`}
                    />
                  );
                })}
              </div>

              <div className="mt-3 hidden grid-cols-7 gap-1.5 text-center sm:grid">
                {STEPS.map((step) => (
                  <span
                    key={step.id}
                    className={`text-[11px] font-medium ${
                      step.id === currentStep
                        ? 'text-[var(--color-text-primary)] font-semibold'
                        : 'text-[var(--color-text-muted)]'
                    }`}
                  >
                    {step.label}
                  </span>
                ))}
              </div>
            </div>

            {stepError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-[#EF4444]/35 bg-[#EF4444]/10 px-4 py-3 text-xs font-medium text-[#EF4444]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{stepError}</span>
              </div>
            )}

            {/* Step body */}
            <AnimatePresence mode="wait">
              <m.section
                key={currentStep}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="rounded-3xl connectly-card p-5 sm:p-8"
              >
                {currentStep === 1 && (
                  <div className="space-y-5">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <label className="block text-sm font-medium text-[var(--color-text-primary)]">
                          Full name
                        </label>
                        <input
                          type="text"
                          readOnly
                          value={profileBundle?.user?.fullName || user?.fullName || ''}
                          className="h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 text-sm text-[var(--color-text-secondary)]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="flex items-center gap-1.5 text-sm font-medium text-[var(--color-text-primary)]">
                          <span>Date of birth</span>
                          <Lock className="h-3.5 w-3.5 text-[var(--color-text-muted)]" aria-hidden="true" />
                        </label>
                        <input
                          type="text"
                          readOnly
                          value={
                            profileBundle?.user?.dateOfBirth
                              ? `${profileBundle.user.dateOfBirth} (${profileBundle.user.age} yrs)`
                              : ''
                          }
                          className="h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 text-sm text-[var(--color-text-secondary)]"
                        />
                        <p className="text-[11px] text-[var(--color-text-muted)]">
                          Locked from registration. Verified support review is required for date-of-birth corrections.
                        </p>
                      </div>
                    </div>

                    <div>
                      <p className="text-sm font-medium text-[var(--color-text-primary)]">
                        Gender <span className="text-[#EC4899]">*</span>
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {GENDER_CHOICES.map((opt) => {
                          const active = draft.gender === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                setStepError('');
                                setDraft((prev) => ({ ...prev, gender: opt.value }));
                              }}
                              className={`rounded-full border px-4 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                                active
                                  ? 'connectly-gradient-bg border-transparent text-white shadow-xs'
                                  : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <Input
                      label="City"
                      name="city"
                      required
                      icon={MapPin}
                      placeholder="e.g., Austin, Toronto, Bengaluru"
                      hint="Only your city name is shared—never your street address."
                      value={draft.city}
                      onChange={(e) => {
                        setStepError('');
                        setDraft((prev) => ({ ...prev, city: e.target.value }));
                      }}
                    />

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="onboarding-bio"
                          className="text-sm font-medium text-[var(--color-text-primary)]"
                        >
                          Short introduction <span className="text-[#EC4899]">*</span>
                        </label>
                        <span className="text-xs text-[var(--color-text-muted)]">
                          {draft.bio.length}/500
                        </span>
                      </div>
                      <textarea
                        id="onboarding-bio"
                        rows={4}
                        maxLength={500}
                        placeholder="Share what you enjoy doing on weekends, favorite topics to talk about, or what kind of friends you're hoping to meet..."
                        value={draft.bio}
                        onChange={(e) => {
                          setStepError('');
                          setDraft((prev) => ({ ...prev, bio: e.target.value }));
                        }}
                        className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/25"
                      />
                    </div>
                  </div>
                )}

                {currentStep === 2 && (
                  <div className="space-y-4">
                    <PhotoManager
                      photos={photos}
                      onPhotosChange={setPhotos}
                      onNotify={onNotify}
                    />
                    <p className="text-xs text-[var(--color-text-secondary)]">
                      Photos are stored via Cloudinary and can also be added, reordered, or replaced anytime from <strong>Profile → Photos</strong>.
                    </p>
                  </div>
                )}

                {currentStep === 3 && (
                  <InterestSelector
                    catalog={interestsCatalog}
                    selectedIds={draft.interestIds}
                    onChange={(interestIds) => {
                      setStepError('');
                      setDraft((prev) => ({ ...prev, interestIds }));
                    }}
                  />
                )}

                {currentStep === 4 && (
                  <IntentionSelector
                    catalog={intentionsCatalog}
                    selectedIntentions={draft.intentions}
                    onChange={(intentions) => {
                      setStepError('');
                      setDraft((prev) => ({ ...prev, intentions }));
                    }}
                  />
                )}

                {currentStep === 5 && (
                  <PreferencesEditor
                    preferences={draft.preferences}
                    intentionsCatalog={intentionsCatalog}
                    onChange={(preferences) => {
                      setStepError('');
                      setDraft((prev) => ({ ...prev, preferences }));
                    }}
                  />
                )}

                {currentStep === 6 && (
                  <PrivacyEditor
                    privacy={draft.privacy}
                    onChange={(privacy) => setDraft((prev) => ({ ...prev, privacy }))}
                  />
                )}

                {currentStep === 7 && (
                  <div className="space-y-6">
                    <div className="grid gap-6 lg:grid-cols-12">
                      {/* Profile preview card */}
                      <div className="lg:col-span-6">
                        <div className="overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg)]">
                          {photos.length > 0 ? (
                            <img
                              src={(photos.find((p) => p.isPrimary) || photos[0]).imageUrl}
                              alt="Primary profile preview"
                              className="aspect-[4/5] w-full object-cover"
                            />
                          ) : (
                            <div className="flex aspect-[4/3] items-center justify-center bg-[var(--color-surface-muted)] text-center p-6">
                              <div>
                                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full connectly-gradient-bg text-lg font-bold text-white">
                                  {(profileBundle?.user?.fullName || 'C').charAt(0).toUpperCase()}
                                </div>
                                <p className="mt-3 text-xs text-[var(--color-text-secondary)]">
                                  No photo uploaded yet (optional during initial setup)
                                </p>
                              </div>
                            </div>
                          )}

                          <div className="p-5">
                            <h2 className="text-xl font-bold">
                              {profileBundle?.user?.fullName}, {profileBundle?.user?.age}
                            </h2>
                            <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-secondary)]">
                              <MapPin className="h-3.5 w-3.5 text-[#EC4899]" aria-hidden="true" />
                              <span>{draft.city}</span>
                              <span>·</span>
                              <span className="capitalize">{draft.gender}</span>
                            </p>
                            <p className="mt-3 text-sm leading-relaxed text-[var(--color-text-primary)]">
                              {draft.bio}
                            </p>

                            <div className="mt-4 flex flex-wrap gap-1.5">
                              {selectedInterests.map((item) => (
                                <span
                                  key={item.id}
                                  className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-secondary)]"
                                >
                                  {item.name}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Review checklist with quick-edit jumps */}
                      <div className="space-y-3 lg:col-span-6">
                        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-semibold">Basic Information</p>
                            <button
                              type="button"
                              onClick={() => goToStep(1)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#8B5CF6] cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              Edit
                            </button>
                          </div>
                          <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                            {draft.city} · {draft.gender}
                          </p>
                        </div>

                        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-semibold">Photos ({photos.length})</p>
                            <button
                              type="button"
                              onClick={() => goToStep(2)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#8B5CF6] cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              Edit
                            </button>
                          </div>
                          <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                            {photos.length > 0
                              ? 'Primary photo selected and ready.'
                              : 'You can upload photos now or anytime later.'}
                          </p>
                        </div>

                        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-semibold">
                              Connection Intentions ({selectedIntentionsDetailed.length})
                            </p>
                            <button
                              type="button"
                              onClick={() => goToStep(4)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#8B5CF6] cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              Edit
                            </button>
                          </div>
                          <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                            {selectedIntentionsDetailed
                              .map((i) => `${i.name}${i.isVisible ? '' : ' (hidden)'}`)
                              .join(', ')}
                          </p>
                        </div>

                        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-semibold">Discovery Preferences</p>
                            <button
                              type="button"
                              onClick={() => goToStep(5)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#8B5CF6] cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              Edit
                            </button>
                          </div>
                          <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                            Ages {draft.preferences.minAge}–{draft.preferences.maxAge} · Within{' '}
                            {draft.preferences.preferredDistance} km
                          </p>
                        </div>

                        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
                          <div className="flex items-center justify-between gap-2">
                            <p className="flex items-center gap-1.5 text-sm font-semibold">
                              <ShieldCheck className="h-4 w-4 text-[#22C55E]" aria-hidden="true" />
                              Privacy Defaults
                            </p>
                            <button
                              type="button"
                              onClick={() => goToStep(6)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#8B5CF6] cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              Edit
                            </button>
                          </div>
                          <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                            Visibility: {draft.privacy.profileVisibility} · Messages:{' '}
                            {draft.privacy.messagePermission.replace('_', ' ')}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Navigation footer */}
                <div className="mt-8 flex flex-col-reverse gap-3 border-t border-[var(--color-border)] pt-6 sm:flex-row sm:items-center sm:justify-between">
                  {currentStep > 1 ? (
                    <Button
                      variant="secondary"
                      size="md"
                      onClick={() => goToStep(currentStep - 1)}
                      disabled={submitting}
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      <span>Back</span>
                    </Button>
                  ) : (
                    <div />
                  )}

                  {currentStep < STEPS.length ? (
                    <Button variant="primary" size="md" onClick={handleNext}>
                      <span>{currentStep === 2 && photos.length === 0 ? 'Skip for now' : 'Continue'}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="lg"
                      onClick={handleCompleteOnboarding}
                      loading={submitting}
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>{submitting ? 'Saving profile...' : 'Complete Profile'}</span>
                    </Button>
                  )}
                </div>
              </m.section>
            </AnimatePresence>
          </div>
        )}
      </main>
    </div>
  );
}

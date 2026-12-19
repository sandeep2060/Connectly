import { Check, MapPinOff } from 'lucide-react';

const PREFERRED_GENDER_OPTIONS = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'woman', label: 'Women' },
  { value: 'man', label: 'Men' },
  { value: 'non-binary', label: 'Non-binary' },
];

export function PreferencesEditor({
  preferences,
  intentionsCatalog = [],
  onChange,
  errors = {},
}) {
  const toggleGender = (value) => {
    const current = preferences.preferredGenders || [];
    if (value === 'everyone') {
      onChange({ ...preferences, preferredGenders: ['everyone'] });
      return;
    }

    const withoutEveryone = current.filter((g) => g !== 'everyone');
    const exists = withoutEveryone.includes(value);
    const next = exists
      ? withoutEveryone.filter((g) => g !== value)
      : [...withoutEveryone, value];

    onChange({
      ...preferences,
      preferredGenders: next.length > 0 ? next : ['everyone'],
    });
  };

  const togglePreferredIntention = (slug) => {
    const current = preferences.preferredIntentions || [];
    const exists = current.includes(slug);
    const next = exists ? current.filter((s) => s !== slug) : [...current, slug];
    onChange({ ...preferences, preferredIntentions: next });
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="pref-min-age"
            className="block text-sm font-medium text-[var(--color-text-primary)]"
          >
            Minimum age (18+)
          </label>
          <input
            id="pref-min-age"
            type="number"
            min={18}
            max={99}
            value={preferences.minAge}
            onChange={(e) =>
              onChange({ ...preferences, minAge: Number(e.target.value || 18) })
            }
            className="h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 text-sm text-[var(--color-text-primary)] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/25"
          />
          {errors.minAge && (
            <p role="alert" className="text-xs font-medium text-[#EF4444]">
              {errors.minAge}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="pref-max-age"
            className="block text-sm font-medium text-[var(--color-text-primary)]"
          >
            Maximum age
          </label>
          <input
            id="pref-max-age"
            type="number"
            min={18}
            max={100}
            value={preferences.maxAge}
            onChange={(e) =>
              onChange({ ...preferences, maxAge: Number(e.target.value || 18) })
            }
            className="h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 text-sm text-[var(--color-text-primary)] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/25"
          />
          {errors.maxAge && (
            <p role="alert" className="text-xs font-medium text-[#EF4444]">
              {errors.maxAge}
            </p>
          )}
        </div>
      </div>

      <div>
        <p className="text-sm font-medium text-[var(--color-text-primary)]">
          Show me people who identify as
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {PREFERRED_GENDER_OPTIONS.map((opt) => {
            const active = (preferences.preferredGenders || []).includes(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => toggleGender(opt.value)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-[#8B5CF6] bg-[#8B5CF6]/12 text-[#8B5CF6]'
                    : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)]'
                }`}
              >
                {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="pref-distance"
            className="text-sm font-medium text-[var(--color-text-primary)]"
          >
            Preferred distance range
          </label>
          <span className="text-sm font-bold text-[#8B5CF6]">
            {preferences.preferredDistance} km
          </span>
        </div>
        <input
          id="pref-distance"
          type="range"
          min={5}
          max={250}
          step={5}
          value={preferences.preferredDistance}
          onChange={(e) =>
            onChange({ ...preferences, preferredDistance: Number(e.target.value) })
          }
          className="mt-2.5 w-full accent-[#8B5CF6] cursor-pointer"
        />
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[var(--color-text-secondary)]">
          <MapPinOff className="h-3.5 w-3.5 shrink-0 text-[#8B5CF6]" aria-hidden="true" />
          <span>Connectly only uses city-level range—exact coordinates are never shown.</span>
        </p>
      </div>

      {intentionsCatalog.length > 0 && (
        <div>
          <p className="text-sm font-medium text-[var(--color-text-primary)]">
            Preferred connection intentions (optional)
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {intentionsCatalog.map((item) => {
              const active = (preferences.preferredIntentions || []).includes(item.slug);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => togglePreferredIntention(item.slug)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-[#EC4899] bg-[#EC4899]/12 text-[#EC4899]'
                      : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)]'
                  }`}
                >
                  {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>{item.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

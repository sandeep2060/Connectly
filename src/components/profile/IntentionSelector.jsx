import { Check, Eye, EyeOff } from 'lucide-react';

export function IntentionSelector({
  catalog = [],
  selectedIntentions = [],
  onChange,
  error = '',
}) {
  const byId = new Map(selectedIntentions.map((item) => [item.intentionId, item]));

  const toggleIntention = (intentionId) => {
    if (byId.has(intentionId)) {
      onChange(selectedIntentions.filter((item) => item.intentionId !== intentionId));
    } else {
      onChange([...selectedIntentions, { intentionId, isVisible: true }]);
    }
  };

  const toggleVisibility = (intentionId) => {
    onChange(
      selectedIntentions.map((item) =>
        item.intentionId === intentionId
          ? { ...item, isVisible: !item.isVisible }
          : item
      )
    );
  };

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-[#8B5CF6]/20 bg-[#8B5CF6]/8 px-3.5 py-2.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
        You control which intentions appear publicly on your profile. Unchecking visibility keeps an intention private for matching preferences only.
      </div>

      <div className="space-y-2.5">
        {catalog.map((item) => {
          const entry = byId.get(item.id);
          const isSelected = Boolean(entry);

          return (
            <div
              key={item.id}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 transition-colors ${
                isSelected
                  ? 'border-[#8B5CF6] bg-[#8B5CF6]/8'
                  : 'border-[var(--color-border)] bg-[var(--color-bg)]'
              }`}
            >
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggleIntention(item.id)}
                className="flex flex-1 items-center gap-3 text-left cursor-pointer"
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                    isSelected
                      ? 'connectly-gradient-bg border-transparent text-white'
                      : 'border-[var(--color-border-strong)] bg-[var(--color-surface)]'
                  }`}
                >
                  {isSelected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                </span>
                <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                  {item.name}
                </span>
              </button>

              {isSelected && (
                <button
                  type="button"
                  onClick={() => toggleVisibility(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    entry.isVisible
                      ? 'border-[#22C55E]/35 bg-[#22C55E]/10 text-[#22C55E]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)]'
                  }`}
                >
                  {entry.isVisible ? (
                    <>
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Shown on profile</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Hidden on profile</span>
                    </>
                  )}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-[#EF4444]">
          {error}
        </p>
      )}
    </div>
  );
}

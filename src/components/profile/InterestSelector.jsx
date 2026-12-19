import { Check, X } from 'lucide-react';

export function InterestSelector({
  catalog = [],
  selectedIds = [],
  onChange,
  error = '',
}) {
  const selectedSet = new Set(selectedIds);
  const selectedItems = catalog.filter((item) => selectedSet.has(item.id));

  const toggleInterest = (id) => {
    if (selectedSet.has(id)) {
      onChange(selectedIds.filter((item) => item !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
          Selected ({selectedItems.length})
        </p>

        {selectedItems.length === 0 ? (
          <p className="mt-2 rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-xs text-[var(--color-text-muted)]">
            Tap any interest below to add it to your profile.
          </p>
        ) : (
          <div className="mt-2 flex flex-wrap gap-2">
            {selectedItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleInterest(item.id)}
                aria-label={`Remove ${item.name}`}
                className="inline-flex items-center gap-1.5 rounded-full connectly-gradient-bg px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-transform active:scale-95 cursor-pointer"
              >
                <span>{item.name}</span>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
          Available Interests
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {catalog.map((item) => {
            const active = selectedSet.has(item.id);
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleInterest(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-[#8B5CF6] bg-[#8B5CF6]/12 text-[#8B5CF6]'
                    : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{item.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-[#EF4444]">
          {error}
        </p>
      )}
    </div>
  );
}

import { AnimatePresence, m } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const TONE_MAP = {
  success: {
    icon: CheckCircle2,
    accent: 'text-[#22C55E]',
    ring: 'border-[#22C55E]/30',
  },
  error: {
    icon: AlertCircle,
    accent: 'text-[#EF4444]',
    ring: 'border-[#EF4444]/30',
  },
  info: {
    icon: Info,
    accent: 'text-[#8B5CF6]',
    ring: 'border-[#8B5CF6]/30',
  },
};

export function Toast({ toast, onDismiss }) {
  const tone = toast ? TONE_MAP[toast.tone] || TONE_MAP.info : TONE_MAP.info;
  const Icon = tone.icon;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:justify-end sm:px-0"
    >
      <AnimatePresence>
        {toast && (
          <m.div
            key={toast.id}
            role="status"
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border bg-[var(--color-surface)] p-4 shadow-xl ${tone.ring}`}
          >
            <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${tone.accent}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              {toast.title && (
                <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                  {toast.title}
                </p>
              )}
              {toast.description && (
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notification"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

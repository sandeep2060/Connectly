import { forwardRef, useId, useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';

export const PasswordInput = forwardRef(function PasswordInput(
  {
    label,
    id,
    error,
    hint,
    className = '',
    containerClassName = '',
    required = false,
    ...props
  },
  ref
) {
  const [visible, setVisible] = useState(false);
  const generatedId = useId();
  const inputId = id || generatedId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  const describedBy = [error ? errorId : null, hint ? hintId : null]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={`space-y-1.5 ${containerClassName}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-[var(--color-text-primary)]"
        >
          {label}
          {required && (
            <span className="ml-0.5 text-[#EC4899]" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <div className="relative">
        <Lock
          className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[var(--color-text-muted)]"
          aria-hidden="true"
        />
        <input
          ref={ref}
          id={inputId}
          type={visible ? 'text' : 'password'}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={describedBy || undefined}
          required={required}
          className={`h-11 w-full rounded-xl border bg-[var(--color-surface)] pl-10 pr-11 text-[0.9375rem] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/25 ${
            error
              ? 'border-[#EF4444] focus:border-[#EF4444] focus:ring-[#EF4444]/20'
              : 'border-[var(--color-border)] hover:border-[var(--color-border-strong)] focus:border-[#8B5CF6]'
          } ${className}`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--color-text-muted)] transition-colors duration-150 hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
        >
          <AnimatePresence mode="wait" initial={false}>
            {visible ? (
              <m.span
                key="hide"
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                transition={{ duration: 0.12 }}
                className="flex items-center justify-center"
              >
                <EyeOff className="h-[18px] w-[18px]" aria-hidden="true" />
              </m.span>
            ) : (
              <m.span
                key="show"
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                transition={{ duration: 0.12 }}
                className="flex items-center justify-center"
              >
                <Eye className="h-[18px] w-[18px]" aria-hidden="true" />
              </m.span>
            )}
          </AnimatePresence>
        </button>
      </div>
      {hint && !error && (
        <p id={hintId} className="text-xs text-[var(--color-text-secondary)]">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-[#EF4444]">
          {error}
        </p>
      )}
    </div>
  );
});

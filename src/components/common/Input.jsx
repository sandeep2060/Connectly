import { forwardRef, useId } from 'react';

export const Input = forwardRef(function Input(
  {
    label,
    id,
    error,
    hint,
    icon: Icon,
    className = '',
    containerClassName = '',
    required = false,
    ...props
  },
  ref
) {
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
        {Icon && (
          <Icon
            className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[var(--color-text-muted)]"
            aria-hidden="true"
          />
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={describedBy || undefined}
          required={required}
          className={`h-11 w-full rounded-xl border bg-[var(--color-surface)] px-3.5 text-[0.9375rem] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/25 ${
            Icon ? 'pl-10' : ''
          } ${
            error
              ? 'border-[#EF4444] focus:border-[#EF4444] focus:ring-[#EF4444]/20'
              : 'border-[var(--color-border)] hover:border-[var(--color-border-strong)] focus:border-[#8B5CF6]'
          } ${className}`}
          {...props}
        />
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

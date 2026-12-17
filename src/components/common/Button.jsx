import { Link } from 'react-router-dom';
import { m } from 'motion/react';
import { Loader2 } from 'lucide-react';

const VARIANT_STYLES = {
  primary:
    'connectly-gradient-bg text-white shadow-sm hover:brightness-105 active:brightness-95 border border-transparent',
  secondary:
    'bg-[var(--color-surface)] text-[var(--color-text-primary)] border border-[var(--color-border)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-muted)]',
  outline:
    'bg-transparent text-[var(--color-text-primary)] border border-[var(--color-border-strong)] hover:bg-[var(--color-surface-muted)]',
  ghost:
    'bg-transparent text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)] border border-transparent',
};

const SIZE_STYLES = {
  sm: 'h-9 px-3.5 text-sm rounded-xl gap-1.5',
  md: 'h-11 px-5 text-sm sm:text-[0.9375rem] rounded-xl gap-2',
  lg: 'h-12 px-6 text-base rounded-2xl gap-2.5',
};

const MotionLink = m.create(Link);

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  to,
  href,
  loading = false,
  disabled = false,
  fullWidth = false,
  className = '',
  type = 'button',
  ...props
}) {
  const baseClass = `inline-flex items-center justify-center font-semibold tracking-[-0.01em] transition-colors duration-150 select-none cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${VARIANT_STYLES[variant] || VARIANT_STYLES.primary} ${SIZE_STYLES[size] || SIZE_STYLES.md} ${fullWidth ? 'w-full' : ''} ${className}`;

  const motionProps =
    disabled || loading
      ? {}
      : {
          whileHover: { y: -1 },
          whileTap: { scale: 0.98 },
          transition: { duration: 0.12, ease: 'easeOut' },
        };

  if (to) {
    return (
      <MotionLink to={to} className={baseClass} {...motionProps} {...props}>
        {children}
      </MotionLink>
    );
  }

  if (href) {
    return (
      <m.a href={href} className={baseClass} {...motionProps} {...props}>
        {children}
      </m.a>
    );
  }

  return (
    <m.button
      type={type}
      disabled={disabled || loading}
      className={baseClass}
      {...motionProps}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </m.button>
  );
}

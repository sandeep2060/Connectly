import { Link } from 'react-router-dom';

export function Logo({ to = '/', compact = false, className = '' }) {
  return (
    <Link
      to={to}
      className={`inline-flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] ${className}`}
      aria-label="Connectly home"
    >
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl connectly-gradient-bg shadow-sm">
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="text-white"
        >
          <circle cx="9.25" cy="12" r="5" stroke="currentColor" strokeWidth="2.2" />
          <circle
            cx="14.75"
            cy="12"
            r="5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeOpacity="0.9"
          />
        </svg>
      </span>
      {!compact && (
        <span className="text-[1.125rem] font-bold tracking-tight text-[var(--color-text-primary)]">
          Connectly
        </span>
      )}
    </Link>
  );
}

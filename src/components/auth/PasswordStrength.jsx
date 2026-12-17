import { Check, Circle } from 'lucide-react';
import { getPasswordRequirements, getPasswordStrength } from '../../utils/validation';

const BAR_COLORS = {
  neutral: 'bg-[var(--color-border)]',
  danger: 'bg-[#EF4444]',
  warning: 'bg-[#F59E0B]',
  primary: 'bg-[#8B5CF6]',
  success: 'bg-[#22C55E]',
};

const LABEL_COLORS = {
  neutral: 'text-[var(--color-text-muted)]',
  danger: 'text-[#EF4444]',
  warning: 'text-[#F59E0B]',
  primary: 'text-[#8B5CF6]',
  success: 'text-[#22C55E]',
};

export function PasswordStrength({ password }) {
  const requirements = getPasswordRequirements(password);
  const strength = getPasswordStrength(password);

  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--color-text-secondary)]">
          Password strength
        </span>
        <span className={`text-xs font-semibold ${LABEL_COLORS[strength.tone]}`}>
          {strength.label}
        </span>
      </div>

      <div className="mt-2 grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((segment) => {
          const active = strength.score >= segment;
          return (
            <span
              key={segment}
              className={`h-1.5 rounded-full transition-colors duration-200 ${
                active ? BAR_COLORS[strength.tone] : 'bg-[var(--color-border)]'
              }`}
            />
          );
        })}
      </div>

      <ul className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2" aria-label="Password requirements">
        {requirements.map((item) => (
          <li
            key={item.id}
            className={`flex items-center gap-1.5 text-xs transition-colors ${
              item.met ? 'font-medium text-[#22C55E]' : 'text-[var(--color-text-secondary)]'
            }`}
          >
            {item.met ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-[#22C55E]" aria-hidden="true" />
            ) : (
              <Circle
                className="h-3.5 w-3.5 shrink-0 text-[var(--color-text-muted)]"
                aria-hidden="true"
              />
            )}
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

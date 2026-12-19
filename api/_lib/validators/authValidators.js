import { z } from 'zod';
import { calculateAgeYears, isFutureIsoDate, parseStrictIsoDate } from '../utils/date.js';

export function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

export const registerSchema = z.object({
  fullName: z
    .string({ required_error: 'Full name is required.' })
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(80, 'Full name must be 80 characters or fewer.'),
  email: z
    .string({ required_error: 'Email address is required.' })
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address.')
    .max(255, 'Email address must be 255 characters or fewer.'),
  password: z
    .string({ required_error: 'Password is required.' })
    .min(8, 'Password must be at least 8 characters long.')
    .max(128, 'Password must be 128 characters or fewer.')
    .regex(/[A-Z]/, 'Password must include at least one uppercase letter.')
    .regex(/\d/, 'Password must include at least one number.')
    .regex(/[^A-Za-z0-9]/, 'Password must include at least one special character.'),
  dateOfBirth: z
    .string({ required_error: 'Date of birth is required.' })
    .trim()
    .superRefine((val, ctx) => {
      const parsed = parseStrictIsoDate(val);
      if (!parsed) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Please provide a valid date of birth (YYYY-MM-DD).',
        });
        return;
      }
      if (isFutureIsoDate(parsed)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Date of birth cannot be in the future.',
        });
        return;
      }
      if (calculateAgeYears(parsed) < 18) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Connectly is exclusively for adults aged 18 and above.',
        });
      }
    }),
});

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email address is required.' })
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address.')
    .max(255, 'Email address must be 255 characters or fewer.'),
  password: z
    .string({ required_error: 'Password is required.' })
    .min(1, 'Please enter your password.')
    .max(128, 'Invalid email or password.'),
});

export function formatZodFieldErrors(zodError) {
  const fieldErrors = {};
  for (const issue of zodError.issues) {
    const field = issue.path[0] ? String(issue.path[0]) : 'form';
    if (!fieldErrors[field]) {
      fieldErrors[field] = issue.message;
    }
  }
  return fieldErrors;
}

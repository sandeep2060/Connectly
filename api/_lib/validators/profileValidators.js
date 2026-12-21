import { z } from 'zod';
import { normalizeUsername, USERNAME_REGEX } from '../utils/username.js';

export const GENDER_OPTIONS = [
  'woman',
  'man',
  'non-binary',
  'prefer-not-to-say',
  'other',
];

export const VISIBILITY_OPTIONS = ['public', 'members', 'connections', 'hidden'];
export const FRIEND_PERMISSION_OPTIONS = ['everyone', 'shared_interests', 'nobody'];
export const MESSAGE_PERMISSION_OPTIONS = ['connections', 'friends_only', 'nobody'];

export function sanitizePlainText(input) {
  return String(input || '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeBioText(input) {
  return String(input || '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

export const uuidParamSchema = z.string().uuid('Invalid identifier format.');

const intentionSelectionSchema = z.object({
  intentionId: z.number().int().positive(),
  isVisible: z.boolean().default(true),
});

export const preferencesSchema = z
  .object({
    minAge: z.number().int().min(18, 'Minimum age must be at least 18.').max(99),
    maxAge: z.number().int().min(18, 'Maximum age must be at least 18.').max(100),
    preferredGenders: z
      .array(z.string().trim().min(1).max(40))
      .min(1, 'Select at least one gender preference.')
      .max(6),
    preferredDistance: z
      .number()
      .int()
      .min(1, 'Distance must be at least 1 km.')
      .max(500, 'Distance cannot exceed 500 km.'),
    preferredIntentions: z.array(z.string().trim().min(1).max(60)).max(10).default([]),
  })
  .refine((val) => val.maxAge >= val.minAge, {
    message: 'Maximum age must be greater than or equal to minimum age.',
    path: ['maxAge'],
  });

export const privacySettingsSchema = z.object({
  profileVisibility: z.enum(VISIBILITY_OPTIONS),
  showOnlineStatus: z.boolean(),
  showLastActive: z.boolean(),
  friendRequestPermission: z.enum(FRIEND_PERMISSION_OPTIONS),
  messagePermission: z.enum(MESSAGE_PERMISSION_OPTIONS),
  showIntentionsOnProfile: z.boolean().default(true),
});

export const onboardingSchema = z.object({
  gender: z.enum(GENDER_OPTIONS, {
    errorMap: () => ({ message: 'Please select a gender option.' }),
  }),
  city: z
    .string()
    .transform(sanitizePlainText)
    .pipe(
      z
        .string()
        .min(2, 'Please enter your city (at least 2 characters).')
        .max(100, 'City must be 100 characters or fewer.')
    ),
  bio: z
    .string()
    .transform(sanitizeBioText)
    .pipe(
      z
        .string()
        .min(10, 'Write a short introduction of at least 10 characters.')
        .max(500, 'Introduction must be 500 characters or fewer.')
    ),
  interestIds: z
    .array(z.number().int().positive())
    .min(1, 'Select at least 1 interest.')
    .max(15, 'You can select up to 15 interests.'),
  intentions: z
    .array(intentionSelectionSchema)
    .min(1, 'Select at least 1 connection intention.')
    .max(5),
  preferences: preferencesSchema,
  privacy: privacySettingsSchema,
});

export const updateProfileSchema = z.object({
  fullName: z
    .string()
    .transform(sanitizePlainText)
    .pipe(
      z
        .string()
        .min(2, 'Full name must be at least 2 characters.')
        .max(80, 'Full name must be 80 characters or fewer.')
    )
    .optional(),
  username: z
    .string()
    .transform(normalizeUsername)
    .pipe(
      z
        .string()
        .min(3, 'Username must be at least 3 characters.')
        .max(30, 'Username must be 30 characters or fewer.')
        .regex(
          USERNAME_REGEX,
          'Username can only use lowercase letters, numbers, and underscores.'
        )
    )
    .optional(),
  gender: z.enum(GENDER_OPTIONS).optional(),
  city: z
    .string()
    .transform(sanitizePlainText)
    .pipe(
      z
        .string()
        .min(2, 'City must be at least 2 characters.')
        .max(100, 'City must be 100 characters or fewer.')
    )
    .optional(),
  bio: z
    .string()
    .transform(sanitizeBioText)
    .pipe(
      z
        .string()
        .min(10, 'Bio must be at least 10 characters.')
        .max(500, 'Bio must be 500 characters or fewer.')
    )
    .optional(),
  interestIds: z
    .array(z.number().int().positive())
    .min(1, 'Select at least 1 interest.')
    .max(15)
    .optional(),
  intentions: z
    .array(intentionSelectionSchema)
    .min(1, 'Select at least 1 connection intention.')
    .max(5)
    .optional(),
});

export const reorderPhotosSchema = z.object({
  photoIds: z
    .array(z.string().uuid('Invalid photo identifier.'))
    .min(1, 'Provide at least one photo ID.')
    .max(6),
});

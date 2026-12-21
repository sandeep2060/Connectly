import { z } from 'zod';

export const createPostSchema = z.object({
  caption: z
    .string()
    .trim()
    .max(1000, 'Note caption must be 1000 characters or fewer.')
    .optional()
    .default(''),
  location: z
    .string()
    .trim()
    .max(100, 'Location must be 100 characters or fewer.')
    .optional()
    .default(''),
});

export const createCommentSchema = z.object({
  body: z
    .string({ required_error: 'Please enter a comment.' })
    .trim()
    .min(1, 'Comment cannot be empty.')
    .max(400, 'Comment must be 400 characters or fewer.'),
});

export const feedFilterSchema = z.enum(['all', 'saved', 'mine']).catch('all');

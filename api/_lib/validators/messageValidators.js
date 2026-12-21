import { z } from 'zod';

export const sendMessageSchema = z.object({
  body: z
    .string()
    .trim()
    .max(2000, 'Message must be 2000 characters or fewer.')
    .optional()
    .default(''),
  messageType: z.enum(['text', 'image', 'video', 'voice']).optional(),
  mediaDurationSec: z.coerce
    .number()
    .int()
    .min(0)
    .max(600)
    .optional(),
  clientTempId: z.string().trim().max(80).optional(),
  replyToId: z
    .string()
    .uuid('Invalid reply target ID.')
    .optional()
    .nullable(),
});

export const toggleReactionSchema = z.object({
  emoji: z
    .string({ required_error: 'Emoji is required.' })
    .trim()
    .min(1, 'Emoji is required.')
    .max(16, 'Invalid emoji.'),
});

export const typingSchema = z.object({
  typing: z.boolean().default(true),
});

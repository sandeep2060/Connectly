import { z } from 'zod';

export const discoverActionSchema = z.object({
  targetUserId: z.string().uuid('Invalid target user ID.'),
  action: z.enum(['like', 'pass'], {
    errorMap: () => ({ message: 'Action must be either "like" or "pass".' }),
  }),
});

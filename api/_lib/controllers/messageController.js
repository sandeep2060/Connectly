import { AppError } from '../utils/appError.js';
import { formatZodFieldErrors } from '../validators/authValidators.js';
import { uuidParamSchema } from '../validators/profileValidators.js';
import {
  sendMessageSchema,
  toggleReactionSchema,
  typingSchema,
} from '../validators/messageValidators.js';

function parseUuidOrThrow(rawId, label = 'identifier') {
  const parsed = uuidParamSchema.safeParse(rawId);
  if (!parsed.success) {
    throw new AppError(`Invalid ${label}.`, 400, { code: 'INVALID_IDENTIFIER' });
  }
  return parsed.data;
}

export function createMessageController({ messageService }) {
  return {
    async listThreads(req, res) {
      const data = await messageService.listThreads(req.user.id);
      res.status(200).json(data);
    },

    async getThread(req, res) {
      const partnerId = parseUuidOrThrow(req.params.partnerId, 'user ID');
      const markRead = String(req.query?.markRead ?? 'true').toLowerCase() !== 'false';
      const data = await messageService.getThread(req.user.id, partnerId, { markRead });
      res.status(200).json(data);
    },

    async markRead(req, res) {
      const partnerId = parseUuidOrThrow(req.params.partnerId, 'user ID');
      const data = await messageService.markThreadRead(req.user.id, partnerId);
      res.status(200).json(data);
    },

    async sendMessage(req, res) {
      const partnerId = parseUuidOrThrow(req.params.partnerId, 'recipient ID');
      const parsed = sendMessageSchema.safeParse(req.body || {});
      if (!parsed.success) {
        throw new AppError('Please check your message details.', 400, {
          code: 'VALIDATION_ERROR',
          fieldErrors: formatZodFieldErrors(parsed.error),
        });
      }

      const data = await messageService.sendMessage(req.user.id, partnerId, {
        ...parsed.data,
        file: req.file || null,
      });
      res.status(201).json(data);
    },

    async setTyping(req, res) {
      const partnerId = parseUuidOrThrow(req.params.partnerId, 'partner ID');
      const parsed = typingSchema.safeParse(req.body || {});
      const isTyping = parsed.success ? parsed.data.typing : true;
      const data = await messageService.setTyping(req.user.id, partnerId, isTyping);
      res.status(200).json(data);
    },

    async toggleReaction(req, res) {
      const messageId = parseUuidOrThrow(req.params.messageId, 'message ID');
      const parsed = toggleReactionSchema.safeParse(req.body || {});
      if (!parsed.success) {
        throw new AppError('Invalid reaction.', 400, {
          code: 'VALIDATION_ERROR',
          fieldErrors: formatZodFieldErrors(parsed.error),
        });
      }
      const data = await messageService.toggleReaction(
        req.user.id,
        messageId,
        parsed.data.emoji
      );
      res.status(200).json(data);
    },

    async deleteMessage(req, res) {
      const messageId = parseUuidOrThrow(req.params.messageId, 'message ID');
      const data = await messageService.deleteMessage(req.user.id, messageId);
      res.status(200).json(data);
    },
  };
}

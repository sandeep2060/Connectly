import { AppError } from '../utils/appError.js';
import { validateChatMediaBuffer } from '../utils/chatMediaValidator.js';

export function createMessageService({ messageRepo, photoStorage }) {
  return {
    async listThreads(viewerUserId) {
      return messageRepo.listThreads(viewerUserId);
    },

    async getThread(viewerUserId, partnerUserId, { markRead = true } = {}) {
      const thread = await messageRepo.getThreadMessages(viewerUserId, partnerUserId, {
        markRead,
      });
      if (!thread) {
        throw new AppError('Conversation user not found.', 404, {
          code: 'USER_NOT_FOUND',
        });
      }
      return thread;
    },

    async markThreadRead(viewerUserId, partnerUserId) {
      return messageRepo.markThreadRead(viewerUserId, partnerUserId);
    },

    async sendMessage(
      senderId,
      recipientId,
      { body = '', messageType, mediaDurationSec, clientTempId, replyToId, file = null }
    ) {
      const partner = await messageRepo.getPartnerSummary(senderId, recipientId);
      if (!partner) {
        throw new AppError('Recipient account not found.', 404, {
          code: 'USER_NOT_FOUND',
        });
      }

      if (!partner.canMessage) {
        throw new AppError(
          partner.blockedReason || 'You cannot message this user due to their privacy settings.',
          403,
          { code: 'MESSAGE_NOT_ALLOWED' }
        );
      }

      const cleanBody = String(body || '').trim();
      if (!file && cleanBody.length === 0) {
        throw new AppError('Please type a message or attach a photo, video, or voice note.', 400, {
          code: 'EMPTY_MESSAGE',
        });
      }

      let resolvedType = 'text';
      let uploadedMedia = null;

      if (file) {
        const validated = validateChatMediaBuffer(
          file,
          messageType && messageType !== 'text' ? messageType : null
        );
        resolvedType = validated.messageType;
        uploadedMedia = await photoStorage.uploadChatMedia({
          buffer: file.buffer,
          mimeType: validated.mimeType,
          messageType: resolvedType,
          userId: senderId,
        });
      }

      const message = await messageRepo.createMessage({
        senderId,
        recipientId,
        messageType: resolvedType,
        body: cleanBody,
        mediaUrl: uploadedMedia?.mediaUrl || null,
        mediaMime: uploadedMedia?.mimeType || null,
        mediaDurationSec:
          resolvedType === 'voice' || resolvedType === 'video'
            ? mediaDurationSec ?? null
            : null,
        clientTempId: clientTempId || null,
        replyToId: replyToId || null,
      });

      return { message };
    },

    async setTyping(userId, partnerId, isTyping) {
      await messageRepo.setTyping(userId, partnerId, Boolean(isTyping));
      return { ok: true };
    },

    async toggleReaction(userId, messageId, emoji) {
      const msg = await messageRepo.findMessageById(messageId);
      if (!msg) {
        throw new AppError('Message not found.', 404, { code: 'MESSAGE_NOT_FOUND' });
      }
      if (msg.sender_id !== userId && msg.recipient_id !== userId) {
        throw new AppError('You cannot react to this message.', 403, {
          code: 'FORBIDDEN_MESSAGE_ACCESS',
        });
      }
      const reactions = await messageRepo.toggleReaction({ messageId, userId, emoji });
      return { messageId, reactions };
    },

    async deleteMessage(userId, messageId) {
      const result = await messageRepo.deleteMessage(messageId, userId);
      if (!result) {
        throw new AppError('Message not found.', 404, { code: 'MESSAGE_NOT_FOUND' });
      }
      if (result.forbidden) {
        throw new AppError('You do not have permission to delete this message.', 403, {
          code: 'FORBIDDEN_MESSAGE_ACCESS',
        });
      }
      return result;
    },
  };
}

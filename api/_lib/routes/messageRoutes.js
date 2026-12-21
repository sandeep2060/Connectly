import { Router } from 'express';
import multer from 'multer';
import { MAX_CHAT_MEDIA_BYTES } from '../utils/chatMediaValidator.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_CHAT_MEDIA_BYTES,
    files: 1,
  },
});

export function createMessageRouter({ messageController, requireAuth }) {
  const router = Router();

  router.use(requireAuth);

  router.get('/threads', messageController.listThreads);
  router.get('/threads/:partnerId', messageController.getThread);
  router.post('/threads/:partnerId/read', messageController.markRead);
  router.post('/threads/:partnerId/typing', messageController.setTyping);
  router.post(
    '/threads/:partnerId',
    upload.single('media'),
    messageController.sendMessage
  );
  router.post('/:messageId/reactions', messageController.toggleReaction);
  router.delete('/:messageId', messageController.deleteMessage);

  return router;
}

import { Router } from 'express';
import multer from 'multer';
import { MAX_PHOTO_BYTES } from '../utils/imageValidator.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PHOTO_BYTES,
    files: 1,
  },
});

export function createPostRouter({ postController, requireAuth, uploadLimiter }) {
  const router = Router();

  router.use(requireAuth);

  router.get('/', postController.listFeed);
  router.post('/', uploadLimiter, upload.single('photo'), postController.createPost);
  router.delete('/:postId', postController.deletePost);
  router.post('/:postId/like', postController.toggleLike);
  router.post('/:postId/save', postController.toggleSave);
  router.post('/:postId/comments', postController.addComment);

  return router;
}

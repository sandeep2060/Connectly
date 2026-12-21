import { AppError } from '../utils/appError.js';
import { validateUploadedImageBuffer } from '../utils/imageValidator.js';

export function createPostService({ postRepo, photoStorage }) {
  return {
    async listFeed(viewerUserId, { filter = 'all' } = {}) {
      const posts = await postRepo.listFeed(viewerUserId, { filter });
      return { posts };
    },

    async createPost(userId, { caption = '', location = '', file = null }) {
      const cleanCaption = String(caption || '').trim();
      const cleanLocation = String(location || '').trim();

      if (!file && cleanCaption.length === 0) {
        throw new AppError('Please add a photo or write a note before posting.', 400, {
          code: 'EMPTY_POST',
          fieldErrors: {
            caption: 'Add a photo or write a note to publish.',
          },
        });
      }

      let uploaded = null;
      if (file) {
        const validated = validateUploadedImageBuffer(file);
        uploaded = await photoStorage.uploadProfilePhoto({
          buffer: file.buffer,
          mimeType: validated.mimeType,
          userId,
        });
      }

      try {
        const post = await postRepo.createPost({
          userId,
          caption: cleanCaption,
          imageUrl: uploaded?.imageUrl || null,
          providerAssetId: uploaded?.providerAssetId || null,
          location: cleanLocation,
        });
        return { post };
      } catch (error) {
        if (uploaded?.providerAssetId) {
          await photoStorage.deleteProfilePhoto(uploaded.providerAssetId);
        }
        throw error;
      }
    },

    async deletePost(userId, postId) {
      const existing = await postRepo.findPostById(postId);
      if (!existing) {
        throw new AppError('Post not found.', 404, { code: 'POST_NOT_FOUND' });
      }
      if (existing.user_id !== userId) {
        throw new AppError('You can only delete your own posts.', 403, {
          code: 'FORBIDDEN_POST_ACCESS',
        });
      }

      const deleted = await postRepo.deletePost(postId, userId);
      if (!deleted) {
        throw new AppError('Post not found.', 404, { code: 'POST_NOT_FOUND' });
      }

      if (deleted.provider_asset_id) {
        await photoStorage.deleteProfilePhoto(deleted.provider_asset_id);
      }

      return { deletedId: deleted.id };
    },

    async toggleLike(userId, postId) {
      const result = await postRepo.toggleLike(postId, userId);
      if (!result) {
        throw new AppError('Post not found.', 404, { code: 'POST_NOT_FOUND' });
      }
      return result;
    },

    async toggleSave(userId, postId) {
      const result = await postRepo.toggleSave(postId, userId);
      if (!result) {
        throw new AppError('Post not found.', 404, { code: 'POST_NOT_FOUND' });
      }
      return result;
    },

    async addComment(userId, postId, body) {
      const result = await postRepo.addComment({
        postId,
        userId,
        body: String(body || '').trim(),
      });
      if (!result) {
        throw new AppError('Post not found.', 404, { code: 'POST_NOT_FOUND' });
      }
      return result;
    },
  };
}

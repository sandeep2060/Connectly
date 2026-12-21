import { AppError } from '../utils/appError.js';
import { formatZodFieldErrors } from '../validators/authValidators.js';
import { uuidParamSchema } from '../validators/profileValidators.js';
import {
  createCommentSchema,
  createPostSchema,
  feedFilterSchema,
} from '../validators/postValidators.js';

function parsePostIdOrThrow(rawId) {
  const parsed = uuidParamSchema.safeParse(rawId);
  if (!parsed.success) {
    throw new AppError('Invalid post ID.', 400, { code: 'INVALID_IDENTIFIER' });
  }
  return parsed.data;
}

export function createPostController({ postService }) {
  return {
    async listFeed(req, res) {
      const filter = feedFilterSchema.parse(req.query?.filter);
      const result = await postService.listFeed(req.user.id, { filter });
      res.status(200).json(result);
    },

    async createPost(req, res) {
      const parsed = createPostSchema.safeParse(req.body || {});
      if (!parsed.success) {
        throw new AppError('Please check your pic note details.', 400, {
          code: 'VALIDATION_ERROR',
          fieldErrors: formatZodFieldErrors(parsed.error),
        });
      }

      const result = await postService.createPost(req.user.id, {
        caption: parsed.data.caption,
        location: parsed.data.location,
        file: req.file || null,
      });
      res.status(201).json(result);
    },

    async deletePost(req, res) {
      const postId = parsePostIdOrThrow(req.params.postId);
      const result = await postService.deletePost(req.user.id, postId);
      res.status(200).json(result);
    },

    async toggleLike(req, res) {
      const postId = parsePostIdOrThrow(req.params.postId);
      const result = await postService.toggleLike(req.user.id, postId);
      res.status(200).json(result);
    },

    async toggleSave(req, res) {
      const postId = parsePostIdOrThrow(req.params.postId);
      const result = await postService.toggleSave(req.user.id, postId);
      res.status(200).json(result);
    },

    async addComment(req, res) {
      const postId = parsePostIdOrThrow(req.params.postId);
      const parsed = createCommentSchema.safeParse(req.body || {});
      if (!parsed.success) {
        throw new AppError('Please enter a valid comment.', 400, {
          code: 'VALIDATION_ERROR',
          fieldErrors: formatZodFieldErrors(parsed.error),
        });
      }

      const result = await postService.addComment(req.user.id, postId, parsed.data.body);
      res.status(201).json(result);
    },
  };
}

import { AppError } from '../utils/appError.js';
import { formatZodFieldErrors } from '../validators/authValidators.js';
import { discoverActionSchema } from '../validators/discoverValidators.js';

export function createDiscoverController({ discoverService }) {
  return {
    async getFeed(req, res) {
      const feed = await discoverService.getDiscoverFeed(req.user.id);
      res.status(200).json(feed);
    },

    async search(req, res) {
      const query = String(req.query?.q || '').slice(0, 80);
      const result = await discoverService.searchProfiles(req.user.id, query);
      res.status(200).json(result);
    },

    async recordAction(req, res) {
      const parsed = discoverActionSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError('Invalid discovery action.', 400, {
          code: 'VALIDATION_ERROR',
          fieldErrors: formatZodFieldErrors(parsed.error),
        });
      }

      const result = await discoverService.actOnCandidate(req.user.id, parsed.data);
      res.status(200).json(result);
    },

    async getMatches(req, res) {
      const result = await discoverService.listMatchesAndLikes(req.user.id);
      res.status(200).json(result);
    },

    async resetPasses(req, res) {
      const result = await discoverService.resetPassedProfiles(req.user.id);
      res.status(200).json(result);
    },
  };
}

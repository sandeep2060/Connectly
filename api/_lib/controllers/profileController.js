import { AppError } from '../utils/appError.js';
import { formatZodFieldErrors } from '../validators/authValidators.js';
import {
  onboardingSchema,
  preferencesSchema,
  privacySettingsSchema,
  reorderPhotosSchema,
  updateProfileSchema,
  uuidParamSchema,
} from '../validators/profileValidators.js';

function parseOrThrow(schema, payload) {
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new AppError('Please check the provided profile details.', 400, {
      code: 'VALIDATION_ERROR',
      fieldErrors: formatZodFieldErrors(parsed.error),
    });
  }
  return parsed.data;
}

function parseUuidOrThrow(rawId, label = 'identifier') {
  const parsed = uuidParamSchema.safeParse(rawId);
  if (!parsed.success) {
    throw new AppError(`Invalid ${label}.`, 400, {
      code: 'INVALID_IDENTIFIER',
    });
  }
  return parsed.data;
}

export function createProfileController({ profileService }) {
  return {
    async listInterests(_req, res) {
      const interests = await profileService.listInterests();
      res.status(200).json({ interests });
    },

    async listIntentions(_req, res) {
      const intentions = await profileService.listIntentions();
      res.status(200).json({ intentions });
    },

    async getMyProfile(req, res) {
      const profile = await profileService.getMyProfile(req.user.id);
      res.status(200).json(profile);
    },

    async getPublicProfile(req, res) {
      const targetUserId = parseUuidOrThrow(req.params.userId, 'user ID');
      const result = await profileService.getPublicProfile(targetUserId, req.user.id);
      res.status(200).json(result);
    },

    async completeOnboarding(req, res) {
      const payload = parseOrThrow(onboardingSchema, req.body);
      const profile = await profileService.completeOnboarding(req.user.id, payload);
      res.status(200).json(profile);
    },

    async updateMyProfile(req, res) {
      const payload = parseOrThrow(updateProfileSchema, req.body);
      const profile = await profileService.updateMyProfile(req.user.id, payload);
      res.status(200).json(profile);
    },

    async checkUsernameAvailability(req, res) {
      const rawUsername = String(req.query?.username || '');
      const result = await profileService.checkUsernameAvailability(
        req.user.id,
        rawUsername
      );
      res.status(200).json(result);
    },

    async getPreferences(req, res) {
      const preferences = await profileService.getPreferences(req.user.id);
      res.status(200).json({ preferences });
    },

    async updatePreferences(req, res) {
      const payload = parseOrThrow(preferencesSchema, req.body);
      const preferences = await profileService.updatePreferences(req.user.id, payload);
      res.status(200).json({ preferences });
    },

    async getPrivacySettings(req, res) {
      const privacy = await profileService.getPrivacySettings(req.user.id);
      res.status(200).json({ privacy });
    },

    async updatePrivacySettings(req, res) {
      const payload = parseOrThrow(privacySettingsSchema, req.body);
      const privacy = await profileService.updatePrivacySettings(req.user.id, payload);
      res.status(200).json({ privacy });
    },

    async uploadPhoto(req, res) {
      const result = await profileService.uploadPhoto(req.user.id, req.file);
      res.status(201).json(result);
    },

    async deletePhoto(req, res) {
      const photoId = parseUuidOrThrow(req.params.photoId, 'photo ID');
      const result = await profileService.deletePhoto(req.user.id, photoId);
      res.status(200).json(result);
    },

    async setPrimaryPhoto(req, res) {
      const photoId = parseUuidOrThrow(req.params.photoId, 'photo ID');
      const result = await profileService.setPrimaryPhoto(req.user.id, photoId);
      res.status(200).json(result);
    },

    async reorderPhotos(req, res) {
      const payload = parseOrThrow(reorderPhotosSchema, req.body);
      const result = await profileService.reorderPhotos(req.user.id, payload.photoIds);
      res.status(200).json(result);
    },
  };
}

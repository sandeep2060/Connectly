import { AppError } from '../utils/appError.js';
import { validateUploadedImageBuffer } from '../utils/imageValidator.js';
import {
  getUsernameChangeStatus,
  normalizeUsername,
  USERNAME_CHANGE_COOLDOWN_DAYS,
  USERNAME_REGEX,
} from '../utils/username.js';

export const MAX_PHOTOS_PER_USER = 6;

export function calculateProfileCompletion(bundle) {
  if (!bundle) {
    return { percentage: 0, completedSections: [], missingSections: ['basic', 'photos', 'interests', 'intentions', 'preferences', 'privacy'] };
  }

  const checks = [
    {
      key: 'basic',
      done: Boolean(bundle.profile?.gender && bundle.profile?.city && bundle.profile?.bio),
    },
    {
      key: 'photos',
      done: Array.isArray(bundle.photos) && bundle.photos.length > 0,
    },
    {
      key: 'interests',
      done: Array.isArray(bundle.interests) && bundle.interests.length > 0,
    },
    {
      key: 'intentions',
      done: Array.isArray(bundle.intentions) && bundle.intentions.length > 0,
    },
    {
      key: 'preferences',
      done: Boolean(bundle.profile?.onboardingCompleted && bundle.preferences),
    },
    {
      key: 'privacy',
      done: Boolean(bundle.profile?.onboardingCompleted && bundle.privacy),
    },
  ];

  const completedSections = checks.filter((c) => c.done).map((c) => c.key);
  const missingSections = checks.filter((c) => !c.done).map((c) => c.key);
  const percentage = Math.round((completedSections.length / checks.length) * 100);

  return {
    percentage,
    completedSections,
    missingSections,
    onboardingCompleted: Boolean(bundle.profile?.onboardingCompleted),
  };
}

function assertAdultEligibility(userBundle) {
  if (!userBundle?.user) {
    throw new AppError('User account not found.', 404, { code: 'USER_NOT_FOUND' });
  }
  if (userBundle.user.age === null || userBundle.user.age < 18) {
    throw new AppError(
      'Connectly is exclusively for adults aged 18 and above.',
      403,
      { code: 'UNDERAGE_RESTRICTED' }
    );
  }
}

export function createProfileService({ profileRepo, photoStorage }) {
  async function assertValidInterestIds(interestIds) {
    const uniqueIds = Array.from(new Set(interestIds));
    const validIds = await profileRepo.getValidInterestIds(uniqueIds);
    if (validIds.length !== uniqueIds.length) {
      throw new AppError('One or more selected interests are invalid.', 400, {
        code: 'INVALID_INTERESTS',
        fieldErrors: { interestIds: 'One or more selected interests are invalid.' },
      });
    }
    return uniqueIds;
  }

  async function assertValidIntentions(intentions) {
    const dedupedMap = new Map();
    for (const item of intentions) {
      dedupedMap.set(item.intentionId, {
        intentionId: item.intentionId,
        isVisible: Boolean(item.isVisible),
      });
    }
    const uniqueIds = Array.from(dedupedMap.keys());
    const validIds = await profileRepo.getValidIntentionIds(uniqueIds);
    if (validIds.length !== uniqueIds.length) {
      throw new AppError('One or more selected connection intentions are invalid.', 400, {
        code: 'INVALID_INTENTIONS',
        fieldErrors: { intentions: 'One or more selected intentions are invalid.' },
      });
    }
    return Array.from(dedupedMap.values());
  }

  return {
    async listInterests() {
      return profileRepo.listInterests();
    },

    async listIntentions() {
      return profileRepo.listIntentions();
    },

    async getMyProfile(userId) {
      const bundle = await profileRepo.getFullProfileByUserId(userId);
      if (!bundle) {
        throw new AppError('User account not found.', 404, { code: 'USER_NOT_FOUND' });
      }
      return {
        ...bundle,
        completion: calculateProfileCompletion(bundle),
      };
    },

    async getPublicProfile(targetUserId, viewerUserId) {
      const bundle = await profileRepo.getFullProfileByUserId(targetUserId);
      if (!bundle || !bundle.profile || !bundle.profile.onboardingCompleted) {
        throw new AppError('Profile not found.', 404, { code: 'PROFILE_NOT_FOUND' });
      }

      if (bundle.user.accountStatus !== 'active') {
        throw new AppError('Profile not found.', 404, { code: 'PROFILE_NOT_FOUND' });
      }

      const isOwner = targetUserId === viewerUserId;
      const visibility = bundle.privacy.profileVisibility;

      if (!isOwner && visibility === 'hidden') {
        throw new AppError('Profile not found.', 404, { code: 'PROFILE_NOT_FOUND' });
      }

      if (!isOwner && visibility === 'connections') {
        throw new AppError(
          'This profile is only visible to accepted connections.',
          403,
          { code: 'PROFILE_PRIVATE' }
        );
      }

      const visibleIntentions = bundle.privacy.showIntentionsOnProfile
        ? bundle.intentions
            .filter((item) => item.isVisible)
            .map(({ id, name, slug }) => ({ id, name, slug }))
        : [];

      return {
        profile: {
          userId: bundle.user.id,
          fullName: bundle.user.fullName,
          username: bundle.user.username,
          age: bundle.user.age,
          gender: bundle.profile.gender,
          city: bundle.profile.city,
          bio: bundle.profile.bio,
          photos: bundle.photos,
          interests: bundle.interests,
          intentions: visibleIntentions,
          onlineStatusVisible: bundle.privacy.showOnlineStatus,
          lastActiveAt: bundle.privacy.showLastActive ? bundle.user.lastLoginAt : null,
          profileVisibility: visibility,
        },
      };
    },

    async completeOnboarding(userId, payload) {
      const current = await profileRepo.getFullProfileByUserId(userId);
      assertAdultEligibility(current);

      const interestIds = await assertValidInterestIds(payload.interestIds);
      const intentions = await assertValidIntentions(payload.intentions);

      const updated = await profileRepo.completeOnboarding(userId, {
        ...payload,
        interestIds,
        intentions,
      });

      return {
        ...updated,
        completion: calculateProfileCompletion(updated),
      };
    },

    async checkUsernameAvailability(userId, rawUsername) {
      const normalized = normalizeUsername(rawUsername);
      if (!normalized || !USERNAME_REGEX.test(normalized)) {
        return {
          username: normalized,
          available: false,
          valid: false,
          message:
            'Username must be 3–30 characters using lowercase letters, numbers, and underscores.',
        };
      }

      const existing = await profileRepo.findUserByUsername?.(normalized);
      const isAvailable = !existing || existing.id === userId;
      return {
        username: normalized,
        available: isAvailable,
        valid: true,
        message: isAvailable
          ? `@${normalized} is available`
          : 'User already exists.',
      };
    },

    async updateMyProfile(userId, payload) {
      const current = await profileRepo.getFullProfileByUserId(userId);
      assertAdultEligibility(current);

      const updates = { ...payload };

      if (payload.username !== undefined) {
        const nextUsername = normalizeUsername(payload.username);
        const currentUsername = normalizeUsername(current.user.username || '');

        if (nextUsername !== currentUsername) {
          const cooldown = getUsernameChangeStatus(current.user.usernameChangedAt);
          if (!cooldown.canChange) {
            throw new AppError(
              `You can only change your username once every ${USERNAME_CHANGE_COOLDOWN_DAYS} days. Try again in ${cooldown.daysRemaining} day${cooldown.daysRemaining === 1 ? '' : 's'}.`,
              400,
              {
                code: 'USERNAME_COOLDOWN',
                fieldErrors: {
                  username: `Username can be changed again in ${cooldown.daysRemaining} day${cooldown.daysRemaining === 1 ? '' : 's'}.`,
                },
              }
            );
          }

          const existingOwner = await profileRepo.findUserByUsername?.(nextUsername);
          if (existingOwner && existingOwner.id !== userId) {
            throw new AppError(
              'User already exists. Please choose a different username.',
              409,
              {
                code: 'USERNAME_ALREADY_EXISTS',
                fieldErrors: {
                  username: 'User already exists.',
                },
              }
            );
          }

          updates.username = nextUsername;
          updates.updateUsernameChangedAt = true;
        } else {
          delete updates.username;
        }
      }

      if (payload.interestIds !== undefined) {
        updates.interestIds = await assertValidInterestIds(payload.interestIds);
      }
      if (payload.intentions !== undefined) {
        updates.intentions = await assertValidIntentions(payload.intentions);
      }

      try {
        const updated = await profileRepo.updateProfile(userId, updates);
        return {
          ...updated,
          completion: calculateProfileCompletion(updated),
        };
      } catch (error) {
        if (error?.code === '23505') {
          throw new AppError(
            'User already exists. Please choose a different username.',
            409,
            {
              code: 'USERNAME_ALREADY_EXISTS',
              fieldErrors: {
                username: 'User already exists.',
              },
            }
          );
        }
        throw error;
      }
    },

    async getPreferences(userId) {
      return profileRepo.getPreferences(userId);
    },

    async updatePreferences(userId, prefs) {
      return profileRepo.updatePreferences(userId, prefs);
    },

    async getPrivacySettings(userId) {
      return profileRepo.getPrivacySettings(userId);
    },

    async updatePrivacySettings(userId, privacy) {
      return profileRepo.updatePrivacySettings(userId, privacy);
    },

    async uploadPhoto(userId, file) {
      const existingPhotos = await profileRepo.listUserPhotos(userId);
      if (existingPhotos.length >= MAX_PHOTOS_PER_USER) {
        throw new AppError(
          `You can upload up to ${MAX_PHOTOS_PER_USER} profile photos.`,
          400,
          { code: 'MAX_PHOTOS_REACHED' }
        );
      }

      const validated = validateUploadedImageBuffer(file);

      const uploaded = await photoStorage.uploadProfilePhoto({
        buffer: file.buffer,
        mimeType: validated.mimeType,
        userId,
      });

      try {
        const savedPhoto = await profileRepo.addPhoto(userId, uploaded);
        const photos = await profileRepo.listUserPhotos(userId);
        return {
          photo: savedPhoto,
          photos: photos.map((p) => ({
            id: p.id,
            imageUrl: p.image_url,
            isPrimary: Boolean(p.is_primary),
            displayOrder: Number(p.display_order),
            createdAt: p.created_at,
          })),
        };
      } catch (dbError) {
        await photoStorage.deleteProfilePhoto(uploaded.providerAssetId);
        throw dbError;
      }
    },

    async deletePhoto(userId, photoId) {
      const existing = await profileRepo.findPhotoById(photoId);
      if (!existing) {
        throw new AppError('Photo not found.', 404, { code: 'PHOTO_NOT_FOUND' });
      }
      if (existing.user_id !== userId) {
        throw new AppError('You do not have permission to modify this photo.', 403, {
          code: 'FORBIDDEN_PHOTO_ACCESS',
        });
      }

      const deleted = await profileRepo.deletePhoto(userId, photoId);
      if (!deleted) {
        throw new AppError('Photo not found.', 404, { code: 'PHOTO_NOT_FOUND' });
      }

      await photoStorage.deleteProfilePhoto(deleted.providerAssetId);

      const remaining = await profileRepo.listUserPhotos(userId);
      return {
        deletedId: deleted.deletedId,
        photos: remaining.map((p) => ({
          id: p.id,
          imageUrl: p.image_url,
          isPrimary: Boolean(p.is_primary),
          displayOrder: Number(p.display_order),
          createdAt: p.created_at,
        })),
      };
    },

    async setPrimaryPhoto(userId, photoId) {
      const existing = await profileRepo.findPhotoById(photoId);
      if (!existing) {
        throw new AppError('Photo not found.', 404, { code: 'PHOTO_NOT_FOUND' });
      }
      if (existing.user_id !== userId) {
        throw new AppError('You do not have permission to modify this photo.', 403, {
          code: 'FORBIDDEN_PHOTO_ACCESS',
        });
      }

      const photos = await profileRepo.setPrimaryPhoto(userId, photoId);
      return { photos };
    },

    async reorderPhotos(userId, orderedIds) {
      const uniqueIds = Array.from(new Set(orderedIds));
      if (uniqueIds.length !== orderedIds.length) {
        throw new AppError('Duplicate photo IDs are not allowed when reordering.', 400, {
          code: 'DUPLICATE_PHOTO_IDS',
        });
      }

      const result = await profileRepo.reorderPhotos(userId, uniqueIds);
      if (result.invalid) {
        throw new AppError(
          'Photo reorder list must include all and only your uploaded photos.',
          403,
          { code: 'INVALID_PHOTO_OWNERSHIP' }
        );
      }

      return { photos: result.photos };
    },
  };
}

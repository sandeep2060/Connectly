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

export function createProfileRouter({ profileController, requireAuth, uploadLimiter }) {
  const router = Router();

  router.use(requireAuth);

  router.get('/me', profileController.getMyProfile);
  router.put('/me', profileController.updateMyProfile);
  router.get('/username-available', profileController.checkUsernameAvailability);
  router.post('/onboarding', profileController.completeOnboarding);

  router.get('/preferences', profileController.getPreferences);
  router.put('/preferences', profileController.updatePreferences);

  router.get('/privacy', profileController.getPrivacySettings);
  router.put('/privacy', profileController.updatePrivacySettings);

  router.post(
    '/photos/upload',
    uploadLimiter,
    upload.single('photo'),
    profileController.uploadPhoto
  );
  router.put('/photos/reorder', profileController.reorderPhotos);
  router.put('/photos/:photoId/primary', profileController.setPrimaryPhoto);
  router.delete('/photos/:photoId', profileController.deletePhoto);

  // Dynamic parameter route registered last so static paths take precedence.
  router.get('/:userId', profileController.getPublicProfile);

  return router;
}

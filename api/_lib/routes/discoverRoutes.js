import { Router } from 'express';

export function createDiscoverRouter({ discoverController, requireAuth }) {
  const router = Router();

  router.use(requireAuth);

  router.get('/', discoverController.getFeed);
  router.get('/search', discoverController.search);
  router.post('/action', discoverController.recordAction);
  router.get('/matches', discoverController.getMatches);
  router.delete('/passes', discoverController.resetPasses);

  return router;
}

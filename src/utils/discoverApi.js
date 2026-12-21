import { apiRequest } from './apiClient';

export const discoverApi = {
  getFeed() {
    return apiRequest('/api/discover', { method: 'GET' });
  },

  search(query) {
    return apiRequest(`/api/discover/search?q=${encodeURIComponent(query || '')}`, {
      method: 'GET',
    });
  },

  sendAction(targetUserId, action) {
    return apiRequest('/api/discover/action', {
      method: 'POST',
      body: { targetUserId, action },
    });
  },

  getMatches() {
    return apiRequest('/api/discover/matches', { method: 'GET' });
  },

  resetPassed() {
    return apiRequest('/api/discover/passes', { method: 'DELETE' });
  },
};

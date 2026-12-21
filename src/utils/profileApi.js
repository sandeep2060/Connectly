import { apiRequest } from './apiClient';

export const profileApi = {
  getInterests() {
    return apiRequest('/api/interests', { method: 'GET' });
  },

  getIntentions() {
    return apiRequest('/api/intentions', { method: 'GET' });
  },

  getMyProfile() {
    return apiRequest('/api/profile/me', { method: 'GET' });
  },

  getPublicProfile(userId) {
    return apiRequest(`/api/profile/${encodeURIComponent(userId)}`, { method: 'GET' });
  },

  completeOnboarding(payload) {
    return apiRequest('/api/profile/onboarding', {
      method: 'POST',
      body: payload,
    });
  },

  updateMyProfile(payload) {
    return apiRequest('/api/profile/me', {
      method: 'PUT',
      body: payload,
    });
  },

  checkUsernameAvailability(username) {
    return apiRequest(
      `/api/profile/username-available?username=${encodeURIComponent(username || '')}`,
      { method: 'GET' }
    );
  },

  getPreferences() {
    return apiRequest('/api/profile/preferences', { method: 'GET' });
  },

  updatePreferences(payload) {
    return apiRequest('/api/profile/preferences', {
      method: 'PUT',
      body: payload,
    });
  },

  getPrivacySettings() {
    return apiRequest('/api/profile/privacy', { method: 'GET' });
  },

  updatePrivacySettings(payload) {
    return apiRequest('/api/profile/privacy', {
      method: 'PUT',
      body: payload,
    });
  },

  uploadPhoto(file) {
    const formData = new FormData();
    formData.append('photo', file);
    return apiRequest('/api/profile/photos/upload', {
      method: 'POST',
      body: formData,
    });
  },

  deletePhoto(photoId) {
    return apiRequest(`/api/profile/photos/${encodeURIComponent(photoId)}`, {
      method: 'DELETE',
    });
  },

  setPrimaryPhoto(photoId) {
    return apiRequest(`/api/profile/photos/${encodeURIComponent(photoId)}/primary`, {
      method: 'PUT',
    });
  },

  reorderPhotos(photoIds) {
    return apiRequest('/api/profile/photos/reorder', {
      method: 'PUT',
      body: { photoIds },
    });
  },
};

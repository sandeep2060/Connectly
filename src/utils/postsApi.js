import { apiRequest } from './apiClient';

export const postsApi = {
  getFeed(filter = 'all') {
    const query = filter && filter !== 'all' ? `?filter=${encodeURIComponent(filter)}` : '';
    return apiRequest(`/api/posts${query}`, { method: 'GET' });
  },

  createPost({ file, caption, location }) {
    if (file) {
      const formData = new FormData();
      formData.append('photo', file);
      if (caption) formData.append('caption', caption);
      if (location) formData.append('location', location);
      return apiRequest('/api/posts', {
        method: 'POST',
        body: formData,
      });
    }

    return apiRequest('/api/posts', {
      method: 'POST',
      body: { caption, location },
    });
  },

  deletePost(postId) {
    return apiRequest(`/api/posts/${encodeURIComponent(postId)}`, {
      method: 'DELETE',
    });
  },

  toggleLike(postId) {
    return apiRequest(`/api/posts/${encodeURIComponent(postId)}/like`, {
      method: 'POST',
    });
  },

  toggleSave(postId) {
    return apiRequest(`/api/posts/${encodeURIComponent(postId)}/save`, {
      method: 'POST',
    });
  },

  addComment(postId, body) {
    return apiRequest(`/api/posts/${encodeURIComponent(postId)}/comments`, {
      method: 'POST',
      body: { body },
    });
  },
};

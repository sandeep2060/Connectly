import { apiRequest } from './apiClient';

export const messagesApi = {
  listThreads() {
    return apiRequest('/api/messages/threads', { method: 'GET' });
  },

  getThread(partnerId, { markRead = true } = {}) {
    const query = markRead ? '' : '?markRead=false';
    return apiRequest(`/api/messages/threads/${encodeURIComponent(partnerId)}${query}`, {
      method: 'GET',
    });
  },

  markThreadRead(partnerId) {
    return apiRequest(`/api/messages/threads/${encodeURIComponent(partnerId)}/read`, {
      method: 'POST',
    });
  },

  setTyping(partnerId, typing = true) {
    return apiRequest(`/api/messages/threads/${encodeURIComponent(partnerId)}/typing`, {
      method: 'POST',
      body: { typing },
    });
  },

  sendMessage(
    partnerId,
    { body = '', messageType = 'text', mediaFile = null, mediaDurationSec, clientTempId, replyToId }
  ) {
    if (mediaFile) {
      const formData = new FormData();
      formData.append('media', mediaFile);
      formData.append('messageType', messageType);
      if (body) formData.append('body', body);
      if (mediaDurationSec !== undefined && mediaDurationSec !== null) {
        formData.append('mediaDurationSec', String(Math.round(mediaDurationSec)));
      }
      if (clientTempId) formData.append('clientTempId', clientTempId);
      if (replyToId) formData.append('replyToId', replyToId);

      return apiRequest(`/api/messages/threads/${encodeURIComponent(partnerId)}`, {
        method: 'POST',
        body: formData,
      });
    }

    return apiRequest(`/api/messages/threads/${encodeURIComponent(partnerId)}`, {
      method: 'POST',
      body: {
        body,
        messageType: 'text',
        clientTempId,
        replyToId: replyToId || undefined,
      },
    });
  },

  toggleReaction(messageId, emoji) {
    return apiRequest(`/api/messages/${encodeURIComponent(messageId)}/reactions`, {
      method: 'POST',
      body: { emoji },
    });
  },

  deleteMessage(messageId) {
    return apiRequest(`/api/messages/${encodeURIComponent(messageId)}`, {
      method: 'DELETE',
    });
  },
};

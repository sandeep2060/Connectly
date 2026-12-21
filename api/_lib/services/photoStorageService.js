import crypto from 'node:crypto';
import { AppError } from '../utils/appError.js';

const INLINE_ASSET_PREFIX = 'neon-inline:';

function signCloudinaryParams(params, apiSecret) {
  const sorted = Object.keys(params)
    .filter((key) => params[key] !== undefined && params[key] !== '')
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');

  return crypto
    .createHash('sha1')
    .update(`${sorted}${apiSecret}`)
    .digest('hex');
}

export function toResponsiveCloudinaryUrl(secureUrl) {
  if (!secureUrl || !secureUrl.includes('/image/upload/')) {
    return secureUrl;
  }
  return secureUrl.replace('/image/upload/', '/image/upload/f_auto,q_auto,w_960,c_limit/');
}

/**
 * Stores profile photos in Neon PostgreSQL as compressed data URIs by default,
 * or uploads to Cloudinary if optional CLOUDINARY_* credentials are configured.
 */
export function createPhotoStorage(cloudinaryConfig) {
  const useCloudinary = Boolean(
    cloudinaryConfig?.cloudName &&
      cloudinaryConfig?.apiKey &&
      cloudinaryConfig?.apiSecret
  );

  return {
    async uploadProfilePhoto({ buffer, mimeType, userId }) {
      if (!useCloudinary) {
        const base64 = buffer.toString('base64');
        return {
          imageUrl: `data:${mimeType};base64,${base64}`,
          providerAssetId: `${INLINE_ASSET_PREFIX}${crypto.randomUUID()}`,
        };
      }

      const timestamp = Math.floor(Date.now() / 1000);
      const uniqueToken = crypto.randomUUID();
      const folder = `${cloudinaryConfig.folder}/${userId}`;
      const publicId = `photo_${uniqueToken}`;

      const paramsToSign = {
        folder,
        public_id: publicId,
        timestamp,
      };
      const signature = signCloudinaryParams(paramsToSign, cloudinaryConfig.apiSecret);

      const form = new FormData();
      form.append('file', new Blob([buffer], { type: mimeType }), `${publicId}`);
      form.append('api_key', cloudinaryConfig.apiKey);
      form.append('timestamp', String(timestamp));
      form.append('folder', folder);
      form.append('public_id', publicId);
      form.append('signature', signature);

      const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
        cloudinaryConfig.cloudName
      )}/image/upload`;

      const response = await fetch(endpoint, {
        method: 'POST',
        body: form,
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.secure_url || !payload?.public_id) {
        throw new AppError('Failed to upload image to media storage.', 502, {
          code: 'STORAGE_UPLOAD_FAILED',
        });
      }

      return {
        imageUrl: toResponsiveCloudinaryUrl(payload.secure_url),
        providerAssetId: payload.public_id,
      };
    },

    async deleteProfilePhoto(providerAssetId) {
      if (
        !providerAssetId ||
        providerAssetId.startsWith(INLINE_ASSET_PREFIX) ||
        !useCloudinary
      ) {
        return;
      }

      const timestamp = Math.floor(Date.now() / 1000);
      const paramsToSign = {
        public_id: providerAssetId,
        timestamp,
      };
      const signature = signCloudinaryParams(paramsToSign, cloudinaryConfig.apiSecret);

      const form = new FormData();
      form.append('public_id', providerAssetId);
      form.append('api_key', cloudinaryConfig.apiKey);
      form.append('timestamp', String(timestamp));
      form.append('signature', signature);

      const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
        cloudinaryConfig.cloudName
      )}/image/destroy`;

      await fetch(endpoint, {
        method: 'POST',
        body: form,
      }).catch(() => {
        // Best-effort remote cleanup; DB deletion remains authoritative.
      });
    },

    async uploadChatMedia({ buffer, mimeType }) {
      const base64 = buffer.toString('base64');
      return {
        mediaUrl: `data:${mimeType};base64,${base64}`,
        mimeType,
      };
    },
  };
}

export const createCloudinaryPhotoStorage = createPhotoStorage;

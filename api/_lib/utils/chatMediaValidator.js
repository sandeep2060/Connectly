import { AppError } from './appError.js';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  validateUploadedImageBuffer,
} from './imageValidator.js';

export const MAX_CHAT_MEDIA_BYTES = Math.floor(3.8 * 1024 * 1024); // Safe under Vercel 4.5 MB body limit

export const ALLOWED_VIDEO_MIME_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

export const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
  'audio/x-m4a',
  'audio/aac',
]);

function normalizeMime(raw) {
  return String(raw || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
}

function hasEbmlSignature(buffer) {
  return (
    buffer.length >= 4 &&
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3
  );
}

function hasIsoBmffSignature(buffer) {
  return buffer.length >= 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp';
}

function hasOggSignature(buffer) {
  return buffer.length >= 4 && buffer.subarray(0, 4).toString('ascii') === 'OggS';
}

function hasWavSignature(buffer) {
  return (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WAVE'
  );
}

function hasMp3Signature(buffer) {
  if (buffer.length < 4) return false;
  if (buffer.subarray(0, 3).toString('ascii') === 'ID3') return true;
  return buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0;
}

export function validateChatMediaBuffer(file, expectedType = null) {
  if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
    throw new AppError('Please select a valid media file.', 400, {
      code: 'MISSING_MEDIA_FILE',
    });
  }

  if (file.size > MAX_CHAT_MEDIA_BYTES || file.buffer.length > MAX_CHAT_MEDIA_BYTES) {
    throw new AppError('Media file must be 3.8 MB or smaller.', 400, {
      code: 'MEDIA_TOO_LARGE',
    });
  }

  const clientMime = normalizeMime(file.mimetype);

  // 1. Image path (reuses strict JPEG/PNG/WebP magic + dimension validator)
  if (
    expectedType === 'image' ||
    (!expectedType && ALLOWED_IMAGE_MIME_TYPES.has(clientMime))
  ) {
    const validatedImg = validateUploadedImageBuffer({
      ...file,
      mimetype: clientMime,
    });
    return {
      messageType: 'image',
      mimeType: validatedImg.mimeType,
    };
  }

  // 2. Video path (MP4, MOV, WebM)
  if (
    expectedType === 'video' ||
    (!expectedType && ALLOWED_VIDEO_MIME_TYPES.has(clientMime))
  ) {
    if (clientMime === 'video/webm' && hasEbmlSignature(file.buffer)) {
      return { messageType: 'video', mimeType: 'video/webm' };
    }
    if (
      (clientMime === 'video/mp4' || clientMime === 'video/quicktime' || !clientMime) &&
      hasIsoBmffSignature(file.buffer)
    ) {
      return {
        messageType: 'video',
        mimeType: clientMime === 'video/quicktime' ? 'video/quicktime' : 'video/mp4',
      };
    }
    if (!clientMime && hasEbmlSignature(file.buffer)) {
      return { messageType: 'video', mimeType: 'video/webm' };
    }
    throw new AppError(
      'Invalid video format. Only MP4, MOV, and WebM videos are supported.',
      400,
      { code: 'INVALID_VIDEO_TYPE' }
    );
  }

  // 3. Voice note / Audio path
  if (
    expectedType === 'voice' ||
    (!expectedType && ALLOWED_AUDIO_MIME_TYPES.has(clientMime))
  ) {
    if (hasEbmlSignature(file.buffer)) {
      return { messageType: 'voice', mimeType: 'audio/webm' };
    }
    if (hasOggSignature(file.buffer)) {
      return { messageType: 'voice', mimeType: 'audio/ogg' };
    }
    if (hasIsoBmffSignature(file.buffer)) {
      return { messageType: 'voice', mimeType: 'audio/mp4' };
    }
    if (hasWavSignature(file.buffer)) {
      return { messageType: 'voice', mimeType: 'audio/wav' };
    }
    if (hasMp3Signature(file.buffer)) {
      return { messageType: 'voice', mimeType: 'audio/mpeg' };
    }
    throw new AppError(
      'Invalid voice note format. Record in browser or upload WebM, OGG, M4A, MP3, or WAV audio.',
      400,
      { code: 'INVALID_AUDIO_TYPE' }
    );
  }

  throw new AppError(
    'Unsupported media type. Send JPEG/PNG/WebP photos, MP4/WebM/MOV videos, or voice notes.',
    400,
    { code: 'UNSUPPORTED_MEDIA_TYPE' }
  );
}

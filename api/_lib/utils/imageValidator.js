import { AppError } from './appError.js';

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const MAX_PHOTO_BYTES = 3.5 * 1024 * 1024; // 3.5 MB (safe under Vercel 4.5 MB limit)
export const MIN_IMAGE_DIMENSION = 200;
export const MAX_IMAGE_DIMENSION = 4096;

function detectMagicFormat(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 16) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

function parsePngDimensions(buffer) {
  if (buffer.length < 24) return null;
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

function parseJpegDimensions(buffer) {
  let offset = 2;
  while (offset + 9 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buffer[offset + 1];
    // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
    if (
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf)
    ) {
      return {
        height: buffer.readUInt16BE(offset + 5),
        width: buffer.readUInt16BE(offset + 7),
      };
    }
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01) {
      offset += 2;
      continue;
    }
    if (offset + 3 >= buffer.length) break;
    const segmentLength = buffer.readUInt16BE(offset + 2);
    if (segmentLength < 2) break;
    offset += 2 + segmentLength;
  }
  return null;
}

function parseWebpDimensions(buffer) {
  if (buffer.length < 30) return null;
  const chunkHeader = buffer.subarray(12, 16).toString('ascii');

  if (chunkHeader === 'VP8X') {
    const width = 1 + buffer.readUIntLE(24, 3);
    const height = 1 + buffer.readUIntLE(27, 3);
    return { width, height };
  }

  if (chunkHeader === 'VP8 ') {
    if (buffer[23] === 0x9d && buffer[24] === 0x01 && buffer[25] === 0x2a) {
      const width = buffer.readUInt16LE(26) & 0x3fff;
      const height = buffer.readUInt16LE(28) & 0x3fff;
      return { width, height };
    }
  }

  if (chunkHeader === 'VP8L') {
    const bits = buffer.readUInt32LE(21);
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >> 14) & 0x3fff) + 1;
    return { width, height };
  }

  return null;
}

export function validateUploadedImageBuffer(file) {
  if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
    throw new AppError('Please select an image file to upload.', 400, {
      code: 'MISSING_IMAGE_FILE',
    });
  }

  if (file.size > MAX_PHOTO_BYTES || file.buffer.length > MAX_PHOTO_BYTES) {
    throw new AppError('Image must be 3.5 MB or smaller.', 400, {
      code: 'IMAGE_TOO_LARGE',
    });
  }

  const detectedMime = detectMagicFormat(file.buffer);
  if (!detectedMime || !ALLOWED_IMAGE_MIME_TYPES.has(detectedMime)) {
    throw new AppError(
      'Invalid image format. Only JPEG, PNG, and WebP images are allowed.',
      400,
      { code: 'INVALID_IMAGE_TYPE' }
    );
  }

  if (file.mimetype && !ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
    throw new AppError(
      'Unsupported file MIME type. Only JPEG, PNG, and WebP are accepted.',
      400,
      { code: 'INVALID_MIME_TYPE' }
    );
  }

  let dimensions = null;
  if (detectedMime === 'image/png') {
    dimensions = parsePngDimensions(file.buffer);
  } else if (detectedMime === 'image/jpeg') {
    dimensions = parseJpegDimensions(file.buffer);
  } else if (detectedMime === 'image/webp') {
    dimensions = parseWebpDimensions(file.buffer);
  }

  if (!dimensions || !dimensions.width || !dimensions.height) {
    throw new AppError('Could not read valid image dimensions from this file.', 400, {
      code: 'CORRUPT_IMAGE',
    });
  }

  if (
    dimensions.width < MIN_IMAGE_DIMENSION ||
    dimensions.height < MIN_IMAGE_DIMENSION
  ) {
    throw new AppError(
      `Image is too small. Minimum size is ${MIN_IMAGE_DIMENSION}x${MIN_IMAGE_DIMENSION} pixels.`,
      400,
      { code: 'IMAGE_TOO_SMALL' }
    );
  }

  if (
    dimensions.width > MAX_IMAGE_DIMENSION ||
    dimensions.height > MAX_IMAGE_DIMENSION
  ) {
    throw new AppError(
      `Image dimensions exceed the maximum allowed ${MAX_IMAGE_DIMENSION}x${MAX_IMAGE_DIMENSION} pixels.`,
      400,
      { code: 'IMAGE_DIMENSIONS_EXCEEDED' }
    );
  }

  return {
    mimeType: detectedMime,
    width: dimensions.width,
    height: dimensions.height,
  };
}

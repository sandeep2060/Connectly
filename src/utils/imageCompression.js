const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_DIMENSION = 1200;
const MIN_DIMENSION = 200;
const MAX_UPLOAD_BYTES = 3.5 * 1024 * 1024;
const COMPRESS_SIZE_THRESHOLD = 400 * 1024;

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read the selected image file.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Validates image type/dimensions and compresses large uploads for lower-end mobile devices.
 */
export async function prepareProfilePhotoForUpload(file) {
  if (!file) {
    throw new Error('Please choose an image file.');
  }
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error('Only JPEG, PNG, and WebP images are supported.');
  }

  const img = await loadImageElement(file);
  const { naturalWidth: width, naturalHeight: height } = img;

  if (width < MIN_DIMENSION || height < MIN_DIMENSION) {
    throw new Error(`Image must be at least ${MIN_DIMENSION}x${MIN_DIMENSION} pixels.`);
  }

  const needsResize =
    width > MAX_DIMENSION ||
    height > MAX_DIMENSION ||
    file.size > COMPRESS_SIZE_THRESHOLD;
  if (!needsResize && file.size <= MAX_UPLOAD_BYTES) {
    return file;
  }

  const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height));
  const targetW = Math.max(MIN_DIMENSION, Math.round(width * scale));
  const targetH = Math.max(MIN_DIMENSION, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return file;
  }

  ctx.drawImage(img, 0, 0, targetW, targetH);

  const outputType = file.type === 'image/png' ? 'image/webp' : file.type;
  const blob = await new Promise((resolve) => {
    canvas.toBlob(resolve, outputType, 0.84);
  });

  if (!blob) {
    return file;
  }

  if (blob.size > MAX_UPLOAD_BYTES) {
    throw new Error('Compressed image is still larger than 3.5 MB. Please choose a smaller photo.');
  }

  const extension = outputType === 'image/webp' ? 'webp' : outputType === 'image/png' ? 'png' : 'jpg';
  return new File([blob], `profile-photo.${extension}`, { type: outputType });
}

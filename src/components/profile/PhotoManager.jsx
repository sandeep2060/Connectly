import { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Loader2,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { prepareProfilePhotoForUpload } from '../../utils/imageCompression';
import { profileApi } from '../../utils/profileApi';

const MAX_PHOTOS = 6;

export function PhotoManager({ photos = [], onPhotosChange, onNotify }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [busyPhotoId, setBusyPhotoId] = useState(null);
  const [error, setError] = useState('');

  const handleFileSelect = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || uploading) return;

    setError('');
    setUploading(true);

    try {
      const preparedFile = await prepareProfilePhotoForUpload(file);
      const data = await profileApi.uploadPhoto(preparedFile);
      onPhotosChange(data.photos);
      onNotify?.({
        tone: 'success',
        title: 'Photo uploaded',
        description: 'Your photo has been added to your profile.',
      });
    } catch (err) {
      const message = err?.message || 'Unable to upload photo.';
      setError(message);
      onNotify?.({
        tone: 'error',
        title: 'Photo upload failed',
        description: message,
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSetPrimary = async (photoId) => {
    if (busyPhotoId) return;
    setError('');
    setBusyPhotoId(photoId);

    try {
      const data = await profileApi.setPrimaryPhoto(photoId);
      onPhotosChange(data.photos);
      onNotify?.({
        tone: 'success',
        title: 'Primary photo updated',
        description: 'This photo will appear first on your profile.',
      });
    } catch (err) {
      setError(err?.message || 'Could not update primary photo.');
    } finally {
      setBusyPhotoId(null);
    }
  };

  const handleDelete = async (photoId) => {
    if (busyPhotoId) return;
    setError('');
    setBusyPhotoId(photoId);

    try {
      const data = await profileApi.deletePhoto(photoId);
      onPhotosChange(data.photos);
      onNotify?.({
        tone: 'info',
        title: 'Photo removed',
        description: 'The photo has been deleted from your profile.',
      });
    } catch (err) {
      setError(err?.message || 'Could not delete photo.');
    } finally {
      setBusyPhotoId(null);
    }
  };

  const handleMove = async (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= photos.length || busyPhotoId) return;

    const reordered = [...photos];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    setError('');
    setBusyPhotoId(moved.id);

    try {
      const data = await profileApi.reorderPhotos(reordered.map((p) => p.id));
      onPhotosChange(data.photos);
    } catch (err) {
      setError(err?.message || 'Could not reorder photos.');
    } finally {
      setBusyPhotoId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[var(--color-text-primary)]">
            Profile Photos ({photos.length}/{MAX_PHOTOS})
          </p>
          <p className="text-xs text-[var(--color-text-secondary)]">
            JPEG, PNG, or WebP · Minimum 200×200 px · Max 3.5 MB per image.
          </p>
        </div>

        <div>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileSelect}
            className="sr-only"
            id="profile-photo-upload-input"
          />
          <button
            type="button"
            disabled={uploading || photos.length >= MAX_PHOTOS}
            onClick={() => inputRef.current?.click()}
            className="inline-flex h-10 items-center gap-2 rounded-xl connectly-gradient-bg px-4 text-sm font-semibold text-white shadow-sm transition-opacity hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{uploading ? 'Uploading...' : 'Add photo'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs font-medium text-[#EF4444]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {photos.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--color-border-strong)] bg-[var(--color-bg)] px-6 py-10 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#8B5CF6]/10 text-[#8B5CF6]">
            <Camera className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mt-3 text-sm font-semibold text-[var(--color-text-primary)]">
            No photos uploaded yet
          </p>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--color-text-secondary)]">
            Add at least one clear photo of yourself. Your first photo is automatically set as your primary profile photo.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((photo, index) => {
            const isBusy = busyPhotoId === photo.id;
            return (
              <article
                key={photo.id}
                className="group relative overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)]"
              >
                <img
                  src={photo.imageUrl}
                  alt={`Profile photo ${index + 1}`}
                  loading={index === 0 ? 'eager' : 'lazy'}
                  className="aspect-[3/4] w-full object-cover"
                />

                {photo.isPrimary && (
                  <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#12111B]/80 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                    <Star className="h-3 w-3 fill-[#EC4899] text-[#EC4899]" aria-hidden="true" />
                    Primary
                  </span>
                )}

                <div className="flex items-center justify-between gap-1 border-t border-[var(--color-border)] bg-[var(--color-surface)] p-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={index === 0 || Boolean(busyPhotoId)}
                      onClick={() => handleMove(index, -1)}
                      aria-label="Move photo earlier"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={index === photos.length - 1 || Boolean(busyPhotoId)}
                      onClick={() => handleMove(index, 1)}
                      aria-label="Move photo later"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    {!photo.isPrimary && (
                      <button
                        type="button"
                        disabled={Boolean(busyPhotoId)}
                        onClick={() => handleSetPrimary(photo.id)}
                        title="Set as primary photo"
                        aria-label="Set as primary photo"
                        className="flex h-8 items-center gap-1 rounded-lg border border-[var(--color-border)] px-2 text-[11px] font-semibold text-[var(--color-text-primary)] hover:border-[#8B5CF6] hover:text-[#8B5CF6] disabled:opacity-50 cursor-pointer"
                      >
                        <Star className="h-3 w-3" aria-hidden="true" />
                        <span className="hidden sm:inline">Primary</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={Boolean(busyPhotoId)}
                      onClick={() => handleDelete(photo.id)}
                      aria-label="Delete photo"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-border)] text-[#EF4444] hover:bg-[#EF4444]/10 disabled:opacity-50 cursor-pointer"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

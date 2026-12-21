import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import {
  AlertCircle,
  Camera,
  ImagePlus,
  Loader2,
  MapPin,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { prepareProfilePhotoForUpload } from '../../utils/imageCompression';
import { postsApi } from '../../utils/postsApi';

export function CreatePostModal({
  open,
  onClose,
  onCreated,
  onNotify,
  defaultCity = '',
  user,
  avatarUrl,
}) {
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState(defaultCity || '');
  const [submitting, setSubmitting] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && !location && defaultCity) {
      setLocation(defaultCity);
    }
  }, [open, defaultCity, location]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const resetForm = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl('');
    setCaption('');
    setLocation(defaultCity || '');
    setError('');
  };

  const handleClose = () => {
    if (submitting) return;
    resetForm();
    onClose();
  };

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setError('');
    setPreparing(true);
    try {
      const prepared = await prepareProfilePhotoForUpload(file);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setSelectedFile(prepared);
      setPreviewUrl(URL.createObjectURL(prepared));
    } catch (err) {
      setError(err?.message || 'Could not process the selected photo.');
    } finally {
      setPreparing(false);
    }
  };

  const handleRemoveImage = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting || preparing) return;

    if (!selectedFile && !caption.trim()) {
      setError('Add a photo or write a short note to share.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const data = await postsApi.createPost({
        file: selectedFile,
        caption: caption.trim(),
        location: location.trim(),
      });
      onCreated?.(data.post);
      onNotify?.({
        tone: 'success',
        title: 'Pic note shared',
        description: 'Your post is now live on the Home feed.',
      });
      resetForm();
      onClose();
    } catch (err) {
      setError(err?.message || 'Unable to publish your pic note.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-xs sm:items-center sm:p-4">
          <m.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="w-full max-w-lg overflow-hidden rounded-t-3xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl sm:rounded-3xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-3.5">
              <button
                type="button"
                onClick={handleClose}
                disabled={submitting}
                className="text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
              >
                Cancel
              </button>
              <h2 className="text-sm font-extrabold tracking-tight">New Pic Note</h2>
              <button
                type="submit"
                form="create-pic-note-form"
                disabled={submitting || preparing || (!selectedFile && !caption.trim())}
                className="rounded-full connectly-gradient-bg px-4 py-1.5 text-xs font-bold text-white shadow-xs transition-opacity disabled:opacity-45 cursor-pointer"
              >
                {submitting ? 'Sharing...' : 'Share'}
              </button>
            </div>

            <form
              id="create-pic-note-form"
              onSubmit={handleSubmit}
              className="max-h-[82dvh] space-y-4 overflow-y-auto p-5"
            >
              {/* Author Strip */}
              <div className="flex items-center gap-3">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={user?.fullName || 'You'}
                    className="h-10 w-10 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full connectly-gradient-bg text-sm font-bold text-white">
                    {(user?.fullName || 'M').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{user?.fullName || 'Member'}</p>
                  <div className="mt-0.5 flex items-center gap-1 text-xs text-[var(--color-text-secondary)]">
                    <MapPin className="h-3.5 w-3.5 text-[#EC4899]" aria-hidden="true" />
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      maxLength={100}
                      placeholder="Add city or spot..."
                      aria-label="Location"
                      className="w-full bg-transparent text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-2xl border border-[#EF4444]/35 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs font-medium text-[#EF4444]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              {/* Photo Picker / Preview */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
                id="pic-note-photo-input"
              />

              {previewUrl ? (
                <div className="relative overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)]">
                  <img
                    src={previewUrl}
                    alt="Selected pic note preview"
                    className="max-h-80 w-full object-cover"
                  />
                  <div className="absolute right-2.5 top-2.5 flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-black/65 px-3 text-[11px] font-semibold text-white backdrop-blur-xs hover:bg-black/80 cursor-pointer"
                    >
                      <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Change</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      aria-label="Remove selected photo"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-xs hover:bg-[#EF4444] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={preparing}
                  className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--color-border-strong)] bg-[var(--color-bg)] px-4 py-7 text-center transition-colors hover:border-[#8B5CF6] cursor-pointer"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl connectly-gradient-bg text-white shadow-sm">
                    {preparing ? (
                      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    ) : (
                      <ImagePlus className="h-5 w-5" aria-hidden="true" />
                    )}
                  </span>
                  <div>
                    <p className="text-xs font-bold text-[var(--color-text-primary)]">
                      {preparing ? 'Optimizing photo...' : 'Add a photo for your pic note'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)]">
                      JPEG, PNG, or WebP · Optional if you want a text note
                    </p>
                  </div>
                </button>
              )}

              {/* Caption / Note */}
              <div>
                <textarea
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  rows={3}
                  maxLength={1000}
                  placeholder="Write a caption or share what's on your mind..."
                  aria-label="Pic note caption"
                  className="w-full resize-none rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:border-[#8B5CF6] focus:outline-none"
                />
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-[var(--color-text-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="h-3 w-3 text-[#8B5CF6]" aria-hidden="true" />
                    Visible to Connectly members
                  </span>
                  <span>{caption.length}/1000</span>
                </div>
              </div>
            </form>
          </m.div>
        </div>
      )}
    </AnimatePresence>
  );
}

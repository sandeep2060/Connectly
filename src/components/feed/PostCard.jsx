import { useRef, useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import {
  Bookmark,
  Heart,
  MapPin,
  MessageCircle,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';

function formatRelativeTime(isoDate) {
  if (!isoDate) return 'Just now';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function PostCard({
  post,
  currentUserId,
  onToggleLike,
  onToggleSave,
  onAddComment,
  onDeletePost,
  onNotify,
}) {
  const commentInputRef = useRef(null);
  const [showAllComments, setShowAllComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [heartBurst, setHeartBurst] = useState(false);
  const [busyDelete, setBusyDelete] = useState(false);

  const isOwner = post.author?.userId === currentUserId;
  const comments = post.comments || [];
  const visibleComments = showAllComments ? comments : comments.slice(-2);

  const handleDoubleTapLike = () => {
    setHeartBurst(true);
    window.setTimeout(() => setHeartBurst(false), 650);
    if (!post.likedByMe) {
      onToggleLike?.(post.id);
    }
  };

  const handleShare = async () => {
    const shareTitle = `${post.author?.fullName || 'Connectly member'} on Connectly`;
    const shareText = post.caption
      ? `"${post.caption}" — ${post.author?.fullName || 'Connectly'}`
      : `Check out ${post.author?.fullName || 'this'} pic note on Connectly`;
    const shareUrl = `${window.location.origin}/dashboard`;

    try {
      if (navigator.share) {
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        return;
      }
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      onNotify?.({
        tone: 'success',
        title: 'Post link copied',
        description: 'Share this pic note anywhere with friends.',
      });
    } catch {
      onNotify?.({
        tone: 'info',
        title: 'Ready to share',
        description: shareText,
      });
    }
  };

  const handleCommentSubmit = async (event) => {
    event.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed || submittingComment) return;
    setSubmittingComment(true);
    try {
      await onAddComment?.(post.id, trimmed);
      setCommentText('');
      setShowAllComments(true);
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDelete = async () => {
    if (busyDelete) return;
    setBusyDelete(true);
    try {
      await onDeletePost?.(post.id);
    } finally {
      setBusyDelete(false);
    }
  };

  return (
    <article className="overflow-hidden rounded-3xl connectly-card transition-shadow">
      {/* Instagram-style Author Header */}
      <header className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="shrink-0 rounded-full p-[2px] connectly-gradient-bg">
            {post.author?.avatarUrl ? (
              <img
                src={post.author.avatarUrl}
                alt={post.author.fullName}
                className="h-10 w-10 rounded-full border-2 border-[var(--color-surface)] object-cover"
              />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--color-surface)] bg-[var(--color-surface-muted)] text-sm font-extrabold text-[#8B5CF6]">
                {(post.author?.fullName || 'M').charAt(0).toUpperCase()}
              </div>
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-sm font-bold text-[var(--color-text-primary)]">
                {post.author?.fullName || 'Connectly Member'}
              </p>
              <span className="text-[11px] text-[var(--color-text-muted)]">
                · {formatRelativeTime(post.createdAt)}
              </span>
            </div>
            {(post.location || post.author?.city) && (
              <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-[var(--color-text-secondary)]">
                <MapPin className="h-3 w-3 shrink-0 text-[#EC4899]" aria-hidden="true" />
                <span className="truncate">{post.location || post.author?.city}</span>
              </p>
            )}
          </div>
        </div>

        {isOwner && (
          <button
            type="button"
            disabled={busyDelete}
            onClick={handleDelete}
            aria-label="Delete post"
            title="Delete pic note"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--color-text-muted)] transition-colors hover:bg-[#EF4444]/10 hover:text-[#EF4444] cursor-pointer"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </header>

      {/* Media Area (Photo or Stylized Visual Note Card) */}
      {post.imageUrl ? (
        <div
          onDoubleClick={handleDoubleTapLike}
          className="relative select-none bg-[var(--color-surface-muted)] cursor-pointer"
        >
          <img
            src={post.imageUrl}
            alt={post.caption || `Photo by ${post.author?.fullName || 'member'}`}
            loading="lazy"
            className="max-h-[540px] w-full object-cover"
          />

          <AnimatePresence>
            {heartBurst && (
              <m.div
                initial={{ opacity: 0, scale: 0.4 }}
                animate={{ opacity: 1, scale: 1.15 }}
                exit={{ opacity: 0, scale: 1.35 }}
                transition={{ duration: 0.28 }}
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                <Heart
                  className="h-20 w-20 fill-[#EC4899] text-white drop-shadow-2xl"
                  aria-hidden="true"
                />
              </m.div>
            )}
          </AnimatePresence>
        </div>
      ) : (
        <div
          onDoubleClick={handleDoubleTapLike}
          className="relative mx-4 mb-1 overflow-hidden rounded-2xl bg-gradient-to-br from-[#8B5CF6]/18 via-[#EC4899]/12 to-[#22D3EE]/12 border border-[#8B5CF6]/25 px-6 py-8 select-none cursor-pointer sm:mx-5"
        >
          <Sparkles className="h-5 w-5 text-[#8B5CF6]" aria-hidden="true" />
          <p className="mt-3 whitespace-pre-line text-base font-semibold leading-relaxed text-[var(--color-text-primary)] sm:text-lg">
            {post.caption}
          </p>

          <AnimatePresence>
            {heartBurst && (
              <m.div
                initial={{ opacity: 0, scale: 0.4 }}
                animate={{ opacity: 1, scale: 1.1 }}
                exit={{ opacity: 0, scale: 1.3 }}
                transition={{ duration: 0.28 }}
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                <Heart
                  className="h-16 w-16 fill-[#EC4899] text-white drop-shadow-xl"
                  aria-hidden="true"
                />
              </m.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Instagram Action Bar: Like, Comment, Share + Save */}
      <div className="px-4 pt-3 pb-4 sm:px-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onToggleLike?.(post.id)}
              aria-label={post.likedByMe ? 'Unlike post' : 'Like post'}
              className={`group inline-flex items-center gap-1.5 text-xs font-bold transition-transform active:scale-90 cursor-pointer ${
                post.likedByMe
                  ? 'text-[#EC4899]'
                  : 'text-[var(--color-text-primary)] hover:text-[#EC4899]'
              }`}
            >
              <Heart
                className={`h-6 w-6 transition-all ${
                  post.likedByMe ? 'fill-[#EC4899] text-[#EC4899] scale-105' : ''
                }`}
                aria-hidden="true"
              />
              {post.likeCount > 0 && <span>{post.likeCount}</span>}
            </button>

            <button
              type="button"
              onClick={() => {
                setShowAllComments(true);
                commentInputRef.current?.focus();
              }}
              aria-label="Comment on post"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--color-text-primary)] transition-colors hover:text-[#8B5CF6] cursor-pointer"
            >
              <MessageCircle className="h-6 w-6" aria-hidden="true" />
              {post.commentCount > 0 && <span>{post.commentCount}</span>}
            </button>

            <button
              type="button"
              onClick={handleShare}
              aria-label="Share post"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--color-text-primary)] transition-colors hover:text-[#22D3EE] cursor-pointer"
            >
              <Send className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onToggleSave?.(post.id)}
            aria-label={post.savedByMe ? 'Unsave post' : 'Save post'}
            className={`inline-flex items-center gap-1 text-xs font-bold transition-transform active:scale-90 cursor-pointer ${
              post.savedByMe
                ? 'text-[#8B5CF6]'
                : 'text-[var(--color-text-primary)] hover:text-[#8B5CF6]'
            }`}
          >
            <Bookmark
              className={`h-6 w-6 ${post.savedByMe ? 'fill-[#8B5CF6] text-[#8B5CF6]' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Likes Summary */}
        <p className="mt-2.5 text-xs font-extrabold text-[var(--color-text-primary)]">
          {post.likeCount === 0
            ? 'Be the first to like this'
            : `${post.likeCount} ${post.likeCount === 1 ? 'like' : 'likes'}`}
        </p>

        {/* Caption for Photo Posts */}
        {post.imageUrl && post.caption && (
          <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[var(--color-text-primary)]">
            <span className="mr-1.5 font-bold">{post.author?.fullName}</span>
            <span>{post.caption}</span>
          </p>
        )}

        {/* Comments Preview & Toggle */}
        {comments.length > 2 && !showAllComments && (
          <button
            type="button"
            onClick={() => setShowAllComments(true)}
            className="mt-2 text-xs font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
          >
            View all {comments.length} comments
          </button>
        )}

        {visibleComments.length > 0 && (
          <div className="mt-2 space-y-1.5">
            {visibleComments.map((comment) => (
              <div key={comment.id} className="flex items-start gap-2 text-xs leading-relaxed">
                <span className="font-bold text-[var(--color-text-primary)]">
                  {comment.author?.fullName}
                </span>
                <span className="flex-1 text-[var(--color-text-secondary)]">
                  {comment.body}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Inline Instagram Comment Composer */}
        <form
          onSubmit={handleCommentSubmit}
          className="mt-3 flex items-center gap-2 border-t border-[var(--color-border)] pt-3"
        >
          <input
            ref={commentInputRef}
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            maxLength={400}
            placeholder="Add a comment..."
            aria-label="Add a comment"
            className="h-9 flex-1 bg-transparent text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none sm:text-sm"
          />
          <button
            type="submit"
            disabled={!commentText.trim() || submittingComment}
            className="text-xs font-bold text-[#8B5CF6] transition-opacity hover:text-[#7C3AED] disabled:opacity-40 cursor-pointer"
          >
            {submittingComment ? 'Posting...' : 'Post'}
          </button>
        </form>
      </div>
    </article>
  );
}

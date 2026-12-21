import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Camera,
  Compass,
  ImagePlus,
  MessageCircle,
  Pencil,
  Plus,
  Shield,
  Sparkles,
  User,
} from 'lucide-react';
import { AppHeader } from '../components/common/AppHeader';
import { Logo } from '../components/common/Logo';
import { MobileBottomNav } from '../components/common/MobileBottomNav';
import { ThemeToggle } from '../components/common/ThemeToggle';
import { Button } from '../components/common/Button';
import { CreatePostModal } from '../components/feed/CreatePostModal';
import { PostCard } from '../components/feed/PostCard';
import { useAuth } from '../context/AuthContext';
import { postsApi } from '../utils/postsApi';
import { profileApi } from '../utils/profileApi';

export default function DashboardPage({ theme, onToggleTheme, onNotify }) {
  const { user, refreshCurrentUser } = useAuth();
  const [profileBundle, setProfileBundle] = useState(null);
  const [filter, setFilter] = useState('all'); // 'all' | 'saved' | 'mine'
  const [posts, setPosts] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [feedError, setFeedError] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);

  useEffect(() => {
    document.title = 'Home — Connectly';
  }, []);

  useEffect(() => {
    refreshCurrentUser().catch(() => {});
    profileApi
      .getMyProfile()
      .then((res) => setProfileBundle(res))
      .catch(() => {});
  }, [refreshCurrentUser]);

  const loadPosts = useCallback(async (activeFilter) => {
    setLoadingPosts(true);
    setFeedError('');
    try {
      const res = await postsApi.getFeed(activeFilter);
      setPosts(res.posts || []);
    } catch (err) {
      setFeedError(err?.message || 'Unable to load pic notes right now.');
    } finally {
      setLoadingPosts(false);
    }
  }, []);

  useEffect(() => {
    loadPosts(filter);
  }, [filter, loadPosts]);

  const primaryPhoto =
    profileBundle?.photos?.find((p) => p.isPrimary) ||
    profileBundle?.photos?.[0] ||
    null;

  const recentAuthors = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const post of posts) {
      const uid = post.author?.userId;
      if (!uid || uid === user?.id || seen.has(uid)) continue;
      seen.add(uid);
      list.push(post.author);
      if (list.length >= 10) break;
    }
    return list;
  }, [posts, user?.id]);

  const handlePostCreated = (newPost) => {
    if (!newPost) return;
    if (filter === 'saved') {
      setFilter('all');
      return;
    }
    setPosts((prev) => [newPost, ...prev]);
  };

  const handleToggleLike = async (postId) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        const nextLiked = !post.likedByMe;
        return {
          ...post,
          likedByMe: nextLiked,
          likeCount: Math.max(0, post.likeCount + (nextLiked ? 1 : -1)),
        };
      })
    );

    try {
      const res = await postsApi.toggleLike(postId);
      setPosts((prev) =>
        prev.map((post) =>
          post.id === postId
            ? { ...post, likedByMe: res.liked, likeCount: res.likeCount }
            : post
        )
      );
    } catch (err) {
      onNotify?.({
        tone: 'error',
        title: 'Like failed',
        description: err?.message || 'Could not update like.',
      });
      loadPosts(filter);
    }
  };

  const handleToggleSave = async (postId) => {
    const current = posts.find((p) => p.id === postId);
    const nextSaved = !current?.savedByMe;

    setPosts((prev) =>
      prev
        .map((post) => {
          if (post.id !== postId) return post;
          return {
            ...post,
            savedByMe: nextSaved,
            saveCount: Math.max(0, post.saveCount + (nextSaved ? 1 : -1)),
          };
        })
        .filter((post) => !(filter === 'saved' && post.id === postId && !nextSaved))
    );

    try {
      const res = await postsApi.toggleSave(postId);
      setPosts((prev) =>
        prev.map((post) =>
          post.id === postId
            ? { ...post, savedByMe: res.saved, saveCount: res.saveCount }
            : post
        )
      );
      onNotify?.({
        tone: res.saved ? 'success' : 'info',
        title: res.saved ? 'Saved to bookmarks' : 'Removed from saved',
        description: res.saved
          ? 'Find your saved pic notes anytime under the Saved tab.'
          : 'Removed from your Saved collection.',
      });
    } catch (err) {
      onNotify?.({
        tone: 'error',
        title: 'Save failed',
        description: err?.message || 'Could not update saved state.',
      });
      loadPosts(filter);
    }
  };

  const handleAddComment = async (postId, body) => {
    try {
      const res = await postsApi.addComment(postId, body);
      setPosts((prev) =>
        prev.map((post) =>
          post.id === postId
            ? {
                ...post,
                commentCount: res.commentCount,
                comments: [...(post.comments || []), res.comment],
              }
            : post
        )
      );
    } catch (err) {
      onNotify?.({
        tone: 'error',
        title: 'Comment failed',
        description: err?.message || 'Could not post your comment.',
      });
      throw err;
    }
  };

  const handleDeletePost = async (postId) => {
    try {
      await postsApi.deletePost(postId);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      onNotify?.({
        tone: 'info',
        title: 'Pic note deleted',
        description: 'Your post has been removed.',
      });
    } catch (err) {
      onNotify?.({
        tone: 'error',
        title: 'Delete failed',
        description: err?.message || 'Could not delete post.',
      });
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--color-bg)] text-[var(--color-text-primary)]">
      {/* Desktop Header */}
      <div className="hidden md:block">
        <AppHeader theme={theme} onToggleTheme={onToggleTheme} onNotify={onNotify} />
      </div>

      {/* Mobile Instagram-style Home Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--nav-bg-scrolled)] backdrop-blur-lg md:hidden">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <Logo to="/dashboard" compact />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              aria-label="Create pic note"
              className="inline-flex h-9 items-center gap-1.5 rounded-full connectly-gradient-bg px-3.5 text-xs font-bold text-white shadow-xs cursor-pointer"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
              <span>Post</span>
            </button>

            <button
              type="button"
              onClick={() => setFilter((prev) => (prev === 'saved' ? 'all' : 'saved'))}
              aria-label="Toggle saved posts"
              className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                filter === 'saved'
                  ? 'border-[#8B5CF6] bg-[#8B5CF6]/15 text-[#8B5CF6]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)]'
              }`}
            >
              <Bookmark
                className={`h-4 w-4 ${filter === 'saved' ? 'fill-[#8B5CF6]' : ''}`}
                aria-hidden="true"
              />
            </button>

            <ThemeToggle theme={theme} onToggleTheme={onToggleTheme} />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-3 pt-4 pb-24 sm:px-6 sm:pt-7 md:pb-12">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Primary Instagram-Style Pic Notes Feed */}
          <div className="space-y-4 lg:col-span-7">
            {/* Horizontal Moments / Notes Strip */}
            <section
              aria-label="Pic notes strip"
              className="flex gap-3.5 overflow-x-auto rounded-3xl connectly-card px-4 py-3.5"
            >
              <button
                type="button"
                onClick={() => setComposerOpen(true)}
                className="flex shrink-0 flex-col items-center gap-1.5 text-center cursor-pointer"
              >
                <div className="relative flex h-15 w-15 items-center justify-center rounded-full border-2 border-dashed border-[#8B5CF6]/60 bg-[var(--color-surface-muted)]">
                  {primaryPhoto ? (
                    <img
                      src={primaryPhoto.imageUrl}
                      alt="Your avatar"
                      className="h-full w-full rounded-full object-cover"
                    />
                  ) : (
                    <span className="text-base font-extrabold text-[#8B5CF6]">
                      {(user?.fullName || 'Y').charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--color-surface)] connectly-gradient-bg text-white shadow-xs">
                    <Plus className="h-3 w-3" strokeWidth={2.8} aria-hidden="true" />
                  </span>
                </div>
                <span className="max-w-[68px] truncate text-[11px] font-semibold">
                  Your note
                </span>
              </button>

              {recentAuthors.map((author) => (
                <Link
                  key={author.userId}
                  to="/discover"
                  className="flex shrink-0 flex-col items-center gap-1.5 text-center"
                >
                  <div className="rounded-full p-[2px] connectly-gradient-bg">
                    {author.avatarUrl ? (
                      <img
                        src={author.avatarUrl}
                        alt={author.fullName}
                        className="h-14 w-14 rounded-full border-2 border-[var(--color-surface)] object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[var(--color-surface)] bg-[var(--color-surface-muted)] text-sm font-extrabold text-[#8B5CF6]">
                        {author.fullName.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <span className="max-w-[68px] truncate text-[11px] font-medium text-[var(--color-text-secondary)]">
                    {author.fullName.split(' ')[0]}
                  </span>
                </Link>
              ))}

              {recentAuthors.length === 0 && (
                <Link
                  to="/discover"
                  className="flex flex-1 items-center justify-between rounded-2xl bg-[var(--color-bg)] px-4 py-2 text-left transition-colors hover:bg-[var(--color-surface-muted)]"
                >
                  <div>
                    <p className="text-xs font-bold text-[var(--color-text-primary)]">
                      Share your first Pic Note
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--color-text-secondary)]">
                      Post a photo or quick vibe for people nearby to like &amp; comment.
                    </p>
                  </div>
                  <Sparkles className="h-5 w-5 shrink-0 text-[#EC4899]" aria-hidden="true" />
                </Link>
              )}
            </section>

            {/* Quick Composer Trigger Card */}
            <div className="flex items-center gap-3 rounded-3xl connectly-card px-4 py-3">
              {primaryPhoto ? (
                <img
                  src={primaryPhoto.imageUrl}
                  alt={user?.fullName || 'You'}
                  className="h-10 w-10 shrink-0 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full connectly-gradient-bg text-sm font-bold text-white">
                  {(user?.fullName || 'M').charAt(0).toUpperCase()}
                </div>
              )}

              <button
                type="button"
                onClick={() => setComposerOpen(true)}
                className="flex h-10 flex-1 items-center rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] px-4 text-left text-xs text-[var(--color-text-muted)] transition-colors hover:border-[#8B5CF6] sm:text-sm cursor-pointer"
              >
                Post a pic note or moment...
              </button>

              <button
                type="button"
                onClick={() => setComposerOpen(true)}
                aria-label="Add photo note"
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#8B5CF6]/12 px-3.5 text-xs font-bold text-[#8B5CF6] transition-colors hover:bg-[#8B5CF6]/20 cursor-pointer"
              >
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Photo</span>
              </button>
            </div>

            {/* Feed Filter Pills */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {[
                  { id: 'all', label: 'For You' },
                  { id: 'saved', label: 'Saved' },
                  { id: 'mine', label: 'My Posts' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      filter === tab.id
                        ? 'connectly-gradient-bg text-white shadow-xs'
                        : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <span className="text-[11px] font-medium text-[var(--color-text-muted)]">
                {posts.length} {posts.length === 1 ? 'post' : 'posts'}
              </span>
            </div>

            {/* Feed Content */}
            {loadingPosts ? (
              <div className="rounded-3xl connectly-card p-10 text-center text-sm text-[var(--color-text-secondary)]">
                Loading pic notes...
              </div>
            ) : feedError ? (
              <div className="rounded-3xl connectly-card p-8 text-center">
                <p className="text-sm font-medium text-[#EF4444]">{feedError}</p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => loadPosts(filter)}
                  className="mt-4"
                >
                  Retry
                </Button>
              </div>
            ) : posts.length > 0 ? (
              <div className="space-y-5">
                {posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    currentUserId={user?.id}
                    onToggleLike={handleToggleLike}
                    onToggleSave={handleToggleSave}
                    onAddComment={handleAddComment}
                    onDeletePost={handleDeletePost}
                    onNotify={onNotify}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-3xl connectly-card px-6 py-14 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#8B5CF6]/12 text-[#8B5CF6]">
                  {filter === 'saved' ? (
                    <Bookmark className="h-6 w-6" aria-hidden="true" />
                  ) : (
                    <Camera className="h-6 w-6" aria-hidden="true" />
                  )}
                </div>
                <h2 className="mt-4 text-lg font-extrabold tracking-tight">
                  {filter === 'saved'
                    ? 'No saved pic notes yet'
                    : filter === 'mine'
                      ? 'You have not posted any pic notes yet'
                      : 'Be the first to share a Pic Note'}
                </h2>
                <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-[var(--color-text-secondary)] sm:text-sm">
                  {filter === 'saved'
                    ? 'Tap the bookmark icon on any post in For You to save it here.'
                    : 'Upload a favorite photo with a caption—friends can like, comment, share, and save it.'}
                </p>

                {filter === 'saved' ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setFilter('all')}
                    className="mt-5"
                  >
                    Browse For You
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setComposerOpen(true)}
                    className="mt-5"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Create Pic Note</span>
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Desktop Sidebar: Member Summary & Quick Actions */}
          <aside className="hidden space-y-4 lg:col-span-5 lg:block">
            <div className="sticky top-24 space-y-4">
              <div className="rounded-3xl connectly-card p-6">
                <div className="flex items-center gap-3.5">
                  {primaryPhoto ? (
                    <img
                      src={primaryPhoto.imageUrl}
                      alt={user?.fullName || 'Profile'}
                      className="h-14 w-14 rounded-full object-cover ring-2 ring-[#8B5CF6]/40"
                    />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-full connectly-gradient-bg text-lg font-bold text-white">
                      {(user?.fullName || 'M').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h1 className="truncate text-base font-extrabold tracking-tight">
                      {user?.fullName || 'Member'}
                    </h1>
                    <p className="truncate text-xs text-[var(--color-text-secondary)]">
                      {profileBundle?.profile?.city || 'Connectly Member'} ·{' '}
                      {profileBundle?.completion?.percentage ?? 100}% profile ready
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setComposerOpen(true)}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Post Pic Note</span>
                  </Button>
                  <Button variant="secondary" size="sm" to="/discover">
                    <Compass className="h-4 w-4" aria-hidden="true" />
                    <span>Discover</span>
                  </Button>
                </div>
              </div>

              <div className="rounded-3xl connectly-card p-5 space-y-2">
                <p className="px-2 pb-1 text-xs font-bold uppercase tracking-wider text-[var(--color-text-secondary)]">
                  Quick Shortcuts
                </p>

                <Link
                  to="/profile"
                  className="flex items-center justify-between rounded-2xl px-3 py-2.5 text-sm font-semibold transition-colors hover:bg-[var(--color-surface-muted)]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <User className="h-4 w-4 text-[#8B5CF6]" aria-hidden="true" />
                    My TikTok Profile
                  </span>
                  <span className="text-xs text-[var(--color-text-muted)]">View</span>
                </Link>

                <Link
                  to="/inbox"
                  className="flex items-center justify-between rounded-2xl px-3 py-2.5 text-sm font-semibold transition-colors hover:bg-[var(--color-surface-muted)]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <MessageCircle className="h-4 w-4 text-[#EC4899]" aria-hidden="true" />
                    Inbox &amp; Chats
                  </span>
                  <span className="text-xs text-[var(--color-text-muted)]">Open</span>
                </Link>

                <Link
                  to="/profile/edit"
                  className="flex items-center justify-between rounded-2xl px-3 py-2.5 text-sm font-semibold transition-colors hover:bg-[var(--color-surface-muted)]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Pencil className="h-4 w-4 text-[#8B5CF6]" aria-hidden="true" />
                    Edit Preferences
                  </span>
                  <span className="text-xs text-[var(--color-text-muted)]">Edit</span>
                </Link>

                <Link
                  to="/settings/privacy"
                  className="flex items-center justify-between rounded-2xl px-3 py-2.5 text-sm font-semibold transition-colors hover:bg-[var(--color-surface-muted)]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Shield className="h-4 w-4 text-[#22C55E]" aria-hidden="true" />
                    Privacy Controls
                  </span>
                  <span className="text-xs text-[var(--color-text-muted)]">Manage</span>
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </main>

      <CreatePostModal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        onCreated={handlePostCreated}
        onNotify={onNotify}
        defaultCity={profileBundle?.profile?.city || ''}
        user={user}
        avatarUrl={primaryPhoto?.imageUrl || null}
      />

      <MobileBottomNav />
    </div>
  );
}

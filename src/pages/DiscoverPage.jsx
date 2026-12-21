import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, m } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Heart,
  Loader2,
  MapPin,
  MessageCircle,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { AppHeader } from '../components/common/AppHeader';
import { MobileBottomNav } from '../components/common/MobileBottomNav';
import { Button } from '../components/common/Button';
import { discoverApi } from '../utils/discoverApi';

function formatPreferredGenders(genders) {
  if (!Array.isArray(genders) || genders.length === 0 || genders.includes('everyone')) {
    return 'Everyone';
  }
  return genders
    .map((g) => g.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()))
    .join(', ');
}

export default function DiscoverPage({ theme, onToggleTheme, onNotify }) {
  const [tab, setTab] = useState('discover'); // 'discover' | 'matches'
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState('');

  const [preferences, setPreferences] = useState(null);
  const [viewerCity, setViewerCity] = useState('');
  const [candidates, setCandidates] = useState([]);
  const [photoIndex, setPhotoIndex] = useState(0);

  const [matches, setMatches] = useState([]);
  const [liked, setLiked] = useState([]);
  const [mutualMatchModal, setMutualMatchModal] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchResults, setSearchResults] = useState({
    directMatches: [],
    relatedMatches: [],
  });
  const [selectedSearchPerson, setSelectedSearchPerson] = useState(null);

  useEffect(() => {
    document.title = 'Discover — Connectly';
  }, []);

  const loadDiscoverData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [feedRes, matchesRes] = await Promise.all([
        discoverApi.getFeed(),
        discoverApi.getMatches(),
      ]);
      setPreferences(feedRes.preferences || null);
      setViewerCity(feedRes.viewerCity || '');
      setCandidates(feedRes.candidates || []);
      setPhotoIndex(0);
      setMatches(matchesRes.matches || []);
      setLiked(matchesRes.liked || []);
    } catch (err) {
      setError(err?.message || 'Unable to load discovery matches.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDiscoverData();
  }, [loadDiscoverData]);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearching(false);
      setSearchError('');
      setSearchResults({ directMatches: [], relatedMatches: [] });
      return;
    }

    let active = true;
    setSearching(true);
    setSearchError('');

    const timer = window.setTimeout(async () => {
      try {
        const res = await discoverApi.search(trimmed);
        if (!active) return;
        setSearchResults({
          directMatches: res.directMatches || [],
          relatedMatches: res.relatedMatches || [],
        });
      } catch (err) {
        if (!active) return;
        setSearchError(err?.message || 'Unable to search profiles right now.');
      } finally {
        if (active) setSearching(false);
      }
    }, 220);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  const currentCandidate = candidates[0] || null;
  const candidatePhotos = useMemo(
    () => currentCandidate?.photos || [],
    [currentCandidate?.photos]
  );
  const activePhoto = candidatePhotos[photoIndex] || candidatePhotos[0] || null;

  const handleCandidateAction = async (action) => {
    if (!currentCandidate || acting) return;
    setActing(true);
    const target = currentCandidate;

    try {
      const res = await discoverApi.sendAction(target.userId, action);
      setCandidates((prev) => prev.filter((c) => c.userId !== target.userId));
      setPhotoIndex(0);

      if (action === 'like') {
        if (res.matched) {
          setMatches((prev) => [{ ...target, matched: true }, ...prev]);
          setMutualMatchModal(target);
        } else {
          setLiked((prev) => [{ ...target, matched: false }, ...prev]);
          onNotify?.({
            tone: 'success',
            title: `Liked ${target.fullName}`,
            description: 'Added to your Likes list. You will match if they like you back!',
          });
        }
      } else {
        onNotify?.({
          tone: 'info',
          title: `Removed ${target.fullName}`,
          description: 'They will not appear in your Discover queue.',
        });
      }
    } catch (err) {
      onNotify?.({
        tone: 'error',
        title: 'Action failed',
        description: err?.message || 'Could not update your selection.',
      });
    } finally {
      setActing(false);
    }
  };

  const handleRemoveFromLiked = async (person) => {
    if (!person || acting) return;
    setActing(true);
    try {
      await discoverApi.sendAction(person.userId, 'pass');
      setMatches((prev) => prev.filter((mItem) => mItem.userId !== person.userId));
      setLiked((prev) => prev.filter((lItem) => lItem.userId !== person.userId));
      onNotify?.({
        tone: 'info',
        title: `Removed ${person.fullName}`,
        description: 'Removed from your liked connections.',
      });
    } catch (err) {
      onNotify?.({
        tone: 'error',
        title: 'Remove failed',
        description: err?.message || 'Unable to remove right now.',
      });
    } finally {
      setActing(false);
    }
  };

  const handleResetSkipped = async () => {
    if (resetting) return;
    setResetting(true);
    try {
      const res = await discoverApi.resetPassed();
      await loadDiscoverData();
      onNotify?.({
        tone: 'info',
        title: 'Skipped profiles restored',
        description:
          res.resetCount > 0
            ? `${res.resetCount} previously removed profile(s) are back in Discover.`
            : 'There were no skipped profiles to restore.',
      });
    } catch (err) {
      onNotify?.({
        tone: 'error',
        title: 'Reset failed',
        description: err?.message || 'Could not reset skipped profiles.',
      });
    } finally {
      setResetting(false);
    }
  };

  const handleSearchAction = async (person, action) => {
    if (!person || acting) return;
    setActing(true);
    try {
      const res = await discoverApi.sendAction(person.userId, action);
      setCandidates((prev) => prev.filter((c) => c.userId !== person.userId));

      const applyUpdate = (list) =>
        list.map((item) =>
          item.userId === person.userId
            ? {
                ...item,
                viewerAction: action,
                matched: action === 'like' ? Boolean(res.matched) : false,
              }
            : item
        );

      setSearchResults((prev) => ({
        directMatches: applyUpdate(prev.directMatches),
        relatedMatches: applyUpdate(prev.relatedMatches),
      }));

      if (selectedSearchPerson?.userId === person.userId) {
        setSelectedSearchPerson((prev) =>
          prev
            ? {
                ...prev,
                viewerAction: action,
                matched: action === 'like' ? Boolean(res.matched) : false,
              }
            : null
        );
      }

      if (action === 'like') {
        if (res.matched) {
          setMatches((prev) =>
            prev.some((mItem) => mItem.userId === person.userId)
              ? prev
              : [{ ...person, matched: true }, ...prev]
          );
          setLiked((prev) => prev.filter((lItem) => lItem.userId !== person.userId));
          setMutualMatchModal(person);
        } else {
          setLiked((prev) =>
            prev.some((lItem) => lItem.userId === person.userId)
              ? prev
              : [{ ...person, matched: false }, ...prev]
          );
          onNotify?.({
            tone: 'success',
            title: `Liked ${person.fullName}`,
            description: 'Added to your Likes list.',
          });
        }
      } else {
        setMatches((prev) => prev.filter((mItem) => mItem.userId !== person.userId));
        setLiked((prev) => prev.filter((lItem) => lItem.userId !== person.userId));
        onNotify?.({
          tone: 'info',
          title: `Removed ${person.fullName}`,
          description: 'Removed from your Discover & Likes list.',
        });
      }
    } catch (err) {
      onNotify?.({
        tone: 'error',
        title: 'Action failed',
        description: err?.message || 'Could not update your selection.',
      });
    } finally {
      setActing(false);
    }
  };

  const totalMatchesCount = matches.length + liked.length;
  const isSearchActive = searchQuery.trim().length > 0;
  const hasSearchResults =
    searchResults.directMatches.length > 0 || searchResults.relatedMatches.length > 0;

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--color-bg)] text-[var(--color-text-primary)]">
      {/* Desktop Header */}
      <div className="hidden md:block">
        <AppHeader theme={theme} onToggleTheme={onToggleTheme} onNotify={onNotify} />
      </div>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--nav-bg-scrolled)] backdrop-blur-lg md:hidden">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4">
          <div className="flex items-center gap-1.5">
            <Compass className="h-5 w-5 text-[#8B5CF6]" aria-hidden="true" />
            <span className="text-base font-extrabold tracking-tight">Discover</span>
          </div>

          <div className="flex items-center rounded-full bg-[var(--color-surface-muted)] p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTab('discover')}
              className={`rounded-full px-3 py-1 transition-colors cursor-pointer ${
                tab === 'discover'
                  ? 'connectly-gradient-bg text-white shadow-xs'
                  : 'text-[var(--color-text-secondary)]'
              }`}
            >
              Find ({candidates.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('matches')}
              className={`rounded-full px-3 py-1 transition-colors cursor-pointer ${
                tab === 'matches'
                  ? 'connectly-gradient-bg text-white shadow-xs'
                  : 'text-[var(--color-text-secondary)]'
              }`}
            >
              Likes ({totalMatchesCount})
            </button>
          </div>

          <Link
            to="/profile/edit"
            aria-label="Edit match preferences"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)]"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-3 pt-4 pb-24 sm:px-4 sm:pt-6 md:pb-12">
        {/* Search by Name or @username */}
        <div className="mb-3">
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-4 h-4 w-4 text-[var(--color-text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name or @username..."
              aria-label="Search people by name or username"
              className="h-11 w-full rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] pl-11 pr-10 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] shadow-xs focus:border-[#8B5CF6] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Desktop Sub-Header + Preference Pills */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="hidden md:flex items-center gap-2 rounded-full bg-[var(--color-surface)] border border-[var(--color-border)] p-1">
            <button
              type="button"
              onClick={() => setTab('discover')}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                tab === 'discover'
                  ? 'connectly-gradient-bg text-white'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              Find Matches ({candidates.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('matches')}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                tab === 'matches'
                  ? 'connectly-gradient-bg text-white'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              Matches &amp; Likes ({totalMatchesCount})
            </button>
          </div>

          {preferences && (
            <div className="flex w-full items-center justify-between gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 text-xs md:w-auto md:flex-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[var(--color-text-secondary)]">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#EC4899]" aria-hidden="true" />
                <span>
                  Nearest to{' '}
                  <strong className="text-[var(--color-text-primary)]">
                    {viewerCity || 'you'}
                  </strong>
                </span>
                <span>·</span>
                <span className="font-semibold text-[var(--color-text-primary)]">
                  {formatPreferredGenders(preferences.preferredGenders)}
                </span>
                <span>·</span>
                <span>
                  Ages {preferences.minAge}–{preferences.maxAge}
                </span>
              </div>
              <Link
                to="/profile/edit"
                className="shrink-0 font-bold text-[#8B5CF6] hover:underline"
              >
                Edit
              </Link>
            </div>
          )}
        </div>

        {isSearchActive ? (
          <section aria-label="Search results" className="space-y-4">
            {searching ? (
              <div className="flex items-center justify-center gap-2 rounded-3xl connectly-card p-10 text-sm text-[var(--color-text-secondary)]">
                <Loader2 className="h-4 w-4 animate-spin text-[#8B5CF6]" aria-hidden="true" />
                <span>Searching &ldquo;{searchQuery.trim()}&rdquo;...</span>
              </div>
            ) : searchError ? (
              <div className="rounded-3xl connectly-card p-8 text-center">
                <p className="text-sm font-medium text-[#EF4444]">{searchError}</p>
              </div>
            ) : hasSearchResults ? (
              <>
                {searchResults.directMatches.length > 0 && (
                  <div className="rounded-3xl connectly-card p-4 sm:p-5">
                    <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--color-text-secondary)]">
                      Matches for &ldquo;{searchQuery.trim()}&rdquo; ({searchResults.directMatches.length})
                    </h2>
                    <div className="mt-3 divide-y divide-[var(--color-border)]">
                      {searchResults.directMatches.map((person) => {
                        const thumb = person.photos?.[0]?.imageUrl;
                        return (
                          <div
                            key={person.userId}
                            className="flex flex-wrap items-center justify-between gap-3 py-3"
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedSearchPerson(person)}
                              className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                            >
                              <div className="relative shrink-0">
                                {thumb ? (
                                  <img
                                    src={thumb}
                                    alt={person.fullName}
                                    className="h-12 w-12 rounded-full object-cover"
                                  />
                                ) : (
                                  <div className="flex h-12 w-12 items-center justify-center rounded-full connectly-gradient-bg text-sm font-bold text-white">
                                    {person.fullName.charAt(0).toUpperCase()}
                                  </div>
                                )}
                                {person.onlineStatusVisible && (
                                  <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[var(--color-surface)] bg-[#22C55E]" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="truncate text-sm font-bold">
                                    {person.fullName}, {person.age}
                                  </span>
                                  <span className="text-xs font-medium text-[#8B5CF6]">
                                    {person.username}
                                  </span>
                                </div>
                                <p className="mt-0.5 truncate text-xs text-[var(--color-text-secondary)]">
                                  {person.distanceLabel} · <span className="capitalize">{person.gender}</span>
                                </p>
                              </div>
                            </button>

                            <div className="flex shrink-0 items-center gap-2">
                              {person.matched ? (
                                <Link
                                  to={`/inbox?user=${encodeURIComponent(person.userId)}`}
                                  className="inline-flex h-9 items-center gap-1 rounded-xl connectly-gradient-bg px-3 text-xs font-bold text-white"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Matched</span>
                                </Link>
                              ) : person.viewerAction === 'like' ? (
                                <span className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#EC4899]/12 px-3 text-xs font-bold text-[#EC4899]">
                                  <Heart className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                                  <span>Liked</span>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={acting}
                                  onClick={() => handleSearchAction(person, 'like')}
                                  className="inline-flex h-9 items-center gap-1 rounded-xl connectly-gradient-bg px-3 text-xs font-bold text-white cursor-pointer"
                                >
                                  <Heart className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                                  <span>Like</span>
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={acting}
                                onClick={() => handleSearchAction(person, 'pass')}
                                aria-label={`Remove ${person.fullName}`}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[#EF4444]/50 hover:text-[#EF4444] cursor-pointer"
                              >
                                <X className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {searchResults.relatedMatches.length > 0 && (
                  <div className="rounded-3xl connectly-card p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--color-text-secondary)]">
                        <Sparkles className="h-3.5 w-3.5 text-[#8B5CF6]" aria-hidden="true" />
                        Related Names ({searchResults.relatedMatches.length})
                      </h2>
                      <span className="text-[11px] text-[var(--color-text-muted)]">
                        Similar names &amp; usernames
                      </span>
                    </div>
                    <div className="mt-3 divide-y divide-[var(--color-border)]">
                      {searchResults.relatedMatches.map((person) => {
                        const thumb = person.photos?.[0]?.imageUrl;
                        return (
                          <div
                            key={person.userId}
                            className="flex flex-wrap items-center justify-between gap-3 py-3"
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedSearchPerson(person)}
                              className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                            >
                              {thumb ? (
                                <img
                                  src={thumb}
                                  alt={person.fullName}
                                  className="h-11 w-11 shrink-0 rounded-full object-cover"
                                />
                              ) : (
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-muted)] text-sm font-bold text-[#8B5CF6]">
                                  {person.fullName.charAt(0).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="truncate text-sm font-bold">
                                    {person.fullName}, {person.age}
                                  </span>
                                  <span className="text-xs font-medium text-[#8B5CF6]">
                                    {person.username}
                                  </span>
                                  <span className="rounded-full bg-[#8B5CF6]/12 px-2 py-0.5 text-[10px] font-semibold text-[#8B5CF6]">
                                    Related name
                                  </span>
                                </div>
                                <p className="mt-0.5 truncate text-xs text-[var(--color-text-secondary)]">
                                  {person.distanceLabel}
                                </p>
                              </div>
                            </button>

                            <div className="flex shrink-0 items-center gap-2">
                              {person.matched ? (
                                <Link
                                  to={`/inbox?user=${encodeURIComponent(person.userId)}`}
                                  className="inline-flex h-9 items-center gap-1 rounded-xl connectly-gradient-bg px-3 text-xs font-bold text-white"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Matched</span>
                                </Link>
                              ) : person.viewerAction === 'like' ? (
                                <span className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#EC4899]/12 px-3 text-xs font-bold text-[#EC4899]">
                                  <Heart className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                                  <span>Liked</span>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={acting}
                                  onClick={() => handleSearchAction(person, 'like')}
                                  className="inline-flex h-9 items-center gap-1 rounded-xl connectly-gradient-bg px-3 text-xs font-bold text-white cursor-pointer"
                                >
                                  <Heart className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                                  <span>Like</span>
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={acting}
                                onClick={() => handleSearchAction(person, 'pass')}
                                aria-label={`Remove ${person.fullName}`}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[#EF4444]/50 hover:text-[#EF4444] cursor-pointer"
                              >
                                <X className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-3xl connectly-card px-6 py-12 text-center">
                <Search className="mx-auto h-8 w-8 text-[var(--color-text-muted)]" aria-hidden="true" />
                <h2 className="mt-3 text-base font-extrabold">
                  No people found for &ldquo;{searchQuery.trim()}&rdquo;
                </h2>
                <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                  Try searching with a different name, partial spelling, or @username.
                </p>
              </div>
            )}
          </section>
        ) : loading ? (
          <div className="rounded-3xl connectly-card p-10 text-center text-sm text-[var(--color-text-secondary)]">
            Finding nearest matches for your preferences...
          </div>
        ) : error ? (
          <div className="rounded-3xl connectly-card p-8 text-center">
            <p className="text-sm font-medium text-[#EF4444]">{error}</p>
            <Button variant="secondary" size="sm" onClick={loadDiscoverData} className="mt-4">
              Try again
            </Button>
          </div>
        ) : tab === 'discover' ? (
          currentCandidate ? (
            <div className="flex flex-col items-center">
              <AnimatePresence mode="wait">
                <m.article
                  key={currentCandidate.userId}
                  initial={{ opacity: 0, y: 12, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.22 }}
                  className="w-full overflow-hidden rounded-3xl connectly-card"
                >
                  {/* Full-bleed TikTok-style Portrait Photo Area */}
                  <div className="relative aspect-[3/4] max-h-[540px] w-full bg-[var(--color-surface-muted)]">
                    {activePhoto ? (
                      <img
                        src={activePhoto.imageUrl}
                        alt={`${currentCandidate.fullName}'s photo`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#8B5CF6]/20 via-[var(--color-surface-muted)] to-[#EC4899]/20 p-6 text-center">
                        <div className="flex h-20 w-20 items-center justify-center rounded-full connectly-gradient-bg text-3xl font-extrabold text-white shadow-md">
                          {currentCandidate.fullName.charAt(0).toUpperCase()}
                        </div>
                        <p className="mt-3 text-xs font-medium text-[var(--color-text-secondary)]">
                          No photo uploaded yet
                        </p>
                      </div>
                    )}

                    {/* Multi-photo Story Bars */}
                    {candidatePhotos.length > 1 && (
                      <div className="absolute inset-x-3 top-3 z-20 flex gap-1.5">
                        {candidatePhotos.map((p, idx) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setPhotoIndex(idx)}
                            aria-label={`View photo ${idx + 1}`}
                            className={`h-1 flex-1 rounded-full transition-colors cursor-pointer ${
                              idx === photoIndex ? 'bg-white' : 'bg-white/40'
                            }`}
                          />
                        ))}
                      </div>
                    )}

                    {/* Tap left / right photo navigation */}
                    {candidatePhotos.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setPhotoIndex(
                              (i) => (i - 1 + candidatePhotos.length) % candidatePhotos.length
                            )
                          }
                          aria-label="Previous photo"
                          className="absolute inset-y-0 left-0 z-10 w-1/3 cursor-pointer"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setPhotoIndex((i) => (i + 1) % candidatePhotos.length)
                          }
                          aria-label="Next photo"
                          className="absolute inset-y-0 right-0 z-10 w-1/3 cursor-pointer"
                        />
                      </>
                    )}

                    {/* Top-left Nearest / Online Badges */}
                    <div className="pointer-events-none absolute left-3 top-6 z-20 flex flex-wrap gap-1.5">
                      {currentCandidate.isSameCity && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#22C55E] px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
                          <MapPin className="h-3 w-3" aria-hidden="true" />
                          Nearest · Same city
                        </span>
                      )}
                      {currentCandidate.onlineStatusVisible && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
                          Active
                        </span>
                      )}
                    </div>

                    {/* Bottom Gradient Overlay Identity */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-5 pt-16 pb-5 text-white">
                      <div className="flex items-end justify-between gap-2">
                        <div>
                          <h1 className="text-2xl font-extrabold tracking-tight">
                            {currentCandidate.fullName}, {currentCandidate.age}
                          </h1>
                          {currentCandidate.username && (
                            <p className="text-xs font-semibold text-white/80">
                              {currentCandidate.username}
                            </p>
                          )}
                          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-white/85">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-[#EC4899]" aria-hidden="true" />
                              {currentCandidate.distanceLabel}
                            </span>
                            <span>·</span>
                            <span className="capitalize">{currentCandidate.gender}</span>
                          </p>
                        </div>

                        {candidatePhotos.length > 1 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-semibold">
                            <ChevronLeft className="h-3 w-3" aria-hidden="true" />
                            {photoIndex + 1}/{candidatePhotos.length}
                            <ChevronRight className="h-3 w-3" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Bio, Shared Interests & Intentions */}
                  <div className="space-y-4 p-5">
                    <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--color-text-primary)]">
                      {currentCandidate.bio || 'Excited to meet new people on Connectly!'}
                    </p>

                    {currentCandidate.intentions?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {currentCandidate.intentions.map((item) => (
                          <span
                            key={item.id}
                            className="inline-flex items-center gap-1 rounded-full bg-[#8B5CF6]/12 px-2.5 py-1 text-xs font-semibold text-[#8B5CF6]"
                          >
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                            {item.name}
                          </span>
                        ))}
                      </div>
                    )}

                    {currentCandidate.interests?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {currentCandidate.interests.map((item) => {
                          const isShared = currentCandidate.sharedInterests?.some(
                            (s) => s.id === item.id
                          );
                          return (
                            <span
                              key={item.id}
                              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                isShared
                                  ? 'border border-[#EC4899]/40 bg-[#EC4899]/12 text-[#EC4899]'
                                  : 'border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text-secondary)]'
                              }`}
                            >
                              {isShared ? `★ ${item.name}` : item.name}
                            </span>
                          );
                        })}
                      </div>
                    )}

                    {/* Like / Remove Action Buttons */}
                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <button
                        type="button"
                        disabled={acting}
                        onClick={() => handleCandidateAction('pass')}
                        className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-[var(--color-border-strong)] bg-[var(--color-bg)] text-sm font-bold text-[var(--color-text-primary)] transition-all hover:border-[#EF4444]/60 hover:bg-[#EF4444]/10 hover:text-[#EF4444] active:scale-95 disabled:opacity-50 cursor-pointer"
                      >
                        <X className="h-5 w-5" aria-hidden="true" />
                        <span>Remove</span>
                      </button>

                      <button
                        type="button"
                        disabled={acting}
                        onClick={() => handleCandidateAction('like')}
                        className="flex h-12 items-center justify-center gap-2 rounded-2xl connectly-gradient-bg text-sm font-bold text-white shadow-md transition-all hover:brightness-105 active:scale-95 disabled:opacity-50 cursor-pointer"
                      >
                        <Heart className="h-5 w-5 fill-current" aria-hidden="true" />
                        <span>Like</span>
                      </button>
                    </div>
                  </div>
                </m.article>
              </AnimatePresence>
            </div>
          ) : (
            /* Empty Queue State */
            <div className="rounded-3xl connectly-card px-6 py-14 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#8B5CF6]/12 text-[#8B5CF6]">
                <Users className="h-7 w-7" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-lg font-extrabold tracking-tight">
                No more profiles matching right now
              </h2>
              <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-[var(--color-text-secondary)] sm:text-sm">
                You have seen everyone matching your current gender and age preferences, or no new members near {viewerCity || 'you'} have joined yet.
              </p>

              <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleResetSkipped}
                  loading={resetting}
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Show removed profiles again</span>
                </Button>
                <Button variant="secondary" size="sm" to="/profile/edit">
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  <span>Adjust preferences</span>
                </Button>
              </div>
            </div>
          )
        ) : (
          /* Matches & Likes Tab */
          <div className="space-y-5">
            <section className="rounded-3xl connectly-card p-5">
              <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[var(--color-text-secondary)]">
                <Sparkles className="h-4 w-4 text-[#EC4899]" aria-hidden="true" />
                Mutual Matches ({matches.length})
              </h2>

              {matches.length > 0 ? (
                <div className="mt-3 divide-y divide-[var(--color-border)]">
                  {matches.map((person) => {
                    const thumb = person.photos?.[0]?.imageUrl;
                    return (
                      <div
                        key={person.userId}
                        className="flex items-center justify-between gap-3 py-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={person.fullName}
                              className="h-12 w-12 shrink-0 rounded-full object-cover"
                            />
                          ) : (
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full connectly-gradient-bg text-sm font-bold text-white">
                              {person.fullName.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold">
                              {person.fullName}, {person.age}
                            </p>
                            <p className="truncate text-xs text-[var(--color-text-secondary)]">
                              {person.distanceLabel}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <Link
                            to={`/inbox?user=${encodeURIComponent(person.userId)}`}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl connectly-gradient-bg px-3 text-xs font-bold text-white"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Message</span>
                          </Link>
                          <button
                            type="button"
                            disabled={acting}
                            onClick={() => handleRemoveFromLiked(person)}
                            aria-label={`Remove ${person.fullName}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[#EF4444]/50 hover:text-[#EF4444] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-3 text-xs text-[var(--color-text-muted)]">
                  When someone you like also likes you back, they will appear here as a mutual match.
                </p>
              )}
            </section>

            <section className="rounded-3xl connectly-card p-5">
              <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[var(--color-text-secondary)]">
                <Heart className="h-4 w-4 text-[#8B5CF6]" aria-hidden="true" />
                People You Liked ({liked.length})
              </h2>

              {liked.length > 0 ? (
                <div className="mt-3 divide-y divide-[var(--color-border)]">
                  {liked.map((person) => {
                    const thumb = person.photos?.[0]?.imageUrl;
                    return (
                      <div
                        key={person.userId}
                        className="flex items-center justify-between gap-3 py-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={person.fullName}
                              className="h-12 w-12 shrink-0 rounded-full object-cover"
                            />
                          ) : (
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-muted)] text-sm font-bold text-[#8B5CF6]">
                              {person.fullName.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold">
                              {person.fullName}, {person.age}
                            </p>
                            <p className="truncate text-xs text-[var(--color-text-secondary)]">
                              {person.distanceLabel} · <span className="capitalize">{person.gender}</span>
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={acting}
                          onClick={() => handleRemoveFromLiked(person)}
                          className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-[var(--color-border)] px-3 text-xs font-semibold text-[var(--color-text-secondary)] hover:border-[#EF4444]/50 hover:text-[#EF4444] cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-3 text-xs text-[var(--color-text-muted)]">
                  Like someone in Discover to keep track of them here.
                </p>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Search Person Profile Quick Preview Modal */}
      <AnimatePresence>
        {selectedSearchPerson && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
            <m.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-sm overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl"
            >
              <div className="relative aspect-[4/4.5] w-full bg-[var(--color-surface-muted)]">
                {selectedSearchPerson.photos?.[0]?.imageUrl ? (
                  <img
                    src={selectedSearchPerson.photos[0].imageUrl}
                    alt={selectedSearchPerson.fullName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center connectly-gradient-bg text-4xl font-extrabold text-white">
                    {selectedSearchPerson.fullName.charAt(0).toUpperCase()}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedSearchPerson(null)}
                  aria-label="Close profile preview"
                  className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/75 cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-4 text-white">
                  <h2 className="text-xl font-extrabold">
                    {selectedSearchPerson.fullName}, {selectedSearchPerson.age}
                  </h2>
                  <p className="text-xs font-semibold text-white/85">
                    {selectedSearchPerson.username} · {selectedSearchPerson.distanceLabel}
                  </p>
                </div>
              </div>

              <div className="space-y-3 p-4">
                <p className="text-xs leading-relaxed text-[var(--color-text-secondary)]">
                  {selectedSearchPerson.bio || 'Excited to connect on Connectly!'}
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={acting}
                    onClick={() => {
                      handleSearchAction(selectedSearchPerson, 'pass');
                      setSelectedSearchPerson(null);
                    }}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--color-border-strong)] text-xs font-bold hover:border-[#EF4444]/60 hover:text-[#EF4444] cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                  <button
                    type="button"
                    disabled={acting}
                    onClick={() => {
                      handleSearchAction(selectedSearchPerson, 'like');
                      setSelectedSearchPerson(null);
                    }}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-xl connectly-gradient-bg text-xs font-bold text-white cursor-pointer"
                  >
                    <Heart className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>{selectedSearchPerson.viewerAction === 'like' ? 'Liked' : 'Like'}</span>
                  </button>
                </div>
              </div>
            </m.div>
          </div>
        )}
      </AnimatePresence>

      {/* Mutual Match Celebration Modal */}
      <AnimatePresence>
        {mutualMatchModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
            <m.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-sm rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-center shadow-2xl"
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full connectly-gradient-bg text-white shadow-md">
                <Heart className="h-7 w-7 fill-current" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-2xl font-extrabold tracking-tight connectly-gradient-text">
                It&apos;s a Match!
              </h2>
              <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
                You and <strong className="text-[var(--color-text-primary)]">{mutualMatchModal.fullName}</strong> liked each other!
              </p>

              <div className="mt-6 flex flex-col gap-2.5">
                <Link
                  to={
                    mutualMatchModal?.userId
                      ? `/inbox?user=${encodeURIComponent(mutualMatchModal.userId)}`
                      : '/inbox'
                  }
                  onClick={() => setMutualMatchModal(null)}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl connectly-gradient-bg px-4 text-sm font-bold text-white"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Go to Inbox</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setMutualMatchModal(null)}
                  className="inline-flex h-10 items-center justify-center rounded-xl border border-[var(--color-border)] text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
                >
                  Keep Discovering
                </button>
              </div>
            </m.div>
          </div>
        )}
      </AnimatePresence>

      <MobileBottomNav />
    </div>
  );
}

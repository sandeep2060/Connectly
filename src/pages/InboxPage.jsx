import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  CheckCheck,
  ChevronRight,
  Heart,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { AppHeader } from '../components/common/AppHeader';
import { MobileBottomNav } from '../components/common/MobileBottomNav';
import { useAuth } from '../context/AuthContext';
import { profileApi } from '../utils/profileApi';
import mayaAvatar from '../assets/profile-maya.jpg';
import arjunAvatar from '../assets/profile-arjun.jpg';
import elenaAvatar from '../assets/profile-elena.jpg';

function buildInitialThreads(user, profileBundle) {
  const firstName = (user?.fullName || 'there').split(' ')[0];
  const city = profileBundle?.profile?.city || 'your city';
  const completion = profileBundle?.completion?.percentage ?? 100;

  return [
    {
      id: 'connectly-concierge',
      name: 'Connectly Concierge',
      handle: '@connectly',
      avatar: null,
      initials: 'C',
      online: true,
      verified: true,
      unread: 1,
      time: 'Just now',
      messages: [
        {
          id: 'm-1',
          sender: 'them',
          text: `Welcome to your Connectly Inbox, ${firstName}! Your profile is ${completion}% complete.`,
          time: 'Now',
        },
        {
          id: 'm-2',
          sender: 'them',
          text: 'Tip: Add up to 6 photos from the + button below to make your TikTok-style profile grid stand out.',
          time: 'Now',
        },
      ],
    },
    {
      id: 'maya-lin',
      name: 'Maya Lin',
      handle: '@maya_lin',
      avatar: mayaAvatar,
      online: true,
      verified: false,
      unread: 1,
      time: '14m',
      messages: [
        {
          id: 'm-3',
          sender: 'them',
          text: `Hey ${firstName}! Saw you're exploring connections around ${city}. Live multi-member chat arrives in Milestone 4!`,
          time: '14m ago',
        },
      ],
    },
    {
      id: 'arjun-rao',
      name: 'Arjun Rao',
      handle: '@arjun_rao',
      avatar: arjunAvatar,
      online: false,
      verified: false,
      unread: 0,
      time: '2h',
      messages: [
        {
          id: 'm-4',
          sender: 'them',
          text: 'Coffee walks and weekend photography meetups are always a great vibe.',
          time: '2h ago',
        },
        {
          id: 'm-5',
          sender: 'me',
          text: 'Totally agree! Looking forward to connecting once Discovery launches.',
          time: '1h ago',
        },
      ],
    },
    {
      id: 'elena-vance',
      name: 'Elena Vance',
      handle: '@elena_v',
      avatar: elenaAvatar,
      online: true,
      verified: false,
      unread: 0,
      time: '1d',
      messages: [
        {
          id: 'm-6',
          sender: 'them',
          text: 'Your privacy settings keep you in full control of who can message you.',
          time: '1d ago',
        },
      ],
    },
  ];
}

function getStorageKey(userId) {
  return userId ? `connectly-inbox-threads:${userId}` : null;
}

export default function InboxPage({ theme, onToggleTheme, onNotify }) {
  const { user } = useAuth();
  const [profileBundle, setProfileBundle] = useState(null);
  const [threads, setThreads] = useState([]);
  const [activeThreadId, setActiveThreadId] = useState(null);
  const [activeActivityPanel, setActiveActivityPanel] = useState(null); // 'activity' | 'system' | null
  const [filterTab, setFilterTab] = useState('all'); // 'all' | 'messages' | 'activity'
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [draftText, setDraftText] = useState('');
  const messagesEndRef = useRef(null);

  useEffect(() => {
    document.title = 'Inbox — Connectly';
  }, []);

  useEffect(() => {
    let active = true;
    profileApi
      .getMyProfile()
      .then((res) => {
        if (!active) return;
        setProfileBundle(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    const key = getStorageKey(user.id);
    if (key) {
      try {
        const saved = window.sessionStorage.getItem(key);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setThreads(parsed);
            return;
          }
        }
      } catch {
        // Ignore storage errors.
      }
    }
    setThreads(buildInitialThreads(user, profileBundle));
  }, [user, profileBundle]);

  useEffect(() => {
    if (!user?.id || threads.length === 0) return;
    const key = getStorageKey(user.id);
    if (!key) return;
    try {
      window.sessionStorage.setItem(key, JSON.stringify(threads));
    } catch {
      // Ignore storage quota errors.
    }
  }, [threads, user?.id]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) || null,
    [threads, activeThreadId]
  );

  useEffect(() => {
    if (activeThread) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeThread?.id, activeThread?.messages?.length]);

  const unreadCount = useMemo(
    () => threads.reduce((sum, item) => sum + (item.unread || 0), 0),
    [threads]
  );

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.handle.toLowerCase().includes(q) ||
        t.messages.some((m) => m.text.toLowerCase().includes(q))
    );
  }, [threads, searchQuery]);

  const primaryPhoto =
    profileBundle?.photos?.find((p) => p.isPrimary) ||
    profileBundle?.photos?.[0] ||
    null;

  const openThread = (threadId) => {
    setActiveActivityPanel(null);
    setActiveThreadId(threadId);
    setThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, unread: 0 } : t))
    );
  };

  const handleSendMessage = (event) => {
    event.preventDefault();
    const trimmed = draftText.trim();
    if (!trimmed || !activeThread) return;

    const newMsg = {
      id: `msg-${Date.now()}`,
      sender: 'me',
      text: trimmed,
      time: 'Just now',
    };

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? { ...t, time: 'Just now', unread: 0, messages: [...t.messages, newMsg] }
          : t
      )
    );
    setDraftText('');
  };

  const activityItems = [
    {
      id: 'act-1',
      title: 'Profile milestone',
      detail: `Your profile is ${profileBundle?.completion?.percentage ?? 100}% complete.`,
      time: 'Today',
      icon: Sparkles,
      tone: 'bg-[#8B5CF6]/15 text-[#8B5CF6]',
    },
    {
      id: 'act-2',
      title: '18+ Age Assurance Active',
      detail: 'Your account meets Connectly 18+ eligibility standards.',
      time: 'Account',
      icon: ShieldCheck,
      tone: 'bg-[#22C55E]/15 text-[#22C55E]',
    },
  ];

  const systemItems = [
    {
      id: 'sys-1',
      title: 'Privacy Defaults',
      detail: `Visibility is set to "${profileBundle?.privacy?.profileVisibility || 'members'}" and messages to "${String(profileBundle?.privacy?.messagePermission || 'connections').replace('_', ' ')}".`,
      time: 'Settings',
    },
    {
      id: 'sys-2',
      title: 'Direct Messaging Preview',
      detail: 'Your TikTok-style Inbox is ready. Live member-to-member chat syncs in Milestone 4.',
      time: 'Milestone 4',
    },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--color-bg)] text-[var(--color-text-primary)]">
      {/* Desktop Top Header */}
      <div className="hidden md:block">
        <AppHeader theme={theme} onToggleTheme={onToggleTheme} onNotify={onNotify} />
      </div>

      {/* Mobile TikTok-style Inbox Top Header */}
      {!activeThread && (
        <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--nav-bg-scrolled)] backdrop-blur-lg md:hidden">
          <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
            <Link
              to="/profile"
              aria-label="My profile"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-surface-muted)]"
            >
              {primaryPhoto ? (
                <img
                  src={primaryPhoto.imageUrl}
                  alt="You"
                  className="h-7 w-7 rounded-full object-cover"
                />
              ) : (
                <span className="text-xs font-bold text-[#8B5CF6]">
                  {(user?.fullName || 'M').charAt(0).toUpperCase()}
                </span>
              )}
            </Link>

            <div className="flex items-center gap-1.5">
              <h1 className="text-base font-extrabold tracking-tight">Inbox</h1>
              {unreadCount > 0 && (
                <span className="rounded-full bg-[#EC4899] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                  {unreadCount}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label="Search inbox"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)] cursor-pointer"
            >
              {searchOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Search className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>
      )}

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col pb-24 sm:px-4 sm:pt-6 md:pb-12">
        <div className="flex flex-1 flex-col sm:overflow-hidden sm:rounded-3xl sm:border sm:border-[var(--color-border)] sm:bg-[var(--color-surface)] sm:shadow-[var(--shadow-card)]">
          {activeThread ? (
            /* TikTok-style Mobile-Friendly Chat Thread View */
            <div className="flex flex-1 flex-col">
              <div className="sticky top-0 z-30 flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-3 sm:px-5">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveThreadId(null)}
                    aria-label="Back to Inbox"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-[var(--color-surface-muted)] cursor-pointer"
                  >
                    <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                  </button>

                  <div className="relative">
                    {activeThread.avatar ? (
                      <img
                        src={activeThread.avatar}
                        alt={activeThread.name}
                        className="h-10 w-10 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-full connectly-gradient-bg text-sm font-bold text-white">
                        {activeThread.initials}
                      </div>
                    )}
                    {activeThread.online && (
                      <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[var(--color-surface)] bg-[#22C55E]" />
                    )}
                  </div>

                  <div>
                    <p className="text-sm font-bold leading-tight">{activeThread.name}</p>
                    <p className="text-[11px] text-[var(--color-text-secondary)]">
                      {activeThread.online ? 'Active now' : activeThread.handle}
                    </p>
                  </div>
                </div>

                <Link
                  to="/settings/privacy"
                  className="rounded-full border border-[var(--color-border)] px-3 py-1 text-[11px] font-semibold text-[var(--color-text-secondary)] hover:border-[#8B5CF6]"
                >
                  Safety
                </Link>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
                {activeThread.messages.map((msg) => {
                  const isMe = msg.sender === 'me';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                          isMe
                            ? 'rounded-br-md connectly-gradient-bg text-white'
                            : 'rounded-bl-md bg-[var(--color-surface-muted)] text-[var(--color-text-primary)]'
                        }`}
                      >
                        {msg.text}
                      </div>
                      <span className="mt-1 inline-flex items-center gap-1 px-1 text-[10px] text-[var(--color-text-muted)]">
                        {msg.time}
                        {isMe && <CheckCheck className="h-3 w-3 text-[#8B5CF6]" aria-hidden="true" />}
                      </span>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              <form
                onSubmit={handleSendMessage}
                className="border-t border-[var(--color-border)] bg-[var(--color-surface)] p-3"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    placeholder={`Message ${activeThread.name}...`}
                    aria-label="Message text"
                    className="h-11 flex-1 rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] px-4 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:border-[#8B5CF6] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!draftText.trim()}
                    aria-label="Send message"
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full connectly-gradient-bg text-white shadow-sm transition-opacity disabled:opacity-45 cursor-pointer"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </form>
            </div>
          ) : (
            /* TikTok-style Inbox Overview */
            <div className="flex flex-1 flex-col">
              {/* Desktop header bar inside card */}
              <div className="hidden items-center justify-between border-b border-[var(--color-border)] px-6 py-4 md:flex">
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-extrabold tracking-tight">Inbox</h1>
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-[#EC4899] px-2 py-0.5 text-xs font-bold text-white">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                <div className="relative w-64">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search messages..."
                    className="h-9 w-full rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] pl-9 pr-3 text-xs text-[var(--color-text-primary)] focus:border-[#8B5CF6] focus:outline-none"
                  />
                </div>
              </div>

              {/* Mobile expandable search */}
              {searchOpen && (
                <div className="border-b border-[var(--color-border)] px-4 py-2.5 md:hidden">
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search conversations..."
                    autoFocus
                    className="h-10 w-full rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-4 text-sm focus:border-[#8B5CF6] focus:outline-none"
                  />
                </div>
              )}

              {/* TikTok Horizontal Active Strip */}
              <section
                aria-label="Active connections"
                className="flex gap-4 overflow-x-auto border-b border-[var(--color-border)] px-4 py-3.5"
              >
                <Link
                  to="/profile/photos"
                  className="flex shrink-0 flex-col items-center gap-1.5 text-center"
                >
                  <div className="relative flex h-14 w-14 items-center justify-center rounded-full border-2 border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface-muted)]">
                    {primaryPhoto ? (
                      <img
                        src={primaryPhoto.imageUrl}
                        alt="Your avatar"
                        className="h-full w-full rounded-full object-cover opacity-85"
                      />
                    ) : (
                      <span className="text-base font-bold text-[#8B5CF6]">
                        {(user?.fullName || 'Y').charAt(0).toUpperCase()}
                      </span>
                    )}
                    <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--color-surface)] bg-[#22D3EE] text-slate-950">
                      <Plus className="h-3 w-3" strokeWidth={2.8} aria-hidden="true" />
                    </span>
                  </div>
                  <span className="max-w-[64px] truncate text-[11px] font-medium text-[var(--color-text-secondary)]">
                    Add photo
                  </span>
                </Link>

                {threads.map((thread) => (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => openThread(thread.id)}
                    className="flex shrink-0 flex-col items-center gap-1.5 text-center cursor-pointer"
                  >
                    <div className="relative rounded-full p-[2px] connectly-gradient-bg">
                      {thread.avatar ? (
                        <img
                          src={thread.avatar}
                          alt={thread.name}
                          className="h-14 w-14 rounded-full border-2 border-[var(--color-surface)] object-cover"
                        />
                      ) : (
                        <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[var(--color-surface)] bg-[var(--color-surface-muted)] text-base font-extrabold text-[#8B5CF6]">
                          {thread.initials}
                        </div>
                      )}
                      {thread.online && (
                        <span className="absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full border-2 border-[var(--color-surface)] bg-[#22C55E]" />
                      )}
                    </div>
                    <span className="max-w-[64px] truncate text-[11px] font-medium">
                      {thread.name.split(' ')[0]}
                    </span>
                  </button>
                ))}
              </section>

              {/* Filter Pills */}
              <div className="flex items-center gap-2 px-4 pt-3 pb-1">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'messages', label: 'Messages' },
                  { id: 'activity', label: 'Activity' },
                ].map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setFilterTab(pill.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      filterTab === pill.id
                        ? 'connectly-gradient-bg text-white shadow-xs'
                        : 'bg-[var(--color-surface-muted)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              {/* TikTok Activity Rows */}
              {(filterTab === 'all' || filterTab === 'activity') && (
                <section className="divide-y divide-[var(--color-border)] px-4 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      setActiveActivityPanel((prev) =>
                        prev === 'activity' ? null : 'activity'
                      )
                    }
                    className="flex w-full items-center justify-between gap-3 py-3 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#EC4899]/15 text-[#EC4899]">
                        <Heart className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-bold">New activity</p>
                        <p className="text-xs text-[var(--color-text-secondary)]">
                          Profile completion ({profileBundle?.completion?.percentage ?? 100}%) &amp; verification
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[var(--color-text-muted)]" aria-hidden="true" />
                  </button>

                  {activeActivityPanel === 'activity' && (
                    <div className="space-y-2 pb-3 pl-2">
                      {activityItems.map((item) => {
                        const Icon = item.icon;
                        return (
                          <div
                            key={item.id}
                            className="flex items-start gap-3 rounded-2xl bg-[var(--color-bg)] p-3"
                          >
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${item.tone}`}
                            >
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold">{item.title}</p>
                              <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
                                {item.detail}
                              </p>
                            </div>
                            <span className="text-[10px] text-[var(--color-text-muted)]">
                              {item.time}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setActiveActivityPanel((prev) =>
                        prev === 'system' ? null : 'system'
                      )
                    }
                    className="flex w-full items-center justify-between gap-3 py-3 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#8B5CF6]/15 text-[#8B5CF6]">
                        <Bell className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-bold">System notifications</p>
                        <p className="text-xs text-[var(--color-text-secondary)]">
                          Privacy &amp; safety updates for your account
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[var(--color-text-muted)]" aria-hidden="true" />
                  </button>

                  {activeActivityPanel === 'system' && (
                    <div className="space-y-2 pb-3 pl-2">
                      {systemItems.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-2xl bg-[var(--color-bg)] p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold">{item.title}</p>
                            <span className="text-[10px] text-[var(--color-text-muted)]">
                              {item.time}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                            {item.detail}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* Direct Messages List */}
              {(filterTab === 'all' || filterTab === 'messages') && (
                <section aria-label="Messages" className="divide-y divide-[var(--color-border)] px-4 pb-4">
                  <div className="flex items-center justify-between pt-3 pb-1.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--color-text-secondary)]">
                      <Users className="h-3.5 w-3.5 text-[#8B5CF6]" aria-hidden="true" />
                      Messages
                    </span>
                    <span className="text-[11px] text-[var(--color-text-muted)]">
                      Tap a thread to chat
                    </span>
                  </div>

                  {filteredThreads.length > 0 ? (
                    filteredThreads.map((thread) => {
                      const latest = thread.messages[thread.messages.length - 1];
                      return (
                        <button
                          key={thread.id}
                          type="button"
                          onClick={() => openThread(thread.id)}
                          className="flex w-full items-center gap-3 py-3 text-left transition-colors hover:bg-[var(--color-surface-muted)]/50 cursor-pointer"
                        >
                          <div className="relative shrink-0">
                            {thread.avatar ? (
                              <img
                                src={thread.avatar}
                                alt={thread.name}
                                className="h-12 w-12 rounded-full object-cover"
                              />
                            ) : (
                              <div className="flex h-12 w-12 items-center justify-center rounded-full connectly-gradient-bg text-sm font-bold text-white">
                                {thread.initials}
                              </div>
                            )}
                            {thread.online && (
                              <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[var(--color-surface)] bg-[#22C55E]" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-sm font-bold">{thread.name}</span>
                              <span className="shrink-0 text-[11px] text-[var(--color-text-muted)]">
                                {thread.time}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-xs text-[var(--color-text-secondary)]">
                              {latest?.sender === 'me' ? `You: ${latest.text}` : latest?.text}
                            </p>
                          </div>

                          {thread.unread > 0 && (
                            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#EC4899] px-1.5 text-[10px] font-bold text-white">
                              {thread.unread}
                            </span>
                          )}
                        </button>
                      );
                    })
                  ) : (
                    <div className="py-10 text-center text-xs text-[var(--color-text-muted)]">
                      No conversations match &ldquo;{searchQuery}&rdquo;.
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
        </div>
      </main>

      <MobileBottomNav unreadInboxCount={unreadCount} />
    </div>
  );
}

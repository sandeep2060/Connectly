import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, m } from 'motion/react';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Compass,
  ImagePlus,
  Loader2,
  Lock,
  MessageCircle,
  Mic,
  Plus,
  Search,
  Send,
  Sparkles,
  SquarePen,
  Trash2,
  Users,
  Video,
  X,
} from 'lucide-react';
import { AppHeader } from '../components/common/AppHeader';
import { MobileBottomNav } from '../components/common/MobileBottomNav';
import { MessageBubble } from '../components/inbox/MessageBubble';
import { useAuth } from '../context/AuthContext';
import { prepareProfilePhotoForUpload } from '../utils/imageCompression';
import { messagesApi } from '../utils/messagesApi';
import { profileApi } from '../utils/profileApi';

const MAX_CHAT_MEDIA_BYTES = Math.floor(3.8 * 1024 * 1024);

function formatThreadTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatTimer(seconds) {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function describeLastMessage(msg, viewerId) {
  if (!msg) return 'Start a conversation';
  const prefix = msg.senderId === viewerId ? 'You: ' : '';
  if (msg.messageType === 'image') {
    return `${prefix}📷 ${msg.body || 'Sent a photo'}`;
  }
  if (msg.messageType === 'video') {
    return `${prefix}🎬 ${msg.body || 'Sent a video'}`;
  }
  if (msg.messageType === 'voice') {
    const dur = msg.mediaDurationSec ? ` (${formatTimer(msg.mediaDurationSec)})` : '';
    return `${prefix}🎤 Voice note${dur}`;
  }
  return `${prefix}${msg.body}`;
}

function pickAudioMimeType() {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

export default function InboxPage({ theme, onToggleTheme, onNotify }) {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [profileBundle, setProfileBundle] = useState(null);
  const [threads, setThreads] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [loadingThreads, setLoadingThreads] = useState(true);

  const [activePartnerId, setActivePartnerId] = useState(() => searchParams.get('user'));
  const [activePartner, setActivePartner] = useState(null);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [filterTab, setFilterTab] = useState('all'); // 'all' | 'unread' | 'matches'
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newChatQuery, setNewChatQuery] = useState('');

  const [draftText, setDraftText] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [pendingMedia, setPendingMedia] = useState(null); // { file, previewUrl, messageType, durationSec }
  const [preparingMedia, setPreparingMedia] = useState(false);
  const [lightboxMsg, setLightboxMsg] = useState(null);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const recordStreamRef = useRef(null);
  const recordTimerRef = useRef(null);
  const recordingSecRef = useRef(0);

  const galleryInputRef = useRef(null);
  const audioFallbackInputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const lastTypingPingRef = useRef(0);

  useEffect(() => {
    document.title = 'Inbox — Connectly';
  }, []);

  useEffect(() => {
    const paramUser = searchParams.get('user');
    if (paramUser) {
      setActivePartnerId(paramUser);
    }
  }, [searchParams]);

  useEffect(() => {
    profileApi
      .getMyProfile()
      .then((res) => setProfileBundle(res))
      .catch(() => {});
  }, []);

  const loadThreads = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoadingThreads(true);
    try {
      const res = await messagesApi.listThreads();
      setThreads(res.threads || []);
      setContacts(res.contacts || []);
    } catch (err) {
      if (!silent) {
        onNotify?.({
          tone: 'error',
          title: 'Inbox unavailable',
          description: err?.message || 'Unable to load conversations.',
        });
      }
    } finally {
      if (!silent) setLoadingThreads(false);
    }
  }, [onNotify]);

  const loadThreadMessages = useCallback(
    async (partnerId, { silent = false } = {}) => {
      if (!partnerId) return;
      if (!silent) setLoadingMessages(true);
      try {
        const markRead = document.visibilityState !== 'hidden';
        const res = await messagesApi.getThread(partnerId, { markRead });
        setActivePartner(res.partner || null);
        setPartnerTyping(Boolean(res.partnerTyping));

        setMessages((prev) => {
          const pendingOptimistic = prev.filter(
            (m) => m.status === 'sending' || m.status === 'failed'
          );
          const serverMsgs = res.messages || [];
          const serverTempIds = new Set(
            serverMsgs.map((m) => m.clientTempId).filter(Boolean)
          );
          const remainingPending = pendingOptimistic.filter(
            (m) => !serverTempIds.has(m.clientTempId)
          );
          return [...serverMsgs, ...remainingPending];
        });

        if (markRead) {
          setThreads((prev) =>
            prev.map((t) =>
              t.partnerId === partnerId ? { ...t, unreadCount: 0 } : t
            )
          );
        }
      } catch (err) {
        if (!silent) {
          onNotify?.({
            tone: 'error',
            title: 'Could not open chat',
            description: err?.message || 'Unable to load messages.',
          });
        }
      } finally {
        if (!silent) setLoadingMessages(false);
      }
    },
    [onNotify]
  );

  // Initial load + fast background sync
  useEffect(() => {
    loadThreads();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadThreads({ silent: true });
      }
    }, 5000);
    return () => window.clearInterval(interval);
  }, [loadThreads]);

  // Active thread load + fast 2.5s delivery/read receipt sync
  useEffect(() => {
    if (!activePartnerId) {
      setActivePartner(null);
      setMessages([]);
      setPartnerTyping(false);
      return undefined;
    }

    loadThreadMessages(activePartnerId);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadThreadMessages(activePartnerId, { silent: true });
      }
    }, 2500);

    return () => window.clearInterval(interval);
  }, [activePartnerId, loadThreadMessages]);

  useEffect(() => {
    if (activePartnerId && messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activePartnerId, messages.length]);

  useEffect(() => {
    return () => {
      if (pendingMedia?.previewUrl) URL.revokeObjectURL(pendingMedia.previewUrl);
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      if (recordStreamRef.current) {
        recordStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [pendingMedia?.previewUrl]);

  const primaryPhoto =
    profileBundle?.photos?.find((p) => p.isPrimary) ||
    profileBundle?.photos?.[0] ||
    null;

  const totalUnread = useMemo(
    () => threads.reduce((sum, item) => sum + (item.unreadCount || 0), 0),
    [threads]
  );

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return threads.filter((t) => {
      if (filterTab === 'unread' && t.unreadCount === 0) return false;
      if (filterTab === 'matches' && !t.isMutualMatch) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.username.toLowerCase().includes(q) ||
        (t.lastMessage?.body || '').toLowerCase().includes(q)
      );
    });
  }, [threads, filterTab, searchQuery]);

  const filteredContacts = useMemo(() => {
    const q = newChatQuery.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        c.username.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q)
    );
  }, [contacts, newChatQuery]);

  const latestReadMessageId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].senderId === user?.id && messages[i].status === 'read') {
        return messages[i].id;
      }
    }
    return null;
  }, [messages, user?.id]);

  const openPartnerThread = (partnerId) => {
    setActivePartnerId(partnerId);
    setReplyTo(null);
    setNewChatOpen(false);
    setSearchParams({ user: partnerId }, { replace: true });
  };

  const closeActiveThread = () => {
    setActivePartnerId(null);
    setReplyTo(null);
    setSearchParams({}, { replace: true });
  };

  const clearPendingMedia = () => {
    if (pendingMedia?.previewUrl) URL.revokeObjectURL(pendingMedia.previewUrl);
    setPendingMedia(null);
  };

  const handleDraftChange = (value) => {
    setDraftText(value);
    if (!activePartnerId || activePartnerId === user?.id) return;
    const now = Date.now();
    if (value.trim() && now - lastTypingPingRef.current > 2000) {
      lastTypingPingRef.current = now;
      messagesApi.setTyping(activePartnerId, true).catch(() => {});
    } else if (!value.trim()) {
      messagesApi.setTyping(activePartnerId, false).catch(() => {});
    }
  };

  const dispatchMessage = async ({
    body = '',
    messageType = 'text',
    mediaFile = null,
    localPreviewUrl = null,
    mediaDurationSec = null,
    replyTarget = replyTo,
    existingTempId = null,
  }) => {
    if (!activePartnerId || !user?.id) return;

    const clientTempId =
      existingTempId ||
      `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const optimisticMsg = {
      id: clientTempId,
      clientTempId,
      senderId: user.id,
      recipientId: activePartnerId,
      messageType,
      body,
      mediaUrl: localPreviewUrl,
      mediaMime: mediaFile?.type || null,
      mediaDurationSec,
      replyTo: replyTarget
        ? {
            id: replyTarget.id,
            senderId: replyTarget.senderId,
            senderName:
              replyTarget.senderId === user.id
                ? 'You'
                : activePartner?.rawName || activePartner?.fullName || 'Member',
            messageType: replyTarget.messageType,
            body: replyTarget.body,
          }
        : null,
      status: 'sending',
      createdAt: new Date().toISOString(),
      reactions: [],
      _retryPayload: {
        body,
        messageType,
        mediaFile,
        localPreviewUrl,
        mediaDurationSec,
        replyTarget,
      },
    };

    setMessages((prev) => {
      if (existingTempId) {
        return prev.map((m) => (m.clientTempId === existingTempId ? optimisticMsg : m));
      }
      return [...prev, optimisticMsg];
    });

    try {
      const res = await messagesApi.sendMessage(activePartnerId, {
        body,
        messageType,
        mediaFile,
        mediaDurationSec,
        clientTempId,
        replyToId: replyTarget?.id || null,
      });

      const savedMsg = res.message;
      setMessages((prev) =>
        prev.map((m) => (m.clientTempId === clientTempId ? savedMsg : m))
      );

      setThreads((prev) => {
        const idx = prev.findIndex((t) => t.partnerId === activePartnerId);
        const updatedSummary = {
          id: savedMsg.id,
          senderId: savedMsg.senderId,
          messageType: savedMsg.messageType,
          body: savedMsg.body,
          mediaDurationSec: savedMsg.mediaDurationSec,
          status: savedMsg.status,
          createdAt: savedMsg.createdAt,
        };
        if (idx === -1) return prev;
        const copy = [...prev];
        const [item] = copy.splice(idx, 1);
        return [{ ...item, lastMessage: updatedSummary }, ...copy];
      });
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) =>
          m.clientTempId === clientTempId ? { ...m, status: 'failed' } : m
        )
      );
      onNotify?.({
        tone: 'error',
        title: 'Message not sent',
        description: err?.message || 'Tap Retry on the message to try again.',
      });
    }
  };

  const handleSendSubmit = async (event) => {
    event?.preventDefault();
    if (!activePartnerId || preparingMedia) return;

    const trimmed = draftText.trim();
    const attached = pendingMedia;
    if (!trimmed && !attached) return;

    const replySnapshot = replyTo;
    setDraftText('');
    setReplyTo(null);
    setPendingMedia(null);

    await dispatchMessage({
      body: trimmed,
      messageType: attached ? attached.messageType : 'text',
      mediaFile: attached ? attached.file : null,
      localPreviewUrl: attached ? attached.previewUrl : null,
      mediaDurationSec: attached ? attached.durationSec : null,
      replyTarget: replySnapshot,
    });
  };

  const handleGalleryFileSelect = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setPreparingMedia(true);
    try {
      if (file.type.startsWith('image/')) {
        const compressed = await prepareProfilePhotoForUpload(file);
        clearPendingMedia();
        setPendingMedia({
          file: compressed,
          previewUrl: URL.createObjectURL(compressed),
          messageType: 'image',
          durationSec: null,
        });
      } else if (file.type.startsWith('video/')) {
        if (file.size > MAX_CHAT_MEDIA_BYTES) {
          throw new Error(
            'Videos must be 3.8 MB or smaller. Please trim or pick a shorter clip.'
          );
        }
        clearPendingMedia();
        const url = URL.createObjectURL(file);
        let durationSec = null;
        try {
          durationSec = await new Promise((resolve) => {
            const v = document.createElement('video');
            v.preload = 'metadata';
            v.onloadedmetadata = () =>
              resolve(Number.isFinite(v.duration) ? Math.round(v.duration) : null);
            v.onerror = () => resolve(null);
            v.src = url;
          });
        } catch {
          durationSec = null;
        }
        setPendingMedia({
          file,
          previewUrl: url,
          messageType: 'video',
          durationSec,
        });
      } else {
        throw new Error('Please choose a photo (JPEG/PNG/WebP) or video (MP4/WebM/MOV).');
      }
    } catch (err) {
      onNotify?.({
        tone: 'error',
        title: 'Media attachment failed',
        description: err?.message || 'Could not attach this file.',
      });
    } finally {
      setPreparingMedia(false);
    }
  };

  const handleAudioFileFallback = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !activePartnerId) return;

    if (file.size > MAX_CHAT_MEDIA_BYTES) {
      onNotify?.({
        tone: 'error',
        title: 'Audio too large',
        description: 'Voice notes must be 3.8 MB or smaller.',
      });
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    await dispatchMessage({
      messageType: 'voice',
      mediaFile: file,
      localPreviewUrl: previewUrl,
      mediaDurationSec: null,
    });
  };

  const stopRecordingCleanup = () => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (recordStreamRef.current) {
      recordStreamRef.current.getTracks().forEach((t) => t.stop());
      recordStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    setIsRecording(false);
  };

  const startVoiceRecording = async () => {
    if (isRecording) return;

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      audioFallbackInputRef.current?.click();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordStreamRef.current = stream;
      const mimeType = pickAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recordedChunksRef.current = [];
      recordingSecRef.current = 0;
      setRecordingSec(0);
      setIsRecording(true);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);

      recordTimerRef.current = window.setInterval(() => {
        recordingSecRef.current += 1;
        setRecordingSec(recordingSecRef.current);
      }, 1000);
    } catch {
      stopRecordingCleanup();
      onNotify?.({
        tone: 'info',
        title: 'Microphone access needed',
        description: 'Allow microphone access or pick an audio file to send a voice note.',
      });
      audioFallbackInputRef.current?.click();
    }
  };

  const cancelVoiceRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null;
      recorder.stop();
    }
    recordedChunksRef.current = [];
    stopRecordingCleanup();
  };

  const finishAndSendVoiceNote = () => {
    const recorder = mediaRecorderRef.current;
    const durationSec = Math.max(1, recordingSecRef.current);

    if (!recorder || recorder.state === 'inactive') {
      stopRecordingCleanup();
      return;
    }

    recorder.onstop = async () => {
      const mime = recorder.mimeType || 'audio/webm';
      const baseMime = mime.split(';')[0].trim() || 'audio/webm';
      const blob = new Blob(recordedChunksRef.current, { type: baseMime });
      recordedChunksRef.current = [];
      stopRecordingCleanup();

      if (blob.size === 0) return;
      if (blob.size > MAX_CHAT_MEDIA_BYTES) {
        onNotify?.({
          tone: 'error',
          title: 'Voice note too long',
          description: 'Voice notes must be 3.8 MB or smaller.',
        });
        return;
      }

      const ext = baseMime.includes('ogg') ? 'ogg' : baseMime.includes('mp4') ? 'm4a' : 'webm';
      const audioFile = new File([blob], `voice-note-${Date.now()}.${ext}`, {
        type: baseMime,
      });
      const previewUrl = URL.createObjectURL(audioFile);

      await dispatchMessage({
        messageType: 'voice',
        mediaFile: audioFile,
        localPreviewUrl: previewUrl,
        mediaDurationSec: durationSec,
      });
    };

    recorder.stop();
  };

  const handleToggleReaction = async (messageId, emoji) => {
    try {
      const res = await messagesApi.toggleReaction(messageId, emoji);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId ? { ...m, reactions: res.reactions } : m
        )
      );
    } catch {
      // Ignore transient reaction errors.
    }
  };

  const handleDeleteMessage = async (messageId) => {
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
    try {
      await messagesApi.deleteMessage(messageId);
      loadThreads({ silent: true });
    } catch (err) {
      onNotify?.({
        tone: 'error',
        title: 'Delete failed',
        description: err?.message || 'Could not remove message.',
      });
      loadThreadMessages(activePartnerId, { silent: true });
    }
  };

  const handleRetryFailed = (msg) => {
    if (!msg?._retryPayload) return;
    dispatchMessage({
      ...msg._retryPayload,
      existingTempId: msg.clientTempId,
    });
  };

  const inMobileThread = Boolean(activePartnerId);

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--color-bg)] text-[var(--color-text-primary)]">
      {/* Desktop Header */}
      <div className="hidden md:block">
        <AppHeader theme={theme} onToggleTheme={onToggleTheme} onNotify={onNotify} />
      </div>

      {/* Mobile Inbox Top Header (hidden when inside an active mobile thread) */}
      {!inMobileThread && (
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
              {totalUnread > 0 && (
                <span className="rounded-full bg-[#EC4899] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                  {totalUnread}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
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
              <button
                type="button"
                onClick={() => setNewChatOpen(true)}
                aria-label="New message"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#8B5CF6] hover:bg-[#8B5CF6]/10 cursor-pointer"
              >
                <SquarePen className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>
      )}

      <main
        className={`mx-auto flex w-full max-w-6xl flex-1 flex-col sm:px-4 sm:pt-5 ${
          inMobileThread ? 'pb-0 md:pb-6' : 'pb-20 md:pb-6'
        }`}
      >
        <div className="grid flex-1 md:grid-cols-12 md:overflow-hidden md:rounded-3xl md:border md:border-[var(--color-border)] md:bg-[var(--color-surface)] md:shadow-[var(--shadow-card)] md:h-[calc(100dvh-7.5rem)]">
          {/* LEFT PANE: Thread List */}
          <aside
            className={`flex flex-col border-[var(--color-border)] md:col-span-5 md:border-r md:overflow-hidden ${
              inMobileThread ? 'hidden md:flex' : 'flex'
            }`}
          >
            {/* Desktop Thread Header */}
            <div className="hidden items-center justify-between border-b border-[var(--color-border)] px-5 py-4 md:flex">
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight">Inbox</h1>
                {totalUnread > 0 && (
                  <span className="rounded-full bg-[#EC4899] px-2 py-0.5 text-[11px] font-bold text-white">
                    {totalUnread}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setNewChatOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full connectly-gradient-bg px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:brightness-105 cursor-pointer"
              >
                <SquarePen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>New chat</span>
              </button>
            </div>

            {/* Search Box */}
            <div
              className={`border-b border-[var(--color-border)] px-4 py-2.5 ${
                searchOpen ? 'block' : 'hidden md:block'
              }`}
            >
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search conversations or @username..."
                  className="h-9 w-full rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] pl-9 pr-3 text-xs text-[var(--color-text-primary)] focus:border-[#8B5CF6] focus:outline-none"
                />
              </div>
            </div>

            {/* Horizontal Active Strip */}
            <section
              aria-label="Quick chats"
              className="flex gap-3.5 overflow-x-auto border-b border-[var(--color-border)] px-4 py-3"
            >
              <Link
                to="/discover"
                className="flex shrink-0 flex-col items-center gap-1 text-center"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-dashed border-[#8B5CF6]/60 bg-[#8B5CF6]/10 text-[#8B5CF6]">
                  <Compass className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="max-w-[60px] truncate text-[10px] font-semibold text-[var(--color-text-secondary)]">
                  Discover
                </span>
              </Link>

              {threads.map((thread) => (
                <button
                  key={thread.partnerId}
                  type="button"
                  onClick={() => openPartnerThread(thread.partnerId)}
                  className="flex shrink-0 flex-col items-center gap-1 text-center cursor-pointer"
                >
                  <div className="relative rounded-full p-[2px] connectly-gradient-bg">
                    {thread.avatarUrl ? (
                      <img
                        src={thread.avatarUrl}
                        alt={thread.name}
                        className="h-12 w-12 rounded-full border-2 border-[var(--color-surface)] object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[var(--color-surface)] bg-[var(--color-surface-muted)] text-sm font-extrabold text-[#8B5CF6]">
                        {thread.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    {thread.online && (
                      <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[var(--color-surface)] bg-[#22C55E]" />
                    )}
                  </div>
                  <span className="max-w-[60px] truncate text-[10px] font-medium">
                    {thread.isSelf ? 'My Notes' : thread.name.split(' ')[0]}
                  </span>
                </button>
              ))}
            </section>

            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 px-4 pt-3 pb-1.5">
              {[
                { id: 'all', label: 'All' },
                { id: 'unread', label: `Unread (${totalUnread})` },
                { id: 'matches', label: 'Matches' },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setFilterTab(pill.id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    filterTab === pill.id
                      ? 'connectly-gradient-bg text-white'
                      : 'bg-[var(--color-surface-muted)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {/* Thread List */}
            <div className="flex-1 divide-y divide-[var(--color-border)] overflow-y-auto px-3 pb-4">
              {loadingThreads ? (
                <div className="flex items-center justify-center gap-2 py-12 text-xs text-[var(--color-text-secondary)]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#8B5CF6]" aria-hidden="true" />
                  <span>Loading Inbox...</span>
                </div>
              ) : filteredThreads.length > 0 ? (
                filteredThreads.map((thread) => {
                  const isActive = activePartnerId === thread.partnerId;
                  const last = thread.lastMessage;
                  const isMyLast = last && last.senderId === user?.id;

                  return (
                    <button
                      key={thread.partnerId}
                      type="button"
                      onClick={() => openPartnerThread(thread.partnerId)}
                      className={`my-0.5 flex w-full items-center gap-3 rounded-2xl px-2.5 py-3 text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#8B5CF6]/12'
                          : 'hover:bg-[var(--color-surface-muted)]/60'
                      }`}
                    >
                      <div className="relative shrink-0">
                        {thread.avatarUrl ? (
                          <img
                            src={thread.avatarUrl}
                            alt={thread.name}
                            className="h-12 w-12 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-12 w-12 items-center justify-center rounded-full connectly-gradient-bg text-sm font-bold text-white">
                            {thread.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        {thread.online && (
                          <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[var(--color-surface)] bg-[#22C55E]" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-bold">{thread.name}</span>
                          <span className="shrink-0 text-[10px] text-[var(--color-text-muted)]">
                            {formatThreadTime(last?.createdAt)}
                          </span>
                        </div>

                        <div className="mt-0.5 flex items-center gap-1.5">
                          {thread.isTyping ? (
                            <span className="text-xs font-semibold text-[#8B5CF6]">
                              typing...
                            </span>
                          ) : (
                            <>
                              {isMyLast && (
                                <span className="shrink-0">
                                  {last.status === 'read' ? (
                                    <CheckCheck className="h-3.5 w-3.5 text-[#22D3EE]" aria-hidden="true" />
                                  ) : last.status === 'delivered' ? (
                                    <CheckCheck className="h-3.5 w-3.5 text-[var(--color-text-muted)]" aria-hidden="true" />
                                  ) : (
                                    <Check className="h-3.5 w-3.5 text-[var(--color-text-muted)]" aria-hidden="true" />
                                  )}
                                </span>
                              )}
                              <span
                                className={`truncate text-xs ${
                                  thread.unreadCount > 0
                                    ? 'font-bold text-[var(--color-text-primary)]'
                                    : 'text-[var(--color-text-secondary)]'
                                }`}
                              >
                                {describeLastMessage(last, user?.id)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {thread.unreadCount > 0 && (
                        <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#EC4899] px-1.5 text-[10px] font-bold text-white">
                          {thread.unreadCount}
                        </span>
                      )}
                    </button>
                  );
                })
              ) : (
                <div className="py-12 text-center">
                  <Users className="mx-auto h-7 w-7 text-[var(--color-text-muted)]" aria-hidden="true" />
                  <p className="mt-2 text-xs font-semibold text-[var(--color-text-secondary)]">
                    No matching conversations
                  </p>
                </div>
              )}
            </div>
          </aside>

          {/* RIGHT PANE: Active Chat Room */}
          <section
            aria-label="Conversation"
            className={`flex flex-1 flex-col md:col-span-7 md:overflow-hidden ${
              inMobileThread ? 'flex min-h-dvh md:min-h-0' : 'hidden md:flex'
            }`}
          >
            {activePartnerId ? (
              <div className="flex flex-1 flex-col overflow-hidden">
                {/* Chat Header */}
                <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 sm:px-5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={closeActiveThread}
                      aria-label="Back to Inbox"
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-[var(--color-surface-muted)] md:hidden cursor-pointer"
                    >
                      <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                    </button>

                    <div className="relative shrink-0">
                      {activePartner?.avatarUrl ? (
                        <img
                          src={activePartner.avatarUrl}
                          alt={activePartner.fullName}
                          className="h-10 w-10 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-full connectly-gradient-bg text-sm font-bold text-white">
                          {(activePartner?.fullName || 'M').charAt(0).toUpperCase()}
                        </div>
                      )}
                      {activePartner?.onlineStatusVisible && (
                        <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[var(--color-surface)] bg-[#22C55E]" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold leading-tight">
                        {activePartner?.fullName || 'Loading...'}
                      </p>
                      <p className="truncate text-[11px] text-[var(--color-text-secondary)]">
                        {partnerTyping ? (
                          <span className="font-semibold text-[#8B5CF6]">typing...</span>
                        ) : activePartner?.isSelf ? (
                          'Personal notes · Always Read ✓✓'
                        ) : activePartner?.onlineStatusVisible ? (
                          `${activePartner.username} · Active now`
                        ) : (
                          activePartner?.username || ''
                        )}
                      </p>
                    </div>
                  </div>

                  <Link
                    to="/settings/privacy"
                    className="shrink-0 rounded-full border border-[var(--color-border)] px-3 py-1 text-[11px] font-semibold text-[var(--color-text-secondary)] hover:border-[#8B5CF6]"
                  >
                    Privacy
                  </Link>
                </header>

                {/* Messages Area */}
                <div className="flex-1 space-y-3 overflow-y-auto px-3 py-4 sm:px-5">
                  {loadingMessages ? (
                    <div className="flex items-center justify-center gap-2 py-12 text-xs text-[var(--color-text-secondary)]">
                      <Loader2 className="h-4 w-4 animate-spin text-[#8B5CF6]" aria-hidden="true" />
                      <span>Loading messages...</span>
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="mx-auto my-8 max-w-xs rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg)] p-6 text-center">
                      <Sparkles className="mx-auto h-7 w-7 text-[#8B5CF6]" aria-hidden="true" />
                      <p className="mt-3 text-sm font-bold">
                        {activePartner?.isSelf
                          ? 'Your Personal Notes Space'
                          : `Say hi to ${activePartner?.rawName || 'your match'}`}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                        Send fast text messages, gallery photos &amp; videos, or record a voice note below.
                      </p>
                    </div>
                  ) : (
                    messages.map((msg) => (
                      <MessageBubble
                        key={msg.id || msg.clientTempId}
                        message={msg}
                        currentUserId={user?.id}
                        isLatestRead={msg.id === latestReadMessageId}
                        onReply={setReplyTo}
                        onReact={handleToggleReaction}
                        onDelete={handleDeleteMessage}
                        onPreviewMedia={setLightboxMsg}
                        onRetry={handleRetryFailed}
                      />
                    ))
                  )}

                  {partnerTyping && (
                    <div className="flex items-center gap-1.5 px-2 text-xs text-[var(--color-text-muted)]">
                      <span className="flex gap-1 rounded-2xl bg-[var(--color-surface-muted)] px-3 py-2">
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#8B5CF6]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#8B5CF6] [animation-delay:0.15s]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#8B5CF6] [animation-delay:0.3s]" />
                      </span>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>

                {/* Privacy Lock Banner or Active Composer */}
                {activePartner && !activePartner.canMessage ? (
                  <div className="border-t border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-center">
                    <p className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[var(--color-text-secondary)]">
                      <Lock className="h-3.5 w-3.5 text-[#8B5CF6]" aria-hidden="true" />
                      <span>{activePartner.blockedReason}</span>
                    </p>
                    <Link
                      to="/discover"
                      className="mt-2.5 inline-flex h-9 items-center gap-1.5 rounded-full connectly-gradient-bg px-4 text-xs font-bold text-white"
                    >
                      <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Go to Discover</span>
                    </Link>
                  </div>
                ) : (
                  <div
                    className="border-t border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 sm:p-3"
                    style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 0.625rem)' }}
                  >
                    {/* Reply Preview */}
                    {replyTo && (
                      <div className="mb-2 flex items-center justify-between rounded-2xl border-l-4 border-[#8B5CF6] bg-[var(--color-bg)] px-3 py-2 text-xs">
                        <div className="min-w-0">
                          <p className="font-bold text-[#8B5CF6]">
                            Replying to{' '}
                            {replyTo.senderId === user?.id
                              ? 'yourself'
                              : activePartner?.rawName}
                          </p>
                          <p className="truncate text-[var(--color-text-secondary)]">
                            {replyTo.body ||
                              (replyTo.messageType === 'image'
                                ? '📷 Photo'
                                : replyTo.messageType === 'video'
                                  ? '🎬 Video'
                                  : '🎤 Voice note')}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setReplyTo(null)}
                          aria-label="Cancel reply"
                          className="ml-2 rounded-full p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}

                    {/* Gallery Media Preview */}
                    {pendingMedia && (
                      <div className="mb-2 flex items-center gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-2">
                        {pendingMedia.messageType === 'image' ? (
                          <img
                            src={pendingMedia.previewUrl}
                            alt="Attachment preview"
                            className="h-14 w-14 rounded-xl object-cover"
                          />
                        ) : (
                          <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-black text-white">
                            <Video className="h-5 w-5" aria-hidden="true" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold">
                            {pendingMedia.messageType === 'image'
                              ? 'Photo ready to send'
                              : 'Video ready to send'}
                          </p>
                          <p className="text-[11px] text-[var(--color-text-secondary)]">
                            {pendingMedia.file?.name}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={clearPendingMedia}
                          aria-label="Remove attachment"
                          className="rounded-full p-1.5 text-[var(--color-text-muted)] hover:text-[#EF4444] cursor-pointer"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    )}

                    {/* Hidden File Inputs */}
                    <input
                      ref={galleryInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
                      onChange={handleGalleryFileSelect}
                      className="sr-only"
                      id="inbox-gallery-input"
                    />
                    <input
                      ref={audioFallbackInputRef}
                      type="file"
                      accept="audio/webm,audio/ogg,audio/mp4,audio/mpeg,audio/wav"
                      onChange={handleAudioFileFallback}
                      className="sr-only"
                      id="inbox-audio-fallback-input"
                    />

                    {/* Recording UI or Normal Composer */}
                    {isRecording ? (
                      <div className="flex items-center gap-2 rounded-full border border-[#EF4444]/40 bg-[#EF4444]/8 px-3 py-1.5">
                        <button
                          type="button"
                          onClick={cancelVoiceRecording}
                          aria-label="Cancel voice recording"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#EF4444] hover:bg-[#EF4444]/15 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>

                        <div className="flex flex-1 items-center gap-2">
                          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#EF4444]" />
                          <span className="text-xs font-bold text-[#EF4444]">
                            Recording {formatTimer(recordingSec)}
                          </span>
                          <span className="text-[11px] text-[var(--color-text-secondary)]">
                            Tap send when done
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={finishAndSendVoiceNote}
                          aria-label="Send voice note"
                          className="inline-flex h-9 items-center gap-1.5 rounded-full connectly-gradient-bg px-4 text-xs font-bold text-white shadow-sm cursor-pointer"
                        >
                          <Send className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Send</span>
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleSendSubmit} className="flex items-center gap-1.5 sm:gap-2">
                        <button
                          type="button"
                          disabled={preparingMedia}
                          onClick={() => galleryInputRef.current?.click()}
                          aria-label="Send photo or video from gallery"
                          title="Send photo or video from gallery"
                          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-muted)] text-[#8B5CF6] transition-colors hover:bg-[#8B5CF6]/15 cursor-pointer"
                        >
                          {preparingMedia ? (
                            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                          ) : (
                            <ImagePlus className="h-5 w-5" aria-hidden="true" />
                          )}
                        </button>

                        <input
                          type="text"
                          value={draftText}
                          onChange={(e) => handleDraftChange(e.target.value)}
                          placeholder="Message..."
                          aria-label="Message text"
                          className="h-10 flex-1 rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] px-4 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:border-[#8B5CF6] focus:outline-none"
                        />

                        {draftText.trim() || pendingMedia ? (
                          <button
                            type="submit"
                            disabled={preparingMedia}
                            aria-label="Send message"
                            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full connectly-gradient-bg text-white shadow-sm transition-transform active:scale-95 cursor-pointer"
                          >
                            <Send className="h-4 w-4" aria-hidden="true" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={startVoiceRecording}
                            aria-label="Record voice note"
                            title="Record voice note"
                            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full connectly-gradient-bg text-white shadow-sm transition-transform active:scale-95 cursor-pointer"
                          >
                            <Mic className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </form>
                    )}
                  </div>
                )}
              </div>
            ) : (
              /* Desktop Empty State */
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#8B5CF6]/12 text-[#8B5CF6]">
                  <MessageCircle className="h-8 w-8" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-lg font-extrabold tracking-tight">
                  Your Connectly Messages
                </h2>
                <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[var(--color-text-secondary)]">
                  Select a conversation on the left or start a new chat to send fast messages, gallery photos &amp; videos, and voice notes with live read receipts.
                </p>
                <button
                  type="button"
                  onClick={() => setNewChatOpen(true)}
                  className="mt-5 inline-flex h-10 items-center gap-2 rounded-full connectly-gradient-bg px-5 text-xs font-bold text-white shadow-sm cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Start a chat</span>
                </button>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* New Chat / Start Conversation Modal */}
      <AnimatePresence>
        {newChatOpen && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-xs sm:items-center sm:p-4">
            <m.div
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.98 }}
              className="w-full max-w-md overflow-hidden rounded-t-3xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl sm:rounded-3xl"
            >
              <div className="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-3.5">
                <h2 className="text-sm font-extrabold">New Message</h2>
                <button
                  type="button"
                  onClick={() => setNewChatOpen(false)}
                  aria-label="Close new message dialog"
                  className="rounded-full p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="p-4">
                <input
                  type="search"
                  value={newChatQuery}
                  onChange={(e) => setNewChatQuery(e.target.value)}
                  placeholder="Search matches or members..."
                  className="h-10 w-full rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] px-4 text-xs focus:border-[#8B5CF6] focus:outline-none"
                />

                <div className="mt-3 max-h-72 divide-y divide-[var(--color-border)] overflow-y-auto">
                  {user?.id && (
                    <button
                      type="button"
                      onClick={() => openPartnerThread(user.id)}
                      className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-[var(--color-surface-muted)]/50 cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full connectly-gradient-bg text-xs font-bold text-white">
                          {(user.fullName || 'Y').charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-xs font-bold">My Notes (You)</p>
                          <p className="text-[11px] text-[var(--color-text-secondary)]">
                            Save photos, videos, voice notes &amp; drafts
                          </p>
                        </div>
                      </div>
                      <span className="rounded-full bg-[#8B5CF6]/12 px-2.5 py-0.5 text-[10px] font-bold text-[#8B5CF6]">
                        Open
                      </span>
                    </button>
                  )}

                  {filteredContacts.map((person) => (
                    <button
                      key={person.userId}
                      type="button"
                      onClick={() => openPartnerThread(person.userId)}
                      className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-[var(--color-surface-muted)]/50 cursor-pointer"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {person.avatarUrl ? (
                          <img
                            src={person.avatarUrl}
                            alt={person.fullName}
                            className="h-10 w-10 shrink-0 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-muted)] text-xs font-bold text-[#8B5CF6]">
                            {person.fullName.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold">{person.fullName}</p>
                          <p className="truncate text-[11px] text-[var(--color-text-secondary)]">
                            {person.username} {person.city ? `· ${person.city}` : ''}
                          </p>
                        </div>
                      </div>

                      {person.isMutualMatch ? (
                        <span className="shrink-0 rounded-full bg-[#22C55E]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#22C55E]">
                          Match
                        </span>
                      ) : person.canMessage ? (
                        <span className="shrink-0 rounded-full bg-[#8B5CF6]/12 px-2.5 py-0.5 text-[10px] font-bold text-[#8B5CF6]">
                          Message
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full bg-[var(--color-surface-muted)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--color-text-muted)]">
                          Locked
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </m.div>
          </div>
        )}
      </AnimatePresence>

      {/* Fullscreen Image Lightbox */}
      <AnimatePresence>
        {lightboxMsg && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-4">
            <button
              type="button"
              onClick={() => setLightboxMsg(null)}
              aria-label="Close image preview"
              className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <img
              src={lightboxMsg.mediaUrl}
              alt={lightboxMsg.body || 'Shared photo'}
              className="max-h-[85dvh] max-w-full rounded-2xl object-contain"
            />
          </div>
        )}
      </AnimatePresence>

      {!inMobileThread && <MobileBottomNav unreadInboxCount={totalUnread} />}
    </div>
  );
}

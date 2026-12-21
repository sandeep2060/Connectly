import { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCheck,
  Clock,
  Maximize2,
  Reply,
  SmilePlus,
  Trash2,
} from 'lucide-react';
import { VoiceNotePlayer } from './VoiceNotePlayer';

const QUICK_EMOJIS = ['❤️', '😂', '🔥', '👍', '😮'];

function formatMsgTime(iso) {
  if (!iso) return 'Now';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Now';
  return date.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function StatusTick({ status, isLatestRead }) {
  if (status === 'sending') {
    return (
      <span className="inline-flex items-center gap-0.5 text-[10px] text-[var(--color-text-muted)]">
        <Clock className="h-3 w-3 animate-pulse" aria-hidden="true" />
        <span>Sending</span>
      </span>
    );
  }
  if (status === 'failed') {
    return (
      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#EF4444]">
        <AlertCircle className="h-3 w-3" aria-hidden="true" />
        <span>Failed</span>
      </span>
    );
  }
  if (status === 'read') {
    return (
      <span
        title="Read"
        className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#22D3EE]"
      >
        <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
        {isLatestRead && <span>Seen</span>}
      </span>
    );
  }
  if (status === 'delivered') {
    return (
      <span
        title="Delivered"
        className="inline-flex items-center gap-0.5 text-[10px] text-[var(--color-text-secondary)]"
      >
        <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span
      title="Sent"
      className="inline-flex items-center gap-0.5 text-[10px] text-[var(--color-text-muted)]"
    >
      <Check className="h-3.5 w-3.5" aria-hidden="true" />
    </span>
  );
}

export function MessageBubble({
  message,
  currentUserId,
  isLatestRead,
  onReply,
  onReact,
  onDelete,
  onPreviewMedia,
  onRetry,
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const isMe = message.senderId === currentUserId;
  const reactions = message.reactions || [];

  const groupedReactions = reactions.reduce((acc, item) => {
    acc[item.emoji] = (acc[item.emoji] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className={`group flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
      <div
        className={`relative flex max-w-[85%] items-end gap-1.5 sm:max-w-[75%] ${
          isMe ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        {/* Main Bubble */}
        <div
          className={`relative overflow-hidden rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-xs ${
            isMe
              ? 'rounded-br-sm connectly-gradient-bg text-white'
              : 'rounded-bl-sm border border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[var(--color-text-primary)]'
          } ${message.status === 'sending' ? 'opacity-85' : ''}`}
        >
          {/* Quoted Reply Preview */}
          {message.replyTo && (
            <div
              className={`mb-2 rounded-xl border-l-2 px-2.5 py-1.5 text-xs ${
                isMe
                  ? 'border-white/75 bg-black/15 text-white/90'
                  : 'border-[#8B5CF6] bg-[var(--color-surface)] text-[var(--color-text-secondary)]'
              }`}
            >
              <p className="font-bold text-[11px]">{message.replyTo.senderName}</p>
              <p className="truncate text-[11px]">
                {message.replyTo.body ||
                  (message.replyTo.messageType === 'image'
                    ? '📷 Photo'
                    : message.replyTo.messageType === 'video'
                      ? '🎬 Video'
                      : '🎤 Voice note')}
              </p>
            </div>
          )}

          {/* Media Payload */}
          {message.messageType === 'image' && message.mediaUrl && (
            <button
              type="button"
              onClick={() => onPreviewMedia?.(message)}
              className="group/img relative mb-1.5 block overflow-hidden rounded-xl cursor-pointer"
            >
              <img
                src={message.mediaUrl}
                alt={message.body || 'Shared photo'}
                loading="lazy"
                className="max-h-72 w-full min-w-[160px] rounded-xl object-cover"
              />
              <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition-opacity group-hover/img:opacity-100">
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>
          )}

          {message.messageType === 'video' && message.mediaUrl && (
            <div className="mb-1.5 overflow-hidden rounded-xl bg-black">
              <video
                src={message.mediaUrl}
                controls
                playsInline
                preload="metadata"
                className="max-h-72 w-full min-w-[200px] rounded-xl"
              />
            </div>
          )}

          {message.messageType === 'voice' && message.mediaUrl && (
            <VoiceNotePlayer
              src={message.mediaUrl}
              durationHint={message.mediaDurationSec || 0}
              isMe={isMe}
            />
          )}

          {/* Text / Caption */}
          {message.body && (
            <p className="whitespace-pre-line break-words">{message.body}</p>
          )}
        </div>

        {/* Hover / Tap Quick Actions */}
        {message.status !== 'sending' && message.status !== 'failed' && (
          <div className="relative flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
            <button
              type="button"
              onClick={() => setPickerOpen((prev) => !prev)}
              aria-label="React to message"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
            >
              <SmilePlus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onReply?.(message)}
              aria-label="Reply to message"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
            >
              <Reply className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onDelete?.(message.id)}
              aria-label={isMe ? 'Unsend message' : 'Delete message'}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--color-text-muted)] hover:bg-[#EF4444]/10 hover:text-[#EF4444] cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            {pickerOpen && (
              <div
                className={`absolute bottom-8 z-30 flex items-center gap-1 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 shadow-xl ${
                  isMe ? 'right-0' : 'left-0'
                }`}
              >
                {QUICK_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      setPickerOpen(false);
                      onReact?.(message.id, emoji);
                    }}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-sm transition-transform hover:scale-125 cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Reactions Row */}
      {Object.keys(groupedReactions).length > 0 && (
        <div className="mt-1 flex flex-wrap gap-1 px-1">
          {Object.entries(groupedReactions).map(([emoji, count]) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onReact?.(message.id, emoji)}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[11px] shadow-2xs cursor-pointer"
            >
              <span>{emoji}</span>
              {count > 1 && (
                <span className="font-bold text-[var(--color-text-secondary)]">{count}</span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Timestamp + Accurate Send / Deliver / Read Status */}
      <div className="mt-1 flex items-center gap-1.5 px-1 text-[10px] text-[var(--color-text-muted)]">
        <span>{formatMsgTime(message.createdAt)}</span>
        {isMe && <StatusTick status={message.status} isLatestRead={isLatestRead} />}
        {isMe && message.status === 'failed' && onRetry && (
          <button
            type="button"
            onClick={() => onRetry(message)}
            className="font-bold text-[#8B5CF6] hover:underline cursor-pointer"
          >
            Retry
          </button>
        )}
      </div>
    </div>
  );
}

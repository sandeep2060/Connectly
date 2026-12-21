import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';

const BAR_HEIGHTS = [35, 65, 90, 50, 80, 100, 55, 75, 40, 85, 60, 95, 45, 70, 50, 80, 60, 40];

function formatDuration(seconds) {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function VoiceNotePlayer({ src, durationHint = 0, isMe = false }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(durationHint || 0);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;

    const onLoaded = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onEnded = () => {
      setPlaying(false);
      setCurrentTime(0);
    };

    audio.addEventListener('loadedmetadata', onLoaded);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.removeEventListener('loadedmetadata', onLoaded);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended', onEnded);
    };
  }, [src]);

  const togglePlayback = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    try {
      await audio.play();
      setPlaying(true);
    } catch {
      setPlaying(false);
    }
  };

  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  return (
    <div className="flex min-w-[205px] max-w-[260px] items-center gap-2.5 py-0.5">
      <audio ref={audioRef} src={src} preload="metadata" className="hidden" />

      <button
        type="button"
        onClick={togglePlayback}
        aria-label={playing ? 'Pause voice note' : 'Play voice note'}
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform active:scale-95 cursor-pointer ${
          isMe
            ? 'bg-white/22 text-white hover:bg-white/30'
            : 'connectly-gradient-bg text-white shadow-xs'
        }`}
      >
        {playing ? (
          <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
        ) : (
          <Play className="h-4 w-4 translate-x-0.5 fill-current" aria-hidden="true" />
        )}
      </button>

      <div className="flex flex-1 flex-col gap-1">
        <div className="flex h-6 items-center gap-[3px]" aria-hidden="true">
          {BAR_HEIGHTS.map((height, idx) => {
            const filled = idx / BAR_HEIGHTS.length <= progress;
            return (
              <span
                key={idx}
                style={{ height: `${height}%` }}
                className={`w-[3px] flex-1 rounded-full transition-colors ${
                  filled
                    ? isMe
                      ? 'bg-white'
                      : 'bg-[#8B5CF6]'
                    : isMe
                      ? 'bg-white/35'
                      : 'bg-[var(--color-border-strong)]'
                }`}
              />
            );
          })}
        </div>
        <div
          className={`flex items-center justify-between text-[10px] font-medium ${
            isMe ? 'text-white/80' : 'text-[var(--color-text-muted)]'
          }`}
        >
          <span>{playing ? formatDuration(currentTime) : formatDuration(duration)}</span>
          <span>Voice note</span>
        </div>
      </div>
    </div>
  );
}

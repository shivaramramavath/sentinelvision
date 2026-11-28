'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, Maximize2, Minimize2, RefreshCw, VideoOff, Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/utils/cn';
import { useWhepPlayer } from '../hooks/use-whep-player';
import type { LivePreviewProps, PlayerState } from '../types/stream.types';

const STATUS_DOT: Record<PlayerState, string> = {
  idle: 'bg-zinc-400',
  connecting: 'bg-amber-400 animate-pulse',
  live: 'bg-emerald-500',
  reconnecting: 'bg-amber-400 animate-pulse',
  offline: 'bg-zinc-500',
  error: 'bg-rose-500',
};

export function LivePreview({
  cameraId,
  cameraName,
  className,
  muted: initialMuted = true,
  onStateChange,
}: LivePreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const { state, stream, errorMessage, retry } = useWhepPlayer(cameraId);

  const [muted, setMuted] = useState(initialMuted);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(false);

  useEffect(() => {
    onStateChange?.(state);
  }, [onStateChange, state]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }
  }, [stream]);

  useEffect(() => {
    const onFsChange = (): void => {
      setIsFullscreen(document.fullscreenElement === containerRef.current);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  function handleSnapshot(): void {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `${cameraName ?? cameraId}-snapshot.png`;
    link.click();
  }

  async function handleToggleFullscreen(): Promise<void> {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement === el) {
      await document.exitFullscreen().catch(() => undefined);
    } else {
      await el.requestFullscreen?.().catch(() => undefined);
    }
  }

  return (
    <div
      ref={containerRef}
      data-testid="live-preview"
      data-player-state={state}
      onClick={() => setControlsVisible((prev) => !prev)}
      className={cn(
        'group relative aspect-video w-full overflow-hidden rounded-lg border border-border bg-black text-white',
        className,
      )}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={muted}
        className="h-full w-full object-contain"
      />

      {/* Top-left overlay chip */}
      <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-md bg-black/70 px-2.5 py-1 text-xs font-medium backdrop-blur-sm">
        <span className={cn('h-2 w-2 rounded-full', STATUS_DOT[state])} />
        <span>{cameraName ?? `Camera ${cameraId.slice(-6)}`}</span>
      </div>

      {/* Top-right LIVE badge */}
      {state === 'live' ? (
        <div
          data-testid="live-badge"
          className="pointer-events-none absolute right-3 top-3 rounded bg-rose-600 px-2 py-0.5 text-[11px] font-semibold tracking-wider text-white"
        >
          LIVE
        </div>
      ) : null}

      {/* Connecting / Reconnecting state */}
      {state === 'connecting' || state === 'reconnecting' ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/50">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-white/25 border-t-white" />
          <span className="text-xs text-zinc-200">
            {state === 'reconnecting' ? 'Reconnecting…' : 'Connecting…'}
          </span>
        </div>
      ) : null}

      {/* Offline state */}
      {state === 'offline' ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/80 text-zinc-300">
          <VideoOff className="h-7 w-7 text-zinc-400" />
          <span className="text-sm font-medium">Camera offline</span>
        </div>
      ) : null}

      {/* Error state */}
      {state === 'error' ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/80 px-4 text-center">
          <p className="text-sm text-rose-200">{errorMessage ?? 'Stream playback failed'}</p>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={(e) => {
              e.stopPropagation();
              retry();
            }}
            className="gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      ) : null}

      {/* Bottom controls on hover/focus/tap */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'absolute bottom-3 right-3 flex items-center gap-1.5 rounded-md bg-black/70 p-1 backdrop-blur-sm transition-opacity',
          controlsVisible
            ? 'opacity-100'
            : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100',
        )}
      >
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label={muted ? 'Unmute' : 'Mute'}
          onClick={() => setMuted((m) => !m)}
          className="h-7 w-7 text-white hover:bg-white/15 hover:text-white"
        >
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </Button>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label="Capture snapshot"
          disabled={state !== 'live'}
          onClick={handleSnapshot}
          className="h-7 w-7 text-white hover:bg-white/15 hover:text-white disabled:opacity-40"
        >
          <Camera className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          onClick={() => {
            void handleToggleFullscreen();
          }}
          className="h-7 w-7 text-white hover:bg-white/15 hover:text-white"
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </Button>
      </div>
    </div>
  );
}

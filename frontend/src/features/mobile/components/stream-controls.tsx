'use client';

import { useState } from 'react';
import { RefreshCw, Settings2, Square, Video } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import type { PublishState, StreamQualityPreset, StreamStats } from '../types/stream.types';

export function StreamControls({
  state,
  stats,
  facingMode,
  quality,
  dataSaver,
  onDataSaverChange,
  onQualityChange,
  onSwitchCamera,
  onStart,
  onStop,
}: {
  state: PublishState;
  stats: StreamStats;
  facingMode: 'environment' | 'user';
  quality: StreamQualityPreset;
  dataSaver?: boolean;
  onDataSaverChange?: (enabled: boolean) => void;
  onQualityChange: (q: StreamQualityPreset) => void;
  onSwitchCamera: () => void;
  onStart: () => void;
  onStop: () => void;
}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmStopOpen, setConfirmStopOpen] = useState(false);

  const isStreaming = state === 'live' || state === 'connecting' || state === 'reconnecting';

  return (
    <div className="space-y-3 bg-gradient-to-t from-black/90 via-black/65 to-transparent px-4 pb-6 pt-8 text-white">
      {settingsOpen ? (
        <div className="mx-auto max-w-sm space-y-3 rounded-xl border border-white/15 bg-zinc-900/95 p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-zinc-300">Camera</span>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={onSwitchCamera}
              className="h-7 gap-1.5 text-xs"
            >
              <RefreshCw className="h-3 w-3" />
              {facingMode === 'environment' ? 'Rear' : 'Front'}
            </Button>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-zinc-300">Quality</span>
            <div className="flex gap-1.5">
              {(['720p', '480p'] as const).map((preset) => (
                <Button
                  key={preset}
                  type="button"
                  size="sm"
                  variant={quality === preset ? 'default' : 'outline'}
                  onClick={() => onQualityChange(preset)}
                  className="h-7 px-2.5 text-xs"
                >
                  {preset}
                </Button>
              ))}
            </div>
          </div>
          {onDataSaverChange ? (
            <div className="flex items-center justify-between">
              <span className="text-zinc-300">Data saver (max 400 kbps)</span>
              <Button
                type="button"
                size="sm"
                variant={dataSaver ? 'default' : 'outline'}
                onClick={() => onDataSaverChange(!dataSaver)}
                className="h-7 px-2.5 text-xs"
              >
                {dataSaver ? 'On' : 'Off'}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="flex items-center justify-center gap-6">
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label="Stream settings"
          onClick={() => setSettingsOpen((o) => !o)}
          className="h-11 w-11 rounded-full bg-white/10 text-white hover:bg-white/20 hover:text-white"
        >
          <Settings2 className="h-5 w-5" />
        </Button>

        <button
          type="button"
          aria-label={isStreaming ? 'Stop stream' : 'Start stream'}
          onClick={() => {
            if (isStreaming) {
              setConfirmStopOpen(true);
            } else {
              onStart();
            }
          }}
          className={
            isStreaming
              ? 'flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-rose-600 text-white shadow-lg transition active:scale-95'
              : 'flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-emerald-600 text-white shadow-lg transition active:scale-95'
          }
        >
          {isStreaming ? (
            <Square className="h-6 w-6 fill-current" />
          ) : (
            <Video className="h-6 w-6" />
          )}
        </button>

        <div className="w-11" aria-hidden="true" />
      </div>

      <p className="text-center font-mono text-[11px] text-zinc-300">
        {stats.bitrateKbps} kbps • {stats.packetLossPct}% loss • {stats.resolution}
      </p>

      <Dialog open={confirmStopOpen} onOpenChange={setConfirmStopOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Stop streaming?</DialogTitle>
            <DialogDescription>
              This will end the live camera feed to SentinelVision.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmStopOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                setConfirmStopOpen(false);
                onStop();
              }}
            >
              Stop stream
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

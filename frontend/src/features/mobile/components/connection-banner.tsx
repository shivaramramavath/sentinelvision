'use client';

import { AlertTriangle, BatteryWarning, RefreshCw, WifiOff, X } from 'lucide-react';
import type { PublishState } from '../types/stream.types';

export function ConnectionBanner({
  state,
  isOffline,
  reconnectAttempt,
  weakSignal,
  backgroundWarning,
  onDismissBackgroundWarning,
  lowBattery,
  batteryPct,
}: {
  state: PublishState;
  isOffline: boolean;
  reconnectAttempt: number;
  weakSignal: boolean;
  backgroundWarning: boolean;
  onDismissBackgroundWarning: () => void;
  lowBattery: boolean;
  batteryPct: number | null;
}) {
  return (
    <div className="space-y-1.5 px-4">
      {isOffline ? (
        <div
          role="status"
          data-testid="mobile-banner-offline"
          className="flex items-center gap-2 rounded-lg bg-rose-600/90 px-3 py-2 text-xs font-medium text-white backdrop-blur-sm"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>Offline, will resume automatically</span>
        </div>
      ) : null}

      {!isOffline && state === 'reconnecting' ? (
        <div
          role="status"
          data-testid="mobile-banner-reconnecting"
          className="flex items-center gap-2 rounded-lg bg-slate-700/90 px-3 py-2 text-xs font-medium text-white backdrop-blur-sm"
        >
          <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin" />
          <span>Reconnecting…{reconnectAttempt > 0 ? ` (attempt ${reconnectAttempt})` : ''}</span>
        </div>
      ) : null}

      {!isOffline && state === 'live' && weakSignal ? (
        <div
          role="status"
          data-testid="mobile-banner-weak-signal"
          className="flex items-center gap-2 rounded-lg bg-amber-500/90 px-3 py-2 text-xs font-medium text-black backdrop-blur-sm"
        >
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>Weak signal, lowering quality</span>
        </div>
      ) : null}

      {backgroundWarning ? (
        <div
          role="alert"
          data-testid="mobile-banner-background"
          className="flex items-center justify-between gap-2 rounded-lg bg-amber-600/95 px-3 py-2 text-xs font-medium text-white backdrop-blur-sm"
        >
          <span>Keep this screen on to keep streaming</span>
          <button
            type="button"
            aria-label="Dismiss keep screen on warning"
            onClick={onDismissBackgroundWarning}
            className="rounded p-0.5 hover:bg-white/15"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {lowBattery ? (
        <div
          role="status"
          data-testid="mobile-banner-low-battery"
          className="inline-flex items-center gap-1.5 rounded-full bg-amber-950/90 px-2.5 py-1 text-[11px] font-medium text-amber-200"
        >
          <BatteryWarning className="h-3.5 w-3.5" />
          <span>Low battery ({batteryPct}%)</span>
        </div>
      ) : null}
    </div>
  );
}

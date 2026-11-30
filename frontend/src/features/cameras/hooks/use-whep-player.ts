'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  WhepClient,
  WhepOfflineError,
  type IWhepClient,
} from '@/infrastructure/webrtc/whep-client';
import { streamService } from '../services/stream.service';
import type { PlayerState } from '../types/stream.types';

const TOKEN_REFRESH_MARGIN_MS = 30_000;
const HIDDEN_DISCONNECT_MS = 60_000;
const MAX_BACKOFF_MS = 15_000;

export function useWhepPlayer(cameraId: string, injectedClient?: IWhepClient) {
  const client = useMemo(() => injectedClient ?? new WhepClient(), [injectedClient]);

  const [state, setState] = useState<PlayerState>('idle');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const attemptRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const refreshTimerRef = useRef<number | null>(null);
  const hiddenTimerRef = useRef<number | null>(null);
  const pausedForHiddenRef = useRef(false);

  const clearTimers = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (refreshTimerRef.current !== null) {
      window.clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
    if (hiddenTimerRef.current !== null) {
      window.clearTimeout(hiddenTimerRef.current);
      hiddenTimerRef.current = null;
    }
  }, []);

  const connectOnce = useCallback(
    async (isReconnect = false) => {
      if (!mountedRef.current || !cameraId) return;
      clearTimers();
      setErrorMessage(null);
      setState(isReconnect ? 'reconnecting' : 'connecting');

      try {
        const [viewToken, iceConfig] = await Promise.all([
          streamService.issueViewToken(cameraId),
          streamService.getIceServers(),
        ]);
        if (!mountedRef.current) return;

        const expiresMs = Math.max(
          15_000,
          new Date(viewToken.expiresAt).getTime() - Date.now() - TOKEN_REFRESH_MARGIN_MS,
        );

        refreshTimerRef.current = window.setTimeout(() => {
          if (mountedRef.current && !pausedForHiddenRef.current) {
            void streamService.issueViewToken(cameraId).catch(() => undefined);
          }
        }, expiresMs);

        await client.connect({
          whepUrl: viewToken.whepUrl,
          token: viewToken.token,
          iceServers: iceConfig.iceServers,
          onTrack: (remoteStream) => {
            if (!mountedRef.current) return;
            attemptRef.current = 0;
            setStream(remoteStream);
            setState('live');
          },
          onConnectionStateChange: (pcState) => {
            if (!mountedRef.current || pausedForHiddenRef.current) return;
            if (pcState === 'connected') {
              attemptRef.current = 0;
              setState('live');
            } else if (pcState === 'failed' || pcState === 'disconnected') {
              scheduleReconnect();
            }
          },
        });
      } catch (error) {
        if (!mountedRef.current) return;
        if (error instanceof WhepOfflineError) {
          setStream(null);
          setState('offline');
          scheduleReconnect();
          return;
        }
        const msg = error instanceof Error ? error.message : 'Unable to start live preview';
        setErrorMessage(msg);
        setState('error');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cameraId, clearTimers, client],
  );

  const scheduleReconnect = useCallback(() => {
    if (!mountedRef.current || pausedForHiddenRef.current) return;
    if (reconnectTimerRef.current !== null) return;

    const delay = Math.min(MAX_BACKOFF_MS, 1000 * 2 ** Math.min(attemptRef.current, 4));
    attemptRef.current += 1;
    setState((prev) => (prev === 'offline' ? 'offline' : 'reconnecting'));

    reconnectTimerRef.current = window.setTimeout(() => {
      reconnectTimerRef.current = null;
      void connectOnce(true);
    }, delay);
  }, [connectOnce]);

  const retry = useCallback(() => {
    attemptRef.current = 0;
    void connectOnce(false);
  }, [connectOnce]);

  useEffect(() => {
    mountedRef.current = true;
    void connectOnce(false);

    const handleVisibility = (): void => {
      if (document.visibilityState === 'hidden') {
        if (hiddenTimerRef.current === null) {
          hiddenTimerRef.current = window.setTimeout(() => {
            hiddenTimerRef.current = null;
            pausedForHiddenRef.current = true;
            client.disconnect();
            setStream(null);
            setState('idle');
          }, HIDDEN_DISCONNECT_MS);
        }
      } else {
        if (hiddenTimerRef.current !== null) {
          window.clearTimeout(hiddenTimerRef.current);
          hiddenTimerRef.current = null;
        }
        if (pausedForHiddenRef.current) {
          pausedForHiddenRef.current = false;
          attemptRef.current = 0;
          void connectOnce(false);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      mountedRef.current = false;
      document.removeEventListener('visibilitychange', handleVisibility);
      clearTimers();
      client.disconnect();
    };
  }, [clearTimers, client, connectOnce]);

  return {
    state,
    stream,
    errorMessage,
    retry,
  };
}

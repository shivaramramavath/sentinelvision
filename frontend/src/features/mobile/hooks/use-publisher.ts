'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { deviceService } from '@/lib/api';
import { WhipClient, type IWhipClient } from '@/infrastructure/webrtc/whip-client';
import { useSocketEvent } from '@/shared/hooks/use-socket-event';
import { useClockSync } from './use-clock-sync';
import { useNetworkQuality } from './use-network-quality';
import { mobileStreamService } from '../services/mobile-stream.service';
import type { PublishState, StreamQualityPreset, StreamStats } from '../types/stream.types';

const QUALITY_CONFIG: Record<
  StreamQualityPreset,
  { width: number; height: number; maxBitrateKbps: number }
> = {
  '720p': { width: 1280, height: 720, maxBitrateKbps: 1500 },
  '480p': { width: 854, height: 480, maxBitrateKbps: 800 },
};

const MAX_RECONNECT_BACKOFF_MS = 15_000;

export function usePublisher(injectedClient?: IWhipClient) {
  const client = useMemo(() => injectedClient ?? new WhipClient(), [injectedClient]);

  const [state, setState] = useState<PublishState>('idle');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [quality, setQuality] = useState<StreamQualityPreset>('720p');
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const [lastHeartbeatAt, setLastHeartbeatAt] = useState<string | null>(null);
  const [isRelayed, setIsRelayed] = useState(false);
  const [stats, setStats] = useState<StreamStats>({
    state: 'idle',
    bitrateKbps: 0,
    rttMs: 0,
    packetLossPct: 0,
    resolution: '1280x720',
  });

  const { dataSaver, setDataSaver, weakSignal } = useNetworkQuality({
    client,
    state,
    stream: localStream,
  });

  const streamRef = useRef<MediaStream | null>(null);
  const deviceIdRef = useRef<string | null>(null);
  const cameraIdRef = useRef<string | null>(null);
  const renewTimerRef = useRef<number | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const attemptRef = useRef(0);
  const shouldStreamRef = useRef(false);

  useClockSync(cameraIdRef.current, state === 'live');

  const stopMediaTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setLocalStream(null);
  }, []);

  const clearRenewTimer = useCallback(() => {
    if (renewTimerRef.current !== null) {
      window.clearTimeout(renewTimerRef.current);
      renewTimerRef.current = null;
    }
  }, []);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const scheduleTokenRenewal = useCallback(
    (deviceId: string, expiresAtIso: string) => {
      clearRenewTimer();
      const lifetimeMs = Math.max(10_000, new Date(expiresAtIso).getTime() - Date.now());
      const renewDelayMs = Math.round(lifetimeMs * 0.6);

      renewTimerRef.current = window.setTimeout(async () => {
        try {
          const next = await mobileStreamService.issuePublishToken(deviceId);
          client.updateToken(next.token);
          scheduleTokenRenewal(deviceId, next.expiresAt);
        } catch {
          // Device may have been revoked; handled by device.updated or next reconnect.
        }
      }, renewDelayMs);
    },
    [clearRenewTimer, client],
  );

  const stop = useCallback(() => {
    shouldStreamRef.current = false;
    attemptRef.current = 0;
    setReconnectAttempt(0);
    clearRenewTimer();
    clearReconnectTimer();
    client.disconnect();
    stopMediaTracks();
    setIsRelayed(false);
    setState('stopped');
  }, [clearReconnectTimer, clearRenewTimer, client, stopMediaTracks]);

  // Listen for live device revocation over Socket.IO
  useSocketEvent('device.updated', (payload) => {
    if (payload.status === 'revoked' || payload.status === 'rejected') {
      shouldStreamRef.current = false;
      clearRenewTimer();
      clearReconnectTimer();
      client.disconnect();
      stopMediaTracks();
      setState('revoked');
    }
  });

  const syncGeolocation = useCallback((cameraId: string) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void mobileStreamService
          .updateCameraLocation(cameraId, pos.coords.latitude, pos.coords.longitude)
          .catch(() => undefined);
      },
      () => undefined,
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }, []);

  const connectWithMedia = useCallback(
    async (deviceId: string, media: MediaStream, maxBitrateKbps: number) => {
      const [tokenRes, iceConfig] = await Promise.all([
        mobileStreamService.issuePublishToken(deviceId),
        mobileStreamService.getIceServers(),
      ]);
      scheduleTokenRenewal(deviceId, tokenRes.expiresAt);

      await client.connect({
        whipUrl: tokenRes.whipUrl,
        token: tokenRes.token,
        stream: media,
        iceServers: iceConfig.iceServers,
        maxBitrateKbps,
        onConnectionStateChange: (pcState) => {
          if (!shouldStreamRef.current) return;
          if (pcState === 'connected') {
            attemptRef.current = 0;
            setReconnectAttempt(0);
            setState('live');
          } else if (pcState === 'disconnected' || pcState === 'failed') {
            void attemptIceRestartOrReconnect();
          }
        },
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [client, scheduleTokenRenewal],
  );

  const scheduleFullReconnect = useCallback(() => {
    if (!shouldStreamRef.current || reconnectTimerRef.current !== null) return;

    const delay = Math.min(MAX_RECONNECT_BACKOFF_MS, 1000 * 2 ** Math.min(attemptRef.current, 4));
    attemptRef.current += 1;
    setReconnectAttempt(attemptRef.current);
    setState('reconnecting');

    reconnectTimerRef.current = window.setTimeout(async () => {
      reconnectTimerRef.current = null;
      if (!shouldStreamRef.current) return;
      const deviceId = deviceIdRef.current;
      const media = streamRef.current;
      if (!deviceId || !media) return;

      try {
        await connectWithMedia(deviceId, media, QUALITY_CONFIG[quality].maxBitrateKbps);
        attemptRef.current = 0;
        setReconnectAttempt(0);
        setState('live');
      } catch {
        scheduleFullReconnect();
      }
    }, delay);
  }, [connectWithMedia, quality]);

  const attemptIceRestartOrReconnect = useCallback(async () => {
    if (!shouldStreamRef.current) return;
    setState('reconnecting');
    const restarted = await client.restartIce();
    if (restarted) {
      attemptRef.current = 0;
      setReconnectAttempt(0);
      setState('live');
      return;
    }
    scheduleFullReconnect();
  }, [client, scheduleFullReconnect]);

  const start = useCallback(async () => {
    setErrorMessage(null);
    setPermissionDenied(false);
    setState('requesting-permission');

    try {
      const device = await deviceService.getMyDevice();
      if (!device || device.approvalStatus === 'revoked' || device.approvalStatus === 'rejected') {
        setState('revoked');
        return;
      }
      if (device.approvalStatus !== 'approved' || !device.cameraId) {
        setErrorMessage('Device must be approved before streaming.');
        setState('idle');
        return;
      }

      deviceIdRef.current = device.id;
      cameraIdRef.current = device.cameraId;

      const q = QUALITY_CONFIG[quality];
      let media: MediaStream;
      try {
        media = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode,
            width: { ideal: q.width },
            height: { ideal: q.height },
          },
          audio: false,
        });
      } catch (err) {
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setPermissionDenied(true);
        } else {
          setErrorMessage(err instanceof Error ? err.message : 'Unable to access camera.');
        }
        setState('idle');
        return;
      }

      streamRef.current = media;
      setLocalStream(media);
      shouldStreamRef.current = true;
      setState('connecting');

      const trackSettings = media.getVideoTracks()[0]?.getSettings();
      const resLabel =
        trackSettings?.width && trackSettings?.height
          ? `${trackSettings.width}x${trackSettings.height}`
          : `${q.width}x${q.height}`;

      syncGeolocation(device.cameraId);
      await connectWithMedia(device.id, media, q.maxBitrateKbps);

      setElapsedSec(0);
      setStats((prev) => ({ ...prev, state: 'live', resolution: resLabel }));
      setState('live');
    } catch (err) {
      shouldStreamRef.current = false;
      clearRenewTimer();
      clearReconnectTimer();
      client.disconnect();
      stopMediaTracks();
      setErrorMessage(err instanceof Error ? err.message : 'Failed to start stream.');
      setState('idle');
    }
  }, [
    clearReconnectTimer,
    clearRenewTimer,
    client,
    connectWithMedia,
    facingMode,
    quality,
    stopMediaTracks,
    syncGeolocation,
  ]);

  const switchCamera = useCallback(async () => {
    const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextFacing);
    if (state === 'live' || state === 'connecting') {
      stop();
    }
  }, [facingMode, state, stop]);

  useEffect(() => {
    const onOffline = (): void => {
      setIsOffline(true);
      if (shouldStreamRef.current) {
        setState('reconnecting');
      }
    };
    const onOnline = (): void => {
      setIsOffline(false);
      if (shouldStreamRef.current) {
        void attemptIceRestartOrReconnect();
      }
    };

    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [attemptIceRestartOrReconnect]);

  useEffect(() => {
    if (state !== 'live') return;
    const timer = window.setInterval(async () => {
      setElapsedSec((s) => s + 1);
      const snapshot = await client.getStats();
      setIsRelayed(Boolean(snapshot.isRelayed));
      setStats((prev) => ({
        ...prev,
        state: 'live',
        ...snapshot,
      }));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [client, state]);

  useEffect(() => {
    if (state !== 'live') return;
    const cameraId = cameraIdRef.current;
    if (!cameraId) return;

    const sendBeat = async (): Promise<void> => {
      try {
        const res = await mobileStreamService.sendHeartbeat(cameraId);
        setLastHeartbeatAt(res.at);
      } catch {
        // Ignore transient network errors; sweeper handles prolonged expiry.
      }
    };

    void sendBeat();
    const timer = window.setInterval(() => {
      void sendBeat();
    }, 10_000);

    return () => window.clearInterval(timer);
  }, [state]);

  useEffect(() => {
    return () => {
      shouldStreamRef.current = false;
      clearRenewTimer();
      clearReconnectTimer();
      client.disconnect();
      stopMediaTracks();
    };
  }, [clearReconnectTimer, clearRenewTimer, client, stopMediaTracks]);

  return {
    state,
    localStream,
    facingMode,
    quality,
    setQuality,
    permissionDenied,
    errorMessage,
    elapsedSec,
    isOffline,
    reconnectAttempt,
    lastHeartbeatAt,
    isRelayed,
    dataSaver,
    setDataSaver,
    weakSignal,
    stats,
    start,
    stop,
    switchCamera,
  };
}

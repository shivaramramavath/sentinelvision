'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { deviceService } from '@/lib/api';
import { WhipClient, type IWhipClient } from '@/infrastructure/webrtc/whip-client';
import { useSocketEvent } from '@/shared/hooks/use-socket-event';
import { mobileStreamService } from '../services/mobile-stream.service';
import type { PublishState, StreamQualityPreset, StreamStats } from '../types/stream.types';

const QUALITY_CONFIG: Record<
  StreamQualityPreset,
  { width: number; height: number; maxBitrateKbps: number }
> = {
  '720p': { width: 1280, height: 720, maxBitrateKbps: 1500 },
  '480p': { width: 854, height: 480, maxBitrateKbps: 800 },
};

export function usePublisher(injectedClient?: IWhipClient) {
  const client = useMemo(() => injectedClient ?? new WhipClient(), [injectedClient]);

  const [state, setState] = useState<PublishState>('idle');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [quality, setQuality] = useState<StreamQualityPreset>('720p');
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [stats, setStats] = useState<StreamStats>({
    state: 'idle',
    bitrateKbps: 0,
    rttMs: 0,
    packetLossPct: 0,
    resolution: '1280x720',
  });

  const streamRef = useRef<MediaStream | null>(null);
  const deviceIdRef = useRef<string | null>(null);
  const cameraIdRef = useRef<string | null>(null);
  const renewTimerRef = useRef<number | null>(null);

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
          // If renewal fails because device was revoked, stop gracefully.
        }
      }, renewDelayMs);
    },
    [clearRenewTimer, client],
  );

  const stop = useCallback(() => {
    clearRenewTimer();
    client.disconnect();
    stopMediaTracks();
    setState('stopped');
  }, [clearRenewTimer, client, stopMediaTracks]);

  // Listen for live device revocation over Socket.IO
  useSocketEvent('device.updated', (payload) => {
    if (payload.status === 'revoked' || payload.status === 'rejected') {
      clearRenewTimer();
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
      setState('connecting');

      const trackSettings = media.getVideoTracks()[0]?.getSettings();
      const resLabel =
        trackSettings?.width && trackSettings?.height
          ? `${trackSettings.width}x${trackSettings.height}`
          : `${q.width}x${q.height}`;

      const tokenRes = await mobileStreamService.issuePublishToken(device.id);
      scheduleTokenRenewal(device.id, tokenRes.expiresAt);
      syncGeolocation(device.cameraId);

      await client.connect({
        whipUrl: tokenRes.whipUrl,
        token: tokenRes.token,
        stream: media,
        maxBitrateKbps: q.maxBitrateKbps,
        onConnectionStateChange: (pcState) => {
          if (pcState === 'connected') {
            setState('live');
          } else if (pcState === 'disconnected' || pcState === 'failed') {
            setState('reconnecting');
          }
        },
      });

      setElapsedSec(0);
      setStats((prev) => ({ ...prev, state: 'live', resolution: resLabel }));
      setState('live');
    } catch (err) {
      clearRenewTimer();
      client.disconnect();
      stopMediaTracks();
      setErrorMessage(err instanceof Error ? err.message : 'Failed to start stream.');
      setState('idle');
    }
  }, [
    clearRenewTimer,
    client,
    facingMode,
    quality,
    scheduleTokenRenewal,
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
    if (state !== 'live') return;
    const timer = window.setInterval(async () => {
      setElapsedSec((s) => s + 1);
      const snapshot = await client.getStats();
      setStats((prev) => ({
        ...prev,
        state: 'live',
        ...snapshot,
      }));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [client, state]);

  useEffect(() => {
    return () => {
      clearRenewTimer();
      client.disconnect();
      stopMediaTracks();
    };
  }, [clearRenewTimer, client, stopMediaTracks]);

  return {
    state,
    localStream,
    facingMode,
    quality,
    setQuality,
    permissionDenied,
    errorMessage,
    elapsedSec,
    stats,
    start,
    stop,
    switchCamera,
  };
}

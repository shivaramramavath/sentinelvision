'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_QUALITY_LADDER,
  LadderQualityPolicy,
  type IQualityPolicy,
} from '@/infrastructure/webrtc/quality-policy';
import type { IWhipClient } from '@/infrastructure/webrtc/whip-client';
import type { PublishState } from '../types/stream.types';

const DATA_SAVER_KEY = 'sv_mobile_data_saver';
const DATA_SAVER_MIN_INDEX = 2; // 400 kbps / 480p max when Data Saver is on

export function useNetworkQuality(params: {
  client: IWhipClient;
  state: PublishState;
  stream: MediaStream | null;
  policy?: IQualityPolicy;
}) {
  const { client, state, stream, policy: injectedPolicy } = params;
  const policy = useMemo(() => injectedPolicy ?? new LadderQualityPolicy(), [injectedPolicy]);

  const [dataSaver, setDataSaverState] = useState(false);
  const [ladderIndex, setLadderIndex] = useState(0);
  const [weakSignal, setWeakSignal] = useState(false);

  const indexRef = useRef(0);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(DATA_SAVER_KEY) === '1';
      setDataSaverState(saved);
      if (saved) {
        indexRef.current = DATA_SAVER_MIN_INDEX;
        setLadderIndex(DATA_SAVER_MIN_INDEX);
      }
    } catch {
      // Ignore storage errors.
    }
  }, []);

  const setDataSaver = useCallback((enabled: boolean) => {
    setDataSaverState(enabled);
    try {
      window.localStorage.setItem(DATA_SAVER_KEY, enabled ? '1' : '0');
    } catch {
      // Ignore storage errors.
    }
    const nextIdx = enabled ? Math.max(indexRef.current, DATA_SAVER_MIN_INDEX) : 0;
    indexRef.current = nextIdx;
    setLadderIndex(nextIdx);
  }, []);

  useEffect(() => {
    if (state !== 'live') {
      setWeakSignal(false);
      return;
    }

    const timer = window.setInterval(async () => {
      const snapshot = await client.getStats();
      const rawNext = policy.next(indexRef.current, {
        rttMs: snapshot.rttMs,
        lossPct: snapshot.packetLossPct,
        availableKbps: snapshot.bitrateKbps,
        at: Date.now(),
      });

      const nextIndex = dataSaver ? Math.max(rawNext, DATA_SAVER_MIN_INDEX) : rawNext;

      if (nextIndex !== indexRef.current) {
        setWeakSignal(nextIndex > indexRef.current);
        indexRef.current = nextIndex;
        setLadderIndex(nextIndex);

        const step = DEFAULT_QUALITY_LADDER[nextIndex];
        const videoTrack = stream?.getVideoTracks()[0];
        await client.applyQuality({
          ...step,
          videoTrack,
        });
      }
    }, 2000);

    return () => window.clearInterval(timer);
  }, [client, dataSaver, policy, state, stream]);

  return {
    dataSaver,
    setDataSaver,
    ladderIndex,
    currentStep: DEFAULT_QUALITY_LADDER[ladderIndex],
    weakSignal,
  };
}

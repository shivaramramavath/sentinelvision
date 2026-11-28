'use client';

import { useEffect, useState } from 'react';

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
}

export function useBattery() {
  const [levelPct, setLevelPct] = useState<number | null>(null);
  const [charging, setCharging] = useState(false);

  useEffect(() => {
    if (typeof navigator === 'undefined') return;
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<BatteryManagerLike>;
    };
    if (typeof nav.getBattery !== 'function') return;

    let battery: BatteryManagerLike | null = null;
    let active = true;

    const sync = (): void => {
      if (!battery || !active) return;
      setLevelPct(Math.round(battery.level * 100));
      setCharging(battery.charging);
    };

    void nav
      .getBattery()
      .then((b) => {
        if (!active) return;
        battery = b;
        sync();
        b.addEventListener('levelchange', sync);
        b.addEventListener('chargingchange', sync);
      })
      .catch(() => undefined);

    return () => {
      active = false;
      if (battery) {
        battery.removeEventListener('levelchange', sync);
        battery.removeEventListener('chargingchange', sync);
      }
    };
  }, []);

  const lowBattery = levelPct !== null && levelPct < 15 && !charging;

  return {
    levelPct,
    charging,
    lowBattery,
  };
}

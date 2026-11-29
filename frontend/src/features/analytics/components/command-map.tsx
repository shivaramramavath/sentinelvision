'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useSocketEvent } from '@/shared/hooks/use-socket-event';
import { LayerToggles, type MapLayersState } from './layer-toggles';
import { MapFilters, type MapFilterState } from './map-filters';

interface LiveMarker {
  id: string;
  cameraName: string;
  band: string;
  lat: number;
  lng: number;
  caseId: string;
  ts: number;
}

export function CommandMap() {
  const [collapsed, setCollapsed] = useState(false);
  const [filters, setFilters] = useState<MapFilterState>({
    caseId: '',
    band: '',
    status: '',
    range: '24h',
  });
  const [layers, setLayers] = useState<MapLayersState>({
    cameras: true,
    fov: false,
    sightings: true,
    route: true,
    topology: false,
  });
  const [markers, setMarkers] = useState<LiveMarker[]>([]);
  const [pulseMarker, setPulseMarker] = useState<LiveMarker | null>(null);
  const [toast, setToast] = useState<LiveMarker | null>(null);
  const [center, setCenter] = useState<{ lat: number; lng: number }>({
    lat: 12.9716,
    lng: 77.5946,
  });

  const pendingBatchRef = useRef<LiveMarker[]>([]);
  const lastInteractionRef = useRef<number>(0);

  // Batch realtime updates in a 250 ms window to avoid layout thrash
  useEffect(() => {
    const timer = setInterval(() => {
      if (pendingBatchRef.current.length === 0) return;
      const batch = pendingBatchRef.current.splice(0);
      setMarkers((prev) => [...batch, ...prev].slice(0, 500));
      const newest = batch[0];
      setPulseMarker(newest);
      setToast(newest);

      // Fly to newest only if user has not interacted for 10 seconds
      if (Date.now() - lastInteractionRef.current >= 10_000) {
        setCenter({ lat: newest.lat, lng: newest.lng });
      }
      setTimeout(() => setPulseMarker(null), 5000);
    }, 250);
    return () => clearInterval(timer);
  }, []);

  useSocketEvent('candidate.created', (payload) => {
    const data = payload as Partial<LiveMarker> & { candidateId?: string };
    pendingBatchRef.current.push({
      id: data.candidateId ?? String(Date.now()),
      cameraName: data.cameraName ?? 'Camera',
      band: data.band ?? 'medium',
      lat: typeof data.lat === 'number' ? data.lat : 12.9716,
      lng: typeof data.lng === 'number' ? data.lng : 77.5946,
      caseId: data.caseId ?? '',
      ts: Date.now(),
    });
  });

  const markInteracted = () => {
    lastInteractionRef.current = Date.now();
  };

  const visibleMarkers = markers.filter((m) => {
    if (filters.caseId && m.caseId !== filters.caseId) return false;
    if (filters.band && m.band !== filters.band) return false;
    return true;
  });

  return (
    <section
      onPointerDown={markInteracted}
      className="rounded-lg border border-border bg-card p-3 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <MapFilters value={filters} onChange={setFilters} />
        <div className="flex items-center gap-2">
          <LayerToggles value={layers} onChange={setLayers} />
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="rounded border border-border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground"
          >
            {collapsed ? 'Expand map' : 'Collapse'}
          </button>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="flex items-center justify-between rounded-md border border-border bg-muted/50 px-3 py-1.5 text-xs"
        >
          <span>New possible match at {toast.cameraName}</span>
          <Link
            href={toast.caseId ? `/cases/${toast.caseId}/sightings` : '/review'}
            className="font-medium text-foreground underline"
          >
            View
          </Link>
        </div>
      )}

      {!collapsed && (
        <div className="relative h-[45vh] min-h-[320px] overflow-hidden rounded-md border border-border bg-muted/20">
          <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-muted-foreground">
            <span>
              Command Map ({center.lat.toFixed(4)}, {center.lng.toFixed(4)}) —{' '}
              {visibleMarkers.length} active markers
            </span>
            {pulseMarker && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-emerald-700 dark:text-emerald-300">
                <span className="h-2 w-2 animate-ping rounded-full bg-emerald-500" />
                Pulse: {pulseMarker.cameraName}
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

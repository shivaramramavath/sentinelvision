'use client';

import { useEffect, useState } from 'react';
import { useJourney } from '../hooks/use-journey';
import { LazyJourneyMap as JourneyMap } from '@/shared/components/map/lazy-map';
import { JourneyTimeline } from './journey-timeline';
import { PlaybackControls } from './playback-controls';
import { RouteSwitcher } from './route-switcher';

export function TrackingWorkspace({ caseId }: { caseId: string }) {
  const { data, isLoading, error } = useJourney(caseId);
  const [routeIdx, setRouteIdx] = useState(0);
  const [selectedDay, setSelectedDay] = useState<string>('all');
  const [showUnverified, setShowUnverified] = useState(true);
  const [activeStep, setActiveStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 2 | 4>(1);

  const routes = data ? [data.best, ...data.alternatives] : [];
  const activeRoute = routes[routeIdx] ?? data?.best;

  const filteredSteps =
    activeRoute && selectedDay !== 'all'
      ? (() => {
          const seg = activeRoute.segments.find((s) => s.dayLabel === selectedDay);
          if (!seg) return activeRoute.steps;
          const ids = new Set(seg.sightingIds);
          return activeRoute.steps.filter((st) => ids.has(st.sightingId));
        })()
      : (activeRoute?.steps ?? []);

  useEffect(() => {
    if (!playing || filteredSteps.length === 0) return;
    const timer = setInterval(
      () => {
        setActiveStep((prev) => (prev + 1 >= filteredSteps.length ? 0 : prev + 1));
      },
      Math.round(1200 / speed),
    );
    return () => clearInterval(timer);
  }, [playing, speed, filteredSteps.length]);

  if (isLoading) {
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-72 animate-pulse rounded-lg bg-muted/40" />
        <div className="h-72 animate-pulse rounded-lg bg-muted/40" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
        Failed to load journey reconstruction.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <RouteSwitcher
          best={data.best}
          alternatives={data.alternatives}
          selectedIndex={routeIdx}
          onSelect={(idx) => {
            setRouteIdx(idx);
            setActiveStep(0);
          }}
        />

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedDay}
            onChange={(e) => {
              setSelectedDay(e.target.value);
              setActiveStep(0);
            }}
            aria-label="Filter by day segment"
            className="rounded-md border border-border bg-card px-2.5 py-1 text-xs text-foreground"
          >
            <option value="all">All days</option>
            {(activeRoute?.segments ?? []).map((seg) => (
              <option key={seg.dayLabel} value={seg.dayLabel}>
                {seg.dayLabel}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={showUnverified}
              onChange={(e) => setShowUnverified(e.target.checked)}
            />
            Show unverified
          </label>
        </div>
      </div>

      <PlaybackControls
        totalSteps={filteredSteps.length}
        currentStep={activeStep}
        playing={playing}
        speed={speed}
        onTogglePlay={() => setPlaying((p) => !p)}
        onSpeedChange={setSpeed}
        onScrub={(idx) => {
          setPlaying(false);
          setActiveStep(idx);
        }}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <JourneyMap
          steps={filteredSteps}
          tentative={data.tentative}
          showUnverified={showUnverified}
          isAlternative={routeIdx > 0}
          activeStepIndex={activeStep}
        />
        <JourneyTimeline
          steps={filteredSteps}
          tentative={data.tentative}
          showUnverified={showUnverified}
          activeStepIndex={activeStep}
          onSelectStep={(idx) => {
            setPlaying(false);
            setActiveStep(idx);
          }}
        />
      </div>
    </div>
  );
}

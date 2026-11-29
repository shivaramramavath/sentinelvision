'use client';

import type { JourneyStepDto } from '../types/journey.types';

export function JourneyTimeline({
  steps,
  tentative,
  showUnverified,
  activeStepIndex,
  onSelectStep,
}: {
  steps: JourneyStepDto[];
  tentative: JourneyStepDto[];
  showUnverified: boolean;
  activeStepIndex: number;
  onSelectStep: (idx: number) => void;
}) {
  if (steps.length === 0 && (!showUnverified || tentative.length === 0)) {
    return (
      <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
        No verified sightings in this day segment yet.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {steps.map((step, idx) => {
        const isLast = idx === steps.length - 1;
        const minsAgo = Math.max(
          0,
          Math.floor((Date.now() - new Date(step.ts).getTime()) / 60_000),
        );
        return (
          <button
            key={step.sightingId}
            type="button"
            onClick={() => onSelectStep(idx)}
            className={`w-full rounded-lg border p-3 text-left transition-colors ${
              idx === activeStepIndex
                ? 'border-foreground bg-muted/60'
                : 'border-border bg-card hover:bg-muted/30'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-foreground text-[11px] font-semibold text-background">
                  {idx + 1}
                </span>
                <span className="text-xs font-semibold text-foreground">{step.cameraName}</span>
                {step.status === 'ml_verified' && (
                  <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                    ML
                  </span>
                )}
                {isLast && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                    seen {minsAgo} min ago
                  </span>
                )}
              </div>
              <span className="text-[11px] text-muted-foreground">
                {new Date(step.ts).toLocaleTimeString()}
              </span>
            </div>
            {step.legNote && (
              <p className="mt-1 pl-7 text-[11px] text-muted-foreground">{step.legNote}</p>
            )}
          </button>
        );
      })}

      {showUnverified &&
        tentative.map((step) => (
          <div
            key={`tent-${step.sightingId}`}
            className="rounded-lg border border-dashed border-border bg-muted/20 p-3 opacity-80"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                {step.cameraName} (unverified)
              </span>
              <span className="text-[11px] text-muted-foreground">
                {new Date(step.ts).toLocaleTimeString()}
              </span>
            </div>
          </div>
        ))}
    </div>
  );
}

'use client';

import type { JourneyStepDto } from '../types/journey.types';

export function JourneyMap({
  steps,
  tentative,
  showUnverified,
  isAlternative,
  activeStepIndex,
}: {
  steps: JourneyStepDto[];
  tentative: JourneyStepDto[];
  showUnverified: boolean;
  isAlternative: boolean;
  activeStepIndex: number;
}) {
  const allPoints = [...steps, ...(showUnverified ? tentative : [])];
  const lats = allPoints.map((p) => p.lat);
  const lngs = allPoints.map((p) => p.lng);
  const minLat = lats.length ? Math.min(...lats) : 0;
  const maxLat = lats.length ? Math.max(...lats) : 1;
  const minLng = lngs.length ? Math.min(...lngs) : 0;
  const maxLng = lngs.length ? Math.max(...lngs) : 1;

  const project = (lat: number, lng: number) => {
    const x = maxLng === minLng ? 200 : 40 + ((lng - minLng) / (maxLng - minLng)) * 320;
    const y = maxLat === minLat ? 140 : 240 - ((lat - minLat) / (maxLat - minLat)) * 200;
    return { x, y };
  };

  return (
    <div className="space-y-2">
      <div className="overflow-hidden rounded-lg border border-border bg-muted/20">
        <svg viewBox="0 0 400 280" className="h-72 w-full">
          {steps.map((step, idx) => {
            if (idx === 0) return null;
            const p1 = project(steps[idx - 1].lat, steps[idx - 1].lng);
            const p2 = project(step.lat, step.lng);
            const dashed = isAlternative || Boolean(step.gapHours);
            return (
              <line
                key={`leg-${step.sightingId}`}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={isAlternative ? '#94a3b8' : '#0f172a'}
                strokeWidth={step.status === 'confirmed' ? 3 : 2}
                strokeDasharray={dashed ? '6 4' : undefined}
              />
            );
          })}

          {steps.map((step, idx) => {
            const { x, y } = project(step.lat, step.lng);
            const active = idx === activeStepIndex;
            return (
              <g key={step.sightingId}>
                <circle
                  cx={x}
                  cy={y}
                  r={active ? 10 : 7}
                  fill={active ? '#0f172a' : '#ffffff'}
                  stroke="#0f172a"
                  strokeWidth={2}
                />
                <text
                  x={x}
                  y={y + 3}
                  textAnchor="middle"
                  fontSize="9"
                  fill={active ? '#ffffff' : '#0f172a'}
                >
                  {idx + 1}
                </text>
              </g>
            );
          })}

          {showUnverified &&
            tentative.map((step) => {
              const { x, y } = project(step.lat, step.lng);
              return (
                <circle
                  key={`tent-m-${step.sightingId}`}
                  cx={x}
                  cy={y}
                  r={6}
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth={1.5}
                  strokeDasharray="3 2"
                />
              );
            })}
        </svg>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Approximate route, straight lines between cameras
      </p>
    </div>
  );
}

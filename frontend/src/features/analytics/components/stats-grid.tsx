'use client';

import { useOverview } from '../hooks/use-analytics';
import { StatTile } from './stat-tile';

export function StatsGrid() {
  const { data, isLoading, error } = useOverview();

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
        Failed to load overview stats.
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <StatTile
        label="Open cases"
        value={data?.openCases ?? 0}
        trend={`${data?.criticalCases ?? 0} critical`}
        isLoading={isLoading}
      />
      <StatTile
        label="Pending reviews"
        value={data?.pendingReviews ?? 0}
        trend="Needs human decision"
        isLoading={isLoading}
      />
      <StatTile
        label="Cameras online"
        value={`${data?.onlineCameras ?? 0}/${data?.totalCameras ?? 0}`}
        trend={`${data?.pendingDevices ?? 0} pending devices`}
        isLoading={isLoading}
      />
      <StatTile
        label="Alerts today"
        value={data?.alertsToday ?? 0}
        trend={`${data?.failedEvidence ?? 0} failed evidence`}
        isLoading={isLoading}
      />
    </div>
  );
}

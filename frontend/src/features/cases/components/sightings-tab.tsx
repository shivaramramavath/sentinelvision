'use client';

import { SightingsList } from '@/features/sightings/components/sightings-list';

export function SightingsTab({ caseId }: { caseId: string }) {
  return <SightingsList caseId={caseId} />;
}

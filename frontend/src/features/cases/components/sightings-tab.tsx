'use client';

import { useCandidates } from '@/features/candidates/hooks/use-candidates';
import { CandidateTable } from '@/features/candidates/components/candidate-table';

export function SightingsTab({ caseId }: { caseId: string }) {
  const { data, isLoading, error } = useCandidates({ caseId, limit: 50 });

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
        Failed to load sightings for this case.
      </div>
    );
  }

  return <CandidateTable candidates={data ?? []} isLoading={isLoading} />;
}

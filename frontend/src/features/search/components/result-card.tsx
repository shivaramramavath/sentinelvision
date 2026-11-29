import Link from 'next/link';
import { BandBadge } from '@/features/candidates/components/band-badge';
import type { SearchResultDto } from '../types/search.types';

export function ResultCard({ result }: { result: SearchResultDto }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-card p-4">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-foreground">{result.personName}</span>
          <span className="text-xs text-muted-foreground">{result.caseNumber}</span>
          <BandBadge band={result.band} />
          <span className="rounded bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            Possible match
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          Modalities: {result.modalities.join(', ') || '—'}
        </p>
      </div>
      <Link
        href={`/cases/${result.caseId}/overview`}
        className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
      >
        Open case
      </Link>
    </div>
  );
}

import { ResultCard } from './result-card';
import type { SearchResultDto } from '../types/search.types';

export function SearchResults({
  results,
  hasSearched,
  isPending,
  error,
}: {
  results: SearchResultDto[];
  hasSearched: boolean;
  isPending: boolean;
  error: Error | null;
}) {
  if (isPending) {
    return (
      <div className="space-y-2" aria-busy="true">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-foreground" />
        </div>
        <p className="text-xs text-muted-foreground">Searching active watchlist in memory…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
        {error.message || 'Search failed. Please check the uploaded image.'}
      </div>
    );
  }

  if (!hasSearched) {
    return null;
  }

  if (results.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        No active case matches this photo above the threshold
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {results.map((r) => (
        <ResultCard key={r.caseId} result={r} />
      ))}
    </div>
  );
}

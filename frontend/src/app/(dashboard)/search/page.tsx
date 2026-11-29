import { SearchTabs } from '@/features/search/components/search-tabs';

export default function SearchPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Watchlist Search</h1>
        <p className="text-sm text-muted-foreground">
          Search uploaded photos against active watchlist enrollments in memory.
        </p>
      </div>
      <SearchTabs />
    </div>
  );
}

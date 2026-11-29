export default function SightingsLoading() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="h-20 animate-pulse rounded-lg border border-border bg-muted/40" />
      ))}
    </div>
  );
}

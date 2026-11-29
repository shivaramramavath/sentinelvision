export function StatTile({
  label,
  value,
  trend,
  isLoading = false,
}: {
  label: string;
  value: string | number;
  trend?: string;
  isLoading?: boolean;
}) {
  if (isLoading) {
    return <div className="h-24 animate-pulse rounded-lg border border-border bg-muted/40 p-4" />;
  }

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-[28px] font-semibold leading-tight text-foreground">{value}</p>
      {trend && <p className="mt-0.5 text-[11px] text-muted-foreground">{trend}</p>}
    </div>
  );
}

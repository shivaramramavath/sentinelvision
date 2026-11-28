'use client';

export function MapLegend() {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-background/90 px-3 py-1.5 text-[11px] shadow-sm backdrop-blur-sm">
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full bg-zinc-950 dark:bg-zinc-100" />
        CCTV
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
        Mobile
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full bg-emerald-500" />
        Online
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full bg-rose-500" />
        Offline
      </span>
    </div>
  );
}

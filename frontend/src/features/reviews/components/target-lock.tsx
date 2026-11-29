'use client';

export interface TargetLockData {
  referenceUrls: string[];
  cameraName: string;
  previewUrl?: string;
  contextFrameUrl?: string;
  matchedAt: string;
  box?: [number, number, number, number];
}

export function TargetLock({ data }: { data: TargetLockData }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 rounded-lg border border-border bg-card p-4">
      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground">Reference photo</p>
        <div className="flex flex-wrap gap-2">
          {data.referenceUrls.length > 0 ? (
            data.referenceUrls.slice(0, 2).map((url, idx) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={idx}
                src={url}
                alt={`Reference ${idx + 1}`}
                className="h-44 w-44 rounded border border-border object-cover"
              />
            ))
          ) : (
            <div className="flex h-44 w-44 items-center justify-center rounded border border-border bg-muted text-xs text-muted-foreground">
              No reference
            </div>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground">
          {data.cameraName} — Latest matched frame
        </p>
        <div className="relative h-44 overflow-hidden rounded border border-border bg-muted/40">
          {data.contextFrameUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={data.contextFrameUrl}
              alt="Latest matched frame"
              className="h-full w-full object-contain"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
              Matched frame unavailable
            </div>
          )}
          {data.box && (
            <div
              className="pointer-events-none absolute border-2 border-emerald-400"
              style={{
                left: `${data.box[0]}%`,
                top: `${data.box[1]}%`,
                width: `${data.box[2]}%`,
                height: `${data.box[3]}%`,
              }}
            />
          )}
        </div>
        <p className="text-[11px] text-muted-foreground">
          Latest matched frame, {new Date(data.matchedAt).toLocaleString()}
        </p>
      </div>
    </div>
  );
}

'use client';

import { useMemo } from 'react';

export function ImageDropzone({
  files,
  multiple = false,
  maxFiles = 1,
  onChange,
}: {
  files: File[];
  multiple?: boolean;
  maxFiles?: number;
  onChange: (next: File[]) => void;
}) {
  const previews = useMemo(
    () => files.map((f) => ({ name: f.name, url: URL.createObjectURL(f) })),
    [files],
  );

  return (
    <div className="space-y-3">
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted/30 p-6 text-center hover:bg-muted/50">
        <span className="text-sm font-medium text-foreground">
          {multiple
            ? `Select up to ${maxFiles} photos of one person`
            : 'Select a photo to search the active watchlist'}
        </span>
        <span className="mt-1 text-xs text-muted-foreground">
          Photos are processed in memory and not stored
        </span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple={multiple}
          className="sr-only"
          onChange={(e) => {
            const list = Array.from(e.target.files ?? []).slice(0, maxFiles);
            onChange(list);
          }}
        />
      </label>

      {previews.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {previews.map((p, idx) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={`${p.name}-${idx}`}
              src={p.url}
              alt={p.name}
              className="h-16 w-16 rounded border border-border object-cover"
            />
          ))}
        </div>
      )}
    </div>
  );
}

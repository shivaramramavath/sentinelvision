'use client';

import { useState } from 'react';
import type { ReferenceDto } from '../types/reference.types';
import { ReferenceCard } from './reference-card';
import { ReferenceViewer } from './reference-viewer';

interface ReferenceGridProps {
  references: ReferenceDto[];
  onDelete: (ref: ReferenceDto) => void;
  onRetry?: (ref: ReferenceDto) => void;
  isDeleting?: boolean;
  isRetrying?: boolean;
}

export function ReferenceGrid({
  references,
  onDelete,
  onRetry,
  isDeleting = false,
  isRetrying = false,
}: ReferenceGridProps) {
  const [selected, setSelected] = useState<ReferenceDto | null>(null);

  if (references.length === 0) {
    return (
      <div className="rounded-lg border border-border p-8 text-center text-sm text-muted-foreground">
        No reference photos uploaded yet.
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {references.map((ref) => (
          <ReferenceCard
            key={ref.id}
            reference={ref}
            onView={setSelected}
            onDelete={onDelete}
            onRetry={onRetry}
            isDeleting={isDeleting}
            isRetrying={isRetrying}
          />
        ))}
      </div>

      <ReferenceViewer
        reference={selected}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      />
    </>
  );
}

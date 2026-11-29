'use client';

import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog';
import type { ReferenceDto } from '../types/reference.types';

interface ReferenceViewerProps {
  reference: ReferenceDto | null;
  onOpenChange: (open: boolean) => void;
}

export function ReferenceViewer({ reference, onOpenChange }: ReferenceViewerProps) {
  return (
    <Dialog open={Boolean(reference)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Reference photo</DialogTitle>
        </DialogHeader>
        {reference && (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-lg border border-border bg-black">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={reference.url}
                alt={`Reference ${reference.sha256.slice(0, 8)}`}
                className="max-h-[65vh] w-full object-contain"
              />
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs text-muted-foreground">
              <div>
                <span className="font-medium text-foreground">Dimensions:</span> {reference.width} ×{' '}
                {reference.height}
              </div>
              <div>
                <span className="font-medium text-foreground">Hash:</span>{' '}
                <span className="font-mono">{reference.sha256.slice(0, 8)}</span>
              </div>
              <div>
                <span className="font-medium text-foreground">Uploaded:</span>{' '}
                {new Date(reference.createdAt).toLocaleString()}
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

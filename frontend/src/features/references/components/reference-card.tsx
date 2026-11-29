'use client';

import { Eye, MoreVertical, RotateCw, Trash2 } from 'lucide-react';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu';
import { cn } from '@/shared/utils/cn';
import type { EnrollmentStatus, ReferenceDto, ReferenceModality } from '../types/reference.types';

const STATUS_META: Record<
  EnrollmentStatus,
  { label: string; dotClassName: string; shimmer?: boolean }
> = {
  pending: {
    label: 'Waiting for processing',
    dotClassName: 'bg-muted-foreground animate-pulse',
    shimmer: true,
  },
  enrolled: {
    label: 'Enrolled',
    dotClassName: 'bg-emerald-500',
  },
  rejected: {
    label: 'Rejected',
    dotClassName: 'bg-destructive',
  },
  failed: {
    label: 'Processing failed',
    dotClassName: 'bg-amber-500',
  },
};

const MODALITY_LABELS: Record<ReferenceModality, string> = {
  face: 'Face',
  reid: 'Body',
};

interface ReferenceCardProps {
  reference: ReferenceDto;
  onView: (ref: ReferenceDto) => void;
  onDelete: (ref: ReferenceDto) => void;
  onRetry?: (ref: ReferenceDto) => void;
  isDeleting?: boolean;
  isRetrying?: boolean;
}

export function ReferenceCard({
  reference,
  onView,
  onDelete,
  onRetry,
  isDeleting = false,
  isRetrying = false,
}: ReferenceCardProps) {
  const status = STATUS_META[reference.enrollmentStatus];

  return (
    <div
      className={cn(
        'group relative overflow-hidden rounded-lg border border-border bg-card',
        status.shimmer && 'animate-pulse',
      )}
    >
      <button
        type="button"
        onClick={() => onView(reference)}
        className="block aspect-square w-full overflow-hidden bg-muted focus:outline-none"
      >
        <img
          src={reference.thumbUrl || reference.url}
          alt="Reference photo"
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
        />
      </button>

      <div className="absolute right-2 top-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              size="icon"
              variant="secondary"
              className="h-7 w-7 bg-background/80 backdrop-blur-sm"
              aria-label="Reference actions"
            >
              <MoreVertical className="h-3.5 w-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onView(reference)}>
              <Eye className="mr-2 h-4 w-4" />
              View
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => onDelete(reference)}
              disabled={isDeleting}
              className="text-destructive focus:text-destructive"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="space-y-1.5 border-t border-border bg-card p-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-medium">
            <span className={cn('h-2 w-2 shrink-0 rounded-full', status.dotClassName)} />
            <span className="truncate">{status.label}</span>
          </div>
          {reference.enrollmentStatus === 'failed' && onRetry && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-6 px-2 text-[11px]"
              onClick={() => onRetry(reference)}
              disabled={isRetrying}
            >
              <RotateCw className="mr-1 h-3 w-3" />
              Retry
            </Button>
          )}
        </div>

        {reference.enrollmentStatus === 'enrolled' && (
          <div className="flex flex-wrap items-center gap-1">
            {(reference.modalities ?? []).map((modality) => (
              <Badge key={modality} variant="secondary" className="px-1.5 py-0 text-[10px]">
                {MODALITY_LABELS[modality] ?? modality}
              </Badge>
            ))}
            {reference.poseBin && (
              <span className="text-[11px] capitalize text-muted-foreground">
                {reference.poseBin}
              </span>
            )}
          </div>
        )}

        {reference.enrollmentStatus === 'rejected' && reference.rejectReason && (
          <p className="line-clamp-2 text-[11px] text-destructive">{reference.rejectReason}</p>
        )}
      </div>
    </div>
  );
}

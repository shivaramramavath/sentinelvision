'use client';

import { Eye, MoreVertical, Trash2 } from 'lucide-react';
import { Can } from '@/features/auth/components/can';
import { Button } from '@/shared/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu';
import { cn } from '@/shared/utils/cn';
import type { EnrollmentStatus, ReferenceDto } from '../types/reference.types';

const STATUS_META: Record<EnrollmentStatus, { label: string; dot: string }> = {
  pending: { label: 'Pending', dot: 'bg-zinc-400' },
  enrolled: { label: 'Enrolled', dot: 'bg-emerald-500' },
  rejected: { label: 'Rejected', dot: 'bg-rose-500' },
  failed: { label: 'Failed', dot: 'bg-amber-500' },
};

interface ReferenceCardProps {
  reference: ReferenceDto;
  onView: (ref: ReferenceDto) => void;
  onDelete: (ref: ReferenceDto) => void;
  isDeleting?: boolean;
}

export function ReferenceCard({
  reference,
  onView,
  onDelete,
  isDeleting = false,
}: ReferenceCardProps) {
  const meta = STATUS_META[reference.enrollmentStatus] ?? STATUS_META.pending;

  return (
    <div className="group relative aspect-square overflow-hidden rounded-lg border border-border bg-muted">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={reference.thumbUrl || reference.url}
        alt={`Reference ${reference.sha256.slice(0, 8)}`}
        className="h-full w-full cursor-pointer object-cover transition-transform duration-200 group-hover:scale-105"
        onClick={() => onView(reference)}
      />

      <div className="absolute top-2 right-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              size="icon"
              variant="secondary"
              className="h-7 w-7 opacity-90"
              aria-label="Reference actions"
            >
              <MoreVertical className="h-3.5 w-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onView(reference)}>
              <Eye className="mr-2 h-3.5 w-3.5" />
              View
            </DropdownMenuItem>
            <Can permission="references:write">
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                disabled={isDeleting}
                onClick={() => onDelete(reference)}
              >
                <Trash2 className="mr-2 h-3.5 w-3.5" />
                Delete
              </DropdownMenuItem>
            </Can>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent p-2.5 text-white">
        <div className="flex items-center gap-1.5 text-xs font-medium">
          <span className={cn('h-2 w-2 rounded-full', meta.dot)} />
          <span>{meta.label}</span>
        </div>
        {reference.rejectReason && (
          <p className="mt-0.5 truncate text-[11px] text-rose-200">{reference.rejectReason}</p>
        )}
      </div>
    </div>
  );
}

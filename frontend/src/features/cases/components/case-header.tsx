'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { useState } from 'react';
import { Can } from '@/features/auth/components/can';
import { useReferences } from '@/features/references/hooks/use-references';
import { ApiError } from '@/infrastructure/api/errors/api-error';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { useCase, useCaseMutations } from '../hooks/use-cases';
import type { CaseStatus } from '../types/case.types';
import { PriorityBadge } from './priority-badge';
import { StatusBadge } from './status-badge';

export function CaseHeader({ caseId }: { caseId: string }) {
  const { data: c, isLoading, error } = useCase(caseId);
  const { data: references = [] } = useReferences(caseId);
  const { activateCase, changeStatus, closeCase, reopenCase } = useCaseMutations();
  const enrolledCount = references.filter((r) => r.enrollmentStatus === 'enrolled').length;

  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState<CaseStatus>('found');
  const [reason, setReason] = useState('');
  const [closeDialogOpen, setCloseDialogOpen] = useState(false);
  const [closeReason, setCloseReason] = useState('');
  const [reopenDialogOpen, setReopenDialogOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  if (error instanceof ApiError && error.status === 404) {
    notFound();
  }

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-8 w-64" />
      </div>
    );
  }

  if (!c) return null;

  const handleActivate = async () => {
    setActionError(null);
    try {
      await activateCase.mutateAsync(c.id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Activation failed');
    }
  };

  const handleChangeStatus = async () => {
    if (reason.trim().length < 3) return;
    setActionError(null);
    try {
      await changeStatus.mutateAsync({ id: c.id, to: targetStatus, reason: reason.trim() });
      setStatusDialogOpen(false);
      setReason('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Status change failed');
    }
  };

  const handleClose = async () => {
    if (closeReason.trim().length < 3) return;
    setActionError(null);
    try {
      await closeCase.mutateAsync({ id: c.id, reason: closeReason.trim() });
      setCloseDialogOpen(false);
      setCloseReason('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Close failed');
    }
  };

  const handleReopen = async () => {
    if (reopenReason.trim().length < 3) return;
    setActionError(null);
    try {
      await reopenCase.mutateAsync({ id: c.id, reason: reopenReason.trim() });
      setReopenDialogOpen(false);
      setReopenReason('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Reopen failed');
    }
  };

  return (
    <div className="space-y-3">
      <Link
        href="/cases"
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to cases
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight">{c.personName}</h1>
            <span className="font-mono text-sm text-muted-foreground">{c.caseNumber}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={c.status} />
            <PriorityBadge priority={c.priority} />
            <Badge variant={enrolledCount > 0 ? 'secondary' : 'outline'}>
              {enrolledCount > 0
                ? `Watchlist: ${enrolledCount} ${enrolledCount === 1 ? 'photo' : 'photos'} active`
                : 'Not searchable yet'}
            </Badge>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {c.status === 'draft' && (
            <Can permission="cases:write">
              <Button size="sm" onClick={handleActivate} disabled={activateCase.isPending}>
                {activateCase.isPending ? 'Activating…' : 'Activate case'}
              </Button>
            </Can>
          )}

          {(c.status === 'active' || c.status === 'found') && (
            <>
              <Can permission="cases:write">
                <Button size="sm" variant="outline" onClick={() => setStatusDialogOpen(true)}>
                  Change status
                </Button>
              </Can>
              <Can permission="cases:close">
                <Button size="sm" variant="destructive" onClick={() => setCloseDialogOpen(true)}>
                  Close case
                </Button>
              </Can>
            </>
          )}

          {c.status === 'closed' && (
            <Can permission="cases:write">
              <Button size="sm" variant="outline" onClick={() => setReopenDialogOpen(true)}>
                Reopen case
              </Button>
            </Can>
          )}
        </div>
      </div>

      {actionError && <p className="text-xs text-destructive">{actionError}</p>}

      {/* Change status dialog */}
      <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change case status</DialogTitle>
            <DialogDescription>Provide a reason for this status transition.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label>New status</Label>
              <Select value={targetStatus} onValueChange={(v) => setTargetStatus(v as CaseStatus)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {c.status === 'active' && <SelectItem value="found">Found</SelectItem>}
                  <SelectItem value="closed">Closed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="status-reason">Reason *</Label>
              <Input
                id="status-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for transition (min 3 chars)"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setStatusDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleChangeStatus}
              disabled={reason.trim().length < 3 || changeStatus.isPending}
            >
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Close case dialog */}
      <Dialog open={closeDialogOpen} onOpenChange={setCloseDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Close case</DialogTitle>
            <DialogDescription>
              Closing stops active tracking and requires step-up verification.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="close-reason">Close reason *</Label>
            <Input
              id="close-reason"
              value={closeReason}
              onChange={(e) => setCloseReason(e.target.value)}
              placeholder="e.g. Reunited with family"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCloseDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleClose}
              disabled={closeReason.trim().length < 3 || closeCase.isPending}
            >
              Close case
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reopen case dialog */}
      <Dialog open={reopenDialogOpen} onOpenChange={setReopenDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reopen case</DialogTitle>
            <DialogDescription>Provide a reason to resume tracking.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="reopen-reason">Reopen reason *</Label>
            <Input
              id="reopen-reason"
              value={reopenReason}
              onChange={(e) => setReopenReason(e.target.value)}
              placeholder="e.g. Follow-up sightings reported"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReopenDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleReopen}
              disabled={reopenReason.trim().length < 3 || reopenCase.isPending}
            >
              Reopen case
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

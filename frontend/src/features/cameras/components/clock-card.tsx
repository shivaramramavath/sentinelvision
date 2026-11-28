'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { Can } from '@/features/auth/components/can';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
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
import { streamService } from '../services/stream.service';
import type { CameraDetailDto } from '../types/stream.types';

const STALE_THRESHOLD_MS = 15 * 60 * 1000;

function formatSignedMs(ms: number): string {
  const rounded = Math.round(ms);
  return rounded > 0 ? `+${rounded} ms` : `${rounded} ms`;
}

function formatSyncedLabel(syncedAt?: string, source?: 'auto' | 'manual'): string {
  if (!syncedAt) return 'Not synced yet';
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(syncedAt).getTime()) / 60_000));
  const ago = diffMin === 0 ? 'just now' : `${diffMin} min ago`;
  return `Synced ${ago} (${source ?? 'auto'})`;
}

export function ClockCard({ camera }: { camera: CameraDetailDto }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [offsetInput, setOffsetInput] = useState(String(camera.clockOffsetMs));
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const isStale =
    !camera.clockSyncedAt ||
    Date.now() - new Date(camera.clockSyncedAt).getTime() > STALE_THRESHOLD_MS;

  async function handleSave(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    const numeric = Number(offsetInput);
    if (!Number.isFinite(numeric)) {
      toast.error('Enter a valid number in milliseconds.');
      return;
    }
    if (reason.trim().length < 3) {
      toast.error('Enter a short reason (at least 3 characters).');
      return;
    }

    setSaving(true);
    try {
      await streamService.setManualClockOffset(camera.id, Math.round(numeric), reason.trim());
      await queryClient.invalidateQueries({ queryKey: ['cameras', camera.id] });
      toast.success('Camera clock offset updated');
      setOpen(false);
      setReason('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update clock offset');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card data-testid="camera-clock-card">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Clock className="h-3.5 w-3.5" />
          <span>Clock</span>
        </CardTitle>
        {isStale ? (
          <Badge
            variant="outline"
            data-testid="clock-stale-badge"
            className="gap-1 border-amber-500/40 text-amber-600 dark:text-amber-400"
          >
            <AlertTriangle className="h-3 w-3" />
            Stale
          </Badge>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-3">
        <div>
          <p className="text-2xl font-semibold tracking-tight">
            {formatSignedMs(camera.clockOffsetMs)}
          </p>
          <p className="text-xs text-muted-foreground">
            {formatSyncedLabel(camera.clockSyncedAt, camera.clockOffsetSource)}
          </p>
        </div>

        {camera.type === 'cctv' ? (
          <Can permission="cameras:manage">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setOffsetInput(String(camera.clockOffsetMs));
                setOpen(true);
              }}
            >
              Enter manual offset
            </Button>
          </Can>
        ) : null}
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Manual clock offset</DialogTitle>
            <DialogDescription>
              Set the measured clock offset (server time = camera time + offset). This action is
              audited.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="manual-clock-offset">Offset (ms)</Label>
              <Input
                id="manual-clock-offset"
                type="number"
                value={offsetInput}
                onChange={(e) => setOffsetInput(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-clock-reason">Reason</Label>
              <textarea
                id="manual-clock-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                required
                minLength={3}
                placeholder="e.g. Verified against NTP reference on site"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Save offset'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

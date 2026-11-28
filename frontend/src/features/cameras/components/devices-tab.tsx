'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { mapAuthErrorMessage } from '@/features/auth/utils/error-messages';
import { usePendingDevices } from '@/features/devices/hooks/use-pending-devices';
import type { DeviceDto } from '@/features/devices/services/device.service';
import { deviceService } from '@/lib/api';
import { ConfirmDialog } from '@/shared/components/feedback/confirm-dialog';
import { EmptyState } from '@/shared/components/feedback/empty-state';
import { TableSkeleton } from '@/shared/components/feedback/skeletons';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/shared/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';

interface PendingAction {
  device: DeviceDto;
  action: 'approve' | 'reject';
}

export function DevicesTab() {
  const { data: devices = [], isLoading, refetch } = usePendingDevices();
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function confirmAction() {
    if (!pendingAction) return;
    setSubmitting(true);
    try {
      if (pendingAction.action === 'approve') {
        await deviceService.approveDevice(pendingAction.device.id);
        toast.success(`Approved ${pendingAction.device.name}`);
      } else {
        await deviceService.rejectDevice(pendingAction.device.id);
        toast.success(`Rejected ${pendingAction.device.name}`);
      }
      setPendingAction(null);
      await refetch();
    } catch (error) {
      toast.error(mapAuthErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  if (isLoading) {
    return <TableSkeleton rows={3} />;
  }

  if (devices.length === 0) {
    return (
      <EmptyState
        title="No pending devices"
        description="Mobile operator device requests awaiting approval will appear here."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Device name</TableHead>
              <TableHead>Operator</TableHead>
              <TableHead>Requested</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {devices.map((device) => (
              <TableRow key={device.id}>
                <TableCell className="font-medium">{device.name}</TableCell>
                <TableCell>{device.ownerName ?? device.ownerId}</TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {new Date(device.createdAt).toLocaleString()}
                </TableCell>
                <TableCell>
                  <Badge variant="secondary">{device.approvalStatus}</Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button
                      size="sm"
                      className="bg-black text-white hover:bg-black/90"
                      onClick={() => setPendingAction({ device, action: 'approve' })}
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setPendingAction({ device, action: 'reject' })}
                    >
                      Reject
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="space-y-3 md:hidden">
        {devices.map((device) => (
          <Card key={device.id}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">{device.name}</CardTitle>
                <Badge variant="secondary">{device.approvalStatus}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-1 text-sm text-muted-foreground">
              <p>Operator: {device.ownerName ?? device.ownerId}</p>
              <p>Requested: {new Date(device.createdAt).toLocaleString()}</p>
            </CardContent>
            <CardFooter className="grid grid-cols-2 gap-2">
              <Button
                className="bg-black text-white hover:bg-black/90"
                onClick={() => setPendingAction({ device, action: 'approve' })}
              >
                Approve
              </Button>
              <Button
                variant="outline"
                onClick={() => setPendingAction({ device, action: 'reject' })}
              >
                Reject
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(pendingAction)}
        onOpenChange={(open) => {
          if (!open) setPendingAction(null);
        }}
        title={
          pendingAction?.action === 'approve' ? 'Approve mobile device?' : 'Reject mobile device?'
        }
        description={
          pendingAction
            ? `${pendingAction.action === 'approve' ? 'Approve' : 'Reject'} "${pendingAction.device.name}" for operator ${pendingAction.device.ownerName ?? pendingAction.device.ownerId}?`
            : ''
        }
        confirmLabel={pendingAction?.action === 'approve' ? 'Approve' : 'Reject'}
        variant={pendingAction?.action === 'reject' ? 'destructive' : 'default'}
        loading={submitting}
        onConfirm={() => {
          void confirmAction();
        }}
      />
    </div>
  );
}

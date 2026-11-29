'use client';

import { ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { Can } from '@/features/auth/components/can';
import { useCameraConsent, useConsentMutations } from '@/features/consent/hooks/use-consent';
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
import { Skeleton } from '@/shared/components/ui/skeleton';
import { ConsentBadge } from './consent-badge';
import { ConsentFormSheet } from './consent-form-sheet';

export function ConsentCard({ cameraId }: { cameraId: string }) {
  const { data, isLoading } = useCameraConsent(cameraId);
  const { revokeConsent } = useConsentMutations(cameraId);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [revokeReason, setRevokeReason] = useState('');

  if (isLoading) {
    return <Skeleton className="h-44 w-full rounded-lg" />;
  }

  const state = data?.state ?? 'missing';
  const rec = data?.record ?? null;

  const handleRevoke = async () => {
    await revokeConsent.mutateAsync(revokeReason.trim() || undefined);
    setRevokeOpen(false);
    setRevokeReason('');
  };

  return (
    <>
      {!data?.aiEligible && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>AI processing is off for this camera</span>
          </div>
          <Can permission="cameras:manage">
            <Button size="sm" variant="outline" onClick={() => setSheetOpen(true)}>
              {rec ? 'Renew consent' : 'Add consent'}
            </Button>
          </Can>
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <CardTitle className="text-sm font-medium">Consent &amp; Purpose</CardTitle>
          <ConsentBadge state={state} daysRemaining={data?.daysRemaining} />
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {rec ? (
            <div className="grid gap-2 text-xs sm:grid-cols-2">
              <div>
                <span className="text-muted-foreground">Authorisation ref:</span>{' '}
                <span className="font-mono font-medium">{rec.authorisationRef}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Owner:</span>{' '}
                <span className="font-medium">{rec.owner}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Legal basis:</span>{' '}
                <span>{rec.legalBasis}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Purpose:</span> <span>{rec.purpose}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Valid window:</span>{' '}
                <span className="tabular-nums">
                  {new Date(rec.validFrom).toLocaleDateString()} –{' '}
                  {new Date(rec.validTo).toLocaleDateString()}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Signage:</span>{' '}
                <span>{rec.signageConfirmed ? 'Confirmed' : 'Not confirmed'}</span>
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              No consent record on file. This camera will not process AI streams until consent is
              recorded.
            </p>
          )}

          <Can permission="cameras:manage">
            <div className="flex flex-wrap gap-2 pt-1">
              <Button size="sm" variant="outline" onClick={() => setSheetOpen(true)}>
                {rec ? 'Renew' : 'Add consent'}
              </Button>
              {rec && !rec.revokedAt && (
                <Button size="sm" variant="destructive" onClick={() => setRevokeOpen(true)}>
                  Revoke
                </Button>
              )}
            </div>
          </Can>
        </CardContent>
      </Card>

      <ConsentFormSheet
        cameraId={cameraId}
        existing={rec}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
      />

      <Dialog open={revokeOpen} onOpenChange={setRevokeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Revoke camera consent</DialogTitle>
            <DialogDescription>
              Revoking immediately disables AI processing for this camera. Requires step-up
              verification.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5 py-2">
            <Label htmlFor="revoke-reason">Reason</Label>
            <Input
              id="revoke-reason"
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder="e.g. Site authorisation withdrawn"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRevokeOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleRevoke} disabled={revokeConsent.isPending}>
              {revokeConsent.isPending ? 'Revoking…' : 'Revoke consent'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

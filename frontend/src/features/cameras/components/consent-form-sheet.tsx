'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useConsentMutations } from '@/features/consent/hooks/use-consent';
import type { ConsentRecordDto } from '@/features/consent/types/consent.types';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/shared/components/ui/sheet';
import { Switch } from '@/shared/components/ui/switch';

const schema = z.object({
  authorisationRef: z.string().min(2, 'Authorisation ref is required'),
  owner: z.string().min(2, 'Owner is required'),
  legalBasis: z.string().min(2, 'Legal basis is required'),
  validFrom: z.string().min(1, 'Start date is required'),
  validTo: z.string().min(1, 'End date is required'),
  signageConfirmed: z.boolean(),
  notes: z.string().optional(),
});

type Values = z.infer<typeof schema>;

export function ConsentFormSheet({
  cameraId,
  existing,
  open,
  onOpenChange,
}: {
  cameraId: string;
  existing?: ConsentRecordDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { upsertConsent } = useConsentMutations(cameraId);

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      authorisationRef: existing?.authorisationRef ?? '',
      owner: existing?.owner ?? '',
      legalBasis: existing?.legalBasis ?? 'Public safety statutory mandate',
      validFrom: existing?.validFrom
        ? existing.validFrom.slice(0, 10)
        : new Date().toISOString().slice(0, 10),
      validTo: existing?.validTo
        ? existing.validTo.slice(0, 10)
        : new Date(Date.now() + 90 * 86_400_000).toISOString().slice(0, 10),
      signageConfirmed: existing?.signageConfirmed ?? false,
      notes: existing?.notes ?? '',
    },
  });

  useEffect(() => {
    if (open && existing) {
      form.reset({
        authorisationRef: existing.authorisationRef,
        owner: existing.owner,
        legalBasis: existing.legalBasis,
        validFrom: existing.validFrom.slice(0, 10),
        validTo: existing.validTo.slice(0, 10),
        signageConfirmed: existing.signageConfirmed,
        notes: existing.notes ?? '',
      });
    }
  }, [open, existing, form]);

  const signage = form.watch('signageConfirmed');

  const onSubmit = form.handleSubmit(async (v) => {
    await upsertConsent.mutateAsync({
      authorisationRef: v.authorisationRef,
      owner: v.owner,
      legalBasis: v.legalBasis,
      validFrom: new Date(`${v.validFrom}T00:00:00.000Z`).toISOString(),
      validTo: new Date(`${v.validTo}T23:59:59.999Z`).toISOString(),
      signageConfirmed: v.signageConfirmed,
      notes: v.notes || undefined,
    });
    onOpenChange(false);
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-[420px] flex-col overflow-y-auto sm:max-w-[420px]">
        <SheetHeader>
          <SheetTitle>{existing ? 'Renew / Update Consent' : 'Add Camera Consent'}</SheetTitle>
          <SheetDescription>
            Purpose is restricted to missing-person search. Requires step-up verification.
          </SheetDescription>
        </SheetHeader>

        <form id="consent-form" onSubmit={onSubmit} className="flex-1 space-y-4 py-4">
          <div className="space-y-1.5">
            <Label htmlFor="c-ref">Authorisation reference *</Label>
            <Input
              id="c-ref"
              placeholder="AUTH-SITE-2026-01"
              {...form.register('authorisationRef')}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="c-owner">Camera owner / authority *</Label>
            <Input id="c-owner" placeholder="Metro Transit Authority" {...form.register('owner')} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="c-basis">Legal basis *</Label>
            <Input id="c-basis" {...form.register('legalBasis')} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="c-from">Valid from *</Label>
              <Input id="c-from" type="date" {...form.register('validFrom')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-to">Valid to *</Label>
              <Input id="c-to" type="date" {...form.register('validTo')} />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-md border border-border p-3">
            <div>
              <Label className="text-sm">Signage confirmed</Label>
              <p className="text-xs text-muted-foreground">
                Public notice signage is displayed at this camera site.
              </p>
            </div>
            <Switch
              checked={signage}
              onCheckedChange={(v) => form.setValue('signageConfirmed', v)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="c-notes">Notes</Label>
            <Input id="c-notes" {...form.register('notes')} />
          </div>

          {upsertConsent.error && (
            <p className="text-xs text-destructive">
              {upsertConsent.error instanceof Error
                ? upsertConsent.error.message
                : 'Failed to save consent'}
            </p>
          )}
        </form>

        <SheetFooter className="mt-auto pt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button form="consent-form" type="submit" disabled={upsertConsent.isPending}>
            {upsertConsent.isPending ? 'Saving…' : 'Save consent'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

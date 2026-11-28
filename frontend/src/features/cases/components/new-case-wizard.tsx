'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { useCaseMutations } from '../hooks/use-cases';
import type { CaseDto, CreateCaseInput } from '../types/case.types';
import { CaseForm } from './case-form';

export function NewCaseWizard() {
  const router = useRouter();
  const { createCase } = useCaseMutations();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [draftCase, setDraftCase] = useState<CaseDto | null>(null);

  const handleCreateDraft = async (payload: CreateCaseInput) => {
    const created = await createCase.mutateAsync(payload);
    setDraftCase(created);
    setStep(2);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-sm">
        <span className={step === 1 ? 'font-semibold text-foreground' : 'text-muted-foreground'}>
          1. Details
        </span>
        <span className="text-muted-foreground">/</span>
        <span className={step === 2 ? 'font-semibold text-foreground' : 'text-muted-foreground'}>
          2. Reference photos
        </span>
        <span className="text-muted-foreground">/</span>
        <span className={step === 3 ? 'font-semibold text-foreground' : 'text-muted-foreground'}>
          3. Open case
        </span>
      </div>

      {step === 1 && (
        <CaseForm
          submitLabel="Save draft & continue"
          isSubmitting={createCase.isPending}
          onSubmit={handleCreateDraft}
          onCancel={() => router.push('/cases')}
        />
      )}

      {step === 2 && draftCase && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Reference photos — {draftCase.caseNumber}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Reference photo upload and instant quality/face checks arrive in Phase 31. Your case
              has been saved as a <strong>Draft</strong>.
            </p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(3)}>
                Continue to Step 3
              </Button>
              <Button onClick={() => router.push(`/cases/${draftCase.id}/overview`)}>
                Open case overview
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 3 && draftCase && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Open case — {draftCase.caseNumber}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              A case remains a draft until at least one reference photo is accepted and enrolled.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button disabled title="Requires at least one accepted reference photo">
                Activate case
              </Button>
              <span className="text-xs text-muted-foreground">
                Disabled: at least one accepted reference photo is required before activation.
              </span>
            </div>
            <div>
              <Button
                variant="outline"
                onClick={() => router.push(`/cases/${draftCase.id}/overview`)}
              >
                Go to case overview
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

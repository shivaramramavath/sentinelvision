'use client';

import { useState } from 'react';
import { Can } from '@/features/auth/components/can';
import { useCase, useCaseMutations } from '@/features/cases/hooks/use-cases';
import { Button } from '@/shared/components/ui/button';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { useDeleteReference, useReferences, useRetryReference } from '../hooks/use-references';
import type { ReferenceDto } from '../types/reference.types';
import { ReferenceGrid } from './reference-grid';
import { ReferenceUploader } from './reference-uploader';

export function ReferencesTabWorkspace({ caseId }: { caseId: string }) {
  const { data: caseData } = useCase(caseId);
  const { data: references = [], isLoading } = useReferences(caseId);
  const deleteMutation = useDeleteReference(caseId);
  const retryMutation = useRetryReference(caseId);
  const { activateCase } = useCaseMutations();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const uploadedCount = references.filter((r) => r.source === 'uploaded').length;
  const acceptedCount = references.filter((r) => r.enrollmentStatus === 'enrolled').length;

  const handleDelete = async (ref: ReferenceDto) => {
    setErrorMsg(null);
    try {
      await deleteMutation.mutateAsync(ref.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete reference');
    }
  };

  const handleRetry = async (ref: ReferenceDto) => {
    setErrorMsg(null);
    try {
      await retryMutation.mutateAsync(ref.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to retry enrollment');
    }
  };

  const handleActivate = async () => {
    setErrorMsg(null);
    try {
      await activateCase.mutateAsync(caseId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to activate case');
    }
  };

  return (
    <div className="space-y-6">
      <Can permission="references:write">
        <ReferenceUploader caseId={caseId} existingCount={uploadedCount} />
      </Can>

      {errorMsg && <p className="text-xs text-destructive">{errorMsg}</p>}

      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Skeleton className="aspect-square rounded-lg" />
          <Skeleton className="aspect-square rounded-lg" />
          <Skeleton className="aspect-square rounded-lg" />
          <Skeleton className="aspect-square rounded-lg" />
        </div>
      ) : (
        <ReferenceGrid
          references={references}
          onDelete={handleDelete}
          onRetry={handleRetry}
          isDeleting={deleteMutation.isPending}
          isRetrying={retryMutation.isPending}
        />
      )}

      {caseData?.status === 'draft' && (
        <Can permission="cases:write">
          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
            <Button
              onClick={handleActivate}
              disabled={acceptedCount === 0 || activateCase.isPending}
            >
              {activateCase.isPending ? 'Opening case…' : 'Open case'}
            </Button>
            {acceptedCount === 0 && (
              <span className="text-xs text-muted-foreground">
                At least one accepted/enrolled reference photo is required before opening this case.
              </span>
            )}
          </div>
        </Can>
      )}
    </div>
  );
}

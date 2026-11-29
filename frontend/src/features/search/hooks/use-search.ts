'use client';

import { useMutation } from '@tanstack/react-query';
import { searchService } from '../services/search.service';

export function useSearchByImage() {
  return useMutation({
    mutationFn: (file: File) => searchService.byImage(file),
  });
}

export function useSearchMultiAngle() {
  return useMutation({
    mutationFn: (files: File[]) => searchService.multiAngle(files),
  });
}

export function useSearchByCase() {
  return useMutation({
    mutationFn: ({ caseId, limit }: { caseId: string; limit?: number }) =>
      searchService.byCase(caseId, limit),
  });
}

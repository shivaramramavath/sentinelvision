'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useSocketEvent } from '@/shared/hooks/use-socket-event';
import { reviewsService } from '../services/reviews.service';

export function useReviewQueue(caseId?: string) {
  const queryClient = useQueryClient();

  useSocketEvent('candidate.updated', () => {
    void queryClient.invalidateQueries({ queryKey: ['reviews'] });
  });
  useSocketEvent('review.completed', () => {
    void queryClient.invalidateQueries({ queryKey: ['reviews'] });
  });

  return useQuery({
    queryKey: ['reviews', 'needs-human', caseId ?? 'all'],
    queryFn: () => reviewsService.listNeedsHuman(caseId),
  });
}

export function useSpotCheckQueue(caseId?: string) {
  return useQuery({
    queryKey: ['reviews', 'spot-checks', caseId ?? 'all'],
    queryFn: () => reviewsService.listSpotChecks(caseId),
  });
}

export function useCompareSightings(sightingA?: string, sightingB?: string) {
  return useQuery({
    queryKey: ['reviews', 'compare', sightingA, sightingB],
    queryFn: () => reviewsService.compareSightings(sightingA!, sightingB!),
    enabled: Boolean(sightingA && sightingB),
  });
}

export function useReviewActions() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['reviews'] });
    void queryClient.invalidateQueries({ queryKey: ['sightings'] });
  };

  const confirm = useMutation({
    mutationFn: ({ id, note }: { id: string; note?: string }) =>
      reviewsService.confirmSighting(id, note),
    onSuccess: invalidate,
  });

  const reject = useMutation({
    mutationFn: ({ id, note }: { id: string; note?: string }) =>
      reviewsService.rejectSighting(id, note),
    onSuccess: invalidate,
  });

  const approve = useMutation({
    mutationFn: ({ id, note }: { id: string; note?: string }) =>
      reviewsService.approveSighting(id, note),
    onSuccess: invalidate,
  });

  return { confirm, reject, approve };
}

export function useReviewShortcuts({
  onConfirm,
  onReject,
  disabled = false,
}: {
  onConfirm: () => void;
  onReject: () => void;
  disabled?: boolean;
}) {
  useEffect(() => {
    if (disabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        onConfirm();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        onReject();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onConfirm, onReject, disabled]);
}

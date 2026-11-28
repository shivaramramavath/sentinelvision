'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { streamService } from '../services/stream.service';
import type { UpsertTopologyEdgeInput } from '../types/camera.types';

export function useTopology() {
  return useQuery({
    queryKey: ['topology', 'edges'],
    queryFn: () => streamService.listTopologyEdges(),
  });
}

export function useTopologyMutations() {
  const queryClient = useQueryClient();

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['topology', 'edges'] });

  const upsertEdge = useMutation({
    mutationFn: (input: UpsertTopologyEdgeInput) => streamService.upsertTopologyEdge(input),
    onSuccess: invalidate,
  });

  const updateEdge = useMutation({
    mutationFn: ({
      id,
      minTravelSec,
      maxTravelSec,
    }: {
      id: string;
      minTravelSec: number;
      maxTravelSec: number;
    }) => streamService.updateTopologyEdge(id, { minTravelSec, maxTravelSec }),
    onSuccess: invalidate,
  });

  const deleteEdge = useMutation({
    mutationFn: (id: string) => streamService.deleteTopologyEdge(id),
    onSuccess: invalidate,
  });

  return { upsertEdge, updateEdge, deleteEdge };
}

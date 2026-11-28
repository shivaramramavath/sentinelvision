'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSocketEvent } from '@/shared/hooks/use-socket-event';
import { streamService } from '../services/stream.service';
import type {
  CameraStatus,
  CreateCameraInput,
  MapCamera,
  UpdateCameraInput,
} from '../types/camera.types';

export function useMapCameras() {
  const queryClient = useQueryClient();

  useSocketEvent('camera.status', (payload) => {
    const data = payload as { cameraId?: string; to?: CameraStatus; at?: string };
    if (!data.cameraId || !data.to) return;

    let found = false;
    queryClient.setQueryData<MapCamera[]>(['cameras', 'map'], (prev) => {
      if (!prev) return prev;
      return prev.map((cam) => {
        if (cam.id !== data.cameraId) return cam;
        found = true;
        return {
          ...cam,
          status: data.to!,
          ...(data.at ? { lastHeartbeatAt: data.at } : {}),
        };
      });
    });

    if (!found) {
      void queryClient.invalidateQueries({ queryKey: ['cameras'] });
    }
  });

  return useQuery({
    queryKey: ['cameras', 'map'],
    queryFn: () => streamService.listMapCameras(),
  });
}

export function useCameras(params?: { type?: string; status?: string; limit?: number }) {
  return useQuery({
    queryKey: ['cameras', 'list', params ?? {}],
    queryFn: () => streamService.listCameras(params),
  });
}

export function useCamera(cameraId: string) {
  return useQuery({
    queryKey: ['cameras', cameraId],
    queryFn: () => streamService.getCamera(cameraId),
    enabled: Boolean(cameraId),
  });
}

export function useCameraMutations() {
  const queryClient = useQueryClient();

  const invalidateAll = async (cameraId?: string) => {
    await queryClient.invalidateQueries({ queryKey: ['cameras'] });
    if (cameraId) {
      await queryClient.invalidateQueries({ queryKey: ['cameras', cameraId] });
    }
  };

  const createCamera = useMutation({
    mutationFn: (input: CreateCameraInput) => streamService.createCamera(input),
    onSuccess: () => invalidateAll(),
  });

  const updateCamera = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: UpdateCameraInput }) =>
      streamService.updateCamera(id, patch),
    onSuccess: (_data, vars) => invalidateAll(vars.id),
  });

  const deleteCamera = useMutation({
    mutationFn: (id: string) => streamService.deleteCamera(id),
    onSuccess: (_data, id) => invalidateAll(id),
  });

  return { createCamera, updateCamera, deleteCamera };
}

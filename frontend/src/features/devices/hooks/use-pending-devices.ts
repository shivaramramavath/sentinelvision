'use client';

import { useQuery } from '@tanstack/react-query';
import { deviceService } from '@/lib/api';

export function usePendingDevices() {
  return useQuery({
    queryKey: ['devices', 'pending'],
    queryFn: () => deviceService.listPendingDevices(),
  });
}

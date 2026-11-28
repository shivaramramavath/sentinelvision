'use client';

import { useQuery } from '@tanstack/react-query';
import { deviceService } from '@/lib/api';

export function useMyDevice() {
  return useQuery({
    queryKey: ['devices', 'mine'],
    queryFn: () => deviceService.getMyDevice(),
    refetchInterval: (query) => {
      const status = query.state.data?.approvalStatus;
      return status === 'pending' ? 5000 : false;
    },
  });
}

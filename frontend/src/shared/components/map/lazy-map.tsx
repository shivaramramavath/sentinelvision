'use client';

import dynamic from 'next/dynamic';
import { Skeleton } from '@/shared/components/ui/skeleton';

export const LazyCameraMap = dynamic(() => import('./camera-map').then((m) => m.CameraMap), {
  ssr: false,
  loading: () => <Skeleton className="h-[360px] w-full rounded-lg" />,
});

export const LazyJourneyMap = dynamic(
  () => import('@/features/journeys/components/journey-map').then((m) => m.JourneyMap),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[360px] w-full rounded-lg" />,
  },
);

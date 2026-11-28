'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { DashboardSkeleton } from '@/shared/components/feedback/skeletons';
import { canAccess } from '@/shared/config/route-access';
import { useAuthPermissions, useAuthStatus, useAuthUser } from '../stores/auth.store';
import { ForbiddenView } from './forbidden-view';

export function RoleGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const status = useAuthStatus();
  const user = useAuthUser();
  const permissions = useAuthPermissions();

  useEffect(() => {
    if (status === 'anonymous') {
      const target =
        pathname && pathname !== '/' ? `/login?next=${encodeURIComponent(pathname)}` : '/login';
      router.replace(target);
    }
  }, [pathname, router, status]);

  if (status === 'loading' || status === 'anonymous') {
    return <DashboardSkeleton />;
  }

  if (!canAccess(pathname, permissions, user?.role)) {
    return <ForbiddenView />;
  }

  return <>{children}</>;
}

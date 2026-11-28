'use client';

import type { ReactNode } from 'react';
import { useAuthPermissions } from '../stores/auth.store';
import type { Permission } from '../types/auth.types';

export interface CanProps {
  permission: Permission;
  fallback?: ReactNode;
  children: ReactNode;
}

export function Can({ permission, fallback = null, children }: CanProps) {
  const permissions = useAuthPermissions();
  if (!permissions.includes(permission)) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
}

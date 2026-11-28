import type { ReactNode } from 'react';
import { RoleGuard } from '@/features/auth/components/role-guard';

export default function GroupLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1280px] items-center justify-center p-6">
      <RoleGuard>{children}</RoleGuard>
    </main>
  );
}

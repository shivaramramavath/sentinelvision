import type { ReactNode } from 'react';
import { RoleGuard } from '@/features/auth/components/role-guard';
import { BottomTabs } from '@/shared/components/layout/bottom-tabs';
import { CommandPalette } from '@/shared/components/layout/command-palette';
import { Sidebar } from '@/shared/components/layout/sidebar';
import { Topbar } from '@/shared/components/layout/topbar';
import { OfflineBanner } from '@/shared/components/offline-banner';
import { SkipLink } from '@/shared/components/skip-link';

export default function DashboardLayout({
  children,
  map,
  stats,
  actions,
}: {
  children: ReactNode;
  map?: ReactNode;
  stats?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <SkipLink />
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <OfflineBanner />
        <Topbar />
        <main
          id="main-content"
          className="mx-auto w-full max-w-[1280px] flex-1 overflow-x-hidden p-4 pb-20 sm:p-6 md:pb-6"
        >
          <RoleGuard>
            <div className="space-y-6">
              {map}
              {stats}
              {actions}
            </div>
            {children}
          </RoleGuard>
        </main>
      </div>
      <CommandPalette />
      <BottomTabs />
    </div>
  );
}

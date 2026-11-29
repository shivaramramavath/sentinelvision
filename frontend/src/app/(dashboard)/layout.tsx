import type { ReactNode } from 'react';
import { RoleGuard } from '@/features/auth/components/role-guard';
import { BottomTabs } from '@/shared/components/layout/bottom-tabs';
import { CommandPalette } from '@/shared/components/layout/command-palette';
import { Sidebar } from '@/shared/components/layout/sidebar';
import { Topbar } from '@/shared/components/layout/topbar';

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
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:border focus:border-border focus:bg-background focus:px-3 focus:py-2 focus:text-sm"
      >
        Skip to content
      </a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main id="main-content" className="mx-auto w-full max-w-[1280px] flex-1 p-6 pb-20 md:pb-6">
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

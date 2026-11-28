'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuthPermissions, useAuthUser } from '@/features/auth/stores/auth.store';
import { NAV_ITEMS } from '@/shared/config/nav';
import { canAccess } from '@/shared/config/route-access';
import { useUiStore } from '@/shared/stores/ui.store';
import { cn } from '@/shared/utils/cn';

export function Sidebar() {
  const pathname = usePathname();
  const expanded = useUiStore((s) => s.sidebarExpanded);
  const setExpanded = useUiStore((s) => s.setSidebarExpanded);
  const permissions = useAuthPermissions();
  const user = useAuthUser();

  const visibleItems = NAV_ITEMS.filter((item) => canAccess(item.href, permissions, user?.role));

  return (
    <aside
      aria-label="Primary navigation"
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
      onFocus={() => setExpanded(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setExpanded(false);
        }
      }}
      className={cn(
        'hidden md:flex flex-col shrink-0 border-r border-border bg-background transition-[width] duration-150 overflow-hidden',
        expanded ? 'w-[220px]' : 'w-14',
      )}
    >
      <div className="flex h-12 items-center border-b border-border px-4">
        <span className="h-2 w-2 shrink-0 rounded-full bg-foreground" aria-hidden="true" />
        <span
          className={cn(
            'ml-3 truncate text-sm font-semibold transition-opacity duration-150',
            expanded ? 'opacity-100' : 'opacity-0',
          )}
        >
          SentinelVision
        </span>
      </div>
      <nav className="flex flex-1 flex-col gap-1 p-2">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-label={item.label}
              className={cn(
                'flex h-10 items-center gap-3 rounded-lg px-2.5 text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-ring',
                active
                  ? 'bg-accent font-medium text-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span
                className={cn(
                  'truncate transition-opacity duration-150',
                  expanded ? 'opacity-100' : 'opacity-0',
                )}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

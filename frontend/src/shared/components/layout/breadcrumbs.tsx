'use client';

import { usePathname } from 'next/navigation';
import { NAV_ITEMS } from '@/shared/config/nav';

export function Breadcrumbs() {
  const pathname = usePathname();
  const matched =
    NAV_ITEMS.find((item) =>
      item.href === '/' ? pathname === '/' : pathname.startsWith(item.href),
    ) ?? NAV_ITEMS[0];

  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="hidden md:inline text-muted-foreground">SentinelVision</span>
      <span className="hidden md:inline text-muted-foreground">/</span>
      <span className="font-medium text-foreground">{matched.label}</span>
    </div>
  );
}

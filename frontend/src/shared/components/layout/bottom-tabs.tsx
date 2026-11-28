'use client';

import { MoreHorizontal } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { useAuthPermissions, useAuthUser } from '@/features/auth/stores/auth.store';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/shared/components/ui/sheet';
import { NAV_ITEMS } from '@/shared/config/nav';
import { canAccess } from '@/shared/config/route-access';
import { cn } from '@/shared/utils/cn';
import { ThemeToggle } from './theme-toggle';

export function BottomTabs() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const permissions = useAuthPermissions();
  const user = useAuthUser();

  const visibleItems = NAV_ITEMS.filter((item) => canAccess(item.href, permissions, user?.role));
  const primary = visibleItems.filter((i) => i.mobile);
  const secondary = visibleItems.filter((i) => !i.mobile);

  return (
    <nav
      aria-label="Mobile navigation"
      data-testid="bottom-tabs"
      className="fixed inset-x-0 bottom-0 z-40 flex h-14 items-center justify-around border-t border-border bg-background md:hidden"
    >
      {primary.map((item) => {
        const Icon = item.icon;
        const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
        return (
          <Link
            key={item.key}
            href={item.href}
            className={cn(
              'flex flex-col items-center justify-center gap-0.5 px-2 py-1 text-[11px]',
              active ? 'font-medium text-foreground' : 'text-muted-foreground',
            )}
          >
            <Icon className="h-4 w-4" />
            <span>{item.label}</span>
          </Link>
        );
      })}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetTrigger asChild>
          <button
            type="button"
            className="flex flex-col items-center justify-center gap-0.5 px-2 py-1 text-[11px] text-muted-foreground"
          >
            <MoreHorizontal className="h-4 w-4" />
            <span>More</span>
          </button>
        </SheetTrigger>
        <SheetContent side="bottom">
          <SheetHeader>
            <SheetTitle>More</SheetTitle>
          </SheetHeader>
          <div className="mt-4 flex flex-col gap-2">
            {secondary.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-accent"
                >
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <div className="mt-2 flex items-center justify-between border-t border-border pt-3">
              <span className="text-sm text-muted-foreground">Theme</span>
              <ThemeToggle />
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </nav>
  );
}

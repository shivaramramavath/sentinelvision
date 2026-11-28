'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuthPermissions, useAuthUser } from '@/features/auth/stores/auth.store';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/shared/components/ui/command';
import { NAV_ITEMS } from '@/shared/config/nav';
import { canAccess } from '@/shared/config/route-access';
import { useUiStore } from '@/shared/stores/ui.store';

export function CommandPalette() {
  const router = useRouter();
  const open = useUiStore((s) => s.commandOpen);
  const setOpen = useUiStore((s) => s.setCommandOpen);
  const toggle = useUiStore((s) => s.toggleCommand);
  const permissions = useAuthPermissions();
  const user = useAuthUser();

  const visibleItems = NAV_ITEMS.filter((item) => canAccess(item.href, permissions, user?.role));
  const canCreateCase = canAccess('/cases/new', permissions, user?.role);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggle]);

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Type a command or search..." />
      <CommandList>
        <CommandEmpty className="py-6 text-center text-sm text-muted-foreground">
          No results found.
        </CommandEmpty>
        <CommandGroup heading="Navigate">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <CommandItem
                key={item.key}
                value={item.label}
                onSelect={() => {
                  setOpen(false);
                  router.push(item.href);
                }}
              >
                <Icon className="h-4 w-4 text-muted-foreground" />
                <span>{item.label}</span>
              </CommandItem>
            );
          })}
        </CommandGroup>
        {canCreateCase ? (
          <CommandGroup heading="Actions">
            <CommandItem
              value="New Case"
              onSelect={() => {
                setOpen(false);
                router.push('/cases/new');
              }}
            >
              <span>Open New Case</span>
            </CommandItem>
          </CommandGroup>
        ) : null}
      </CommandList>
    </CommandDialog>
  );
}

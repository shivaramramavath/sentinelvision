'use client';

import { Bell, Search } from 'lucide-react';
import Link from 'next/link';
import { Can } from '@/features/auth/components/can';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { ConnectionIndicator } from '@/features/realtime/components/connection-indicator';
import { Avatar, AvatarFallback } from '@/shared/components/ui/avatar';
import { Button } from '@/shared/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu';
import { useUiStore } from '@/shared/stores/ui.store';
import { Breadcrumbs } from './breadcrumbs';
import { ThemeToggle } from './theme-toggle';

function getInitials(name?: string | null): string {
  if (!name) return 'SV';
  const parts = name.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function Topbar() {
  const setCommandOpen = useUiStore((s) => s.setCommandOpen);
  const { user, isAuthenticated, logout } = useAuth();

  return (
    <header className="flex h-12 items-center justify-between border-b border-border bg-background px-4">
      <Breadcrumbs />
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          className="hidden md:inline-flex items-center gap-2 text-muted-foreground"
          onClick={() => setCommandOpen(true)}
        >
          <Search className="h-3.5 w-3.5" />
          <span>Search</span>
          <kbd className="rounded border border-border px-1.5 py-0.5 text-[10px]">⌘K</kbd>
        </Button>
        <Can permission="alerts:read">
          <Button variant="ghost" size="icon" asChild aria-label="Alerts">
            <Link href="/alerts">
              <Bell className="h-4 w-4" />
            </Link>
          </Button>
        </Can>
        <ConnectionIndicator />
        <div className="hidden md:block">
          <ThemeToggle />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Account menu" className="rounded-full">
              <Avatar className="h-7 w-7">
                <AvatarFallback>{getInitials(user?.name)}</AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {user ? (
              <>
                <div className="px-2 py-1.5">
                  <div className="flex flex-col space-y-0.5">
                    <p className="text-sm font-medium leading-none">{user.name}</p>
                    <p className="text-xs text-muted-foreground">{user.email}</p>
                  </div>
                </div>
                <DropdownMenuSeparator />
              </>
            ) : null}
            <DropdownMenuItem asChild>
              <Link href="/profile">Profile</Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {isAuthenticated ? (
              <DropdownMenuItem
                onSelect={() => {
                  void logout();
                }}
              >
                Sign out
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem asChild>
                <Link href="/login">Sign in</Link>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

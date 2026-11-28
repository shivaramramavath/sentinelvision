'use client';

import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/shared/components/ui/button';
import { getHomeRouteForRole } from '@/shared/config/route-access';
import { useAuthUser } from '../stores/auth.store';

export function ForbiddenView() {
  const user = useAuthUser();
  const homeHref = getHomeRouteForRole(user?.role);

  return (
    <div className="mx-auto flex min-h-[360px] max-w-[460px] flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground">
        <ShieldAlert className="h-5 w-5" aria-hidden="true" />
      </div>
      <h1 className="text-xl font-semibold tracking-tight text-foreground">
        You do not have access to this page
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Your current role does not have permission to view this section.
      </p>
      <div className="mt-6">
        <Button asChild className="h-10 bg-black text-white hover:bg-black/90">
          <Link href={homeHref}>Go to your home page</Link>
        </Button>
      </div>
    </div>
  );
}

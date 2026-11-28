'use client';

import { Button } from '@/shared/components/ui/button';

export function OAuthButtons({ disabled }: { disabled?: boolean }) {
  return (
    <div className="space-y-2.5">
      <Button
        type="button"
        variant="outline"
        className="h-10 w-full justify-center"
        disabled={disabled}
        asChild
      >
        <a href="/api/v1/auth/google">Continue with Google</a>
      </Button>
      <Button
        type="button"
        variant="outline"
        className="h-10 w-full justify-center"
        disabled={disabled}
        asChild
      >
        <a href="/api/v1/auth/github">Continue with GitHub</a>
      </Button>
    </div>
  );
}

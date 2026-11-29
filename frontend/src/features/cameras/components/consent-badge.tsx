'use client';

import { Badge } from '@/shared/components/ui/badge';
import type { ConsentState } from '@/features/consent/types/consent.types';

export function ConsentBadge({
  state,
  daysRemaining,
}: {
  state: ConsentState;
  daysRemaining?: number;
}) {
  if (state === 'valid') {
    return <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">Valid</Badge>;
  }
  if (state === 'expiring') {
    return (
      <Badge className="bg-amber-500 text-white hover:bg-amber-500">
        Expiring{daysRemaining !== undefined ? ` in ${daysRemaining}d` : ''}
      </Badge>
    );
  }
  if (state === 'expired') {
    return <Badge variant="destructive">Expired</Badge>;
  }
  if (state === 'revoked') {
    return <Badge variant="destructive">Revoked</Badge>;
  }
  return <Badge variant="outline">Missing</Badge>;
}

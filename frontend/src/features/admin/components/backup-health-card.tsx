'use client';

import { Badge } from '@/shared/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';

export function BackupHealthCard({
  lastBackupAt,
  lastDrillDate,
  rpoMinutes = 60,
}: {
  lastBackupAt?: string | null;
  lastDrillDate?: string | null;
  rpoMinutes?: number;
}) {
  const ageMin = lastBackupAt
    ? Math.max(0, Math.round((Date.now() - Date.parse(lastBackupAt)) / 60_000))
    : null;
  const stale = ageMin === null || ageMin > rpoMinutes;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm">Backups & Disaster Recovery</CardTitle>
        <Badge variant={stale ? 'destructive' : 'secondary'}>
          {stale ? 'Backup > RPO' : 'Within RPO'}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-1 text-xs text-muted-foreground">
        <p>
          Last backup:{' '}
          <span className="font-medium text-foreground">
            {ageMin !== null ? `${ageMin} minutes ago` : 'Not configured'}
          </span>
        </p>
        <p>
          Last restore drill:{' '}
          <span className="font-medium text-foreground">
            {lastDrillDate ?? 'Pending scratch drill'}
          </span>
        </p>
      </CardContent>
    </Card>
  );
}

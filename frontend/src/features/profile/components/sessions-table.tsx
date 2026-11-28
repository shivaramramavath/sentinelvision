'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { authService } from '@/features/auth/api/auth.api';
import type { SessionItem } from '@/features/auth/types/auth.types';
import { mapAuthErrorMessage } from '@/features/auth/utils/error-messages';
import { ConfirmDialog } from '@/shared/components/feedback/confirm-dialog';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/shared/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.max(0, Math.floor(diffMs / 60_000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function SessionsTable() {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const loadSessions = useCallback(async () => {
    try {
      const list = await authService.listSessions();
      setSessions(list);
    } catch (error) {
      toast.error(mapAuthErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  async function handleRevoke(sid: string) {
    try {
      await authService.revokeSession(sid);
      setSessions((prev) => prev.filter((s) => s.sid !== sid));
      toast.success('Session revoked');
    } catch (error) {
      toast.error(mapAuthErrorMessage(error));
    }
  }

  async function handleRevokeOthers() {
    try {
      await authService.revokeOtherSessions();
      setSessions((prev) => prev.filter((s) => s.current));
      setConfirmOpen(false);
      toast.success('Other sessions were signed out');
    } catch (error) {
      toast.error(mapAuthErrorMessage(error));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sessions</CardTitle>
        <CardDescription>Active devices currently signed in to your account.</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading active sessions...</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Device</TableHead>
                <TableHead>IP</TableHead>
                <TableHead>Last used</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions.map((session) => (
                <TableRow key={session.sid}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      <span>{session.deviceLabel || 'Unknown device'}</span>
                      {session.current ? <Badge variant="secondary">This device</Badge> : null}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {session.ip || '—'}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatRelativeTime(session.lastUsedAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={session.current}
                      onClick={() => void handleRevoke(session.sid)}
                    >
                      Revoke
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
      <CardFooter className="border-t border-border pt-4">
        <Button
          type="button"
          variant="outline"
          disabled={sessions.filter((s) => !s.current).length === 0}
          onClick={() => setConfirmOpen(true)}
        >
          Sign out other devices
        </Button>
      </CardFooter>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Sign out other devices?"
        description="All other active sessions will be revoked immediately."
        confirmLabel="Sign out others"
        variant="destructive"
        onConfirm={() => {
          void handleRevokeOthers();
        }}
      />
    </Card>
  );
}

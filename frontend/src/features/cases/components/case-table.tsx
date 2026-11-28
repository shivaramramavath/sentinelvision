'use client';

import { useRouter } from 'next/navigation';
import { Card, CardContent } from '@/shared/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';
import type { CaseDto } from '../types/case.types';
import { PriorityBadge } from './priority-badge';
import { StatusBadge } from './status-badge';

interface CaseTableProps {
  cases: CaseDto[];
}

export function CaseTable({ cases }: CaseTableProps) {
  const router = useRouter();

  if (cases.length === 0) {
    return (
      <div className="rounded-lg border border-border p-10 text-center text-sm text-muted-foreground">
        No cases found.
      </div>
    );
  }

  return (
    <>
      {/* Desktop table */}
      <div className="hidden rounded-lg border border-border md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Number</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Last seen</TableHead>
              <TableHead>Updated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cases.map((c) => (
              <TableRow
                key={c.id}
                className="cursor-pointer hover:bg-muted/50"
                onClick={() => router.push(`/cases/${c.id}/overview`)}
              >
                <TableCell className="font-mono text-xs">{c.caseNumber}</TableCell>
                <TableCell className="font-medium">{c.personName}</TableCell>
                <TableCell>
                  <PriorityBadge priority={c.priority} />
                </TableCell>
                <TableCell>
                  <StatusBadge status={c.status} />
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {c.lastSeen?.placeText ?? '—'}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground tabular-nums">
                  {new Date(c.updatedAt).toLocaleString()}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Mobile cards */}
      <div className="grid gap-3 md:hidden">
        {cases.map((c) => (
          <Card
            key={c.id}
            className="cursor-pointer transition-colors hover:bg-muted/40"
            onClick={() => router.push(`/cases/${c.id}/overview`)}
          >
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0 space-y-1">
                <p className="truncate font-medium">{c.personName}</p>
                <p className="font-mono text-xs text-muted-foreground">{c.caseNumber}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <PriorityBadge priority={c.priority} />
                <StatusBadge status={c.status} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}

'use client';

import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Can } from '@/features/auth/components/can';
import { Button } from '@/shared/components/ui/button';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { useCases } from '../hooks/use-cases';
import type { CaseDto, CasePriority, CaseStatus } from '../types/case.types';
import { CaseFilters } from './case-filters';
import { CaseTable } from './case-table';

export function CasesListWorkspace() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'all' | CaseStatus>('all');
  const [priority, setPriority] = useState<'all' | CasePriority>('all');
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [accumulated, setAccumulated] = useState<CaseDto[]>([]);

  const { data, isLoading } = useCases({
    q: search.trim() || undefined,
    status: status === 'all' ? undefined : status,
    priority: priority === 'all' ? undefined : priority,
    cursor,
    limit: 25,
  });

  useEffect(() => {
    setCursor(undefined);
    setAccumulated([]);
  }, [search, status, priority]);

  useEffect(() => {
    if (!data) return;
    if (!cursor) {
      setAccumulated(data.items);
    } else {
      setAccumulated((prev) => {
        const seen = new Set(prev.map((c) => c.id));
        return [...prev, ...data.items.filter((c) => !seen.has(c.id))];
      });
    }
  }, [data, cursor]);

  const rows = cursor ? accumulated : (data?.items ?? []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1">
          <CaseFilters
            search={search}
            status={status}
            priority={priority}
            onSearchChange={setSearch}
            onStatusChange={setStatus}
            onPriorityChange={setPriority}
          />
        </div>
        <Can permission="cases:write">
          <Button asChild size="sm">
            <Link href="/cases/new">
              <Plus className="mr-1.5 h-4 w-4" />
              New case
            </Link>
          </Button>
        </Can>
      </div>

      {isLoading && !cursor ? (
        <div className="space-y-2">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : (
        <CaseTable cases={rows} />
      )}

      {data?.nextCursor && (
        <div className="flex justify-center pt-2">
          <Button variant="outline" size="sm" onClick={() => setCursor(data.nextCursor!)}>
            Load more
          </Button>
        </div>
      )}
    </div>
  );
}

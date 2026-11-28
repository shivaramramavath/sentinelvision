'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/shared/utils/cn';

const TABS = [
  { slug: 'overview', label: 'Overview' },
  { slug: 'references', label: 'References' },
  { slug: 'sightings', label: 'Sightings' },
  { slug: 'journey', label: 'Journey' },
  { slug: 'activity', label: 'Activity' },
] as const;

export function CaseTabs({ caseId }: { caseId: string }) {
  const pathname = usePathname();

  return (
    <nav className="flex gap-1 border-b border-border" aria-label="Case sections">
      {TABS.map((tab) => {
        const href = `/cases/${caseId}/${tab.slug}`;
        const active = pathname === href;
        return (
          <Link
            key={tab.slug}
            href={href}
            className={cn(
              'border-b-2 px-3 py-2 text-sm font-medium transition-colors',
              active
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

export interface GenerateSegmentOptions {
  targetDir: string;
  isSlot: boolean;
  force?: boolean;
}

const LOADING_TEMPLATE = `import { PageSkeleton } from '@/shared/components/feedback/skeletons';

export default function Loading() {
  return <PageSkeleton />;
}
`;

const SLOT_LOADING_TEMPLATE = `import { TableSkeleton } from '@/shared/components/feedback/skeletons';

export default function SlotLoading() {
  return <TableSkeleton rows={5} columns={3} />;
}
`;

const ERROR_TEMPLATE = `'use client';

import { SegmentError, type SegmentErrorProps } from '@/shared/components/feedback/segment-error';

export default function ErrorBoundary({ error, reset }: SegmentErrorProps) {
  return <SegmentError error={error} reset={reset} />;
}
`;

const NOT_FOUND_TEMPLATE = `import { NotFoundView } from '@/shared/components/feedback/not-found-view';

export default function NotFound() {
  return <NotFoundView />;
}
`;

const DEFAULT_TEMPLATE = `export default function Default() {
  return null;
}
`;

export function generateSegmentFiles({
  targetDir,
  isSlot,
  force = false,
}: GenerateSegmentOptions): string[] {
  const absDir = resolve(targetDir);
  mkdirSync(absDir, { recursive: true });

  const files: Record<string, string> = isSlot
    ? {
        'loading.tsx': SLOT_LOADING_TEMPLATE,
        'error.tsx': ERROR_TEMPLATE,
        'default.tsx': DEFAULT_TEMPLATE,
      }
    : {
        'loading.tsx': LOADING_TEMPLATE,
        'error.tsx': ERROR_TEMPLATE,
        'not-found.tsx': NOT_FOUND_TEMPLATE,
      };

  const created: string[] = [];
  for (const [filename, content] of Object.entries(files)) {
    const filePath = resolve(absDir, filename);
    if (!existsSync(filePath) || force) {
      writeFileSync(filePath, content, 'utf8');
      created.push(filePath);
    }
  }
  return created;
}

function main() {
  const args = process.argv.slice(2);
  const pathArg = args.find((a) => !a.startsWith('--'));
  if (!pathArg) {
    console.error('Usage: new-segment.ts <path> [--slot] [--force]');
    process.exit(1);
  }
  const isSlot = args.includes('--slot');
  const force = args.includes('--force');
  const created = generateSegmentFiles({ targetDir: pathArg, isSlot, force });
  console.log(`Generated ${created.length} file(s) in ${pathArg}`);
}

const isDirectRun = process.argv[1] && resolve(process.argv[1]).endsWith('new-segment.ts');
if (isDirectRun) {
  main();
}

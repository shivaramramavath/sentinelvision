import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { generateSegmentFiles } from '../../scripts/new-segment';

describe('new-segment generator', () => {
  it('creates loading, error, and not-found for standard segments', () => {
    const dir = mkdtempSync(join(tmpdir(), 'sv-seg-'));
    try {
      const created = generateSegmentFiles({ targetDir: dir, isSlot: false });
      expect(created.length).toBe(3);
      expect(existsSync(join(dir, 'loading.tsx'))).toBe(true);
      expect(existsSync(join(dir, 'error.tsx'))).toBe(true);
      expect(existsSync(join(dir, 'not-found.tsx'))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('creates loading, error, and default for --slot segments', () => {
    const dir = mkdtempSync(join(tmpdir(), 'sv-slot-'));
    try {
      const created = generateSegmentFiles({ targetDir: dir, isSlot: true });
      expect(created.length).toBe(3);
      expect(existsSync(join(dir, 'loading.tsx'))).toBe(true);
      expect(existsSync(join(dir, 'error.tsx'))).toBe(true);
      expect(existsSync(join(dir, 'default.tsx'))).toBe(true);
      expect(existsSync(join(dir, 'not-found.tsx'))).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

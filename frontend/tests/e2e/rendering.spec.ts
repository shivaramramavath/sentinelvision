import { expect, test } from '@playwright/test';

test.describe('Rendering Foundation', () => {
  test('isolates @system slot errors without breaking /admin/system layout', async ({ page }) => {
    await page.goto('/admin/system');

    // Parent layout and main page content must always render
    await expect(page.getByRole('heading', { name: 'System Administration' })).toBeVisible();
    await expect(page.getByText('Platform Overview')).toBeVisible();

    const slot = page.getByTestId('system-status-slot');
    const slotError = page.getByRole('heading', {
      name: 'Readiness probes unavailable',
    });

    if (process.env.E2E_LIVE_API === '1') {
      await expect(slot).toBeVisible();
      await expect(slot.getByText(/redis/i)).toBeVisible();
    } else {
      // Either live slot or isolated error boundary with Retry must be visible
      const hasSlot = await slot.isVisible().catch(() => false);
      if (!hasSlot) {
        await expect(slotError).toBeVisible();
        await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
      }
    }
  });

  test('has zero unexpected layout shift on shell load', async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __cls: number }).__cls = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const shift = entry as PerformanceEntry & {
            hadRecentInput?: boolean;
            value?: number;
          };
          if (!shift.hadRecentInput && typeof shift.value === 'number') {
            (window as unknown as { __cls: number }).__cls += shift.value;
          }
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });

    await page.goto('/admin/system');
    await expect(page.getByRole('heading', { name: 'System Administration' })).toBeVisible();

    const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
    expect(cls).toBeLessThan(0.1);
  });
});

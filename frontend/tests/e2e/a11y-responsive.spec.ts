import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const ROUTES = ['/', '/cases', '/cameras', '/alerts', '/review', '/search'];

test.describe('Phase 50: Accessibility & Responsive QA', () => {
  for (const route of ROUTES) {
    test(`axe accessibility check on ${route}`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      const seriousOrCritical = results.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical',
      );
      expect(seriousOrCritical).toEqual([]);
    });
  }

  test('no horizontal overflow at 360px, 768px, and 1280px', async ({ page }) => {
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/cases', { waitUntil: 'domcontentloaded' });
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(hasOverflow).toBe(false);
    }
  });
});

import { expect, test } from '@playwright/test';

const STUB_ROUTES = [
  '/',
  '/cases',
  '/search',
  '/review',
  '/cameras',
  '/alerts',
  '/evidence',
  '/admin/system',
  '/profile',
  '/login',
  '/register',
  '/mobile/stream',
  '/privacy',
];

test.describe('SentinelVision Web Shell', () => {
  test('navigates across stub routes without runtime errors', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    for (const route of STUB_ROUTES) {
      const response = await page.goto(route);
      expect(response?.status()).toBeLessThan(400);
      await expect(page.locator('body')).toBeVisible();
    }

    expect(pageErrors).toEqual([]);
  });

  test('toggles light and dark theme', async ({ page }, testInfo) => {
    await page.goto('/');
    if (testInfo.project.name === 'mobile') {
      await expect(page.getByTestId('theme-toggle')).toBeHidden();
      return;
    }

    const html = page.locator('html');
    const toggle = page.getByTestId('theme-toggle');
    await expect(toggle).toBeVisible();

    await toggle.click();
    await page.getByRole('menuitem', { name: 'Dark' }).click();
    await expect(html).toHaveClass(/dark/);

    await toggle.click();
    await page.getByRole('menuitem', { name: 'Light' }).click();
    await expect(html).not.toHaveClass(/dark/);
  });

  test('renders responsive navigation for desktop and mobile', async ({ page }, testInfo) => {
    await page.goto('/');
    if (testInfo.project.name === 'mobile') {
      const bottomNav = page.locator('nav[aria-label="Mobile navigation"]');
      await expect(bottomNav).toBeVisible();
    } else {
      const sidebar = page.locator('aside');
      await expect(sidebar).toBeVisible();
    }
  });
});

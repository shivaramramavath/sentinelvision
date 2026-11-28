import { expect, test } from '@playwright/test';

test.describe('Mobile Resilience & PWA Shell', () => {
  test('serves manifest.webmanifest and static-only service worker', async ({ request }) => {
    const manifestRes = await request.get('/manifest.webmanifest');
    expect(manifestRes.status()).toBe(200);
    const manifest = (await manifestRes.json()) as {
      start_url: string;
      display: string;
    };
    expect(manifest.start_url).toBe('/mobile/stream');
    expect(manifest.display).toBe('standalone');

    const swRes = await request.get('/sw.js');
    expect(swRes.status()).toBe(200);
    const swText = await swRes.text();
    expect(swText).toContain("url.pathname.startsWith('/api/')");
    expect(swText).toContain("req.headers.has('authorization')");
  });

  test('renders mobile login and registration shells cleanly in mobile viewport', async ({
    page,
  }) => {
    await page.goto('/mobile/login');
    await expect(page.getByRole('heading', { name: 'Operator sign in' })).toBeVisible();

    await page.getByRole('link', { name: 'Create account' }).click();
    await expect(page).toHaveURL('/mobile/register');
    await expect(page.getByRole('heading', { name: 'Operator registration' })).toBeVisible();
  });
});

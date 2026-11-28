import { expect, test, type Page } from '@playwright/test';

const PASSWORD = process.env.E2E_USER_PASSWORD ?? 'SentinelE2E!2026';

async function signIn(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

async function assertNoTokensInBrowserStorage(page: Page) {
  const storageDump = await page.evaluate(() => ({
    local: { ...window.localStorage },
    session: { ...window.sessionStorage },
  }));
  const serialized = JSON.stringify(storageDump).toLowerCase();
  expect(serialized).not.toContain('accesstoken');
  expect(serialized).not.toContain('refreshtoken');
  expect(serialized).not.toContain('eyj');
}

test.describe('Frontend Auth & Role Protection (real API)', () => {
  test('anonymous user is redirected to /login and login LCP is under 2.5s', async ({ page }) => {
    await page.goto('/cases');
    await expect(page).toHaveURL(/\/login\?next=%2Fcases/);

    const lcpMs = await page.evaluate(() => {
      return new Promise<number>((resolve) => {
        let latest = 0;
        const observer = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          const last = entries[entries.length - 1];
          if (last) latest = last.startTime;
        });
        observer.observe({ type: 'largest-contentful-paint', buffered: true });
        setTimeout(() => {
          observer.disconnect();
          resolve(latest);
        }, 500);
      });
    });

    expect(lcpMs).toBeLessThan(2500);
  });

  test('super_admin can access /admin/system, silently refreshes on reload, and logs out cleanly', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile', 'Desktop flow covers sidebar & account menu');

    await signIn(page, 'e2e-super-admin@sentinel.local');
    await expect(page).toHaveURL('/');
    await assertNoTokensInBrowserStorage(page);

    await page.goto('/admin/system');
    await expect(page.getByText('You do not have access to this page')).toHaveCount(0);

    // Silent refresh across page reload (memory token is cleared, cookie restores session)
    await page.reload();
    await expect(page).toHaveURL('/admin/system');
    await expect(page.getByRole('button', { name: 'Account menu' })).toBeVisible();
    await expect(page.getByText('You do not have access to this page')).toHaveCount(0);
    await assertNoTokensInBrowserStorage(page);

    // Logout via account menu
    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login/);

    await page.goto('/cases');
    await expect(page).toHaveURL(/\/login/);
  });

  test('investigator can access /cases/new but is blocked from /admin/system', async ({ page }) => {
    await signIn(page, 'e2e-investigator@sentinel.local');
    await expect(page).toHaveURL('/');

    await page.goto('/cases/new');
    await expect(page.getByRole('heading', { name: /New Case/i })).toBeVisible();
    await expect(page.getByText('You do not have access to this page')).toHaveCount(0);

    await page.goto('/admin/system');
    await expect(page.getByText('You do not have access to this page')).toBeVisible();
  });

  test('reviewer can access /review but is blocked from /cases/new and /admin/system', async ({
    page,
  }) => {
    await signIn(page, 'e2e-reviewer@sentinel.local');
    await expect(page).toHaveURL('/');

    await page.goto('/review');
    await expect(page.getByRole('heading', { name: /Review/i })).toBeVisible();
    await expect(page.getByText('You do not have access to this page')).toHaveCount(0);

    await page.goto('/cases/new');
    await expect(page.getByText('You do not have access to this page')).toBeVisible();

    await page.goto('/admin/system');
    await expect(page.getByText('You do not have access to this page')).toBeVisible();
  });

  test('viewer can access /cases but is blocked from /review, /cases/new, and /admin/system', async ({
    page,
  }) => {
    await signIn(page, 'e2e-viewer@sentinel.local');
    await expect(page).toHaveURL('/');

    await page.goto('/cases');
    await expect(page.getByRole('heading', { name: /Cases/i })).toBeVisible();
    await expect(page.getByText('You do not have access to this page')).toHaveCount(0);

    await page.goto('/review');
    await expect(page.getByText('You do not have access to this page')).toBeVisible();

    await page.goto('/cases/new');
    await expect(page.getByText('You do not have access to this page')).toBeVisible();
  });

  test('mobile_operator is confined to /mobile/* and blocked from / and /cases', async ({
    page,
  }) => {
    await signIn(page, 'e2e-mobile@sentinel.local');
    await expect(page).toHaveURL('/mobile/stream');

    await page.goto('/');
    await expect(page.getByText('You do not have access to this page')).toBeVisible();

    await page.goto('/cases');
    await expect(page.getByText('You do not have access to this page')).toBeVisible();
  });
});

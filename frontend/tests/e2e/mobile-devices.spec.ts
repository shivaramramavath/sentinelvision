import { expect, test } from '@playwright/test';

const PASSWORD = process.env.E2E_USER_PASSWORD ?? 'SentinelE2E!2026';

test.describe('Mobile Operator Device Request & Admin Approval (real API)', () => {
  test('mobile operator requests device, admin approves in /cameras Devices tab, and status flips to Approved', async ({
    browser,
  }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile', 'Orchestrated desktop+mobile flow');

    const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mobilePage = await mobileContext.newPage();

    await mobilePage.goto('/mobile/login');
    await mobilePage.getByLabel('Email').fill('e2e-mobile@sentinel.local');
    await mobilePage.getByLabel('Password').fill(PASSWORD);
    await mobilePage.getByRole('button', { name: 'Sign in' }).click();
    await expect(mobilePage).toHaveURL('/mobile/device');

    const deviceName = `E2E Mobile ${Date.now()}`;
    await mobilePage.getByLabel('Device name').fill(deviceName);
    await mobilePage.getByRole('button', { name: 'Request approval' }).click();
    await expect(mobilePage.getByRole('heading', { name: 'Pending' })).toBeVisible();
    await expect(mobilePage.getByText('An administrator must approve this device.')).toBeVisible();

    const adminContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const adminPage = await adminContext.newPage();

    await adminPage.goto('/login');
    await adminPage.getByLabel('Email').fill('e2e-super-admin@sentinel.local');
    await adminPage.getByLabel('Password').fill(PASSWORD);
    await adminPage.getByRole('button', { name: 'Sign in' }).click();
    await expect(adminPage).toHaveURL('/');

    await adminPage.goto('/cameras');
    await adminPage.getByRole('tab', { name: 'Devices' }).click();
    await expect(adminPage.getByRole('cell', { name: deviceName })).toBeVisible();

    const row = adminPage.locator('tr', { hasText: deviceName });
    await row.getByRole('button', { name: 'Approve' }).click();
    await adminPage.getByRole('button', { name: 'Approve' }).last().click();
    await expect(adminPage.getByText(`Approved ${deviceName}`)).toBeVisible();

    // Mobile device status card polls every 5s and flips to Approved
    await expect(mobilePage.getByRole('heading', { name: 'Approved' })).toBeVisible({
      timeout: 10_000,
    });
    await expect(mobilePage.getByRole('link', { name: 'Start streaming' })).toBeVisible();

    await mobileContext.close();
    await adminContext.close();
  });
});

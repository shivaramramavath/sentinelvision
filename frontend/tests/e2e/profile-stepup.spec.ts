import { expect, test } from '@playwright/test';

const PASSWORD = process.env.E2E_USER_PASSWORD ?? 'SentinelE2E!2026';

test.describe('Profile & Step-Up Dialog E2E (real API)', () => {
  test('updates profile, opens StepUpDialog on password change, retries after confirm, and shows sessions', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile', 'Desktop profile flow');

    await page.goto('/login');
    await page.getByLabel('Email').fill('e2e-investigator@sentinel.local');
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL('/');

    await page.goto('/profile');
    await expect(page.getByRole('heading', { name: 'Profile' })).toBeVisible();
    await expect(page.getByText('This device')).toBeVisible();

    // Update display name
    const nameInput = page.getByLabel('Name');
    await nameInput.fill('E2E Investigator Updated');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Profile updated')).toBeVisible();

    // Attempt password change -> triggers StepUpDialog
    await page.getByLabel('Current password').fill(PASSWORD);
    await page.getByLabel('New password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Update password' }).click();

    await expect(page.getByRole('heading', { name: 'Confirm it is you' })).toBeVisible();

    // Confirm with password inside StepUpDialog -> replays POST /users/me/password
    await page.locator('#step-up-password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Confirm' }).click();

    await expect(page.getByText('Other sessions were signed out')).toBeVisible();
  });
});

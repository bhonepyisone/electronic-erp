import { test, expect } from '@playwright/test';

test.describe('Customer Portal', () => {
  test('portal shows full customer profile fields', async ({ page }) => {
    const email = process.env.E2E_CUSTOMER_EMAIL;
    const password = process.env.E2E_CUSTOMER_PASSWORD;

    if (!email || !password) {
      test.skip(true, 'Missing E2E customer credentials. Set E2E_CUSTOMER_EMAIL and E2E_CUSTOMER_PASSWORD.');
      return;
    }

    page.on('dialog', async (dialog) => {
      await dialog.accept();
    });

    await page.goto('/login');
    await page.getByPlaceholder('Enter username or email').fill(email);
    await page.getByPlaceholder('Enter password').fill(password);
    await page.getByRole('button', { name: /sign in/i }).click();

    await page.waitForURL(/\/portal/, { timeout: 20000 });

    await expect(page.getByRole('heading', { name: 'My Profile' })).toBeVisible({ timeout: 20000 });

    await expect(page.getByText('Full Name')).toBeVisible();
    await expect(page.getByText('Customer Type')).toBeVisible();
    await expect(page.getByText('Tags')).toBeVisible();
    await expect(page.getByText('System ID')).toBeVisible();
    await expect(page.getByText('Email')).toBeVisible();
    await expect(page.getByText('Password')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Reset' })).toBeVisible();
    await expect(page.getByText('Phone')).toBeVisible();
    await expect(page.getByText('Address')).toBeVisible();
    await expect(page.getByText('Status')).toBeVisible();

    await expect(page.getByRole('heading', { name: 'Financial Snapshot' })).toBeVisible();
    await expect(page.getByText('Credit Limit')).toBeVisible();
    await expect(page.getByText('Current Balance')).toBeVisible();
    await expect(page.getByText('Current Points')).toBeVisible();
    await expect(page.getByText('Current Tier')).toBeVisible();

    await expect(page.getByRole('heading', { name: 'Buying History' })).toBeVisible();
    await expect(page.getByText('Total Orders')).toBeVisible();
    await expect(page.getByText('Total Spent')).toBeVisible();
    await expect(page.getByText('Last Order')).toBeVisible();

    await expect(page.getByRole('heading', { name: 'Banking Info' })).toBeVisible();
  });
});

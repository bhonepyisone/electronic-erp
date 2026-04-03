import { test, expect } from '@playwright/test';

test('customer end-to-end flow (CRM → Profile → POS, plus Customer Management)', async ({ page }) => {
  const email = process.env.E2E_ADMIN_EMAIL;
  const password = process.env.E2E_ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error('Missing E2E admin credentials. Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD.');
  }

  const uniqueId = Date.now();
  const customerName = `E2E Customer ${uniqueId}`;
  const customerEmail = `e2e.customer.${uniqueId}@example.com`;

  await page.goto('/login');
  await page.getByPlaceholder('Enter username or email').fill(email);
  await page.getByPlaceholder('Enter password').fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();

  // If 2FA is enabled, stop with a clear message.
  const twoFactorPrompt = page.getByText(/two[- ]?factor|verification code|authenticator/i);
  if (await twoFactorPrompt.isVisible({ timeout: 3000 }).catch(() => false)) {
    throw new Error('2FA is enabled for this account. Provide a test account without 2FA or share a test 2FA flow.');
  }

  await page.waitForURL(/\/erp\/dashboard/, { timeout: 20000 });

  // CRM: create a customer
  await page.goto('/erp/crm');
  await expect(page.getByText('Filter Customers')).toBeVisible({ timeout: 20000 });

  const addCustomerButton = page.getByRole('button', { name: 'Add Customer' });
  await expect(addCustomerButton).toBeVisible({ timeout: 20000 });

  await addCustomerButton.click();
  await page.locator('input[name="name"]').fill(customerName);

  await page.getByRole('button', { name: 'Contact' }).click();
  await page.locator('input[name="email"]').fill(customerEmail);
  await page.locator('input[name="phone"]').fill('0000000000');
  await page.locator('textarea[name="address"]').fill('E2E test address');

  await page.getByRole('button', { name: 'Save Profile' }).click();
  await expect(page.getByRole('button', { name: customerName })).toBeVisible({ timeout: 15000 });

  const targetCustomerName = customerName;

  // Customer profile modal
  await page.getByRole('button', { name: targetCustomerName }).click();
  await expect(page.getByRole('heading', { name: targetCustomerName })).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('button', { name: /Create New Sale/i })).toBeVisible();

  // Create sale → POS and verify customer preselected
  await page.getByRole('button', { name: /Create New Sale/i }).click();
  await page.waitForURL(/\/erp\/pos/, { timeout: 20000 });
  await expect(page.getByPlaceholder('Customers')).toHaveValue(targetCustomerName);

  // Customer Management (approval UI)
  await page.goto('/erp/userManagement');
  await page.getByRole('button', { name: 'Customers' }).click();
  await expect(page.getByText('Customer Portal Management')).toBeVisible();
});

/**
 * Minimal smoke tests that do not require authenticated sessions.
 * These verify routing and page shell availability.
 */

import { test, expect } from '@playwright/test';

test.describe('Public Routes', () => {
  test('public store loads', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/JM505/i);
    await expect(page.getByText(/No Products Available|Current Inventory/i)).toBeVisible();
  });

  test('login page loads', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByText('Sign in to your account', { exact: false })).toBeVisible();
    await expect(page.getByPlaceholder('Enter username or email')).toBeVisible();
    await expect(page.getByPlaceholder('Enter password')).toBeVisible();
  });

  test('customer registration page loads', async ({ page }) => {
    await page.goto('/register');
    await expect(page.getByText('Customer Registration', { exact: false })).toBeVisible();
  });
});

test.describe('Protected Routes Redirect', () => {
  test('ERP dashboard redirects to login when unauthenticated', async ({ page }) => {
    await page.goto('/erp/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });

  test('ERP POS redirects to login when unauthenticated', async ({ page }) => {
    await page.goto('/erp/pos');
    await expect(page).toHaveURL(/\/login/);
  });

  test('customer portal redirects to login when unauthenticated', async ({ page }) => {
    await page.goto('/portal');
    await expect(page).toHaveURL(/\/login/);
  });
});

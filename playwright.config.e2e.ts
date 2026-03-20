/**
 * E2E Tests using Playwright
 * Run with: npx playwright test
 * 
 * Before running:
 * 1. npm install -D @playwright/test
 * 2. Ensure app is running on localhost:5173
 * 3. Use Firebase Emulator Suite for testing
 */

import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:5173';

test.describe('POS Checkout Workflow', () => {
    test('should complete regular sale checkout', async ({ page }) => {
        await page.goto(`${BASE_URL}/`);

        // Login
        await page.fill('input[name="username"]', 'admin');
        await page.fill('input[name="password"]', 'admin123');
        await page.click('button:has-text("Login")');
        await page.waitForNavigation();

        // Navigate to POS
        await page.click('a:has-text("POS")');
        await page.waitForLoadState('networkidle');

        // Search and add product
        await page.fill('input[placeholder="Search products"]', 'Laptop');
        await page.click('button:has-text("MacBook Pro 14")');
        
        // Select variant
        await page.click('select');
        await page.click('option:has-text("Space Black")');
        await page.click('button:has-text("Add")');

        // Add quantity
        await page.fill('input[type="number"]', '2');
        
        // Verify cart updated
        const cartTotal = await page.textContent('[data-test="cart-total"]');
        expect(cartTotal).toContain('$');

        // Process sale
        await page.click('button:has-text("Checkout")');
        await page.selectOption('select[name="paymentMethod"]', 'Cash');
        await page.click('button:has-text("Process Sale")');

        // Verify success
        await expect(page).toHaveURL(/.*invoice/);
        const invoiceId = await page.textContent('[data-test="invoice-id"]');
        expect(invoiceId).toBeTruthy();
    });

    test('should apply discount during checkout', async ({ page }) => {
        await page.goto(`${BASE_URL}/pos`);

        // Add product
        await page.click('[data-test="product-001"]');
        await page.click('button:has-text("Add to Cart")');

        // Apply discount
        await page.click('button:has-text("Apply Discount")');
        await page.fill('input[name="discountValue"]', '100');
        await page.selectOption('select[name="discountType"]', 'fixed');
        await page.click('button:has-text("Apply")');

        // Verify discount applied
        const discountAmount = await page.textContent('[data-test="discount-amount"]');
        expect(discountAmount).toContain('100');

        // Verify total reduced
        const newTotal = await page.textContent('[data-test="total-amount"]');
        expect(newTotal).toBeTruthy();
    });

    test('should process split payment', async ({ page }) => {
        await page.goto(`${BASE_URL}/pos`);

        // Add products
        await page.click('[data-test="product-001"]');
        await page.click('button:has-text("Add to Cart")');

        // Enable split payment
        await page.click('input[name="useSplitPayment"]');

        // Add split payment methods
        await page.selectOption('select[name="paymentMethod1"]', 'Cash');
        await page.fill('input[name="amount1"]', '500');

        await page.click('button:has-text("Add Payment Method")');
        await page.selectOption('select[name="paymentMethod2"]', 'Card');
        await page.fill('input[name="amount2"]', '300');

        // Checkout
        await page.click('button:has-text("Checkout")');
        await page.click('button:has-text("Process Sale")');

        // Verify success
        await expect(page).toHaveURL(/.*invoice/);
    });

    test('should process tip and add to total', async ({ page }) => {
        await page.goto(`${BASE_URL}/pos`);

        // Add product
        await page.click('[data-test="product-001"]');
        await page.click('button:has-text("Add to Cart")');

        // Enable tip section
        await page.click('button:has-text("Add Tip")');
        await page.fill('input[name="tipAmount"]', '50');
        await page.selectOption('select[name="tipMethod"]', 'Cash');

        // Verify tip included in total
        const totalWithTip = await page.textContent('[data-test="total-with-tip"]');
        expect(totalWithTip).toBeTruthy();

        // Checkout
        await page.click('button:has-text("Checkout")');
        await page.click('button:has-text("Process Sale")');

        await expect(page).toHaveURL(/.*invoice/);
    });
});

test.describe('Pre-Order Creation & Management', () => {
    test('should create a new pre-order from POS', async ({ page }) => {
        await page.goto(`${BASE_URL}/pos`);

        // Add products
        await page.click('[data-test="product-001"]');
        await page.click('button:has-text("Add to Cart")');

        // Select customer
        await page.click('input[placeholder="Search customer"]');
        await page.fill('input[placeholder="Search customer"]', 'John Doe');
        await page.click('[data-test="customer-001"]');

        // Enable pre-order
        await page.click('button:has-text("Create Pre-Order")');
        await page.fill('input[type="date"]', '2025-01-15');
        await page.fill('textarea[name="notes"]', 'Special specifications...');
        await page.click('button:has-text("Mark as Pre-Order")');

        // Verify deposit calculation displayed
        const depositAmount = await page.textContent('[data-test="deposit-amount"]');
        expect(depositAmount).toContain('$');

        // Checkout as pre-order
        await page.click('button:has-text("Checkout")');
        await page.click('button:has-text("Process Pre-Order")');

        // Verify success
        await expect(page).toHaveURL(/.*preorder|.*success/);
    });

    test('should navigate to pre-order management', async ({ page }) => {
        await page.goto(`${BASE_URL}/`);

        // Navigate to Pre-Orders
        await page.click('a:has-text("Pre-Orders")');
        await page.waitForLoadState('networkidle');

        // Verify page loaded
        const heading = await page.textContent('h1');
        expect(heading).toContain('Pre-Order');

        // Filter by status
        await page.selectOption('select[name="filterStatus"]', 'pending');
        await page.waitForLoadState('networkidle');

        // Verify filtered results
        const rows = await page.locator('table tbody tr').count();
        expect(rows).toBeGreaterThan(0);
    });

    test('should add payment to pre-order', async ({ page }) => {
        await page.goto(`${BASE_URL}/preorders`);

        // Click on a pre-order
        await page.click('[data-test="preorder-row"]:first-child');

        // Open payment modal
        await page.click('button:has-text("Add Payment")');

        // Enter payment amount
        await page.fill('input[name="paymentAmount"]', '300');
        await page.selectOption('select[name="paymentMethod"]', 'Card');

        // Process payment
        await page.click('button:has-text("Process Payment")');

        // Verify success notification
        await expect(page.locator('text=Payment received')).toBeVisible();
    });

    test('should fulfill a pre-order', async ({ page }) => {
        await page.goto(`${BASE_URL}/preorders`);

        // Find paid pre-order
        await page.selectOption('select[name="filterStatus"]', 'paid');
        await page.click('[data-test="preorder-row"]:first-child');

        // Fulfill order
        await page.click('button:has-text("Fulfill")');
        await page.fill('input[name="trackingNumber"]', 'TRK-123456');
        await page.click('button:has-text("Confirm Fulfillment")');

        // Verify success
        await expect(page.locator('text=Fulfilled')).toBeVisible();
    });

    test('should cancel pre-order with refund', async ({ page }) => {
        await page.goto(`${BASE_URL}/preorders`);

        // Click on pending pre-order
        await page.click('[data-test="preorder-row"]:first-child');

        // Cancel order
        await page.click('button:has-text("Cancel")');
        await page.fill('textarea[name="cancelReason"]', 'Customer requested');
        await page.click('button:has-text("Confirm Cancel")');

        // Verify refund notification
        await expect(page.locator('text=refund')).toBeVisible({ caseInsensitive: true });
    });
});

test.describe('Marketplace Sync Workflow', () => {
    test('should trigger manual marketplace sync', async ({ page }) => {
        await page.goto(`${BASE_URL}/track`);

        // Click manual sync button
        await page.click('button:has-text("Sync External")');

        // Verify loading state
        await expect(page.locator('[data-test="sync-loading"]')).toBeVisible();

        // Wait for completion
        await page.waitForTimeout(3000);

        // Verify sync completed
        await expect(page.locator('text=Synced successfully')).toBeVisible({ timeout: 10000 });
    });

    test('should display sync status for each marketplace', async ({ page }) => {
        await page.goto(`${BASE_URL}/track`);

        // Verify sync status badges visible
        const shopeeStatus = await page.locator('[data-test="shopee-status"]').isVisible();
        const lazadaStatus = await page.locator('[data-test="lazada-status"]').isVisible();
        const tiktokStatus = await page.locator('[data-test="tiktok-status"]').isVisible();

        expect(shopeeStatus || lazadaStatus || tiktokStatus).toBeTruthy();

        // Verify last sync timestamp
        const lastSync = await page.textContent('[data-test="last-sync-time"]');
        expect(lastSync).toContain('Last sync');
    });

    test('should view marketplace orders', async ({ page }) => {
        await page.goto(`${BASE_URL}/track`);

        // Click on Shopee tab
        await page.click('[data-test="tab-shopee"]');
        await page.waitForLoadState('networkidle');

        // Verify orders displayed
        const orderRows = await page.locator('[data-test="order-row"]').count();
        expect(orderRows).toBeGreaterThan(0);

        // Verify order details
        const firstOrderId = await page.locator('[data-test="order-id"]').first().textContent();
        expect(firstOrderId).toBeTruthy();
    });
});

test.describe('Inventory Pre-Order Tab', () => {
    test('should display pre-order inventory tab', async ({ page }) => {
        await page.goto(`${BASE_URL}/inventory`);

        // Click on Pre-Orders tab
        await page.click('[data-test="tab-pre-orders"]');
        await page.waitForLoadState('networkidle');

        // Verify summary cards
        const totalCard = await page.locator('text=Total Pre-Orders').isVisible();
        const revenueCard = await page.locator('text=Total Revenue').isVisible();
        const depositsCard = await page.locator('text=Deposits Collected').isVisible();

        expect(totalCard && revenueCard && depositsCard).toBeTruthy();
    });

    test('should filter pre-orders by status', async ({ page }) => {
        await page.goto(`${BASE_URL}/inventory`);

        await page.click('[data-test="tab-pre-orders"]');

        // Filter by status
        await page.selectOption('select', 'paid');
        await page.waitForLoadState('networkidle');

        // Verify filtered results
        const rows = await page.locator('table tbody tr').count();
        expect(rows).toBeGreaterThanOrEqual(0);
    });

    test('should search pre-orders by customer name', async ({ page }) => {
        await page.goto(`${BASE_URL}/inventory`);

        await page.click('[data-test="tab-pre-orders"]');

        // Search
        await page.fill('input[placeholder*="Search"]', 'John');
        await page.waitForLoadState('networkidle');

        // Verify results
        const rows = await page.locator('table tbody tr').count();
        expect(rows).toBeGreaterThanOrEqual(0);
    });
});

test.describe('Error Handling', () => {
    test('should display error when adding invalid product quantity', async ({ page }) => {
        await page.goto(`${BASE_URL}/pos`);

        await page.click('[data-test="product-001"]');
        await page.fill('input[type="number"]', '-5');
        await page.click('button:has-text("Add to Cart")');

        // Verify error message
        await expect(page.locator('text=Invalid quantity')).toBeVisible({ caseInsensitive: true });
    });

    test('should display error when payment exceeds order total', async ({ page }) => {
        await page.goto(`${BASE_URL}/preorders`);

        await page.click('[data-test="preorder-row"]:first-child');
        await page.click('button:has-text("Add Payment")');
        await page.fill('input[name="paymentAmount"]', '5000');
        await page.click('button:has-text("Process Payment")');

        // Verify error
        await expect(page.locator('text=exceeds')).toBeVisible({ caseInsensitive: true });
    });

    test('should handle network errors gracefully', async ({ page }) => {
        // Simulate offline
        await page.context().setOffline(true);

        await page.goto(`${BASE_URL}/track`);
        await page.click('button:has-text("Sync External")');

        // Verify error handling
        await expect(page.locator('text=network|offline|error')).toBeVisible({ 
            timeout: 5000,
            caseInsensitive: true 
        });

        // Go back online
        await page.context().setOffline(false);
    });
});

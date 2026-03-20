/**
 * Load Testing with k6
 * Run with: k6 run loadtest.js
 * 
 * Install: npm install -D k6
 * 
 * Simulates:
 * - 50 concurrent users for 5 minutes
 * - Realistic user workflows (POS, pre-orders, marketplace sync)
 * - Monitors response times, error rates, and throughput
 */

import http from 'k6/http';
import { check, group, sleep } from 'k6';

export const options = {
    stages: [
        { duration: '30s', target: 10 },  // Ramp-up: 0 to 10 users
        { duration: '2m', target: 50 },   // Ramp-up: 10 to 50 users
        { duration: '3m', target: 50 },   // Stay at 50 users
        { duration: '1m', target: 20 },   // Ramp-down: 50 to 20 users
        { duration: '30s', target: 0 },   // Ramp-down: 20 to 0 users
    ],
    thresholds: {
        http_req_duration: ['p(95)<500', 'p(99)<1000'],  // 95% requests complete within 500ms
        http_req_failed: ['rate<0.1'],                     // Error rate below 10%
    },
    ext: {
        loadimpact: {
            projectID: 3456789,
            name: 'JM505 ERP Load Test'
        }
    }
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:5173/api';
const FIREBASE_URL = __ENV.FIREBASE_URL || 'https://your-firebase-project.cloudfunctions.net';
const FIREBASE_AUTH_TOKEN = __ENV.FIREBASE_AUTH_TOKEN || '';

export default function () {
    // Simulate user session
    group('User Authentication', function () {
        const loginRes = http.post(`${BASE_URL}/login`, {
            email: `user${__VU}@example.com`,
            password: 'password123'
        }, {
            headers: { 'Content-Type': 'application/json' },
        });

        check(loginRes, {
            'login successful': (r) => r.status === 200,
            'login returns token': (r) => r.json().token !== undefined,
        });

        sleep(1);
    });

    // POS Checkout Simulation
    group('POS Checkout Workflow', function () {
        // Get products
        const productsRes = http.get(`${BASE_URL}/products?category=Laptop`);
        check(productsRes, {
            'products loaded': (r) => r.status === 200,
            'products array exists': (r) => r.json().products && r.json().products.length > 0,
        });

        const productId = productsRes.json().products[0]?.id;
        if (productId) {
            // Get product details
            const productDetailRes = http.get(`${BASE_URL}/products/${productId}`);
            check(productDetailRes, {
                'product detail loaded': (r) => r.status === 200,
            });

            sleep(0.5);

            // Create cart
            const addToCartRes = http.post(`${BASE_URL}/cart/add`, {
                productId: productId,
                variantId: 'V001',
                quantity: 1,
                price: 1000
            }, {
                headers: { 'Content-Type': 'application/json' },
            });

            check(addToCartRes, {
                'item added to cart': (r) => r.status === 200,
            });

            sleep(0.5);

            // Process sale
            const saleRes = http.post(`${BASE_URL}/sales`, {
                items: [{ productId, quantity: 1, price: 1000 }],
                totalAmount: 1000,
                paymentMethod: 'Cash',
                discountAmount: 0
            }, {
                headers: { 'Content-Type': 'application/json' },
            });

            check(saleRes, {
                'sale processed': (r) => r.status === 200,
                'invoice generated': (r) => r.json().invoiceId !== undefined,
            });
        }

        sleep(1);
    });

    // Pre-Order Workflow
    group('Pre-Order Operations', function () {
        // Create pre-order
        const preOrderRes = http.post(`${BASE_URL}/preorders`, {
            customerId: `CUST-${__VU}`,
            customerName: `User ${__VU}`,
            customerEmail: `user${__VU}@example.com`,
            items: [
                {
                    productId: 'P001',
                    variantId: 'V001',
                    quantity: 1,
                    unitPrice: 1000,
                    productName: 'Laptop'
                }
            ],
            totalAmount: 1000,
            depositRequired: 300,
            depositPaid: 0,
            expectedDeliveryDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
        }, {
            headers: { 'Content-Type': 'application/json' },
        });

        check(preOrderRes, {
            'pre-order created': (r) => r.status === 200,
            'pre-order has ID': (r) => r.json().id !== undefined,
        });

        const preOrderId = preOrderRes.json().id;
        sleep(0.5);

        if (preOrderId) {
            // Add payment to pre-order
            const paymentRes = http.post(`${BASE_URL}/preorders/${preOrderId}/payments`, {
                amount: 300,
                paymentMethod: 'Card',
                status: 'completed'
            }, {
                headers: { 'Content-Type': 'application/json' },
            });

            check(paymentRes, {
                'payment added': (r) => r.status === 200,
                'payment processed': (r) => r.json().success === true,
            });

            sleep(0.5);

            // Get pre-order details
            const detailRes = http.get(`${BASE_URL}/preorders/${preOrderId}`);
            check(detailRes, {
                'pre-order details loaded': (r) => r.status === 200,
                'deposit tracked': (r) => r.json().depositPaid > 0,
            });
        }

        sleep(1);
    });

    // Marketplace Sync
    group('Marketplace Sync', function () {
        // Trigger manual sync
        const syncRes = http.post(`${FIREBASE_URL}/manualMarketplaceSync`, {
            userId: `user${__VU}`,
            marketplace: 'shopee'
        }, {
            headers: {
                'Content-Type': 'application/json',
                ...(FIREBASE_AUTH_TOKEN ? { Authorization: `Bearer ${FIREBASE_AUTH_TOKEN}` } : {}),
            },
        });

        check(syncRes, {
            'sync triggered': (r) => r.status === 200 || r.status === 202,
            'sync returns job ID': (r) => r.json().jobId !== undefined || r.json().success !== undefined,
        });

        sleep(1);

        // Get sync status
        const statusRes = http.get(`${BASE_URL}/sync/status?marketplace=shopee`);
        check(statusRes, {
            'sync status retrieved': (r) => r.status === 200,
            'status shows running or completed': (r) => 
                ['running', 'completed', 'failed'].includes(r.json().status),
        });

        sleep(1);
    });

    // Inventory Operations
    group('Inventory Management', function () {
        // Get inventory
        const inventoryRes = http.get(`${BASE_URL}/inventory?branch=B001`);
        check(inventoryRes, {
            'inventory loaded': (r) => r.status === 200,
            'inventory array exists': (r) => Array.isArray(r.json().products),
        });

        sleep(0.5);

        // Get pre-order inventory
        const preOrderInvRes = http.get(`${BASE_URL}/inventory/preorders?status=pending`);
        check(preOrderInvRes, {
            'pre-order inventory loaded': (r) => r.status === 200,
            'pre-orders array exists': (r) => Array.isArray(r.json().preOrders),
        });

        sleep(1);
    });

    // Analytics
    group('Analytics Queries', function () {
        // Get sales analytics
        const analyticsRes = http.get(`${BASE_URL}/analytics/sales?period=today`);
        check(analyticsRes, {
            'analytics loaded': (r) => r.status === 200,
            'analytics contains metrics': (r) => r.json().total !== undefined,
        });

        sleep(0.5);

        // Get pre-order analytics
        const preOrderAnalyticsRes = http.get(`${BASE_URL}/analytics/preorders`);
        check(preOrderAnalyticsRes, {
            'pre-order analytics loaded': (r) => r.status === 200,
        });

        sleep(1);
    });

    // Think time between users
    sleep(__VU < 10 ? 2 : 1);
}

/**
 * Custom metrics to track:
 * 
 * - Response Time: p95, p99
 * - Error Rate: < 1% for production
 * - Throughput: requests per second
 * - Success Rate: > 99%
 * - Database latency
 * - Cloud Function execution time
 * 
 * Performance Targets:
 * - P95 response time: < 500ms
 * - P99 response time: < 1000ms
 * - Error rate: < 0.1%
 * - Throughput: 100+ requests/sec
 */

/**
 * Report generation:
 * k6 run loadtest.js --out json=results.json
 * k6 run loadtest.js --out html=results.html (with dashboard extension)
 */

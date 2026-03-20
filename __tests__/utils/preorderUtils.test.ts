import { describe, it, expect, beforeEach } from 'vitest';
import {
    preorderValidation,
    preorderCalculations,
    preorderNotifications,
    preorderStatusChecks,
    preorderFormatting
} from '../../utils/preorderUtils';
import { PreOrder, PreOrderItem, Product, PreOrderPayment } from '../../types';

describe('PreOrder Utils - Validation', () => {
    it('should validate a valid pre-order', () => {
        const preOrder = {
            customerId: 'C001',
            customerName: 'John Doe',
            items: [{ productId: 'P001', variantId: 'V001', productName: 'Laptop', variantName: '16GB', quantity: 1, unitPrice: 1000, totalPrice: 1000 }],
            totalAmount: 1000,
            expectedDeliveryDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        };

        const result = preorderValidation.validatePreOrder(preOrder as unknown as PreOrder, { maxPreOrderDays: 90 });
        expect(result.valid).toBe(true);
        expect(result.errors).toHaveLength(0);
    });

    it('should reject pre-order without customer name', () => {
        const preOrder = {
            customerId: '',
            customerName: '',
            items: [],
            totalAmount: 1000
        };

        const result = preorderValidation.validatePreOrder(preOrder as unknown as PreOrder, { maxPreOrderDays: 90 });
        expect(result.valid).toBe(false);
        expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should reject pre-order with past delivery date', () => {
        const preOrder = {
            customerId: 'C001',
            customerName: 'John',
            items: [{ productId: 'P001', quantity: 1, unitPrice: 100, totalPrice: 100 }],
            totalAmount: 100,
            expectedDeliveryDate: new Date(Date.now() - 1000)
        };

        const result = preorderValidation.validatePreOrder(preOrder as unknown as PreOrder, { maxPreOrderDays: 90 });
        expect(result.valid).toBe(false);
    });

    it('should reject items with invalid quantity', () => {
        const mockProduct: Product = {
            id: 'P001',
            name: 'Laptop',
            category: 'Electronics',
            variants: [{ id: 'V001', productId: 'P001', name: '16GB', salePrice: 1000, costPrice: 700, quantity: 10 }]
        } as unknown as Product;

        const items = [{
            productId: 'P001',
            variantId: 'V001',
            productName: 'Laptop',
            variantName: '16GB',
            quantity: 0,
            unitPrice: 1000,
            totalPrice: 0
        } as PreOrderItem];

        const result = preorderValidation.validateItems(items, [mockProduct]);
        expect(result.valid).toBe(false);
    });

    it('should validate payment against pre-order', () => {
        const preOrder = {
            totalAmount: 1000,
            depositRequired: 300,
            depositPaid: 0
        } as unknown as PreOrder;

        const payment = { amount: 200, paymentMethod: 'Cash', date: new Date(), status: 'completed' } as unknown as PreOrderPayment;
        const result = preorderValidation.validatePayment(payment, preOrder);
        expect(result.valid).toBe(true);
    });

    it('should reject payment exceeding total', () => {
        const preOrder = {
            totalAmount: 1000,
            depositRequired: 300,
            depositPaid: 200
        } as unknown as PreOrder;

        const payment = { amount: 900, paymentMethod: 'Cash', date: new Date(), status: 'completed' } as unknown as PreOrderPayment;
        const result = preorderValidation.validatePayment(payment, preOrder);
        expect(result.valid).toBe(false);
    });
});

describe('PreOrder Utils - Calculations', () => {
    it('should calculate deposit amount correctly', () => {
        const deposit = preorderCalculations.calculateDeposit(1000, 30, 50);
        expect(deposit).toBe(300);
    });

    it('should enforce minimum deposit', () => {
        const deposit = preorderCalculations.calculateDeposit(100, 10, 50);
        expect(deposit).toBe(50);
    });

    it('should calculate remaining balance', () => {
        const balance = preorderCalculations.calculateBalance(1000, 300);
        expect(balance).toBe(700);
    });

    it('should calculate total with tax', () => {
        const result = preorderCalculations.calculateTotal(1000, 10, 50);
        expect(result.subtotal).toBe(1000);
        expect(result.tax).toBe(100);
        expect(result.discount).toBe(50);
        expect(result.total).toBe(1050);
    });

    it('should calculate item total', () => {
        const total = preorderCalculations.calculateItemTotal(5, 100);
        expect(total).toBe(500);
    });

    it('should calculate deposit progress', () => {
        const progress = preorderCalculations.calculateDepositProgress(150, 300);
        expect(progress).toBe(50);
    });

    it('should estimate fulfillment date', () => {
        const today = new Date();
        const estimated = preorderCalculations.estimateFulfillmentDate(today, 14);
        const diffDays = Math.floor((estimated.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        expect(diffDays).toBe(14);
    });

    it('should calculate refund amount based on settings', () => {
        const refund = preorderCalculations.calculateRefundAmount(300, { refundDepositOnCancel: true });
        expect(refund).toBe(300);
    });

    it('should return zero refund if not allowed', () => {
        const refund = preorderCalculations.calculateRefundAmount(300, { refundDepositOnCancel: false });
        expect(refund).toBe(0);
    });
});

describe('PreOrder Utils - Status Checks', () => {
    let mockPreOrder: PreOrder;

    beforeEach(() => {
        mockPreOrder = {
            id: 'PO-001',
            customerId: 'C001',
            customerName: 'John',
            items: [],
            totalAmount: 1000,
            subtotal: 1000,
            tax: 0,
            depositRequired: 300,
            depositPaid: 300,
            remainingBalance: 700,
            paymentHistory: [],
            status: 'paid',
            staffId: 'S001',
            branchId: 'B001',
            createdAt: new Date(),
            updatedAt: new Date()
        };
    });

    it('should check fulfillment eligibility', () => {
        const result = preorderStatusChecks.isEligibleForFulfillment(mockPreOrder, { requireDeposit: true });
        expect(result.eligible).toBe(true);
    });

    it('should reject fulfillment if deposit not paid', () => {
        mockPreOrder.depositPaid = 0;
        const result = preorderStatusChecks.isEligibleForFulfillment(mockPreOrder, { requireDeposit: true });
        expect(result.eligible).toBe(false);
    });

    it('should allow cancellation of pending order', () => {
        mockPreOrder.status = 'pending';
        const result = preorderStatusChecks.canBeCancelled(mockPreOrder);
        expect(result.canCancel).toBe(true);
    });

    it('should reject cancellation of fulfilled order', () => {
        mockPreOrder.status = 'fulfilled';
        const result = preorderStatusChecks.canBeCancelled(mockPreOrder);
        expect(result.canCancel).toBe(false);
    });

    it('should allow payment addition to unpaid order', () => {
        mockPreOrder.depositPaid = 0;
        const result = preorderStatusChecks.canAddPayment(mockPreOrder);
        expect(result.canAdd).toBe(true);
    });

    it('should reject payment addition to fully paid order', () => {
        mockPreOrder.depositPaid = 1000;
        const result = preorderStatusChecks.canAddPayment(mockPreOrder);
        expect(result.canAdd).toBe(false);
    });

    it('should calculate remaining payment', () => {
        const remaining = preorderStatusChecks.getRemainingPayment(mockPreOrder);
        expect(remaining).toBe(700);
    });

    it('should determine notification timing', () => {
        mockPreOrder.expectedDeliveryDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
        const shouldNotify = preorderStatusChecks.shouldNotifyBeforeDelivery(mockPreOrder, 3);
        expect(shouldNotify).toBe(true);
    });
});

describe('PreOrder Utils - Notifications', () => {
    let mockPreOrder: PreOrder;

    beforeEach(() => {
        mockPreOrder = {
            id: 'PO-001',
            customerName: 'John Doe',
            totalAmount: 1000,
            depositPaid: 300,
            depositRequired: 300,
            remainingBalance: 700,
            items: [{ productId: 'P001', variantId: 'V001', productName: 'Laptop', variantName: '16GB', quantity: 1, unitPrice: 1000, totalPrice: 1000 }],
            expectedDeliveryDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        } as unknown as PreOrder;
    });

    it('should generate deposit reminder', () => {
        const notification = preorderNotifications.generateDepositReminder(mockPreOrder, 5);
        expect(notification.subject).toContain('Deposit Reminder');
        expect(notification.message).toContain('700');
    });

    it('should generate delivery ready notification', () => {
        const notification = preorderNotifications.generateDeliveryReady(mockPreOrder);
        expect(notification.subject).toContain('Ready');
        expect(notification.message).toContain('Laptop');
    });

    it('should generate shipment notification with tracking', () => {
        const notification = preorderNotifications.generateShipmentNotification(mockPreOrder, 'TRK-12345');
        expect(notification.subject).toContain('Shipped');
        expect(notification.message).toContain('TRK-12345');
    });

    it('should generate cancellation notification', () => {
        const notification = preorderNotifications.generateCancellationNotification(mockPreOrder, 300);
        expect(notification.subject).toContain('Cancelled');
        expect(notification.message).toContain('300');
    });

    it('should generate payment confirmation', () => {
        const notification = preorderNotifications.generatePaymentConfirmation(mockPreOrder, 300);
        expect(notification.subject).toContain('Payment Confirmation');
        expect(notification.message).toContain('300');
    });
});

describe('PreOrder Utils - Formatting', () => {
    it('should format status correctly', () => {
        expect(preorderFormatting.formatStatus('pending')).toBe('Pending');
        expect(preorderFormatting.formatStatus('partial_paid')).toBe('Partial Paid');
        expect(preorderFormatting.formatStatus('fulfilled')).toBe('Fulfilled');
    });

    it('should format payment status', () => {
        expect(preorderFormatting.formatPaymentStatus('completed')).toBe('Completed');
        expect(preorderFormatting.formatPaymentStatus('pending')).toBe('Pending');
        expect(preorderFormatting.formatPaymentStatus('refunded')).toBe('Refunded');
    });

    it('should generate order summary', () => {
        const mockPreOrder = {
            id: 'PO-001',
            items: [
                { productName: 'Laptop', quantity: 1 },
                { productName: 'Mouse', quantity: 2 }
            ],
            totalAmount: 150
        } as unknown as PreOrder;

        const summary = preorderFormatting.generateSummary(mockPreOrder);
        expect(summary).toContain('PO-001');
        expect(summary).toContain('Laptop');
        expect(summary).toContain('150');
    });

    it('should format for export', () => {
        const mockPreOrder = {
            id: 'PO-001',
            customerName: 'John Doe',
            customerEmail: 'john@example.com',
            totalAmount: 1000,
            depositRequired: 300,
            depositPaid: 300,
            remainingBalance: 700,
            status: 'paid',
            items: [{ productName: 'Laptop' }],
            createdAt: new Date(),
            notes: 'Test notes'
        } as unknown as PreOrder;

        const exported = preorderFormatting.formatForExport(mockPreOrder);
        expect(exported['Pre-Order ID']).toBe('PO-001');
        expect(exported['Customer Name']).toBe('John Doe');
        expect(exported['Total Amount']).toContain('1000');
        expect(exported['Status']).toBe('Paid');
    });
});

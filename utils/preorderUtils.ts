import { PreOrder, PreOrderItem, Product, PreOrderPayment } from '../types';

/**
 * Pre-order validation and utility functions
 */

export const preorderValidation = {
    /**
     * Validate pre-order creation
     */
    validatePreOrder(preOrder: Partial<PreOrder>, settings: any): { valid: boolean; errors: string[] } {
        const errors: string[] = [];

        if (!preOrder.customerId || preOrder.customerId.trim() === '') {
            errors.push('Customer ID is required');
        }

        if (!preOrder.customerName || preOrder.customerName.trim() === '') {
            errors.push('Customer name is required');
        }

        if (!preOrder.items || preOrder.items.length === 0) {
            errors.push('At least one item is required');
        }

        if (preOrder.totalAmount && preOrder.totalAmount <= 0) {
            errors.push('Total amount must be greater than 0');
        }

        if (preOrder.expectedDeliveryDate) {
            const deliveryDate = new Date(preOrder.expectedDeliveryDate);
            const today = new Date();
            const maxDays = settings.maxPreOrderDays || 90;
            const maxDate = new Date();
            maxDate.setDate(maxDate.getDate() + maxDays);

            if (deliveryDate < today) {
                errors.push('Delivery date cannot be in the past');
            }

            if (deliveryDate > maxDate) {
                errors.push(`Delivery date cannot exceed ${maxDays} days from today`);
            }
        }

        return {
            valid: errors.length === 0,
            errors
        };
    },

    /**
     * Validate individual pre-order items
     */
    validateItems(items: PreOrderItem[], products: Product[]): { valid: boolean; errors: string[] } {
        const errors: string[] = [];

        items.forEach((item, index) => {
            const product = products.find(p => p.id === item.productId);

            if (!product) {
                errors.push(`Item ${index + 1}: Product not found`);
                return;
            }

            const variant = product.variants?.find(v => v.id === item.variantId);
            if (!variant) {
                errors.push(`Item ${index + 1}: Variant not found`);
                return;
            }

            if (item.quantity <= 0) {
                errors.push(`Item ${index + 1}: Quantity must be greater than 0`);
            }

            if (item.unitPrice <= 0) {
                errors.push(`Item ${index + 1}: Unit price must be greater than 0`);
            }
        });

        return {
            valid: errors.length === 0,
            errors
        };
    },

    /**
     * Validate payment against pre-order
     */
    validatePayment(payment: PreOrderPayment, preOrder: PreOrder): { valid: boolean; errors: string[] } {
        const errors: string[] = [];

        if (payment.amount <= 0) {
            errors.push('Payment amount must be greater than 0');
        }

        const totalPaymentAmount = preOrder.depositPaid + payment.amount;
        if (totalPaymentAmount > preOrder.totalAmount) {
            errors.push(`Payment exceeds order total. Max: ${preOrder.totalAmount - preOrder.depositPaid}`);
        }

        if (!payment.paymentMethod || payment.paymentMethod.trim() === '') {
            errors.push('Payment method is required');
        }

        return {
            valid: errors.length === 0,
            errors
        };
    }
};

/**
 * Pre-order calculation functions
 */
export const preorderCalculations = {
    /**
     * Calculate required deposit amount
     */
    calculateDeposit(totalAmount: number, depositPercentage: number, minDeposit: number): number {
        const depositAmount = (totalAmount * depositPercentage) / 100;
        return Math.max(depositAmount, minDeposit);
    },

    /**
     * Calculate remaining balance
     */
    calculateBalance(totalAmount: number, depositPaid: number): number {
        return Math.max(0, totalAmount - depositPaid);
    },

    /**
     * Calculate total pre-order amount with tax
     */
    calculateTotal(subtotal: number, taxRate: number, discountAmount?: number): {
        subtotal: number;
        tax: number;
        discount: number;
        total: number;
    } {
        const tax = (subtotal * taxRate) / 100;
        const discount = discountAmount || 0;
        const total = subtotal + tax - discount;

        return {
            subtotal,
            tax,
            discount,
            total: Math.max(0, total)
        };
    },

    /**
     * Calculate item total with quantity and unit price
     */
    calculateItemTotal(quantity: number, unitPrice: number): number {
        return quantity * unitPrice;
    },

    /**
     * Calculate deposit payment progress percentage
     */
    calculateDepositProgress(depositPaid: number, depositRequired: number): number {
        if (depositRequired === 0) return 0;
        return Math.min(100, (depositPaid / depositRequired) * 100);
    },

    /**
     * Estimate fulfillment date based on settings
     */
    estimateFulfillmentDate(currentDate: Date, estimatedDaysToFulfill: number): Date {
        const date = new Date(currentDate);
        date.setDate(date.getDate() + estimatedDaysToFulfill);
        return date;
    },

    /**
     * Calculate refund amount if cancelled
     */
    calculateRefundAmount(depositPaid: number, settings: any): number {
        if (!settings.refundDepositOnCancel) {
            return 0;
        }
        // Return full deposit
        return depositPaid;
    }
};

/**
 * Pre-order notification utilities
 */
export const preorderNotifications = {
    /**
     * Generate deposit reminder notification
     */
    generateDepositReminder(preOrder: PreOrder, daysUntilDelivery: number): { subject: string; message: string } {
        return {
            subject: `Pre-Order Deposit Reminder - ${preOrder.id}`,
            message: `Your pre-order is scheduled for delivery in ${daysUntilDelivery} days. Please ensure remaining balance of $${preOrder.remainingBalance.toFixed(2)} is paid.`
        };
    },

    /**
     * Generate delivery ready notification
     */
    generateDeliveryReady(preOrder: PreOrder): { subject: string; message: string } {
        return {
            subject: `Your Pre-Order is Ready - ${preOrder.id}`,
            message: `Good news! Your pre-order is ready for delivery. Items: ${preOrder.items.map(i => i.productName).join(', ')}`
        };
    },

    /**
     * Generate shipment notification
     */
    generateShipmentNotification(preOrder: PreOrder, trackingNumber?: string): { subject: string; message: string } {
        let message = `Your pre-order has been shipped!`;
        if (trackingNumber) {
            message += ` Tracking number: ${trackingNumber}`;
        }

        return {
            subject: `Pre-Order Shipped - ${preOrder.id}`,
            message
        };
    },

    /**
     * Generate cancellation notification
     */
    generateCancellationNotification(preOrder: PreOrder, refundAmount: number): { subject: string; message: string } {
        return {
            subject: `Pre-Order Cancelled - ${preOrder.id}`,
            message: `Your pre-order has been cancelled. Refund amount: $${refundAmount.toFixed(2)} will be processed within 3-5 business days.`
        };
    },

    /**
     * Generate payment confirmation notification
     */
    generatePaymentConfirmation(preOrder: PreOrder, paymentAmount: number): { subject: string; message: string } {
        const remainingBalance = preOrder.remainingBalance - paymentAmount;
        const message = remainingBalance > 0
            ? `Payment received: $${paymentAmount.toFixed(2)}. Remaining balance: $${remainingBalance.toFixed(2)}`
            : `Payment received: $${paymentAmount.toFixed(2)}. Your pre-order is fully paid!`;

        return {
            subject: `Payment Confirmation - ${preOrder.id}`,
            message
        };
    },

    /**
     * Generate pre-delivery notification
     */
    generatePreDeliveryNotification(preOrder: PreOrder, daysUntilDelivery: number): { subject: string; message: string } {
        return {
            subject: `Your Pre-Order Arrives Soon - ${preOrder.id}`,
            message: `Your pre-order will be delivered in approximately ${daysUntilDelivery} days. ${preOrder.expectedDeliveryDate ? `Expected delivery: ${new Date(preOrder.expectedDeliveryDate).toLocaleDateString()}` : ''}`
        };
    }
};

/**
 * Pre-order status and eligibility checks
 */
export const preorderStatusChecks = {
    /**
     * Check if pre-order is eligible for fulfillment
     */
    isEligibleForFulfillment(preOrder: PreOrder, settings: any): { eligible: boolean; reason?: string } {
        if (preOrder.status === 'cancelled') {
            return { eligible: false, reason: 'Pre-order is cancelled' };
        }

        if (preOrder.status === 'fulfilled') {
            return { eligible: false, reason: 'Pre-order is already fulfilled' };
        }

        if (settings.requireDeposit && preOrder.depositPaid < preOrder.depositRequired) {
            return { eligible: false, reason: 'Deposit is not fully paid' };
        }

        if (preOrder.status !== 'stock_arrived' && !settings.autoFulfillWhenStockArrives) {
            return { eligible: false, reason: 'Stock has not arrived yet' };
        }

        return { eligible: true };
    },

    /**
     * Check if pre-order can be cancelled
     */
    canBeCancelled(preOrder: PreOrder): { canCancel: boolean; reason?: string } {
        if (preOrder.status === 'fulfilled') {
            return { canCancel: false, reason: 'Cannot cancel fulfilled order' };
        }

        if (preOrder.status === 'cancelled') {
            return { canCancel: false, reason: 'Order is already cancelled' };
        }

        return { canCancel: true };
    },

    /**
     * Check if payment can be added
     */
    canAddPayment(preOrder: PreOrder): { canAdd: boolean; reason?: string } {
        if (preOrder.status === 'cancelled') {
            return { canAdd: false, reason: 'Cannot add payment to cancelled order' };
        }

        if (preOrder.depositPaid >= preOrder.totalAmount) {
            return { canAdd: false, reason: 'Order is fully paid' };
        }

        return { canAdd: true };
    },

    /**
     * Get remaining payment needed
     */
    getRemainingPayment(preOrder: PreOrder): number {
        return Math.max(0, preOrder.totalAmount - preOrder.depositPaid);
    },

    /**
     * Check if customer needs to be notified before delivery
     */
    shouldNotifyBeforeDelivery(preOrder: PreOrder, notifyDays: number): boolean {
        if (!preOrder.expectedDeliveryDate) return false;

        const today = new Date();
        const deliveryDate = new Date(preOrder.expectedDeliveryDate);
        const daysUntilDelivery = Math.ceil((deliveryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

        return daysUntilDelivery <= notifyDays && daysUntilDelivery > 0;
    }
};

/**
 * Pre-order formatting utilities
 */
export const preorderFormatting = {
    /**
     * Format pre-order status for display
     */
    formatStatus(status: PreOrder['status']): string {
        const statusMap: Record<string, string> = {
            pending: 'Pending',
            confirmed: 'Confirmed',
            partial_paid: 'Partially Paid',
            paid: 'Paid',
            stock_arrived: 'Stock Arrived',
            fulfilled: 'Fulfilled',
            cancelled: 'Cancelled'
        };
        return statusMap[status] || status;
    },

    /**
     * Format payment status for display
     */
    formatPaymentStatus(status: PreOrderPayment['status']): string {
        const statusMap: Record<string, string> = {
            pending: 'Pending',
            completed: 'Completed',
            refunded: 'Refunded'
        };
        return statusMap[status] || status;
    },

    /**
     * Generate pre-order summary
     */
    generateSummary(preOrder: PreOrder): string {
        const items = preOrder.items.map(i => `${i.quantity}x ${i.productName}`).join(', ');
        return `Pre-Order ${preOrder.id}: ${items} - Total: $${preOrder.totalAmount.toFixed(2)}`;
    },

    /**
     * Format pre-order for export (CSV/PDF)
     */
    formatForExport(preOrder: PreOrder): Record<string, any> {
        return {
            'Pre-Order ID': preOrder.id,
            'Customer Name': preOrder.customerName,
            'Customer Email': preOrder.customerEmail || 'N/A',
            'Customer Phone': preOrder.customerPhone || 'N/A',
            'Total Amount': `$${preOrder.totalAmount.toFixed(2)}`,
            'Deposit Required': `$${preOrder.depositRequired.toFixed(2)}`,
            'Deposit Paid': `$${preOrder.depositPaid.toFixed(2)}`,
            'Remaining Balance': `$${preOrder.remainingBalance.toFixed(2)}`,
            'Status': this.formatStatus(preOrder.status),
            'Expected Delivery': preOrder.expectedDeliveryDate ? new Date(preOrder.expectedDeliveryDate).toLocaleDateString() : 'N/A',
            'Items': preOrder.items.length,
            'Created Date': new Date(preOrder.createdAt).toLocaleDateString(),
            'Notes': preOrder.notes || 'N/A'
        };
    }
};

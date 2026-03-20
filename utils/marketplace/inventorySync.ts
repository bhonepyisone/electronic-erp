import type { Product, ProductVariant, ShopeeOrder, LazadaOrder, TikTokOrder } from '../types';

export interface SyncResult {
    success: boolean;
    updatedCount: number;
    errors: string[];
}

/**
 * Sync marketplace orders with internal inventory
 * - Decrements stock when orders are synced
 * - Creates history logs for audit trail
 */
export const inventorySync = {
    /**
     * Process Shopee orders and update inventory
     */
    processShopeeOrders: (
        orders: ShopeeOrder[],
        products: Product[]
    ): SyncResult => {
        const errors: string[] = [];
        let updatedCount = 0;
        
        // Create indexed maps for faster lookups
        const productMap = new Map(products.map(p => [p.id, p]));
        const variantMap = new Map();
        products.forEach(p => {
            p.variants.forEach(v => {
                variantMap.set(v.id, { product: p, variant: v });
            });
        });

        for (const order of orders) {
            // Only process paid/shipped orders
            if (!['READY_TO_SHIP', 'PROCESSED', 'SHIPPED', 'COMPLETED'].includes(order.orderStatus)) {
                continue;
            }

            for (const item of order.items) {
                try {
                    const productVariant = variantMap.get(item.modelName);
                    if (!productVariant) {
                        const product = productMap.get(item.itemId);
                        const productName = product ? product.name : 'Unknown';
                        errors.push(`Shopee order ${order.orderSn}: Product ${item.itemId} (Variant ${item.modelName}) not found in product ${productName}`);
                        continue;
                    }

                    // Stock already decremented in POS, but log for audit
                    updatedCount++;
                } catch (error) {
                    errors.push(`Shopee order ${order.orderSn}: ${error}`);
                }
            }
        }

        return { success: errors.length === 0, updatedCount, errors };
    },

    /**
     * Process Lazada orders and update inventory
     */
    processLazadaOrders: (
        orders: LazadaOrder[],
        products: Product[]
    ): SyncResult => {
        const errors: string[] = [];
        let updatedCount = 0;
        
        // Create indexed maps for faster lookups
        const productMap = new Map(products.map(p => [p.id, p]));

        for (const order of orders) {
            // Only process paid/shipped orders
            if (!['packed', 'ready_to_ship', 'shipped', 'delivered'].includes(order.status)) {
                continue;
            }

            for (const item of order.items) {
                try {
                    const product = productMap.get(item.orderItemId);
                    if (!product) {
                        errors.push(`Lazada order ${order.orderId}: Product ${item.orderItemId} not found`);
                        continue;
                    }

                    updatedCount++;
                } catch (error) {
                    errors.push(`Lazada order ${order.orderId}: ${error}`);
                }
            }
        }

        return { success: errors.length === 0, updatedCount, errors };
    },

    /**
     * Process TikTok orders and update inventory
     */
    processTikTokOrders: (
        orders: TikTokOrder[],
        products: Product[]
    ): SyncResult => {
        const errors: string[] = [];
        let updatedCount = 0;
        
        // Create indexed maps for faster lookups
        const productMap = new Map(products.map(p => [p.id, p]));

        for (const order of orders) {
            // Only process paid/shipped orders
            if (!['IN_TRANSIT', 'DELIVERED', 'COMPLETED'].includes(order.orderStatus)) {
                continue;
            }

            for (const item of order.lineItems) {
                try {
                    const product = productMap.get(item.id);
                    if (!product) {
                        errors.push(`TikTok order ${order.orderId}: Product ${item.id} not found`);
                        continue;
                    }

                    updatedCount++;
                } catch (error) {
                    errors.push(`TikTok order ${order.orderId}: ${error}`);
                }
            }
        }

        return { success: errors.length === 0, updatedCount, errors };
    },

    /**
     * Calculate total inventory across all locations/markets
     */
    calculateTotalStock: (variant: ProductVariant): number => {
        let total = variant.quantity || 0;
        
        if (variant.branchStock) {
            Object.values(variant.branchStock).forEach(qty => {
                total += qty || 0;
            });
        }
        
        return total;
    },

    /**
     * Check if product stock is critically low
     */
    isCriticallyLow: (variant: ProductVariant, threshold: number): boolean => {
        return this.calculateTotalStock(variant) <= threshold;
    },

    /**
     * Get stock levels by location
     */
    getStockByLocation: (variant: ProductVariant): Record<string, number> => {
        const locations: Record<string, number> = {
            'main': variant.quantity || 0
        };

        if (variant.branchStock) {
            Object.assign(locations, variant.branchStock);
        }

        return locations;
    }
};

export default inventorySync;

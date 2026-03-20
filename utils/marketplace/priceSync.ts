import type { Product, ProductVariant, MarketplacePriceRule } from '../types';

export interface PriceSyncConfig {
    enableAutoSync: boolean;
    syncInterval: number; // minutes
    applyRules: boolean;
    logChanges: boolean;
}

export interface PriceUpdate {
    productId: string;
    variantId: string;
    originalPrice: number;
    newPrice: number;
    rule?: MarketplacePriceRule;
    marketplace: string;
    timestamp: Date;
}

/**
 * Price sync utilities for marketplace integration
 * - Apply price rules (increase/decrease percentage/fixed)
 * - Calculate marketplace pricing
 * - Track price history
 */
export const priceSync = {
    /**
     * Calculate price with rule applied
     */
    applyPriceRule: (basePrice: number, rule?: MarketplacePriceRule): number => {
        if (!rule || rule.value === 0) return basePrice;

        let adjustment = 0;

        if (rule.type === 'percentage') {
            adjustment = (basePrice * rule.value) / 100;
        } else if (rule.type === 'fixed') {
            adjustment = rule.value;
        }

        const newPrice = rule.operation === 'increase'
            ? basePrice + adjustment
            : basePrice - adjustment;

        // Ensure price doesn't go below zero
        return Math.max(newPrice, 0);
    },

    /**
     * Get marketplace-specific price
     */
    getMarketplacePrice: (
        product: Product,
        variant: ProductVariant,
        marketplace: string,
        rule?: MarketplacePriceRule
    ): number => {
        let basePrice = variant.salePrice;

        // Use variant-specific wholesale price if available
        if (marketplace.includes('wholesale') && variant.wholesalePrice) {
            basePrice = variant.wholesalePrice;
        }

        return priceSync.applyPriceRule(basePrice, rule);
    },

    /**
     * Calculate margin percentage
     */
    calculateMargin: (salePrice: number, costPrice: number): number => {
        if (costPrice === 0 || salePrice === 0) return 0;
        return ((salePrice - costPrice) / salePrice) * 100;
    },

    /**
     * Ensure minimum margin is maintained
     */
    ensureMinimumMargin: (salePrice: number, costPrice: number, minMarginPercent: number): number => {
        const minPrice = costPrice / (1 - minMarginPercent / 100);
        return Math.max(salePrice, minPrice);
    },

    /**
     * Validate price update
     */
    validatePrice: (
        newPrice: number,
        costPrice: number,
        minMarginPercent: number = 10
    ): { valid: boolean; error?: string } => {
        if (newPrice < 0) {
            return { valid: false, error: 'Price cannot be negative' };
        }

        const margin = priceSync.calculateMargin(newPrice, costPrice);
        if (margin < minMarginPercent) {
            return { valid: false, error: `Price must maintain at least ${minMarginPercent}% margin` };
        }

        return { valid: true };
    },

    /**
     * Calculate bulk price updates for marketplace
     */
    generateBulkPriceUpdates: (
        products: Product[],
        marketplace: string,
        rule?: MarketplacePriceRule
    ): PriceUpdate[] => {
        const updates: PriceUpdate[] = [];

        for (const product of products) {
            if (!product.marketplaceTargets?.includes(marketplace)) continue;

            for (const variant of product.variants) {
                const newPrice = priceSync.getMarketplacePrice(product, variant, marketplace, rule);

                updates.push({
                    productId: product.id,
                    variantId: variant.id,
                    originalPrice: variant.salePrice,
                    newPrice,
                    rule,
                    marketplace,
                    timestamp: new Date()
                });
            }
        }

        return updates;
    },

    /**
     * Simulate price changes (for preview/approval)
     */
    simulatePriceChange: (
        products: Product[],
        marketplace: string,
        rule: MarketplacePriceRule
    ): { product: Product; variant: ProductVariant; oldPrice: number; newPrice: number }[] => {
        const results = [];

        for (const product of products) {
            if (!product.marketplaceTargets?.includes(marketplace)) continue;

            for (const variant of product.variants) {
                const oldPrice = variant.salePrice;
                const newPrice = priceSync.applyPriceRule(oldPrice, rule);

                results.push({
                    product,
                    variant,
                    oldPrice,
                    newPrice
                });
            }
        }

        return results;
    },

    /**
     * Calculate revenue impact of price change
     */
    calculateImpact: (
        currentPrice: number,
        newPrice: number,
        estimatedMonthlySales: number
    ): { revenueChange: number; percentChange: number } => {
        const currentRevenue = currentPrice * estimatedMonthlySales;
        const newRevenue = newPrice * estimatedMonthlySales;
        const revenueChange = newRevenue - currentRevenue;
        const percentChange = (revenueChange / currentRevenue) * 100;

        return { revenueChange, percentChange };
    },

    /**
     * Get price history for a variant
     */
    getPriceHistory: (variant: ProductVariant): { date: Date; price: number }[] => {
        // This would typically come from historical data
        // For now, return current price
        return [{
            date: new Date(),
            price: variant.salePrice
        }];
    },

    /**
     * Detect price anomalies
     */
    detectAnomalies: (
        variant: ProductVariant,
        costPrice: number,
        maxMarginPercent: number = 80
    ): { anomaly: boolean; reason?: string } => {
        const margin = priceSync.calculateMargin(variant.salePrice, costPrice);

        if (margin > maxMarginPercent) {
            return {
                anomaly: true,
                reason: `Margin ${margin.toFixed(2)}% exceeds maximum ${maxMarginPercent}%`
            };
        }

        if (margin < 5) {
            return {
                anomaly: true,
                reason: `Margin ${margin.toFixed(2)}% is critically low (< 5%)`
            };
        }

        return { anomaly: false };
    }
};

export default priceSync;

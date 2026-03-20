import type { Product, ProductVariant } from '../../types';

export interface MarketingContentSyncConfig {
    syncTitles: boolean;
    syncDescriptions: boolean;
    syncTags: boolean;
    syncSocialCaptions: boolean;
}

export interface MarketingContentUpdate {
    productId: string;
    variantId: string;
    marketplace: string;
    title?: string;
    description?: string;
    tags?: string[];
    socialCaption?: string;
    timestamp: Date;
}

/**
 * Marketing content sync utilities for marketplace integration
 * - Sync product titles, descriptions, and marketing content
 * - Handle variant-specific marketing content
 * - Generate marketplace-specific content
 */
export const marketingSync = {
    /**
     * Prepare marketing content for a product variant
     */
    prepareVariantContent: (
        product: Product,
        variant: ProductVariant,
        marketplace: string,
        config: MarketingContentSyncConfig
    ): Partial<MarketingContentUpdate> => {
        const content: Partial<MarketingContentUpdate> = {
            productId: product.id,
            variantId: variant.id,
            marketplace
        };

        // Use variant-specific marketing content if available, otherwise fall back to product-level content
        if (config.syncTitles) {
            content.title = variant.marketingTitle || 
                           product.marketingContent?.title || 
                           `${product.name} - ${variant.name}`;
        }

        if (config.syncDescriptions) {
            content.description = variant.marketingDescription || 
                                product.marketingContent?.description || 
                                product.description;
        }

        if (config.syncTags) {
            content.tags = variant.marketingTags || 
                          (product.marketingContent?.title ? [product.marketingContent.title] : []) ||
                          [product.brand, product.category, product.model].filter(Boolean);
        }

        if (config.syncSocialCaptions) {
            content.socialCaption = variant.socialMediaCaption || 
                                  `Check out ${product.name} - ${variant.name}!`;
        }

        return content;
    },

    /**
     * Generate marketplace-specific content
     */
    generateMarketplaceContent: (
        baseContent: Partial<MarketingContentUpdate>,
        marketplace: string
    ): Partial<MarketingContentUpdate> => {
        const content = { ...baseContent };

        // Customize content based on marketplace
        switch (marketplace.toLowerCase()) {
            case 'facebook':
            case 'instagram':
                // Social media friendly content
                if (content.title) {
                    content.title = `${content.title} | Shop Now!`;
                }
                if (content.socialCaption) {
                    content.socialCaption = `${content.socialCaption} 🛒`;
                }
                break;
                
            case 'shopee':
                // E-commerce focused content
                if (content.title) {
                    content.title = `${content.title} - Official Store`;
                }
                break;
                
            case 'lazada':
                // E-commerce focused content
                if (content.title) {
                    content.title = `[Official] ${content.title}`;
                }
                break;
                
            case 'tiktok':
                // Short, catchy content
                if (content.title && content.title.length > 50) {
                    content.title = content.title.substring(0, 47) + '...';
                }
                if (content.socialCaption) {
                    content.socialCaption = `🔥 ${content.socialCaption} 🔥`;
                }
                break;
        }

        return content;
    },

    /**
     * Generate bulk marketing content updates
     */
    generateBulkContentUpdates: (
        products: Product[],
        marketplace: string,
        config: MarketingContentSyncConfig
    ): MarketingContentUpdate[] => {
        const updates: MarketingContentUpdate[] = [];

        for (const product of products) {
            // Skip products not targeted for this marketplace
            if (product.marketplaceTargets && !product.marketplaceTargets.includes(marketplace)) {
                continue;
            }

            for (const variant of product.variants) {
                const baseContent = this.prepareVariantContent(product, variant, marketplace, config);
                const marketplaceContent = this.generateMarketplaceContent(baseContent, marketplace);
                
                updates.push({
                    ...marketplaceContent,
                    productId: product.id,
                    variantId: variant.id,
                    marketplace,
                    timestamp: new Date()
                } as MarketingContentUpdate);
            }
        }

        return updates;
    },

    /**
     * Validate marketing content
     */
    validateContent: (
        content: MarketingContentUpdate,
        marketplace: string
    ): { valid: boolean; errors: string[] } => {
        const errors: string[] = [];

        // Marketplace-specific validations
        switch (marketplace.toLowerCase()) {
            case 'facebook':
            case 'instagram':
                if (content.title && content.title.length > 100) {
                    errors.push('Title exceeds 100 characters for social media');
                }
                if (content.socialCaption && content.socialCaption.length > 2200) {
                    errors.push('Social caption exceeds 2200 characters');
                }
                break;
                
            case 'shopee':
            case 'lazada':
                if (content.title && content.title.length > 120) {
                    errors.push('Title exceeds 120 characters for e-commerce platform');
                }
                if (content.description && content.description.length > 3000) {
                    errors.push('Description exceeds 3000 characters');
                }
                break;
                
            case 'tiktok':
                if (content.title && content.title.length > 60) {
                    errors.push('Title exceeds 60 characters for TikTok');
                }
                break;
        }

        return {
            valid: errors.length === 0,
            errors
        };
    }
};

export default marketingSync;
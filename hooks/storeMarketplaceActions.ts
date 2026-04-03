type StoreContext = {
    set: (updater: any) => void;
    get: () => any;
};

const pushNotification = (
    ctx: StoreContext,
    type: 'success' | 'error',
    title: string,
    message: string
) => {
    const notification = {
        id: `NOTIF-${Date.now()}`,
        type,
        title,
        message,
        timestamp: new Date(),
        read: false
    };

    ctx.set((state: any) => ({
        notifications: [notification, ...state.notifications]
    }));
};

export const syncShopeeOrders = async (ctx: StoreContext) => {
    try {
        const state = ctx.get();
        if (!state.shopeeSettings.isConnected) return;

        const ShopeeAPI = (await import('../utils/marketplace/shopeeAPI')).default;
        const shopeeAPI = new ShopeeAPI({
            partnerId: state.shopeeSettings.partnerId,
            secretKey: state.shopeeSettings.secretKey,
            shopId: state.shopeeSettings.shopId
        });

        const { orders } = await shopeeAPI.fetchOrders({ pageSize: 100 });

        ctx.set(() => ({
            shopeeOrders: orders.map((o: any) => ({
                orderSn: o.order_sn,
                orderStatus: o.order_status,
                createTime: o.create_time,
                totalAmount: o.total_amount,
                buyerUsername: o.buyer_username,
                items: o.items || []
            }))
        }));

        pushNotification(ctx, 'success', 'Shopee Sync', `Successfully synced ${orders.length} orders`);
    } catch (error: any) {
        console.error('Shopee sync error:', error);
        pushNotification(ctx, 'error', 'Shopee Sync Failed', error.message || 'Failed to sync Shopee orders');
    }
};

export const syncLazadaOrders = async (ctx: StoreContext) => {
    try {
        const state = ctx.get();
        if (!state.lazadaSettings.isConnected) return;

        const LazadaAPI = (await import('../utils/marketplace/lazadaAPI')).default;
        const lazadaAPI = new LazadaAPI({
            appKey: state.lazadaSettings.appKey,
            appSecret: state.lazadaSettings.appSecret,
            accessToken: state.lazadaSettings.accessToken
        });

        const { orders } = await lazadaAPI.fetchOrders({ limit: 100 });

        ctx.set(() => ({
            lazadaOrders: orders.map((o: any) => ({
                orderId: o.order_id,
                status: o.status,
                price: o.price,
                createdAt: o.created_at,
                customerName: o.customer_name,
                items: o.items || []
            }))
        }));

        pushNotification(ctx, 'success', 'Lazada Sync', `Successfully synced ${orders.length} orders`);
    } catch (error: any) {
        console.error('Lazada sync error:', error);
        pushNotification(ctx, 'error', 'Lazada Sync Failed', error.message || 'Failed to sync Lazada orders');
    }
};

export const syncMetaCatalog = async (ctx: StoreContext) => {
    try {
        const state = ctx.get();
        if (!state.metaSettings.isConnected) return;

        const MetaAPI = (await import('../utils/marketplace/metaAPI')).default;
        const metaAPI = new MetaAPI({
            accessToken: state.metaSettings.accessToken,
            catalogId: state.metaSettings.catalogId,
            pageId: state.metaSettings.pageId,
            businessId: state.metaSettings.businessId,
            pixelId: state.metaSettings.pixelId
        });

        const { products } = await metaAPI.fetchCatalogProducts({ limit: 100 });

        ctx.set((state: any) => ({
            products: state.products.map((product: any) => ({
                ...product
            }))
        }));

        pushNotification(ctx, 'success', 'Meta Catalog Sync', `Successfully synced ${products.length} products`);
    } catch (error: any) {
        console.error('Meta sync error:', error);
        pushNotification(ctx, 'error', 'Meta Sync Failed', error.message || 'Failed to sync Meta catalog');
    }
};

export const syncTikTokOrders = async (ctx: StoreContext) => {
    try {
        const state = ctx.get();
        if (!state.tikTokSettings.isConnected) return;

        const TikTokAPI = (await import('../utils/marketplace/tiktokAPI')).default;
        const tiktokAPI = new TikTokAPI({
            appKey: state.tikTokSettings.appKey,
            appSecret: state.tikTokSettings.appSecret,
            accessToken: state.tikTokSettings.accessToken,
            shopId: state.tikTokSettings.shopId
        });

        const { orders } = await tiktokAPI.fetchOrders({ pageSize: 100 });

        ctx.set(() => ({
            tikTokOrders: orders.map((o: any) => ({
                orderId: o.order_id,
                orderStatus: o.order_status,
                createTime: o.create_time,
                totalAmount: o.total_amount,
                buyerName: o.buyer_name,
                lineItems: o.line_items || []
            }))
        }));

        pushNotification(ctx, 'success', 'TikTok Sync', `Successfully synced ${orders.length} orders`);
    } catch (error: any) {
        console.error('TikTok sync error:', error);
        pushNotification(ctx, 'error', 'TikTok Sync Failed', error.message || 'Failed to sync TikTok orders');
    }
};

const getMarketingVariants = (product: any) => {
    return product.variants.map((variant: any) => ({
        variantId: variant.id,
        marketingData: {
            name: variant.marketingTitle || product.marketingContent?.title || `${product.name} - ${variant.name}`,
            description: variant.marketingDescription || product.marketingContent?.description || product.description,
            tags: variant.marketingTags || (product.marketingContent?.title ? [product.marketingContent.title] : []) ||
                [product.brand, product.category, product.model].filter(Boolean)
        }
    }));
};

const requireConnectedProduct = (state: any, productId: string) => {
    const product = state.products.find((p: any) => p.id === productId);
    if (!product) {
        throw new Error('Product not found');
    }
    return product;
};

export const syncProductMarketingToShopee = async (ctx: StoreContext, productId: string) => {
    try {
        const state = ctx.get();
        if (!state.shopeeSettings.isConnected) return;

        const product = requireConnectedProduct(state, productId);
        const ShopeeAPI = (await import('../utils/marketplace/shopeeAPI')).default;
        const shopeeAPI = new ShopeeAPI({
            partnerId: state.shopeeSettings.partnerId,
            secretKey: state.shopeeSettings.secretKey,
            shopId: state.shopeeSettings.shopId
        });

        const results = [];
        for (const variant of getMarketingVariants(product)) {
            results.push(await shopeeAPI.updateProductMarketing(variant.variantId, variant.marketingData));
        }

        pushNotification(ctx, 'success', 'Shopee Marketing Sync', `Successfully synced marketing content for ${results.filter(Boolean).length} variants`);
    } catch (error: any) {
        console.error('Shopee marketing sync error:', error);
        pushNotification(ctx, 'error', 'Shopee Marketing Sync Failed', error.message || 'Failed to sync marketing content to Shopee');
    }
};

export const syncProductMarketingToLazada = async (ctx: StoreContext, productId: string) => {
    try {
        const state = ctx.get();
        if (!state.lazadaSettings.isConnected) return;

        const product = requireConnectedProduct(state, productId);
        const LazadaAPI = (await import('../utils/marketplace/lazadaAPI')).default;
        const lazadaAPI = new LazadaAPI({
            appKey: state.lazadaSettings.appKey,
            appSecret: state.lazadaSettings.appSecret,
            accessToken: state.lazadaSettings.accessToken
        });

        const results = [];
        for (const variant of getMarketingVariants(product)) {
            results.push(await lazadaAPI.updateProductMarketing(variant.variantId, variant.marketingData));
        }

        pushNotification(ctx, 'success', 'Lazada Marketing Sync', `Successfully synced marketing content for ${results.filter(Boolean).length} variants`);
    } catch (error: any) {
        console.error('Lazada marketing sync error:', error);
        pushNotification(ctx, 'error', 'Lazada Marketing Sync Failed', error.message || 'Failed to sync marketing content to Lazada');
    }
};

export const syncProductMarketingToTikTok = async (ctx: StoreContext, productId: string) => {
    try {
        const state = ctx.get();
        if (!state.tikTokSettings.isConnected) return;

        const product = requireConnectedProduct(state, productId);
        const TikTokAPI = (await import('../utils/marketplace/tiktokAPI')).default;
        const tiktokAPI = new TikTokAPI({
            appKey: state.tikTokSettings.appKey,
            appSecret: state.tikTokSettings.appSecret,
            accessToken: state.tikTokSettings.accessToken,
            shopId: state.tikTokSettings.shopId
        });

        const results = [];
        for (const variant of getMarketingVariants(product)) {
            results.push(await tiktokAPI.updateProductMarketing(variant.variantId, variant.marketingData));
        }

        pushNotification(ctx, 'success', 'TikTok Marketing Sync', `Successfully synced marketing content for ${results.filter(Boolean).length} variants`);
    } catch (error: any) {
        console.error('TikTok marketing sync error:', error);
        pushNotification(ctx, 'error', 'TikTok Marketing Sync Failed', error.message || 'Failed to sync marketing content to TikTok');
    }
};

export const syncProductMarketingToMeta = async (ctx: StoreContext, productId: string) => {
    try {
        const state = ctx.get();
        if (!state.metaSettings.isConnected) return;

        const product = requireConnectedProduct(state, productId);
        const MetaAPI = (await import('../utils/marketplace/metaAPI')).default;
        const metaAPI = new MetaAPI({
            accessToken: state.metaSettings.accessToken,
            catalogId: state.metaSettings.catalogId,
            pageId: state.metaSettings.pageId,
            businessId: state.metaSettings.businessId,
            pixelId: state.metaSettings.pixelId
        });

        const results = [];
        for (const variant of getMarketingVariants(product)) {
            results.push(await metaAPI.updateProductMarketing(variant.variantId, variant.marketingData));
        }

        pushNotification(ctx, 'success', 'Meta Marketing Sync', `Successfully synced marketing content for ${results.filter(Boolean).length} variants`);
    } catch (error: any) {
        console.error('Meta marketing sync error:', error);
        pushNotification(ctx, 'error', 'Meta Marketing Sync Failed', error.message || 'Failed to sync marketing content to Meta');
    }
};

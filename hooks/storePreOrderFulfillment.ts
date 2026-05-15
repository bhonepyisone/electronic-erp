import { Timestamp, collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import type { Product } from '../types';
import { applyInventoryMovementToVariant, shouldForceProductOffline } from './inventoryMovement';
import { executeRequest } from '../utils/marketplace/UniversalMarketplaceService';
import { resolveProductForInventoryMutation } from '../services/firestore/product-resolution';

type StoreContext = {
    set: (updater: any) => void;
    get: () => any;
};

export const fulfillPreOrder = async (
    ctx: StoreContext,
    preOrderId: string,
    fulfillmentStatus: string,
    trackingNumber?: string
) => {
    const preOrder = ctx.get().preOrders.find((po: any) => po.id === preOrderId);
    if (!preOrder) {
        throw new Error(`Pre-order ${preOrderId} not found`);
    }

    const branchId = preOrder.branchId || ctx.get().currentBranchId;
    const actualDeliveryDate = new Date();

    if (db) {
        const batch = writeBatch(db);
        const allowNegativeStock = ctx.get().appSettings.inventory.enableNegativeStock;
        const aggregatedItems = new Map<string, { productId: string; variantId: string; quantity: number }>();
        const updatedProducts = new Map<string, Product>();

        for (const item of preOrder.items) {
            const mapKey = `${item.productId}::${item.variantId}`;
            const existingItem = aggregatedItems.get(mapKey);
            if (existingItem) {
                existingItem.quantity += item.quantity;
            } else {
                aggregatedItems.set(mapKey, {
                    productId: item.productId,
                    variantId: item.variantId,
                    quantity: item.quantity
                });
            }
        }

        for (const aggregatedItem of aggregatedItems.values()) {
            const resolvedProduct = await resolveProductForInventoryMutation(
                ctx.get().products,
                aggregatedItem.productId,
                aggregatedItem.variantId,
                branchId
            );

            if (!resolvedProduct) {
                throw new Error(`Product ${aggregatedItem.productId} not found while fulfilling pre-order ${preOrderId}`);
            }

            const resolvedProductId = resolvedProduct.id;
            let workingProduct = updatedProducts.get(resolvedProductId) || resolvedProduct;

            const variants = [...(workingProduct.variants || [])];
            const variantIndex = variants.findIndex((variant) => variant.id === aggregatedItem.variantId);
            if (variantIndex === -1) {
                throw new Error(`Variant ${aggregatedItem.variantId} not found for product ${resolvedProductId}`);
            }

            const movementResult = applyInventoryMovementToVariant(
                {
                    ...variants[variantIndex],
                    productId: resolvedProductId
                },
                branchId,
                aggregatedItem.quantity,
                'sale',
                preOrderId,
                allowNegativeStock
            );
            variants[variantIndex] = movementResult.variant;

            const isOffline = shouldForceProductOffline(variants);
            const nextProduct = {
                ...workingProduct,
                variants,
                live: isOffline ? false : workingProduct.live
            };

            // Sync zero stock to marketplaces for any variant with no available items
            if (workingProduct.marketplaceTargets?.length) {
                const targets = workingProduct.marketplaceTargets;
                variants.forEach(v => {
                    const availCount = (v.availableItems && Array.isArray(v.availableItems)) ? v.availableItems.length : v.quantity;
                    if (availCount <= 0) {
                        targets.forEach(mp => {
                            executeRequest(mp, 'updateStock', {
                                productId: resolvedProductId,
                                variantId: v.id,
                                sku: v.sku,
                                quantity: 0,
                            }).catch(err => console.error(`[MarketplaceSync] Failed to zero ${mp}:`, err));
                        });
                    }
                });
            }

            updatedProducts.set(resolvedProductId, nextProduct);
            batch.update(doc(db, 'products', resolvedProductId), { variants });
        }

        preOrder.items.forEach((item: any) => {
            const logRef = doc(collection(db, 'inventoryLogs'));
            batch.set(logRef, {
                productId: item.productId,
                variantId: item.variantId,
                branchId,
                type: 'Sale',
                quantityChange: -item.quantity,
                costImpact: (item.totalPrice || 0),
                notes: `Pre-order fulfillment ${preOrderId}`,
                date: Timestamp.now()
            });
        });

        batch.update(doc(db, 'preOrders', preOrderId), {
            status: 'fulfilled',
            fulfillmentStatus,
            actualDeliveryDate: Timestamp.fromDate(actualDeliveryDate),
            trackingNumber: trackingNumber || null,
            updatedAt: serverTimestamp()
        });

        await batch.commit();

        ctx.set((state: any) => ({
            products: state.products.map((product: Product) => updatedProducts.get(product.id) || product),
            preOrders: state.preOrders.map((po: any) =>
                po.id === preOrderId
                    ? {
                        ...po,
                        status: 'fulfilled',
                        fulfillmentStatus,
                        actualDeliveryDate,
                        trackingNumber,
                        updatedAt: new Date()
                    }
                    : po
            )
        }));
    } else {
        ctx.set((state: any) => ({
            preOrders: state.preOrders.map((po: any) =>
                po.id === preOrderId
                    ? {
                        ...po,
                        status: 'fulfilled',
                        fulfillmentStatus,
                        actualDeliveryDate,
                        trackingNumber,
                        updatedAt: new Date()
                    }
                    : po
            )
        }));
    }

    ctx.get().addNotification({
        type: 'success',
        title: 'Pre-Order Fulfilled',
        message: `Pre-order ${preOrderId} has been fulfilled`,
        moduleId: 'preorder'
    });
};

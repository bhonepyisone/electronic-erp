import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import type { Product } from '../../types';
import { fetchProductsOnce } from './product.service';

const findProductByProductOrVariant = (
    products: Product[],
    productId: string,
    variantId: string
): Product | undefined => {
    return products.find((product) => product.id === productId)
        || products.find((product) => (product.variants || []).some((variant) => variant.id === variantId))
        || products.find((product) => (product.variants || []).some((variant) => variant.productId === productId));
};

export const resolveProductForInventoryMutation = async (
    products: Product[],
    productId: string,
    variantId: string,
    branchId?: string
): Promise<Product | null> => {
    const localMatch = findProductByProductOrVariant(products, productId, variantId);
    if (localMatch) {
        return localMatch;
    }

    if (branchId) {
        try {
            const branchProducts = await fetchProductsOnce(branchId, 'createdAt', 'desc');
            const branchMatch = findProductByProductOrVariant(branchProducts, productId, variantId);
            if (branchMatch) {
                return branchMatch;
            }
        } catch (error) {
            console.warn(`Failed to refresh products for branch ${branchId} while resolving ${productId}:`, error);
        }
    }

    if (!db) {
        return null;
    }

    try {
        const productSnap = await getDoc(doc(db, 'products', productId));
        if (!productSnap.exists()) {
            return null;
        }

        return {
            id: productSnap.id,
            ...(productSnap.data() as Product)
        };
    } catch (error) {
        console.warn(`Failed to fetch product ${productId} directly while resolving inventory mutation:`, error);
        return null;
    }
};

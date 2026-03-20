import { Product } from '../types';
import { db } from '../firebase';
import { doc, setDoc, deleteDoc, getDoc, collection, query, getDocs } from 'firebase/firestore';

/**
 * Sync a product to the public store if it's marked as live
 * @param product The product to sync
 */
export const syncProductToPublicStore = async (product: Product) => {
  try {
    if (product.live) {
      // If product is live, add/update it in the publicProducts collection
      await setDoc(doc(db, 'publicProducts', product.id), {
        ...product,
        // Only include fields that should be visible in the public store
        name: product.name,
        brand: product.brand,
        model: product.model,
        category: product.category,
        supplier: product.supplier,
        description: product.description,
        specs: product.specs,
        remark: product.remark,
        images: product.images,
        variants: product.variants,
        salesType: product.salesType,
        marketplaceTargets: product.marketplaceTargets,
        condition: product.condition,
        productStatus: product.productStatus,
        createdAt: product.createdAt,
        live: product.live,
        // Exclude sensitive information
      });
      console.log(`Product ${product.id} synced to public store`);
    } else {
      // If product is not live, remove it from the publicProducts collection
      const publicProductRef = doc(db, 'publicProducts', product.id);
      const publicProductSnap = await getDoc(publicProductRef);
      
      if (publicProductSnap.exists()) {
        await deleteDoc(publicProductRef);
        console.log(`Product ${product.id} removed from public store`);
      }
    }
  } catch (error) {
    console.error('Error syncing product to public store:', error);
    throw error;
  }
};

/**
 * Sync all live products from the main products collection to publicProducts
 */
export const syncAllLiveProductsToPublicStore = async () => {
  try {
    // Get all products from the main collection
    const productsQuery = query(collection(db, 'products'));
    const productsSnapshot = await getDocs(productsQuery);
    
    let syncedCount = 0;
    let removedCount = 0;
    
    for (const docSnapshot of productsSnapshot.docs) {
      const product = { id: docSnapshot.id, ...docSnapshot.data() } as Product;
      
      if (product.live) {
        // Sync live product to public store
        await setDoc(doc(db, 'publicProducts', product.id), {
          ...product,
          // Only include fields that should be visible in the public store
          name: product.name,
          brand: product.brand,
          model: product.model,
          category: product.category,
          supplier: product.supplier,
          description: product.description,
          specs: product.specs,
          remark: product.remark,
          images: product.images,
          variants: product.variants,
          salesType: product.salesType,
          marketplaceTargets: product.marketplaceTargets,
          condition: product.condition,
          productStatus: product.productStatus,
          createdAt: product.createdAt,
          live: product.live,
        });
        syncedCount++;
      } else {
        // Remove non-live product from public store if it exists
        const publicProductRef = doc(db, 'publicProducts', product.id);
        const publicProductSnap = await getDoc(publicProductRef);
        
        if (publicProductSnap.exists()) {
          await deleteDoc(publicProductRef);
          removedCount++;
        }
      }
    }
    
    console.log(`Synced ${syncedCount} live products to public store, removed ${removedCount} non-live products`);
    return { syncedCount, removedCount };
  } catch (error) {
    console.error('Error syncing all live products to public store:', error);
    throw error;
  }
};

/**
 * Remove a product from the public store
 * @param productId The ID of the product to remove
 */
export const removeProductFromPublicStore = async (productId: string) => {
  try {
    const publicProductRef = doc(db, 'publicProducts', productId);
    await deleteDoc(publicProductRef);
    console.log(`Product ${productId} removed from public store`);
  } catch (error) {
    console.error('Error removing product from public store:', error);
    throw error;
  }
};
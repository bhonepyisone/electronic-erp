import { collection, getDocs, query, where, addDoc, doc, getDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import type { Marketplace, MarketplaceConfig } from '../../types';

const SHOPEE_CONFIG: MarketplaceConfig = {
  baseUrl: 'https://partner.shopeemall.com/api/v2',
  authType: 'HMAC_SHA256',
  endpoints: { updateStock: '/products/update_stock', getOrders: '/orders/list' },
  fieldMapping: { quantity: 'stock', ecommercePrice: 'original_price' },
};

const LAZADA_CONFIG: MarketplaceConfig = {
  baseUrl: 'https://api.lazada.com/rest',
  authType: 'HMAC_SHA256',
  endpoints: { updateStock: '/product/stock/set', getOrders: '/orders/get' },
  fieldMapping: { quantity: 'sold_stock', ecommercePrice: 'price' },
};

const TIKTOK_CONFIG: MarketplaceConfig = {
  baseUrl: 'https://open-api.tiktokshop.com/v202312',
  authType: 'Bearer',
  endpoints: { updateStock: '/product/stock/update', getOrders: '/order/search' },
  fieldMapping: { quantity: 'stock', ecommercePrice: 'price' },
};

const META_CONFIG: MarketplaceConfig = {
  baseUrl: 'https://graph.facebook.com/v18.0',
  authType: 'OAuth2',
  endpoints: { updateStock: '/catalog/products/update', getOrders: '' },
  fieldMapping: { quantity: 'inventory', ecommercePrice: 'price' },
};

const EBAY_CONFIG: MarketplaceConfig = {
  baseUrl: 'https://api.ebay.com/sell/inventory/v1',
  authType: 'OAuth2',
  endpoints: { updateStock: '/inventory_item', getOrders: '/order' },
  fieldMapping: { quantity: 'quantity', ecommercePrice: 'price' },
};

const AMAZON_CONFIG: MarketplaceConfig = {
  baseUrl: 'https://sellingpartnerapi.amazon.com',
  authType: 'OAuth2',
  endpoints: { updateStock: '/listings/2021-08-01/items', getOrders: '/orders/v0/orders' },
  fieldMapping: { quantity: 'quantity', ecommercePrice: 'price' },
};

export const PLATFORM_CONFIGS: Record<string, MarketplaceConfig> = {
  Shopee: SHOPEE_CONFIG,
  Lazada: LAZADA_CONFIG,
  TikTok: TIKTOK_CONFIG,
  Meta: META_CONFIG,
  eBay: EBAY_CONFIG,
  Amazon: AMAZON_CONFIG,
};

const REQUIRED_MARKETPLACES: Omit<Marketplace, 'enabled'>[] = [
  { key: 'Shopee-Laptops', label: 'Shopee - Laptops', platform: 'Shopee', brand: 'Laptops', color: '#F16A25', config: SHOPEE_CONFIG, credentials: { appKey: '', appSecret: '', accessToken: '' } },
  { key: 'Shopee-Parts', label: 'Shopee - Parts', platform: 'Shopee', brand: 'Parts', color: '#F16A25', config: SHOPEE_CONFIG, credentials: { appKey: '', appSecret: '', accessToken: '' } },
  { key: 'Lazada-Laptops', label: 'Lazada - Laptops', platform: 'Lazada', brand: 'Laptops', color: '#0066CC', config: LAZADA_CONFIG, credentials: { appKey: '', appSecret: '', accessToken: '' } },
  { key: 'Lazada-Parts', label: 'Lazada - Parts', platform: 'Lazada', brand: 'Parts', color: '#0066CC', config: LAZADA_CONFIG, credentials: { appKey: '', appSecret: '', accessToken: '' } },
  { key: 'Shopee-Casterly', label: 'Shopee - Casterly', platform: 'Shopee', brand: 'Casterly', color: '#F16A25', config: SHOPEE_CONFIG, credentials: { appKey: '', appSecret: '', accessToken: '' } },
  { key: 'Lazada-Casterly', label: 'Lazada - Casterly', platform: 'Lazada', brand: 'Casterly', color: '#0066CC', config: LAZADA_CONFIG, credentials: { appKey: '', appSecret: '', accessToken: '' } },
  { key: 'Tiktok-Casterly', label: 'TikTok - Casterly', platform: 'TikTok', brand: 'Casterly', color: '#000000', config: TIKTOK_CONFIG, credentials: { appKey: '', appSecret: '', accessToken: '' } },
  { key: 'Meta-JM505', label: 'Meta - JM505', platform: 'Meta', brand: 'JM505', color: '#1877F2', config: META_CONFIG, credentials: { appKey: '', appSecret: '', accessToken: '' } },
  { key: 'Ebay-JM505', label: 'eBay - JM505', platform: 'eBay', brand: 'JM505', color: '#F2C200', config: EBAY_CONFIG, credentials: { appKey: '', appSecret: '', accessToken: '' } },
  { key: 'Amazon-JM505', label: 'Amazon - JM505', platform: 'Amazon', brand: 'JM505', color: '#FF9900', config: AMAZON_CONFIG, credentials: { appKey: '', appSecret: '', accessToken: '' } },
  { key: 'Ebay-Casterly', label: 'eBay - Casterly', platform: 'eBay', brand: 'Casterly', color: '#F2C200', config: EBAY_CONFIG, credentials: { appKey: '', appSecret: '', accessToken: '' } },
  { key: 'Amazon-Casterly', label: 'Amazon - Casterly', platform: 'Amazon', brand: 'Casterly', color: '#FF9900', config: AMAZON_CONFIG, credentials: { appKey: '', appSecret: '', accessToken: '' } },
];

// Marketplace Service - Singleton Pattern
let marketplaceInitDone = false;

export const ensureMarketplacesExist = async (): Promise<void> => {
  // Singleton guard - prevent multiple initializations
  if (marketplaceInitDone) {
    console.log('Marketplaces already initialized, skipping...');
    return;
  }
  
  try {
    console.count("🔥 Marketplace init called");
    console.log('Checking for existing marketplaces...');
    
    // Check if marketplaces collection exists and has data
    const marketplacesRef = collection(db, 'marketplaces');
    const snapshot = await getDocs(query(marketplacesRef));
    
    // Get existing marketplace keys to check against
    const existingMarketplaces = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }) as Marketplace & { id: string });
    
    // Identify duplicates and keep only the first occurrence of each key
    const seenKeys = new Map<string, { id: string }>();
    const duplicatesToDelete: { id: string }[] = [];
    
    for (const mp of existingMarketplaces) {
      if (seenKeys.has(mp.key)) {
        // Mark duplicate for deletion
        duplicatesToDelete.push({ id: mp.id });
      } else {
        // Keep track of first occurrence
        seenKeys.set(mp.key, { id: mp.id });
      }
    }
    
    // Delete duplicate documents
    if (duplicatesToDelete.length > 0) {
      console.log(`Deleting ${duplicatesToDelete.length} duplicate marketplace documents...`);
      for (const dup of duplicatesToDelete) {
        await deleteDoc(doc(marketplacesRef, dup.id));
        console.log(`Deleted duplicate marketplace document with ID: ${dup.id}`);
      }
    }
    
    // Get unique existing keys after cleanup
    const uniqueExistingKeys = new Set(seenKeys.keys());
    
    console.log(`Found ${uniqueExistingKeys.size} unique existing marketplaces. Seeding any missing ones...`);
    
    let addedCount = 0;
    let backfillCount = 0;
    for (const requiredMp of REQUIRED_MARKETPLACES) {
      if (!uniqueExistingKeys.has(requiredMp.key)) {
        const newMarketplace: Marketplace = {
          ...requiredMp,
          enabled: true
        };
        
        try {
          await addDoc(marketplacesRef, newMarketplace);
          console.log(`Added missing marketplace: ${requiredMp.key}`);
          addedCount++;
        } catch (error: any) {
          // Ignore "Document already exists" errors
          if (error.code !== 'already-exists' && error.code !== 'resource-exhausted') {
            console.error(`Error adding missing marketplace ${requiredMp.key}:`, error);
            throw error;
          } else {
            console.log(`Marketplace ${requiredMp.key} already exists, skipping.`);
          }
        }
        
        // Small delay to reduce race condition
        await new Promise(resolve => setTimeout(resolve, 100));
      } else {
        // Backfill missing config and credentials on existing documents
        const existingId = seenKeys.get(requiredMp.key)?.id;
        if (existingId) {
          const existingDocRef = doc(marketplacesRef, existingId);
          const existingSnap = await getDoc(existingDocRef);
          const existingData = existingSnap.data() || {};
          
          if (!existingData.config || !existingData.credentials) {
            await updateDoc(existingDocRef, {
              config: existingData.config || requiredMp.config,
              credentials: existingData.credentials || requiredMp.credentials,
            });
            console.log(`Backfilled config/credentials for marketplace: ${requiredMp.key}`);
            backfillCount++;
          }
        }
      }
    }
    
    if (addedCount > 0) {
      console.log(`Added ${addedCount} missing marketplaces`);
    } else if (backfillCount > 0) {
      console.log(`Backfilled ${backfillCount} existing marketplaces with config/credentials`);
    } else {
      console.log('All required marketplaces already exist with full config.');
    }
    
    // Mark initialization as complete
    marketplaceInitDone = true;
    console.log('✅ Marketplace initialization completed - singleton locked');
  } catch (error) {
    console.error('Error ensuring marketplaces exist:', error);
    throw error;
  }
};

export const getEnabledMarketplaces = async (): Promise<Marketplace[]> => {
  try {
    const marketplacesRef = collection(db, 'marketplaces');
    const q = query(marketplacesRef, where('enabled', '==', true));
    const snapshot = await getDocs(q);
    
    const marketplaces: Marketplace[] = [];
    const seenKeys = new Set();
    
    snapshot.forEach(doc => {
      const marketplace = { id: doc.id, ...doc.data() } as Marketplace & { id: string };
      if (!seenKeys.has(marketplace.key)) {
        marketplaces.push(marketplace);
        seenKeys.add(marketplace.key);
      }
    });
    
    console.log(`Loaded ${marketplaces.length} enabled marketplaces:`, marketplaces.map(m => m.key));
    return marketplaces;
  } catch (error) {
    console.error('Error getting enabled marketplaces:', error);
    throw error;
  }
};

// Role-checking wrapper for marketplace initialization
export const initializeMarketplacesForRole = async (userRole: string): Promise<boolean> => {
  // Only allow admin and super-admin roles to initialize marketplaces
  if (userRole === 'admin' || userRole === 'super-admin') {
    try {
      await ensureMarketplacesExist();
      return true;
    } catch (error) {
      console.error('Failed to initialize marketplaces:', error);
      return false;
    }
  } else {
    console.log('Skipping marketplace initialization - insufficient permissions for role:', userRole);
    return false;
  }
};

// Interface extending with ID for documents
export interface MarketplaceWithId extends Marketplace {
  id: string;
}

// Fetch a single marketplace by key with full config & credentials
export const getMarketplaceWithConfig = async (marketplaceKey: string): Promise<MarketplaceWithId | null> => {
  try {
    const marketplacesRef = collection(db, 'marketplaces');
    const q = query(marketplacesRef, where('key', '==', marketplaceKey));
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      console.warn(`Marketplace not found: ${marketplaceKey}`);
      return null;
    }

    const docSnap = snapshot.docs[0];
    return { id: docSnap.id, ...docSnap.data() } as MarketplaceWithId;
  } catch (error) {
    console.error(`Error fetching marketplace config for ${marketplaceKey}:`, error);
    throw error;
  }
};

// Fetch all marketplaces with their full config & credentials
export const getAllMarketplacesWithConfig = async (): Promise<MarketplaceWithId[]> => {
  try {
    const marketplacesRef = collection(db, 'marketplaces');
    const snapshot = await getDocs(marketplacesRef);

    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as MarketplaceWithId[];
  } catch (error) {
    console.error('Error fetching all marketplaces with config:', error);
    throw error;
  }
};
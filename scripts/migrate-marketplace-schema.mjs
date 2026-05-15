import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';
import process from 'process';
import dotenv from 'dotenv';

dotenv.config();

const serviceAccountPath =
  process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
  path.resolve(process.cwd(), 'serviceAccountKey.json');

if (!fs.existsSync(serviceAccountPath)) {
  console.error('Service account key not found at:', serviceAccountPath);
  process.exit(1);
}

const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  projectId: serviceAccount.project_id,
});

const db = admin.firestore();

// Platform config definitions (mirrors marketplace.service.ts)
const PLATFORM_CONFIGS = {
  Shopee: {
    baseUrl: 'https://partner.shopeemall.com/api/v2',
    authType: 'HMAC_SHA256',
    endpoints: { updateStock: '/products/update_stock', getOrders: '/orders/list' },
    fieldMapping: { quantity: 'stock', ecommercePrice: 'original_price' },
  },
  Lazada: {
    baseUrl: 'https://api.lazada.com/rest',
    authType: 'HMAC_SHA256',
    endpoints: { updateStock: '/product/stock/set', getOrders: '/orders/get' },
    fieldMapping: { quantity: 'sold_stock', ecommercePrice: 'price' },
  },
  TikTok: {
    baseUrl: 'https://open-api.tiktokshop.com/v202312',
    authType: 'Bearer',
    endpoints: { updateStock: '/product/stock/update', getOrders: '/order/search' },
    fieldMapping: { quantity: 'stock', ecommercePrice: 'price' },
  },
  Meta: {
    baseUrl: 'https://graph.facebook.com/v18.0',
    authType: 'OAuth2',
    endpoints: { updateStock: '/catalog/products/update', getOrders: '' },
    fieldMapping: { quantity: 'inventory', ecommercePrice: 'price' },
  },
  eBay: {
    baseUrl: 'https://api.ebay.com/sell/inventory/v1',
    authType: 'OAuth2',
    endpoints: { updateStock: '/inventory_item', getOrders: '/order' },
    fieldMapping: { quantity: 'quantity', ecommercePrice: 'price' },
  },
  Amazon: {
    baseUrl: 'https://sellingpartnerapi.amazon.com',
    authType: 'OAuth2',
    endpoints: { updateStock: '/listings/2021-08-01/items', getOrders: '/orders/v0/orders' },
    fieldMapping: { quantity: 'quantity', ecommercePrice: 'price' },
  },
};

const EMPTY_CREDENTIALS = { appKey: '', appSecret: '', accessToken: '' };

async function migrateMarketplaces() {
  console.log('Starting marketplace schema migration...\n');

  const marketplacesRef = db.collection('marketplaces');
  const snapshot = await marketplacesRef.get();

  if (snapshot.empty) {
    console.log('No marketplace documents found. Nothing to migrate.');
    return;
  }

  console.log(`Found ${snapshot.size} marketplace document(s).\n`);

  let updatedCount = 0;
  let skippedCount = 0;

  for (const doc of snapshot.docs) {
    const data = doc.data();
    const platform = data.platform;

    if (!platform) {
      console.warn(`  ⚠ Document ${doc.id} has no 'platform' field. Skipping.`);
      skippedCount++;
      continue;
    }

    const config = PLATFORM_CONFIGS[platform];

    if (!config) {
      console.warn(`  ⚠ No config definition for platform "${platform}" (doc: ${doc.id}). Skipping.`);
      skippedCount++;
      continue;
    }

    const hasConfig = data.config && typeof data.config === 'object';
    const hasCredentials = data.credentials && typeof data.credentials === 'object';

    if (hasConfig && hasCredentials) {
      console.log(`  ✓ ${data.key || doc.id} already has config and credentials. Skipping.`);
      skippedCount++;
      continue;
    }

    const updateData = {};

    if (!hasConfig) {
      updateData.config = config;
    }

    if (!hasCredentials) {
      updateData.credentials = {
        ...EMPTY_CREDENTIALS,
        ...(data.credentials || {}),
      };
    }

    await doc.ref.update(updateData);
    console.log(`  ✓ Migrated ${data.key || doc.id} — added config + credentials`);
    updatedCount++;
  }

  console.log(`\nMigration complete: ${updatedCount} updated, ${skippedCount} skipped.`);
}

migrateMarketplaces()
  .then(() => {
    console.log('\nDone.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  });

// Test script to verify inventory transfer functionality
const { initializeApp } = require('firebase/app');
const { getFirestore, doc, getDoc, collection, getDocs, query, where } = require('firebase/firestore');

// Firebase configuration (using the same as in the project)
require('dotenv').config();

// Firebase config - you'll need to replace with actual values from your project
const firebaseConfig = {
  // These values would need to come from your actual .env file
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
  measurementId: process.env.VITE_FIREBASE_MEASUREMENT_ID
};

async function testInventoryTransfer() {
  console.log("Testing inventory transfer functionality...\n");
  
  try {
    // Initialize Firebase app
    const app = initializeApp(firebaseConfig);
    const db = getFirestore(app);
    
    console.log("✅ Connected to Firebase");
    
    // Get all products
    const productsSnapshot = await getDocs(collection(db, 'products'));
    console.log(`📦 Found ${productsSnapshot.size} products`);
    
    if (productsSnapshot.size === 0) {
      console.log("❌ No products found to test with");
      return;
    }
    
    // Get the first product to test with
    const firstProductDoc = productsSnapshot.docs[0];
    const product = { id: firstProductDoc.id, ...firstProductDoc.data() };
    
    console.log(`📋 Testing product: ${product.name} (ID: ${product.id})`);
    
    // Check if the product has variants
    if (!product.variants || product.variants.length === 0) {
      console.log("❌ Product has no variants to test");
      return;
    }
    
    const firstVariant = product.variants[0];
    console.log(`🏷️  Testing variant: ${firstVariant.name} (ID: ${firstVariant.id})`);
    
    // Get all branches to test transfer between
    const branchesSnapshot = await getDocs(collection(db, 'branches'));
    console.log(`🏪 Found ${branchesSnapshot.size} branches`);
    
    if (branchesSnapshot.size < 2) {
      console.log("⚠️  Need at least 2 branches to test transfer functionality");
      return;
    }
    
    // Get the first two branches for testing
    const branches = branchesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    const sourceBranch = branches[0];
    const destBranch = branches[1];
    
    console.log(`📍 Source branch: ${sourceBranch.name} (ID: ${sourceBranch.id})`);
    console.log(`📍 Destination branch: ${destBranch.name} (ID: ${destBranch.id})`);
    
    // Get initial stock for the variant in the source branch
    const initialSourceStock = firstVariant.branchStock?.[sourceBranch.id] || 0;
    const initialDestStock = firstVariant.branchStock?.[destBranch.id] || 0;
    
    console.log(`📊 Initial source stock: ${initialSourceStock}`);
    console.log(`📊 Initial destination stock: ${initialDestStock}`);
    
    if (initialSourceStock <= 0) {
      console.log("⚠️  Source branch has no stock to transfer. Cannot test transfer functionality.");
      return;
    }
    
    // Calculate transfer amount (half of source stock)
    const transferAmount = Math.floor(initialSourceStock / 2);
    console.log(`📤 Planning to transfer: ${transferAmount} units`);
    
    console.log("\n🔍 To properly test the inventory transfer functionality:");
    console.log("1. Manually perform a stock transfer in the UI from source to destination branch");
    console.log("2. After the transfer, check if the stock has been updated in both branches");
    console.log("3. Verify that inventory logs have been created for both branches");
    console.log("4. The source branch should have reduced stock and destination branch increased stock");
    
    // Query recent inventory logs for this product/variant
    const logsQuery = query(
      collection(db, 'inventoryLogs'),
      where('productId', '==', product.id),
      where('variantId', '==', firstVariant.id)
    );
    
    const logsSnapshot = await getDocs(logsQuery);
    console.log(`📋 Found ${logsSnapshot.size} inventory logs for this product/variant`);
    
    if (logsSnapshot.size > 0) {
      console.log("Recent inventory logs:");
      logsSnapshot.forEach(logDoc => {
        const log = logDoc.data();
        console.log(`  • ${log.type} (${log.quantityChange}): Branch ${log.branchId} at ${log.date?.toDate ? log.date.toDate() : 'N/A'}`);
      });
    }
    
    console.log("\n✅ Test setup complete. The actual transfer needs to be performed through the UI.");
    console.log("After performing a transfer in the UI, run this test again to verify the stock changes.");
    
  } catch (error) {
    console.error("❌ Error during test:", error.message);
    console.error(error.stack);
  }
}

// Run the test
testInventoryTransfer();
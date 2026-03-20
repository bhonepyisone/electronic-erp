// One-time script to copy live products from /products to /publicProducts
// Run with: node copyLiveProducts.js

import admin from 'firebase-admin';
import { readFileSync } from 'fs';

// Initialize with your service account key
// Download from Firebase Console > Project Settings > Service Accounts
const serviceAccount = JSON.parse(readFileSync('./serviceAccountKey.json', 'utf8'));

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: 'https://jm505-5bf10.firebaseapp.com' // Your project URL
});

const db = admin.firestore();

async function copyLiveProducts() {
  try {
    console.log('Fetching products...');
    const productsSnapshot = await db.collection('products').get();

    let copied = 0;
    for (const doc of productsSnapshot.docs) {
      const data = doc.data();
      if (data.live === true) {
        console.log(`Copying product: ${doc.id}`);
        await db.collection('publicProducts').doc(doc.id).set(data);
        copied++;
      }
    }

    console.log(`Copied ${copied} live products to /publicProducts`);
  } catch (error) {
    console.error('Error copying products:', error);
  } finally {
    admin.app().delete();
  }
}

copyLiveProducts();
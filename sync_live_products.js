// Script to manually sync live products to publicProducts collection
// This ensures all currently live products are available in the public store

import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from './firebase'; // Import the same config used by the app

// We'll use the db export from firebase.ts directly

async function syncLiveProducts() {
  try {
    console.log('Fetching products...');
    const productsSnapshot = await getDocs(collection(db, 'products'));

    let copied = 0;
    let removed = 0;
    
    for (const docSnapshot of productsSnapshot.docs) {
      const data = docSnapshot.data();
      const productId = docSnapshot.id;
      
      if (data.live === true) {
        console.log(`Copying live product: ${productId}`);
        await setDoc(doc(db, 'publicProducts', productId), data);
        copied++;
      } else {
        // Remove from publicProducts if it exists and product is not live
        const publicDoc = await getDocs(collection(db, 'publicProducts'));
        const publicProductDoc = publicDoc.docs.find(d => d.id === productId);
        if (publicProductDoc) {
          console.log(`Removing non-live product from public: ${productId}`);
          await deleteDoc(doc(db, 'publicProducts', productId));
          removed++;
        }
      }
    }

    console.log(`Synced ${copied} live products to /publicProducts`);
    console.log(`Removed ${removed} non-live products from /publicProducts`);
  } catch (error) {
    console.error('Error syncing products:', error);
  }
}

// Run the sync
syncLiveProducts();
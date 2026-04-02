const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs } = require('firebase/firestore');
require('dotenv').config();

// Firebase configuration
const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY || "",
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN || "",
  projectId: process.env.VITE_FIREBASE_PROJECT_ID || "",
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: process.env.VITE_FIREBASE_APP_ID || ""
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function checkMarketplaces() {
  try {
    console.log('Checking marketplaces collection...');
    const marketplacesRef = collection(db, 'marketplaces');
    const snapshot = await getDocs(marketplacesRef);
    
    console.log(`Found ${snapshot.size} marketplaces:`);
    snapshot.forEach((doc) => {
      const data = doc.data();
      console.log(`- ${data.key}: ${data.label} (enabled: ${data.enabled})`);
    });
  } catch (error) {
    console.error('Error checking marketplaces:', error);
  }
}

checkMarketplaces();

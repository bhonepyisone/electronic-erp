const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs } = require('firebase/firestore');

// Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyB0Hq0vFT2Wh8qg0M41tO1G1Fz0p2D4q8w",
  authDomain: "jm505-5bf10.firebaseapp.com",
  projectId: "jm505-5bf10",
  storageBucket: "jm505-5bf10.appspot.com",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abcdef1234567890abcdef"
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
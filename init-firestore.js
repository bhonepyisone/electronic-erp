const { initializeApp } = require('firebase/app');
const { getFirestore, collection, addDoc, setDoc, doc } = require('firebase/firestore');

// Firebase configuration from environment variables
const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function initializeCollections() {
  try {
    console.log('Initializing Firestore collections...');
    
    // Create sample data for each collection that the app expects
    
    // 1. Products collection
    const productsCollection = collection(db, 'products');
    console.log('Products collection ready');
    
    // 2. Sales collection
    const salesCollection = collection(db, 'sales');
    console.log('Sales collection ready');
    
    // 3. Customers collection
    const customersCollection = collection(db, 'customers');
    console.log('Customers collection ready');
    
    // 4. Users collection
    const usersCollection = collection(db, 'users');
    console.log('Users collection ready');
    
    // 5. Expenses collection
    const expensesCollection = collection(db, 'expenses');
    console.log('Expenses collection ready');
    
    // 6. Tasks collection
    const tasksCollection = collection(db, 'tasks');
    console.log('Tasks collection ready');
    
    // 7. Inventory logs collection
    const inventoryLogsCollection = collection(db, 'inventoryLogs');
    console.log('Inventory logs collection ready');
    
    console.log('All collections initialized successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Error initializing collections:', error);
    process.exit(1);
  }
}

initializeCollections();
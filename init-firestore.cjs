const { initializeApp } = require('firebase/app');
const admin = require('firebase-admin');

// Load environment variables
require('dotenv').config();

// Get serverTimestamp from admin SDK
const serverTimestamp = admin.firestore.FieldValue.serverTimestamp;

// Check if service account key exists
const serviceAccountPath = './serviceAccountKey.json';
const fs = require('fs');

if (!fs.existsSync(serviceAccountPath)) {
  console.error('❌ serviceAccountKey.json not found!');
  console.error('Please download your Firebase service account key from:');
  console.error('Firebase Console > Project Settings > Service Accounts > Generate Private Key');
  console.error('And save it as serviceAccountKey.json in the project root.');
  process.exit(1);
}

// Initialize Firebase Admin SDK (bypasses security rules)
const serviceAccount = require('./serviceAccountKey.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  projectId: process.env.VITE_FIREBASE_PROJECT_ID
});

const db = admin.firestore();

async function initializeCollections() {
  try {
    console.log('Initializing Firestore collections...');
    
    // Create sample data for each collection that the app expects

    // 1. Products collection
    const productsCollection = db.collection('products');
    console.log('Products collection ready');
    
    // Add sample products
    const sampleProducts = [
      {
        name: 'MacBook Pro 14"',
        brand: 'Apple',
        model: 'M3 Pro',
        category: 'Laptop',
        supplier: 'Apple Distributor',
        description: 'Powerful laptop for professionals',
        images: [],
        variants: [
          {
            id: 'V001',
            productId: 'P001',
            name: 'Space Black / 18GB / 512GB',
            sku: 'MBP-14-BLK',
            barcode: '1001-2500-0001',
            costPrice: 2000,
            salePrice: 2500,
            wholesalePrice: 2300,
            quantity: 10,
            warranty: '1 Year'
          }
        ],
        createdAt: serverTimestamp()
      },
      {
        name: 'Dell XPS 15',
        brand: 'Dell',
        model: '9530',
        category: 'Laptop',
        supplier: 'Dell Inc',
        description: 'Premium Windows laptop',
        images: [],
        variants: [
          {
            id: 'V002',
            productId: 'P002',
            name: 'Silver / i9 / 32GB',
            sku: 'XPS-15-SLV',
            barcode: '1002-2200-0001',
            costPrice: 1800,
            salePrice: 2200,
            wholesalePrice: 2000,
            quantity: 5,
            warranty: '2 Years'
          }
        ],
        createdAt: serverTimestamp()
      }
    ];
    
    // Add sample products to Firestore
    for (const product of sampleProducts) {
      await productsCollection.add(product);
    }
    console.log('Sample products added');
    
    // 2. Customers collection
    const customersCollection = db.collection('customers');
    console.log('Customers collection ready');
    
    // Add sample customers
    const sampleCustomers = [
      {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '555-0101',
        address: '123 Main St',
        type: 'retail',
        tags: ['VIP'],
        creditLimit: 1000,
        creditBalance: 0,
        notes: [],
        createdAt: serverTimestamp()
      },
      {
        name: 'Tech Solutions Inc',
        email: 'procurement@techsol.com',
        phone: '555-0202',
        address: '456 Biz Park',
        type: 'wholesale',
        tags: ['Corporate'],
        creditLimit: 10000,
        creditBalance: 2500,
        notes: [],
        createdAt: serverTimestamp()
      }
    ];
    
    // Add sample customers to Firestore
    for (const customer of sampleCustomers) {
      await customersCollection.add(customer);
    }
    console.log('Sample customers added');
    
    // 3. Users collection
    const usersCollection = db.collection('users');
    console.log('Users collection ready');

    // 4. Expenses collection
    const expensesCollection = db.collection('expenses');
    console.log('Expenses collection ready');

    // 5. Tasks collection
    const tasksCollection = db.collection('tasks');
    console.log('Tasks collection ready');

    // 6. Inventory logs collection
    const inventoryLogsCollection = db.collection('inventoryLogs');
    console.log('Inventory logs collection ready');

    // 7. Sales collection
    const salesCollection = db.collection('sales');
    console.log('Sales collection ready');
    
    console.log('All collections initialized successfully with sample data!');
    process.exit(0);
  } catch (error) {
    console.error('Error initializing collections:', error);
    process.exit(1);
  }
}

initializeCollections();
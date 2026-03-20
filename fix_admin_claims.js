/*
 * Script to fix admin claims issue
 * This script calls the syncAllUserClaims Cloud Function to ensure all users have proper admin claims
 */

// Import necessary modules
const { initializeApp } = require('firebase/app');
const { getAuth, signInWithEmailAndPassword } = require('firebase/auth');
const { getFunctions, httpsCallable } = require('firebase/functions');

// Use the same Firebase configuration as the main app
const env = process.env;

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || "demo-api-key",
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "demo-project.firebaseapp.com",
  projectId: env.VITE_FIREBASE_PROJECT_ID || "demo-project",
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || "demo-project.appspot.com",
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "123456789",
  appId: env.VITE_FIREBASE_APP_ID || "1:123456789:web:abcdef"
};

async function main() {
  console.log('Fixing admin claims...\n');
  
  try {
    // Initialize Firebase app
    const app = initializeApp(firebaseConfig);
    
    // Get auth and functions instances
    const auth = getAuth(app);
    const functions = getFunctions(app);
    
    // We need to authenticate as an admin user first to call the functions
    // Since we don't have credentials, we'll need to run this from the Firebase CLI
    // or use the Firebase Admin SDK in a different way
    
    console.log('Calling syncAllUserClaims function to sync all user roles to custom claims...\n');
    
    // Call the syncAllUserClaims function
    const syncClaims = httpsCallable(functions, 'syncAllUserClaims');
    const result = await syncClaims({});
    
    console.log('✅ Success! Result:', result.data);
    
    console.log('\nAdmin claims have been synced successfully!');
    console.log('All users should now have proper custom claims based on their roles in Firestore.');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error fixing admin claims:', error.message || error);
    
    // Provide guidance for the error
    if (error.message && error.message.includes('unauthenticated')) {
      console.log('\n💡 This error occurs because the function requires authentication.');
      console.log('💡 Please run this script in an authenticated context or use Firebase Admin SDK directly.');
    }
    
    process.exit(1);
  }
}

// Run the main function
main();
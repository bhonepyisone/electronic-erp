// Script to sync all user claims
import { initializeApp } from 'firebase/app';
import { getFunctions, httpsCallable } from 'firebase/functions';

// Firebase configuration (same as in your firebase.ts)
const firebaseConfig = {
  apiKey: "AIzaSyD2Zh_KX5Xy5BQP8rUSLsW8hgiMSC-_UDM",
  authDomain: "jm505-5bf10.firebaseapp.com",
  projectId: "jm505-5bf10",
  storageBucket: "jm505-5bf10.firebasestorage.app",
  messagingSenderId: "996065149266",
  appId: "1:996065149266:web:8cb9e761426c13c4ebfa8b"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Sync all user claims
async function syncAllUserClaims() {
  try {
    const functions = getFunctions(app);
    functions.region = 'us-central1'; // Set the correct region
    
    const syncAllUserClaimsFn = httpsCallable(functions, 'syncAllUserClaims');
    
    console.log('Syncing all user claims...');
    const result = await syncAllUserClaimsFn({});
    
    console.log('Success:', result.data);
    console.log('All user claims synced successfully!');
  } catch (error) {
    console.error('Error syncing user claims:', error);
    if (error.details) {
      console.error('Error details:', error.details);
    }
  }
}

// Run the function
syncAllUserClaims();
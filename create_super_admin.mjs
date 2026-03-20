// Script to create initial super admin user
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

// Create the super admin user
async function createSuperAdmin() {
  try {
    const functions = getFunctions(app);
    functions.region = 'us-central1'; // Set the correct region
    
    const createInitialSuperAdmin = httpsCallable(functions, 'createInitialSuperAdmin');
    
    // Define super admin user data
    const superAdminData = {
      email: 'admin@jm505.com',  // Change this to your desired email
      password: 'SecurePass123!', // Change this to a strong password
      name: 'Admin User',
      username: 'admin'
    };
    
    console.log('Creating initial super admin user...');
    const result = await createInitialSuperAdmin(superAdminData);
    
    console.log('Success:', result.data);
    console.log('Super admin user created successfully!');
  } catch (error) {
    console.error('Error creating super admin:', error);
    if (error.details) {
      console.error('Error details:', error.details);
    }
  }
}

// Run the function
createSuperAdmin();
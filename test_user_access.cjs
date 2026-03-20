const { initializeApp } = require('firebase/app');
const { getFirestore, doc, getDoc } = require('firebase/firestore');
const { getAuth } = require('firebase/auth');

// Firebase configuration from .env
const firebaseConfig = {
  apiKey: "AIzaSyD2Zh_KX5Xy5BQP8rUSLsW8hgiMSC-_UDM",
  authDomain: "jm505-5bf10.firebaseapp.com",
  projectId: "jm505-5bf10",
  storageBucket: "jm505-5bf10.firebasestorage.app",
  messagingSenderId: "996065149266",
  appId: "1:996065149266:web:8cb9e761426c13c4ebfa8b"
};

console.log('Initializing Firebase...');
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// Try to read a specific user document
async function testUserAccess() {
  try {
    // Try to read a test user document
    const userDoc = doc(db, 'users', 'test-user-id');
    const docSnap = await getDoc(userDoc);
    
    if (docSnap.exists()) {
      console.log('Test user document exists:', docSnap.data());
    } else {
      console.log('Test user document does not exist');
    }
  } catch (error) {
    console.error('Error accessing test user document:', error);
  }
  
  // Try to list all users (this might fail due to permissions)
  try {
    const { collection, getDocs } = require('firebase/firestore');
    const querySnapshot = await getDocs(collection(db, 'users'));
    console.log(`Found ${querySnapshot.size} users in collection`);
    querySnapshot.forEach((doc) => {
      console.log(doc.id, ' => ', doc.data());
    });
  } catch (error) {
    console.error('Error listing users:', error);
  }
}

testUserAccess();
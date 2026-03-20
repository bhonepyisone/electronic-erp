const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs } = require('firebase/firestore');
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

console.log('Checking users in Firestore...');
getDocs(collection(db, 'users'))
  .then(snapshot => {
    console.log(`Found ${snapshot.size} users in Firestore:`);
    if (snapshot.empty) {
      console.log('No users found in Firestore database!');
    } else {
      snapshot.forEach(doc => {
        console.log(`User ID: ${doc.id}`);
        console.log(`User Data:`, doc.data());
        console.log('---');
      });
    }
  })
  .catch(error => {
    console.error('Error fetching users:', error);
  });
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

// Initialize admin SDK
try {
  // Initialize app - will use application default credentials
  const app = initializeApp({
    projectId: 'jm505-5bf10'
  });
  console.log('✅ Firebase Admin SDK initialized successfully');
  
  const auth = getAuth(app);
  const db = getFirestore(app);
  
  // Verify the user exists properly in both systems
  const userEmail = 'vozz@jm505.io';
  
  console.log(`🔍 Verifying user: ${userEmail}`);
  
  try {
    // Check if user exists in Firebase Auth
    const userRecord = await auth.getUserByEmail(userEmail);
    console.log(`✅ User found in Firebase Auth:`);
    console.log(`   UID: ${userRecord.uid}`);
    console.log(`   Email: ${userRecord.email}`);
    console.log(`   Display Name: ${userRecord.displayName}`);
    console.log(`   Custom Claims:`, userRecord.customClaims);
    
    // Check if user exists in Firestore with the same UID
    const userDoc = await db.collection('users').doc(userRecord.uid).get();
    if (userDoc.exists) {
      const userData = userDoc.data();
      console.log(`✅ User found in Firestore with matching UID:`);
      console.log(`   Document ID: ${userDoc.id}`);
      console.log(`   Name: ${userData.name}`);
      console.log(`   Role: ${userData.role}`);
      console.log(`   Email: ${userData.email}`);
    } else {
      console.log(`❌ User NOT found in Firestore with matching UID: ${userRecord.uid}`);
      
      // Check if user exists in Firestore with different ID
      const usersSnapshot = await db.collection('users')
        .where('email', '==', userEmail)
        .get();
      
      if (!usersSnapshot.empty) {
        console.log(`⚠️  User found in Firestore with different ID:`);
        usersSnapshot.forEach(doc => {
          const userData = doc.data();
          console.log(`   Firestore Doc ID: ${doc.id}`);
          console.log(`   Name: ${userData.name}`);
          console.log(`   Role: ${userData.role}`);
        });
      } else {
        console.log(`❌ User not found in Firestore at all`);
      }
    }
    
    // Check if user has proper admin claims
    const hasAdminClaim = userRecord.customClaims?.admin === true;
    const hasManagerClaim = userRecord.customClaims?.manager === true;
    const hasStaffClaim = userRecord.customClaims?.staff === true;
    
    console.log(`\n📋 Admin Claims Status:`);
    console.log(`   Admin: ${hasAdminClaim ? '✅' : '❌'}`);
    console.log(`   Manager: ${hasManagerClaim ? '✅' : '❌'}`);
    console.log(`   Staff: ${hasStaffClaim ? '✅' : '❌'}`);
    
    if (hasAdminClaim && hasManagerClaim && hasStaffClaim) {
      console.log(`\n🎉 User has all required admin privileges!`);
      console.log(`You should now be able to create new users through the application.`);
    } else {
      console.log(`\n❌ User is missing required admin privileges.`);
    }
    
  } catch (authError) {
    if (authError.code === 'auth/user-not-found') {
      console.log(`❌ User not found in Firebase Auth: ${userEmail}`);
      
      // Check if user exists in Firestore
      const usersSnapshot = await db.collection('users')
        .where('email', '==', userEmail)
        .get();
      
      if (!usersSnapshot.empty) {
        console.log(`⚠️  User found in Firestore but not in Firebase Auth:`);
        usersSnapshot.forEach(doc => {
          const userData = doc.data();
          console.log(`   Firestore Doc ID: ${doc.id}`);
          console.log(`   Name: ${userData.name}`);
          console.log(`   Role: ${userData.role}`);
          console.log(`   Email: ${userData.email}`);
        });
      } else {
        console.log(`❌ User not found in either Firebase Auth or Firestore`);
      }
    } else {
      console.log(`❌ Error checking user in Firebase Auth:`, authError);
    }
  }
  
} catch (error) {
  console.error('❌ Error initializing Firebase Admin SDK:', error.message);
  process.exit(1);
}
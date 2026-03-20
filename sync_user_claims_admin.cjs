/*
 * Admin script to sync user roles to Firebase Auth custom claims
 * This script directly accesses Firestore and updates custom claims using Firebase Admin SDK
 * Similar to the setClaims.cjs script but works for all users based on their Firestore role
 */

const admin = require("firebase-admin");

// Initialize admin SDK
// In production, use Google Cloud default credentials
// In development, can use service account key from environment or file
if (process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.FIREBASE_SERVICE_ACCOUNT_PATH) {
  // Use service account from environment variable if available
  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
  });
} else {
  // Fallback to local service account key for development
  // IMPORTANT: This should only be used in development environments
  try {
    const serviceAccount = require("./serviceAccountKey.json");
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
  } catch (error) {
    console.error('Service account key not found. Please ensure serviceAccountKey.json is properly configured for development.');
    console.error('For production, use GOOGLE_APPLICATION_CREDENTIALS environment variable instead.');
    throw error;
  }
}

const db = admin.firestore();

async function syncUserClaims() {
  try {
    console.log("Starting user claims sync...\n");
    
    // Get all users from Firestore
    const usersSnapshot = await db.collection('users').get();
    
    if (usersSnapshot.empty) {
      console.log("No users found in Firestore.");
      return;
    }
    
    let updatedCount = 0;
    
    for (const doc of usersSnapshot.docs) {
      const userData = doc.data();
      const userId = doc.id;
      
      console.log(`Processing user: ${userId}, role: ${userData?.role}`);
      
      // Map role to custom claims
      let claims = {};
      
      switch (userData?.role) {
        case 'super-admin':
          claims = {
            admin: true,
            staff: true,
            manager: true
          };
          break;
        case 'admin':
          claims = {
            admin: true,
            staff: true,
            manager: true
          };
          break;
        case 'business-owner':
          claims = {
            admin: true, // business-owners get admin rights for most operations
            staff: true,
            manager: true
          };
          break;
        case 'staff':
          claims = {
            staff: true
          };
          break;
        default:
          claims = {
            staff: true
          };
          break;
      }
      
      // Include branchId in claims if user has a branch assignment
      if (userData?.branchId) {
        claims = { ...claims, branchId: userData.branchId };
      }
      
      // Update the user's custom claims in Firebase Auth
      await admin.auth().setCustomUserClaims(userId, claims);
      
      console.log(`✅ Custom claims updated for user ${userId} with role: ${userData?.role}`);
      updatedCount++;
    }
    
    console.log(`\n🎉 Successfully updated claims for ${updatedCount} users!`);
    console.log("All users now have proper custom claims based on their Firestore roles.");
    
    // Specifically check the super admin user that was manually set
    console.log("\nVerifying super admin user (OcBVVYI9gfh2mEZOHmoc3LmRaN73)...");
    try {
      const superAdminClaims = await admin.auth().getUser('OcBVVYI9gfh2mEZOHmoc3LmRaN73');
      console.log('Super admin claims:', superAdminClaims.customClaims);
      
      if (superAdminClaims.customClaims && superAdminClaims.customClaims.admin) {
        console.log('✅ Super admin has proper admin claims and can now create users!');
      } else {
        console.log('⚠️ Super admin may need role set in Firestore first');
      }
    } catch (error) {
      console.log('Super admin user not found or error checking claims:', error.message);
    }
    
    process.exit(0);
  } catch (error) {
    console.error("❌ Error syncing user claims:", error);
    process.exit(1);
  }
}

// Run the sync function
syncUserClaims();
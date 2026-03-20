// Script to fix missing user claims
// This should be run in Firebase Cloud Functions or with Firebase Admin SDK

const admin = require('firebase-admin');

// Initialize Firebase Admin (you'll need to provide your service account key)
// const serviceAccount = require('./path/to/serviceAccountKey.json');
// admin.initializeApp({
//   credential: admin.credential.cert(serviceAccount)
// });

const db = admin.firestore();

async function fixUserClaims() {
    try {
        console.log('Starting user claims fix...');
        
        // Get all users from Firestore
        const usersSnapshot = await db.collection('users').get();
        
        if (usersSnapshot.empty) {
            console.log('No users found in Firestore.');
            return;
        }
        
        console.log(`Found ${usersSnapshot.size} users to check.`);
        
        let updatedCount = 0;
        
        for (const doc of usersSnapshot.docs) {
            const userData = doc.data();
            const userId = doc.id;
            
            console.log(`Processing user: ${userId}, role: ${userData?.role}, branchId: ${userData?.branchId}`);
            
            // Build claims based on role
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
                    console.log(`Unknown role for user ${userId}: ${userData?.role}`);
                    continue;
            }
            
            // Add branchId if present
            if (userData?.branchId) {
                claims.branchId = userData.branchId;
            }
            
            // Get current user claims from Firebase Auth
            try {
                const userRecord = await admin.auth().getUser(userId);
                const currentClaims = userRecord.customClaims || {};
                
                // Check if claims need to be updated
                const needsUpdate = 
                    currentClaims.admin !== claims.admin ||
                    currentClaims.staff !== claims.staff ||
                    currentClaims.manager !== claims.manager ||
                    currentClaims.branchId !== claims.branchId;
                
                if (needsUpdate) {
                    console.log(`Updating claims for user ${userId}:`, {
                        old: currentClaims,
                        new: claims
                    });
                    
                    await admin.auth().setCustomUserClaims(userId, claims);
                    console.log(`✅ Updated claims for user ${userId}`);
                    updatedCount++;
                } else {
                    console.log(`✅ User ${userId} already has correct claims`);
                }
            } catch (authError) {
                console.error(`❌ Failed to get/update claims for user ${userId}:`, authError.message);
                
                // If user doesn't exist in Auth, create the claims anyway
                if (authError.code === 'auth/user-not-found') {
                    console.log(`User ${userId} not found in Auth, but setting claims anyway...`);
                    try {
                        await admin.auth().setCustomUserClaims(userId, claims);
                        console.log(`✅ Set claims for user ${userId} (may need to recreate Auth user)`);
                        updatedCount++;
                    } catch (setError) {
                        console.error(`❌ Failed to set claims for user ${userId}:`, setError.message);
                    }
                }
            }
        }
        
        console.log(`\n✅ Updated claims for ${updatedCount} users`);
        
    } catch (error) {
        console.error('Error fixing user claims:', error);
    }
}

// Main function
async function runFix() {
    console.log('=== Starting User Claims Fix ===\n');
    await fixUserClaims();
    console.log('\n=== Fix Completed ===');
}

// Export for use in Cloud Functions or manual execution
module.exports = {
    fixUserClaims,
    runFix
};

// Uncomment to run immediately (when used in a script context)
// runFix().then(() => {
//     console.log('User claims fix completed successfully!');
//     process.exit(0);
// }).catch((error) => {
//     console.error('Error running user claims fix:', error);
//     process.exit(1);
// });
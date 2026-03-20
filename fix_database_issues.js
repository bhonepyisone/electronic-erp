// Script to fix existing chat messages and notifications that might be missing branchId fields
// This should be run in a Firebase Cloud Function context or with Firebase Admin SDK

const admin = require('firebase-admin');

// Initialize Firebase Admin (you'll need to provide your service account key)
// const serviceAccount = require('./path/to/serviceAccountKey.json');
// admin.initializeApp({
//   credential: admin.credential.cert(serviceAccount)
// });

const db = admin.firestore();

async function fixChatMessages() {
    try {
        console.log('Starting chat messages fix...');
        
        // Get all chat messages
        const chatMessagesSnapshot = await db.collection('chatMessages').get();
        
        if (chatMessagesSnapshot.empty) {
            console.log('No chat messages found to fix.');
            return;
        }
        
        console.log(`Found ${chatMessagesSnapshot.size} chat messages to check.`);
        
        let fixedCount = 0;
        const batch = db.batch();
        
        chatMessagesSnapshot.forEach((doc) => {
            const data = doc.data();
            
            // Check if branchId is missing
            if (!data.branchId) {
                console.log(`Fixing chat message ${doc.id} - adding branchId: MAIN`);
                
                // Update the document to add branchId
                batch.update(doc.ref, {
                    branchId: 'MAIN'
                });
                
                fixedCount++;
            } else {
                console.log(`Chat message ${doc.id} already has branchId: ${data.branchId}`);
            }
        });
        
        if (fixedCount > 0) {
            await batch.commit();
            console.log(`✅ Fixed ${fixedCount} chat messages by adding branchId: MAIN`);
        } else {
            console.log('✅ All chat messages already have branchId fields.');
        }
        
    } catch (error) {
        console.error('Error fixing chat messages:', error);
    }
}

async function fixNotifications() {
    try {
        console.log('Starting notifications fix...');
        
        // Get all notifications
        const notificationsSnapshot = await db.collection('notifications').get();
        
        if (notificationsSnapshot.empty) {
            console.log('No notifications found to fix.');
            return;
        }
        
        console.log(`Found ${notificationsSnapshot.size} notifications to check.`);
        
        let fixedCount = 0;
        const batch = db.batch();
        
        notificationsSnapshot.forEach((doc) => {
            const data = doc.data();
            
            // Check if branchId is missing
            if (!data.branchId) {
                console.log(`Fixing notification ${doc.id} - adding branchId: MAIN`);
                
                // Update the document to add branchId
                batch.update(doc.ref, {
                    branchId: 'MAIN'
                });
                
                fixedCount++;
            } else {
                console.log(`Notification ${doc.id} already has branchId: ${data.branchId}`);
            }
        });
        
        if (fixedCount > 0) {
            await batch.commit();
            console.log(`✅ Fixed ${fixedCount} notifications by adding branchId: MAIN`);
        } else {
            console.log('✅ All notifications already have branchId fields.');
        }
        
    } catch (error) {
        console.error('Error fixing notifications:', error);
    }
}

async function syncUserClaims() {
    try {
        console.log('Starting user claims sync...');
        
        // Get all users
        const usersSnapshot = await db.collection('users').get();
        
        if (usersSnapshot.empty) {
            console.log('No users found to sync.');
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
                case 'admin':
                case 'business-owner':
                    claims = {
                        admin: true,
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
            
            // Update user claims
            try {
                await admin.auth().setCustomUserClaims(userId, claims);
                console.log(`✅ Updated claims for user ${userId}`);
                updatedCount++;
            } catch (error) {
                console.error(`❌ Failed to update claims for user ${userId}:`, error.message);
            }
        }
        
        console.log(`✅ Updated claims for ${updatedCount} users`);
        
    } catch (error) {
        console.error('Error syncing user claims:', error);
    }
}

// Main function to run all fixes
async function runAllFixes() {
    console.log('=== Starting Database Fixes ===\n');
    
    await fixChatMessages();
    console.log(''); // Empty line for readability
    
    await fixNotifications();
    console.log(''); // Empty line for readability
    
    await syncUserClaims();
    
    console.log('\n=== All Fixes Completed ===');
}

// Export for use in Cloud Functions or manual execution
module.exports = {
    fixChatMessages,
    fixNotifications,
    syncUserClaims,
    runAllFixes
};

// Uncomment to run immediately (when used in a script context)
// runAllFixes().then(() => {
//     console.log('All fixes completed successfully!');
//     process.exit(0);
// }).catch((error) => {
//     console.error('Error running fixes:', error);
//     process.exit(1);
// });
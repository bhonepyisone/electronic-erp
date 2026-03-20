// Simple script to check current user permissions and database state
// This should be run in the browser console after logging in

console.log('=== Permission Check Script ===');

// Check current user authentication state
const checkAuthState = async () => {
    try {
        const { auth } = await import('./firebase');
        
        if (auth.currentUser) {
            console.log('✅ User is authenticated');
            console.log('User ID:', auth.currentUser.uid);
            console.log('Email:', auth.currentUser.email);
            
            // Get user claims
            const tokenResult = await auth.currentUser.getIdTokenResult();
            console.log('User Claims:', tokenResult.claims);
            
            // Check specific claims
            const hasStaff = tokenResult.claims.staff === true;
            const hasAdmin = tokenResult.claims.admin === true;
            const hasManager = tokenResult.claims.manager === true;
            const branchId = tokenResult.claims.branchId;
            
            console.log('Staff claim:', hasStaff ? '✅' : '❌');
            console.log('Admin claim:', hasAdmin ? '✅' : '❌');
            console.log('Manager claim:', hasManager ? '✅' : '❌');
            console.log('Branch ID:', branchId || 'Not set');
            
            return {
                uid: auth.currentUser.uid,
                claims: tokenResult.claims,
                hasStaff,
                hasAdmin,
                hasManager,
                branchId
            };
        } else {
            console.log('❌ No user is currently authenticated');
            return null;
        }
    } catch (error) {
        console.error('Error checking auth state:', error);
        return null;
    }
};

// Check database access
const checkDatabaseAccess = async (userState) => {
    try {
        const { db } = await import('./firebase');
        const { collection, getDocs, query, where } = await import('firebase/firestore');
        
        if (!userState) {
            console.log('Skipping database check - no authenticated user');
            return;
        }
        
        console.log('\n=== Database Access Check ===');
        
        // Check notifications access
        try {
            console.log('Checking notifications access...');
            const notificationsRef = collection(db, 'notifications');
            const notificationsQuery = query(notificationsRef, where('userId', '==', userState.uid));
            const notificationsSnapshot = await getDocs(notificationsQuery);
            console.log(`✅ Can read notifications: ${notificationsSnapshot.size} documents found`);
        } catch (error) {
            console.log('❌ Cannot read notifications:', error.message);
        }
        
        // Check chat messages access
        try {
            console.log('Checking chat messages access...');
            const chatRef = collection(db, 'chatMessages');
            // Try to read without filters first to test basic access
            const chatSnapshot = await getDocs(chatRef);
            console.log(`✅ Can read chat messages collection: ${chatSnapshot.size} documents found`);
            
            // Check with branch filter if user has branch
            if (userState.branchId) {
                try {
                    const branchFilteredQuery = query(chatRef, where('branchId', '==', userState.branchId));
                    const branchFilteredSnapshot = await getDocs(branchFilteredQuery);
                    console.log(`✅ Can read chat messages for branch ${userState.branchId}: ${branchFilteredSnapshot.size} documents found`);
                } catch (error) {
                    console.log(`❌ Cannot read chat messages for branch ${userState.branchId}:`, error.message);
                }
            }
        } catch (error) {
            console.log('❌ Cannot read chat messages:', error.message);
        }
        
        // Check users collection access (should work for staff)
        try {
            console.log('Checking users collection access...');
            const usersRef = collection(db, 'users');
            const usersSnapshot = await getDocs(usersRef);
            console.log(`✅ Can read users collection: ${usersSnapshot.size} documents found`);
        } catch (error) {
            console.log('❌ Cannot read users collection:', error.message);
        }
        
    } catch (error) {
        console.error('Error checking database access:', error);
    }
};

// Run the checks
const runChecks = async () => {
    const userState = await checkAuthState();
    await checkDatabaseAccess(userState);
    
    console.log('\n=== Summary ===');
    if (userState) {
        if (userState.hasStaff) {
            console.log('✅ User has staff permissions');
        } else {
            console.log('❌ User does not have staff permissions - chat messages will be inaccessible');
        }
        
        if (userState.branchId) {
            console.log(`✅ User is assigned to branch: ${userState.branchId}`);
        } else {
            console.log('⚠️ User is not assigned to a specific branch');
        }
    }
};

// Export for manual execution
window.runPermissionCheck = runChecks;

console.log('To run the permission check, type: runPermissionCheck() in the console');
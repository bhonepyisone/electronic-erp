// Test script to verify role update functionality
// Run this in the browser console after logging in as super admin

async function testRoleUpdate() {
    console.log('=== Role Update Test ===');
    
    try {
        // Import required modules
        const { auth } = await import('./firebase');
        const { getFunctions, httpsCallable } = await import('firebase/functions');
        
        if (!auth.currentUser) {
            console.error('❌ No user logged in');
            return;
        }
        
        console.log('✅ Current user:', auth.currentUser.email);
        
        // Check current user claims
        const tokenResult = await auth.currentUser.getIdTokenResult();
        console.log('Current claims:', tokenResult.claims);
        
        const hasAdmin = tokenResult.claims.admin === true;
        const hasManager = tokenResult.claims.manager === true;
        const hasStaff = tokenResult.claims.staff === true;
        
        console.log('Admin claim:', hasAdmin ? '✅' : '❌');
        console.log('Manager claim:', hasManager ? '✅' : '❌');
        console.log('Staff claim:', hasStaff ? '✅' : '❌');
        
        if (!hasAdmin) {
            console.error('❌ User does not have admin claim - cannot update roles');
            return;
        }
        
        // Test updating a user's role
        console.log('\n=== Testing Role Update ===');
        
        // First, let's get a list of users to test with
        const { db } = await import('./firebase');
        const { collection, getDocs } = await import('firebase/firestore');
        
        const usersSnapshot = await getDocs(collection(db, 'users'));
        const users = [];
        usersSnapshot.forEach(doc => {
            users.push({ id: doc.id, ...doc.data() });
        });
        
        console.log(`Found ${users.length} users`);
        
        // Find a non-super-admin user to test with
        const testUser = users.find(u => u.role !== 'super-admin' && u.id !== auth.currentUser.uid);
        
        if (!testUser) {
            console.error('❌ No test user found');
            return;
        }
        
        console.log('Test user:', testUser.name, `(${testUser.role})`);
        
        // Test the updateUser function
        const { useAppStore } = await import('./hooks/useAppStore');
        const store = useAppStore.getState();
        
        const newRole = testUser.role === 'admin' ? 'staff' : 'admin';
        console.log(`Attempting to change role from ${testUser.role} to ${newRole}`);
        
        try {
            await store.updateUser({
                ...testUser,
                role: newRole
            });
            
            console.log('✅ Role update successful');
            
            // Verify the change
            setTimeout(async () => {
                const updatedUsersSnapshot = await getDocs(collection(db, 'users'));
                const updatedUsers = [];
                updatedUsersSnapshot.forEach(doc => {
                    updatedUsers.push({ id: doc.id, ...doc.data() });
                });
                
                const updatedTestUser = updatedUsers.find(u => u.id === testUser.id);
                if (updatedTestUser && updatedTestUser.role === newRole) {
                    console.log('✅ Firestore update verified');
                } else {
                    console.error('❌ Firestore update failed');
                }
            }, 2000);
            
        } catch (error) {
            console.error('❌ Role update failed:', error);
            console.error('Error details:', error.message, error.code);
        }
        
    } catch (error) {
        console.error('❌ Test failed:', error);
    }
}

// Export for manual execution
window.testRoleUpdate = testRoleUpdate;

console.log('To run the test, type: testRoleUpdate() in the console');
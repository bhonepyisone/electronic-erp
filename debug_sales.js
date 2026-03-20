// Debug script to check sales recording
// Run this in browser console after logging into the ERP

console.log('=== SALES DEBUGGING TOOL ===');

// Check if we can access the store
if (typeof window !== 'undefined' && window.appStore) {
    const store = window.appStore;
    
    console.log('Current User:', store.currentUser?.name || 'Not logged in');
    console.log('Current Branch:', store.currentBranchId);
    
    // Check sales data
    console.log('\n--- SALES DATA ---');
    console.log('Total sales in store:', store.sales?.length || 0);
    
    if (store.sales && store.sales.length > 0) {
        console.log('Recent 5 sales:');
        store.sales.slice(0, 5).forEach((sale, index) => {
            console.log(`${index + 1}. ID: ${sale.id}`);
            console.log(`   Date: ${sale.date instanceof Date ? sale.date.toLocaleString() : 'Invalid date'}`);
            console.log(`   Customer: ${sale.customerName || 'Walk-in'}`);
            console.log(`   Amount: $${sale.totalAmount?.toFixed(2) || '0.00'}`);
            console.log(`   Type: ${sale.type}`);
            console.log(`   Items: ${sale.items?.length || 0}`);
            console.log('---');
        });
    } else {
        console.log('❌ No sales found in store');
    }
    
    // Check Firestore directly
    console.log('\n--- FIRESTORE CHECK ---');
    if (window.firebase && window.firebase.firestore) {
        const db = window.firebase.firestore();
        const salesRef = db.collection('sales');
        
        salesRef
            .orderBy('date', 'desc')
            .limit(5)
            .get()
            .then(snapshot => {
                console.log(`Found ${snapshot.size} sales in Firestore:`);
                snapshot.docs.forEach((doc, index) => {
                    const data = doc.data();
                    console.log(`${index + 1}. ID: ${doc.id}`);
                    console.log(`   Date: ${data.date?.toDate?.().toLocaleString() || data.date || 'No date'}`);
                    console.log(`   Amount: $${data.totalAmount?.toFixed(2) || '0.00'}`);
                    console.log('---');
                });
            })
            .catch(error => {
                console.error('Error fetching from Firestore:', error);
            });
    }
    
    // Test creating a sample sale
    console.log('\n--- TESTING SALE CREATION ---');
    if (store.processSale && store.currentUser) {
        console.log('Creating test sale...');
        
        // Sample cart item
        const testCartItem = {
            id: 'test-item-1',
            productId: 'test-product-1',
            productName: 'Test Product',
            name: 'Standard',
            cartQuantity: 1,
            salePrice: 100.00,
            costPrice: 50.00
        };
        
        try {
            const testSale = store.processSale(
                [testCartItem],
                'Sale',
                { type: 'fixed', value: 0 },
                'Cash',
                'Debug test sale',
                undefined, // customerId
                store.currentUser.id, // staffId
                'POS',
                'Completed'
            );
            
            console.log('✅ Test sale created:', testSale);
            console.log('Check if it appears in sales list after a few seconds');
        } catch (error) {
            console.error('❌ Error creating test sale:', error);
        }
    } else {
        console.log('❌ Cannot create test sale - missing processSale or currentUser');
    }
    
} else {
    console.log('❌ Cannot access app store. Make sure you are logged into the ERP.');
}

console.log('\n=== END DEBUG ===');
import * as admin from 'firebase-admin';
import { onRequest, onCall, HttpsError } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onDocumentUpdated, onDocumentWritten } from 'firebase-functions/v2/firestore';
import axios from 'axios';
import * as crypto from 'crypto';
import { canManageUserRole, hasAdminPrivileges, hasBusinessPrivileges, isAllowedEndpointOrigin, isValidMarketplace, isValidUid, logSecurityDenied } from './security';

admin.initializeApp();
const db = admin.firestore();

async function getAuthContextFromRequest(req: any): Promise<{ uid: string; token: Record<string, any> }> {
    const authHeader = req.headers?.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
        throw new HttpsError('unauthenticated', 'Missing bearer token');
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    const decoded = await admin.auth().verifyIdToken(idToken);
    return { uid: decoded.uid, token: decoded as Record<string, any> };
}

// ===== MARKETPLACE API CLIENTS =====

// Shopee API Client
const shopeeAPI = {
    async fetchOrders(settings: any): Promise<any[]> {
        try {
            if (!settings?.isConnected || !settings?.partnerId || !settings?.secretKey) {
                return [];
            }
            
            const timestamp = Math.floor(Date.now() / 1000);
            const baseUrl = 'https://partner.shopeemall.com/api/v2/orders/list';
            const path = '/api/v2/orders/list';
            
            const stringToSign = `${settings.partnerId}${path}${timestamp}`;
            const signature = crypto
                .createHmac('sha256', settings.secretKey)
                .update(stringToSign)
                .digest('hex');
            
            const response = await axios.get(baseUrl, {
                headers: {
                    'Authorization': `${settings.partnerId}:${signature}`,
                    'X-Request-ID': crypto.randomUUID()
                },
                params: {
                    timestamp,
                    cursor: '',
                    page_size: 100
                },
                timeout: 10000
            });
            
            return response.data?.response?.orders || [];
        } catch (error: any) {
            console.error('Shopee API Error:', error.message);
            return [];
        }
    }
};

// Lazada API Client
const lazadaAPI = {
    async fetchOrders(settings: any): Promise<any[]> {
        try {
            if (!settings?.isConnected || !settings?.appKey || !settings?.accessToken) {
                return [];
            }
            
            const baseUrl = 'https://api.lazada.com/rest/orders';
            
            const response = await axios.get(baseUrl, {
                headers: {
                    'Authorization': `Bearer ${settings.accessToken}`,
                    'X-Lzd-Target-Merchant': settings.appKey
                },
                params: {
                    created_after: Math.floor(Date.now() / 1000) - 86400,
                    limit: 100
                },
                timeout: 10000
            });
            
            return response.data?.data || [];
        } catch (error: any) {
            console.error('Lazada API Error:', error.message);
            return [];
        }
    }
};

// TikTok Shop API Client
const tiktokAPI = {
    async fetchOrders(settings: any): Promise<any[]> {
        try {
            if (!settings?.isConnected || !settings?.appKey || !settings?.accessToken) {
                return [];
            }
            
            const baseUrl = 'https://open-api.tiktokshop.com/202312/orders/search';
            
            const response = await axios.post(baseUrl, {
                page_size: 100,
                order_status: ['UNPAID', 'ON_PROCESSING', 'AWAITING_SHIPMENT', 'IN_TRANSIT', 'DELIVERED']
            }, {
                headers: {
                    'Authorization': `Bearer ${settings.accessToken}`,
                    'Content-Type': 'application/json',
                    'x-tiktok-access-token': settings.accessToken
                },
                timeout: 10000
            });
            
            return response.data?.data?.orders || [];
        } catch (error: any) {
            console.error('TikTok API Error:', error.message);
            return [];
        }
    }
};

// Meta API Client
const metaAPI = {
    async fetchCatalogUpdates(settings: any): Promise<any[]> {
        try {
            if (!settings?.isConnected || !settings?.accessToken || !settings?.catalogId) {
                return [];
            }
            
            const baseUrl = `https://graph.instagram.com/v18.0/${settings.catalogId}/products`;
            
            const response = await axios.get(baseUrl, {
                params: {
                    access_token: settings.accessToken,
                    fields: 'id,name,price,availability,updated_time'
                },
                timeout: 10000
            });
            
            return response.data?.data || [];
        } catch (error: any) {
            console.error('Meta API Error:', error.message);
            return [];
        }
    }
};

// ===== SCHEDULED FUNCTIONS =====

// Scheduled function: Sync Shopee orders every 30 minutes
export const syncShopeeOrdersScheduled = onSchedule({
    schedule: 'every 30 minutes',
    timeZone: 'Asia/Kuala_Lumpur',
}, async (event) => {
    try {
        const projectsSnap = await db.collectionGroup('shopeeSettings')
            .where('isConnected', '==', true)
            .where('autoSync', '==', true)
            .get();

        for (const doc of projectsSnap.docs) {
            const settings = doc.data();
            try {
                const orders = await shopeeAPI.fetchOrders(settings);
                
                const projectId = doc.ref.parent.parent?.id;
                if (projectId) {
                    await db.doc(`users/${projectId}`).collection('shopeeOrders').add({
                        orders,
                        syncedAt: admin.firestore.FieldValue.serverTimestamp(),
                        status: 'success'
                    });
                }
            } catch (error: any) {
                const projectId = doc.ref.parent.parent?.id;
                if (projectId) {
                    await db.doc(`users/${projectId}`).collection('syncErrors').add({
                        marketplace: 'shopee',
                        error: error.message || String(error),
                        timestamp: admin.firestore.FieldValue.serverTimestamp(),
                        retryCount: 0
                    });
                }
            }
        }
    } catch (error) {
        console.error('Shopee Scheduled Sync Error:', error);
    }
});

// Scheduled function: Sync Lazada orders every 30 minutes
export const syncLazadaOrdersScheduled = onSchedule({
    schedule: 'every 30 minutes',
    timeZone: 'Asia/Kuala_Lumpur',
}, async (event) => {
    try {
        const projectsSnap = await db.collectionGroup('lazadaSettings')
            .where('isConnected', '==', true)
            .where('autoSync', '==', true)
            .get();

        for (const doc of projectsSnap.docs) {
            const settings = doc.data();
            try {
                const orders = await lazadaAPI.fetchOrders(settings);
                
                const projectId = doc.ref.parent.parent?.id;
                if (projectId) {
                    await db.doc(`users/${projectId}`).collection('lazadaOrders').add({
                        orders,
                        syncedAt: admin.firestore.FieldValue.serverTimestamp(),
                        status: 'success'
                    });
                }
            } catch (error: any) {
                const projectId = doc.ref.parent.parent?.id;
                if (projectId) {
                    await db.doc(`users/${projectId}`).collection('syncErrors').add({
                        marketplace: 'lazada',
                        error: error.message || String(error),
                        timestamp: admin.firestore.FieldValue.serverTimestamp(),
                        retryCount: 0
                    });
                }
            }
        }
    } catch (error) {
        console.error('Lazada Scheduled Sync Error:', error);
    }
});

// Scheduled function: Sync TikTok orders every 30 minutes
export const syncTikTokOrdersScheduled = onSchedule({
    schedule: 'every 30 minutes',
    timeZone: 'Asia/Kuala_Lumpur',
}, async (event) => {
    try {
        const projectsSnap = await db.collectionGroup('tikTokSettings')
            .where('isConnected', '==', true)
            .where('autoSync', '==', true)
            .get();

        for (const doc of projectsSnap.docs) {
            const settings = doc.data();
            try {
                const orders = await tiktokAPI.fetchOrders(settings);
                
                const projectId = doc.ref.parent.parent?.id;
                if (projectId) {
                    await db.doc(`users/${projectId}`).collection('tikTokOrders').add({
                        orders,
                        syncedAt: admin.firestore.FieldValue.serverTimestamp(),
                        status: 'success'
                    });
                }
            } catch (error: any) {
                const projectId = doc.ref.parent.parent?.id;
                if (projectId) {
                    await db.doc(`users/${projectId}`).collection('syncErrors').add({
                        marketplace: 'tiktok',
                        error: error.message || String(error),
                        timestamp: admin.firestore.FieldValue.serverTimestamp(),
                        retryCount: 0
                    });
                }
            }
        }
    } catch (error) {
        console.error('TikTok Scheduled Sync Error:', error);
    }
});

// Scheduled function: Sync Meta catalog every 1 hour
export const syncMetaCatalogScheduled = onSchedule({
    schedule: 'every 60 minutes',
    timeZone: 'Asia/Kuala_Lumpur',
}, async (event) => {
    try {
        const projectsSnap = await db.collectionGroup('metaSettings')
            .where('isConnected', '==', true)
            .where('autoSync', '==', true)
            .get();

        for (const doc of projectsSnap.docs) {
            const settings = doc.data();
            try {
                const catalogUpdates = await metaAPI.fetchCatalogUpdates(settings);
                
                const projectId = doc.ref.parent.parent?.id;
                if (projectId) {
                    await db.doc(`users/${projectId}`).collection('metaCatalog').add({
                        updates: catalogUpdates,
                        syncedAt: admin.firestore.FieldValue.serverTimestamp(),
                        status: 'success'
                    });
                }
            } catch (error: any) {
                const projectId = doc.ref.parent.parent?.id;
                if (projectId) {
                    await db.doc(`users/${projectId}`).collection('syncErrors').add({
                        marketplace: 'meta',
                        error: error.message || String(error),
                        timestamp: admin.firestore.FieldValue.serverTimestamp(),
                        retryCount: 0
                    });
                }
            }
        }
    } catch (error) {
        console.error('Meta Scheduled Sync Error:', error);
    }
});

// ===== HTTP FUNCTIONS =====

// HTTP Function: Manual sync trigger
export const manualMarketplaceSync = onRequest(async (req, res) => {
    // Enable CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
        res.status(200).end();
        return;
    }

    if (req.method !== 'POST') {
        res.status(405).json({ error: 'Method not allowed' });
        return;
    }

    try {
        const auth = await getAuthContextFromRequest(req);
        const { userId, marketplace } = req.body;
        
        if (!userId || !marketplace) {
            res.status(400).json({ error: 'Missing userId or marketplace' });
            return;
        }

        if (!isValidUid(userId)) {
            res.status(400).json({ error: 'Invalid userId format' });
            return;
        }

        if (auth.uid !== userId && !hasAdminPrivileges(auth.token)) {
            logSecurityDenied('manualMarketplaceSync', { callerUid: auth.uid, targetUserId: userId, marketplace });
            res.status(403).json({ error: 'Forbidden' });
            return;
        }

        if (!isValidMarketplace(marketplace)) {
            res.status(400).json({ error: 'Invalid marketplace' });
            return;
        }

        const userDoc = await db.doc(`users/${userId}`).get();
        if (!userDoc.exists) {
            res.status(404).json({ error: 'User not found' });
            return;
        }

        let orders: any[] = [];
        const userData = userDoc.data() as any;
        
        if (marketplace === 'shopee') {
            orders = await shopeeAPI.fetchOrders(userData?.shopeeSettings);
        } else if (marketplace === 'lazada') {
            orders = await lazadaAPI.fetchOrders(userData?.lazadaSettings);
        } else if (marketplace === 'tiktok') {
            orders = await tiktokAPI.fetchOrders(userData?.tikTokSettings);
        } else if (marketplace === 'meta') {
            orders = await metaAPI.fetchCatalogUpdates(userData?.metaSettings);
        }

        await db.doc(`users/${userId}`).collection(`${marketplace}Orders`).add({
            orders,
            syncedAt: admin.firestore.FieldValue.serverTimestamp(),
            status: 'success',
            manual: true
        });

        res.json({ success: true, ordersCount: orders.length });
    } catch (error: any) {
        console.error('Manual marketplace sync error:', error);
        res.status(500).json({ error: error.message });
    }
});

export const getPublicProductsSnapshot = onRequest({ cors: true, region: 'us-central1' }, async (req, res) => {
    if (req.method !== 'GET') {
        res.set('Allow', 'GET');
        res.status(405).json({ error: 'Method not allowed' });
        return;
    }

    try {
        const snapshot = await db.collection('publicProducts')
            .orderBy('createdAt', 'desc')
            .limit(120)
            .get();

        const products = snapshot.docs.map((doc) => {
            const data = doc.data();

            return {
                id: doc.id,
                name: data.name,
                brand: data.brand,
                model: data.model,
                category: data.category,
                supplier: data.supplier,
                description: data.description,
                specs: data.specs,
                remark: data.remark,
                images: data.images,
                variants: data.variants,
                marketingContent: data.marketingContent,
                salesType: data.salesType,
                marketplaceTargets: data.marketplaceTargets,
                condition: data.condition,
                productStatus: data.productStatus,
                history: data.history,
                createdAt: data.createdAt ?? null,
                isNewlyAdded: data.isNewlyAdded ?? false,
                live: data.live
            };
        });

        res.set('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
        res.status(200).json({
            products,
            count: products.length,
            fetchedAt: new Date().toISOString()
        });
    } catch (error: any) {
        console.error('Error generating public products snapshot:', error);
        res.status(500).json({ error: error?.message || 'Failed to fetch public products snapshot' });
    }
});

// ===== CALLABLE FUNCTIONS =====

// Function triggered when a user document is updated in Firestore to sync custom claims
export const syncUserClaims = onDocumentUpdated('users/{userId}', async (event) => {
    try {
        const userId = event.params.userId;
        const beforeData = event.data?.before.data();
        const afterData = event.data?.after.data();
        
        if (
            beforeData?.role !== afterData?.role ||
            beforeData?.branchId !== afterData?.branchId ||
            beforeData?.branchScopeType !== afterData?.branchScopeType ||
            JSON.stringify(beforeData?.branchIds || []) !== JSON.stringify(afterData?.branchIds || []) ||
            beforeData?.twoFactorEnabled !== afterData?.twoFactorEnabled
        ) {
            const branchScope = normalizeBranchScopeForRole(
                afterData?.role,
                afterData?.branchId,
                afterData?.branchScopeType,
                afterData?.branchIds
            );
            const claims = buildClaimsFromRole(afterData?.role, branchScope, afterData?.twoFactorEnabled === true);
            
            await admin.auth().setCustomUserClaims(userId, claims);
            
            console.log(`Custom claims updated for user ${userId} with role: ${afterData?.role}`);
        }
    } catch (error) {
        console.error('Error syncing user claims:', error);
    }
});

// User creation function
export const createUser = onCall(async (request) => {
    console.log('=== CREATE USER FUNCTION CALLED ===');
    
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Must be logged in to create users');
    }
    
    const callerToken = request.auth.token as Record<string, any>;

    if (!hasBusinessPrivileges(callerToken)) {
        logSecurityDenied('createUser', { callerUid: request.auth.uid });
        throw new HttpsError('permission-denied', 'Must be an admin or business owner to create users');
    }
    
    const { email, password, name, role, branchId, username, branchScopeType, branchIds } = request.data;
    const normalizedEmail = normalizeEmail(email);
    const normalizedName = typeof name === 'string' ? name.trim() : '';
    const normalizedUsername = normalizeUsername(username);
    
    if (!normalizedEmail || !password || !normalizedName) {
        throw new HttpsError('invalid-argument', 'Missing required fields: email, password, or name');
    }

    assertValidEmail(normalizedEmail);

    const targetRole = role || 'staff';
    if (!canManageUserRole(callerToken, targetRole)) {
        logSecurityDenied('createUser:role-escalation', { callerUid: request.auth.uid, requestedRole: targetRole });
        throw new HttpsError('permission-denied', 'Cannot create a user with that role');
    }

    const branchScope = normalizeBranchScopeForRole(targetRole, branchId, branchScopeType, branchIds);
    
    try {
        const userRecord = await admin.auth().createUser({
            email: normalizedEmail,
            password: password,
            displayName: normalizedName,
            disabled: false
        });
        
        const claims = buildClaimsFromRole(targetRole, branchScope, false);
        
        await admin.auth().setCustomUserClaims(userRecord.uid, claims);
        
        await db.collection('users').doc(userRecord.uid).set({
            name: normalizedName,
            username: normalizedUsername || normalizedEmail.split('@')[0],
            role: targetRole,
            branchId: branchScope.branchId,
            branchScopeType: branchScope.branchScopeType,
            branchIds: branchScope.branchIds,
            email: normalizedEmail,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            status: 'Active'
        });
        
        return { 
            success: true, 
            message: `User created successfully with UID: ${userRecord.uid}`,
            uid: userRecord.uid
        };
    } catch (error: any) {
        console.error('Error creating user:', error);

        if (error instanceof HttpsError) {
            throw error;
        }
        
        let errorMessage = 'Failed to create user';
        if (error.code === 'auth/email-already-exists') {
            errorMessage = 'A user with this email already exists';
        } else if (error.code === 'auth/invalid-email') {
            errorMessage = 'Please provide a valid email address';
        } else if (error.code) {
            errorMessage = `Error: ${error.code}`;
        }
        
        throw new HttpsError('internal', errorMessage);
    }
});

// Function to create the initial super admin account
export const createInitialSuperAdmin = onCall(async (request) => {
    const superAdminQuery = await db.collection('users')
        .where('role', '==', 'super-admin')
        .limit(1)
        .get();
    
    if (!superAdminQuery.empty) {
        throw new HttpsError('failed-precondition', 'A super admin already exists. Cannot create another initial super admin.');
    }
    
    const { email, password, name, username } = request.data;
    const normalizedEmail = normalizeEmail(email);
    const normalizedName = typeof name === 'string' ? name.trim() : '';
    const normalizedUsername = normalizeUsername(username);
    
    if (!normalizedEmail || !password || !normalizedName) {
        throw new HttpsError('invalid-argument', 'Missing required fields: email, password, or name');
    }

    assertValidEmail(normalizedEmail);
    
    try {
        const userRecord = await admin.auth().createUser({
            email: normalizedEmail,
            password: password,
            displayName: normalizedName,
            disabled: false
        });
        
        const claims = buildClaimsFromRole('super-admin', undefined, false);
        
        await admin.auth().setCustomUserClaims(userRecord.uid, claims);
        
        await db.collection('users').doc(userRecord.uid).set({
            name: normalizedName,
            username: normalizedUsername || normalizedEmail.split('@')[0],
            role: 'super-admin',
            email: normalizedEmail,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            status: 'Active'
        });
        
        return { 
            success: true, 
            message: `Initial super admin created successfully with UID: ${userRecord.uid}`,
            uid: userRecord.uid
        };
    } catch (error: any) {
        console.error('Error creating initial super admin:', error);
        
        let errorMessage = 'Failed to create initial super admin';
        if (error.code === 'auth/email-already-exists') {
            errorMessage = 'A user with this email already exists';
        }
        
        throw new HttpsError('internal', errorMessage);
    }
});

// Sync all user claims
export const syncAllUserClaims = onCall(async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Must be authenticated to call this function');
    }
    if (!hasAdminPrivileges(request.auth.token as Record<string, any>)) {
        logSecurityDenied('syncAllUserClaims', { callerUid: request.auth.uid });
        throw new HttpsError('permission-denied', 'Must be an admin to sync user claims');
    }
    
    try {
        const usersSnapshot = await db.collection('users').get();
        
        let updatedCount = 0;
        
        for (const doc of usersSnapshot.docs) {
            const userData = doc.data();
            const userId = doc.id;
            
            const branchScope = normalizeBranchScopeForRole(
                userData?.role,
                userData?.branchId,
                userData?.branchScopeType,
                userData?.branchIds
            );
            const claims = buildClaimsFromRole(userData?.role, branchScope, userData?.twoFactorEnabled === true);
            
            await admin.auth().setCustomUserClaims(userId, claims);
            
            console.log(`Custom claims updated for user ${userId} with role: ${userData?.role}`);
            updatedCount++;
        }
        
        return { success: true, message: `Updated claims for ${updatedCount} users` };
    } catch (error) {
        console.error('Error syncing all user claims:', error);
        throw new HttpsError('internal', 'Failed to sync user claims');
    }
});

// Update user claims
export const updateUserClaims = onCall(async (request) => {
    if (!request.auth) {
        logSecurityDenied('updateUserClaims', { callerUid: undefined });
        throw new HttpsError('permission-denied', 'Must be authenticated to update user claims');
    }
    const callerToken = request.auth.token as Record<string, any>;
    if (!hasBusinessPrivileges(callerToken)) {
        logSecurityDenied('updateUserClaims', { callerUid: request.auth?.uid });
        throw new HttpsError('permission-denied', 'Insufficient privileges to update user claims');
    }
    
    const { userId, role, branchId, branchScopeType, branchIds } = request.data;
    
    if (!userId || !isValidUid(userId)) {
        throw new HttpsError('invalid-argument', 'Missing userId parameter');
    }

    if (role && !canManageUserRole(callerToken, role)) {
        logSecurityDenied('updateUserClaims:role-escalation', { callerUid: request.auth.uid, requestedRole: role, targetUid: userId });
        throw new HttpsError('permission-denied', 'Cannot assign that role');
    }
    
    try {
        const userDoc = await db.collection('users').doc(userId).get();
        
        if (!userDoc.exists) {
            throw new HttpsError('not-found', 'User not found in Firestore');
        }
        
        const userData = userDoc.data();
        const effectiveRole = role || userData?.role;
        const branchScope = normalizeBranchScopeForRole(
            effectiveRole,
            branchId || userData?.branchId,
            branchScopeType || userData?.branchScopeType,
            branchIds || userData?.branchIds
        );
        
        const claims = buildClaimsFromRole(effectiveRole, branchScope, userData?.twoFactorEnabled === true);
        
        await admin.auth().setCustomUserClaims(userId, claims);
        
        console.log(`Custom claims updated for user ${userId} with role: ${effectiveRole}`);
        
        return { success: true, message: `Custom claims updated for user ${userId}` };
    } catch (error) {
        console.error('Error updating user claims:', error);
        throw new HttpsError('internal', 'Failed to update user claims');
    }
});

// Function to update user profile in Firebase Auth and Firestore
export const updateUserProfile = onCall(async (request) => {
    if (!request.auth) {
        logSecurityDenied('updateUserProfile', { callerUid: undefined });
        throw new HttpsError('permission-denied', 'Must be authenticated to update user profiles');
    }
    const callerToken = request.auth.token as Record<string, any>;
    if (!hasBusinessPrivileges(callerToken)) {
        logSecurityDenied('updateUserProfile', { callerUid: request.auth?.uid });
        throw new HttpsError('permission-denied', 'Insufficient privileges to update user profiles');
    }
    
    const { userId, name, email, password } = request.data;
    const normalizedName = typeof name === 'string' ? name.trim() : '';
    const normalizedEmail = normalizeEmail(email);
    
    if (!userId || !isValidUid(userId)) {
        throw new HttpsError('invalid-argument', 'Missing userId parameter');
    }
    
    try {
        // Get user data to verify existence
        const userDoc = await db.collection('users').doc(userId).get();
        
        if (!userDoc.exists) {
            throw new HttpsError('not-found', 'User not found in Firestore');
        }

        const targetRole = userDoc.data()?.role;
        if (!canManageUserRole(callerToken, targetRole)) {
            logSecurityDenied('updateUserProfile:target-role', { callerUid: request.auth.uid, targetUid: userId, targetRole });
            throw new HttpsError('permission-denied', 'Cannot update that user');
        }
        
        const updateOperations: { [key: string]: any } = {};
        
        // Update user profile in Firebase Auth if name or email changed
        if (name || email) {
            const profileUpdate: any = {};
            
            if (normalizedName) {
                profileUpdate.displayName = normalizedName;
                updateOperations['name'] = normalizedName;
            }
            
            if (normalizedEmail) {
                assertValidEmail(normalizedEmail);
                profileUpdate.email = normalizedEmail;
                updateOperations['email'] = normalizedEmail;
            }
            
            try {
                await admin.auth().updateUser(userId, profileUpdate);
                console.log(`User profile updated in Firebase Auth: ${userId}`);
            } catch (authError: any) {
                console.error(`Error updating user profile in Firebase Auth:`, authError);
                // If email update fails due to email already existing, we should handle it gracefully
                if (authError.code === 'auth/email-already-exists') {
                    throw new HttpsError('invalid-argument', 'Email already exists for another user');
                }
                throw authError; // Re-throw other errors
            }
        }
        
        // Update password in Firebase Auth if provided
        if (password) {
            try {
                await admin.auth().updateUser(userId, { password: password });
                console.log(`Password updated in Firebase Auth: ${userId}`);
            } catch (passwordError: any) {
                console.error(`Error updating password in Firebase Auth:`, passwordError);
                throw passwordError;
            }
        }
        
        // Update user document in Firestore
        if (Object.keys(updateOperations).length > 0 || password) {
            const firestoreUpdate: any = { ...updateOperations };
            
            if (password) {
                // If password was updated in Firebase Auth, we might want to clear/reset local password hash
                // depending on the application's authentication strategy
                // For now, we'll just log this
                console.log(`Password updated in Firebase Auth for user ${userId}`);
            }
            
            firestoreUpdate.updatedAt = admin.firestore.FieldValue.serverTimestamp();
            
            await db.collection('users').doc(userId).update(firestoreUpdate);
        }
        
        return { 
            success: true, 
            message: `User profile updated successfully`,
            userId: userId
        };
    } catch (error: any) {
        console.error('Error updating user profile:', error);
        throw new HttpsError('internal', error.message || 'Failed to update user profile');
    }
});

// Function to delete user from both Firebase Auth and Firestore
export const deleteUser = onCall(async (request) => {
    if (!request.auth) {
        logSecurityDenied('deleteUser', { callerUid: undefined });
        throw new HttpsError('permission-denied', 'Must be authenticated to delete users');
    }
    const callerToken = request.auth.token as Record<string, any>;
    if (!hasBusinessPrivileges(callerToken)) {
        logSecurityDenied('deleteUser', { callerUid: request.auth?.uid });
        throw new HttpsError('permission-denied', 'Insufficient privileges to delete users');
    }
    
    const { userId } = request.data;
    
    if (!userId || !isValidUid(userId)) {
        throw new HttpsError('invalid-argument', 'Missing userId parameter');
    }
    
    try {
        // First, get user data to verify existence and log details
        const userDoc = await db.collection('users').doc(userId).get();
        
        if (!userDoc.exists) {
            throw new HttpsError('not-found', 'User not found in Firestore');
        }
        
        const userData = userDoc.data();
        if (!canManageUserRole(callerToken, userData?.role)) {
            logSecurityDenied('deleteUser:target-role', { callerUid: request.auth.uid, targetUid: userId, targetRole: userData?.role });
            throw new HttpsError('permission-denied', 'Cannot delete that user');
        }
        console.log(`Deleting user: ${userData?.name} (${userId}), role: ${userData?.role}`);
        
        // Delete user from Firebase Authentication
        try {
            await admin.auth().deleteUser(userId);
            console.log(`User deleted from Firebase Auth: ${userId}`);
        } catch (authError) {
            console.error(`Error deleting user from Firebase Auth:`, authError);
            // Continue with Firestore deletion even if auth deletion fails
        }
        
        // Delete user document from Firestore
        await db.collection('users').doc(userId).delete();
        
        // Also delete any related documents in subcollections
        try {
            // Delete user's 2FA sessions if any
            const sessionsSnapshot = await db.collection('twoFactorSessions')
                .where('userId', '==', userId)
                .get();
            
            for (const sessionDoc of sessionsSnapshot.docs) {
                await sessionDoc.ref.delete();
            }
            
            // Delete user's 2FA recovery sessions if any
            const recoverySnapshot = await db.collection('twoFactorRecovery')
                .where('userId', '==', userId)
                .get();
            
            for (const recoveryDoc of recoverySnapshot.docs) {
                await recoveryDoc.ref.delete();
            }
        } catch (subcollectionsError) {
            console.error('Error deleting related documents:', subcollectionsError);
            // Continue with main operation
        }
        
        console.log(`User completely removed: ${userId}`);
        
        return { 
            success: true, 
            message: `User ${userData?.name} has been completely removed from the system`,
            userId: userId
        };
    } catch (error) {
        console.error('Error deleting user:', error);
        throw new HttpsError('internal', 'Failed to delete user');
    }
});

// ===== 2FA FUNCTIONS =====

// ===== 2FA FUNCTIONS =====

/**
 * Create 2FA login session - checks if user has 2FA enabled
 * Called during login to determine if 2FA verification is needed
 */
export const create2FALoginSession = onCall(async (request) => {
    try {
        if (!request.auth?.uid) {
            throw new HttpsError('unauthenticated', 'User not authenticated');
        }
        const userId = request.auth.uid;

        // Check if user has 2FA enabled
        const userDoc = await db.collection('users').doc(userId).get();
        if (!userDoc.exists) {
            throw new HttpsError('not-found', 'User not found');
        }

        const userData = userDoc.data();
        const twoFactorSetup = userData?.twoFactorSetup;
        
        // If 2FA is not enabled, return immediately
        if (!twoFactorSetup?.enabled) {
            return {
                requiresTwoFA: false,
            };
        }

        // Create a temporary session for 2FA verification
        const sessionId = crypto.randomUUID();
        const tempToken = crypto.randomBytes(32).toString('hex');
        const expiresAt = admin.firestore.Timestamp.fromDate(
            new Date(Date.now() + 5 * 60 * 1000) // 5 minutes
        );

        await db.collection('twoFactorSessions').doc(sessionId).set({
            userId,
            tempToken,
            expiresAt,
            verified: false,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });

        return {
            requiresTwoFA: true,
            sessionId: sessionId,
            tempToken: tempToken,
            expiresIn: 5 * 60, // 5 minutes in seconds
        };
    } catch (error: any) {
        console.error('create2FALoginSession error:', error);
        throw new HttpsError('internal', error.message || 'Failed to create 2FA session');
    }
});

/**
 * Verify 2FA token during login
 */
export const verify2FAToken = onCall(async (request) => {
    try {
        const { sessionId, token } = request.data;

        if (!sessionId || !token) {
            throw new HttpsError('invalid-argument', 'sessionId and token are required');
        }

        // Get the session
        const sessionDoc = await db.collection('twoFactorSessions').doc(sessionId).get();
        if (!sessionDoc.exists) {
            return {
                success: false,
                error: 'Session not found or expired',
            };
        }

        const sessionData = sessionDoc.data();

        if (!request.auth?.uid || request.auth.uid !== sessionData?.userId) {
            throw new HttpsError('permission-denied', 'Session does not belong to authenticated user');
        }
        
        // Check if session is expired
        if (sessionData?.expiresAt.toDate() < new Date()) {
            await db.collection('twoFactorSessions').doc(sessionId).delete();
            return {
                success: false,
                error: 'Session expired',
            };
        }

        // Get user's 2FA setup
        const userDoc = await db.collection('users').doc(sessionData?.userId).get();
        if (!userDoc.exists) {
            return {
                success: false,
                error: 'User not found',
            };
        }

        const userData = userDoc.data();
        const twoFactorSetup = userData?.twoFactorSetup;

        if (!twoFactorSetup?.enabled || !twoFactorSetup?.secret) {
            return {
                success: false,
                error: '2FA not properly configured',
            };
        }

        // Verify the TOTP token
        const isValidToken = verifyTOTP(twoFactorSetup.secret, token);
        
        // Also check backup codes if token verification fails
        let usedBackupCode = false;
        if (!isValidToken && twoFactorSetup.backupCodes) {
            const backupCodeIndex = twoFactorSetup.backupCodes.indexOf(token);
            if (backupCodeIndex !== -1) {
                // Remove used backup code
                const updatedBackupCodes = [...twoFactorSetup.backupCodes];
                updatedBackupCodes.splice(backupCodeIndex, 1);
                
                await db.collection('users').doc(sessionData?.userId).update({
                    'twoFactorSetup.backupCodes': updatedBackupCodes,
                    [`twoFactorSetup.backupCodesUsed.${token}`]: admin.firestore.FieldValue.serverTimestamp(),
                });
                
                usedBackupCode = true;
            }
        }

        if (!isValidToken && !usedBackupCode) {
            return {
                success: false,
                error: 'Invalid verification code',
            };
        }

        // Mark session as verified and delete it
        await db.collection('twoFactorSessions').doc(sessionId).delete();

        // Create a custom token for the user to complete authentication
        const customToken = await admin.auth().createCustomToken(sessionData?.userId, {
            twoFactorVerified: true,
        });

        return {
            success: true,
            authToken: customToken,
        };
    } catch (error: any) {
        console.error('verify2FAToken error:', error);
        throw new HttpsError('internal', error.message || 'Failed to verify 2FA token');
    }
});

/**
 * Get 2FA status for user
 */
export const get2FAStatus = onCall(async (request) => {
    try {
        if (!request.auth) {
            throw new HttpsError('unauthenticated', 'User not authenticated');
        }

        const userId = request.auth.uid;

        const userDoc = await db.collection('users').doc(userId).get();
        if (!userDoc.exists) {
            throw new HttpsError('not-found', 'User not found');
        }

        const userData = userDoc.data();
        const twoFactorSetup = userData?.twoFactorSetup;

        return {
            success: true,
            enabled: twoFactorSetup?.enabled || false,
            backupCodesRemaining: twoFactorSetup?.backupCodes?.length || 0,
        };
    } catch (error: any) {
        console.error('get2FAStatus error:', error);
        throw new HttpsError('internal', error.message || 'Failed to get 2FA status');
    }
});

// ===== OLLAMA PROXY =====

export const ollamaProxy = onRequest({ cors: true }, async (req, res) => {
    try {
        if (req.method !== 'POST') {
            res.status(405).json({ error: 'Method not allowed' });
            return;
        }

        await getAuthContextFromRequest(req);
        const { endpoint, ...ollamaBody } = req.body;
        
        const defaultOllamaUrl = process.env.OLLAMA_BASE_URL || 'http://192.168.1.45:11434';
        const configuredAllowList = (process.env.OLLAMA_ALLOWED_ENDPOINTS || defaultOllamaUrl)
            .split(',')
            .map((value) => value.trim())
            .filter(Boolean);

        const requestedUrl = endpoint || defaultOllamaUrl;
        if (!isAllowedEndpointOrigin(requestedUrl, configuredAllowList)) {
            logSecurityDenied('ollamaProxy', { endpoint: requestedUrl });
            // Keep invalid/misconfigured endpoint message generic.
            res.status(400).json({ error: 'Invalid endpoint URL' });
            return;
        }
        const parsedUrl = new URL(requestedUrl);

        const response = await axios.post(`${parsedUrl.origin}/api/chat`, ollamaBody, {
            headers: {
                'Content-Type': 'application/json',
            },
            timeout: 120000,
        });

        res.json(response.data);
    } catch (error: any) {
        console.error('Ollama proxy error:', error.message);
        res.status(500).json({ 
            error: error.message || 'Failed to connect to Ollama',
            details: error.response?.data 
        });
    }
});

// ===== PUBLIC PRODUCTS SYNC =====

// Function to sync live products to publicProducts collection
export const syncPublicProducts = onDocumentWritten('products/{productId}', async (event) => {
    const productId = event.params.productId;
    const afterData = event.data?.after?.data();
    const beforeData = event.data?.before?.data();

    try {
        // If document was deleted, remove from publicProducts
        if (!event.data?.after.exists) {
            console.log(`Product ${productId} deleted, removing from publicProducts`);
            await db.collection('publicProducts').doc(productId).delete();
            return;
        }

        // If live status changed or new document
        const wasLive = beforeData?.live === true;
        const isLive = afterData?.live === true;

        if (isLive) {
            // Product is live, copy to publicProducts
            console.log(`Product ${productId} is live, syncing to publicProducts`);
            await db.collection('publicProducts').doc(productId).set(afterData);
        } else if (wasLive && !isLive) {
            // Product was live but no longer is, remove from publicProducts
            console.log(`Product ${productId} is no longer live, removing from publicProducts`);
            await db.collection('publicProducts').doc(productId).delete();
        }
        // If never was live and still not live, do nothing

    } catch (error) {
        console.error(`Error syncing product ${productId} to publicProducts:`, error);
    }
});

// ===== HELPER FUNCTIONS =====

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(value: unknown): string {
    return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function normalizeUsername(value: unknown): string {
    return typeof value === 'string' ? value.trim() : '';
}

function assertValidEmail(email: string): void {
    if (!EMAIL_REGEX.test(email)) {
        throw new HttpsError('invalid-argument', 'Please provide a valid email address');
    }
}

type BranchScope = {
    branchId?: string;
    branchIds: string[];
    branchScopeType?: 'global' | 'branch';
};

function normalizeBranchScopeForRole(
    role: string | undefined,
    branchId?: string,
    branchScopeType?: string,
    branchIds?: unknown
): BranchScope {
    const normalizedBranchId = typeof branchId === 'string' && branchId.trim() !== '' && branchId !== 'all'
        ? branchId
        : undefined;
    const normalizedBranchIds = Array.isArray(branchIds)
        ? branchIds.filter((value): value is string => typeof value === 'string' && value.trim() !== '' && value !== 'all')
        : [];

    if (role === 'staff' || role === 'manager') {
        const effectiveBranchId = normalizedBranchId || normalizedBranchIds[0];
        return {
            branchId: effectiveBranchId,
            branchIds: effectiveBranchId ? [effectiveBranchId] : [],
            branchScopeType: effectiveBranchId ? 'branch' : undefined
        };
    }

    if (role === 'customer') {
        return {
            branchIds: []
        };
    }

    return {
        branchIds: [],
        branchScopeType: 'global'
    };
}

function buildClaimsFromRole(role: string | undefined, branchScopeInput?: BranchScope | string, twoFactorEnabled: boolean = false): any {
    let claims: any = {};
    const normalizedBranchScope = typeof branchScopeInput === 'string' || branchScopeInput === undefined
        ? normalizeBranchScopeForRole(role, branchScopeInput)
        : branchScopeInput;
    
    switch (role) {
        case 'super-admin':
            claims = {
                role: 'super-admin',
                superAdmin: true,
                admin: true,
                staff: true,
                manager: true
            };
            break;
        case 'admin':
            claims = {
                role: 'admin',
                admin: true,
                staff: true,
                manager: true
            };
            break;
        case 'business-owner':
            claims = {
                role: 'business-owner',
                owner: true,
                staff: true
            };
            break;
        case 'manager':
            claims = {
                role: 'manager',
                manager: true,
                staff: true
            };
            break;
        case 'staff':
            claims = {
                role: 'staff',
                staff: true
            };
            break;
        case 'customer':
            claims = {
                role: 'customer'
            };
            break;
        default:
            claims = {
                role: 'staff',
                staff: true
            };
            break;
    }
    
    if (normalizedBranchScope.branchScopeType) {
        claims.branchScopeType = normalizedBranchScope.branchScopeType;
    }

    if (normalizedBranchScope.branchIds.length > 0) {
        claims.branchIds = normalizedBranchScope.branchIds;
    }
    
    if (normalizedBranchScope.branchId) {
        claims.branchId = normalizedBranchScope.branchId;
    }

    claims.twoFactorEnabled = twoFactorEnabled;
    
    return claims;
}

/**
 * Verify TOTP token
 */
function verifyTOTP(secret: string, token: string, window: number = 1): boolean {
    try {
        const epoch = Math.floor(Date.now() / 1000);
        const step = 30; // 30 second time step
        
        // Check current and adjacent time windows
        for (let i = -window; i <= window; i++) {
            const counter = Math.floor((epoch + (i * step)) / step);
            const generatedToken = generateTOTP(secret, counter);
            if (generatedToken === token) {
                return true;
            }
        }
        return false;
    } catch (error) {
        console.error('TOTP verification error:', error);
        return false;
    }
}

/**
 * Generate TOTP token for a given counter
 */
function generateTOTP(secret: string, counter: number): string {
    try {
        // Decode base32 secret
        const decodedSecret = base32Decode(secret);
        
        // Convert counter to buffer
        const counterBuffer = Buffer.alloc(8);
        for (let i = 7; i >= 0; i--) {
            counterBuffer[i] = counter & 0xff;
            counter = counter >> 8;
        }
        
        // Generate HMAC-SHA1
        const hmac = crypto.createHmac('sha1', decodedSecret);
        hmac.update(counterBuffer);
        const hash = hmac.digest();
        
        // Dynamic truncation
        const offset = hash[hash.length - 1] & 0xf;
        const binary = ((hash[offset] & 0x7f) << 24) |
                       ((hash[offset + 1] & 0xff) << 16) |
                       ((hash[offset + 2] & 0xff) << 8) |
                       (hash[offset + 3] & 0xff);
        
        // Generate 6-digit code
        const otp = binary % 1000000;
        return otp.toString().padStart(6, '0');
    } catch (error) {
        console.error('TOTP generation error:', error);
        return '';
    }
}

/**
 * Decode base32 string
 */
function base32Decode(encoded: string): Buffer {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    const cleanedInput = encoded.toUpperCase().replace(/[^A-Z2-7]/g, '');
    
    let bits = '';
    for (const char of cleanedInput) {
        const val = alphabet.indexOf(char);
        if (val === -1) continue;
        bits += val.toString(2).padStart(5, '0');
    }
    
    const bytes: number[] = [];
    for (let i = 0; i + 8 <= bits.length; i += 8) {
        bytes.push(parseInt(bits.substring(i, i + 8), 2));
    }
    
    return Buffer.from(bytes);
}

// ===== CUSTOMER CLAIMS =====

export const setCustomerClaim = onCall(async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    const { uid } = request.data;

    if (!uid || !isValidUid(uid)) {
        throw new HttpsError('invalid-argument', 'UID is required');
    }

    const authToken = request.auth.token as Record<string, any>;
    const isSelf = request.auth.uid === uid;
    if (!isSelf && !hasAdminPrivileges(authToken)) {
        logSecurityDenied('setCustomerClaim', { callerUid: request.auth.uid, targetUid: uid });
        throw new HttpsError('permission-denied', 'Cannot set claim for another user');
    }

    try {
    await admin.auth().setCustomUserClaims(uid, buildClaimsFromRole('customer', undefined, false));
        return { success: true, message: 'Customer claim set successfully' };
    } catch (error: any) {
        console.error('Error setting customer claim:', error);
        throw new HttpsError('internal', 'Failed to set customer claim');
    }
});

// ===== CUSTOMER BLOCK/UNBLOCK =====

export const disableCustomerAuth = onCall(async (request) => {
    // Only allow admin/super-admin to disable users
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    // Check if caller has admin role
    const callerClaims = request.auth.token;
    if (!hasAdminPrivileges(callerClaims as Record<string, any>)) {
        logSecurityDenied('disableCustomerAuth', { callerUid: request.auth.uid });
        throw new HttpsError('permission-denied', 'Only admins can disable customer accounts');
    }

    const { uid } = request.data;

    if (!uid || !isValidUid(uid)) {
        throw new HttpsError('invalid-argument', 'UID is required');
    }

    try {
        await admin.auth().updateUser(uid, { disabled: true });
        console.log(`Customer account disabled: ${uid}`);
        return { success: true, message: 'Customer account disabled successfully' };
    } catch (error: any) {
        console.error('Error disabling customer account:', error);
        throw new HttpsError('internal', 'Failed to disable customer account');
    }
});

export const enableCustomerAuth = onCall(async (request) => {
    // Only allow admin/super-admin to enable users
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    // Check if caller has admin role
    const callerClaims = request.auth.token;
    if (!hasAdminPrivileges(callerClaims as Record<string, any>)) {
        logSecurityDenied('enableCustomerAuth', { callerUid: request.auth.uid });
        throw new HttpsError('permission-denied', 'Only admins can enable customer accounts');
    }

    const { uid } = request.data;

    if (!uid || !isValidUid(uid)) {
        throw new HttpsError('invalid-argument', 'UID is required');
    }

    try {
        await admin.auth().updateUser(uid, { disabled: false });
        console.log(`Customer account enabled: ${uid}`);
        return { success: true, message: 'Customer account enabled successfully' };
    } catch (error: any) {
        console.error('Error enabling customer account:', error);
        throw new HttpsError('internal', 'Failed to enable customer account');
    }
});

// ===== CART FUNCTIONS =====

export const addToCustomerCart = onCall(async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    const { productId, variantId, quantity, price, name, image } = request.data;
    const uid = request.auth.uid;

    const productIdStr = typeof productId === 'string' ? productId.trim() : '';
    const variantIdStr = typeof variantId === 'string' ? variantId.trim() : undefined;
    const nameStr = typeof name === 'string' ? name.trim() : '';
    const imageStr = typeof image === 'string' ? image.trim() : undefined;
    const quantityNum = Number(quantity);
    const priceNum = Number(price);

    if (!productIdStr || !nameStr || !Number.isInteger(quantityNum) || quantityNum <= 0 || !Number.isFinite(priceNum) || priceNum < 0) {
        throw new HttpsError('invalid-argument', 'Product information is required');
    }

    try {
        const customerRef = db.collection('customers').doc(uid);
        const customerDoc = await customerRef.get();

        if (!customerDoc.exists) {
            throw new HttpsError('not-found', 'Customer document not found');
        }

        const customerData = customerDoc.data();
        const currentCart = customerData?.cart || [];

        const existingItemIndex = currentCart.findIndex(
            (item: any) => item.productId === productIdStr && item.variantId === variantIdStr
        );

        if (existingItemIndex >= 0) {
            currentCart[existingItemIndex].quantity += quantityNum;
        } else {
            currentCart.push({
                productId: productIdStr,
                variantId: variantIdStr,
                quantity: quantityNum,
                price: priceNum,
                name: nameStr,
                image: imageStr
            });
        }

        await customerRef.update({
            cart: currentCart,
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        return { success: true, cart: currentCart };
    } catch (error: any) {
        console.error('Error adding to cart:', error);
        throw new HttpsError('internal', 'Failed to add item to cart');
    }
});

export const removeFromCustomerCart = onCall(async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    const { productId } = request.data;
    const uid = request.auth.uid;

    if (!productId) {
        throw new HttpsError('invalid-argument', 'Product ID is required');
    }

    try {
        const customerRef = db.collection('customers').doc(uid);
        const customerDoc = await customerRef.get();

        if (!customerDoc.exists) {
            throw new HttpsError('not-found', 'Customer document not found');
        }

        const customerData = customerDoc.data();
        const currentCart = customerData?.cart || [];

        const newCart = currentCart.filter((item: any) => item.productId !== productId);

        await customerRef.update({
            cart: newCart,
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        return { success: true, cart: newCart };
    } catch (error: any) {
        console.error('Error removing from cart:', error);
        throw new HttpsError('internal', 'Failed to remove item from cart');
    }
});

export const clearCustomerCart = onCall(async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    const uid = request.auth.uid;

    try {
        const customerRef = db.collection('customers').doc(uid);
        await customerRef.update({
            cart: [],
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        return { success: true };
    } catch (error: any) {
        console.error('Error clearing cart:', error);
        throw new HttpsError('internal', 'Failed to clear cart');
    }
});

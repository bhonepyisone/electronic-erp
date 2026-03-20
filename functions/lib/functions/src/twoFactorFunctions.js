"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.cleanup2FARecoverySessions = exports.cleanup2FASessions = exports.complete2FARecovery = exports.initiate2FARecovery = exports.regenerateBackupCodes = exports.disable2FA = exports.get2FAStatus = exports.verify2FAToken = exports.create2FALoginSession = exports.verify2FASetup = exports.initiate2FA = void 0;
/**
 * Deprecated 2FA module.
 * Active deployment entrypoint is functions/src/index.ts.
 * Keep this file only for reference until fully removed.
 */
const functions = __importStar(require("firebase-functions"));
const admin = __importStar(require("firebase-admin"));
const twoFactorAuth = __importStar(require("../../utils/twoFactorAuth"));
const db = admin.firestore();
/**
 * Cloud Functions for 2FA Management
 * These are called from the frontend during authentication flow
 */
/**
 * Initiate 2FA setup - Generate QR code and backup codes
 */
exports.initiate2FA = functions.https.onCall(async (data, context) => {
    try {
        // Verify authentication
        if (!context?.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User not authenticated');
        }
        const userId = context.auth.uid;
        const email = data.email;
        if (!email) {
            throw new functions.https.HttpsError('invalid-argument', 'email is required');
        }
        // Generate 2FA secret and QR code
        const { secret, qrCode } = twoFactorAuth.generateTotpSecret(email);
        const backupCodes = twoFactorAuth.generateBackupCodes(10);
        // Store setup in Firestore (not yet verified)
        await db.collection('users').doc(userId).set({
            twoFactorSetup: {
                userId,
                enabled: false,
                secret,
                backupCodes,
                createdAt: admin.firestore.Timestamp.now(),
                backupCodesUsed: {},
            },
            twoFactorSetupInitiatedAt: admin.firestore.Timestamp.now(),
        }, { merge: true });
        // Convert promise to string
        const qrCodeString = await qrCode;
        return {
            success: true,
            secret,
            qrCode: qrCodeString,
            backupCodes,
        };
    }
    catch (error) {
        console.error('initiate2FA error:', error);
        throw new functions.https.HttpsError('internal', error.message || 'Failed to initiate 2FA');
    }
});
/**
 * Verify 2FA setup - Confirm TOTP token and enable 2FA
 */
exports.verify2FASetup = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User not authenticated');
        }
        const userId = context.auth.uid;
        const token = data.token;
        if (!token || token.length !== 6) {
            throw new functions.https.HttpsError('invalid-argument', 'Token must be 6 digits');
        }
        // Verify token
        const isValid = await twoFactorAuth.verify2FASetup(userId, token);
        if (!isValid) {
            return {
                success: false,
                error: 'Invalid token',
            };
        }
        return {
            success: true,
            message: '2FA enabled successfully',
        };
    }
    catch (error) {
        console.error('verify2FASetup error:', error);
        throw new functions.https.HttpsError('internal', error.message || 'Failed to verify 2FA');
    }
});
/**
 * Login: Create 2FA session for verification
 */
exports.create2FALoginSession = functions.https.onCall(async (data, context) => {
    try {
        console.log('=== CREATE 2FA LOGIN SESSION CALLED ===');
        console.log('Request context:', context);
        console.log('Request data:', { ...data, userId: data.userId ? '[HIDDEN]' : undefined });
        if (!context?.auth?.uid) {
            throw new functions.https.HttpsError('unauthenticated', 'User not authenticated');
        }
        const userId = context.auth.uid;
        // Check if user has 2FA enabled
        const userDoc = await db.collection('users').doc(userId).get();
        if (!userDoc.exists) {
            console.error('User not found in database:', userId);
            throw new functions.https.HttpsError('not-found', 'User not found');
        }
        const userData = userDoc.data();
        console.log('User found, checking 2FA status for:', userId);
        console.log('User 2FA data:', userData?.twoFactorSetup);
        const twoFactorSetup = userData?.twoFactorSetup;
        if (!twoFactorSetup?.enabled) {
            console.log('2FA not enabled for user, returning requiresTwoFA: false');
            return {
                requiresTwoFA: false,
            };
        }
        console.log('2FA enabled for user, creating session');
        // Create session
        const session = await twoFactorAuth.create2FASession(userId);
        console.log('2FA session created successfully:', session.sessionId);
        return {
            requiresTwoFA: true,
            sessionId: session.sessionId,
            tempToken: session.tempToken,
            expiresIn: 5 * 60, // 5 minutes in seconds
        };
    }
    catch (error) {
        console.error('create2FALoginSession error:', error);
        console.error('Error details:', {
            message: error.message,
            code: error.code,
            status: error.status
        });
        throw new functions.https.HttpsError('internal', error.message || 'Failed to create 2FA session');
    }
});
/**
 * Verify 2FA token during login
 */
exports.verify2FAToken = functions.https.onCall(async (data, context) => {
    try {
        console.log('=== VERIFY 2FA TOKEN CALLED ===');
        console.log('Request context:', context);
        console.log('Request data:', { ...data, token: data.token ? '[HIDDEN]' : undefined });
        const sessionId = data.sessionId;
        const token = data.token;
        if (!sessionId || !token) {
            console.error('Missing sessionId or token in request data');
            throw new functions.https.HttpsError('invalid-argument', 'sessionId and token are required');
        }
        console.log('Verifying 2FA session:', sessionId);
        const result = await twoFactorAuth.verify2FASession(sessionId, token);
        if (!result.success) {
            console.log('2FA verification failed:', result.error);
            return {
                success: false,
                error: result.error,
            };
        }
        console.log('2FA verification successful, returning auth token');
        return {
            success: true,
            authToken: result.authToken,
        };
    }
    catch (error) {
        console.error('verify2FAToken error:', error);
        console.error('Error details:', {
            message: error.message,
            code: error.code,
            status: error.status
        });
        throw new functions.https.HttpsError('internal', error.message || 'Failed to verify 2FA token');
    }
});
/**
 * Get 2FA status for user
 */
exports.get2FAStatus = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User not authenticated');
        }
        const userId = context.auth.uid;
        const status = await twoFactorAuth.get2FAStatus(userId);
        return {
            ...status,
            success: true,
        };
    }
    catch (error) {
        console.error('get2FAStatus error:', error);
        throw new functions.https.HttpsError('internal', error.message || 'Failed to get 2FA status');
    }
});
/**
 * Disable 2FA for user
 */
exports.disable2FA = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User not authenticated');
        }
        const userId = context.auth.uid;
        await twoFactorAuth.disable2FA(userId);
        return {
            success: true,
            message: '2FA disabled successfully',
        };
    }
    catch (error) {
        console.error('disable2FA error:', error);
        throw new functions.https.HttpsError('internal', error.message || 'Failed to disable 2FA');
    }
});
/**
 * Regenerate backup codes
 */
exports.regenerateBackupCodes = functions.https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'User not authenticated');
        }
        const userId = context.auth.uid;
        const newCodes = await twoFactorAuth.regenerateBackupCodes(userId);
        return {
            success: true,
            backupCodes: newCodes,
            message: 'Backup codes regenerated. Old codes are no longer valid.',
        };
    }
    catch (error) {
        console.error('regenerateBackupCodes error:', error);
        throw new functions.https.HttpsError('internal', error.message || 'Failed to regenerate backup codes');
    }
});
/**
 * Initiate 2FA recovery for lost device
 */
exports.initiate2FARecovery = functions.https.onCall(async (data, context) => {
    try {
        // This can be called without auth for account recovery
        const userId = data.userId;
        const email = data.email;
        const recoveryCode = data.recoveryCode;
        if (!userId || !email) {
            throw new functions.https.HttpsError('invalid-argument', 'userId and email are required');
        }
        const result = await twoFactorAuth.initiate2FARecovery(userId, email);
        // Store recovery setup temporarily
        await db.collection('twoFactorRecovery').doc(userId).set({
            userId,
            secret: result.secret,
            backupCodes: result.backupCodes,
            createdAt: admin.firestore.Timestamp.now(),
            expiresAt: admin.firestore.Timestamp.fromDate(new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
            ),
        });
        return {
            success: true,
            qrCode: result.qrCode,
            backupCodes: result.backupCodes,
            recoveryToken: result.recoveryToken,
            message: 'Recovery initiated. Verify with your authenticator within 24 hours.',
        };
    }
    catch (error) {
        console.error('initiate2FARecovery error:', error);
        throw new functions.https.HttpsError('internal', error.message || 'Failed to initiate recovery');
    }
});
/**
 * Complete 2FA recovery
 */
exports.complete2FARecovery = functions.https.onCall(async (data, context) => {
    try {
        const userId = data.userId;
        const recoveryToken = data.recoveryToken;
        const token = data.token;
        if (!userId || !recoveryToken || !token) {
            throw new functions.https.HttpsError('invalid-argument', 'userId, recoveryToken, and token are required');
        }
        const success = await twoFactorAuth.complete2FARecovery(userId, recoveryToken, token);
        if (!success) {
            return {
                success: false,
                error: 'Recovery failed. Invalid token or expired recovery session.',
            };
        }
        return {
            success: true,
            message: '2FA recovery completed. You can now log in normally.',
        };
    }
    catch (error) {
        console.error('complete2FARecovery error:', error);
        throw new functions.https.HttpsError('internal', error.message || 'Failed to complete recovery');
    }
});
/**
 * Cleanup expired 2FA sessions (scheduled job)
 */
exports.cleanup2FASessions = functions.https.onRequest(async (req, res) => {
    // Enable CORS for all requests
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    // Handle preflight OPTIONS requests
    if (req.method === 'OPTIONS') {
        res.status(200).end();
        return;
    }
    if (req.method !== 'POST') {
        res.status(405).json({ error: 'Method not allowed' });
        return;
    }
    try {
        const now = admin.firestore.Timestamp.now();
        const expiredSessions = await db
            .collection('twoFactorSessions')
            .where('expiresAt', '<', now)
            .get();
        let deleted = 0;
        for (const doc of expiredSessions.docs) {
            await doc.ref.delete();
            deleted++;
        }
        console.log(`Cleaned up ${deleted} expired 2FA sessions`);
        res.status(200).json({
            deleted,
        });
    }
    catch (error) {
        console.error('cleanup2FASessions error:', error);
        res.status(500).json({ error: error.message });
    }
});
/**
 * Cleanup expired recovery sessions (scheduled job)
 */
exports.cleanup2FARecoverySessions = functions.https.onRequest(async (req, res) => {
    // Enable CORS for all requests
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    // Handle preflight OPTIONS requests
    if (req.method === 'OPTIONS') {
        res.status(200).end();
        return;
    }
    if (req.method !== 'POST') {
        res.status(405).json({ error: 'Method not allowed' });
        return;
    }
    try {
        const now = admin.firestore.Timestamp.now();
        const expiredRecoveries = await db
            .collection('twoFactorRecovery')
            .where('expiresAt', '<', now)
            .get();
        let deleted = 0;
        for (const doc of expiredRecoveries.docs) {
            await doc.ref.delete();
            deleted++;
        }
        console.log(`Cleaned up ${deleted} expired recovery sessions`);
        res.status(200).json({
            deleted,
        });
    }
    catch (error) {
        console.error('cleanup2FARecoverySessions error:', error);
        res.status(500).json({ error: error.message });
    }
});
exports.default = {
    initiate2FA: exports.initiate2FA,
    verify2FASetup: exports.verify2FASetup,
    create2FALoginSession: exports.create2FALoginSession,
    verify2FAToken: exports.verify2FAToken,
    get2FAStatus: exports.get2FAStatus,
    disable2FA: exports.disable2FA,
    regenerateBackupCodes: exports.regenerateBackupCodes,
    initiate2FARecovery: exports.initiate2FARecovery,
    complete2FARecovery: exports.complete2FARecovery,
    cleanup2FASessions: exports.cleanup2FASessions,
    cleanup2FARecoverySessions: exports.cleanup2FARecoverySessions,
};
//# sourceMappingURL=twoFactorFunctions.js.map
/**
 * Deprecated 2FA module.
 * Active deployment entrypoint is functions/src/index.ts.
 * Keep this file only for reference until fully removed.
 */
import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import * as twoFactorAuth from '../../utils/twoFactorAuth';

const db = admin.firestore();

/**
 * Cloud Functions for 2FA Management
 * These are called from the frontend during authentication flow
 */

/**
 * Initiate 2FA setup - Generate QR code and backup codes
 */
export const initiate2FA = functions.https.onCall(async (data: any, context: any) => {
    try {
        // Verify authentication
        if (!context?.auth) {
            throw new functions.https.HttpsError(
                'unauthenticated',
                'User not authenticated'
            );
        }

        const userId = context.auth.uid;
        const email = data.email;

        if (!email) {
            throw new functions.https.HttpsError(
                'invalid-argument',
                'email is required'
            );
        }

        // Generate 2FA secret and QR code
        const { secret, qrCode } = twoFactorAuth.generateTotpSecret(email);
        const backupCodes = twoFactorAuth.generateBackupCodes(10);

        // Store setup in Firestore (not yet verified)
        await db.collection('users').doc(userId).set(
            {
                twoFactorSetup: {
                    userId,
                    enabled: false,
                    secret,
                    backupCodes,
                    createdAt: admin.firestore.Timestamp.now(),
                    backupCodesUsed: {},
                },
                twoFactorSetupInitiatedAt: admin.firestore.Timestamp.now(),
            },
            { merge: true }
        );

        // Convert promise to string
        const qrCodeString = await qrCode;

        return {
            success: true,
            secret,
            qrCode: qrCodeString,
            backupCodes,
        };
    } catch (error: any) {
        console.error('initiate2FA error:', error);
        throw new functions.https.HttpsError(
            'internal',
            error.message || 'Failed to initiate 2FA'
        );
    }
});

/**
 * Verify 2FA setup - Confirm TOTP token and enable 2FA
 */
export const verify2FASetup = functions.https.onCall(async (data: any, context: any) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError(
                'unauthenticated',
                'User not authenticated'
            );
        }

        const userId = context.auth.uid;
        const token = data.token;

        if (!token || token.length !== 6) {
            throw new functions.https.HttpsError(
                'invalid-argument',
                'Token must be 6 digits'
            );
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
    } catch (error: any) {
        console.error('verify2FASetup error:', error);
        throw new functions.https.HttpsError(
            'internal',
            error.message || 'Failed to verify 2FA'
        );
    }
});

/**
 * Login: Create 2FA session for verification
 */
export const create2FALoginSession = functions.https.onCall(async (data: any, context: any) => {
    try {
        console.log('=== CREATE 2FA LOGIN SESSION CALLED ===');
        console.log('Request context:', context);
        console.log('Request data:', { ...data, userId: data.userId ? '[HIDDEN]' : undefined });

        if (!context?.auth?.uid) {
            throw new functions.https.HttpsError(
                'unauthenticated',
                'User not authenticated'
            );
        }
        const userId = context.auth.uid;

        // Check if user has 2FA enabled
        const userDoc = await db.collection('users').doc(userId).get();
        if (!userDoc.exists) {
            console.error('User not found in database:', userId);
            throw new functions.https.HttpsError(
                'not-found',
                'User not found'
            );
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
    } catch (error: any) {
        console.error('create2FALoginSession error:', error);
        console.error('Error details:', {
            message: error.message,
            code: error.code,
            status: error.status
        });
        
        throw new functions.https.HttpsError(
            'internal',
            error.message || 'Failed to create 2FA session'
        );
    }
});

/**
 * Verify 2FA token during login
 */
export const verify2FAToken = functions.https.onCall(async (data: any, context: any) => {
    try {
        console.log('=== VERIFY 2FA TOKEN CALLED ===');
        console.log('Request context:', context);
        console.log('Request data:', { ...data, token: data.token ? '[HIDDEN]' : undefined });

        const sessionId = data.sessionId;
        const token = data.token;

        if (!sessionId || !token) {
            console.error('Missing sessionId or token in request data');
            throw new functions.https.HttpsError(
                'invalid-argument',
                'sessionId and token are required'
            );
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
    } catch (error: any) {
        console.error('verify2FAToken error:', error);
        console.error('Error details:', {
            message: error.message,
            code: error.code,
            status: error.status
        });
        
        throw new functions.https.HttpsError(
            'internal',
            error.message || 'Failed to verify 2FA token'
        );
    }
});

/**
 * Get 2FA status for user
 */
export const get2FAStatus = functions.https.onCall(async (data: any, context: any) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError(
                'unauthenticated',
                'User not authenticated'
            );
        }

        const userId = context.auth.uid;

        const status = await twoFactorAuth.get2FAStatus(userId);

        return {
            ...status,
            success: true,
        };
    } catch (error: any) {
        console.error('get2FAStatus error:', error);
        throw new functions.https.HttpsError(
            'internal',
            error.message || 'Failed to get 2FA status'
        );
    }
});

/**
 * Disable 2FA for user
 */
export const disable2FA = functions.https.onCall(async (data: any, context: any) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError(
                'unauthenticated',
                'User not authenticated'
            );
        }

        const userId = context.auth.uid;
        await twoFactorAuth.disable2FA(userId);

        return {
            success: true,
            message: '2FA disabled successfully',
        };
    } catch (error: any) {
        console.error('disable2FA error:', error);
        throw new functions.https.HttpsError(
            'internal',
            error.message || 'Failed to disable 2FA'
        );
    }
});

/**
 * Regenerate backup codes
 */
export const regenerateBackupCodes = functions.https.onCall(async (data: any, context: any) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError(
                'unauthenticated',
                'User not authenticated'
            );
        }

        const userId = context.auth.uid;

        const newCodes = await twoFactorAuth.regenerateBackupCodes(userId);

        return {
            success: true,
            backupCodes: newCodes,
            message: 'Backup codes regenerated. Old codes are no longer valid.',
        };
    } catch (error: any) {
        console.error('regenerateBackupCodes error:', error);
        throw new functions.https.HttpsError(
            'internal',
            error.message || 'Failed to regenerate backup codes'
        );
    }
});

/**
 * Initiate 2FA recovery for lost device
 */
export const initiate2FARecovery = functions.https.onCall(async (data: any, context: any) => {
    try {
        // This can be called without auth for account recovery
        const userId = data.userId;
        const email = data.email;
        const recoveryCode = data.recoveryCode;

        if (!userId || !email) {
            throw new functions.https.HttpsError(
                'invalid-argument',
                'userId and email are required'
            );
        }

        const result = await twoFactorAuth.initiate2FARecovery(userId, email);

        // Store recovery setup temporarily
        await db.collection('twoFactorRecovery').doc(userId).set({
            userId,
            secret: result.secret,
            backupCodes: result.backupCodes,
            createdAt: admin.firestore.Timestamp.now(),
            expiresAt: admin.firestore.Timestamp.fromDate(
                new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
            ),
        });

        return {
            success: true,
            qrCode: result.qrCode,
            backupCodes: result.backupCodes,
            recoveryToken: result.recoveryToken,
            message: 'Recovery initiated. Verify with your authenticator within 24 hours.',
        };
    } catch (error: any) {
        console.error('initiate2FARecovery error:', error);
        throw new functions.https.HttpsError(
            'internal',
            error.message || 'Failed to initiate recovery'
        );
    }
});

/**
 * Complete 2FA recovery
 */
export const complete2FARecovery = functions.https.onCall(async (data: any, context: any) => {
    try {
        const userId = data.userId;
        const recoveryToken = data.recoveryToken;
        const token = data.token;

        if (!userId || !recoveryToken || !token) {
            throw new functions.https.HttpsError(
                'invalid-argument',
                'userId, recoveryToken, and token are required'
            );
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
    } catch (error: any) {
        console.error('complete2FARecovery error:', error);
        throw new functions.https.HttpsError(
            'internal',
            error.message || 'Failed to complete recovery'
        );
    }
});

/**
 * Cleanup expired 2FA sessions (scheduled job)
 */
export const cleanup2FASessions = functions.https.onRequest(async (req, res) => {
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
    } catch (error: any) {
        console.error('cleanup2FASessions error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * Cleanup expired recovery sessions (scheduled job)
 */
export const cleanup2FARecoverySessions = functions.https.onRequest(async (req, res) => {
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
    } catch (error: any) {
        console.error('cleanup2FARecoverySessions error:', error);
        res.status(500).json({ error: error.message });
    }
});

export default {
    initiate2FA,
    verify2FASetup,
    create2FALoginSession,
    verify2FAToken,
    get2FAStatus,
    disable2FA,
    regenerateBackupCodes,
    initiate2FARecovery,
    complete2FARecovery,
    cleanup2FASessions,
    cleanup2FARecoverySessions,
};

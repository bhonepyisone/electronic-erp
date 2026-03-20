import * as admin from 'firebase-admin';
import * as speakeasy from 'speakeasy';
import * as QRCode from 'qrcode';
import * as crypto from 'crypto';

const db = admin.firestore();

/**
 * 2FA (Two-Factor Authentication) Management
 * Supports TOTP (Time-based One-Time Password) with Google Authenticator
 */

export interface TwoFactorSetup {
    userId: string;
    enabled: boolean;
    secret: string; // encrypted base32 secret
    backupCodes: string[];
    createdAt: Date;
    verifiedAt?: Date;
    lastUsedAt?: Date;
    backupCodesUsed: { [code: string]: boolean };
}

export interface TwoFactorSession {
    userId: string;
    sessionId: string;
    tempToken: string;
    createdAt: Date;
    expiresAt: Date;
    attempts: number;
    maxAttempts: number;
}

/**
 * Generate TOTP secret for new 2FA setup
 */
export function generateTotpSecret(email: string, appName: string = 'JM505 ERP'): {
    secret: string;
    qrCode: Promise<string>;
} {
    const secret = speakeasy.generateSecret({
        name: `${appName} (${email})`,
        issuer: appName,
        length: 32,
    });

    const qrCode = QRCode.toDataURL(secret.otpauth_url || '');

    return {
        secret: secret.base32,
        qrCode,
    };
}

/**
 * Verify TOTP token
 */
export function verifyTotpToken(secret: string, token: string): boolean {
    try {
        const verified = speakeasy.totp.verify({
            secret,
            encoding: 'base32',
            token,
            window: 2, // Allow 2 time windows (±30 seconds)
        });
        return verified === true;
    } catch (error) {
        console.error('TOTP verification error:', error);
        return false;
    }
}

/**
 * Generate backup codes for account recovery
 */
export function generateBackupCodes(count: number = 10): string[] {
    const codes: string[] = [];
    for (let i = 0; i < count; i++) {
        const code = crypto.randomBytes(6).toString('base64url').slice(0, 8).toUpperCase();
        codes.push(code);
    }
    return codes;
}

/**
 * Initialize 2FA for user
 */
export async function initiate2FA(userId: string, email: string): Promise<{
    secret: string;
    qrCode: string;
    backupCodes: string[];
}> {
    // Generate secret and backup codes
    const { secret, qrCode } = generateTotpSecret(email);
    const backupCodes = generateBackupCodes(10);

    // Store temporary setup (not yet verified)
    const setupData: TwoFactorSetup = {
        userId,
        enabled: false,
        secret,
        backupCodes,
        createdAt: new Date(),
        backupCodesUsed: {},
    };

    await db.collection('users').doc(userId).update({
        twoFactorSetup: setupData,
        twoFactorSetupInitiatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Return QR code as data URL string
    const qrCodeDataUrl = await qrCode;

    return {
        secret,
        qrCode: qrCodeDataUrl,
        backupCodes,
    };
}

/**
 * Verify and enable 2FA for user
 */
export async function verify2FASetup(userId: string, token: string): Promise<boolean> {
    const userDoc = await db.collection('users').doc(userId).get();
    const twoFactorSetup = userDoc.data()?.twoFactorSetup as TwoFactorSetup;

    if (!twoFactorSetup) {
        throw new Error('2FA setup not initiated');
    }

    // Verify token
    const isValid = verifyTotpToken(twoFactorSetup.secret, token);

    if (!isValid) {
        return false;
    }

    // Enable 2FA
    await db.collection('users').doc(userId).update({
        'twoFactorSetup.enabled': true,
        'twoFactorSetup.verifiedAt': admin.firestore.FieldValue.serverTimestamp(),
        twoFactorEnabled: true,
    });

    return true;
}

/**
 * Verify TOTP token during login
 */
export async function verifyLoginToken(userId: string, token: string): Promise<boolean> {
    const userDoc = await db.collection('users').doc(userId).get();
    const twoFactorSetup = userDoc.data()?.twoFactorSetup as TwoFactorSetup;

    if (!twoFactorSetup?.enabled) {
        return false;
    }

    return verifyTotpToken(twoFactorSetup.secret, token);
}

/**
 * Create temporary 2FA session for login
 */
export async function create2FASession(userId: string): Promise<TwoFactorSession> {
    const sessionId = `2fa-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const tempToken = `temp-${Date.now()}-${Math.random().toString(36).substr(2, 20)}`;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 5 * 60 * 1000); // 5 minutes

    const session: TwoFactorSession = {
        userId,
        sessionId,
        tempToken,
        createdAt: now,
        expiresAt,
        attempts: 0,
        maxAttempts: 5,
    };

    await db.collection('twoFactorSessions').doc(sessionId).set(session);

    return session;
}

/**
 * Verify 2FA session and create auth token
 */
export async function verify2FASession(
    sessionId: string,
    token: string
): Promise<{ success: boolean; authToken?: string; error?: string }> {
    const sessionDoc = await db.collection('twoFactorSessions').doc(sessionId).get();

    if (!sessionDoc.exists) {
        return { success: false, error: 'Invalid session' };
    }

    const session = sessionDoc.data() as TwoFactorSession;

    // Check expiration
    if (new Date() > session.expiresAt) {
        await sessionDoc.ref.delete();
        return { success: false, error: 'Session expired' };
    }

    // Check attempts
    if (session.attempts >= session.maxAttempts) {
        await sessionDoc.ref.delete();
        return { success: false, error: 'Maximum attempts exceeded' };
    }

    // Verify token (TOTP or backup code)
    const userDoc = await db.collection('users').doc(session.userId).get();
    const twoFactorSetup = userDoc.data()?.twoFactorSetup as TwoFactorSetup;

    let isValid = verifyTotpToken(twoFactorSetup.secret, token);

    // Check backup codes if TOTP fails
    const isBackupCode = twoFactorSetup.backupCodes.includes(token);
    const isBackupCodeUsed = Boolean(twoFactorSetup.backupCodesUsed?.[token]);
    if (!isValid && isBackupCode && !isBackupCodeUsed) {
        // Mark backup code as used
        await db.collection('users').doc(session.userId).update({
            [`twoFactorSetup.backupCodesUsed.${token}`]: true,
        });
        isValid = true;
    }

    if (!isValid) {
        // Increment attempts
        await sessionDoc.ref.update({
            attempts: session.attempts + 1,
        });
        return { success: false, error: 'Invalid token' };
    }

    // Create auth token (Firebase custom claim)
    const customToken = await admin.auth().createCustomToken(session.userId);

    // Update user's last 2FA verification
    await db.collection('users').doc(session.userId).update({
        'twoFactorSetup.lastUsedAt': admin.firestore.FieldValue.serverTimestamp(),
        lastAuthenticatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Delete session
    await sessionDoc.ref.delete();

    return { success: true, authToken: customToken };
}

/**
 * Disable 2FA for user
 */
export async function disable2FA(userId: string): Promise<boolean> {
    await db.collection('users').doc(userId).update({
        twoFactorEnabled: false,
        'twoFactorSetup.enabled': false,
        twoFactorSetup: admin.firestore.FieldValue.delete(),
    });

    return true;
}

/**
 * Generate new backup codes
 */
export async function regenerateBackupCodes(userId: string): Promise<string[]> {
    const newBackupCodes = generateBackupCodes(10);

    await db.collection('users').doc(userId).update({
        'twoFactorSetup.backupCodes': newBackupCodes,
        'twoFactorSetup.backupCodesUsed': {},
        backupCodesGeneratedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return newBackupCodes;
}

/**
 * Get 2FA status for user
 */
export async function get2FAStatus(userId: string): Promise<{
    enabled: boolean;
    verifiedAt?: Date;
    backupCodesRemaining: number;
    lastUsedAt?: Date;
}> {
    const userDoc = await db.collection('users').doc(userId).get();
    const twoFactorSetup = userDoc.data()?.twoFactorSetup as TwoFactorSetup | undefined;

    if (!twoFactorSetup) {
        return {
            enabled: false,
            backupCodesRemaining: 0,
        };
    }

    const backupCodesRemaining = twoFactorSetup.backupCodes.filter(
        code => !twoFactorSetup.backupCodesUsed[code]
    ).length;

    return {
        enabled: twoFactorSetup.enabled,
        verifiedAt: twoFactorSetup.verifiedAt,
        backupCodesRemaining,
        lastUsedAt: twoFactorSetup.lastUsedAt,
    };
}

/**
 * Recovery: Replace lost authenticator device
 */
export async function initiate2FARecovery(userId: string, email: string): Promise<{
    secret: string;
    qrCode: string;
    backupCodes: string[];
    recoveryToken: string;
}> {
    // Send recovery email
    const recoveryToken = Math.random().toString(36).substring(2, 15);

    await db.collection('users').doc(userId).update({
        twoFactorRecoveryInitiated: true,
        twoFactorRecoveryToken: recoveryToken,
        twoFactorRecoveryInitiatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Generate new secret and backup codes
    const { secret, qrCode } = generateTotpSecret(email);
    const backupCodes = generateBackupCodes(10);

    return {
        secret,
        qrCode: await qrCode,
        backupCodes,
        recoveryToken,
    };
}

/**
 * Complete 2FA recovery
 */
export async function complete2FARecovery(
    userId: string,
    recoveryToken: string,
    token: string
): Promise<boolean> {
    const userDoc = await db.collection('users').doc(userId).get();
    const storedToken = userDoc.data()?.twoFactorRecoveryToken;

    if (storedToken !== recoveryToken) {
        return false;
    }

    // Get the recovery setup from temporary storage
    const tempSetup = await db.collection('twoFactorRecovery').doc(userId).get();
    if (!tempSetup.exists) {
        return false;
    }

    // Verify token
    const isValid = verifyTotpToken(tempSetup.data()?.secret, token);
    if (!isValid) {
        return false;
    }

    // Enable recovery 2FA
    await db.collection('users').doc(userId).update({
        twoFactorSetup: tempSetup.data(),
        twoFactorEnabled: true,
        twoFactorRecoveryInitiated: false,
        twoFactorRecoveryToken: admin.firestore.FieldValue.delete(),
    });

    await db.collection('twoFactorRecovery').doc(userId).delete();

    return true;
}

export default {
    generateTotpSecret,
    verifyTotpToken,
    generateBackupCodes,
    initiate2FA,
    verify2FASetup,
    verifyLoginToken,
    create2FASession,
    verify2FASession,
    disable2FA,
    regenerateBackupCodes,
    get2FAStatus,
    initiate2FARecovery,
    complete2FARecovery,
};

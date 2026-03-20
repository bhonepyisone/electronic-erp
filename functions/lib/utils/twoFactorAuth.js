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
exports.generateTotpSecret = generateTotpSecret;
exports.verifyTotpToken = verifyTotpToken;
exports.generateBackupCodes = generateBackupCodes;
exports.initiate2FA = initiate2FA;
exports.verify2FASetup = verify2FASetup;
exports.verifyLoginToken = verifyLoginToken;
exports.create2FASession = create2FASession;
exports.verify2FASession = verify2FASession;
exports.disable2FA = disable2FA;
exports.regenerateBackupCodes = regenerateBackupCodes;
exports.get2FAStatus = get2FAStatus;
exports.initiate2FARecovery = initiate2FARecovery;
exports.complete2FARecovery = complete2FARecovery;
const admin = __importStar(require("firebase-admin"));
const speakeasy = __importStar(require("speakeasy"));
const QRCode = __importStar(require("qrcode"));
const crypto = __importStar(require("crypto"));
const db = admin.firestore();
/**
 * Generate TOTP secret for new 2FA setup
 */
function generateTotpSecret(email, appName = 'JM505 ERP') {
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
function verifyTotpToken(secret, token) {
    try {
        const verified = speakeasy.totp.verify({
            secret,
            encoding: 'base32',
            token,
            window: 2, // Allow 2 time windows (±30 seconds)
        });
        return verified === true;
    }
    catch (error) {
        console.error('TOTP verification error:', error);
        return false;
    }
}
/**
 * Generate backup codes for account recovery
 */
function generateBackupCodes(count = 10) {
    const codes = [];
    for (let i = 0; i < count; i++) {
        const code = crypto.randomBytes(6).toString('base64url').slice(0, 8).toUpperCase();
        codes.push(code);
    }
    return codes;
}
/**
 * Initialize 2FA for user
 */
async function initiate2FA(userId, email) {
    // Generate secret and backup codes
    const { secret, qrCode } = generateTotpSecret(email);
    const backupCodes = generateBackupCodes(10);
    // Store temporary setup (not yet verified)
    const setupData = {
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
async function verify2FASetup(userId, token) {
    const userDoc = await db.collection('users').doc(userId).get();
    const twoFactorSetup = userDoc.data()?.twoFactorSetup;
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
async function verifyLoginToken(userId, token) {
    const userDoc = await db.collection('users').doc(userId).get();
    const twoFactorSetup = userDoc.data()?.twoFactorSetup;
    if (!twoFactorSetup?.enabled) {
        return false;
    }
    return verifyTotpToken(twoFactorSetup.secret, token);
}
/**
 * Create temporary 2FA session for login
 */
async function create2FASession(userId) {
    const sessionId = `2fa-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const tempToken = `temp-${Date.now()}-${Math.random().toString(36).substr(2, 20)}`;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 5 * 60 * 1000); // 5 minutes
    const session = {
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
async function verify2FASession(sessionId, token) {
    const sessionDoc = await db.collection('twoFactorSessions').doc(sessionId).get();
    if (!sessionDoc.exists) {
        return { success: false, error: 'Invalid session' };
    }
    const session = sessionDoc.data();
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
    const twoFactorSetup = userDoc.data()?.twoFactorSetup;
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
async function disable2FA(userId) {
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
async function regenerateBackupCodes(userId) {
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
async function get2FAStatus(userId) {
    const userDoc = await db.collection('users').doc(userId).get();
    const twoFactorSetup = userDoc.data()?.twoFactorSetup;
    if (!twoFactorSetup) {
        return {
            enabled: false,
            backupCodesRemaining: 0,
        };
    }
    const backupCodesRemaining = twoFactorSetup.backupCodes.filter(code => !twoFactorSetup.backupCodesUsed[code]).length;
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
async function initiate2FARecovery(userId, email) {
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
async function complete2FARecovery(userId, recoveryToken, token) {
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
exports.default = {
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
//# sourceMappingURL=twoFactorAuth.js.map
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hasAdminPrivileges = hasAdminPrivileges;
exports.isValidUid = isValidUid;
exports.isValidMarketplace = isValidMarketplace;
exports.isAllowedEndpointOrigin = isAllowedEndpointOrigin;
exports.logSecurityDenied = logSecurityDenied;
function hasAdminPrivileges(token) {
    if (!token)
        return false;
    const role = typeof token.role === 'string' ? token.role : '';
    return token.admin === true || ['super-admin', 'admin', 'business-owner'].includes(role);
}
function isValidUid(value) {
    if (typeof value !== 'string')
        return false;
    const uid = value.trim();
    // Firebase Auth UIDs are typically 28 chars; keep range permissive but bounded.
    return uid.length >= 6 && uid.length <= 128 && /^[A-Za-z0-9:_-]+$/.test(uid);
}
function isValidMarketplace(value) {
    return value === 'shopee' || value === 'lazada' || value === 'tiktok' || value === 'meta';
}
function isAllowedEndpointOrigin(requestedUrl, allowedUrls) {
    let requested;
    try {
        requested = new URL(requestedUrl);
    }
    catch {
        return false;
    }
    return allowedUrls.some((candidate) => {
        try {
            return new URL(candidate).origin === requested.origin;
        }
        catch {
            return false;
        }
    });
}
function logSecurityDenied(action, details = {}) {
    // Centralized audit-style logging for access denials.
    console.warn(`[SECURITY_DENIED] ${action}`, details);
}
//# sourceMappingURL=security.js.map
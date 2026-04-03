"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRole = getRole;
exports.isSuperAdmin = isSuperAdmin;
exports.hasAdminPrivileges = hasAdminPrivileges;
exports.hasBusinessPrivileges = hasBusinessPrivileges;
exports.getBranchScopeType = getBranchScopeType;
exports.hasGlobalScope = hasGlobalScope;
exports.getAllowedBranchIds = getAllowedBranchIds;
exports.canAccessBranch = canAccessBranch;
exports.canManageUserRole = canManageUserRole;
exports.isValidUid = isValidUid;
exports.isValidMarketplace = isValidMarketplace;
exports.isAllowedEndpointOrigin = isAllowedEndpointOrigin;
exports.logSecurityDenied = logSecurityDenied;
function getRole(token) {
    if (!token)
        return '';
    return typeof token.role === 'string' ? token.role : '';
}
function isSuperAdmin(token) {
    return getRole(token) === 'super-admin' || token?.superAdmin === true;
}
function hasAdminPrivileges(token) {
    if (!token)
        return false;
    const role = getRole(token);
    return token.admin === true || role === 'super-admin' || role === 'admin';
}
function hasBusinessPrivileges(token) {
    if (!token)
        return false;
    return hasAdminPrivileges(token) || getRole(token) === 'business-owner' || token.owner === true;
}
function getBranchScopeType(token) {
    if (!token)
        return '';
    return token.branchScopeType === 'global' || token.branchScopeType === 'branch'
        ? token.branchScopeType
        : '';
}
function hasGlobalScope(token) {
    if (!token)
        return false;
    return hasBusinessPrivileges(token) || getBranchScopeType(token) === 'global';
}
function getAllowedBranchIds(token) {
    if (!token)
        return [];
    const branchIds = Array.isArray(token.branchIds)
        ? token.branchIds.filter((value) => typeof value === 'string' && value.trim() !== '')
        : [];
    if (branchIds.length > 0) {
        return branchIds;
    }
    return typeof token.branchId === 'string' && token.branchId.trim() !== ''
        ? [token.branchId]
        : [];
}
function canAccessBranch(token, branchId) {
    if (typeof branchId !== 'string' || branchId.trim() === '')
        return false;
    if (hasGlobalScope(token))
        return true;
    return getAllowedBranchIds(token).includes(branchId);
}
function canManageUserRole(token, targetRole) {
    if (typeof targetRole !== 'string')
        return false;
    if (isSuperAdmin(token)) {
        return ['super-admin', 'admin', 'business-owner', 'manager', 'staff', 'customer'].includes(targetRole);
    }
    if (hasAdminPrivileges(token)) {
        return ['admin', 'business-owner', 'manager', 'staff', 'customer'].includes(targetRole);
    }
    if (getRole(token) === 'business-owner' || token?.owner === true) {
        return targetRole === 'staff';
    }
    return false;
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
export type AuthTokenLike = Record<string, unknown>;

export function getRole(token: AuthTokenLike | undefined): string {
    if (!token) return '';
    return typeof token.role === 'string' ? token.role : '';
}

export function isSuperAdmin(token: AuthTokenLike | undefined): boolean {
    return getRole(token) === 'super-admin' || token?.superAdmin === true;
}

export function hasAdminPrivileges(token: AuthTokenLike | undefined): boolean {
    if (!token) return false;
    const role = getRole(token);
    return token.admin === true || role === 'super-admin' || role === 'admin';
}

export function hasBusinessPrivileges(token: AuthTokenLike | undefined): boolean {
    if (!token) return false;
    return hasAdminPrivileges(token) || getRole(token) === 'business-owner' || token.owner === true;
}

export function getBranchScopeType(token: AuthTokenLike | undefined): 'global' | 'branch' | '' {
    if (!token) return '';
    return token.branchScopeType === 'global' || token.branchScopeType === 'branch'
        ? token.branchScopeType
        : '';
}

export function hasGlobalScope(token: AuthTokenLike | undefined): boolean {
    if (!token) return false;
    return hasBusinessPrivileges(token) || getBranchScopeType(token) === 'global';
}

export function getAllowedBranchIds(token: AuthTokenLike | undefined): string[] {
    if (!token) return [];

    const branchIds = Array.isArray(token.branchIds)
        ? token.branchIds.filter((value): value is string => typeof value === 'string' && value.trim() !== '')
        : [];

    if (branchIds.length > 0) {
        return branchIds;
    }

    return typeof token.branchId === 'string' && token.branchId.trim() !== ''
        ? [token.branchId]
        : [];
}

export function canAccessBranch(token: AuthTokenLike | undefined, branchId: unknown): boolean {
    if (typeof branchId !== 'string' || branchId.trim() === '') return false;
    if (hasGlobalScope(token)) return true;

    return getAllowedBranchIds(token).includes(branchId);
}

export function canManageUserRole(token: AuthTokenLike | undefined, targetRole: unknown): boolean {
    if (typeof targetRole !== 'string') return false;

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

export function isValidUid(value: unknown): value is string {
    if (typeof value !== 'string') return false;
    const uid = value.trim();
    // Firebase Auth UIDs are typically 28 chars; keep range permissive but bounded.
    return uid.length >= 6 && uid.length <= 128 && /^[A-Za-z0-9:_-]+$/.test(uid);
}

export function isValidMarketplace(value: unknown): value is 'shopee' | 'lazada' | 'tiktok' | 'meta' {
    return value === 'shopee' || value === 'lazada' || value === 'tiktok' || value === 'meta';
}

export function isAllowedEndpointOrigin(requestedUrl: string, allowedUrls: string[]): boolean {
    let requested: URL;
    try {
        requested = new URL(requestedUrl);
    } catch {
        return false;
    }

    return allowedUrls.some((candidate) => {
        try {
            return new URL(candidate).origin === requested.origin;
        } catch {
            return false;
        }
    });
}

export function logSecurityDenied(action: string, details: Record<string, unknown> = {}): void {
    // Centralized audit-style logging for access denials.
    console.warn(`[SECURITY_DENIED] ${action}`, details);
}

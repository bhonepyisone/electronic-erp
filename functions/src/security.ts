export type AuthTokenLike = Record<string, unknown>;

export function hasAdminPrivileges(token: AuthTokenLike | undefined): boolean {
    if (!token) return false;
    const role = typeof token.role === 'string' ? token.role : '';
    return token.admin === true || ['super-admin', 'admin', 'business-owner'].includes(role);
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

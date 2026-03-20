/**
 * Environment Configuration Manager
 * Ensures production vs demo mode separation
 */

export const ENV = {
    // Environment
    appEnv: (import.meta as any).env.VITE_APP_ENV || 'development',
    isProduction: (import.meta as any).env.VITE_APP_ENV === 'production',
    isDemo: false, // Demo mode has been removed for production deployment
    isDemoModeAvailable: false, // Demo mode functionality is no longer available
    isDevelopment: (import.meta as any).env.MODE === 'development',

    // Firebase
    firebase: {
        apiKey: (import.meta as any).env.VITE_FIREBASE_API_KEY,
        authDomain: (import.meta as any).env.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: (import.meta as any).env.VITE_FIREBASE_PROJECT_ID,
        storageBucket: (import.meta as any).env.VITE_FIREBASE_STORAGE_BUCKET,
        messagingSenderId: (import.meta as any).env.VITE_FIREBASE_MESSAGING_SENDER_ID,
        appId: (import.meta as any).env.VITE_FIREBASE_APP_ID,
    },

    // API
    api: {
        url: (import.meta as any).env.VITE_API_URL,
        timeout: parseInt((import.meta as any).env.VITE_API_TIMEOUT || '30000'),
    },

    // Feature Flags
    features: {
        mockData: (import.meta as any).env.VITE_ENABLE_MOCK_DATA === 'true',
        offlineMode: (import.meta as any).env.VITE_ENABLE_OFFLINE_MODE === 'true',
        testUserLogin: (import.meta as any).env.VITE_ENABLE_TEST_USER_LOGIN === 'true',
    },

    // Marketplace APIs
    marketplaces: {
        shopee: {
            partnerId: (import.meta as any).env.VITE_SHOPEE_PARTNER_ID,
            apiUrl: (import.meta as any).env.VITE_SHOPEE_API_URL,
        },
        lazada: {
            apiKey: (import.meta as any).env.VITE_LAZADA_API_KEY,
            apiUrl: (import.meta as any).env.VITE_LAZADA_API_URL,
        },
        tiktok: {
            tokenSecret: (import.meta as any).env.VITE_TIKTOK_ACCESS_TOKEN_SECRET,
        },
        meta: {
            businessAccountId: (import.meta as any).env.VITE_META_BUSINESS_ACCOUNT_ID,
        },
    },

    // Security
    security: {
        enforceHttps: (import.meta as any).env.VITE_ENFORCE_HTTPS === 'true',
        require2FA: (import.meta as any).env.VITE_REQUIRE_2FA_FOR_ADMIN === 'true',
        sessionTimeoutMinutes: parseInt((import.meta as any).env.VITE_SESSION_TIMEOUT_MINUTES || '30'),
        passwordMinLength: parseInt((import.meta as any).env.VITE_PASSWORD_MIN_LENGTH || '8'),
    },

    // Logging
    logging: {
        level: (import.meta as any).env.VITE_LOG_LEVEL || 'info',
        sentryDsn: (import.meta as any).env.VITE_SENTRY_DSN,
        analyticsEnabled: (import.meta as any).env.VITE_FIREBASE_ANALYTICS_ENABLED === 'true',
    },

    // Data Retention
    retention: {
        offlineSyncDays: parseInt((import.meta as any).env.VITE_OFFLINE_SYNC_RETENTION_DAYS || '90'),
        logRetentionDays: parseInt((import.meta as any).env.VITE_LOG_RETENTION_DAYS || '365'),
        analyticsRetentionMonths: parseInt((import.meta as any).env.VITE_ANALYTICS_RETENTION_MONTHS || '12'),
    },
};

/**
 * Validate environment configuration
 */
export function validateEnvironment(): string[] {
    const errors: string[] = [];

    // Check required Firebase config in production
    if (ENV.isProduction) {
        if (!ENV.firebase.apiKey || ENV.firebase.apiKey.includes('xxxxx')) {
            errors.push('Firebase API Key not configured for production');
        }
        if (!ENV.firebase.projectId || ENV.firebase.projectId.includes('demo')) {
            errors.push('Firebase Project ID not set to production');
        }
        if (ENV.features.mockData === true) {
            errors.push('Mock data should be disabled in production');
        }
        if (!ENV.security.require2FA) {
            errors.push('2FA should be required for admins in production');
        }
    }

    // Demo configuration checks have been removed for production deployment

    return errors;
}

/**
 * Get appropriate API endpoint based on environment
 */
export function getMarketplaceEndpoint(marketplace: 'shopee' | 'lazada' | 'tiktok' | 'meta'): string {
    const config = ENV.marketplaces[marketplace];
    
    switch (marketplace) {
        case 'shopee':
            return (config as any).apiUrl || 'https://partner.shopeemobile.com/api/v2';
        case 'lazada':
            return (config as any).apiUrl || 'https://api.lazada.com/rest/api/v1.0';
        case 'tiktok':
            return 'https://api.tiktokbusiness.com'; // Demo/test endpoints removed for production
        case 'meta':
            return 'https://graph.instagram.com/v18.0';
        default:
            throw new Error(`Unknown marketplace: ${marketplace}`);
    }
}

/**
 * Check if feature is enabled
 */
export function isFeatureEnabled(feature: keyof typeof ENV.features): boolean {
    return ENV.features[feature];
}

/**
 * Assert production environment
 */
export function requireProduction(message: string = 'This operation is only allowed in production'): void {
    if (!ENV.isProduction) {
        throw new Error(`Production environment required: ${message}`);
    }
}

/**
 * Assert demo mode
 */
export function requireDemo(message: string = 'This operation is only allowed in demo mode'): void {
    // Demo mode functionality has been removed for production deployment
    // throw new Error(`Demo mode required: ${message}`);
}

/**
 * Log environment info (safe - no secrets)
 */
export function logEnvironmentInfo(): void {
    console.group('🔧 Environment Configuration');
    console.log('Environment:', ENV.appEnv);
    console.log('Demo Mode:', ENV.isDemo);
    console.log('Production:', ENV.isProduction);
    console.log('Firebase Project:', ENV.firebase.projectId);
    console.log('Mock Data:', ENV.features.mockData);
    console.log('Security - 2FA Required:', ENV.security.require2FA);
    console.log('Security - Min Password Length:', ENV.security.passwordMinLength);
    console.log('Security - Session Timeout:', `${ENV.security.sessionTimeoutMinutes}min`);
    console.groupEnd();
}

// Validate on load
const validationErrors = validateEnvironment();
if (validationErrors.length > 0) {
    console.error('❌ Environment Configuration Errors:', validationErrors);
    if (ENV.isProduction) {
        throw new Error(`Critical environment configuration errors: ${validationErrors.join(', ')}`);
    }
}

export default ENV;

export interface SyncError {
    id: string;
    marketplace: string;
    errorCode: string;
    errorMessage: string;
    timestamp: Date;
    retryCount: number;
    maxRetries: number;
    nextRetryTime?: Date;
    status: 'pending' | 'resolved' | 'failed';
    details?: Record<string, any>;
}

export interface SyncErrorLog {
    errors: SyncError[];
    lastSync?: Date;
    nextSync?: Date;
}

/**
 * Error tracking and retry logic for marketplace syncs
 * - Logs all sync errors with context
 * - Manages retry attempts with exponential backoff
 * - Provides error history and analytics
 */
export const errorTracking = {
    /**
     * Create error record
     */
    createError: (
        marketplace: string,
        errorMessage: string,
        errorCode: string = 'SYNC_ERROR',
        details?: Record<string, any>
    ): SyncError => {
        return {
            id: `ERR-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            marketplace,
            errorCode,
            errorMessage,
            timestamp: new Date(),
            retryCount: 0,
            maxRetries: 3,
            status: 'pending',
            details
        };
    },

    /**
     * Calculate next retry time with exponential backoff
     */
    calculateNextRetry: (error: SyncError): Date => {
        const baseDelay = 5 * 60 * 1000; // 5 minutes base
        const exponentialDelay = baseDelay * Math.pow(2, error.retryCount);
        const jitter = Math.random() * 1000; // Add 0-1s jitter
        const nextRetry = new Date(Date.now() + exponentialDelay + jitter);

        return nextRetry;
    },

    /**
     * Check if error should be retried
     */
    shouldRetry: (error: SyncError): boolean => {
        if (error.status !== 'pending') return false;
        if (error.retryCount >= error.maxRetries) return false;

        // Don't retry auth errors
        if (error.errorCode.includes('AUTH') || error.errorCode.includes('401') || error.errorCode.includes('403')) {
            return false;
        }

        // Check if retry time has passed
        if (error.nextRetryTime && new Date() < error.nextRetryTime) {
            return false;
        }

        return true;
    },

    /**
     * Increment retry count and update next retry time
     */
    incrementRetry: (error: SyncError): SyncError => {
        const updated = { ...error };
        updated.retryCount += 1;
        updated.nextRetryTime = errorTracking.calculateNextRetry(updated);

        if (updated.retryCount >= updated.maxRetries) {
            updated.status = 'failed';
        }

        return updated;
    },

    /**
     * Categorize error type
     */
    categorizeError: (errorMessage: string): {
        type: 'network' | 'auth' | 'validation' | 'rate_limit' | 'server' | 'unknown';
        description: string;
    } => {
        const msg = errorMessage.toLowerCase();

        if (msg.includes('network') || msg.includes('timeout') || msg.includes('econnrefused')) {
            return { type: 'network', description: 'Network connectivity issue' };
        }

        if (msg.includes('auth') || msg.includes('401') || msg.includes('403') || msg.includes('unauthorized')) {
            return { type: 'auth', description: 'Authentication or authorization failed' };
        }

        if (msg.includes('validation') || msg.includes('invalid') || msg.includes('400')) {
            return { type: 'validation', description: 'Invalid request data' };
        }

        if (msg.includes('rate') || msg.includes('429') || msg.includes('too many')) {
            return { type: 'rate_limit', description: 'Rate limit exceeded' };
        }

        if (msg.includes('500') || msg.includes('server') || msg.includes('internal')) {
            return { type: 'server', description: 'Server error' };
        }

        return { type: 'unknown', description: 'Unknown error' };
    },

    /**
     * Get retry strategy based on error type
     */
    getRetryStrategy: (error: SyncError): { shouldRetry: boolean; delay: number; strategy: string } => {
        const { type } = errorTracking.categorizeError(error.errorMessage);

        if (type === 'auth') {
            return { shouldRetry: false, delay: 0, strategy: 'No retry - manual intervention required' };
        }

        if (type === 'rate_limit') {
            return { shouldRetry: true, delay: 60000, strategy: 'Exponential backoff (starting 1 minute)' };
        }

        if (type === 'network' || type === 'server') {
            return { shouldRetry: true, delay: 30000, strategy: 'Exponential backoff (starting 30 seconds)' };
        }

        if (type === 'validation') {
            return { shouldRetry: false, delay: 0, strategy: 'No retry - data validation required' };
        }

        return { shouldRetry: true, delay: 10000, strategy: 'Exponential backoff (starting 10 seconds)' };
    },

    /**
     * Get error statistics
     */
    getStatistics: (errors: SyncError[]): {
        totalErrors: number;
        byMarketplace: Record<string, number>;
        byType: Record<string, number>;
        pendingRetries: number;
        failed: number;
        resolved: number;
    } => {
        const stats = {
            totalErrors: errors.length,
            byMarketplace: {} as Record<string, number>,
            byType: {} as Record<string, number>,
            pendingRetries: 0,
            failed: 0,
            resolved: 0
        };

        for (const error of errors) {
            // By marketplace
            stats.byMarketplace[error.marketplace] = (stats.byMarketplace[error.marketplace] || 0) + 1;

            // By type
            const { type } = errorTracking.categorizeError(error.errorMessage);
            stats.byType[type] = (stats.byType[type] || 0) + 1;

            // Status counts
            if (error.status === 'pending' && errorTracking.shouldRetry(error)) {
                stats.pendingRetries++;
            } else if (error.status === 'failed') {
                stats.failed++;
            } else if (error.status === 'resolved') {
                stats.resolved++;
            }
        }

        return stats;
    },

    /**
     * Clean up old errors (older than 30 days)
     */
    cleanup: (errors: SyncError[], olderThanDays: number = 30): SyncError[] => {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

        return errors.filter(error => {
            // Keep unresolved errors and recent ones
            if (error.status !== 'resolved') return true;
            return new Date(error.timestamp) > cutoffDate;
        });
    },

    /**
     * Mark error as resolved
     */
    markResolved: (error: SyncError): SyncError => {
        return {
            ...error,
            status: 'resolved'
        };
    },

    /**
     * Format error for display
     */
    formatError: (error: SyncError): string => {
        const { type, description } = errorTracking.categorizeError(error.errorMessage);
        const retryInfo = error.nextRetryTime 
            ? ` - Next retry: ${error.nextRetryTime.toLocaleTimeString()}`
            : '';
        
        return `[${error.marketplace.toUpperCase()}] ${description}${retryInfo}`;
    }
};

export default errorTracking;

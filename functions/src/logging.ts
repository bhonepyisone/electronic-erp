import * as admin from 'firebase-admin';
import * as functions from 'firebase-functions';

const db = admin.firestore();
const PROJECT_ID = process.env.GCLOUD_PROJECT || 'jm505-5bf10';

/**
 * Centralized Logging System for Cloud Functions
 * Logs all important events to Firestore for monitoring and debugging
 */

export interface LogEntry {
    id: string;
    timestamp: admin.firestore.Timestamp;
    level: 'debug' | 'info' | 'warning' | 'error' | 'critical';
    service: string;
    message: string;
    context?: Record<string, any>;
    userId?: string;
    metadata?: Record<string, any>;
    duration?: number; // milliseconds
    status?: 'success' | 'failure' | 'partial';
    error?: {
        code: string;
        message: string;
        stack?: string;
    };
}

/**
 * Log to Firestore
 */
export async function logToFirestore(entry: Omit<LogEntry, 'id' | 'timestamp'>): Promise<void> {
    try {
        const logId = `${entry.service}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        
        const logEntry: LogEntry = {
            ...entry,
            id: logId,
            timestamp: admin.firestore.Timestamp.now(),
        };

        // Store in Firestore
        await db.collection('systemLogs').doc(logId).set(logEntry);

        // Also log to Cloud Logging
        console.log(JSON.stringify(logEntry));

    } catch (error: any) {
        // Fallback to console if Firestore fails
        console.error('Failed to log to Firestore:', error.message);
        console.log(JSON.stringify(entry));
    }
}

/**
 * Log Cloud Function execution
 */
export async function logFunctionExecution(
    functionName: string,
    handler: () => Promise<any>,
    context?: Record<string, any>
): Promise<any> {
    const startTime = Date.now();
    const logId = `${functionName}-${startTime}`;

    try {
        console.log(`[${functionName}] Starting execution`);

        const result = await handler();

        const duration = Date.now() - startTime;

        await logToFirestore({
            level: 'info',
            service: 'CloudFunctions',
            message: `${functionName} executed successfully`,
            context: {
                functionName,
                ...context,
            },
            duration,
            status: 'success',
        });

        console.log(`[${functionName}] Completed in ${duration}ms`);
        return result;

    } catch (error: any) {
        const duration = Date.now() - startTime;

        await logToFirestore({
            level: 'error',
            service: 'CloudFunctions',
            message: `${functionName} failed after ${duration}ms`,
            context: {
                functionName,
                ...context,
            },
            duration,
            status: 'failure',
            error: {
                code: error.code || 'UNKNOWN_ERROR',
                message: error.message,
                stack: error.stack,
            },
        });

        console.error(`[${functionName}] Error:`, error);
        throw error;
    }
}

/**
 * Log marketplace sync operation
 */
export async function logMarketplaceSync(
    marketplace: string,
    action: string,
    ordersProcessed: number,
    errorCount: number,
    duration: number,
    details?: Record<string, any>
): Promise<void> {
    const status = errorCount === 0 ? 'success' : errorCount < ordersProcessed ? 'partial' : 'failure';

    await logToFirestore({
        level: status === 'success' ? 'info' : status === 'partial' ? 'warning' : 'error',
        service: 'MarketplaceSync',
        message: `${marketplace} ${action}: ${ordersProcessed} processed, ${errorCount} errors`,
        context: {
            marketplace,
            action,
            ordersProcessed,
            errorCount,
            successRate: `${((ordersProcessed - errorCount) / ordersProcessed * 100).toFixed(2)}%`,
            ...details,
        },
        duration,
        status,
    });
}

/**
 * Log pre-order operation
 */
export async function logPreOrderOperation(
    operation: string,
    preOrderId: string,
    customerId: string,
    amount: number,
    status: string,
    details?: Record<string, any>
): Promise<void> {
    await logToFirestore({
        level: 'info',
        service: 'PreOrders',
        message: `Pre-order ${operation}: ${preOrderId}`,
        context: {
            preOrderId,
            customerId,
            amount,
            operationStatus: status,
            ...details,
        },
        status: status === 'completed' || status === 'success' ? 'success' : 'failure',
    });
}

/**
 * Log authentication event
 */
export async function logAuthEvent(
    event: 'login' | 'logout' | 'failed_login' | 'password_reset' | '2fa_setup',
    userId: string,
    email: string,
    details?: Record<string, any>
): Promise<void> {
    const level = event.startsWith('failed') ? 'warning' : 'info';

    await logToFirestore({
        level,
        service: 'Authentication',
        message: `User ${event}: ${email}`,
        userId,
        context: {
            event,
            userId,
            email,
            ...details,
        },
        status: event.startsWith('failed') ? 'failure' : 'success',
    });
}

/**
 * Log data access
 */
export async function logDataAccess(
    userId: string,
    action: 'read' | 'write' | 'delete' | 'export',
    collection: string,
    documentCount: number,
    details?: Record<string, any>
): Promise<void> {
    await logToFirestore({
        level: 'info',
        service: 'DataAccess',
        message: `User ${action} ${documentCount} document(s) from ${collection}`,
        userId,
        context: {
            action,
            collection,
            documentCount,
            ...details,
        },
        status: 'success',
    });
}

/**
 * Log API error
 */
export async function logApiError(
    marketplace: string,
    endpoint: string,
    statusCode: number,
    errorMessage: string,
    details?: Record<string, any>
): Promise<void> {
    const level = statusCode >= 500 ? 'critical' : 'error';

    await logToFirestore({
        level,
        service: 'MarketplaceAPI',
        message: `${marketplace} API error: ${statusCode} - ${errorMessage}`,
        context: {
            marketplace,
            endpoint,
            statusCode,
            errorMessage,
            ...details,
        },
        error: {
            code: `HTTP_${statusCode}`,
            message: errorMessage,
        },
        status: 'failure',
    });
}

/**
 * Get logs for a time range
 */
export async function getLogs(
    startTime: Date,
    endTime: Date,
    filters?: {
        level?: string;
        service?: string;
        userId?: string;
        status?: string;
    }
): Promise<LogEntry[]> {
    let query: FirebaseFirestore.Query = db.collection('systemLogs')
        .where('timestamp', '>=', admin.firestore.Timestamp.fromDate(startTime))
        .where('timestamp', '<=', admin.firestore.Timestamp.fromDate(endTime));

    if (filters?.level) {
        query = query.where('level', '==', filters.level);
    }
    if (filters?.service) {
        query = query.where('service', '==', filters.service);
    }
    if (filters?.userId) {
        query = query.where('userId', '==', filters.userId);
    }
    if (filters?.status) {
        query = query.where('status', '==', filters.status);
    }

    const snapshot = await query.orderBy('timestamp', 'desc').limit(1000).get();
    return snapshot.docs.map(doc => doc.data() as LogEntry);
}

/**
 * Analyze logs for patterns/anomalies
 */
export async function analyzeLogs(hours: number = 24): Promise<{
    errorRate: number;
    totalErrors: number;
    totalLogs: number;
    topErrors: { error: string; count: number }[];
    slowestOperations: { operation: string; avgDuration: number }[];
}> {
    const startTime = new Date();
    startTime.setHours(startTime.getHours() - hours);

    const logs = await getLogs(startTime, new Date());

    const errors = logs.filter(l => l.level === 'error' || l.level === 'critical');
    const errorRate = logs.length > 0 ? (errors.length / logs.length) * 100 : 0;

    // Top errors
    const errorCounts: Record<string, number> = {};
    errors.forEach(e => {
        const key = `${e.service}: ${e.message}`;
        errorCounts[key] = (errorCounts[key] || 0) + 1;
    });

    const topErrors = Object.entries(errorCounts)
        .map(([error, count]) => ({ error, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

    // Slowest operations
    const operationTimes: Record<string, number[]> = {};
    logs.filter(l => l.duration).forEach(l => {
        const key = `${l.service}: ${l.message}`;
        if (!operationTimes[key]) operationTimes[key] = [];
        operationTimes[key].push(l.duration!);
    });

    const slowestOperations = Object.entries(operationTimes)
        .map(([operation, times]) => ({
            operation,
            avgDuration: times.reduce((a, b) => a + b, 0) / times.length,
        }))
        .sort((a, b) => b.avgDuration - a.avgDuration)
        .slice(0, 10);

    return {
        errorRate: parseFloat(errorRate.toFixed(2)),
        totalErrors: errors.length,
        totalLogs: logs.length,
        topErrors,
        slowestOperations,
    };
}

/**
 * Clean up old logs (older than 30 days)
 */
export const cleanupLogs = functions.https.onRequest(async (req, res) => {
    const context = { auth: req.body.auth };
        const cutoffTime = new Date();
        cutoffTime.setDate(cutoffTime.getDate() - 30);

        const snapshot = await db.collection('systemLogs')
            .where('timestamp', '<', admin.firestore.Timestamp.fromDate(cutoffTime))
            .limit(1000)
            .get();

        let deleted = 0;
        for (const doc of snapshot.docs) {
            await doc.ref.delete();
            deleted++;
        }

        await logToFirestore({
            level: 'info',
            service: 'SystemMaintenance',
            message: `Cleaned up ${deleted} old logs`,
            context: { deleted, cutoffDate: cutoffTime.toISOString() },
            status: 'success',
        });

        console.log(`Cleaned up ${deleted} old logs`);
    });

export default {
    logToFirestore,
    logFunctionExecution,
    logMarketplaceSync,
    logPreOrderOperation,
    logAuthEvent,
    logDataAccess,
    logApiError,
    getLogs,
    analyzeLogs,
    cleanupLogs,
};

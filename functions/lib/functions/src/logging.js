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
exports.cleanupLogs = void 0;
exports.logToFirestore = logToFirestore;
exports.logFunctionExecution = logFunctionExecution;
exports.logMarketplaceSync = logMarketplaceSync;
exports.logPreOrderOperation = logPreOrderOperation;
exports.logAuthEvent = logAuthEvent;
exports.logDataAccess = logDataAccess;
exports.logApiError = logApiError;
exports.getLogs = getLogs;
exports.analyzeLogs = analyzeLogs;
const admin = __importStar(require("firebase-admin"));
const functions = __importStar(require("firebase-functions"));
const db = admin.firestore();
const PROJECT_ID = process.env.GCLOUD_PROJECT || 'jm505-5bf10';
/**
 * Log to Firestore
 */
async function logToFirestore(entry) {
    try {
        const logId = `${entry.service}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const logEntry = {
            ...entry,
            id: logId,
            timestamp: admin.firestore.Timestamp.now(),
        };
        // Store in Firestore
        await db.collection('systemLogs').doc(logId).set(logEntry);
        // Also log to Cloud Logging
        console.log(JSON.stringify(logEntry));
    }
    catch (error) {
        // Fallback to console if Firestore fails
        console.error('Failed to log to Firestore:', error.message);
        console.log(JSON.stringify(entry));
    }
}
/**
 * Log Cloud Function execution
 */
async function logFunctionExecution(functionName, handler, context) {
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
    }
    catch (error) {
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
async function logMarketplaceSync(marketplace, action, ordersProcessed, errorCount, duration, details) {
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
async function logPreOrderOperation(operation, preOrderId, customerId, amount, status, details) {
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
async function logAuthEvent(event, userId, email, details) {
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
async function logDataAccess(userId, action, collection, documentCount, details) {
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
async function logApiError(marketplace, endpoint, statusCode, errorMessage, details) {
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
async function getLogs(startTime, endTime, filters) {
    let query = db.collection('systemLogs')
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
    return snapshot.docs.map(doc => doc.data());
}
/**
 * Analyze logs for patterns/anomalies
 */
async function analyzeLogs(hours = 24) {
    const startTime = new Date();
    startTime.setHours(startTime.getHours() - hours);
    const logs = await getLogs(startTime, new Date());
    const errors = logs.filter(l => l.level === 'error' || l.level === 'critical');
    const errorRate = logs.length > 0 ? (errors.length / logs.length) * 100 : 0;
    // Top errors
    const errorCounts = {};
    errors.forEach(e => {
        const key = `${e.service}: ${e.message}`;
        errorCounts[key] = (errorCounts[key] || 0) + 1;
    });
    const topErrors = Object.entries(errorCounts)
        .map(([error, count]) => ({ error, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);
    // Slowest operations
    const operationTimes = {};
    logs.filter(l => l.duration).forEach(l => {
        const key = `${l.service}: ${l.message}`;
        if (!operationTimes[key])
            operationTimes[key] = [];
        operationTimes[key].push(l.duration);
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
exports.cleanupLogs = functions.https.onRequest(async (req, res) => {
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
exports.default = {
    logToFirestore,
    logFunctionExecution,
    logMarketplaceSync,
    logPreOrderOperation,
    logAuthEvent,
    logDataAccess,
    logApiError,
    getLogs,
    analyzeLogs,
    cleanupLogs: exports.cleanupLogs,
};
//# sourceMappingURL=logging.js.map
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
exports.cleanupOldJobs = exports.processSyncQueue = void 0;
exports.enqueueSyncJob = enqueueSyncJob;
exports.getJobStatus = getJobStatus;
exports.getUserPendingJobs = getUserPendingJobs;
exports.getFailedJobs = getFailedJobs;
exports.getQueueStats = getQueueStats;
const admin = __importStar(require("firebase-admin"));
const functions = __importStar(require("firebase-functions"));
const db = admin.firestore();
const SYNC_QUEUE_COLLECTION = 'syncQueue';
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 5000; // 5 seconds between retries
/**
 * Add a sync job to the queue
 */
async function enqueueSyncJob(marketplace, userId, action, payload) {
    const jobId = `${marketplace}-${userId}-${Date.now()}`;
    const job = {
        id: jobId,
        marketplace: marketplace,
        userId,
        action: action,
        payload,
        status: 'pending',
        retryCount: 0,
        maxRetries: MAX_RETRIES,
        createdAt: admin.firestore.Timestamp.now(),
    };
    await db.collection(SYNC_QUEUE_COLLECTION).doc(jobId).set(job);
    console.log(`Job enqueued: ${jobId}`);
    return jobId;
}
/**
 * Process pending jobs in the queue
 * Called by Cloud Scheduler every minute
 */
exports.processSyncQueue = functions.https.onRequest(async (req, res) => {
    const context = { auth: req.body.auth };
    try {
        const snapshot = await db
            .collection(SYNC_QUEUE_COLLECTION)
            .where('status', '==', 'pending')
            .where('nextRetryTime', '<=', admin.firestore.Timestamp.now())
            .limit(10)
            .get();
        let processed = 0;
        let failed = 0;
        for (const doc of snapshot.docs) {
            const job = doc.data();
            try {
                await processJob(job);
                processed++;
            }
            catch (error) {
                console.error(`Error processing job ${job.id}:`, error);
                // Increment retry count
                if (job.retryCount < job.maxRetries) {
                    const nextRetryTime = new Date();
                    nextRetryTime.setSeconds(nextRetryTime.getSeconds() + (RETRY_DELAY_MS * Math.pow(2, job.retryCount)) / 1000);
                    await db.collection(SYNC_QUEUE_COLLECTION).doc(job.id).update({
                        retryCount: job.retryCount + 1,
                        nextRetryTime: admin.firestore.Timestamp.fromDate(nextRetryTime),
                        error: error.message
                    });
                }
                else {
                    // Max retries exceeded
                    await db.collection(SYNC_QUEUE_COLLECTION).doc(job.id).update({
                        status: 'failed',
                        failedAt: admin.firestore.Timestamp.now(),
                        error: `Max retries exceeded: ${error.message}`
                    });
                    // Log to error collection
                    await db.collection('syncErrors').add({
                        jobId: job.id,
                        marketplace: job.marketplace,
                        userId: job.userId,
                        action: job.action,
                        error: error.message,
                        timestamp: admin.firestore.Timestamp.now(),
                        retries: job.retryCount
                    });
                }
                failed++;
            }
        }
        console.log(`Queue processing complete: ${processed} processed, ${failed} failed/retried`);
    }
    catch (error) {
        console.error('Error processing sync queue:', error);
        throw error;
    }
});
/**
 * Process individual job
 */
async function processJob(job) {
    // Update job status to processing
    await db.collection(SYNC_QUEUE_COLLECTION).doc(job.id).update({
        status: 'processing',
        processedAt: admin.firestore.Timestamp.now()
    });
    try {
        // Route to appropriate handler
        switch (job.action) {
            case 'fetchOrders':
                await processFetchOrdersJob(job);
                break;
            case 'updatePrice':
                await processUpdatePriceJob(job);
                break;
            case 'updateStock':
                await processUpdateStockJob(job);
                break;
            case 'shipOrder':
                await processShipOrderJob(job);
                break;
            default:
                throw new Error(`Unknown action: ${job.action}`);
        }
        // Mark as completed
        await db.collection(SYNC_QUEUE_COLLECTION).doc(job.id).update({
            status: 'completed',
            processedAt: admin.firestore.Timestamp.now()
        });
    }
    catch (error) {
        throw error;
    }
}
async function processFetchOrdersJob(job) {
    // Implementation depends on marketplace API client
    console.log(`Fetching orders for ${job.marketplace}`);
    // TODO: Integrate with actual marketplace API client
}
async function processUpdatePriceJob(job) {
    console.log(`Updating price on ${job.marketplace}`);
    // TODO: Integrate with price sync logic
}
async function processUpdateStockJob(job) {
    console.log(`Updating stock on ${job.marketplace}`);
    // TODO: Integrate with inventory sync logic
}
async function processShipOrderJob(job) {
    console.log(`Marking order as shipped on ${job.marketplace}`);
    // TODO: Integrate with shipment tracking
}
/**
 * Get job status
 */
async function getJobStatus(jobId) {
    const doc = await db.collection(SYNC_QUEUE_COLLECTION).doc(jobId).get();
    return doc.data() || null;
}
/**
 * Get all pending jobs for a user
 */
async function getUserPendingJobs(userId) {
    const snapshot = await db
        .collection(SYNC_QUEUE_COLLECTION)
        .where('userId', '==', userId)
        .where('status', 'in', ['pending', 'processing'])
        .get();
    return snapshot.docs.map(doc => doc.data());
}
/**
 * Get failed jobs for analysis
 */
async function getFailedJobs(hours = 24) {
    const cutoffTime = new Date();
    cutoffTime.setHours(cutoffTime.getHours() - hours);
    const snapshot = await db
        .collection(SYNC_QUEUE_COLLECTION)
        .where('status', '==', 'failed')
        .where('failedAt', '>=', admin.firestore.Timestamp.fromDate(cutoffTime))
        .orderBy('failedAt', 'desc')
        .limit(100)
        .get();
    return snapshot.docs.map(doc => doc.data());
}
/**
 * Queue statistics
 */
async function getQueueStats() {
    const allJobs = await db.collection(SYNC_QUEUE_COLLECTION).get();
    const jobs = allJobs.docs.map(doc => doc.data());
    const stats = {
        pending: jobs.filter(j => j.status === 'pending').length,
        processing: jobs.filter(j => j.status === 'processing').length,
        completed: jobs.filter(j => j.status === 'completed').length,
        failed: jobs.filter(j => j.status === 'failed').length,
        avgRetries: jobs.length > 0
            ? jobs.reduce((sum, j) => sum + j.retryCount, 0) / jobs.length
            : 0
    };
    return stats;
}
/**
 * Cleanup old completed/failed jobs (older than 30 days)
 */
exports.cleanupOldJobs = functions.https.onRequest(async (req, res) => {
    const context = { auth: req.body.auth };
    const cutoffTime = new Date();
    cutoffTime.setDate(cutoffTime.getDate() - 30);
    const snapshot = await db
        .collection(SYNC_QUEUE_COLLECTION)
        .where('status', 'in', ['completed', 'failed'])
        .where('createdAt', '<', admin.firestore.Timestamp.fromDate(cutoffTime))
        .limit(1000)
        .get();
    let deleted = 0;
    for (const doc of snapshot.docs) {
        await doc.ref.delete();
        deleted++;
    }
    console.log(`Cleaned up ${deleted} old jobs`);
});
//# sourceMappingURL=queue.js.map
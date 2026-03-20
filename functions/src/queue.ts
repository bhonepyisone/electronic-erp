import * as admin from 'firebase-admin';
import * as functions from 'firebase-functions';

const db = admin.firestore();
const SYNC_QUEUE_COLLECTION = 'syncQueue';
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 5000; // 5 seconds between retries

/**
 * Job Queue System for marketplace synchronization
 * Handles offline scenarios and failed syncs with persistent retry mechanism
 */

interface SyncJob {
    id: string;
    marketplace: 'shopee' | 'lazada' | 'tiktok' | 'meta';
    userId: string;
    action: 'fetchOrders' | 'updatePrice' | 'updateStock' | 'shipOrder';
    payload: Record<string, any>;
    status: 'pending' | 'processing' | 'completed' | 'failed';
    retryCount: number;
    maxRetries: number;
    createdAt: admin.firestore.Timestamp;
    processedAt?: admin.firestore.Timestamp;
    failedAt?: admin.firestore.Timestamp;
    error?: string;
    nextRetryTime?: admin.firestore.Timestamp;
}

/**
 * Add a sync job to the queue
 */
export async function enqueueSyncJob(
    marketplace: string,
    userId: string,
    action: string,
    payload: Record<string, any>
): Promise<string> {
    const jobId = `${marketplace}-${userId}-${Date.now()}`;
    
    const job: SyncJob = {
        id: jobId,
        marketplace: marketplace as any,
        userId,
        action: action as any,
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
export const processSyncQueue = functions.https.onRequest(async (req, res) => {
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
                const job = doc.data() as SyncJob;
                
                try {
                    await processJob(job);
                    processed++;
                } catch (error: any) {
                    console.error(`Error processing job ${job.id}:`, error);
                    
                    // Increment retry count
                    if (job.retryCount < job.maxRetries) {
                        const nextRetryTime = new Date();
                        nextRetryTime.setSeconds(
                            nextRetryTime.getSeconds() + (RETRY_DELAY_MS * Math.pow(2, job.retryCount)) / 1000
                        );

                        await db.collection(SYNC_QUEUE_COLLECTION).doc(job.id).update({
                            retryCount: job.retryCount + 1,
                            nextRetryTime: admin.firestore.Timestamp.fromDate(nextRetryTime),
                            error: error.message
                        });
                    } else {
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

        } catch (error) {
            console.error('Error processing sync queue:', error);
            throw error;
        }
    });

/**
 * Process individual job
 */
async function processJob(job: SyncJob): Promise<void> {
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

    } catch (error: any) {
        throw error;
    }
}

async function processFetchOrdersJob(job: SyncJob): Promise<void> {
    // Implementation depends on marketplace API client
    console.log(`Fetching orders for ${job.marketplace}`);
    // TODO: Integrate with actual marketplace API client
}

async function processUpdatePriceJob(job: SyncJob): Promise<void> {
    console.log(`Updating price on ${job.marketplace}`);
    // TODO: Integrate with price sync logic
}

async function processUpdateStockJob(job: SyncJob): Promise<void> {
    console.log(`Updating stock on ${job.marketplace}`);
    // TODO: Integrate with inventory sync logic
}

async function processShipOrderJob(job: SyncJob): Promise<void> {
    console.log(`Marking order as shipped on ${job.marketplace}`);
    // TODO: Integrate with shipment tracking
}

/**
 * Get job status
 */
export async function getJobStatus(jobId: string): Promise<SyncJob | null> {
    const doc = await db.collection(SYNC_QUEUE_COLLECTION).doc(jobId).get();
    return (doc.data() as SyncJob) || null;
}

/**
 * Get all pending jobs for a user
 */
export async function getUserPendingJobs(userId: string): Promise<SyncJob[]> {
    const snapshot = await db
        .collection(SYNC_QUEUE_COLLECTION)
        .where('userId', '==', userId)
        .where('status', 'in', ['pending', 'processing'])
        .get();

    return snapshot.docs.map(doc => doc.data() as SyncJob);
}

/**
 * Get failed jobs for analysis
 */
export async function getFailedJobs(hours: number = 24): Promise<SyncJob[]> {
    const cutoffTime = new Date();
    cutoffTime.setHours(cutoffTime.getHours() - hours);

    const snapshot = await db
        .collection(SYNC_QUEUE_COLLECTION)
        .where('status', '==', 'failed')
        .where('failedAt', '>=', admin.firestore.Timestamp.fromDate(cutoffTime))
        .orderBy('failedAt', 'desc')
        .limit(100)
        .get();

    return snapshot.docs.map(doc => doc.data() as SyncJob);
}

/**
 * Queue statistics
 */
export async function getQueueStats(): Promise<{
    pending: number;
    processing: number;
    completed: number;
    failed: number;
    avgRetries: number;
}> {
    const allJobs = await db.collection(SYNC_QUEUE_COLLECTION).get();
    const jobs = allJobs.docs.map(doc => doc.data() as SyncJob);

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
export const cleanupOldJobs = functions.https.onRequest(async (req, res) => {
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

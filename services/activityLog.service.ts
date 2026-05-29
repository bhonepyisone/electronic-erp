import { collection, addDoc, query, where, orderBy, getDocs, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import type { CustomerActivity } from '../types';

type ActivityAction = CustomerActivity['action'];

/**
 * Log a customer activity entry to Firestore.
 */
export const logActivity = async (
    customerId: string,
    action: ActivityAction,
    performedBy: string,
    staffName: string,
    details: string
): Promise<void> => {
    try {
        await addDoc(collection(db, 'activityLogs'), {
            customerId,
            action,
            performedBy,
            staffName,
            details,
            timestamp: serverTimestamp(),
        });
    } catch (error) {
        console.error('Error logging activity:', error);
    }
};

/**
 * Fetch activity logs for a customer, newest first.
 */
export const getCustomerActivity = async (
    customerId: string
): Promise<CustomerActivity[]> => {
    try {
        const q = query(
            collection(db, 'activityLogs'),
            where('customerId', '==', customerId),
            orderBy('timestamp', 'desc')
        );
        const snapshot = await getDocs(q);
        return snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
        })) as CustomerActivity[];
    } catch (error) {
        console.error('Error fetching activity:', error);
        return [];
    }
};

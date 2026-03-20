// Notification Service
import { 
  collection, 
  addDoc, 
  serverTimestamp,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  getDocs,
  doc,
  getDoc,
  updateDoc,
  writeBatch,
  onSnapshot
} from 'firebase/firestore';
import { db } from '../../firebase';
import { Notification } from '../../types';

export const createNotification = async (notificationData: Omit<Notification, 'id' | 'timestamp' | 'read'>) => {
  try {
    const notificationRef = await addDoc(collection(db, 'notifications'), {
      ...notificationData,
      read: false,
      timestamp: serverTimestamp()
    });
    
    return { 
      id: notificationRef.id, 
      ...notificationData, 
      read: false, 
      timestamp: new Date() 
    };
  } catch (error) {
    console.error('Error creating notification:', error);
    throw error;
  }
};

export const markNotificationAsRead = async (id: string) => {
  try {
    const notificationRef = doc(db, 'notifications', id);
    await updateDoc(notificationRef, {
      read: true
    });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    throw error;
  }
};

export const markAllNotificationsAsRead = async (userId: string) => {
  try {
    // Get all unread notifications for the user
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', userId),
      where('read', '==', false)
    );
    
    const querySnapshot = await getDocs(q);
    const batch = writeBatch(db);
    
    querySnapshot.forEach((doc) => {
      batch.update(doc.ref, { read: true });
    });
    
    await batch.commit();
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    throw error;
  }
};

export const getNotifications = async (
  userId?: string,
  branchId?: string,
  readStatus?: boolean,
  limitCount: number = 50,
  lastDoc?: any
) => {
  try {
    let q = query(collection(db, 'notifications'));
    
    // Apply filters
    if (userId) {
      q = query(q, where('userId', '==', userId));
    }
    
    if (branchId) {
      q = query(q, where('branchId', '==', branchId));
    }
    
    if (readStatus !== undefined) {
      q = query(q, where('read', '==', readStatus));
    }
    
    // Apply ordering and pagination
    q = query(q, orderBy('timestamp', 'desc'));
    
    if (lastDoc) {
      q = query(q, startAfter(lastDoc));
    }
    
    if (limitCount) {
      q = query(q, limit(limitCount));
    }
    
    const querySnapshot = await getDocs(q);
    const notifications: Notification[] = [];
    
    querySnapshot.forEach((doc) => {
      notifications.push({
        id: doc.id,
        ...doc.data() as Notification
      } as Notification);
    });
    
    return notifications;
  } catch (error) {
    console.error('Error getting notifications:', error);
    throw error;
  }
};

export const getNotificationById = async (id: string) => {
  try {
    const docRef = doc(db, 'notifications', id);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      return {
        id: docSnap.id,
        ...docSnap.data()
      } as Notification;
    }
    return null;
  } catch (error) {
    console.error('Error getting notification by ID:', error);
    throw error;
  }
};

export const subscribeToNotifications = (
  callback: (notifications: Notification[]) => void,
  errorCallback?: (error: Error) => void,
  userId?: string,
  branchId?: string,
  readStatus?: boolean
) => {
  try {
    console.log(`Setting up notifications listener${userId ? ` (user: ${userId})` : ''}${branchId ? ` (branch: ${branchId})` : ''}`);
    
    let q = query(collection(db, 'notifications'));
    
    // Apply filters
    if (userId) {
      q = query(q, where('userId', '==', userId));
      console.log(`Applied userId filter: ${userId}`);
    }
    
    if (branchId) {
      q = query(q, where('branchId', '==', branchId));
      console.log(`Applied branchId filter: ${branchId}`);
    }
    
    if (readStatus !== undefined) {
      q = query(q, where('read', '==', readStatus));
    }
    
    q = query(q, orderBy('timestamp', 'desc'));
    
    return onSnapshot(
      q,
      (snapshot) => {
        try {
          const notifications: Notification[] = [];
          snapshot.forEach((doc) => {
            notifications.push({
              id: doc.id,
              ...doc.data()
            } as Notification);
          });
          
          console.log(`Loaded ${notifications.length} notifications`);
          callback(notifications);
        } catch (processError) {
          console.error('Error processing notifications data:', processError);
          errorCallback?.(processError as Error);
        }
      },
      (error) => {
        console.error('Notifications subscription error:', error);
        console.error('Error details:', error.message, error.code);
        errorCallback?.(error);
      }
    );
  } catch (setupError) {
    console.error('Failed to set up notifications subscription:', setupError);
    errorCallback?.(setupError as Error);
    return () => {};
  }
};
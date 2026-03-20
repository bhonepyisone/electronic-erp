// History/Audit Trail Service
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
  onSnapshot
} from 'firebase/firestore';
import { db } from '../../firebase';
import { HistoryLog } from '../../types';

export const createHistoryLog = async (historyData: Omit<HistoryLog, 'id' | 'timestamp'>) => {
  try {
    const historyLogRef = await addDoc(collection(db, 'history'), {
      ...historyData,
      timestamp: serverTimestamp()
    });
    
    return { id: historyLogRef.id, ...historyData, timestamp: new Date() };
  } catch (error) {
    console.error('Error creating history log:', error);
    throw error;
  }
};

export const getHistoryLogs = async (
  entityType?: string,
  entityId?: string,
  branchId?: string,
  limitCount: number = 50,
  lastDoc?: any
) => {
  try {
    let q = query(collection(db, 'history'));
    
    // Apply filters
    if (entityType) {
      q = query(q, where('entityType', '==', entityType));
    }
    
    if (entityId) {
      q = query(q, where('entityId', '==', entityId));
    }
    
    if (branchId) {
      q = query(q, where('branchId', '==', branchId));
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
    const logs: HistoryLog[] = [];
    
    querySnapshot.forEach((doc) => {
      logs.push({
        id: doc.id,
        ...doc.data() as HistoryLog
      } as HistoryLog);
    });
    
    return logs;
  } catch (error) {
    console.error('Error getting history logs:', error);
    throw error;
  }
};

export const getHistoryLogById = async (id: string) => {
  try {
    const docRef = doc(db, 'history', id);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      return {
        id: docSnap.id,
        ...docSnap.data()
      } as HistoryLog;
    }
    return null;
  } catch (error) {
    console.error('Error getting history log by ID:', error);
    throw error;
  }
};

export const subscribeToHistoryLogs = (
  callback: (logs: HistoryLog[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string,
  entityType?: string,
  entityId?: string
) => {
  try {
    console.log(`Setting up history logs listener${branchId ? ` (branch: ${branchId})` : ''}`);
    
    let q = query(collection(db, 'history'));
    
    // Apply filters
    if (entityType) {
      q = query(q, where('entityType', '==', entityType));
    }
    
    if (entityId) {
      q = query(q, where('entityId', '==', entityId));
    }
    
    if (branchId) {
      q = query(q, where('branchId', '==', branchId));
    }
    
    q = query(q, orderBy('timestamp', 'desc'));
    
    return onSnapshot(
      q,
      (snapshot) => {
        try {
          const logs: HistoryLog[] = [];
          snapshot.forEach((doc) => {
            logs.push({
              id: doc.id,
              ...doc.data()
            } as HistoryLog);
          });
          
          console.log(`Loaded ${logs.length} history logs`);
          callback(logs);
        } catch (processError) {
          console.error('Error processing history logs data:', processError);
          errorCallback?.(processError as Error);
        }
      },
      (error) => {
        console.error('History logs subscription error:', error);
        errorCallback?.(error);
      }
    );
  } catch (setupError) {
    console.error('Failed to set up history logs subscription:', setupError);
    errorCallback?.(setupError as Error);
    return () => {};
  }
};
// System Log Service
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
import { SystemLog } from '../../types';

export const createSystemLog = async (logData: Omit<SystemLog, 'id' | 'timestamp'>) => {
  try {
    const logRef = await addDoc(collection(db, 'system_logs'), {
      ...logData,
      timestamp: serverTimestamp()
    });
    
    return { id: logRef.id, ...logData, timestamp: new Date() };
  } catch (error) {
    console.error('Error creating system log:', error);
    throw error;
  }
};

export const getSystemLogs = async (
  level?: string,
  service?: string,
  branchId?: string,
  limitCount: number = 50,
  lastDoc?: any
) => {
  try {
    let q = query(collection(db, 'system_logs'));
    
    // Apply filters
    if (level) {
      q = query(q, where('level', '==', level));
    }
    
    if (service) {
      q = query(q, where('service', '==', service));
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
    const logs: SystemLog[] = [];
    
    querySnapshot.forEach((doc) => {
      logs.push({
        id: doc.id,
        ...doc.data() as SystemLog
      } as SystemLog);
    });
    
    return logs;
  } catch (error) {
    console.error('Error getting system logs:', error);
    throw error;
  }
};

export const getSystemLogById = async (id: string) => {
  try {
    const docRef = doc(db, 'system_logs', id);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      return {
        id: docSnap.id,
        ...docSnap.data()
      } as SystemLog;
    }
    return null;
  } catch (error) {
    console.error('Error getting system log by ID:', error);
    throw error;
  }
};

export const subscribeToSystemLogs = (
  callback: (logs: SystemLog[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string,
  level?: string,
  service?: string
) => {
  try {
    console.log(`Setting up system logs listener${branchId ? ` (branch: ${branchId})` : ''}`);
    
    let q = query(collection(db, 'system_logs'));
    
    // Apply filters
    if (level) {
      q = query(q, where('level', '==', level));
    }
    
    if (service) {
      q = query(q, where('service', '==', service));
    }
    
    if (branchId) {
      q = query(q, where('branchId', '==', branchId));
    }
    
    q = query(q, orderBy('timestamp', 'desc'));
    
    return onSnapshot(
      q,
      (snapshot) => {
        try {
          const logs: SystemLog[] = [];
          snapshot.forEach((doc) => {
            logs.push({
              id: doc.id,
              ...doc.data()
            } as SystemLog);
          });
          
          console.log(`Loaded ${logs.length} system logs`);
          callback(logs);
        } catch (processError) {
          console.error('Error processing system logs data:', processError);
          errorCallback?.(processError as Error);
        }
      },
      (error) => {
        console.error('System logs subscription error:', error);
        errorCallback?.(error);
      }
    );
  } catch (setupError) {
    console.error('Failed to set up system logs subscription:', setupError);
    errorCallback?.(setupError as Error);
    return () => {};
  }
};
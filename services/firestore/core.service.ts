// Core Firestore Service Utilities
import { 
  collection, 
  onSnapshot, 
  query, 
  orderBy, 
  doc, 
  getDoc,
  where,
  Query,
  CollectionReference
} from 'firebase/firestore';
import { db } from '../../firebase';

// Generic subscription handler with error handling and branch filtering
export const createSubscription = <T>(
  collectionName: string,
  callback: (data: T[]) => void,
  errorCallback?: (error: Error) => void,
  orderByField?: string,
  orderByDirection: 'asc' | 'desc' = 'desc',
  branchId?: string
) => {
  try {
    console.log(`Setting up Firestore listener for: ${collectionName}${branchId ? ` (branch: ${branchId})` : ''}`);
    
    const baseCollection = collection(db, collectionName);
    let q: Query | CollectionReference = baseCollection;
    
    // Apply branch filtering if branchId is provided and not 'all'
    const conditions = [];
    if (branchId && branchId !== 'all') {
      // For backward compatibility, also include documents without branchId field when querying for MAIN
      if (branchId === 'MAIN') {
        // For MAIN branch, we query for both documents with branchId: 'MAIN' and those without branchId
        // We'll filter in the snapshot callback instead
      } else {
        conditions.push(where('branchId', '==', branchId));
      }
    }
    
    if (orderByField) {
      conditions.push(orderBy(orderByField, orderByDirection));
    }
    
    if (conditions.length > 0) {
      q = query(baseCollection, ...conditions);
    }
    
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        try {
          const items: T[] = [];
          snapshot.forEach((doc) => {
            const data = doc.data();
            
            // Apply branch filtering in memory for MAIN branch to include docs without branchId
            if (branchId && branchId !== 'all') {
              if (branchId === 'MAIN') {
                // Include if branchId matches or if no branchId field exists
                if (data.branchId === 'MAIN' || data.branchId === undefined || data.branchId === null) {
                  items.push({
                    ...data,
                    id: doc.id
                  } as T);
                }
              } else {
                // For other branches, only include matching branchId
                if (data.branchId === branchId) {
                  items.push({
                    ...data,
                    id: doc.id
                  } as T);
                } else {
                  console.log(`Skipping document ${doc.id} with branchId ${data.branchId} (expected ${branchId})`);
                }
              }
            } else {
              // No branch filtering
              items.push({
                ...data,
                id: doc.id
              } as T);
            }
          });
          
          console.log(`Loaded ${items.length} items from ${collectionName}${branchId ? ` (branch: ${branchId})` : ''}`);
          callback(items);
        } catch (processError) {
          console.error(`Error processing ${collectionName} data:`, processError);
          errorCallback?.(processError as Error);
        }
      },
      (error) => {
        console.error(`Firestore subscription error for ${collectionName}:`, error);
        console.error(`Error details for ${collectionName}:`, error.message, error.code);
        errorCallback?.(error);
      }
    );
    
    return unsubscribe;
  } catch (setupError) {
    console.error(`Failed to set up subscription for ${collectionName}:`, setupError);
    errorCallback?.(setupError as Error);
    return () => {}; // Return noop cleanup function
  }
};

// Generic document getter
export const getDocument = async <T>(collectionName: string, docId: string): Promise<T | null> => {
  try {
    const docRef = doc(db, collectionName, docId);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      return {
        ...docSnap.data(),
        id: docSnap.id
      } as T;
    }
    return null;
  } catch (error) {
    console.error(`Error fetching document ${docId} from ${collectionName}:`, error);
    throw error;
  }
};

// Collection getter with query support
export const getCollection = async <T>(
  collectionName: string,
  queryParams?: { field: string; operator: any; value: any }[]
): Promise<T[]> => {
  try {
    const baseCollection = collection(db, collectionName);
    let q: Query | CollectionReference = baseCollection;
    
    if (queryParams && queryParams.length > 0) {
      const conditions = queryParams.map(param => where(param.field, param.operator, param.value));
      q = query(baseCollection, ...conditions);
    }
    
    // Note: This would need to use getDocs instead of onSnapshot for one-time reads
    // For now, we'll implement this when needed
    throw new Error('getCollection not yet implemented - use subscription pattern instead');
  } catch (error) {
    console.error(`Error fetching collection ${collectionName}:`, error);
    throw error;
  }
};
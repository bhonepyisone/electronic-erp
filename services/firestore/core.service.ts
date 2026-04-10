// Core Firestore Service Utilities
import { 
  collection, 
  getDocs,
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

const isProductCollection = (collectionName: string) =>
  collectionName === 'products' || collectionName === 'publicProducts';

const productMatchesBranch = (data: Record<string, any>, branchId: string) => {
  const documentBranchId = data.branchId;
  const variants = Array.isArray(data.variants) ? data.variants : [];

  const hasBranchStockForBranch = variants.some((variant) => {
    const branchStock = variant?.branchStock;
    return !!branchStock && Object.prototype.hasOwnProperty.call(branchStock, branchId);
  });

  if (branchId === 'MAIN') {
    return (
      documentBranchId === 'MAIN' ||
      documentBranchId === undefined ||
      documentBranchId === null ||
      hasBranchStockForBranch
    );
  }

  return documentBranchId === branchId || hasBranchStockForBranch;
};

const matchesBranchScope = (
  collectionName: string,
  data: Record<string, any>,
  branchId?: string
) => {
  if (!branchId || branchId === 'all') {
    return true;
  }

  if (isProductCollection(collectionName)) {
    return productMatchesBranch(data, branchId);
  }

  // For non-product collections (like sales), include documents that:
  // 1. Match the exact branchId
  // 2. Have no branchId set (undefined/null) - these are legacy documents or cross-branch
  // 3. Have 'MAIN' branchId when user is on MAIN
  if (branchId === 'MAIN') {
    return data.branchId === 'MAIN' || data.branchId === undefined || data.branchId === null;
  }

  // For other branches, also include documents without branchId (they're likely legacy)
  return data.branchId === branchId || data.branchId === undefined || data.branchId === null;
};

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
      // Product visibility is stock-driven via variant.branchStock as well as top-level
      // branchId, so we keep the query broad and filter in memory for that collection.
      // For other collections, we keep the query broad and filter in memory to include
      // legacy documents without branchId.
      if (isProductCollection(collectionName) && branchId !== 'MAIN') {
        conditions.push(where('branchId', '==', branchId));
      }
      // Non-product collections are filtered in memory to include docs without branchId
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
            
            if (matchesBranchScope(collectionName, data, branchId)) {
              // No branch filtering
              items.push({
                ...data,
                id: doc.id
              } as T);
            } else {
              console.log(`Skipping document ${doc.id} from ${collectionName} for branch ${branchId}`, {
                documentBranchId: data.branchId
              });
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

export const fetchCollectionOnce = async <T>(
  collectionName: string,
  orderByField?: string,
  orderByDirection: 'asc' | 'desc' = 'desc',
  branchId?: string
): Promise<T[]> => {
  try {
    const baseCollection = collection(db, collectionName);
    let q: Query | CollectionReference = baseCollection;

    const conditions = [];
    if (branchId && branchId !== 'all') {
      if (!isProductCollection(collectionName) && branchId !== 'MAIN') {
        conditions.push(where('branchId', '==', branchId));
      }
    }

    if (orderByField) {
      conditions.push(orderBy(orderByField, orderByDirection));
    }

    if (conditions.length > 0) {
      q = query(baseCollection, ...conditions);
    }

    const snapshot = await getDocs(q);
    const items: T[] = [];

    snapshot.forEach((doc) => {
      const data = doc.data();
      if (matchesBranchScope(collectionName, data, branchId)) {
        items.push({
          ...data,
          id: doc.id
        } as T);
      }
    });

    return items;
  } catch (error) {
    console.error(`Error fetching collection ${collectionName}:`, error);
    throw error;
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
    
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({
      ...doc.data(),
      id: doc.id
    } as T));
  } catch (error) {
    console.error(`Error fetching collection ${collectionName}:`, error);
    throw error;
  }
};

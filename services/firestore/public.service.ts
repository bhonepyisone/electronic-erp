// Public Service
import { createSubscription, fetchCollectionOnce } from './core.service';
import type { Product } from '../../types';

export const subscribeToPublicProducts = (
  callback: (products: Product[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => {
  return createSubscription<Product>(
    'publicProducts',
    callback,
    errorCallback,
    'createdAt',
    'desc',
    branchId
  );
};

export const fetchPublicProductsOnce = () => {
  return fetchCollectionOnce<Product>(
    'publicProducts',
    'createdAt',
    'desc',
    undefined
  );
};

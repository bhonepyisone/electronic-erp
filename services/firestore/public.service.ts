// Public Service
import { createSubscription } from './core.service';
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
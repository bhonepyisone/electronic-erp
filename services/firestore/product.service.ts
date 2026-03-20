// Product Service
import { createSubscription } from './core.service';
import type { Product } from '../../types';

export const subscribeToProducts = (
  callback: (products: Product[]) => void,
  errorCallback?: (error: Error) => void,
  orderByField: string = 'createdAt',
  orderByDirection: 'asc' | 'desc' = 'desc',
  branchId?: string
) => {
  return createSubscription<Product>(
    'products',
    callback,
    errorCallback,
    orderByField,
    orderByDirection,
    branchId
  );
};

export const subscribeToPublicProducts = (
  callback: (products: Product[]) => void,
  errorCallback?: (error: Error) => void
) => {
  return createSubscription<Product>(
    'publicProducts',
    callback,
    errorCallback,
    'createdAt',
    'desc',
    undefined
  );
};
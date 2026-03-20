// Sales Service
import { createSubscription } from './core.service';
import type { SaleTransaction } from '../../types';

export const subscribeToSales = (
  callback: (sales: SaleTransaction[]) => void,
  errorCallback?: (error: Error) => void,
  orderByField: string = 'date',
  orderByDirection: 'asc' | 'desc' = 'desc',
  branchId?: string
) => {
  return createSubscription<SaleTransaction>(
    'sales',
    callback,
    errorCallback,
    orderByField,
    orderByDirection,
    branchId
  );
};
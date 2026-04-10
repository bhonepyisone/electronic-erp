// Sales Service
import { createSubscription, fetchCollectionOnce } from './core.service';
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

export const fetchSalesOnce = async (
  orderByField: string = 'date',
  orderByDirection: 'asc' | 'desc' = 'desc',
  branchId?: string
): Promise<SaleTransaction[]> => {
  return fetchCollectionOnce<SaleTransaction>(
    'sales',
    orderByField,
    orderByDirection,
    branchId
  );
};
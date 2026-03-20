// Inventory Service
import { createSubscription } from './core.service';

export const subscribeToInventoryLogs = (
  callback: (logs: any[]) => void,
  errorCallback?: (error: Error) => void,
  orderByField: string = 'date',
  orderByDirection: 'asc' | 'desc' = 'desc',
  branchId?: string
) => {
  return createSubscription<any>(
    'inventoryLogs',
    callback,
    errorCallback,
    orderByField,
    orderByDirection,
    branchId
  );
};
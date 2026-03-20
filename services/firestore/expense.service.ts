// Expense Service
import { createSubscription } from './core.service';

export const subscribeToExpenses = (
  callback: (expenses: any[]) => void,
  errorCallback?: (error: Error) => void,
  orderByField: string = 'date',
  orderByDirection: 'asc' | 'desc' = 'desc',
  branchId?: string
) => {
  return createSubscription<any>(
    'expenses',
    callback,
    errorCallback,
    orderByField,
    orderByDirection,
    branchId
  );
};
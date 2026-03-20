// Task Service
import { createSubscription } from './core.service';

export const subscribeToTasks = (
  callback: (tasks: any[]) => void,
  errorCallback?: (error: Error) => void,
  orderByField: string = 'createdAt',
  orderByDirection: 'asc' | 'desc' = 'desc',
  branchId?: string
) => {
  return createSubscription<any>(
    'tasks',
    callback,
    errorCallback,
    orderByField,
    orderByDirection,
    branchId
  );
};
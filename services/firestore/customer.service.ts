// Customer Service
import { createSubscription } from './core.service';
import type { Customer } from '../../types';

export const subscribeToCustomers = (
  callback: (customers: Customer[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => {
  return createSubscription<Customer>(
    'customers',
    callback,
    errorCallback,
    undefined,
    undefined,
    branchId
  );
};
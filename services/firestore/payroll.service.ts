// Payroll Service
import { createSubscription } from './core.service';
import type { Payroll } from '../../types';

export const subscribeToPayrolls = (
  callback: (payrolls: Payroll[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => {
  return createSubscription<Payroll>(
    'payrolls',
    callback,
    errorCallback,
    'createdAt',
    'desc',
    branchId
  );
};

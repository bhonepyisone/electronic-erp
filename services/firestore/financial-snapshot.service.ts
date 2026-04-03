// Financial Snapshot Service
import { createSubscription } from './core.service';

export const subscribeToFinancialSnapshots = (
  callback: (snapshots: any[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => {
  return createSubscription<any>(
    'financialSnapshots',
    callback,
    errorCallback,
    undefined,
    'desc',
    branchId
  );
};

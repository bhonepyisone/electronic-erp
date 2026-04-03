// Fixed Asset Service
import { createSubscription } from './core.service';

export const subscribeToFixedAssets = (
  callback: (assets: any[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => {
  return createSubscription<any>(
    'fixedAssets',
    callback,
    errorCallback,
    undefined,
    'desc',
    branchId
  );
};

export const subscribeToDepreciationEntries = (
  callback: (entries: any[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => {
  return createSubscription<any>(
    'depreciationEntries',
    callback,
    errorCallback,
    undefined,
    'desc',
    branchId
  );
};

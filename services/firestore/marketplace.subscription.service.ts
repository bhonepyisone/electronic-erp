// Marketplace Subscription Service
import { createSubscription } from './core.service';

export const subscribeToMarketplaces = (
  callback: (marketplaces: any[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => {
  return createSubscription<any>(
    'marketplaces',
    callback,
    errorCallback,
    undefined,
    undefined,
    branchId
  );
};
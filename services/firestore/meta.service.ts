// Meta Analytics Service
import { createSubscription } from './core.service';

export const subscribeToMetaAnalytics = (
  callback: (analytics: any[]) => void,
  errorCallback?: (error: Error) => void
) => {
  return createSubscription<any>(
    'metaAnalytics',
    callback,
    errorCallback
  );
};

export const subscribeToMetaAudience = (
  callback: (audience: any[]) => void,
  errorCallback?: (error: Error) => void
) => {
  return createSubscription<any>(
    'metaAudience',
    callback,
    errorCallback
  );
};
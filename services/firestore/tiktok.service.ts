// TikTok Analytics Service
import { createSubscription } from './core.service';

export const subscribeToTikTokAnalytics = (
  callback: (analytics: any[]) => void,
  errorCallback?: (error: Error) => void
) => {
  return createSubscription<any>(
    'tikTokAnalytics',
    callback,
    errorCallback
  );
};
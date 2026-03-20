// Chat Messages Service
import { createSubscription } from './core.service';

export const subscribeToChatMessages = (
  callback: (messages: any[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => {
  console.log(`Setting up chat messages listener${branchId ? ` (branch: ${branchId})` : ''}`);
  return createSubscription<any>(
    'chatMessages',
    callback,
    errorCallback,
    undefined,
    undefined,
    branchId
  );
};
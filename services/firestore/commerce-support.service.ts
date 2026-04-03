import { createSubscription } from './core.service';
import type { GiftCard, LayawayOrder, PreOrder } from '../../types';

export const subscribeToGiftCards = (
  callback: (giftCards: GiftCard[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => createSubscription<GiftCard>('giftCards', callback, errorCallback, 'issuedDate', 'desc', branchId);

export const subscribeToLayawayOrders = (
  callback: (orders: LayawayOrder[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => createSubscription<LayawayOrder>('layawayOrders', callback, errorCallback, 'createdAt', 'desc', branchId);

export const subscribeToPreOrders = (
  callback: (orders: PreOrder[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => createSubscription<PreOrder>('preOrders', callback, errorCallback, 'createdAt', 'desc', branchId);

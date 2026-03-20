// User Service
import { createSubscription, getDocument } from './core.service';
import type { User } from '../../types';

export const subscribeToUsers = (
  callback: (users: User[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => {
  return createSubscription<User>(
    'users',
    callback,
    errorCallback,
    undefined,
    undefined,
    branchId
  );
};

export const getUserById = async (userId: string): Promise<User | null> => {
  return getDocument<User>('users', userId);
};
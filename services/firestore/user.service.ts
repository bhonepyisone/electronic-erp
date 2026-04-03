// User Service
import { createSubscription, getDocument } from './core.service';
import type { User } from '../../types';
import { normalizeUserRole } from '../../utils/roleUtils';

const extractRole = (user: User): User['role'] | undefined => {
  const legacyRole = (user as Record<string, unknown>).userRole
    ?? (user as Record<string, unknown>).user_role
    ?? (user as Record<string, unknown>).userrole;

  return normalizeUserRole(user.role) ?? normalizeUserRole(legacyRole);
};

const normalizeUser = (user: User): User => {
  const resolvedRole = extractRole(user);
  if (resolvedRole && resolvedRole !== user.role) {
    return { ...user, role: resolvedRole };
  }
  return user;
};

export const subscribeToUsers = (
  callback: (users: User[]) => void,
  errorCallback?: (error: Error) => void,
  branchId?: string
) => {
  return createSubscription<User>(
    'users',
    (users) => callback(users.map(normalizeUser)),
    errorCallback,
    undefined,
    undefined,
    branchId
  );
};

export const getUserById = async (userId: string): Promise<User | null> => {
  const user = await getDocument<User>('users', userId);
  return user ? normalizeUser(user) : null;
};

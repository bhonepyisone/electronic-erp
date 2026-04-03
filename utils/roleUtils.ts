import type { UserRole } from '../types';

export const normalizeUserRole = (role?: unknown): UserRole | undefined => {
  if (typeof role !== 'string') {
    return undefined;
  }

  const normalized = role
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, '-');

  if (
    normalized === 'super-admin' ||
    normalized === 'admin' ||
    normalized === 'business-owner' ||
    normalized === 'manager' ||
    normalized === 'staff' ||
    normalized === 'customer'
  ) {
    return normalized as UserRole;
  }

  return undefined;
};

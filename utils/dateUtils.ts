/**
 * Shared date parsing utility for handling Firebase Timestamp objects
 * Use this instead of new Date() for any data coming from Firestore
 */

export const parseFirebaseDate = (value: unknown): Date => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? new Date() : value;
  }

  if (value && typeof value === 'object' && 'toDate' in (value as Record<string, unknown>)) {
    const converter = (value as { toDate?: () => Date }).toDate;
    if (typeof converter === 'function') {
      const converted = converter();
      return Number.isNaN(converted.getTime()) ? new Date() : converted;
    }
  }

  if (value === null || value === undefined || value === '') {
    return new Date();
  }

  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
};

export const parseFirebaseDateOptional = (value: unknown): Date | null => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (value && typeof value === 'object' && 'toDate' in (value as Record<string, unknown>)) {
    const converter = (value as { toDate?: () => Date }).toDate;
    if (typeof converter === 'function') {
      const converted = converter();
      return Number.isNaN(converted.getTime()) ? null : converted;
    }
  }

  if (value === null || value === undefined || value === '') {
    return null;
  }

  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const formatFirebaseDate = (value: unknown, options?: Intl.DateTimeFormatOptions): string => {
  const date = parseFirebaseDate(value);
  return date.toLocaleDateString('en-US', options || {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
};

export const formatFirebaseDateTime = (value: unknown): string => {
  const date = parseFirebaseDate(value);
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

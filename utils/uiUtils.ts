/**
 * UI Utility Functions
 * Centralized functions for common UI operations
 */

const parseTimestamp = (value: unknown): Date | null => {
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

  const parsed = new Date(String(value ?? ''));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

// Format currency
export const formatCurrency = (amount: number, currency: string = 'USD'): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount);
};

// Format date - handles Firebase Timestamp, Date objects, and strings
export const formatDate = (date: Date | string | unknown): string => {
  const parsed = parseTimestamp(date);
  if (!parsed) return 'Invalid Date';
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
};

// Format date with time - handles Firebase Timestamp, Date objects, and strings
export const formatDateTime = (date: Date | string | unknown): string => {
  const parsed = parseTimestamp(date);
  if (!parsed) return 'Invalid Date';
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

// Legacy export for compatibility
export { parseTimestamp };

// Truncate text
export const truncateText = (text: string, maxLength: number = 50): string => {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
};

// Generate avatar initials
export const getAvatarInitials = (name: string): string => {
  if (!name) return 'U';
  const names = name.split(' ');
  let initials = names[0].substring(0, 1).toUpperCase();
  
  if (names.length > 1) {
    initials += names[names.length - 1].substring(0, 1).toUpperCase();
  }
  
  return initials;
};

// Get status badge class
export const getStatusBadgeClass = (status: string): string => {
  switch (status.toLowerCase()) {
    case 'active':
    case 'completed':
    case 'done':
      return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
    case 'pending':
    case 'in progress':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400';
    case 'cancelled':
    case 'error':
      return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400';
    case 'draft':
      return 'bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-300';
    default:
      return 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-400';
  }
};

// Get priority badge class
export const getPriorityBadgeClass = (priority: string): string => {
  switch (priority.toLowerCase()) {
    case 'high':
      return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400';
    case 'medium':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400';
    case 'low':
      return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
    default:
      return 'bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-300';
  }
};

// Get chart color based on index
export const getChartColor = (index: number): string => {
  const colors = [
    '#4f46e5', // indigo-600
    '#818cf8', // indigo-400
    '#c7d2fe', // indigo-300
    '#60a5fa', // blue-400
    '#34d399', // emerald-400
    '#fbbf24', // amber-400
    '#f87171', // red-400
  ];
  return colors[index % colors.length];
};

// Debounce function for search inputs
export const debounce = <T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void => {
  let timeout: ReturnType<typeof setTimeout> | null = null;
  return (...args: Parameters<T>) => {
    if (timeout) {
      clearTimeout(timeout);
    }
    timeout = setTimeout(() => func(...args), wait);
  };
};

// Capitalize first letter
export const capitalizeFirstLetter = (string: string): string => {
  return string.charAt(0).toUpperCase() + string.slice(1);
};

// Format percentage
export const formatPercentage = (value: number): string => {
  return `${value.toFixed(1)}%`;
};

// Get trend indicator
export const getTrendIndicator = (value: number): { icon: string; color: string } => {
  if (value > 0) {
    return { icon: '↑', color: 'text-green-600 dark:text-green-400' };
  } else if (value < 0) {
    return { icon: '↓', color: 'text-red-600 dark:text-red-400' };
  } else {
    return { icon: '→', color: 'text-slate-600 dark:text-slate-400' };
  }
};
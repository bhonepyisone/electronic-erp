// Firestore Service Layer Index
// Central export point for all Firestore services

export * from './chat.service';
export * from './meta.service';
export * from './tiktok.service';
export * from './core.service';
export * from './product.service';
export * from './public.service';
export * from './user.service';
export * from './sales.service';
export * from './customer.service';
export * from './task.service';
export * from './expense.service';
export * from './inventory.service';
export * from './notification.service';
export * from './marketplace.service';
export * from './history.service';
export * from './system-log.service';
export * from './payroll.service';

// Re-export with friendly names
export { subscribeToProducts } from './product.service';
export { subscribeToPublicProducts } from './public.service';
export { subscribeToSales } from './sales.service';
export { subscribeToCustomers } from './customer.service';
export { subscribeToUsers } from './user.service';
export { subscribeToInventoryLogs } from './inventory.service';
export { subscribeToTasks } from './task.service';
export { subscribeToExpenses } from './expense.service';
export { subscribeToNotifications } from './notification.service';
export { subscribeToHistoryLogs } from './history.service';
export { subscribeToSystemLogs } from './system-log.service';
export { subscribeToPayrolls } from './payroll.service';
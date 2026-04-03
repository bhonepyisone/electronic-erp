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
export * from './fixed-asset.service';
export * from './financial-snapshot.service';
export * from './inventory.service';
export * from './notification.service';
export * from './marketplace.service';
export * from './history.service';
export * from './system-log.service';
export * from './payroll.service';
export * from './workforce.service';
export * from './commerce-support.service';

// Re-export with friendly names
export { subscribeToProducts } from './product.service';
export { subscribeToPublicProducts } from './public.service';
export { subscribeToSales } from './sales.service';
export { subscribeToCustomers } from './customer.service';
export { subscribeToUsers } from './user.service';
export { subscribeToInventoryLogs } from './inventory.service';
export { subscribeToTasks } from './task.service';
export { subscribeToExpenses } from './expense.service';
export { subscribeToFixedAssets, subscribeToDepreciationEntries } from './fixed-asset.service';
export { subscribeToFinancialSnapshots } from './financial-snapshot.service';
export { subscribeToNotifications } from './notification.service';
export { subscribeToHistoryLogs } from './history.service';
export { subscribeToSystemLogs } from './system-log.service';
export { subscribeToPayrolls } from './payroll.service';
export {
  subscribeToAppointments,
  subscribeToBankAccounts,
  subscribeToBankReconciliations,
  subscribeToTrainingCourses,
  subscribeToUserTrainings,
  subscribeToPerformanceEvaluations,
  subscribeToTimeEntries,
  subscribeToLeaveRequests,
  subscribeToSkills,
  subscribeToUserSkills,
  subscribeToSkillAssessments,
} from './workforce.service';
export { subscribeToGiftCards, subscribeToLayawayOrders, subscribeToPreOrders } from './commerce-support.service';

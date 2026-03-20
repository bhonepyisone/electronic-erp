import { v4 as uuidv4 } from 'uuid';

// Centralized unique ID generator for all entities
export class IdGenerator {
  private static counters: Map<string, number> = new Map();
  
  // Generate entity-specific IDs with meaningful prefixes
  static generateId(entityType: string, prefix?: string): string {
    const basePrefix = prefix || this.getEntityPrefix(entityType);
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 1000);
    
    return `${basePrefix}-${timestamp}${random}`;
  }
  
  // Generate UUID-based IDs for entities that need globally unique identifiers
  static generateUUID(prefix?: string): string {
    const uuid = uuidv4();
    return prefix ? `${prefix}-${uuid}` : uuid;
  }
  
  // Generate sequential IDs for entities that need ordered identification
  static generateSequentialId(entityType: string, prefix?: string): string {
    const basePrefix = prefix || this.getEntityPrefix(entityType);
    const counter = this.counters.get(entityType) || 0;
    this.counters.set(entityType, counter + 1);
    
    return `${basePrefix}-${counter.toString().padStart(6, '0')}`;
  }
  
  // Generate human-readable IDs based on entity properties
  static generateReadableId(entityType: string, properties: Record<string, string>, prefix?: string): string {
    const basePrefix = prefix || this.getEntityPrefix(entityType);
    const timestamp = Date.now().toString().slice(-6); // Last 6 digits of timestamp
    
    // Create a readable identifier from entity properties
    const propertyKeys = Object.keys(properties);
    const identifierParts = propertyKeys.slice(0, 2).map(key => {
      const value = properties[key];
      return value ? value.substring(0, 3).toUpperCase() : 'XXX';
    });
    
    // Pad with default values if not enough properties
    while (identifierParts.length < 2) {
      identifierParts.push('XXX');
    }
    
    return `${basePrefix}-${identifierParts.join('-')}-${timestamp}`;
  }
  
  // Entity-specific prefix mapping
  private static getEntityPrefix(entityType: string): string {
    const prefixMap: Record<string, string> = {
      'product': 'PROD',
      'variant': 'VAR',
      'customer': 'CUST',
      'user': 'USER',
      'branch': 'BR',
      'sale': 'SALE',
      'expense': 'EXP',
      'task': 'TASK',
      'inventoryLog': 'INV',
      'historyLog': 'HL',
      'notification': 'NOTIF',
      'purchaseOrder': 'PO',
      'supplier': 'SUPP',
      'category': 'CAT',
      'appointment': 'APT',
      'giftCard': 'GC',
      'layaway': 'LWY',
      'subscription': 'SUB',
      'training': 'TRN',
      'performance': 'PERF',
      'payroll': 'PAY',
      'budget': 'BUD',
      'dashboard': 'DB',
      'printQueue': 'PQ'
    };
    
    return prefixMap[entityType] || entityType.toUpperCase().substring(0, 4);
  }
  
  // Reset counters (useful for testing)
  static resetCounters(): void {
    this.counters.clear();
  }
  
  // Validate ID format
  static validateId(id: string, expectedPrefix?: string): boolean {
    if (!id || typeof id !== 'string') return false;
    
    // Check if it's a UUID-based ID
    if (id.includes('-') && id.length > 20) {
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      return uuidRegex.test(id.split('-').pop() || '');
    }
    
    // Check timestamp-based ID format
    const parts = id.split('-');
    if (parts.length < 2) return false;
    
    // Check prefix if specified
    if (expectedPrefix && !id.startsWith(expectedPrefix)) return false;
    
    // Check if the last part contains timestamp and random components
    const lastPart = parts[parts.length - 1];
    return /^\d+$/.test(lastPart) && lastPart.length >= 10;
  }
}

// Convenience functions for common entity types
export const generateProductId = (brand: string, category: string): string => {
  return IdGenerator.generateReadableId('product', { brand, category }, 'PROD');
};

export const generateCustomerId = (name: string, email: string): string => {
  return IdGenerator.generateReadableId('customer', { name, email }, 'CUST');
};

export const generateUserId = (name: string, role: string): string => {
  return IdGenerator.generateReadableId('user', { name, role }, 'USER');
};

export const generateBranchId = (name: string): string => {
  return IdGenerator.generateReadableId('branch', { name }, 'BR');
};

export const generateSaleId = (): string => {
  return IdGenerator.generateId('sale', 'SALE');
};

export const generateExpenseId = (): string => {
  return IdGenerator.generateId('expense', 'EXP');
};

export const generateTaskId = (): string => {
  return IdGenerator.generateId('task', 'TASK');
};

export const generateInventoryLogId = (): string => {
  return IdGenerator.generateId('inventoryLog', 'INV');
};

export const generateHistoryLogId = (): string => {
  return IdGenerator.generateId('historyLog', 'HL');
};

export const generateNotificationId = (): string => {
  return IdGenerator.generateId('notification', 'NOTIF');
};

export const generatePurchaseOrderId = (supplier: string): string => {
  return IdGenerator.generateReadableId('purchaseOrder', { supplier }, 'PO');
};

export const generateSupplierId = (name: string): string => {
  return IdGenerator.generateReadableId('supplier', { name }, 'SUPP');
};

export const generateCategoryId = (name: string): string => {
  return IdGenerator.generateReadableId('category', { name }, 'CAT');
};

export const generateAppointmentId = (): string => {
  return IdGenerator.generateId('appointment', 'APT');
};

export const generateGiftCardId = (): string => {
  return IdGenerator.generateId('giftCard', 'GC');
};

export const generateLayawayId = (): string => {
  return IdGenerator.generateId('layaway', 'LWY');
};

export const generatePreOrderPaymentId = (): string => {
  return IdGenerator.generateId('preOrderPayment', 'PAY');
};

export const generateSubscriptionId = (): string => {
  return IdGenerator.generateId('subscription', 'SUB');
};

export const generateTrainingId = (title: string): string => {
  return IdGenerator.generateReadableId('training', { title }, 'TRN');
};

export const generatePerformanceId = (title: string): string => {
  return IdGenerator.generateReadableId('performance', { title }, 'PERF');
};

export const generatePayrollId = (userId: string): string => {
  return IdGenerator.generateReadableId('payroll', { userId }, 'PAY');
};

export const generateBudgetId = (name: string): string => {
  return IdGenerator.generateReadableId('budget', { name }, 'BUD');
};

export const generateDashboardId = (): string => {
  return IdGenerator.generateId('dashboard', 'DB');
};

export const generatePrintQueueId = (): string => {
  return IdGenerator.generateUUID('PQ');
};

export const generateWarehouseLayoutId = (): string => {
  return IdGenerator.generateId('warehouseLayout', 'WH');
};

export const generateZoneId = (): string => {
  return IdGenerator.generateId('zone', 'Z');
};

export const generatePickListId = (): string => {
  return IdGenerator.generateId('pickList', 'PL');
};

export const generateQualityCheckId = (): string => {
  return IdGenerator.generateId('qualityCheck', 'QC');
};

export const generateQuickSaleTemplateId = (): string => {
  return IdGenerator.generateId('quickSaleTemplate', 'QST');
};

export const generateLayawayPaymentId = (): string => {
  return IdGenerator.generateId('layawayPayment', 'LPAY');
};

export const generateTransactionId = (): string => {
  return IdGenerator.generateId('transaction', 'TXN');
};

export const generateBankAccountId = (): string => {
  return IdGenerator.generateId('bankAccount', 'BA');
};

export const generateBankReconciliationId = (): string => {
  return IdGenerator.generateId('bankReconciliation', 'BR');
};

export const generateTrainingCourseId = (title: string): string => {
  return IdGenerator.generateReadableId('trainingCourse', { title }, 'TC');
};

export const generateUserTrainingId = (userId: string, courseId: string): string => {
  return IdGenerator.generateReadableId('userTraining', { userId, courseId }, 'UT');
};

export const generatePerformanceEvaluationId = (userId: string): string => {
  return IdGenerator.generateReadableId('performanceEvaluation', { userId }, 'PE');
};

export const generateTimeAttendanceId = (userId: string): string => {
  return IdGenerator.generateReadableId('timeAttendance', { userId }, 'TE');
};

export const generateLeaveRequestId = (): string => {
  return IdGenerator.generateId('leaveRequest', 'LR');
};

export const generateSkillAssessmentId = (userId: string, skill: string): string => {
  return IdGenerator.generateReadableId('skillAssessment', { userId, skill }, 'SK');
};

export const generateUserSkillId = (userId: string, skill: string): string => {
  return IdGenerator.generateReadableId('userSkill', { userId, skill }, 'US');
};

export const generateSkillDevelopmentId = (userId: string, skill: string): string => {
  return IdGenerator.generateReadableId('skillDevelopment', { userId, skill }, 'SA');
};

export const generateSubscriptionPaymentId = (): string => {
  return IdGenerator.generateId('subscriptionPayment', 'SPAY');
};

// Export the main generator class
export default IdGenerator;
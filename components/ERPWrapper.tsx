import React, { useState, useEffect, Suspense, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import Sidebar from './Sidebar';
import { useAppStore } from '../hooks/useAppStore';
import type { AppStore, Product, ProductVariant, ViewType, User } from '../types';
import { auth } from '../firebase';
import { onAuthStateChanged } from 'firebase/auth';

import { Icon } from './icons';
import { setupGlobalErrorHandlers } from '../utils/errorTracking';
import { applyTheme, loadThemePreference } from '../utils/themeUtils';
import { Toaster } from 'react-hot-toast';
import { fetchProductsOnce, subscribeToProducts } from '../services/firestore/product.service';
import { subscribeToSales, fetchSalesOnce } from '../services/firestore/sales.service';
import { subscribeToCustomers } from '../services/firestore/customer.service';
import { subscribeToUsers } from '../services/firestore/user.service';
import { normalizeUserRole } from '../utils/roleUtils';
import { subscribeToInventoryLogs } from '../services/firestore/inventory.service';
import { subscribeToTasks } from '../services/firestore/task.service';
import { subscribeToExpenses } from '../services/firestore/expense.service';
import { subscribeToFixedAssets, subscribeToDepreciationEntries } from '../services/firestore/fixed-asset.service';
import { subscribeToFinancialSnapshots } from '../services/firestore/financial-snapshot.service';
import { subscribeToNotifications } from '../services/firestore/notification.service';
import { subscribeToPublicProducts } from '../services/firestore/public.service';
import { subscribeToPayrolls } from '../services/firestore/payroll.service';
import {
  subscribeToAppointments,
  subscribeToBankAccounts,
  subscribeToBankReconciliations,
  subscribeToLeaveRequests,
  subscribeToPerformanceEvaluations,
  subscribeToSkillAssessments,
  subscribeToSkills,
  subscribeToTimeEntries,
  subscribeToTrainingCourses,
  subscribeToUserSkills,
  subscribeToUserTrainings,
} from '../services/firestore/workforce.service';
import { subscribeToGiftCards, subscribeToLayawayOrders, subscribeToPreOrders } from '../services/firestore/commerce-support.service';
import { initializeMarketplacesForRole } from '../services/firestore/marketplace.service';
import { getUserById } from '../services/firestore/user.service';
import { useCustomAlerts } from '../hooks/useCustomAlerts';
import UniversalLoader from './UniversalLoader';

const loadDashboard = () => import('./Dashboard');
const loadInventory = () => import('./Inventory');
const loadPOS = () => import('./POS');
const loadFinancials = () => import('./Financials');
const loadCRM = () => import('./CRM');
const loadSettings = () => import('./Settings');
const loadTask = () => import('./Task');
const loadAftersales = () => import('./Aftersales');
const loadCredit = () => import('./Credit');
const loadTrack = () => import('./Track');
const loadTaxReporting = () => import('./TaxReporting');
const loadDM = () => import('./DM');
const loadUserManagement = () => import('./UserManagement');
const loadAuditLog = () => import('./AuditLog');
const loadStockControl = () => import('./StockControl');
const loadHRM = () => import('./HRM');
const loadChat = () => import('./Chat');
const loadAIAssistant = () => import('./AIAssistant');
const loadInvoiceRecords = () => import('./InvoiceRecords');

const Dashboard = React.lazy(loadDashboard);
const Inventory = React.lazy(loadInventory);
const POS = React.lazy(loadPOS);
const Financials = React.lazy(loadFinancials);
const CRM = React.lazy(loadCRM);
const Settings = React.lazy(loadSettings);
const Task = React.lazy(loadTask);
const Aftersales = React.lazy(loadAftersales);
const Credit = React.lazy(loadCredit);
const Track = React.lazy(loadTrack);
const TaxReporting = React.lazy(loadTaxReporting);
const DM = React.lazy(loadDM);
const UserManagement = React.lazy(loadUserManagement);
const AuditLog = React.lazy(loadAuditLog);
const StockControl = React.lazy(loadStockControl);
const HRM = React.lazy(loadHRM);
const Chat = React.lazy(loadChat);
const AIAssistant = React.lazy(loadAIAssistant);
const InvoiceRecords = React.lazy(loadInvoiceRecords);

const viewPrefetchers: Partial<Record<ViewType, () => Promise<unknown>>> = {
  dashboard: loadDashboard,
  inventory: loadInventory,
  pos: loadPOS,
  financials: loadFinancials,
  crm: loadCRM,
  settings: loadSettings,
  task: loadTask,
  aftersales: loadAftersales,
  credit: loadCredit,
  track: loadTrack,
  taxReporting: loadTaxReporting,
  dm: loadDM,
  userManagement: loadUserManagement,
  audit: loadAuditLog,
  stockControl: loadStockControl,
  hrm: loadHRM,
  chat: loadChat,
};

const warmViews = (views: ViewType[]) => {
  views.forEach((view) => {
    const prefetch = viewPrefetchers[view];
    if (!prefetch) {
      return;
    }

    void prefetch().catch((error) => {
      console.error(`Failed to prefetch ${view} view`, error);
    });
  });
};

const LoadingSpinner: React.FC = () => (
  <div className="flex items-center justify-center h-full w-full min-h-[400px]">
    <UniversalLoader size="lg" label="Loading..." />
  </div>
);

const normalizeTimestamp = (value: unknown): Date => {
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: unknown }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate();
  }

  if (value instanceof Date) {
    return value;
  }

  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  return new Date();
};

const normalizeOptionalTimestamp = (value: unknown): Date | undefined => {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }

  return normalizeTimestamp(value);
};

const PRODUCT_CACHE_PREFIX = 'erp_products_cache_v2';
const PRODUCT_CACHE_TTL_MS = 15 * 60 * 1000;
const PRODUCT_CACHE_DB_NAME = 'erp-product-cache-db';
const PRODUCT_CACHE_STORE_NAME = 'product-cache';

const getProductCacheKey = (userId: string, branchId: string) =>
  `${PRODUCT_CACHE_PREFIX}:${userId}:${branchId || 'all'}`;

const openProductCacheDb = (): Promise<IDBDatabase | null> => {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    const request = window.indexedDB.open(PRODUCT_CACHE_DB_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PRODUCT_CACHE_STORE_NAME)) {
        db.createObjectStore(PRODUCT_CACHE_STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      console.warn('Failed to open product cache database:', request.error);
      resolve(null);
    };
  });
};

const compactVariantForCache = (variant: ProductVariant): ProductVariant => ({
  id: variant.id,
  productId: variant.productId,
  name: variant.name,
  productStatus: variant.productStatus,
  sku: variant.sku,
  barcode: variant.barcode,
  trackSerials: variant.trackSerials,
  condition: variant.condition,
  batteryCondition: variant.batteryCondition,
  costPrice: variant.costPrice,
  salePrice: variant.salePrice,
  wholesalePrice: variant.wholesalePrice,
  ecommercePrice: variant.ecommercePrice,
  quantity: variant.quantity,
  branchStock: variant.branchStock,
  reorderPoint: variant.reorderPoint,
  safetyStock: variant.safetyStock,
  maxStock: variant.maxStock,
  leadTimeInDays: variant.leadTimeInDays,
  avgDailyUsage: variant.avgDailyUsage,
  jitEnabled: variant.jitEnabled,
  lastRestockDate: variant.lastRestockDate,
  supplierLeadTime: variant.supplierLeadTime,
  retailPrice: variant.retailPrice || variant.salePrice,
  qty: variant.qty,
  individualItems: variant.individualItems,
  availableItems: variant.availableItems,
  soldItems: variant.soldItems,
  // Keep deprecated spec fields for backward compatibility with label printing
  processor: variant.processor,
  cores: variant.cores,
  ramSlot1: variant.ramSlot1,
  ramSlot2: variant.ramSlot2,
  ramSlot3: variant.ramSlot3,
  ramSlot4: variant.ramSlot4,
  storage: variant.storage,
  storageUpgrade: variant.storageUpgrade,
  graphicsGpu: variant.graphicsGpu,
  resolution: variant.resolution,
  touchscreen: variant.touchscreen,
  webcam: variant.webcam,
  backlitKb: variant.backlitKb,
  fingerprint: variant.fingerprint,
  wifiStandard: variant.wifiStandard,
  portType: variant.portType,
  simNetwork: variant.simNetwork,
  batteryHealth: variant.batteryHealth,
  batteryCycles: variant.batteryCycles,
  designCapacity: variant.designCapacity,
  fullChargeCap: variant.fullChargeCap,
  os: variant.os,
  keyboardTest: variant.keyboardTest,
  displayTest: variant.displayTest,
  portsTest: variant.portsTest,
  speakerTest: variant.speakerTest,
  micTest: variant.micTest,
  cameraTest: variant.cameraTest,
  bodyAPhoto: variant.bodyAPhoto,
  bodyBPhoto: variant.bodyBPhoto,
  bodyCPhoto: variant.bodyCPhoto,
  bodyDPhoto: variant.bodyDPhoto,
  warranty: variant.warranty,
  notes: variant.notes,
  serialNumber: variant.serialNumber,
  rfidTag: variant.rfidTag,
  batchNumber: variant.batchNumber,
  expiryDate: variant.expiryDate,
});

const compactProductForCache = (product: Product): Product => ({
  id: product.id,
  name: product.name,
  brand: product.brand,
  model: product.model,
  category: product.category,
  supplier: product.supplier,
  description: product.description || '',
  specs: product.specs,
  remark: product.remark,
  images: Array.isArray(product.images) ? product.images.slice(0, 1) : [],
  variants: (product.variants || []).map(compactVariantForCache),
  marketingContent: product.marketingContent,
  salesType: product.salesType,
  marketplaceTargets: product.marketplaceTargets,
  condition: product.condition,
  productStatus: product.productStatus,
  createdAt: product.createdAt,
  isNewlyAdded: product.isNewlyAdded,
  live: product.live,
  marketplaceStatus: product.marketplaceStatus,
  batteryCondition: product.batteryCondition,
  canUpgradeRAM: product.canUpgradeRAM,
  canUpgradeSSD: product.canUpgradeSSD,
  archived: product.archived,
  date: product.date,
  customerId: product.customerId,
});

const readIndexedDbCachedProducts = async (userId: string, branchId: string): Promise<Product[] | null> => {
  const db = await openProductCacheDb();
  if (!db) {
    return null;
  }

  return new Promise((resolve) => {
    try {
      const transaction = db.transaction(PRODUCT_CACHE_STORE_NAME, 'readonly');
      const store = transaction.objectStore(PRODUCT_CACHE_STORE_NAME);
      const request = store.get(getProductCacheKey(userId, branchId));

      request.onsuccess = () => {
        const parsed = request.result as { timestamp?: number; products?: Product[] } | undefined;
        if (!parsed?.timestamp || !Array.isArray(parsed.products)) {
          resolve(null);
          return;
        }

        if (Date.now() - parsed.timestamp > PRODUCT_CACHE_TTL_MS) {
          resolve(null);
          return;
        }

        resolve(parsed.products);
      };

      request.onerror = () => {
        console.warn('Failed to read IndexedDB cached products:', request.error);
        resolve(null);
      };

      transaction.oncomplete = () => db.close();
      transaction.onerror = () => db.close();
      transaction.onabort = () => db.close();
    } catch (error) {
      db.close();
      console.warn('Failed to read IndexedDB cached products:', error);
      resolve(null);
    }
  });
};

const writeIndexedDbCachedProducts = async (userId: string, branchId: string, products: Product[]) => {
  const db = await openProductCacheDb();
  if (!db) {
    return;
  }

  const payload = {
    timestamp: Date.now(),
    products: products.map(compactProductForCache)
  };

  await new Promise<void>((resolve) => {
    try {
      const transaction = db.transaction(PRODUCT_CACHE_STORE_NAME, 'readwrite');
      const store = transaction.objectStore(PRODUCT_CACHE_STORE_NAME);
      store.put(payload, getProductCacheKey(userId, branchId));
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => {
        console.warn('Failed to write IndexedDB cached products:', transaction.error);
        db.close();
        resolve();
      };
      transaction.onabort = () => {
        db.close();
        resolve();
      };
    } catch (error) {
      console.warn('Failed to write IndexedDB cached products:', error);
      db.close();
      resolve();
    }
  });
};

const SidebarContainer = React.memo((props: Omit<React.ComponentProps<typeof Sidebar>, 'store'>) => {
  const sidebarStore = useAppStore(useShallow((state: AppStore) => ({
    currentUser: state.currentUser,
    branches: state.branches,
    currentBranchId: state.currentBranchId,
    setCurrentBranch: state.setCurrentBranch,
    logout: state.logout,
    companyInfo: state.companyInfo,
    notifications: state.notifications,
  } as Partial<AppStore>)));

  return <Sidebar {...props} store={sidebarStore as AppStore} />;
});

const DashboardContainer = React.memo(({ setCurrentView }: { setCurrentView: React.Dispatch<React.SetStateAction<ViewType>> }) => {
  const dashboardStore = useAppStore(useShallow((state: AppStore) => ({
    products: state.products,
    sales: state.sales,
    tasks: state.tasks,
    appSettings: state.appSettings,
    currentUser: state.currentUser,
    currentBranchId: state.currentBranchId,
    users: state.users,
    customers: state.customers,
  } as Partial<AppStore>)));

  return <Dashboard store={dashboardStore as AppStore} setCurrentView={setCurrentView} />;
});

const InventoryContainer = React.memo(() => {
  const inventoryStore = useAppStore(useShallow((state: AppStore) => ({
    products: state.products,
    productsSyncStatus: state.productsSyncStatus,
    sales: state.sales,
    addProduct: state.addProduct,
    updateProducts: state.updateProducts,
    deleteProducts: state.deleteProducts,
    currentUser: state.currentUser,
    importProducts: state.importProducts,
    appSettings: state.appSettings,
    companyInfo: state.companyInfo,
    productCategories: state.productCategories,
    addInventoryLog: state.addInventoryLog,
    currentBranchId: state.currentBranchId,
    updateProduct: state.updateProduct,
    updateProductMarketingContent: state.updateProductMarketingContent,
    addToPrintQueue: state.addToPrintQueue,
    toggleProductLiveStatus: state.toggleProductLiveStatus,
    addPurchaseOrder: state.addPurchaseOrder,
    purchaseOrders: state.purchaseOrders,
    preOrders: state.preOrders,
    addQualityCheckpoint: state.addQualityCheckpoint,
    updateQualityCheckpoint: state.updateQualityCheckpoint,
    removeQualityCheckpoint: state.removeQualityCheckpoint,
    branches: state.branches,
    inventoryLogs: state.inventoryLogs,
    printQueue: state.printQueue,
    removeFromPrintQueue: state.removeFromPrintQueue,
    clearPrintQueue: state.clearPrintQueue,
  } as Partial<AppStore>)));

  return <Inventory store={inventoryStore as AppStore} />;
});

const POSContainer = React.memo(() => {
  const posStore = useAppStore(useShallow((state: AppStore) => ({
    products: state.products,
    processSale: state.processSale,
    processDebtPayment: state.processDebtPayment,
    addCustomer: state.addCustomer,
    customers: state.customers,
    companyInfo: state.companyInfo,
    currentUser: state.currentUser,
    users: state.users,
    appSettings: state.appSettings,
    addToCart: state.addToCart,
    cart: state.cart,
    currentCustomerId: state.currentCustomerId,
    setPosCustomer: state.setPosCustomer,
    updateCartQuantity: state.updateCartQuantity,
    updateCartItemPrice: state.updateCartItemPrice,
    clearCart: state.clearCart,
    currentBranchId: state.currentBranchId,
    branches: state.branches,
    addLoyaltyPoints: state.addLoyaltyPoints,
    giftCards: state.giftCards,
    redeemGiftCard: state.redeemGiftCard,
    sales: state.sales,
    offlineTransactions: state.offlineTransactions,
    createPreOrder: state.createPreOrder,
    addNotification: state.addNotification,
    createLayawayOrder: state.createLayawayOrder,
    addAppointment: state.addAppointment,
    applyQuickSaleTemplate: state.applyQuickSaleTemplate,
  } as Partial<AppStore>)));

  return <POS store={posStore as AppStore} />;
});

const FinancialsContainer = React.memo(() => {
  const financialStore = useAppStore(useShallow((state: AppStore) => ({
    expenses: state.expenses,
    sales: state.sales,
    inventoryLogs: state.inventoryLogs,
    bankAccounts: state.bankAccounts,
    bankReconciliations: state.bankReconciliations,
    addExpense: state.addExpense,
    companyInfo: state.companyInfo,
    expenseCategories: state.expenseCategories,
    appSettings: state.appSettings,
    users: state.users,
    currentUser: state.currentUser,
    products: state.products,
    fixedAssets: state.fixedAssets,
    depreciationEntries: state.depreciationEntries,
    financialSnapshots: state.financialSnapshots,
    addBankAccount: state.addBankAccount,
    updateBankAccount: state.updateBankAccount,
    deleteBankAccount: state.deleteBankAccount,
    addBankReconciliation: state.addBankReconciliation,
    addFixedAsset: state.addFixedAsset,
    updateFixedAsset: state.updateFixedAsset,
    deleteFixedAsset: state.deleteFixedAsset,
    upsertDepreciationEntry: state.upsertDepreciationEntry,
    deleteDepreciationEntry: state.deleteDepreciationEntry,
    addFinancialSnapshot: state.addFinancialSnapshot,
    updateFinancialSnapshot: state.updateFinancialSnapshot,
    deleteFinancialSnapshot: state.deleteFinancialSnapshot,
    addExpenseCategory: state.addExpenseCategory,
    deleteExpenseCategory: state.deleteExpenseCategory,
    updateExpense: state.updateExpense,
    deleteExpense: state.deleteExpense,
    submitExpenseForApproval: state.submitExpenseForApproval,
    approveExpense: state.approveExpense,
    rejectExpense: state.rejectExpense,
    cancelExpense: state.cancelExpense,
  } as Partial<AppStore>)));

  return <Financials store={financialStore as AppStore} />;
});

const CRMContainer = React.memo(() => {
  const crmStore = useAppStore(useShallow((state: AppStore) => ({
    customers: state.customers,
    sales: state.sales,
    addCustomer: state.addCustomer,
    updateCustomer: state.updateCustomer,
    deleteCustomer: state.deleteCustomer,
    currentUser: state.currentUser,
    appSettings: state.appSettings,
  } as Partial<AppStore>)));

  return <CRM store={crmStore as AppStore} />;
});

const SettingsContainer = React.memo(() => {
  const settingsStore = useAppStore(useShallow((state: AppStore) => ({
    appSettings: state.appSettings,
    companyInfo: state.companyInfo,
    branches: state.branches,
    currentBranchId: state.currentBranchId,
    currentUser: state.currentUser,
    updateAppSettings: state.updateAppSettings,
    loadAppSettings: state.loadAppSettings,
    loadCompanyInfo: state.loadCompanyInfo,
    updateCompanyInfo: state.updateCompanyInfo,
    addBranch: state.addBranch,
    updateBranch: state.updateBranch,
    deleteBranch: state.deleteBranch,
    updateSocialLinks: state.updateSocialLinks,
    productCategories: state.productCategories,
    addProductCategory: state.addProductCategory,
    deleteProductCategory: state.deleteProductCategory,
    expenseCategories: state.expenseCategories,
    addExpenseCategory: state.addExpenseCategory,
    deleteExpenseCategory: state.deleteExpenseCategory,
    addQualityCheckpointToSettings: state.addQualityCheckpointToSettings,
    updateQualityCheckpointInSettings: state.updateQualityCheckpointInSettings,
    removeQualityCheckpointFromSettings: state.removeQualityCheckpointFromSettings,
    updateVozzSettings: state.updateVozzSettings,
    initializeMainBranch: state.initializeMainBranch,
    users: state.users,
  } as Partial<AppStore>)));

  return <Settings store={settingsStore as AppStore} />;
});

const TaskContainer = React.memo(() => {
  const taskStore = useAppStore(useShallow((state: AppStore) => ({
    tasks: state.tasks,
    users: state.users,
    addTask: state.addTask,
    updateTask: state.updateTask,
    currentUser: state.currentUser,
  } as Partial<AppStore>)));

  return <Task store={taskStore as AppStore} />;
});

const AftersalesContainer = React.memo(() => {
  const aftersalesStore = useAppStore(useShallow((state: AppStore) => ({
    sales: state.sales,
    products: state.products,
    customers: state.customers,
    currentUser: state.currentUser,
    appSettings: state.appSettings,
    updateSaleFulfillment: state.updateSaleFulfillment,
    updateProduct: state.updateProduct,
  } as Partial<AppStore>)));

  return <Aftersales store={aftersalesStore as AppStore} />;
});

const CreditContainer = React.memo(() => {
  const creditStore = useAppStore(useShallow((state: AppStore) => ({
    customers: state.customers,
    sales: state.sales,
    appSettings: state.appSettings,
    currentUser: state.currentUser,
    users: state.users,
    processDebtPayment: state.processDebtPayment,
    addCustomerNote: state.addCustomerNote,
    updateCustomer: state.updateCustomer,
  } as Partial<AppStore>)));

  return <Credit store={creditStore as AppStore} />;
});

const TrackContainer = React.memo(() => {
  const trackStore = useAppStore(useShallow((state: AppStore) => ({
    sales: state.sales,
    customers: state.customers,
    users: state.users,
    appSettings: state.appSettings,
    companyInfo: state.companyInfo,
    updateSaleFulfillment: state.updateSaleFulfillment,
  } as Partial<AppStore>)));

  return <Track store={trackStore as AppStore} />;
});

const InvoiceRecordsContainer = React.memo(() => {
  const invoiceRecordsStore = useAppStore(useShallow((state: AppStore) => ({
    sales: state.sales,
    appSettings: state.appSettings,
    companyInfo: state.companyInfo,
  } as Partial<AppStore>)));

  return <InvoiceRecords store={invoiceRecordsStore as AppStore} />;
});

const getPrimaryBranchIdForUser = (user: User): string => user.branchId || user.branchIds?.[0] || 'MAIN';

const getInitialBranchIdForUser = (user: User): string => {
  // Start every role on a concrete branch so Inventory/POS can paint quickly.
  // Broad-scope roles can still switch to "All Branches" manually after startup.
  return getPrimaryBranchIdForUser(user);
};

const shouldForceScopedBranch = (user: User | null | undefined) =>
  !!user && (user.branchScopeType === 'branch' || user.role === 'staff' || user.role === 'manager' || user.role === 'customer');

const buildFallbackUserFromAuth = async (user: { uid: string; displayName: string | null; email: string | null; getIdTokenResult: () => Promise<{ claims: Record<string, unknown> }> }): Promise<User> => {
  try {
    const tokenResult = await user.getIdTokenResult();
    const claims = (tokenResult.claims || {}) as Record<string, unknown>;
    const claimRole = normalizeUserRole(claims.role);
    const derivedRole: User['role'] =
      claimRole
        ? claimRole
        : claims.manager === true
          ? 'manager'
          : claims.staff === true || claims.admin === true || claims.owner === true
            ? 'staff'
            : 'customer';

    return {
      id: user.uid,
      name: user.displayName || 'Unknown User',
      email: user.email || '',
      username: user.email?.split('@')[0] || user.uid,
      role: derivedRole,
      branchScopeType: derivedRole === 'staff' || derivedRole === 'manager' ? 'branch' : derivedRole === 'customer' ? undefined : 'global',
      branchIds: typeof claims.branchId === 'string' ? [claims.branchId] : [],
      branchId: typeof claims.branchId === 'string'
        ? claims.branchId
        : derivedRole === 'staff' || derivedRole === 'manager'
          ? 'MAIN'
          : undefined
    };
  } catch (tokenError) {
    console.error('💥 Error reading token claims for fallback user:', tokenError);
    return {
      id: user.uid,
      name: user.displayName || 'Unknown User',
      email: user.email || '',
      username: user.email?.split('@')[0] || user.uid,
      role: 'customer'
    };
  }
};

const ERPWrapper: React.FC = () => {
  const [, setCurrentView] = useState<ViewType>('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isPublicMode] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [checkingSuperAdmin, setCheckingSuperAdmin] = useState(true);

  const navigate = useNavigate();
  const location = useLocation();
  
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const store = useAppStore() as any;
  const subscribeToCompanyInfo = useAppStore((state) => state.subscribeToCompanyInfo);
  const subscribeToAppSettings = useAppStore((state) => state.subscribeToAppSettings);
  const currentERPView: ViewType = location.pathname.startsWith('/erp/')
    ? location.pathname.replace('/erp/', '') as ViewType
    : 'dashboard';
  const prioritizeInventoryStartup = currentERPView === 'inventory';
  const needsInventoryData = ['dashboard', 'inventory', 'financials', 'audit'].includes(currentERPView);
  const needsFinancialData = ['financials', 'taxReporting'].includes(currentERPView);
  const needsPayrollData = currentERPView === 'hrm';
  const userRole = store.currentUser?.role;
  const canReadExpenses = userRole === 'super-admin' || userRole === 'admin' || userRole === 'business-owner';
  const canReadWorkforceAdminData = userRole === 'super-admin' || userRole === 'admin' || userRole === 'business-owner';

  // Override native alert/confirm/prompt with custom modals
  useCustomAlerts();

  useEffect(() => {
    const unsubscribe = subscribeToCompanyInfo();
    return () => {
      unsubscribe();
    };
  }, [subscribeToCompanyInfo]);

  useEffect(() => {
    const unsubscribe = subscribeToAppSettings();
    return () => {
      unsubscribe();
    };
  }, [subscribeToAppSettings]);

// Initialize global error handlers on mount
  useEffect(() => {
    setupGlobalErrorHandlers();
  }, []);

  // Subscribe to branches from Firestore
  useEffect(() => {
    const unsubscribeBranches = store.subscribeToBranches();
    return () => {
      unsubscribeBranches();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Initialize MAIN branch in Firestore on first load
  useEffect(() => {
    const role = store.currentUser?.role;
    const canInitializeMainBranch = role === 'super-admin' || role === 'admin' || role === 'business-owner';
    if (canInitializeMainBranch) {
      store.initializeMainBranch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.currentUser?.role]);

   // Load theme preference from localStorage on mount
  useEffect(() => {
    const savedTheme = loadThemePreference();
    if (savedTheme && savedTheme !== store.appSettings.appearance.theme) {
      store.updateAppSettings('appearance', { theme: savedTheme });
    }
     
  }, [store.appSettings.appearance.theme]); 
  
   // Skip super admin existence check since admin has been created manually
   useEffect(() => {
    // Manually set checkingSuperAdmin to false to bypass initial setup
    setCheckingSuperAdmin(false);
     
  }, []);

  // --- Auth & Data Listeners ---
  // Note: Error handlers initialized above
  const [userFetchLoading, setUserFetchLoading] = useState(false);
  const [secondaryDataEnabled, setSecondaryDataEnabled] = useState(false);
  const [deferredCoreDataEnabled, setDeferredCoreDataEnabled] = useState(false);
  
  // Redirect to login if not authenticated - MOVED TO TOP TO MAINTAIN HOOK ORDER
  useEffect(() => {
    if (!store.currentUser && !authLoading && !userFetchLoading) {
      navigate('/login');
    }
  }, [store.currentUser, authLoading, navigate, userFetchLoading]);
  
  // Redirect customers to portal
  useEffect(() => {
    if (store.currentUser && store.currentUser.role === 'customer') {
      navigate('/portal');
    }
  }, [store.currentUser, navigate]);
  
   
  useEffect(() => {
    let isDisposed = false;
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUserFetchLoading(true);
        void (async () => {
          const appState = useAppStore.getState() as AppStore;
          const currentStoreUser = appState.currentUser?.id === user.uid ? appState.currentUser : null;
          const storeUser = currentStoreUser || appState.users.find((u: User) => u.id === user.uid);
          const provisionalUser = storeUser || await buildFallbackUserFromAuth(user);

          if (isDisposed) {
            return;
          }

          useAppStore.setState({
            currentUser: provisionalUser,
            currentBranchId: getInitialBranchIdForUser(provisionalUser)
          });
          setAuthLoading(false);
          setUserFetchLoading(false);

          let resolvedUser: User = provisionalUser;
          if (!storeUser) {
            try {
              console.log('🔍 Attempting to hydrate user from Firestore with ID:', user.uid);
              const userDoc = await getUserById(user.uid);

              if (userDoc) {
                resolvedUser = {
                  id: user.uid,
                  ...userDoc
                } as User;
              }
            } catch (error) {
              console.error('💥 Error hydrating user from Firestore:', error);
            }
          }

          if (isDisposed) {
            return;
          }

          const currentState = useAppStore.getState() as AppStore;
          const nextScopedBranchId = getInitialBranchIdForUser(resolvedUser);
          const shouldLockScopedBranch = shouldForceScopedBranch(resolvedUser);

          useAppStore.setState({
            currentUser: resolvedUser,
            currentBranchId: shouldLockScopedBranch
              ? nextScopedBranchId
              : currentState.currentBranchId || nextScopedBranchId
          });
        })();
      } else {
        useAppStore.setState({ currentUser: null });
        setUserFetchLoading(false);
        setSecondaryDataEnabled(false);
        setAuthLoading(false);
      }
    });

    return () => {
      isDisposed = true;
      unsubscribeAuth();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!store.currentUser?.id || isPublicMode) {
      setSecondaryDataEnabled(false);
      return;
    }

    setSecondaryDataEnabled(false);
    const enableTimer = window.setTimeout(() => {
      setSecondaryDataEnabled(true);
    }, 500);

    return () => {
      window.clearTimeout(enableTimer);
    };
  }, [isPublicMode, store.currentUser?.id]);

  useEffect(() => {
    if (!store.currentUser?.id || isPublicMode) {
      setDeferredCoreDataEnabled(false);
      return;
    }

    setDeferredCoreDataEnabled(false);
  }, [isPublicMode, store.currentBranchId, store.currentUser?.id]);

  useEffect(() => {
    if (!store.currentUser?.id || isPublicMode || store.productsSyncStatus !== 'ready') {
      return;
    }

    const enableTimer = window.setTimeout(() => {
      setDeferredCoreDataEnabled(true);
    }, 120);

    return () => {
      window.clearTimeout(enableTimer);
    };
  }, [isPublicMode, store.currentUser?.id, store.currentBranchId, store.productsSyncStatus]);

  useEffect(() => {
    const currentUser = store.currentUser as User | null | undefined;
    if (!currentUser || isPublicMode) {
      return;
    }

    if (!shouldForceScopedBranch(currentUser)) {
      return;
    }

    const scopedBranchId = getInitialBranchIdForUser(currentUser);
    if (store.currentBranchId === 'all' || !store.currentBranchId) {
      console.warn('Normalizing scoped user branch selection during bootstrap', {
        userId: currentUser.id,
        role: currentUser.role,
        previousBranchId: store.currentBranchId,
        nextBranchId: scopedBranchId
      });
      useAppStore.setState({ currentBranchId: scopedBranchId });
    }
  }, [isPublicMode, store.currentBranchId, store.currentUser]);

  const marketplaceInitRef = useRef(false);

  useEffect(() => {
    if (!store.currentUser?.id || store.currentUser.role === 'customer' || marketplaceInitRef.current || !deferredCoreDataEnabled) {
      return;
    }

    let isCancelled = false;
    const initTimer = window.setTimeout(() => {
      void (async () => {
        try {
          if (store.loadAppSettings) {
            await store.loadAppSettings();
          }
          if (store.loadCompanyInfo) {
            await store.loadCompanyInfo();
          }

          const success = await initializeMarketplacesForRole(store.currentUser?.role);
          if (!isCancelled && success) {
            console.log('🔥 Marketplaces initialized successfully (ERP session)');
            marketplaceInitRef.current = true;
          }
        } catch (error) {
          if (!isCancelled) {
            console.error('Error initializing marketplaces for ERP session:', error);
          }
        }
      })();
    }, 1200);

    return () => {
      isCancelled = true;
      window.clearTimeout(initTimer);
    };
  }, [deferredCoreDataEnabled, store.currentUser?.id, store.currentUser?.role]);

  useEffect(() => {
    if (!store.currentUser?.id || store.currentUser.role === 'customer' || !deferredCoreDataEnabled) {
      return;
    }

    const preferredViews: ViewType[] = ['dashboard', 'inventory', 'pos', 'financials'];
    const idleCallback = window.setTimeout(() => {
      warmViews(preferredViews);
    }, prioritizeInventoryStartup ? 4000 : 2500);

    return () => {
      window.clearTimeout(idleCallback);
    };
  }, [deferredCoreDataEnabled, prioritizeInventoryStartup, store.currentUser?.id, store.currentUser?.role]);

  useEffect(() => {
    if (!store.currentUser?.id || store.currentUser.role === 'customer') {
      return;
    }

    const prioritizedViews: ViewType[] =
      currentERPView === 'dashboard'
        ? ['inventory', 'pos']
        : currentERPView === 'inventory'
          ? ['pos']
          : currentERPView === 'pos'
            ? ['inventory']
            : ['inventory', 'pos'];

    const preloadTimer = window.setTimeout(() => {
      warmViews(prioritizedViews);
    }, 250);

    return () => {
      window.clearTimeout(preloadTimer);
    };
  }, [currentERPView, store.currentUser?.id, store.currentUser?.role]);

  useEffect(() => {
    if (!store.currentUser?.id || store.currentUser.role === 'customer' || !deferredCoreDataEnabled) {
      return;
    }

    const currentView = location.pathname.startsWith('/erp/')
      ? location.pathname.replace('/erp/', '') as ViewType
      : 'dashboard';

    const nearbyViews: Partial<Record<ViewType, ViewType[]>> = {
      dashboard: ['inventory', 'pos', 'financials'],
      inventory: ['dashboard', 'pos', 'stockControl'],
      pos: ['dashboard', 'inventory', 'crm'],
      financials: ['dashboard', 'taxReporting', 'credit'],
      crm: ['dashboard', 'pos', 'track'],
      hrm: ['dashboard', 'userManagement', 'task'],
      settings: ['dashboard', 'userManagement'],
    };

    const followupViews = nearbyViews[currentView];
    if (!followupViews?.length) {
      return;
    }

    const idleCallback = window.setTimeout(() => {
      warmViews(followupViews);
    }, prioritizeInventoryStartup ? 3200 : 1800);

    return () => {
      window.clearTimeout(idleCallback);
    };
  }, [deferredCoreDataEnabled, location.pathname, prioritizeInventoryStartup, store.currentUser?.id, store.currentUser?.role]);
  
  // Subscribe only to the always-needed collections.
  useEffect(() => {
      if (!store.currentUser && !isPublicMode && location.pathname !== '/login') {
          store.setProducts([]);
          store.setProductsSyncStatus('idle');
          store.setSales([]);
          store.setCustomers([]);
          store.setUsers([]);
          store.setTasks([]);
          store.setNotifications([]);
          store.setInventoryLogs([]);
          store.setExpenses([]);
          store.setFixedAssets([]);
          store.setDepreciationEntries([]);
          store.setFinancialSnapshots([]);
          store.setPayrolls([]);
          return;
      }

        if (isPublicMode || !store.currentUser?.id || authLoading) {
            return;
        }

        const activeUserId = store.currentUser.id;
        const activeBranchId = store.currentBranchId || getInitialBranchIdForUser(store.currentUser as User);

        console.log('🔥 Setting up core Firestore listeners for user:', activeUserId, 'branch:', activeBranchId);
        store.setProductsSyncStatus('loading');
        let didReceiveRealtimeProducts = false;
        let isDisposed = false;

        void (async () => {
          const indexedDbProducts = await readIndexedDbCachedProducts(activeUserId, activeBranchId);
          if (!isDisposed && !didReceiveRealtimeProducts && indexedDbProducts?.length) {
            console.log(`Hydrated ${indexedDbProducts.length} IndexedDB cached products for initial paint (branch: ${activeBranchId})`);
            store.setProducts(indexedDbProducts);
          }

          try {
            const bootstrapProducts = await fetchProductsOnce(activeBranchId, 'createdAt', 'desc');
            if (!isDisposed && !didReceiveRealtimeProducts) {
              console.log(`Bootstrapped ${bootstrapProducts.length} products before realtime listener settled (branch: ${activeBranchId})`);
              store.setProducts(bootstrapProducts);
              void writeIndexedDbCachedProducts(activeUserId, activeBranchId, bootstrapProducts);
            }
          } catch (error) {
            console.error('Initial product bootstrap failed:', error);
        }
      })();

        // Subscribe to products with branch filtering
        const unsubProducts = subscribeToProducts(
          (items) => {
            didReceiveRealtimeProducts = true;
            console.log(`Loaded ${items.length} products from Firestore (branch: ${activeBranchId})`);
            store.setProducts(items);
            void writeIndexedDbCachedProducts(activeUserId, activeBranchId, items);
          },
          (err) => {
            console.error("Products Sync Error", err);
          store.setProductsSyncStatus('error');
          if (err.message.includes('permission-denied')) {
              console.warn('Insufficient permissions to read products. Please contact your administrator.');
              // Keep empty products array to show no products available
              store.setProducts([]);
          }
          },
          'createdAt',
          'desc',
          activeBranchId
        );

      return () => {
          isDisposed = true;
          console.log('🧹 Cleaning up core Firestore listeners for user:', store.currentUser?.id);
          unsubProducts();
      };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, isPublicMode, location.pathname, store.currentBranchId, store.currentUser]);

  useEffect(() => {
    if (!store.currentUser?.id || isPublicMode || !deferredCoreDataEnabled) {
      store.setUsers([]);
      return;
    }

    const unsubUsers = subscribeToUsers(
      (items) => {
        const activeUsers = items.filter(user => user.status !== 'Deleted');
        store.setUsers(activeUsers);

        const refreshedCurrentUser = activeUsers.find(user => user.id === store.currentUser?.id);
        if (refreshedCurrentUser) {
          const currentState = useAppStore.getState() as AppStore;
          const nextScopedBranchId = getInitialBranchIdForUser(refreshedCurrentUser);
          const shouldLockScopedBranch = shouldForceScopedBranch(refreshedCurrentUser);

          useAppStore.setState({
            currentUser: refreshedCurrentUser,
            currentBranchId: shouldLockScopedBranch
              ? nextScopedBranchId
              : currentState.currentBranchId || nextScopedBranchId
          });
        }
      },
      (err) => {
        console.error("Users Sync Error", err);
        if (err.message.includes('permission-denied')) {
          console.warn('Insufficient permissions to read users. Please contact your administrator.');
          if (location.pathname !== '/login') {
            store.setUsers([]);
          }
        }
      }
    );

    return () => {
      unsubUsers();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deferredCoreDataEnabled, isPublicMode, location.pathname, store.currentUser?.id]);

  useEffect(() => {
    if (!store.currentUser?.id || isPublicMode || !deferredCoreDataEnabled) {
      store.setSales([]);
      store.setCustomers([]);
      store.setTasks([]);
      store.setNotifications([]);
      return;
    }

    let didReceiveRealtimeSales = false;

    // Bootstrap sales data before realtime listener settles (same pattern as products)
    void (async () => {
      try {
        const bootstrapSales = await fetchSalesOnce('date', 'desc', store.currentBranchId);
        if (!didReceiveRealtimeSales && bootstrapSales.length > 0) {
          const processedItems = bootstrapSales.map(item => ({
            ...item,
            date: item.date instanceof Date ? item.date : (item.date as any)?.toDate ? (item.date as any).toDate() : item.date || new Date()
          }));
          console.log('📦 Bootstrapped', processedItems.length, 'sales before realtime listener settled');
          store.setSales(processedItems);
        }
      } catch (error) {
        console.error('Initial sales bootstrap failed:', error);
      }
    })();

    const unsubSales = subscribeToSales(
      (items) => {
        didReceiveRealtimeSales = true;
        const processedItems = items.map(item => ({
          ...item,
          date: item.date instanceof Date ? item.date : (item.date as any)?.toDate ? (item.date as any).toDate() : item.date || new Date()
        }));
        console.log('🔔 Sales updated:', processedItems.length, 'items received');
        console.log('Current branch ID:', store.currentBranchId);
        if (processedItems.length > 0) {
          console.log('Sample sale:', {
            id: processedItems[0].id,
            date: processedItems[0].date,
            customerName: processedItems[0].customerName,
            totalAmount: processedItems[0].totalAmount,
            branchId: processedItems[0].branchId
          });
        }
        store.setSales(processedItems);
      },
      (err) => {
        console.error("Sales Sync Error", err);
        if (err.message.includes('permission-denied')) {
            console.warn('Insufficient permissions to read sales. Please contact your administrator.');
            store.setSales([]);
        }
      },
      'date',
      'desc',
      store.currentBranchId
    );

    const unsubCustomers = subscribeToCustomers(
      (items) => {
        store.setCustomers(items);
      },
      (err) => {
        console.error("Customers Sync Error", err);
        if (err.message.includes('permission-denied')) {
            console.warn('Insufficient permissions to read customers. Please contact your administrator.');
            store.setCustomers([]);
        }
      },
      store.currentBranchId
    );

    const unsubTasks = subscribeToTasks(
      (items) => {
        store.setTasks(items);
      },
      (err) => {
        console.error("Tasks Sync Error", err);
        if (err.message.includes('permission-denied')) {
            console.warn('Insufficient permissions to read tasks. Please contact your administrator.');
            store.setTasks([]);
        }
      },
      'createdAt',
      'desc',
      store.currentBranchId
    );

    const unsubNotifications = subscribeToNotifications(
      (items) => {
        const normalizeTimestamp = (value: unknown): Date => {
          if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: unknown }).toDate === 'function') {
            return (value as { toDate: () => Date }).toDate();
          }
          return value instanceof Date ? value : new Date();
        };

        const processedItems = items.map(item => ({
          ...item,
          timestamp: normalizeTimestamp(item.timestamp),
          read: item.read || false
        }));
        store.setNotifications(processedItems);
      },
      (err) => {
        console.error("Notifications Sync Error", err);
        if (err.message.includes('permission-denied')) {
            console.warn('Insufficient permissions to read notifications. Please contact your administrator.');
            store.setNotifications([]);
        }
      },
      store.currentUser?.id,
      store.currentBranchId,
      undefined
    );

    return () => {
      unsubSales();
      unsubCustomers();
      unsubTasks();
      unsubNotifications();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPublicMode, deferredCoreDataEnabled, store.currentBranchId, store.currentUser?.id]);

  useEffect(() => {
    if (!store.currentUser?.id || isPublicMode || !needsInventoryData || !deferredCoreDataEnabled) {
      if (!needsInventoryData || !deferredCoreDataEnabled) {
        store.setInventoryLogs([]);
      }
      return;
    }

    const unsubInventoryLogs = subscribeToInventoryLogs(
      (items) => {
        const processedItems = items.map(item => ({
          ...item,
          date: item.date?.toDate ? item.date.toDate() : item.date || new Date()
        }));
        store.setInventoryLogs(processedItems);
      },
      (err) => {
        console.error("Inventory Logs Sync Error", err);
        if (err.message.includes('permission-denied')) {
            console.warn('Insufficient permissions to read inventory logs. Please contact your administrator.');
            store.setInventoryLogs([]);
        }
      },
      'date',
      'desc',
      store.currentBranchId
    );

    return () => {
      unsubInventoryLogs();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deferredCoreDataEnabled, isPublicMode, needsInventoryData, store.currentBranchId, store.currentUser?.id]);

  useEffect(() => {
    if (!store.currentUser?.id || isPublicMode || !needsFinancialData) {
      if (!needsFinancialData) {
        store.setExpenses([]);
        store.setFixedAssets([]);
        store.setDepreciationEntries([]);
        store.setFinancialSnapshots([]);
      }
      return;
    }

    const normalizeTimestamp = (value: unknown): Date => {
      if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: unknown }).toDate === 'function') {
        return (value as { toDate: () => Date }).toDate();
      }
      return value instanceof Date ? value : new Date();
    };

    const unsubExpenses = subscribeToExpenses(
      (items) => {
        const processedItems = items.map(item => ({
          ...item,
          date: item.date?.toDate ? item.date.toDate() : item.date || new Date()
        }));
        store.setExpenses(processedItems);
      },
      (err) => {
        console.error("Expenses Sync Error", err);
        if (err.message.includes('permission-denied')) {
            console.warn('Insufficient permissions to read expenses. Please contact your administrator.');
            store.setExpenses([]);
        }
      },
      'date',
      'desc',
      store.currentBranchId
    );

    const unsubFixedAssets = subscribeToFixedAssets(
      (items) => {
        const processedItems = items
          .map(item => ({
            ...item,
            purchaseDate: normalizeTimestamp(item.purchaseDate),
            createdAt: normalizeTimestamp(item.createdAt),
            updatedAt: normalizeTimestamp(item.updatedAt)
          }))
          .sort((a, b) => b.purchaseDate.getTime() - a.purchaseDate.getTime());

        store.setFixedAssets(processedItems);
      },
      (err) => {
        console.error("Fixed Assets Sync Error", err);
        if (err.message.includes('permission-denied')) {
            console.warn('Insufficient permissions to read fixed assets. Please contact your administrator.');
            store.setFixedAssets([]);
        }
      },
      store.currentBranchId
    );

    const unsubDepreciationEntries = subscribeToDepreciationEntries(
      (items) => {
        const processedItems = items
          .map(item => ({
            ...item,
            createdAt: normalizeTimestamp(item.createdAt)
          }))
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

        store.setDepreciationEntries(processedItems);
      },
      (err) => {
        console.error("Depreciation Entries Sync Error", err);
        if (err.message.includes('permission-denied')) {
            console.warn('Insufficient permissions to read depreciation entries. Please contact your administrator.');
            store.setDepreciationEntries([]);
        }
      },
      store.currentBranchId
    );

    const unsubFinancialSnapshots = subscribeToFinancialSnapshots(
      (items) => {
        const processedItems = items
          .map(item => ({
            ...item,
            snapshotDate: normalizeTimestamp(item.snapshotDate),
            createdAt: normalizeTimestamp(item.createdAt),
            updatedAt: normalizeTimestamp(item.updatedAt)
          }))
          .sort((a, b) => b.snapshotDate.getTime() - a.snapshotDate.getTime());

        store.setFinancialSnapshots(processedItems);
      },
      (err) => {
        console.error("Financial Snapshots Sync Error", err);
        if (err.message.includes('permission-denied')) {
            console.warn('Insufficient permissions to read financial snapshots. Please contact your administrator.');
            store.setFinancialSnapshots([]);
        }
      },
      store.currentBranchId
    );

    return () => {
      unsubExpenses();
      unsubFixedAssets();
      unsubDepreciationEntries();
      unsubFinancialSnapshots();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPublicMode, needsFinancialData, store.currentBranchId, store.currentUser?.id]);

  useEffect(() => {
    if (!store.currentUser?.id || isPublicMode || !needsPayrollData) {
      if (!needsPayrollData) {
        store.setPayrolls([]);
      }
      return;
    }

    const unsubPayrolls = subscribeToPayrolls(
      (items) => {
        store.setPayrolls(items);
      },
      (err) => {
        console.error("Payrolls Sync Error", err);
        if (err.message.includes('permission-denied')) {
            console.warn('Insufficient permissions to read payrolls. Please contact your administrator.');
            store.setPayrolls([]);
        }
      },
      store.currentBranchId
    );

    return () => {
      unsubPayrolls();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPublicMode, needsPayrollData, store.currentBranchId, store.currentUser?.id]);

  useEffect(() => {
    if (!store.currentUser?.id || isPublicMode || !secondaryDataEnabled) {
      store.setGiftCards([]);
      store.setLayawayOrders([]);
      store.setAppointments([]);
      store.setBankAccounts([]);
      store.setBankReconciliations([]);
      store.setPreOrders([]);
      store.setTrainingCourses([]);
      store.setUserTrainings([]);
      store.setPerformanceEvaluations([]);
      store.setTimeEntries([]);
      store.setLeaveRequests([]);
      store.setSkills([]);
      store.setUserSkills([]);
      store.setSkillAssessments([]);
      return;
    }

    const unsubNoop = () => {};

    if (!canReadWorkforceAdminData) {
      store.setBankAccounts([]);
      store.setBankReconciliations([]);
      store.setTrainingCourses([]);
      store.setUserTrainings([]);
      store.setPerformanceEvaluations([]);
      store.setTimeEntries([]);
      store.setLeaveRequests([]);
      store.setSkills([]);
      store.setUserSkills([]);
      store.setSkillAssessments([]);
    }

    const unsubGiftCards = subscribeToGiftCards(
      (items) => {
        const processedItems = items.map((item) => ({
          ...item,
          issuedDate: normalizeTimestamp(item.issuedDate),
          expiryDate: normalizeOptionalTimestamp(item.expiryDate),
          transactions: (item.transactions || []).map((transaction) => ({
            ...transaction,
            date: normalizeTimestamp(transaction.date),
          })),
        }));
        store.setGiftCards(processedItems);
      },
      (err) => {
        console.error('Gift Cards Sync Error', err);
        if (err.message.includes('permission-denied')) {
          store.setGiftCards([]);
        }
      },
      store.currentBranchId
    );

    const unsubLayawayOrders = subscribeToLayawayOrders(
      (items) => {
        const processedItems = items.map((item) => ({
          ...item,
          createdAt: normalizeTimestamp(item.createdAt),
          updatedAt: normalizeTimestamp(item.updatedAt),
          targetDate: normalizeOptionalTimestamp(item.targetDate),
          completedAt: normalizeOptionalTimestamp(item.completedAt),
          cancelledAt: normalizeOptionalTimestamp(item.cancelledAt),
          paymentHistory: (item.paymentHistory || []).map((payment) => ({
            ...payment,
            date: normalizeTimestamp(payment.date),
          })),
        }));
        store.setLayawayOrders(processedItems);
      },
      (err) => {
        console.error('Layaway Orders Sync Error', err);
        if (err.message.includes('permission-denied')) {
          store.setLayawayOrders([]);
        }
      },
      store.currentBranchId
    );

    const unsubAppointments = subscribeToAppointments(
      (items) => {
        const processedItems = items.map((item) => ({
          ...item,
          date: normalizeTimestamp(item.date),
          createdAt: normalizeTimestamp(item.createdAt),
          updatedAt: normalizeTimestamp(item.updatedAt),
        }));
        store.setAppointments(processedItems);
      },
      (err) => {
        console.error('Appointments Sync Error', err);
        if (err.message.includes('permission-denied')) {
          store.setAppointments([]);
        }
      },
      store.currentBranchId
    );

    const unsubBankAccounts = canReadWorkforceAdminData ? subscribeToBankAccounts(
      (items) => {
        const processedItems = items.map((item) => ({
          ...item,
          createdAt: normalizeTimestamp(item.createdAt),
          lastReconciliationDate: normalizeOptionalTimestamp(item.lastReconciliationDate),
        }));
        store.setBankAccounts(processedItems);
      },
      (err) => {
        console.error('Bank Accounts Sync Error', err);
        if (err.message.includes('permission-denied')) {
          store.setBankAccounts([]);
        }
      },
      store.currentBranchId
    ) : unsubNoop;

    const unsubBankReconciliations = canReadWorkforceAdminData ? subscribeToBankReconciliations(
      (items) => {
        const processedItems = items.map((item) => ({
          ...item,
          statementDate: normalizeTimestamp(item.statementDate),
          createdAt: normalizeTimestamp(item.createdAt),
          completedAt: normalizeOptionalTimestamp(item.completedAt),
          approvedAt: normalizeOptionalTimestamp(item.approvedAt),
          reconciledTransactions: (item.reconciledTransactions || []).map((transaction) => ({
            ...transaction,
            date: normalizeTimestamp(transaction.date),
          })),
        }));
        store.setBankReconciliations(processedItems);
      },
      (err) => {
        console.error('Bank Reconciliations Sync Error', err);
        if (err.message.includes('permission-denied')) {
          store.setBankReconciliations([]);
        }
      },
      store.currentBranchId
    ) : unsubNoop;

    const unsubPreOrders = subscribeToPreOrders(
      (items) => {
        const processedItems = items.map((item) => ({
          ...item,
          expectedDeliveryDate: normalizeOptionalTimestamp(item.expectedDeliveryDate),
          actualDeliveryDate: normalizeOptionalTimestamp(item.actualDeliveryDate),
          createdAt: normalizeTimestamp(item.createdAt),
          updatedAt: normalizeTimestamp(item.updatedAt),
          cancelledAt: normalizeOptionalTimestamp(item.cancelledAt),
          paymentHistory: (item.paymentHistory || []).map((payment) => ({
            ...payment,
            date: normalizeTimestamp(payment.date),
          })),
        }));
        store.setPreOrders(processedItems);
      },
      (err) => {
        console.error('Pre-Orders Sync Error', err);
        if (err.message.includes('permission-denied')) {
          store.setPreOrders([]);
        }
      },
      store.currentBranchId
    );

    const unsubTrainingCourses = canReadWorkforceAdminData ? subscribeToTrainingCourses(
      (items) => {
        store.setTrainingCourses(
          items.map((item) => ({
            ...item,
            createdAt: normalizeTimestamp(item.createdAt),
            updatedAt: normalizeTimestamp(item.updatedAt),
          }))
        );
      },
      (err) => {
        console.error('Training Courses Sync Error', err);
        if (err.message.includes('permission-denied')) {
          store.setTrainingCourses([]);
        }
      },
      store.currentBranchId
    ) : unsubNoop;

    const unsubUserTrainings = canReadWorkforceAdminData ? subscribeToUserTrainings(
      (items) => {
        store.setUserTrainings(
          items.map((item) => ({
            ...item,
            assignedDate: normalizeTimestamp(item.assignedDate),
            startDate: normalizeOptionalTimestamp(item.startDate),
            completionDate: normalizeOptionalTimestamp(item.completionDate),
          }))
        );
      },
      (err) => {
        console.error('User Trainings Sync Error', err);
        if (err.message.includes('permission-denied')) {
          store.setUserTrainings([]);
        }
      },
      store.currentBranchId
    ) : unsubNoop;

    const unsubPerformanceEvaluations = canReadWorkforceAdminData ? subscribeToPerformanceEvaluations(
      (items) => {
        store.setPerformanceEvaluations(
          items.map((item) => ({
            ...item,
            evaluationDate: normalizeTimestamp(item.evaluationDate),
            periodStart: normalizeTimestamp(item.periodStart),
            periodEnd: normalizeTimestamp(item.periodEnd),
            createdAt: normalizeTimestamp(item.createdAt),
            updatedAt: normalizeTimestamp(item.updatedAt),
          }))
        );
      },
      (err) => {
        console.error('Performance Evaluations Sync Error', err);
        if (err.message.includes('permission-denied')) {
          store.setPerformanceEvaluations([]);
        }
      },
      store.currentBranchId
    ) : unsubNoop;

    const unsubTimeEntries = canReadWorkforceAdminData ? subscribeToTimeEntries(
      (items) => {
        store.setTimeEntries(
          items.map((item) => ({
            ...item,
            date: normalizeTimestamp(item.date),
            clockIn: normalizeTimestamp(item.clockIn),
            clockOut: normalizeOptionalTimestamp(item.clockOut),
            breakStart: normalizeOptionalTimestamp(item.breakStart),
            breakEnd: normalizeOptionalTimestamp(item.breakEnd),
            createdAt: normalizeTimestamp(item.createdAt),
            updatedAt: normalizeTimestamp(item.updatedAt),
          }))
        );
      },
      (err) => {
        console.error('Time Entries Sync Error', err);
        if (err.message.includes('permission-denied')) {
          store.setTimeEntries([]);
        }
      },
      store.currentBranchId
    ) : unsubNoop;

    const unsubLeaveRequests = canReadWorkforceAdminData ? subscribeToLeaveRequests(
      (items) => {
        store.setLeaveRequests(
          items.map((item) => ({
            ...item,
            startDate: normalizeTimestamp(item.startDate),
            endDate: normalizeTimestamp(item.endDate),
            approvedAt: normalizeOptionalTimestamp(item.approvedAt),
            createdAt: normalizeTimestamp(item.createdAt),
            updatedAt: normalizeTimestamp(item.updatedAt),
          }))
        );
      },
      (err) => {
        console.error('Leave Requests Sync Error', err);
        if (err.message.includes('permission-denied')) {
          store.setLeaveRequests([]);
        }
      },
      store.currentBranchId
    ) : unsubNoop;

    const unsubSkills = canReadWorkforceAdminData ? subscribeToSkills(
      (items) => {
        store.setSkills(
          items.map((item) => ({
            ...item,
            createdAt: normalizeOptionalTimestamp((item as { createdAt?: unknown }).createdAt),
            updatedAt: normalizeOptionalTimestamp((item as { updatedAt?: unknown }).updatedAt),
          }))
        );
      },
      (err) => {
        console.error('Skills Sync Error', err);
        if (err.message.includes('permission-denied')) {
          store.setSkills([]);
        }
      },
      store.currentBranchId
    ) : unsubNoop;

    const unsubUserSkills = canReadWorkforceAdminData ? subscribeToUserSkills(
      (items) => {
        store.setUserSkills(
          items.map((item) => ({
            ...item,
            lastAssessed: normalizeTimestamp(item.lastAssessed),
            certificationDate: normalizeOptionalTimestamp(item.certificationDate),
            createdAt: normalizeTimestamp(item.createdAt),
            updatedAt: normalizeTimestamp(item.updatedAt),
          }))
        );
      },
      (err) => {
        console.error('User Skills Sync Error', err);
        if (err.message.includes('permission-denied')) {
          store.setUserSkills([]);
        }
      },
      store.currentBranchId
    ) : unsubNoop;

    const unsubSkillAssessments = canReadWorkforceAdminData ? subscribeToSkillAssessments(
      (items) => {
        store.setSkillAssessments(
          items.map((item) => ({
            ...item,
            date: normalizeTimestamp(item.date),
            verifiedAt: normalizeOptionalTimestamp(item.verifiedAt),
            createdAt: normalizeTimestamp(item.createdAt),
            updatedAt: normalizeTimestamp(item.updatedAt),
          }))
        );
      },
      (err) => {
        console.error('Skill Assessments Sync Error', err);
        if (err.message.includes('permission-denied')) {
          store.setSkillAssessments([]);
        }
      },
      store.currentBranchId
    ) : unsubNoop;

    return () => {
      unsubGiftCards();
      unsubLayawayOrders();
      unsubAppointments();
      unsubBankAccounts();
      unsubBankReconciliations();
      unsubPreOrders();
      unsubTrainingCourses();
      unsubUserTrainings();
      unsubPerformanceEvaluations();
      unsubTimeEntries();
      unsubLeaveRequests();
      unsubSkills();
      unsubUserSkills();
      unsubSkillAssessments();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPublicMode, secondaryDataEnabled, store.currentBranchId, store.currentUser?.id, canReadWorkforceAdminData]);

  // ALSO set up a separate listener for public mode products that anyone can read
  useEffect(() => {
    if (isPublicMode) {
      console.log('Setting up public Firestore listeners');
      
      const unsubProducts = subscribeToPublicProducts(
        (items) => {
          console.log(`Loaded ${items.length} products for public view from Firestore`);
          
          // All products in publicProducts collection are live by definition
          console.log(`Public store will show ${items.length} live products from publicProducts collection`);
          
          store.setProducts(items);
        },
        (err) => {
          console.error("Public Products Sync Error", err);
          if (err.message.includes('permission-denied')) {
              console.warn('Insufficient permissions to read public products');
              store.setProducts([]);
          }
        }
      );
      
      // Cleanup function for public listeners
      return () => {
          console.log('Cleaning up public Firestore listeners');
          unsubProducts();
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPublicMode]); // Re-run when public mode changes

  useEffect(() => {
    document.title = store.companyInfo.name;
  }, [store.companyInfo.name]);

  // Theme Logic - Always apply dark mode
  useEffect(() => {
    applyTheme('dark');
  }, []);

  // --- RENDER ---

  if (!store.currentUser && (authLoading || checkingSuperAdmin || userFetchLoading)) {
      return <div className="h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center"><LoadingSpinner /></div>;
  }


  // If not authenticated and not loading, show nothing while redirecting
  if (!store.currentUser && !authLoading) {
    return null;
  }

  const renderView = () => {
    // Check the current route to determine which component to show
    const path = location.pathname;
    
    if (path.startsWith('/erp/')) {
      const viewName = path.replace('/erp/', '') as ViewType;
      
      // Return the appropriate component based on the view name
      switch (viewName) {
        case 'dashboard':
          return <DashboardContainer setCurrentView={setCurrentView} />;
        case 'inventory':
          return <InventoryContainer />;
        case 'pos':
          return <POSContainer />;
        case 'financials':
          return <FinancialsContainer />;
        case 'taxReporting':
          return <TaxReporting store={store} />;
        case 'crm':
          return <CRMContainer />;
        case 'dm':
          return <DM store={store} />;
        case 'userManagement':
          return <UserManagement store={store} />;
        case 'settings':
          return <Settings store={store} />;
        case 'task':
          return <TaskContainer />;
        case 'aftersales':
          return <AftersalesContainer />;
        case 'audit':
          return <AuditLog store={store} />;
        case 'credit':
          return <CreditContainer />;
        case 'track':
          return <Track store={store} />;
        case 'stockControl':
          return <StockControl store={store} />;
        case 'hrm':
          return <HRM store={store} />;
        case 'chat':
          return <Chat store={store} />;
        case 'invoices':
          return <InvoiceRecordsContainer />;
        default:
          return <DashboardContainer setCurrentView={setCurrentView} />;
      }
    }
    
    return <DashboardContainer setCurrentView={setCurrentView} />;
  };

  const handleViewChange = (view: ViewType) => {
    navigate(`/erp/${view}`);
    setIsMobileSidebarOpen(false);
  };

  return (
    <div className="flex h-full bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-50 overflow-hidden transition-colors duration-200">
      <Toaster 
              position="top-right"
              toastOptions={{
                className: 'dark:text-slate-100',
                success: {
                  className: '!bg-green-900/40 !text-green-200 !border !border-green-700',
                  iconTheme: {
                    primary: '#22c55e',
                    secondary: '#14532d',
                  },
                },
                error: {
                  className: '!bg-red-900/40 !text-red-200 !border !border-red-700',
                },
              }}
            />
      {isMobileSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-20 lg:hidden backdrop-blur-sm transition-opacity"
          onClick={() => setIsMobileSidebarOpen(false)}
        />
      )}

      <SidebarContainer
        currentView={location.pathname.replace('/erp/', '') as ViewType || 'dashboard'}
        setCurrentView={handleViewChange}
        isCollapsed={isSidebarCollapsed}
        setIsCollapsed={setIsSidebarCollapsed}
        isMobileOpen={isMobileSidebarOpen}
        closeMobile={() => setIsMobileSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 h-full relative">
        <header className="lg:hidden bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 p-4 flex items-center justify-between shrink-0 z-10">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setIsMobileSidebarOpen(true)}
              className="p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg"
            >
              <Icon name="menu" size={24} />
            </button>
            <h1 className="font-bold text-lg truncate">{store.companyInfo.name}</h1>
          </div>

        </header>

        <main className="flex-1 overflow-y-auto p-4 lg:p-6 relative scroll-smooth custom-scrollbar">
           <Suspense fallback={<LoadingSpinner />}>
             {renderView()}
           </Suspense>
        </main>
        
{/* AI features have been removed */}
        <Suspense fallback={null}>
          <AIAssistant />
        </Suspense>
      </div>
    </div>
  );
};

export default ERPWrapper;

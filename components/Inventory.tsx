
import React, { Suspense, useState, useMemo, useEffect, useRef, useCallback } from 'react';
import type { AppStore, Product, ProductVariant, InventoryLog, PurchaseOrder, PurchaseOrderItem, QualityCheckpoint, PrintQueueItem } from '../types';
import { useModal } from '../hooks/useModal';
import { useModal as useEntityModal } from './modals/ModalContext';
import UniversalSegmentedTabs from './UniversalSegmentedTabs';
import ActionToolbar from './ActionToolbar';
import CompactFilterBar, { CompactFilterField, CompactFilterInput, CompactFilterSelect } from './CompactFilterBar';
import InventoryCatalogFilters, { matchesSalesTypeFilter } from './inventory/InventoryCatalogFilters';
import { Icon } from './icons';
import HoverHint from './HoverHint';
import toast from 'react-hot-toast';
import { formatCurrency as formatCurrencyNew, getCurrencyConfigFromSettings } from '../utils/currencyFormatter';
import { useBarcodeScanner } from '../hooks/useBarcodeScanner';
import LazyBarcode, { ensureBarcodeComponentLoaded, preloadBarcode } from './barcode/LazyBarcode';
import { PRODUCT_IMPORT_TEMPLATE_COLUMNS, PRODUCT_IMPORT_TEMPLATE_HEADERS } from '../utils/productImportTemplate';
import { parseFirebaseDate, formatFirebaseDate } from '../utils/dateUtils';

const ProductProfileModal = React.lazy(() => import('./ProductProfileModal'));
const PurchaseOrderModal = React.lazy(() => import('./inventory/PurchaseOrderModal'));
const LazyDemandForecastingView = React.lazy(() => import('./inventory/DemandForecastingView'));
const LazyExpirationMonitoringView = React.lazy(() => import('./inventory/InventoryAnalyticsViews').then((module) => ({ default: module.ExpirationMonitoringView })));
const LazyBatchTrackingView = React.lazy(() => import('./inventory/InventoryAnalyticsViews').then((module) => ({ default: module.BatchTrackingView })));
const LazyInventoryAgingView = React.lazy(() => import('./inventory/InventoryAnalyticsViews').then((module) => ({ default: module.InventoryAgingView })));
const LazyAuditTrailView = React.lazy(() => import('./inventory/InventoryAnalyticsViews').then((module) => ({ default: module.AuditTrailView })));
const LazyTransferHistoryView = React.lazy(() => import('./inventory/InventoryOperationsViews').then((module) => ({ default: module.TransferHistoryView })));
const LazyPurchaseOrdersView = React.lazy(() => import('./inventory/InventoryOperationsViews').then((module) => ({ default: module.PurchaseOrdersView })));
const LazyPreOrderInventoryView = React.lazy(() => import('./inventory/InventoryOperationsViews').then((module) => ({ default: module.PreOrderInventoryView })));

const INITIAL_INVENTORY_RENDER_COUNT = 20;
const LABEL_PAGE_WIDTH_MM = 210;
const LABEL_PAGE_HEIGHT_MM = 297;
const LABEL_COLUMNS = 3;
const LABEL_ROWS = 10;
const LABEL_GAP_MM = 1;
const LABEL_PAGE_PADDING_MM = 2;
const LABEL_BARCODE_HEIGHT_PX = 28;
const LABEL_BARCODE_MODULE_WIDTH = 1.5;
const LABEL_CELL_INNER_PADDING_MM = 1;

const escapeHtml = (value: string) =>
    value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
    type?: 'default' | 'primary';
    danger?: boolean;
    size?: 'small' | 'middle' | 'large';
    iconOnly?: boolean;
};

const Button: React.FC<ButtonProps> = ({
    type = 'default',
    danger = false,
    size = 'middle',
    iconOnly = false,
    className = '',
    children,
    disabled,
    ...props
}) => {
    const sizeClass = iconOnly
        ? (size === 'small' ? 'h-7 w-7 text-xs' : size === 'large' ? 'h-9 w-9 text-sm' : 'h-8 w-8 text-sm')
        : size === 'small'
            ? 'px-3 py-1.5 text-xs'
            : size === 'large'
                ? 'px-5 py-2.5 text-sm'
                : 'px-4 py-2 text-sm';
    const variantClass = danger
        ? 'bg-red-600 text-white hover:bg-red-700'
        : type === 'primary'
            ? 'bg-indigo-600 text-white hover:bg-indigo-700'
            : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600';

    return (
        <button
            {...props}
            disabled={disabled}
            className={`inline-flex items-center justify-center rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${sizeClass} ${variantClass} ${className}`.trim()}
        >
            {children}
        </button>
    );
};

const InventoryIconButton: React.FC<ButtonProps & { label: string; side?: 'top' | 'bottom' }> = ({
    label,
    side = 'top',
    children,
    ...props
}) => (
    <HoverHint label={label} side={side}>
        <Button
            {...props}
            iconOnly
            aria-label={label}
            title={label}
        >
            {children}
        </Button>
    </HoverHint>
);

const Switch: React.FC<{ checked: boolean; onChange: (checked: boolean) => void }> = ({ checked, onChange }) => (
    <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${checked ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'}`}
    >
        <span
            className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : 'translate-x-1'}`}
        />
    </button>
);
// Extend Navigator interface for Web Bluetooth API
declare global {
  interface Navigator {
    bluetooth?: {
      requestDevice(options: RequestDeviceOptions): Promise<BluetoothDevice>;
    };
  }
  
  interface RequestDeviceOptions {
    filters?: Array<{
      services?: string[];
      namePrefix?: string;
    }>;
    optionalServices?: string[];
  }
  
  interface BluetoothDevice {
    name?: string;
    gatt?: BluetoothRemoteGATTServer;
  }
  
  interface BluetoothRemoteGATTServer {
    connect(): Promise<BluetoothRemoteGATTServer>;
    getPrimaryService(service: string): Promise<BluetoothRemoteGATTService>;
  }
  
  interface BluetoothRemoteGATTService {
    getCharacteristic(characteristic: string): Promise<BluetoothRemoteGATTCharacteristic>;
  }
  
  interface BluetoothRemoteGATTCharacteristic {
    addEventListener(type: string, listener: (event: unknown) => void): void;
    startNotifications(): Promise<void>;
    value?: DataView;
  }

  interface DetectedBarcode {
    rawValue?: string;
  }

  interface BarcodeDetector {
    detect(source: ImageBitmapSource): Promise<DetectedBarcode[]>;
  }

  interface BarcodeDetectorStatic {
    new (options?: { formats?: string[] }): BarcodeDetector;
    getSupportedFormats?: () => Promise<string[]>;
  }

  interface Window {
    BarcodeDetector?: BarcodeDetectorStatic;
  }
}

const excelCellToString = (value: unknown): string => {
    if (value === null || value === undefined) return '';
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    if (typeof value === 'object') {
        const cellValue = value as {
            text?: string;
            hyperlink?: string;
            result?: unknown;
            richText?: Array<{ text?: string }>;
        };
        if (Array.isArray(cellValue.richText)) {
            return cellValue.richText.map((part) => part.text ?? '').join('');
        }
        if (cellValue.result !== undefined) {
            return excelCellToString(cellValue.result);
        }
        if (typeof cellValue.text === 'string') {
            return cellValue.text;
        }
        if (typeof cellValue.hyperlink === 'string') {
            return cellValue.hyperlink;
        }
    }
    return String(value);
};

const readImportTableFromXlsx = async (file: File): Promise<string[][]> => {
    const excelJsModule = await import('exceljs/dist/exceljs.bare.min.js');
    const ExcelJS = excelJsModule.default ?? excelJsModule;
    const workbook = new ExcelJS.Workbook();
    const buffer = await file.arrayBuffer();
    await workbook.xlsx.load(buffer);

    for (const worksheet of workbook.worksheets) {
        const rows: string[][] = [];
        worksheet.eachRow({ includeEmpty: false }, (row) => {
            const rowValues = Array.isArray(row.values) ? row.values.slice(1) : [];
            const normalizedRow = rowValues.map((cell) => excelCellToString(cell).trim());
            if (normalizedRow.some((cell) => cell !== '')) {
                rows.push(normalizedRow);
            }
        });

        if (rows.length > 0) {
            return rows;
        }
    }

    return [];
};

type ProductImportReport = {
    fileName: string;
    importedCount: number;
    warnings: string[];
};

const ProductImportReportModal: React.FC<{
    report: ProductImportReport;
    onClose: () => void;
}> = ({ report, onClose }) => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-labelledby="product-import-report-title">
        <div className="w-full max-w-3xl overflow-hidden rounded-2xl border border-amber-200 bg-white shadow-2xl dark:border-amber-900/60 dark:bg-slate-900">
            <div className="border-b border-slate-200 bg-amber-50 px-6 py-4 dark:border-slate-700 dark:bg-amber-950/30">
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <h2 id="product-import-report-title" className="text-lg font-bold text-slate-900 dark:text-white">
                            Import Completed With Warnings
                        </h2>
                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                            {report.importedCount} product(s) imported from {report.fileName}.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-2 text-slate-500 transition hover:bg-white/70 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        aria-label="Close import report"
                    >
                        <Icon name="x" size={18} />
                    </button>
                </div>
            </div>
            <div className="px-6 py-5">
                <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/80">
                        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Imported</div>
                        <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{report.importedCount}</div>
                    </div>
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-900/60 dark:bg-amber-950/30">
                        <div className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">Warnings</div>
                        <div className="mt-1 text-2xl font-bold text-amber-800 dark:text-amber-200">{report.warnings.length}</div>
                    </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-700">
                    <div className="border-b border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200">
                        Review Warnings
                    </div>
                    <div className="max-h-[360px] overflow-y-auto px-4 py-3">
                        <ul className="space-y-2">
                            {report.warnings.map((warning, index) => (
                                <li key={`${warning}-${index}`} className="rounded-lg bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                                    {warning}
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </div>
            <div className="flex justify-end border-t border-slate-200 px-6 py-4 dark:border-slate-700">
                <button
                    type="button"
                    onClick={onClose}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
                >
                    Close
                </button>
            </div>
        </div>
    </div>
);

const sumBranchStock = (branchStock?: Record<string, number>) => {
    const values = Object.values(branchStock || {}).map((value) => {
        const numericValue = Number(value);
        return Number.isFinite(numericValue) ? Math.max(0, numericValue) : 0;
    });

    if (values.length === 0) {
        return undefined;
    }

    return values.reduce((sum, value) => sum + value, 0);
};

type VariantStatus = 'Ready' | 'Service';

const normalizeItemStatus = (status?: string): VariantStatus | undefined =>
    status === 'Ready' || status === 'Service' ? status : undefined;

const toNonNegativeInteger = (value: number) => {
    if (!Number.isFinite(value)) {
        return 0;
    }

    return Math.max(0, Math.floor(value));
};

const getAvailableItemCountsForVariant = (
    variant: ProductVariant,
    currentBranchId: string,
    fallbackProductStatus: VariantStatus
): { ready: number; service: number } => {
    const hasIndividualItems = Array.isArray(variant.individualItems) && variant.individualItems.length > 0;

    if (!hasIndividualItems) {
        const fallbackStatus = normalizeItemStatus(variant.productStatus) || fallbackProductStatus;
        const branchScopedQuantity =
            currentBranchId !== 'all' && currentBranchId && Object.prototype.hasOwnProperty.call(variant.branchStock || {}, currentBranchId)
                ? toNonNegativeInteger(Number((variant.branchStock as Record<string, number>)[currentBranchId]) || 0)
                : toNonNegativeInteger(Number(variant.quantity) || 0);

        return fallbackStatus === 'Service'
            ? { ready: 0, service: branchScopedQuantity }
            : { ready: branchScopedQuantity, service: 0 };
    }

    if (currentBranchId !== 'all' && currentBranchId && Object.prototype.hasOwnProperty.call(variant.branchStock || {}, currentBranchId)) {
        const branchQuantity = toNonNegativeInteger(Number((variant.branchStock as Record<string, number>)[currentBranchId]) || 0);
        const fallbackStatus = normalizeItemStatus(variant.productStatus) || fallbackProductStatus;

        return fallbackStatus === 'Service'
            ? { ready: 0, service: branchQuantity }
            : { ready: branchQuantity, service: 0 };
    }

    const availableItemIds = Array.isArray(variant.availableItems) && variant.availableItems.length > 0
        ? new Set(variant.availableItems)
        : undefined;

    const availableItems = (variant.individualItems || []).filter((item) => {
        if (!item) {
            return false;
        }

        if (availableItemIds) {
            return availableItemIds.has(item.id);
        }

        return item.sold !== true;
    });

    if (availableItems.length === 0) {
        return {
            ready: 0,
            service: 0
        };
    }

    return availableItems.reduce((acc, item) => {
        const status = normalizeItemStatus(item.productStatus)
            || normalizeItemStatus(variant.productStatus)
            || fallbackProductStatus;

        if (status === 'Service') {
            acc.service += 1;
        } else {
            acc.ready += 1;
        }

        return acc;
    }, { ready: 0, service: 0 });
};

const getProductStatusSplit = (
    product: Product,
    currentBranchId: string
): { ready: number; service: number; total: number } => {
    const counts = (product?.variants || []).reduce((acc, variant) => {
        const fallbackStatus = normalizeItemStatus(product.productStatus) || normalizeItemStatus(variant.productStatus) || 'Ready';
        const variantCounts = getAvailableItemCountsForVariant(variant, currentBranchId, fallbackStatus);
        return {
            ready: acc.ready + variantCounts.ready,
            service: acc.service + variantCounts.service
        };
    }, { ready: 0, service: 0 });

    return {
        ...counts,
        total: counts.ready + counts.service
    };
};

const getProductInventoryStockByStatus = (
    product: Product,
    currentBranchId: string,
    status: VariantStatus
) => {
    const split = getProductStatusSplit(product, currentBranchId);
    return status === 'Service' ? split.service : split.ready;
};

const applyInventoryLogsToProducts = (
    products: Product[],
    logs: Array<Omit<InventoryLog, 'id' | 'date'>>
) => {
    const productMap = new Map(products.map((product) => [product.id, product]));
    const changedProducts = new Map<string, Product>();

    logs.forEach((log) => {
        const product = productMap.get(log.productId);
        if (!product) {
            return;
        }

        const variantIndex = product.variants.findIndex((variant) => variant.id === log.variantId);
        if (variantIndex === -1) {
            return;
        }

        const variants = [...product.variants];
        const variant = variants[variantIndex];
        const branchStock = { ...(variant.branchStock || {}) };
        const currentBranchQuantity = branchStock[log.branchId] || 0;
        const nextBranchQuantity = Math.max(0, currentBranchQuantity + log.quantityChange);
        branchStock[log.branchId] = nextBranchQuantity;

        variants[variantIndex] = {
            ...variant,
            branchStock,
            quantity: sumBranchStock(branchStock) ?? Math.max(0, (variant.quantity || 0) + log.quantityChange)
        };

        const nextProduct = {
            ...product,
            variants
        };

        productMap.set(product.id, nextProduct);
        changedProducts.set(product.id, nextProduct);
    });

    return Array.from(changedProducts.values());
};

const Inventory: React.FC<{ store: AppStore }> = ({ store }) => {
    // Global modal hook for the entire inventory component
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { closeModal } = useModal<any>();
    
    // Entity modal hook
    const { openModal: openEntityModal } = useEntityModal();

    const [activeTab, setActiveTab] = useState<'products' | 'services' | 'history' | 'print' | 'archive' | 'suppliers' | 'alerts' | 'serial' | 'expiry' | 'batch' | 'audit' | 'aging' | 'forecast' | 'transfers' | 'purchase-orders' | 'pre-orders'>('products');







    // Define tabs for the compact tab component
    const inventoryTabs = [
        { id: 'products', label: 'Products' },
        { id: 'purchase-orders', label: 'Orders' },
        { id: 'services', label: 'Services' },
        { id: 'history', label: 'History' },
        { id: 'print', label: 'Labels' },
        { id: 'archive', label: 'Archive' },
        { id: 'suppliers', label: 'Suppliers' },
        { id: 'alerts', label: 'Alerts' },
        { id: 'serial', label: 'Serial' },
        { id: 'expiry', label: 'Expiry' },
        { id: 'batch', label: 'Batch' },
        { id: 'audit', label: 'Audit' },
        { id: 'aging', label: 'Aging' },
        { id: 'forecast', label: 'Forecast' },
        { id: 'transfers', label: 'Transfers' },
        { id: 'pre-orders', label: 'Pre-Orders' }
    ];

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 print:hidden w-full">
                <div className="w-full sm:w-auto">
                    <UniversalSegmentedTabs 
                        tabs={inventoryTabs}
                        activeTab={activeTab}
                        onTabChange={setActiveTab}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 max-w-full"
                    />
                </div>
            </div>

            <div className="animate-fade-in">
                {activeTab === 'products' && <ProductList onViewProduct={(product) => openEntityModal('product', product.id)} store={store} />}
                {activeTab === 'services' && <ServiceList onViewProduct={(product) => openEntityModal('product', product.id)} store={store} />}
                {activeTab === 'history' && <StockHistoryView store={store} />}
                {activeTab === 'print' && <PrintLabelsView store={store} />}
                {activeTab === 'archive' && <ArchiveView store={store} />}
                {activeTab === 'suppliers' && <SupplierAnalyticsView store={store} />}
                {activeTab === 'alerts' && <LowStockAlertsView store={store} />}
                {activeTab === 'serial' && <SerialNumberTrackingView store={store} />}
                {activeTab === 'expiry' && (
                    <Suspense fallback={null}>
                        <LazyExpirationMonitoringView store={store} />
                    </Suspense>
                )}
                {activeTab === 'batch' && (
                    <Suspense fallback={null}>
                        <LazyBatchTrackingView store={store} />
                    </Suspense>
                )}
                {activeTab === 'audit' && (
                    <Suspense fallback={null}>
                        <LazyAuditTrailView store={store} />
                    </Suspense>
                )}
                {activeTab === 'aging' && (
                    <Suspense fallback={null}>
                        <LazyInventoryAgingView store={store} />
                    </Suspense>
                )}
                {activeTab === 'forecast' && (
                    <Suspense fallback={null}>
                        <LazyDemandForecastingView store={store} />
                    </Suspense>
                )}
                {activeTab === 'transfers' && (
                    <Suspense fallback={null}>
                        <LazyTransferHistoryView store={store} />
                    </Suspense>
                )}
                {activeTab === 'purchase-orders' && (
                    <Suspense fallback={null}>
                        <LazyPurchaseOrdersView store={store} />
                    </Suspense>
                )}
                {activeTab === 'pre-orders' && (
                    <Suspense fallback={null}>
                        <LazyPreOrderInventoryView store={store} />
                    </Suspense>
                )}
            </div>
        </div>
    );
};


const ServiceList: React.FC<{ onViewProduct: (product: Product) => void, store: AppStore }> = ({ onViewProduct, store }) => {
    // Proper state management: loading | error | empty | success
    const [isLoadingProducts, setIsLoadingProducts] = useState(true);
    const [productsLoadError, setProductsLoadError] = useState<string | null>(null);
    
    // Entity modal hook
    const { openModal: openEntityModal } = useEntityModal();

    const { products, productsSyncStatus, sales, updateProducts, deleteProducts, currentUser, importProducts, appSettings, productCategories, addInventoryLog, currentBranchId, updateProduct } = store;
    const getBranchStock = useCallback(
        (p: Product) => getProductInventoryStockByStatus(p, currentBranchId, 'Service'),
        [currentBranchId]
    );
    
    // Filter products to show only services
    const serviceProducts = useMemo(() => {
        return products.filter(product => getBranchStock(product) > 0);
    }, [products, getBranchStock]);
    
    // Custom onViewProduct that opens the new entity view modal
    const handleViewProduct = (product: Product) => {
        openEntityModal('product', product.id);
    };
    
    useEffect(() => {
        if (!store.currentUser) {
            setIsLoadingProducts(false);
            setProductsLoadError(null);
            return;
        }

        if (productsSyncStatus === 'idle' || productsSyncStatus === 'loading') {
            setIsLoadingProducts(true);
            setProductsLoadError(null);
            return;
        }

        if (productsSyncStatus === 'error') {
            setIsLoadingProducts(false);
            setProductsLoadError('Unable to load products right now. Please refresh and try again.');
            return;
        }

        setProductsLoadError(null);
        setIsLoadingProducts(false);
    }, [productsSyncStatus, store.currentUser]);
    
    // State for selected products
    const [selectedProductIds, setSelectedProductIds] = useState<Set<string>>(new Set());
    
    // State for bulk edit modal
    const [isBulkEditModalOpen, setIsBulkEditModalOpen] = useState(false);
    
    // State for filters
    const [searchTerm, setSearchTerm] = useState('');
    const [stockFilter, setStockFilter] = useState('all');
    const [supplierFilter, setSupplierFilter] = useState('all');
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [minPrice, setMinPrice] = useState('');
    const [maxPrice, setMaxPrice] = useState('');
    const [conditionFilter, setConditionFilter] = useState('all');
    const [marketplaceFilter, setMarketplaceFilter] = useState('all');
    const [salesTypeFilter, setSalesTypeFilter] = useState('all');
    const [dateRange, setDateRange] = useState<{ start: string; end: string }>({ start: '', end: '' });
    const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
    
    // State for pagination
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(20);
    
    // State for edit modal
    const [editingProduct, setEditingProduct] = useState<Product | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    
    const formatInventoryListPrice = useCallback((amount: number) => {
        const currencyConfig = getCurrencyConfigFromSettings(appSettings);
        return formatCurrencyNew(amount, currencyConfig);
    }, [appSettings]);

    const getInventoryListPriceSummary = useCallback((
        product: Product,
        field: 'salePrice' | 'wholesalePrice'
    ) => {
        const values = (product.variants || [])
            .map((variant) => Number(variant?.[field] ?? 0))
            .filter((value) => Number.isFinite(value));

        if (values.length === 0) {
            return '-';
        }

        const min = Math.min(...values);
        const max = Math.max(...values);

        if (min === max) {
            return formatInventoryListPrice(min);
        }

        return `${formatInventoryListPrice(min)} - ${formatInventoryListPrice(max)}`;
    }, [formatInventoryListPrice]);
    
    // Filter products based on search and filters
    const filteredProducts = useMemo(() => {
        return serviceProducts.filter(p => {
            // Search filter
            const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                p.brand.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                p.model.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                p.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                p.supplier.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                p.variants.some(v => 
                                    (v.sku && v.sku.toLowerCase().includes(searchTerm.toLowerCase())) ||
                                    (v.barcode && v.barcode.toLowerCase().includes(searchTerm.toLowerCase()))
                                );
            
            // Stock filter
            const totalStock = getBranchStock(p);
            let matchesStock = true;
            if (stockFilter === 'in') matchesStock = totalStock > 0;
            else if (stockFilter === 'low') matchesStock = totalStock > 0 && totalStock <= (appSettings.inventory.lowStockThreshold || 5);
            else if (stockFilter === 'out') matchesStock = totalStock === 0;
            
            // Supplier filter
            let matchesSupplier = true;
            if (supplierFilter !== 'all') matchesSupplier = p.supplier === supplierFilter;
            
            // Category filter
            let matchesCategory = true;
            if (categoryFilter !== 'all') matchesCategory = p.category === categoryFilter;
            
            // Price filter
            const variantPrice = p.variants[0]?.salePrice || 0;
            let matchesMinPrice = true;
            let matchesMaxPrice = true;
            if (minPrice) matchesMinPrice = variantPrice >= parseFloat(minPrice);
            if (maxPrice) matchesMaxPrice = variantPrice <= parseFloat(maxPrice);
            
            // Condition filter
            let matchesCondition = true;
            if (conditionFilter !== 'all') matchesCondition = p.condition === conditionFilter;
            
            // Marketplace filter
            let matchesMarketplace = true;
            if (marketplaceFilter !== 'all') {
                if (marketplaceFilter === 'none') {
                    matchesMarketplace = !(p.marketplaceTargets?.length > 0);
                } else if (marketplaceFilter === 'any') {
                    matchesMarketplace = p.marketplaceTargets?.length > 0;
                } else {
                    matchesMarketplace = p.marketplaceTargets?.includes(marketplaceFilter) || false;
                }
            }
            
            // Sales type filter
            let matchesSalesType = true;
            if (salesTypeFilter !== 'all') matchesSalesType = p.salesType === salesTypeFilter;
            
            // Date filter
            let matchesDate = true;
            if (dateRange.start && dateRange.end) {
                const productDate = p.createdAt ? new Date(p.createdAt as any) : new Date();
                const startDate = new Date(dateRange.start);
                const endDate = new Date(dateRange.end);
                matchesDate = productDate >= startDate && productDate <= endDate;
            }
            
            return matchesSearch && matchesStock && matchesSupplier && matchesCategory && 
                   matchesMinPrice && matchesMaxPrice && matchesCondition && 
                   matchesMarketplace && matchesSalesType && matchesDate;
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [serviceProducts, searchTerm, stockFilter, supplierFilter, categoryFilter, 
        minPrice, maxPrice, conditionFilter, marketplaceFilter, salesTypeFilter, 
        dateRange, appSettings.inventory.lowStockThreshold, currentBranchId]);

    // Sort the products according to the sortConfig
    const sortedFilteredProducts = useMemo(() => {
        if (!sortConfig) return filteredProducts;
        
        return [...filteredProducts].sort((a, b) => {
            // If sortConfig is null, don't sort
            if (!sortConfig) return 0;
            
            let valA: any = a[sortConfig.key as keyof Product];
            let valB: any = b[sortConfig.key as keyof Product];

            if (sortConfig.key === 'price') {
                valA = a.variants?.[0]?.salePrice ?? 0;
                valB = b.variants?.[0]?.salePrice ?? 0;
            } else if (sortConfig.key === 'stock') {
                valA = getBranchStock(a);
                valB = getBranchStock(b);
            } else {
                valA = (valA || '').toString().toLowerCase();
                valB = (valB || '').toString().toLowerCase();
            }

            if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
            if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
            return 0;
        });
    }, [filteredProducts, sortConfig, getBranchStock]);
    
    // Pagination logic
    const totalPages = Math.ceil((sortedFilteredProducts || []).length / itemsPerPage);
    const paginatedProducts = (sortedFilteredProducts || []).slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
        
    const handleSelect = (productId: string) => {
      setSelectedProductIds(prev => {
        const newSet = new Set(prev);
        if (newSet.has(productId)) newSet.delete(productId);
        else newSet.add(productId);
        return newSet;
      });
    };
  
    const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.checked) {
        setSelectedProductIds(new Set(sortedFilteredProducts ? sortedFilteredProducts.map(p => p.id) : []));
      } else {
        setSelectedProductIds(new Set());
      }
    };

    const openAddModal = () => {
        setEditingProduct(null);
        setIsModalOpen(true);
    };

    const handleBulkDelete = () => {
        if (window.confirm(`Are you sure you want to delete ${selectedProductIds.size} selected service products?`)) {
          deleteProducts(Array.from(selectedProductIds));
          setSelectedProductIds(new Set());
        }
    };
    
    const handleDownloadCSV = () => {
        const productsToExport = selectedProductIds.size > 0
            ? serviceProducts.filter(p => selectedProductIds.has(p.id))
            : filteredProducts;
    
        if (productsToExport.length === 0) {
            alert("No service products to export.");
            return;
        }
    
        const escapeCsvCell = (cell: any) => {
            if (cell === null || cell === undefined) return '';
            const str = String(cell);

            if (str.includes(',') || str.includes('\"') || str.includes('\n')) {
                return `"${str.replace(/\"/g, '\\"')}"`;
            }
            return str;
        };
    
        const headers = ['Name', 'Brand', 'Model', 'Category', 'Supplier', 'Description', 'SKU', 'Barcode', 'Cost Price', 'Sale Price', 'Wholesale Price', 'Quantity', 'Warranty', 'Notes'];
        
        let csvContent = headers.join(',') + '\n';
        
        productsToExport.forEach(product => {
            // Export first variant's data along with product info
            const variant = product.variants[0] || {};
            const serviceStock = getBranchStock(product);
            const row = [
                escapeCsvCell(product.name),
                escapeCsvCell(product.brand),
                escapeCsvCell(product.model),
                escapeCsvCell(product.category),
                escapeCsvCell(product.supplier),
                escapeCsvCell(product.description),
                escapeCsvCell(variant.sku),
                escapeCsvCell(variant.barcode),
                escapeCsvCell(variant.costPrice),
                escapeCsvCell(variant.salePrice),
                escapeCsvCell(variant.wholesalePrice),
                escapeCsvCell(serviceStock),
                escapeCsvCell(variant.warranty),
                escapeCsvCell(variant.notes)
            ];
            
            csvContent += row.join(',') + '\n';
        });
    
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        
        link.setAttribute('href', url);
        link.setAttribute('download', `service_products_export_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.csv`);
        link.style.visibility = 'hidden';
        
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };
    
    const handleImportCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = async (e) => {
            const text = e.target?.result as string;

            // Prefer the official template parser (supports quoted commas/newlines, JSON fields, etc.)
            const { parseProductsFromImportCsv } = await import('../utils/productImport');
            const { products: parsedProducts, warnings } = parseProductsFromImportCsv(text, { mode: 'services' });
            if (parsedProducts.length) {
                if (warnings.length) {
                    console.warn('Service product import warnings:', warnings);
                }
                try {
                    await importProducts(parsedProducts);
                    toast.success(`Successfully imported ${parsedProducts.length} product(s)!`);
                } catch (error) {
                    console.error('Import Error:', error);
                    toast.error(error instanceof Error ? error.message : 'Failed to import products.');
                }
                return;
            }

            const lines = text.split('\n');
            if (lines.length === 0) return;
            const headers = lines[0]?.split(',').map(h => h.trim()) || [];
            
            const importedProducts: Product[] = [];
            
            for (let i = 1; i < lines.length; i++) {
                const values = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
                if (values.length < headers.length) continue;
                
                // Check if this is the new enhanced template format by checking for specific fields
                const isEnhancedTemplate = headers.includes('productName') && headers.includes('variantId');
                
                if (isEnhancedTemplate) {
                    // Enhanced template format
                    const productData: Product = {
                        id: values[headers.indexOf('productId')] || `P_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                        name: values[headers.indexOf('productName')] || '',
                        brand: values[headers.indexOf('brand')] || '',
                        model: values[headers.indexOf('model')] || '',
                        category: values[headers.indexOf('category')] || 'General',
                        supplier: values[headers.indexOf('supplier')] || '',
                        description: values[headers.indexOf('description')] || '',
                        specs: values[headers.indexOf('specs')] || '',
                        remark: values[headers.indexOf('remark')] || '',
                        images: values[headers.indexOf('images')] ? values[headers.indexOf('images')].split(',').map(img => img.trim()) : [],
                        salesType: (values[headers.indexOf('salesType')] || 'Both') as 'Retail' | 'Wholesale' | 'Both',
                        condition: (values[headers.indexOf('condition')] || 'Used') as 'New' | 'Used',
                        productStatus: (values[headers.indexOf('productStatus')] || 'Ready') as 'Service' | 'Ready',
                        marketplaceTargets: values[headers.indexOf('marketplaceTargets')] ? values[headers.indexOf('marketplaceTargets')].split(';') : [],
                        live: values[headers.indexOf('live')] === 'true',
                        archived: values[headers.indexOf('archived')] === 'true',
                        batteryCondition: values[headers.indexOf('batteryCondition')] as any || undefined,
                        canUpgradeRAM: values[headers.indexOf('canUpgradeRAM')] === 'true',
                        canUpgradeSSD: values[headers.indexOf('canUpgradeSSD')] === 'true',
                        variants: [{
                            id: values[headers.indexOf('variantId')] || `v_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                            productId: values[headers.indexOf('productId')] || '',
                            name: values[headers.indexOf('variantName')] || 'Default',
                            sku: values[headers.indexOf('sku')] || '',
                            barcode: values[headers.indexOf('barcode')] || '',
                            rfidTag: values[headers.indexOf('rfidTag')] || '',
                            serialNumber: values[headers.indexOf('serialNumber')] || '',
                            costPrice: parseFloat(values[headers.indexOf('costPrice')]) || 0,
                            salePrice: parseFloat(values[headers.indexOf('salePrice')]) || 0,
                            wholesalePrice: parseFloat(values[headers.indexOf('wholesalePrice')]) || 0,
                            ecommercePrice: parseFloat(values[headers.indexOf('ecommercePrice')]) || undefined,
                            quantity: parseInt(values[headers.indexOf('quantity')]) || 0,
                            warranty: values[headers.indexOf('warranty')] || '',
                            notes: values[headers.indexOf('notes')] || '',
                            batchNumber: values[headers.indexOf('batchNumber')] || '',
                            expiryDate: values[headers.indexOf('expiryDate')] || '',
                            reorderPoint: parseInt(values[headers.indexOf('reorderPoint')]) || undefined,
                            safetyStock: parseInt(values[headers.indexOf('safetyStock')]) || undefined,
                            maxStock: parseInt(values[headers.indexOf('maxStock')]) || undefined,
                            leadTimeInDays: parseInt(values[headers.indexOf('leadTimeInDays')]) || undefined,
                            avgDailyUsage: parseInt(values[headers.indexOf('avgDailyUsage')]) || undefined,
                            jitEnabled: values[headers.indexOf('jitEnabled')] === 'true',
                            lastRestockDate: values[headers.indexOf('lastRestockDate')] ? new Date(values[headers.indexOf('lastRestockDate')]) : undefined,
                            supplierLeadTime: parseInt(values[headers.indexOf('supplierLeadTime')]) || undefined,
                            marketingTitle: values[headers.indexOf('variantMarketingTitle')] || undefined,
                            marketingDescription: values[headers.indexOf('variantMarketingDescription')] || undefined,
                            marketingTags: values[headers.indexOf('variantMarketingTags')] ? values[headers.indexOf('variantMarketingTags')].split(';').map(tag => tag.trim()) : undefined,
                            socialMediaCaption: values[headers.indexOf('variantSocialMediaCaption')] || undefined,
                        }],
                    };

                    // Handle branchStock if it exists
                    try {
                        if (values[headers.indexOf('branchStock')]) {
                            const branchStockStr = values[headers.indexOf('branchStock')];
                            if (branchStockStr) {
                                productData.variants[0].branchStock = JSON.parse(branchStockStr);
                            }
                        }
                    } catch (e) {
                        console.warn('Could not parse branchStock JSON:', e);
                    }

                    // Handle qualityCheckpoints if it exists
                    try {
                        if (values[headers.indexOf('qualityCheckpoints')]) {
                            const qualityCheckpointsStr = values[headers.indexOf('qualityCheckpoints')];
                            if (qualityCheckpointsStr) {
                                productData.variants[0].qualityCheckpoints = JSON.parse(qualityCheckpointsStr);
                            }
                        }
                    } catch (e) {
                        console.warn('Could not parse qualityCheckpoints JSON:', e);
                    }

                    // Add marketing content to product if it exists
                    if (values[headers.indexOf('marketingTitle')] || 
                        values[headers.indexOf('marketingDescription')] ||
                        values[headers.indexOf('marketingTags')] ||
                        values[headers.indexOf('socialMediaCaption')]) {
                        
                        // We'll add marketing content to the product if needed
                    }

                    importedProducts.push(productData);
                } else {
                    // Legacy format
                    const productData: Product = {
                        id: `P_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                        name: values[headers.indexOf('Name')] || '',
                        brand: values[headers.indexOf('Brand')] || '',
                        model: values[headers.indexOf('Model')] || '',
                        category: values[headers.indexOf('Category')] || 'General',
                        supplier: values[headers.indexOf('Supplier')] || '',
                        description: values[headers.indexOf('Description')] || '',
                        images: [],
                        variants: [{
                            id: `v_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                            productId: '',
                            name: 'Default',
                            sku: values[headers.indexOf('SKU')] || '',
                            barcode: values[headers.indexOf('Barcode')] || '',
                            costPrice: parseFloat(values[headers.indexOf('Cost Price')]) || 0,
                            salePrice: parseFloat(values[headers.indexOf('Sale Price')]) || 0,
                            wholesalePrice: parseFloat(values[headers.indexOf('Wholesale Price')]) || 0,
                            quantity: parseInt(values[headers.indexOf('Quantity')]) || 0,
                            warranty: values[headers.indexOf('Warranty')] || '',
                            notes: values[headers.indexOf('Notes')] || '',
                            // Add other variant fields as needed
                        }],
                        salesType: 'Both',
                        condition: 'Used',
                        productStatus: 'Service', // Import as service
                    };
                    
                    importedProducts.push(productData);
                }
            }
            
            await importProducts(importedProducts);
            toast.success(`Successfully imported ${importedProducts.length} products!`);
        };
        
        reader.readAsText(file);
        
        // Reset the input
        e.target.value = '';
    };
    
    // Handle bulk update
    const handleBulkUpdate = (updates: Partial<Pick<Product, 'category' | 'supplier' | 'condition' | 'salesType' | 'marketplaceTargets' | 'productStatus'>>) => {
        const productIds = Array.from(selectedProductIds);
        
        // Apply updates to selected products
        productIds.forEach(productId => {
            const product = serviceProducts.find(p => p.id === productId);
            if (product) {
                const updatedProduct = {
                    ...product,
                    ...updates,
                    variants: product.variants // Keep existing variants
                };
                updateProduct(updatedProduct);
            }
        });
        
        // Close modal and clear selections
        setIsBulkEditModalOpen(false);
        setSelectedProductIds(new Set());
        
        toast.success(`Updated ${productIds.length} service products!`);
    };
    
    // Handle stock adjustment
    const handleStockAdjustment = (productId: string, variantId: string, adjustment: number) => {
        const product = serviceProducts.find(p => p.id === productId);
        if (!product) return;
        
        const variantIndex = product.variants.findIndex(v => v.id === variantId);
        if (variantIndex === -1) return;
        
        const newVariants = [...product.variants];
        const currentStock = currentBranchId === 'all' 
            ? newVariants[variantIndex].quantity 
            : newVariants[variantIndex].branchStock?.[currentBranchId] || 0;
        
        const newQuantity = Math.max(0, currentStock + adjustment);
        
        if (currentBranchId === 'all') {
            newVariants[variantIndex].quantity = newQuantity;
        } else {
            newVariants[variantIndex].branchStock = {
                ...newVariants[variantIndex].branchStock,
                [currentBranchId]: newQuantity
            };
        }
        
        const updatedProduct = {
            ...product,
            variants: newVariants
        };
        
        updateProduct(updatedProduct);
        
        // Add inventory log
        addInventoryLog({
            id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            productId,
            variantId,
            productName: product.name,
            variantName: newVariants[variantIndex].name,
            branchId: currentBranchId,
            branchName: 'Main', // Would need to get actual branch name
            type: adjustment > 0 ? 'Adjustment (Add)' : 'Adjustment (Remove)',
            quantityChange: adjustment,
            notes: `Bulk adjustment: ${adjustment > 0 ? 'Added' : 'Removed'} ${Math.abs(adjustment)} units`,
            date: new Date(),
            user: currentUser?.name || 'Unknown'
        });
        
        toast.success(`Adjusted stock for ${product.name} by ${adjustment}`);
    };
    
    // Handle sale price update
    const handleSalePriceUpdate = (productId: string, variantId: string, newPrice: number) => {
        const product = serviceProducts.find(p => p.id === productId);
        if (!product) return;
        
        const variantIndex = product.variants.findIndex(v => v.id === variantId);
        if (variantIndex === -1) return;
        
        const newVariants = [...product.variants];
        newVariants[variantIndex].salePrice = newPrice;
        
        const updatedProduct = {
            ...product,
            variants: newVariants
        };
        
        updateProduct(updatedProduct);
        const currencyConfig = getCurrencyConfigFromSettings(appSettings);
        const formattedPrice = formatCurrencyNew(newPrice, currencyConfig);
        toast.success(`Updated sale price for ${product.name} to ${formattedPrice}`);
    };
    
    // Show loading state or error
    if (isLoadingProducts) {
        return (
            <div className="space-y-6">
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="animate-pulse space-y-4">
                        <div className="flex items-center justify-between gap-4">
                            <div className="h-8 w-48 rounded-lg bg-slate-200 dark:bg-slate-700" />
                            <div className="h-8 w-28 rounded-lg bg-slate-200 dark:bg-slate-700" />
                        </div>
                        <div className="grid grid-cols-1 gap-3">
                            {[...Array(5)].map((_, index) => (
                                <div key={index} className="h-16 rounded-xl bg-slate-100 dark:bg-slate-700/60" />
                            ))}
                        </div>
                    </div>
                    <p className="mt-4 text-center text-slate-600 dark:text-slate-400">Preparing service products...</p>
                </div>
            </div>
        );
    }

    if (productsLoadError) {
        return (
            <div className="space-y-6">
                <div className="bg-red-50 dark:bg-red-900/20 p-8 rounded-xl shadow-sm border border-red-200 dark:border-red-800 text-center">
                    <Icon name="alert-triangle" size={48} className="text-red-500 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-red-800 dark:text-red-400 mb-2">Unable to Load Service Products</h3>
                    <p className="text-red-600 dark:text-red-300 mb-4">{productsLoadError}</p>
                    <button
                        onClick={() => window.location.reload()}
                        className="btn btn-primary"
                    >
                        Refresh Page
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <ActionToolbar 
                buttons={[
                    {
                        id: 'export-selected',
                        label: selectedProductIds.size > 0 ? `Export ${selectedProductIds.size} Selected` : 'Export CSV',
                        icon: (
                            <Icon name="download" size={13} />
                        ),
                        style: 'secondary',
                        onClick: handleDownloadCSV
                    },
                    {
                        id: 'export-filtered',
                        label: 'Export Filtered',
                        icon: (
                            <Icon name="download" size={13} />
                        ),
                        style: 'secondary',
                        onClick: () => {
                            const productsToExport = filteredProducts;
                            if (productsToExport.length === 0) {
                                alert("No filtered service products to export.");
                                return;
                            }

                            const escapeCsvCell = (cell: any) => {
                                if (cell === null || cell === undefined) return '';
                                const str = String(cell);

                                if (str.includes(',') || str.includes('\"') || str.includes('\n')) {
                                    return `"${str.replace(/\"/g, '\\"')}"`;
                                }
                                return str;
                            };

                            const headers = ['Name', 'Brand', 'Model', 'Category', 'Supplier', 'Description', 'SKU', 'Barcode', 'Cost Price', 'Sale Price', 'Wholesale Price', 'Quantity', 'Warranty', 'Notes'];
                            
                            let csvContent = headers.join(',') + '\n';
                            
                            productsToExport.forEach(product => {
                                // Export first variant's data along with product info
                                const variant = product.variants[0] || {};
                                const serviceStock = getBranchStock(product);
                                const row = [
                                    escapeCsvCell(product.name),
                                    escapeCsvCell(product.brand),
                                    escapeCsvCell(product.model),
                                    escapeCsvCell(product.category),
                                    escapeCsvCell(product.supplier),
                                    escapeCsvCell(product.description),
                                    escapeCsvCell(variant.sku),
                                    escapeCsvCell(variant.barcode),
                                    escapeCsvCell(variant.costPrice),
                                    escapeCsvCell(variant.salePrice),
                                    escapeCsvCell(variant.wholesalePrice),
                                    escapeCsvCell(serviceStock),
                                    escapeCsvCell(variant.warranty),
                                    escapeCsvCell(variant.notes)
                                ];
                                
                                csvContent += row.join(',') + '\n';
                            });

                            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                            const link = document.createElement('a');
                            const url = URL.createObjectURL(blob);
                            
                            link.setAttribute('href', url);
                            link.setAttribute('download', `filtered_service_products_export_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.csv`);
                            link.style.visibility = 'hidden';
                            
                            document.body.appendChild(link);
                            link.click();
                            document.body.removeChild(link);
                        }
                    },
                    {
                        id: 'import-csv',
                        label: 'Import CSV',
                        icon: (
                            <Icon name="upload" size={13} />
                        ),
                        style: 'secondary',
                        onClick: () => {
                            const input = document.createElement('input');
                            input.type = 'file';
                            input.accept = '.csv';
                            input.onchange = (e) => handleImportCSV(e as any);
                            input.click();
                        }
                    },
                    {
                        id: 'add-service',
                        label: 'Add Service',
                        icon: (
                            <Icon name="plus" size={13} />
                        ),
                        style: 'primary',
                        onClick: openAddModal
                    },
                    {
                        id: 'bulk-edit',
                        label: selectedProductIds.size > 0 ? `Bulk Edit (${selectedProductIds.size})` : 'Bulk Edit',
                        icon: (
                            <Icon name="edit" size={13} />
                        ),
                        style: 'secondary',
                        onClick: () => setIsBulkEditModalOpen(true),
                        disabled: selectedProductIds.size === 0
                    },
                    {
                        id: 'bulk-delete',
                        label: selectedProductIds.size > 0 ? `Delete (${selectedProductIds.size})` : 'Delete Selected',
                        icon: (
                            <Icon name="trash" size={13} />
                        ),
                        style: 'danger',
                        onClick: handleBulkDelete,
                        disabled: selectedProductIds.size === 0
                    }
                ]}
            />
            
            {/* Filters */}
            <CompactFilterBar
                title="Filter Services"
                subtitle="Use the same compact layout for service search, inventory health, supplier, condition, pricing, and paging."
                onReset={() => {
                    setSearchTerm('');
                    setStockFilter('all');
                    setSupplierFilter('all');
                    setCategoryFilter('all');
                    setMinPrice('');
                    setMaxPrice('');
                    setConditionFilter('all');
                    setMarketplaceFilter('all');
                    setSalesTypeFilter('all');
                    setDateRange({ start: '', end: '' });
                    setCurrentPage(1);
                }}
                resetLabel="Clear Filters"
                activeFilterCount={
                    (searchTerm.trim() ? 1 : 0) +
                    (stockFilter !== 'all' ? 1 : 0) +
                    (categoryFilter !== 'all' ? 1 : 0) +
                    (supplierFilter !== 'all' ? 1 : 0) +
                    (conditionFilter !== 'all' ? 1 : 0) +
                    (salesTypeFilter !== 'all' ? 1 : 0) +
                    (minPrice !== '' ? 1 : 0) +
                    (maxPrice !== '' ? 1 : 0) +
                    (itemsPerPage !== 20 ? 1 : 0)
                }
                summary={(
                    <div className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-900/70 dark:text-slate-300">
                        {sortedFilteredProducts.length} services
                    </div>
                )}
            >
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-5 xl:grid-cols-6">
                    <CompactFilterField label="Search" className="lg:col-span-2">
                        <CompactFilterInput
                            type="text"
                            placeholder="Search services..."
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                        />
                    </CompactFilterField>
                    <CompactFilterField label="Stock Status">
                        <CompactFilterSelect value={stockFilter} onChange={e => setStockFilter(e.target.value)}>
                            <option value="all">All Statuses</option>
                            <option value="in">In Stock</option>
                            <option value="low">Low Stock</option>
                            <option value="out">Out of Stock</option>
                        </CompactFilterSelect>
                    </CompactFilterField>
                    <CompactFilterField label="Category">
                        <CompactFilterSelect value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}>
                            <option value="all">All Categories</option>
                            {productCategories.map(cat => <option key={cat} value={cat}>{cat}</option>).slice(0, 20)}
                        </CompactFilterSelect>
                    </CompactFilterField>
                    <CompactFilterField label="Supplier">
                        <CompactFilterSelect value={supplierFilter} onChange={e => setSupplierFilter(e.target.value)}>
                            <option value="all">All Suppliers</option>
                            {[...new Set(serviceProducts.map(p => p.supplier))].map(supplier => (
                                <option key={supplier} value={supplier}>{supplier}</option>
                            ))}
                        </CompactFilterSelect>
                    </CompactFilterField>
                    <CompactFilterField label="Condition">
                        <CompactFilterSelect value={conditionFilter} onChange={e => setConditionFilter(e.target.value)}>
                            <option value="all">All Conditions</option>
                            <option value="New">New</option>
                            <option value="Used">Used</option>
                        </CompactFilterSelect>
                    </CompactFilterField>
                    <CompactFilterField label="Sales Type">
                        <CompactFilterSelect value={salesTypeFilter} onChange={e => setSalesTypeFilter(e.target.value)}>
                            <option value="all">All Types</option>
                            <option value="Retail">Retail</option>
                            <option value="Wholesale">Wholesale</option>
                            <option value="Both">Both</option>
                        </CompactFilterSelect>
                    </CompactFilterField>
                    <CompactFilterField label="Min Price">
                        <CompactFilterInput type="number" placeholder="0" value={minPrice} onChange={e => setMinPrice(e.target.value)} />
                    </CompactFilterField>
                    <CompactFilterField label="Max Price">
                        <CompactFilterInput type="number" placeholder="∞" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} />
                    </CompactFilterField>
                    <CompactFilterField label="Items Per Page">
                        <CompactFilterSelect value={itemsPerPage} onChange={e => setItemsPerPage(parseInt(e.target.value))}>
                            <option value={20}>20 per page</option>
                            <option value={50}>50 per page</option>
                            <option value={100}>100 per page</option>
                        </CompactFilterSelect>
                    </CompactFilterField>
                </div>
            </CompactFilterBar>
            
            {/* Results Summary */}
            <div className="flex justify-between items-center">
                <div className="text-sm text-slate-600 dark:text-slate-400">
                    Showing {(currentPage - 1) * itemsPerPage + 1}-{Math.min(currentPage * itemsPerPage, sortedFilteredProducts.length)} of {sortedFilteredProducts.length} service products
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">
                    Total Services: {serviceProducts.length}
                </div>
            </div>
            
            {/* Product Table */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                            <tr>
                                <th className="p-4 w-10">
                                    <input 
                                        type="checkbox" 
                                        className="form-checkbox text-indigo-600 rounded focus:ring-indigo-500" 
                                        onChange={handleSelectAll} 
                                        checked={sortedFilteredProducts.length > 0 && selectedProductIds.size === sortedFilteredProducts.length} 
                                    />
                                </th>
                                <th className="p-4 cursor-pointer" onClick={() => setSortConfig(sortConfig?.key === 'name' && sortConfig.direction === 'asc' ? {key: 'name', direction: 'desc'} : {key: 'name', direction: 'asc'})}>
                                    Product {sortConfig?.key === 'name' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                                </th>
                                <th className="p-4 cursor-pointer" onClick={() => setSortConfig(sortConfig?.key === 'category' && sortConfig.direction === 'asc' ? {key: 'category', direction: 'desc'} : {key: 'category', direction: 'asc'})}>
                                    Category {sortConfig?.key === 'category' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                                </th>
                                <th className="p-4 cursor-pointer" onClick={() => setSortConfig(sortConfig?.key === 'supplier' && sortConfig.direction === 'asc' ? {key: 'supplier', direction: 'desc'} : {key: 'supplier', direction: 'asc'})}>
                                    Supplier {sortConfig?.key === 'supplier' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                                </th>
                                <th className="p-4 cursor-pointer" onClick={() => setSortConfig(sortConfig?.key === 'price' && sortConfig.direction === 'asc' ? {key: 'price', direction: 'desc'} : {key: 'price', direction: 'asc'})}>
                                    Price {sortConfig?.key === 'price' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                                </th>
                                <th className="p-4 cursor-pointer" onClick={() => setSortConfig(sortConfig?.key === 'stock' && sortConfig.direction === 'asc' ? {key: 'stock', direction: 'desc'} : {key: 'stock', direction: 'asc'})}>
                                    Stock {sortConfig?.key === 'stock' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                                </th>
                                <th className="p-4">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                            {paginatedProducts.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="p-8 text-center text-slate-500 dark:text-slate-400">
                                        No service products found. Add service products using the "Add Service" button above.
                                    </td>
                                </tr>
                            ) : (
                                paginatedProducts.map(product => {
                                    const totalStock = getBranchStock(product);
                                    const displayPrice = product.variants[0]?.salePrice || 0;
                                    
                                    return (
                                        <tr key={product.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                                            <td className="p-4">
                                                <input 
                                                    type="checkbox" 
                                                    className="form-checkbox text-indigo-600 rounded focus:ring-indigo-500" 
                                                    checked={selectedProductIds.has(product.id)} 
                                                    onChange={() => handleSelect(product.id)} 
                                                />
                                            </td>
                                            <td className="p-4 font-medium">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 bg-slate-100 dark:bg-slate-700 rounded-lg flex items-center justify-center flex-shrink-0">
                                                        {product.images?.length > 0 ? (
                                                            <img src={product.images[0]} alt={product.name} className="w-8 h-8 object-cover rounded" />
                                                        ) : (
                                                            <Icon name="package" size={20} className="text-slate-400" />
                                                        )}
                                                    </div>
                                                    <div>
                                                        <div className="text-slate-900 dark:text-white">{product.name}</div>
                                                        <div className="text-xs text-slate-500">{product.variants[0]?.sku || 'No SKU'}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="p-4 text-slate-600 dark:text-slate-400">{product.category}</td>
                                            <td className="p-4 text-slate-600 dark:text-slate-400">{product.supplier}</td>
                                            <td className="p-4 font-bold text-slate-900 dark:text-white">{formatCurrencyNew(displayPrice, getCurrencyConfigFromSettings(appSettings))}</td>
                                            <td className="p-4 text-center">
                                                <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${totalStock > 0 ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'}`}>
                                                    {totalStock}
                                                </span>
                                            </td>
                                            <td className="p-4 text-right">
                                                <div className="flex justify-end gap-2">
                                                    <HoverHint label="View Product">
                                                        <button 
                                                            onClick={() => handleViewProduct(product)}
                                                            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700"
                                                            aria-label="View Product"
                                                            title="View Product"
                                                        >
                                                            <Icon name="eye" size={13} />
                                                        </button>
                                                    </HoverHint>
                                                    <HoverHint label="Edit Product">
                                                        <button 
                                                            onClick={() => {
                                                                setEditingProduct(product);
                                                                setIsModalOpen(true);
                                                            }}
                                                            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700"
                                                            aria-label="Edit Product"
                                                            title="Edit Product"
                                                        >
                                                            <Icon name="edit" size={13} />
                                                        </button>
                                                    </HoverHint>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            
            {/* Pagination */}
            {totalPages > 1 && (
                <div className="flex items-center justify-between">
                    <div className="text-sm text-slate-600 dark:text-slate-400">
                        Page {currentPage} of {totalPages}
                    </div>
                    <div className="flex gap-2">
                        <HoverHint label="Previous Page">
                            <button 
                                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                                disabled={currentPage === 1}
                                className={`flex h-8 w-8 items-center justify-center rounded-lg border ${currentPage === 1 ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-500' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}`}
                                aria-label="Previous Page"
                                title="Previous Page"
                            >
                                <Icon name="chevron-left" size={13} />
                            </button>
                        </HoverHint>
                        
                        {[...Array(totalPages)].map((_, i) => {
                            if (i + 1 === currentPage || 
                                (i + 1 >= currentPage - 1 && i + 1 <= currentPage + 1) || 
                                i === 0 || i === totalPages - 1) {
                                return (
                                    <button 
                                        key={i + 1}
                                        onClick={() => setCurrentPage(i + 1)}
                                        className={`px-4 py-2 rounded-lg ${currentPage === i + 1 ? 'bg-indigo-600 text-white' : 'bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-600'}`}
                                    >
                                        {i + 1}
                                    </button>
                                );
                            } else if (i === currentPage - 2 || i === currentPage + 1) {
                                return <span key={i + 1} className="px-4 py-2">...</span>;
                            }
                            return null;
                        })}
                        
                        <HoverHint label="Next Page">
                            <button 
                                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                                disabled={currentPage === totalPages}
                                className={`flex h-8 w-8 items-center justify-center rounded-lg border ${currentPage === totalPages ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-500' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}`}
                                aria-label="Next Page"
                                title="Next Page"
                            >
                                <Icon name="chevron-right" size={13} />
                            </button>
                        </HoverHint>
                    </div>
                </div>
            )}
            
            {/* Product Profile Modal */}
            {isModalOpen && (
                <Suspense fallback={null}>
                    <ProductProfileModal
                        product={editingProduct}
                        onClose={() => {
                            setIsModalOpen(false);
                            setEditingProduct(null);
                        }}
                        store={store}
                    />
                </Suspense>
            )}
            
            {/* Bulk Edit Modal */}
            {isBulkEditModalOpen && (
                <BulkEditModal 
                    selectedCount={selectedProductIds.size}
                    onClose={() => setIsBulkEditModalOpen(false)}
                    onUpdate={handleBulkUpdate}
                />
            )}
        </div>
    );
};


const ProductList: React.FC<{ onViewProduct: (product: Product) => void, store: AppStore }> = ({ onViewProduct, store }) => {
    // Proper state management: loading | error | empty | success
    const [isLoadingProducts, setIsLoadingProducts] = useState(true);
    const [productsLoadError, setProductsLoadError] = useState<string | null>(null);
    
    // Modal hook for product view
    const { modalState, openModal, closeModal } = useModal<Product>();
    const { openModal: openEntityModal } = useEntityModal();

    const { products, productsSyncStatus, sales, updateProducts, deleteProducts, currentUser, importProducts, appSettings, productCategories, addInventoryLog, currentBranchId, updateProduct, addToPrintQueue } = store;

    const formatInventoryListPrice = useCallback((amount: number) => {
        const currencyConfig = getCurrencyConfigFromSettings(appSettings);
        return formatCurrencyNew(amount, currencyConfig);
    }, [appSettings]);

    const getInventoryListPriceSummary = useCallback((
        product: Product,
        field: 'salePrice' | 'wholesalePrice'
    ) => {
        const values = (product.variants || [])
            .map((variant) => Number(variant?.[field] ?? 0))
            .filter((value) => Number.isFinite(value));

        if (values.length === 0) {
            return '-';
        }

        const min = Math.min(...values);
        const max = Math.max(...values);

        if (min === max) {
            return formatInventoryListPrice(min);
        }

        return `${formatInventoryListPrice(min)} - ${formatInventoryListPrice(max)}`;
    }, [formatInventoryListPrice]);

    // Custom onViewProduct that opens the new entity view modal
    const handleViewProduct = (product: Product) => {
        openEntityModal('product', product.id);
    };
    
    // Debug: Check for duplicate product IDs
    useEffect(() => {
        const productIds = products.map(p => p.id);
        const uniqueIds = new Set(productIds);
        if (productIds.length !== uniqueIds.size) {
            console.warn('Duplicate product IDs detected!', {
                totalProducts: productIds.length,
                uniqueIds: uniqueIds.size,
                duplicates: productIds.filter((id, index) => productIds.indexOf(id) !== index)
            });
        }
    }, [products]);

    useEffect(() => {
        if (!store.currentUser) {
            setIsLoadingProducts(false);
            setProductsLoadError(null);
            return;
        }

        if (productsSyncStatus === 'idle' || productsSyncStatus === 'loading') {
            setIsLoadingProducts(true);
            setProductsLoadError(null);
            return;
        }

        if (productsSyncStatus === 'error') {
            setIsLoadingProducts(false);
            setProductsLoadError('Unable to load products right now. Please refresh and try again.');
            return;
        }

        setProductsLoadError(null);
        setIsLoadingProducts(false);
    }, [productsSyncStatus, store.currentUser]);
    
    // QR Code Generation Function
    const handleGenerateQRCodes = (productIds: string[]) => {
        // Get selected products
        const selectedProducts = products.filter(p => productIds.includes(p.id));
        
        // Generate QR code data
        const qrCodes = selectedProducts.flatMap(product => 
            product.variants.map(variant => ({
                productId: product.id,
                productName: product.name,
                variantName: variant.name,
                sku: variant.sku,
                barcode: variant.barcode,
                price: variant.salePrice,
                currency: getCurrencyConfigFromSettings(appSettings).symbol,
                // Create a JSON string with product information for the QR code
                qrData: JSON.stringify({
                    id: product.id,
                    name: product.name,
                    variantId: variant.id,
                    variantName: variant.name,
                    sku: variant.sku,
                    barcode: variant.barcode,
                    price: variant.salePrice,
                    currency: getCurrencyConfigFromSettings(appSettings).symbol
                })
            }))
        );
        
        // Create a printable HTML page with QR codes
        const printWindow = window.open('', '_blank');
        if (printWindow) {
            printWindow.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Product QR Codes</title>
                    <style>
                        body { 
                            font-family: Arial, sans-serif; 
                            margin: 0; 
                            padding: 20px; 
                            background-color: #f5f5f5;
                        }
                        .qr-container {
                            display: grid;
                            grid-template-columns: repeat(3, 1fr);
                            gap: 20px;
                            max-width: 210mm;
                            margin: 0 auto;
                        }
                        .qr-card {
                            border: 1px solid #ddd;
                            border-radius: 8px;
                            padding: 15px;
                            background: white;
                            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
                            text-align: center;
                        }
                        .product-name {
                            font-size: 16px;
                            font-weight: bold;
                            margin-bottom: 10px;
                            color: #333;
                        }
                        .variant-name {
                            font-size: 14px;
                            color: #666;
                            margin-bottom: 15px;
                        }
                        .qr-code {
                            margin: 10px 0;
                            display: flex;
                            justify-content: center;
                        }
                        .price {
                            font-size: 18px;
                            font-weight: bold;
                            color: #e74c3c;
                            margin: 10px 0;
                        }
                        .info {
                            font-size: 12px;
                            color: #888;
                            font-family: monospace;
                        }
                        @media print {
                            body {
                                background-color: white;
                            }
                            .qr-container {
                                grid-template-columns: repeat(3, 1fr);
                            }
                        }
                    </style>
                </head>
                <body>
                    <div class="qr-container">
                        ${qrCodes.map(qr => `
                            <div class="qr-card">
                                <div class="product-name">${qr.productName}</div>
                                <div class="variant-name">${qr.variantName}</div>
                                <div class="qr-code">
                                    <div id="qr-${qr.productId}-${qr.variantName.replace(/[^a-zA-Z0-9]/g, '')}" style="padding: 10px; background: white; display: inline-block;"></div>
                                </div>
                                <div class="price">${qr.currency}${qr.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                                <div class="info">SKU: ${qr.sku || 'N/A'}</div>
                                ${qr.barcode ? `<div class="info">Barcode: ${qr.barcode}</div>` : ''}
                            </div>
                        `).join('')}
                    </div>
                    <script src="https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js"></script>
                    <script>
                        window.onload = function() {
                            ${qrCodes.map(qr => `
                                try {
                                    const qrData = ${JSON.stringify(qr.qrData)};
                                    const qrCode = qrcode(0, 'M');
                                    qrCode.addData(qrData);
                                    qrCode.make();
                                    document.getElementById('qr-${qr.productId}-${qr.variantName.replace(/[^a-zA-Z0-9]/g, '')}').innerHTML = qrCode.createImgTag(4);
                                } catch (e) {
                                    console.error('Error generating QR code:', e);
                                    document.getElementById('qr-${qr.productId}-${qr.variantName.replace(/[^a-zA-Z0-9]/g, '')}').innerHTML = '<div>QR Code Error</div>';
                                }
                            `).join('')}
                            window.print();
                        }
                    </script>
                </body>
                </html>
            `);
            printWindow.document.close();
        }
    };
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isBulkEditModalOpen, setIsBulkEditModalOpen] = useState(false);
    const [isBulkPriceUpdateModalOpen, setIsBulkPriceUpdateModalOpen] = useState(false);
    const [isBatchStockModalOpen, setIsBatchStockModalOpen] = useState(false);
    const [isStockTransferModalOpen, setIsStockTransferModalOpen] = useState(false);
    const [isPurchaseOrderModalOpen, setIsPurchaseOrderModalOpen] = useState(false);
    const [editingProduct, setEditingProduct] = useState<Product | null>(null);
    const [importReport, setImportReport] = useState<ProductImportReport | null>(null);
    const productTableScrollRef = useRef<HTMLDivElement>(null);
    const productTableHeaderScrollRef = useRef<HTMLDivElement>(null);
    const syncingProductTableScrollRef = useRef<'header' | 'table' | null>(null);
    const loadMoreRowsRef = useRef<HTMLDivElement | null>(null);
    const [productTableScrollWidth, setProductTableScrollWidth] = useState(0);
    
    // Barcode Scanner Buffer for Inventory
    const barcodeBuffer = useRef<string>('');
    const lastKeyTime = useRef<number>(0);

    // Universal Barcode Scanner Hook
    const {
        isScanning: isBarcodeScanning,
        lastScan: lastBarcodeScan,
        handleKeyDown: handleBarcodeKeyDown,
        clearLastScan: clearLastBarcodeScan
    } = useBarcodeScanner({
        onScan: (result) => {
            // Product exists - show option to add stock
            const shouldAddStock = confirm(`Product found: ${result.name}\n\nWould you like to add stock to this product?`);
            if (shouldAddStock) {
                // For demo purposes, we'll just show a prompt for quantity
                const quantityStr = prompt('Enter quantity to add:', '1');
                if (quantityStr) {
                    const quantity = parseInt(quantityStr);
                    if (!isNaN(quantity) && quantity > 0) {
                        // Update the product's stock
                        const updatedProduct = {
                            ...result.product,
                            variants: result.product.variants.map(variant => {
                                if (variant.id === result.variantId) {
                                    return {
                                        ...variant,
                                        quantity: variant.quantity + quantity
                                    };
                                }
                                return variant;
                            })
                        };
                        
                        // In a real app, you'd call an update function here
                        // updateProduct(updatedProduct);
                        alert(`Added ${quantity} units to ${result.name} - ${result.variantName}`);
                    }
                }
            }
            clearLastBarcodeScan();
        },
        onError: (error) => {
            if (error.type === 'not_found') {
                // Barcode not found - offer to create new product
                const shouldCreate = confirm(`Barcode "${error.code}" not found.\n\nWould you like to create a new product?`);
                if (shouldCreate) {
                    // Logic to create new product would go here
                    // openCreateProductModal(error.code);
                }
            }
        },
        autoFocus: false // Don't auto-focus in inventory - user can manually focus when needed
    });

    // Scanner Listener
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement;
            if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;

            const currentTime = Date.now();
            if (currentTime - lastKeyTime.current > 100) {
                barcodeBuffer.current = '';
            }
            lastKeyTime.current = currentTime;

            if (e.key === 'Enter') {
                if (barcodeBuffer.current.length > 0) {
                    handleScan(barcodeBuffer.current);
                    barcodeBuffer.current = '';
                }
            } else if (e.key.length === 1) {
                barcodeBuffer.current += e.key;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Attach universal barcode scanner listener
    useEffect(() => {
        window.addEventListener('keydown', handleBarcodeKeyDown);
        return () => window.removeEventListener('keydown', handleBarcodeKeyDown);
    }, [handleBarcodeKeyDown]);

    useEffect(() => {
        const updateProductTableScrollWidth = () => {
            setProductTableScrollWidth(productTableScrollRef.current?.scrollWidth || 0);
        };

        updateProductTableScrollWidth();
        window.addEventListener('resize', updateProductTableScrollWidth);
        return () => window.removeEventListener('resize', updateProductTableScrollWidth);
    }, [products.length, currentBranchId]);




    const handleScan = async (code: string) => {
        // First, try to find an existing product with this barcode/SKU
        const product = products.find(p => 
            p.variants.some(v => 
                (v.barcode && v.barcode.toLowerCase() === code.toLowerCase()) || 
                (v.sku && v.sku.toLowerCase() === code.toLowerCase())
            )
        );
        
        if (product) {
            // Product exists - show option to add stock
            const shouldAddStock = confirm(`Product found: ${product.name}\n\nWould you like to add stock to this product?`);
            if (shouldAddStock) {
                // For demo purposes, we'll just show a prompt for quantity
                const quantityStr = prompt('Enter quantity to add:', '1');
                if (quantityStr) {
                    const quantity = parseInt(quantityStr);
                    if (!isNaN(quantity) && quantity > 0) {
                        // Update the product's stock
                        const updatedProduct = {
                            ...product,
                            variants: product.variants.map(variant => {
                                if ((variant.barcode && variant.barcode.toLowerCase() === code.toLowerCase()) || 
                                    (variant.sku && variant.sku.toLowerCase() === code.toLowerCase())) {
                                    return {
                                        ...variant,
                                        quantity: variant.quantity + quantity
                                    };
                                }
                                return variant;
                            })
                        };
                        
                        try {
                            // Update the product in the store
                            await updateProduct(updatedProduct);
                            
                            // Add inventory log
                            const variant = updatedProduct.variants.find(v => 
                                (v.barcode && v.barcode.toLowerCase() === code.toLowerCase()) || 
                                (v.sku && v.sku.toLowerCase() === code.toLowerCase())
                            );
                            
                            if (variant) {
                                await addInventoryLog({
                                    productId: product.id,
                                    variantId: variant.id,
                                    branchId: currentBranchId,
                                    type: 'Adjustment',
                                    quantityChange: quantity,
                                    notes: `Stock added via barcode scan (${code})`
                                });
                            }
                            
                            // Play success sound
                            const audio = new Audio('data:audio/wav;base64,UklGRl9vT19XQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YU');
                            audio.play().catch(() => {});
                            
                            alert(`Added ${quantity} units to ${product.name}. New stock: ${updatedProduct.variants[0]?.quantity || 0}`);
                        } catch (error) {
                            console.error('Error updating product:', error);
                            alert('Error updating product stock. Please try again.');
                        }
                    } else {
                        alert('Invalid quantity entered.');
                    }
                }
            }
        } else {
            // Product doesn't exist - show option to create new product
            const shouldCreate = confirm(`Product not found for barcode/SKU: ${code}\n\nWould you like to create a new product with this code?`);
            if (shouldCreate) {
                // Open the new product modal with pre-filled barcode/SKU
                setEditingProduct({
                    id: '',
                    name: '',
                    brand: '',
                    model: '',
                    category: productCategories[0] || 'General',
                    supplier: '',
                    description: '',
                    images: [],
                    variants: [{
                        id: `v_${Date.now()}${Math.floor(Math.random() * 1000)}`,
                        productId: '',
                        name: 'Standard',
                        costPrice: 0,
                        salePrice: 0,
                        wholesalePrice: 0,
                        quantity: 0,
                        sku: code.match(/^\w+-\w+-\w+$/) ? code : '',
                        barcode: code.match(/^\w+-\w+-\w+$/) ? '' : code,
                        rfidTag: '',
                        warranty: ''
                    }],
                    salesType: 'Both',
                    marketplaceTargets: [],
                    condition: 'Used'
                });
                setIsModalOpen(true);
            }
        }
    };
    
    // Mobile Barcode Scanning Support
    const handleMobileScan = async () => {
        // For mobile devices, we'll use the browser's mediaDevices API to access the camera
        // and decode barcodes using the ZXing library
        
        // Check if the browser supports mediaDevices
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            alert('Your browser does not support camera access. Please use a modern browser with camera permissions enabled.');
            return;
        }
        
        try {
            // Request camera access
            const stream = await navigator.mediaDevices.getUserMedia({ 
                video: { facingMode: 'environment' } // Prefer rear camera
            });
            
            // Create a video element to display the camera feed
            const video = document.createElement('video');
            video.srcObject = stream;
            video.play();
            
            // Create a modal dialog for the scanner
            const modal = document.createElement('div');
            modal.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.8);
                z-index: 10000;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                color: white;
            `;
            
            // Add video container
            const videoContainer = document.createElement('div');
            videoContainer.style.cssText = `
                position: relative;
                width: 90%;
                max-width: 500px;
                height: 70vh;
                border: 2px solid #fff;
                border-radius: 8px;
                overflow: hidden;
            `;
            
            // Add scanning overlay
            const overlay = document.createElement('div');
            overlay.style.cssText = `
                position: absolute;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                width: 80%;
                height: 30%;
                border: 2px solid #00ff00;
                border-radius: 4px;
                box-shadow: 0 0 0 1000px rgba(0, 0, 0, 0.5);
                pointer-events: none;
            `;
            
            // Add instructions
            const instructions = document.createElement('div');
            instructions.style.cssText = `
                margin-top: 20px;
                text-align: center;
                font-size: 18px;
            `;
            instructions.textContent = 'Position barcode in the frame';
            
            // Add close button
            const closeButton = document.createElement('button');
            closeButton.textContent = 'Cancel';
            closeButton.style.cssText = `
                margin-top: 20px;
                padding: 10px 20px;
                background: #ff4444;
                color: white;
                border: none;
                border-radius: 4px;
                font-size: 16px;
                cursor: pointer;
            `;
            
            // Assemble the modal
            videoContainer.appendChild(video);
            videoContainer.appendChild(overlay);
            modal.appendChild(videoContainer);
            modal.appendChild(instructions);
            modal.appendChild(closeButton);
            document.body.appendChild(modal);
            
            // Close handler
            const closeModal = () => {
                // Stop all video streams
                stream.getTracks().forEach(track => track.stop());
                
                // Remove modal
                if (modal.parentNode) {
                    modal.parentNode.removeChild(modal);
                }
                
                // Clear scanning interval if it exists
                if (scanInterval) {
                    clearInterval(scanInterval);
                }
            };
            
            closeButton.addEventListener('click', closeModal);
            
            if (!window.BarcodeDetector) {
                closeModal();
                alert('Camera barcode scanning is not supported in this browser yet. Please use Chrome or Edge on a modern device, or use a handheld scanner/manual entry.');
                return;
            }

            const barcodeDetector = new window.BarcodeDetector({
                formats: ['qr_code', 'code_128', 'ean_13', 'ean_8', 'upc_a', 'upc_e']
            });
            
            // Barcode scanning function
            let scanInterval: NodeJS.Timeout | null = null;
            
            const scanFrame = async () => {
                if (video.readyState === video.HAVE_ENOUGH_DATA) {
                    try {
                        const results = await barcodeDetector.detect(video);
                        const detectedCode = results.find((result) => result.rawValue)?.rawValue;

                        if (detectedCode) {
                            alert(`Barcode detected: ${detectedCode}`);
                            
                            // Process the scanned barcode
                            handleScan(detectedCode);
                            
                            // Close the scanner
                            closeModal();
                        }
                    } catch (err) {
                        console.error('Error decoding barcode:', err);
                    }
                }
            };
            
            // Start scanning when video is ready
            video.addEventListener('play', () => {
                scanInterval = setInterval(scanFrame, 200); // Scan every 200ms
            });
            
        } catch (error) {
            console.error('Error accessing camera:', error);
            alert('Could not access the camera. Please ensure you have granted camera permissions.');
        }
    };
    
    // Bluetooth Handheld Scanner Integration
    const handleBluetoothConnect = async () => {
        // Check if Web Bluetooth is supported
        if (!('bluetooth' in navigator)) {
            alert('Web Bluetooth is not supported in your browser. Please use a modern browser like Chrome.');
            return;
        }
        
        try {
            // Request Bluetooth device with common serial services
            const device = await (navigator as any).bluetooth.requestDevice({
                filters: [
                    { services: ['00001101-0000-1000-8000-00805f9b34fb'] }, // Serial Port Profile
                    { services: ['00001800-0000-1000-8000-00805f9b34fb'] }, // Generic Access
                    { services: ['00001801-0000-1000-8000-00805f9b34fb'] }, // Generic Attribute
                    { namePrefix: 'Scanner' },
                    { namePrefix: 'Barcode' },
                    { namePrefix: 'Handheld' }
                ],
                optionalServices: [
                    '00001101-0000-1000-8000-00805f9b34fb', // Serial Port Profile
                    '00001800-0000-1000-8000-00805f9b34fb', // Generic Access
                    '00001801-0000-1000-8000-00805f9b34fb'  // Generic Attribute
                ]
            });
            
            // Connect to the device
            const server = await device.gatt?.connect();
            if (!server) {
                throw new Error('Failed to connect to Bluetooth device');
            }
            
            // Get the serial service (try common UUIDs)
            let service;
            const serviceUUIDs = [
                '00001101-0000-1000-8000-00805f9b34fb', // Serial Port Profile
                '00001800-0000-1000-8000-00805f9b34fb', // Generic Access
                '00001801-0000-1000-8000-00805f9b34fb'  // Generic Attribute
            ];
            
            for (const uuid of serviceUUIDs) {
                try {
                    service = await server.getPrimaryService(uuid);
                    if (service) break;
                } catch (e) {
                    // Continue to next service
                }
            }
            
            if (!service) {
                throw new Error('Could not find a compatible service on the device');
            }
            
            // Get the characteristic for reading data (try common UUIDs)
            let characteristic;
            const characteristicUUIDs = [
                '00002101-0000-1000-8000-00805f9b34fb', // Common serial characteristic
                '00002a00-0000-1000-8000-00805f9b34fb', // Device Name
                '00002a01-0000-1000-8000-00805f9b34fb'  // Appearance
            ];
            
            for (const uuid of characteristicUUIDs) {
                try {
                    characteristic = await service.getCharacteristic(uuid);
                    if (characteristic) break;
                } catch (e) {
                    // Continue to next characteristic
                }
            }
            
            if (!characteristic) {
                // Try to get any characteristic
                const characteristics = await service.getCharacteristics();
                if (characteristics.length > 0) {
                    characteristic = characteristics[0];
                }
            }
            
            if (!characteristic) {
                throw new Error('Could not find a compatible characteristic on the device');
            }
            
            // Set up event listener for incoming data
            characteristic.addEventListener('characteristicvaluechanged', (event: any) => {
                const value = event.target?.value;
                if (value) {
                    // Convert the received data to string
                    const data = new TextDecoder().decode(value);
                    
                    // Process the scanned barcode
                    // Handheld scanners typically send a carriage return after the barcode
                    if (data.includes('\r') || data.includes('\n')) {
                        const barcode = data.trim();
                        if (barcode) {
                            handleScan(barcode);
                        }
                    }
                }
            });
            
            // Start notifications
            await characteristic.startNotifications();
            
            // Show success message
            alert(`Connected to Bluetooth scanner: ${device.name || 'Unknown Device'}`);
            
        } catch (error) {
            console.error('Bluetooth connection error:', error);
            alert(`Failed to connect to Bluetooth scanner: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    };
    
    // Advanced Filter States
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedProductIds, setSelectedProductIds] = useState<Set<string>>(new Set());
    const [stockFilter, setStockFilter] = useState('all');
    const [supplierFilter, setSupplierFilter] = useState('all');
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [minPrice, setMinPrice] = useState('');
    const [maxPrice, setMaxPrice] = useState('');
    const [conditionFilter, setConditionFilter] = useState('all');
    const [marketplaceFilter, setMarketplaceFilter] = useState('all');
    const [salesTypeFilter, setSalesTypeFilter] = useState('all');
    const [dateRange, setDateRange] = useState<{ start: string; end: string }>({ start: '', end: '' });
    const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);

    const userRole = currentUser?.role;
    const canEdit = userRole === 'super-admin' || userRole === 'admin' || userRole === 'business-owner' || userRole === 'staff';

    const suppliers = useMemo(() => ['all', ...new Set(products.map(p => p.supplier).filter(Boolean))], [products]);
    
    // Pagination state
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 50; // Adjust as needed
    const [visibleRowCount, setVisibleRowCount] = useState(INITIAL_INVENTORY_RENDER_COUNT);
    
    const getBranchStock = useCallback(
        (p: Product) => getProductInventoryStockByStatus(p, currentBranchId, 'Ready'),
        [currentBranchId]
    );

    const getProductStockStatus = (p: Product) => {
        const totalStock = getBranchStock(p);
        if (totalStock === 0) return 'out';
        if (totalStock < appSettings.inventory.lowStockThreshold) return 'low';
        return 'in';
    }

    // Calculate reorder point for a product based on sales velocity and lead time
    const calculateReorderPoint = (p: Product, leadTimeDays: number = 7) => {
        // Calculate average daily sales for this product
        const productSales = sales.filter(sale => 
            sale.items.some(item => item.productId === p.id)
        );
        
        if (productSales.length === 0) return appSettings.inventory.lowStockThreshold;
        
        // Calculate total quantity sold
        const totalSold = productSales.reduce((sum, sale) => {
            return sum + sale.items
                .filter(item => item.productId === p.id)
                .reduce((itemSum, item) => itemSum + item.cartQuantity, 0);
        }, 0);
        
        // Calculate sales period in days
        const firstSaleDate = new Date(Math.min(...productSales.map(s => parseFirebaseDate(s.date).getTime())));
        const lastSaleDate = new Date(Math.max(...productSales.map(s => parseFirebaseDate(s.date).getTime())));
        const salesPeriodDays = Math.ceil((lastSaleDate.getTime() - firstSaleDate.getTime()) / (1000 * 60 * 60 * 24));
        
        if (salesPeriodDays === 0) return appSettings.inventory.lowStockThreshold;
        
        // Calculate average daily sales
        const avgDailySales = totalSold / salesPeriodDays;
        
        // Reorder point = average daily sales * lead time + safety stock
        // For safety stock, we'll use 20% of average daily sales * lead time
        const safetyStock = avgDailySales * leadTimeDays * 0.2;
        const reorderPoint = Math.ceil(avgDailySales * leadTimeDays + safetyStock);
        
        // Ensure reorder point is at least the low stock threshold
        return Math.max(reorderPoint, appSettings.inventory.lowStockThreshold);
    }

    const filteredProducts = useMemo(() =>
        products.filter(p => {
            // Exclude archived products from the main list
            if (p.archived === true) return false;
            
            const lowerSearchTerm = searchTerm.toLowerCase();
            const price = p.variants?.[0]?.salePrice ?? 0;
            
            const matchesSearch = (
                (p.name || '').toLowerCase().includes(lowerSearchTerm) || 
                p.variants.some(v => v.sku?.toLowerCase().includes(lowerSearchTerm)) ||
                p.brand?.toLowerCase().includes(lowerSearchTerm) || 
                p.model?.toLowerCase().includes(lowerSearchTerm) ||
                (p.id || '').toLowerCase().includes(lowerSearchTerm) ||
                p.variants.some(v => v.barcode?.toLowerCase().includes(lowerSearchTerm))
            );
            const matchesStock = stockFilter === 'all' || getProductStockStatus(p) === stockFilter;
            const matchesSupplier = supplierFilter === 'all' || p.supplier === supplierFilter;
            const matchesCategory = categoryFilter === 'all' || p.category === categoryFilter;
            const matchesMinPrice = minPrice === '' || price >= parseFloat(minPrice);
            const matchesMaxPrice = maxPrice === '' || price <= parseFloat(maxPrice);
            const matchesCondition = conditionFilter === 'all' || p.condition === conditionFilter;
            const matchesSalesType = matchesSalesTypeFilter(p.salesType, salesTypeFilter);
            
            // Marketplace filter
            const matchesMarketplace = marketplaceFilter === 'all' || 
                (marketplaceFilter === 'any' && p.marketplaceTargets?.length > 0) ||
                (p.marketplaceTargets?.includes(marketplaceFilter));
            
            // Date range filter
            const productDate = new Date(p.createdAt || p.id); // Fallback to ID for date
            const matchesDateRange = (!dateRange.start || productDate >= new Date(dateRange.start)) && 
                                   (!dateRange.end || productDate <= new Date(dateRange.end));

            return matchesSearch && matchesStock && matchesSupplier && matchesCategory && 
                   matchesMinPrice && matchesMaxPrice && matchesCondition && matchesSalesType && 
                   matchesMarketplace && matchesDateRange;
        }).sort((a, b) => {
            // If sortConfig is null, don't sort
            if (!sortConfig) return 0;
            
            let valA: any = a[sortConfig.key as keyof Product];
            let valB: any = b[sortConfig.key as keyof Product];

            if (sortConfig.key === 'price') {
                valA = a.variants?.[0]?.salePrice ?? 0;
                valB = b.variants?.[0]?.salePrice ?? 0;
            } else if (sortConfig.key === 'stock') {
                valA = getBranchStock(a);
                valB = getBranchStock(b);
            } else {
                valA = (valA || '').toString().toLowerCase();
                valB = (valB || '').toString().toLowerCase();
            }

            if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
            if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
            return 0;
        })
    , [products, searchTerm, stockFilter, supplierFilter, categoryFilter, minPrice, maxPrice, conditionFilter, marketplaceFilter, salesTypeFilter, dateRange, sortConfig, appSettings.inventory.lowStockThreshold, currentBranchId]);

    // Sort the products according to the sortConfig
    const sortedFilteredProducts = useMemo(() => {
        if (!sortConfig) return filteredProducts;
        
        return [...filteredProducts].sort((a, b) => {
            // If sortConfig is null, don't sort
            if (!sortConfig) return 0;
            
            let valA: any = a[sortConfig.key as keyof Product];
            let valB: any = b[sortConfig.key as keyof Product];

            if (sortConfig.key === 'price') {
                valA = a.variants?.[0]?.salePrice ?? 0;
                valB = b.variants?.[0]?.salePrice ?? 0;
            } else if (sortConfig.key === 'stock') {
                valA = getBranchStock(a);
                valB = getBranchStock(b);
            } else {
                valA = (valA || '').toString().toLowerCase();
                valB = (valB || '').toString().toLowerCase();
            }

            if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
            if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
            return 0;
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filteredProducts, sortConfig]);
    
    // Pagination logic
    const totalPages = Math.ceil((sortedFilteredProducts || []).length / itemsPerPage);
    const paginatedProducts = (sortedFilteredProducts || []).slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
    const visiblePaginatedProducts = useMemo(
        () => paginatedProducts.slice(0, visibleRowCount),
        [paginatedProducts, visibleRowCount]
    );

    useEffect(() => {
        setVisibleRowCount(INITIAL_INVENTORY_RENDER_COUNT);
    }, [categoryFilter, currentPage, paginatedProducts.length, searchTerm, sortConfig, stockFilter, supplierFilter]);

    useEffect(() => {
        const sentinel = loadMoreRowsRef.current;
        if (!sentinel || visibleRowCount >= paginatedProducts.length) {
            return;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                if (!entries[0]?.isIntersecting) {
                    return;
                }

                setVisibleRowCount((currentCount) =>
                    Math.min(currentCount + INITIAL_INVENTORY_RENDER_COUNT, paginatedProducts.length)
                );
            },
            {
                rootMargin: '240px 0px',
            }
        );

        observer.observe(sentinel);
        return () => {
            observer.disconnect();
        };
    }, [paginatedProducts.length, visibleRowCount]);
        
    const handleSelect = (productId: string) => {
      setSelectedProductIds(prev => {
        const newSet = new Set(prev);
        if (newSet.has(productId)) newSet.delete(productId);
        else newSet.add(productId);
        return newSet;
      });
    };
  
    const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.checked) {
        setSelectedProductIds(new Set(sortedFilteredProducts ? sortedFilteredProducts.map(p => p.id) : []));
      } else {
        setSelectedProductIds(new Set());
      }
    };

    const openAddModal = () => {
        setEditingProduct(null);
        setIsModalOpen(true);
    };

    const handleBulkArchive = () => {
        if (window.confirm(`Are you sure you want to archive ${selectedProductIds.size} selected products? This will set their quantity to 0.`)) {
            const selectedIds = Array.from(selectedProductIds);
            const productsToArchive = products.filter(p => selectedIds.includes(p.id));
            
            // Archive each product by setting quantity to 0
            productsToArchive.forEach(async (product) => {
                const archivedVariants = product.variants.map(v => ({
                    ...v,
                    quantity: 0,
                    branchStock: {},
                    individualItems: [],
                    availableItems: [],
                    soldItems: []
                }));
                await updateProduct({
                    ...product,
                    variants: archivedVariants,
                    archived: true,
                    live: false
                });
            });
            
            setSelectedProductIds(new Set());
        }
    };
    
    const handleDownloadCSV = () => {
        const productsToExport = selectedProductIds.size > 0
            ? products.filter(p => selectedProductIds.has(p.id))
            : filteredProducts;
    
        if (productsToExport.length === 0) {
            alert("No products to export.");
            return;
        }
    
        const escapeCsvCell = (cell: any) => {
            if (cell === null || cell === undefined) return '';
            const str = String(cell);
            // Escape quotes by doubling them, then wrap in quotes if needed
            if (str.includes(',') || str.includes('"') || str.includes('\n')) {
                return `"${str.replace(/"/g, '""')}"`;
            }
            return str;
        };

        const formatImportBool = (value?: boolean) => value === undefined ? '' : value ? 'yes' : 'no';
        const formatImportDate = (value?: string | Date | null) => {
            if (!value) return '';
            const date = value instanceof Date ? value : new Date(value);
            return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
        };
        const buildImportTemplateRow = (product: Product, variant: ProductVariant) => {
            const row: Record<string, any> = {
                productId: product.id,
                productName: product.name,
                brand: product.brand,
                model: product.model,
                category: product.category,
                supplier: product.supplier,
                date: product.date || '',
                customerId: product.customerId || '',
                description: product.description,
                specs: product.specs || '',
                remark: product.remark || '',
                images: '',
                salesType: product.salesType || '',
                condition: product.condition || '',
                marketplaceTargets: product.marketplaceTargets?.join(';') || '',
                marketingTitle: product.marketingContent?.title || '',
                marketingDescription: product.marketingContent?.description || '',
                marketingTags: '',
                socialMediaCaption: product.marketingContent?.socialMediaPost || '',
                productStatus: product.productStatus || '',
                live: formatImportBool(product.live),
                archived: formatImportBool(product.archived),
                batteryCondition: product.batteryCondition || '',
                canUpgradeRAM: formatImportBool(product.canUpgradeRAM),
                canUpgradeSSD: formatImportBool(product.canUpgradeSSD),
                variantId: variant.id,
                variantName: variant.name,
                sku: variant.sku || '',
                barcode: variant.barcode || '',
                rfidTag: variant.rfidTag || '',
                serialNumber: variant.serialNumber || '',
                batchNumber: variant.batchNumber || '',
                expiryDate: variant.expiryDate || '',
                warranty: variant.warranty || '',
                notes: variant.notes || '',
                processor: variant.processor || '',
                cores: variant.cores ?? '',
                ramSlot1: variant.ramSlot1 || '',
                ramSlot2: variant.ramSlot2 || '',
                ramSlot3: variant.ramSlot3 || '',
                ramSlot4: variant.ramSlot4 || '',
                storage: variant.storage || '',
                storageUpgrade: formatImportBool(variant.storageUpgrade),
                graphicsGpu: variant.graphicsGpu || '',
                resolution: variant.resolution || '',
                touchscreen: formatImportBool(variant.touchscreen),
                webcam: formatImportBool(variant.webcam),
                backlitKb: formatImportBool(variant.backlitKb),
                fingerprint: formatImportBool(variant.fingerprint),
                wifiStandard: variant.wifiStandard || '',
                portType: variant.portType || '',
                simNetwork: variant.simNetwork || '',
                batteryHealth: variant.batteryHealth ?? '',
                batteryCycles: variant.batteryCycles ?? '',
                designCapacity: variant.designCapacity || '',
                fullChargeCap: variant.fullChargeCap || '',
                os: variant.os || '',
                bodyAPhoto: variant.bodyAPhoto || '',
                bodyBPhoto: variant.bodyBPhoto || '',
                bodyCPhoto: variant.bodyCPhoto || '',
                bodyDPhoto: variant.bodyDPhoto || '',
                keyboardTest: variant.keyboardTest || '',
                displayTest: variant.displayTest || '',
                portsTest: variant.portsTest || '',
                speakerTest: variant.speakerTest || '',
                micTest: variant.micTest || '',
                cameraTest: variant.cameraTest || '',
                branchId: '',
                branchStock: variant.branchStock ? JSON.stringify(variant.branchStock) : '',
                qualityCheckpoints: variant.qualityCheckpoints ? JSON.stringify(variant.qualityCheckpoints) : '',
                reorderPoint: variant.reorderPoint ?? '',
                safetyStock: variant.safetyStock ?? '',
                maxStock: variant.maxStock ?? '',
                leadTimeInDays: variant.leadTimeInDays ?? '',
                avgDailyUsage: variant.avgDailyUsage ?? '',
                jitEnabled: formatImportBool(variant.jitEnabled),
                lastRestockDate: formatImportDate(variant.lastRestockDate),
                supplierLeadTime: variant.supplierLeadTime ?? '',
                costPrice: variant.costPrice,
                salePrice: variant.salePrice,
                wholesalePrice: variant.wholesalePrice,
                ecommercePrice: variant.ecommercePrice ?? '',
                quantity: variant.quantity,
                variantMarketingTitle: variant.marketingTitle || '',
                variantMarketingDescription: variant.marketingDescription || '',
                variantMarketingTags: variant.marketingTags?.join(';') || '',
                variantSocialMediaCaption: variant.socialMediaCaption || ''
            };

            return PRODUCT_IMPORT_TEMPLATE_HEADERS.map((header) => escapeCsvCell(row[header] ?? '')).join(',');
        };

        const rows = productsToExport.flatMap(p => p.variants.map(v => buildImportTemplateRow(p, v)));
        const csvContent = [PRODUCT_IMPORT_TEMPLATE_HEADERS.join(','), ...rows].join('\n');
        const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = selectedProductIds.size > 0 ? 'selected_inventory.csv' : 'inventory.csv';
        link.click();
    };

    const handleExportFiltered = () => {
        // Export all filtered products regardless of selection
        const productsToExport = filteredProducts;
    
        if (productsToExport.length === 0) {
            alert("No products to export.");
            return;
        }
    
        const escapeCsvCell = (cell: any) => {
            if (cell === null || cell === undefined) return '';
            const str = String(cell);
            // Escape quotes by doubling them, then wrap in quotes if needed
            if (str.includes(',') || str.includes('"') || str.includes('\n')) {
                return `"${str.replace(/"/g, '""')}"`;
            }
            return str;
        };

        const formatImportBool = (value?: boolean) => value === undefined ? '' : value ? 'yes' : 'no';
        const formatImportDate = (value?: string | Date | null) => {
            if (!value) return '';
            const date = value instanceof Date ? value : new Date(value);
            return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
        };
        const buildImportTemplateRow = (product: Product, variant: ProductVariant) => {
            const row: Record<string, any> = {
                productId: product.id,
                productName: product.name,
                brand: product.brand,
                model: product.model,
                category: product.category,
                supplier: product.supplier,
                date: product.date || '',
                customerId: product.customerId || '',
                description: product.description,
                specs: product.specs || '',
                remark: product.remark || '',
                images: '',
                salesType: product.salesType || '',
                condition: product.condition || '',
                marketplaceTargets: product.marketplaceTargets?.join(';') || '',
                marketingTitle: product.marketingContent?.title || '',
                marketingDescription: product.marketingContent?.description || '',
                marketingTags: '',
                socialMediaCaption: product.marketingContent?.socialMediaPost || '',
                productStatus: product.productStatus || '',
                live: formatImportBool(product.live),
                archived: formatImportBool(product.archived),
                batteryCondition: product.batteryCondition || '',
                canUpgradeRAM: formatImportBool(product.canUpgradeRAM),
                canUpgradeSSD: formatImportBool(product.canUpgradeSSD),
                variantId: variant.id,
                variantName: variant.name,
                sku: variant.sku || '',
                barcode: variant.barcode || '',
                rfidTag: variant.rfidTag || '',
                serialNumber: variant.serialNumber || '',
                batchNumber: variant.batchNumber || '',
                expiryDate: variant.expiryDate || '',
                warranty: variant.warranty || '',
                notes: variant.notes || '',
                processor: variant.processor || '',
                cores: variant.cores ?? '',
                ramSlot1: variant.ramSlot1 || '',
                ramSlot2: variant.ramSlot2 || '',
                ramSlot3: variant.ramSlot3 || '',
                ramSlot4: variant.ramSlot4 || '',
                storage: variant.storage || '',
                storageUpgrade: formatImportBool(variant.storageUpgrade),
                graphicsGpu: variant.graphicsGpu || '',
                resolution: variant.resolution || '',
                touchscreen: formatImportBool(variant.touchscreen),
                webcam: formatImportBool(variant.webcam),
                backlitKb: formatImportBool(variant.backlitKb),
                fingerprint: formatImportBool(variant.fingerprint),
                wifiStandard: variant.wifiStandard || '',
                portType: variant.portType || '',
                simNetwork: variant.simNetwork || '',
                batteryHealth: variant.batteryHealth ?? '',
                batteryCycles: variant.batteryCycles ?? '',
                designCapacity: variant.designCapacity || '',
                fullChargeCap: variant.fullChargeCap || '',
                os: variant.os || '',
                bodyAPhoto: variant.bodyAPhoto || '',
                bodyBPhoto: variant.bodyBPhoto || '',
                bodyCPhoto: variant.bodyCPhoto || '',
                bodyDPhoto: variant.bodyDPhoto || '',
                keyboardTest: variant.keyboardTest || '',
                displayTest: variant.displayTest || '',
                portsTest: variant.portsTest || '',
                speakerTest: variant.speakerTest || '',
                micTest: variant.micTest || '',
                cameraTest: variant.cameraTest || '',
                branchId: '',
                branchStock: variant.branchStock ? JSON.stringify(variant.branchStock) : '',
                qualityCheckpoints: variant.qualityCheckpoints ? JSON.stringify(variant.qualityCheckpoints) : '',
                reorderPoint: variant.reorderPoint ?? '',
                safetyStock: variant.safetyStock ?? '',
                maxStock: variant.maxStock ?? '',
                leadTimeInDays: variant.leadTimeInDays ?? '',
                avgDailyUsage: variant.avgDailyUsage ?? '',
                jitEnabled: formatImportBool(variant.jitEnabled),
                lastRestockDate: formatImportDate(variant.lastRestockDate),
                supplierLeadTime: variant.supplierLeadTime ?? '',
                costPrice: variant.costPrice,
                salePrice: variant.salePrice,
                wholesalePrice: variant.wholesalePrice,
                ecommercePrice: variant.ecommercePrice ?? '',
                quantity: variant.quantity,
                variantMarketingTitle: variant.marketingTitle || '',
                variantMarketingDescription: variant.marketingDescription || '',
                variantMarketingTags: variant.marketingTags?.join(';') || '',
                variantSocialMediaCaption: variant.socialMediaCaption || ''
            };

            return PRODUCT_IMPORT_TEMPLATE_HEADERS.map((header) => escapeCsvCell(row[header] ?? '')).join(',');
        };

        const rows = productsToExport.flatMap(p => p.variants.map(v => buildImportTemplateRow(p, v)));
        const csvContent = [PRODUCT_IMPORT_TEMPLATE_HEADERS.join(','), ...rows].join('\n');
        const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `filtered_inventory_${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
    };

    const handleDownloadImportTemplate = async () => {
        try {
            toast.loading('Preparing import template...', { id: 'product-import-template' });
            const branchImportOptions = (store.branches || [])
                .map((branch) => ({
                    id: branch.id?.trim() || '',
                    name: branch.name?.trim() || branch.id?.trim() || 'Unnamed Branch'
                }))
                .filter((branch, index, all) => branch.id && all.findIndex((candidate) => candidate.id === branch.id) === index);

            const excelJsModule = await import('exceljs/dist/exceljs.bare.min.js');
            const ExcelJS = excelJsModule.default ?? excelJsModule;
            const workbook = new ExcelJS.Workbook();
            workbook.creator = 'JM505 ERP';
            workbook.lastModifiedBy = 'JM505 ERP';
            workbook.created = new Date();
            workbook.modified = new Date();

            const templateSheet = workbook.addWorksheet('Import Template', {
                views: [{ state: 'frozen', ySplit: 3 }]
            });
            const guideSheet = workbook.addWorksheet('Guide', {
                views: [{ state: 'frozen', ySplit: 2 }]
            });
            const groupedSections = PRODUCT_IMPORT_TEMPLATE_COLUMNS.reduce<Record<string, typeof PRODUCT_IMPORT_TEMPLATE_COLUMNS>>((acc, column) => {
                if (!acc[column.section]) {
                    acc[column.section] = [];
                }
                acc[column.section].push(column);
                return acc;
            }, {});

            templateSheet.mergeCells(1, 1, 1, PRODUCT_IMPORT_TEMPLATE_COLUMNS.length);
            const titleCell = templateSheet.getCell(1, 1);
            titleCell.value = 'JM505 Product Import Template';
            titleCell.font = { size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
            titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
            titleCell.fill = {
                type: 'gradient',
                gradient: 'angle',
                degree: 0,
                stops: [
                    { position: 0, color: { argb: 'FF0F172A' } },
                    { position: 1, color: { argb: 'FF1D4ED8' } }
                ]
            };
            templateSheet.getRow(1).height = 24;

            PRODUCT_IMPORT_TEMPLATE_COLUMNS.forEach((column, index) => {
                const cell = templateSheet.getCell(2, index + 1);
                cell.value = column.section;
                cell.font = { bold: true, color: { argb: 'FF0F172A' } };
                cell.alignment = { horizontal: 'center', vertical: 'middle' };
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
                cell.border = {
                    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
                    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
                    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
                    right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
                };
            });

            PRODUCT_IMPORT_TEMPLATE_COLUMNS.forEach((column, index) => {
                const headerCell = templateSheet.getCell(3, index + 1);
                headerCell.value = column.label;
                headerCell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
                headerCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
                headerCell.fill = {
                    type: 'pattern',
                    pattern: 'solid',
                    fgColor: { argb: column.required ? 'FF0F766E' : 'FF334155' }
                };
                headerCell.border = {
                    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
                    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
                    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
                    right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
                };
                templateSheet.getColumn(index + 1).width = column.width ?? 18;
            });
            templateSheet.getRow(3).height = 30;

            const sampleRow = PRODUCT_IMPORT_TEMPLATE_COLUMNS.map((column) => column.example ?? '');
            const sample = templateSheet.addRow(sampleRow);
            sample.height = 40;
            sample.eachCell((cell) => {
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
                cell.font = { color: { argb: 'FF334155' }, italic: true };
                cell.alignment = { vertical: 'top', wrapText: true };
                cell.border = {
                    top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                    left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                    bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                    right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
                };
            });

            const sample2 = templateSheet.addRow([
                'P-DELL-7420',
                'Dell Latitude 7420',
                'Dell',
                'Latitude 7420',
                'Laptop',
                'Trade-In',
                '2026-03-25',
                '',
                'Business ultrabook with Intel 11th Gen CPU.',
                'Core i5, 16GB RAM, 256GB SSD',
                'Cosmetic grade A-',
                '',
                'Both',
                'Used',
                'Shopee;Lazada',
                'Slim Dell business laptop',
                'Professional ultrabook ready for office users.',
                'dell;ultrabook;business',
                'Fresh ready stock',
                'Ready',
                'yes',
                'no',
                '82%',
                'yes',
                'yes',
                'V-DELL-7420-I5',
                'Core i5 / 16GB / 256GB',
                'DEL-7420-I5-16-256',
                '8851204500099',
                'RFID-7420-01',
                '',
                'BATCH-26-03',
                '',
                '30 Days',
                'Office-ready stock',
                'Intel Core i5-1145G7',
                '4',
                '8GB DDR4',
                '8GB DDR4',
                '',
                '',
                '256GB NVMe SSD',
                'yes',
                'Intel Iris Xe',
                '1920x1080',
                'no',
                'yes',
                'yes',
                'yes',
                'Wi-Fi 6',
                'USB-C, USB-A, HDMI',
                '',
                '82',
                '210',
                '63Wh',
                '52Wh',
                'Windows 11 Pro',
                '',
                '',
                '',
                '',
                'pass',
                'pass',
                'pass',
                'pass',
                'pass',
                'pass',
                'MAIN',
                '{"branch-main":1}',
                '[{"id":"qc-key","name":"Keyboard","required":true,"completed":true}]',
                '1',
                '1',
                '4',
                '5',
                '0.2',
                'no',
                '2026-03-20',
                '5',
                '410',
                '559',
                '525',
                '579',
                '1',
                'Dell Latitude 7420 Ready Stock',
                'Balanced spec for office users and students.',
                'dell latitude;16gb ram;ready stock',
                'Clean unit, fully tested'
            ]);
            sample2.height = 42;
            sample2.eachCell((cell) => {
                cell.alignment = { vertical: 'top', wrapText: true };
                cell.border = {
                    top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                    left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                    bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                    right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
                };
            });

            for (let row = 5; row <= 200; row += 1) {
                PRODUCT_IMPORT_TEMPLATE_COLUMNS.forEach((column, columnIndex) => {
                    const cell = templateSheet.getCell(row, columnIndex + 1);
                    cell.alignment = { vertical: 'top', wrapText: true };
                    cell.border = {
                        top: { style: 'thin', color: { argb: 'FFF1F5F9' } },
                        left: { style: 'thin', color: { argb: 'FFF1F5F9' } },
                        bottom: { style: 'thin', color: { argb: 'FFF1F5F9' } },
                        right: { style: 'thin', color: { argb: 'FFF1F5F9' } }
                    };
                    if (row % 2 === 0) {
                        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFCFDFE' } };
                    }
                });
            }

            guideSheet.columns = [
                { width: 24 },
                { width: 90 }
            ];
            guideSheet.mergeCells('A1:B1');
            guideSheet.getCell('A1').value = 'How To Use This Template';
            guideSheet.getCell('A1').font = { size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
            guideSheet.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
            guideSheet.getCell('A1').alignment = { vertical: 'middle', horizontal: 'left' };
            guideSheet.getRow(1).height = 24;

            const guideRows: Array<[string, string]> = [
                ['What to fill', 'Use the "Import Template" sheet for actual import rows. The first sample row shows formatting and the second sample row shows a more complete example.'],
                ['Required fields', PRODUCT_IMPORT_TEMPLATE_COLUMNS.filter((column) => column.required).map((column) => column.key).join(', ')],
                ['No duplicate columns', `This template only includes the official parser fields and excludes duplicate convenience columns such as ${['price', 'qty'].join(', ')}.`],
                ['Delete sample rows', 'Before importing, delete the example product rows under the headers or fully replace them with your real data. If you leave them there, they will be imported as real inventory.'],
                ['Blank productId for new products', 'If productId is blank, the system creates a new product profile and auto-generates a new product ID. This is correct for brand new models not yet in inventory.'],
                ['Blank productId for existing products', 'Do not leave productId blank if the product already exists in inventory and you want to add to the same profile. A blank productId creates a new generated ID, which can create a duplicate product record.'],
                ['How to add into an existing product', 'To import more stock into an existing product profile, use that product’s current productId. Export inventory first if needed, copy the productId, then import using that same ID.'],
                ['How variant matching works', 'If you want rows to land in an existing variant/spec group, use the correct variantId too. Same productId with different variantId creates another variant under that product.'],
                ['Same model on multiple rows', 'Rows with the same productId and same product-level details are intended to stay under the same product profile. Use this when importing many pieces of the same model.'],
                ['Bulk quantity in one row', 'If you are importing generic stock only, you can use one row with quantity greater than 1 and leave serialNumber blank. This records correct stock quantity, but does not create one tracked device record per piece.'],
                ['One row = one device', 'If each physical unit should be tracked separately, use one row per device, set quantity to 1, and fill serialNumber. This gives the best per-device tracking.'],
                ['Serial-number rule', 'If serialNumber is filled, the importer forces quantity to 1 and creates a tracked individual item automatically.'],
                ['Device-level identity', 'For one-row-per-device imports, keep the same productId and variantId for the same model/spec group, but use a unique serialNumber for each piece. The system stores them under one product/variant while tracking each unit separately.'],
                ['Same model, different specs', 'Use the same productId but different variantId values when the model is the same but specs differ, such as 8GB/256GB versus 16GB/512GB.'],
                ['Safe import pattern', 'Best practice: new model = blank productId on first import only. Existing model = always reuse the existing productId. Existing spec group = reuse variantId. Unique physical device = one row with quantity 1 and serialNumber filled.'],
                ['List separators', 'Use semicolons for list-style fields such as images, marketplaceTargets, marketingTags, and variantMarketingTags. Commas also work in many list fields, but semicolons are safer for spreadsheet editing.'],
                ['Branch ID usage', 'Use Branch ID when a row’s Quantity should belong to one specific branch. Branch IDs are listed in the Branch Reference section below and come from Settings > Branches.'],
                ['JSON fields', 'branchStock and qualityCheckpoints accept JSON. Keep valid JSON formatting, including double quotes around keys and string values.'],
                ['Allowed values', 'The guide below lists approved values for fields like salesType, condition, productStatus, yes/no flags, and QC test statuses.'],
                ['Dates', 'Use YYYY-MM-DD for date-like columns such as Intake Date and Last Restock Date.'],
                ['One row per variant', 'Each row represents one product variant. Reuse the same product details across rows when a product has multiple variants.'],
                ['Do not rename headers', 'Keep the header row exactly as downloaded. The importer reads these exact field names. Changing header text can break the import.'],
                ['Do not add random columns', 'Extra unofficial columns are ignored by the official parser and can confuse spreadsheet users. Keep imports inside the provided field set.'],
                ['Branch stock rule', 'If you use branchStock JSON, make sure the quantities make sense with quantity. If both Branch ID and branchStock JSON are filled, branchStock JSON wins.'],
                ['Quality checkpoint rule', 'qualityCheckpoints must be valid JSON objects. If the JSON is invalid, that field is ignored and a warning is produced.'],
                ['Import path', 'After editing, upload the file directly in Inventory > Import CSV. The importer now accepts both the downloaded .xlsx template and CSV exports.']
            ];

            guideRows.forEach(([topic, detail], index) => {
                const row = guideSheet.addRow([topic, detail]);
                row.height = 24;
                row.eachCell((cell, colNumber) => {
                    cell.alignment = { vertical: 'top', wrapText: true };
                    cell.border = {
                        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                        right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
                    };
                    if (index % 2 === 0) {
                        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
                    }
                    if (colNumber === 1) {
                        cell.font = { bold: true, color: { argb: 'FF0F172A' } };
                    }
                });
            });

            const branchReferenceStartRow = guideSheet.rowCount + 2;
            guideSheet.mergeCells(`A${branchReferenceStartRow}:B${branchReferenceStartRow}`);
            guideSheet.getCell(`A${branchReferenceStartRow}`).value = 'Branch Reference';
            guideSheet.getCell(`A${branchReferenceStartRow}`).font = { size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
            guideSheet.getCell(`A${branchReferenceStartRow}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D4ED8' } };
            guideSheet.getCell(`A${branchReferenceStartRow}`).alignment = { vertical: 'middle', horizontal: 'left' };

            const branchHeaderRow = branchReferenceStartRow + 1;
            guideSheet.getCell(`A${branchHeaderRow}`).value = 'Branch ID';
            guideSheet.getCell(`B${branchHeaderRow}`).value = 'Branch Name';
            [guideSheet.getCell(`A${branchHeaderRow}`), guideSheet.getCell(`B${branchHeaderRow}`)].forEach((cell) => {
                cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF334155' } };
                cell.alignment = { vertical: 'middle', horizontal: 'center' };
            });

            const branchRows = branchImportOptions.length
                ? branchImportOptions
                : [{ id: 'MAIN', name: 'Main Store' }];

            branchRows.forEach((branch, index) => {
                const rowNumber = branchHeaderRow + 1 + index;
                guideSheet.getCell(`A${rowNumber}`).value = branch.id;
                guideSheet.getCell(`B${rowNumber}`).value = branch.name;
                [guideSheet.getCell(`A${rowNumber}`), guideSheet.getCell(`B${rowNumber}`)].forEach((cell, cellIndex) => {
                    cell.alignment = { vertical: 'top', wrapText: true };
                    cell.border = {
                        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                        right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
                    };
                    if (index % 2 === 0) {
                        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFCFDFE' } };
                    }
                    if (cellIndex === 0) {
                        cell.font = { bold: true, color: { argb: 'FF0F172A' } };
                    }
                });
            });

            const fieldGuideStartRow = guideSheet.rowCount + 2;
            guideSheet.getCell(`A${fieldGuideStartRow}`).value = 'Field';
            guideSheet.getCell(`B${fieldGuideStartRow}`).value = 'Description / Example';
            [guideSheet.getCell(`A${fieldGuideStartRow}`), guideSheet.getCell(`B${fieldGuideStartRow}`)].forEach((cell) => {
                cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF334155' } };
                cell.alignment = { vertical: 'middle', horizontal: 'center' };
            });

            PRODUCT_IMPORT_TEMPLATE_COLUMNS.forEach((column, index) => {
                const rowNumber = fieldGuideStartRow + 1 + index;
                guideSheet.getCell(`A${rowNumber}`).value = column.key;
                const allowedValues = column.validation?.type === 'list' ? ` Allowed values: ${column.validation.values.join(', ')}.` : '';
                guideSheet.getCell(`B${rowNumber}`).value = `${column.hint}${allowedValues}${column.example ? ` Example: ${column.example}` : ''}`;
                [guideSheet.getCell(`A${rowNumber}`), guideSheet.getCell(`B${rowNumber}`)].forEach((cell, cellIndex) => {
                    cell.alignment = { vertical: 'top', wrapText: true };
                    cell.border = {
                        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                        right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
                    };
                    if (index % 2 === 0) {
                        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFCFDFE' } };
                    }
                    if (cellIndex === 0) {
                        cell.font = { bold: column.required, color: { argb: column.required ? 'FF0F766E' : 'FF334155' } };
                    }
                });
            });

            const buffer = await workbook.xlsx.writeBuffer();
            const blob = new Blob([buffer], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `product_import_template_${new Date().toISOString().slice(0, 10)}.xlsx`;
            link.click();
            URL.revokeObjectURL(url);

            toast.success(`Template ready with ${PRODUCT_IMPORT_TEMPLATE_HEADERS.length} official fields.`, {
                id: 'product-import-template'
            });
        } catch (error) {
            console.error('Template download error:', error);
            toast.error('Failed to generate import template.', { id: 'product-import-template' });
        }
    };

    const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        (async () => {
            try {
                const { parseProductsFromImportCsv, parseProductsFromImportTable } = await import('../utils/productImport');
                const lowerName = file.name.toLowerCase();
                const isExcelFile =
                    lowerName.endsWith('.xlsx') ||
                    file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

                const importResult = isExcelFile
                    ? parseProductsFromImportTable(await readImportTableFromXlsx(file), {
                        mode: 'products',
                        validBranchIds: (store.branches || []).map((branch) => branch.id).filter(Boolean),
                        requireExplicitBranchAssignment: currentBranchId === 'all'
                    })
                    : parseProductsFromImportCsv(await file.text(), {
                        mode: 'products',
                        validBranchIds: (store.branches || []).map((branch) => branch.id).filter(Boolean),
                        requireExplicitBranchAssignment: currentBranchId === 'all'
                    });

                const { products: importedProducts, warnings } = importResult;

                if (!importedProducts.length) {
                    toast.error(warnings[0] || 'No rows imported.');
                    return;
                }

                if (warnings.length) {
                    console.warn('Product import warnings:', warnings);
                }

                await importProducts(importedProducts);
                if (warnings.length) {
                    setImportReport({
                        fileName: file.name,
                        importedCount: importedProducts.length,
                        warnings
                    });
                    toast.success(`Imported ${importedProducts.length} product(s) with ${warnings.length} warning(s).`);
                } else {
                    toast.success(`Imported ${importedProducts.length} product(s).`);
                }
            } catch (error) {
                console.error('Import Error:', error);
                toast.error(error instanceof Error ? error.message : 'Failed to import products.');
            } finally {
                event.target.value = '';
            }
        })();
    };

    const clearFilters = () => {
        setSearchTerm('');
        setCategoryFilter('all');
        setStockFilter('all');
        setSupplierFilter('all');
        setMinPrice('');
        setMaxPrice('');
        setConditionFilter('all');
        setMarketplaceFilter('all');
        setSalesTypeFilter('all');
        setDateRange({ start: '', end: '' });
        setSortConfig({ key: 'name', direction: 'asc' });
    };
    const activeFilterCount =
        (searchTerm.trim() ? 1 : 0) +
        (categoryFilter !== 'all' ? 1 : 0) +
        (stockFilter !== 'all' ? 1 : 0) +
        (supplierFilter !== 'all' ? 1 : 0) +
        (minPrice !== '' ? 1 : 0) +
        (maxPrice !== '' ? 1 : 0) +
        (conditionFilter !== 'all' ? 1 : 0) +
        (marketplaceFilter !== 'all' ? 1 : 0) +
        (salesTypeFilter !== 'all' ? 1 : 0) +
        (dateRange.start ? 1 : 0) +
        (dateRange.end ? 1 : 0) +
        ((sortConfig?.key !== 'name' || sortConfig?.direction !== 'asc') ? 1 : 0);

    const handleGeneratePriceTags = (productIds: string[]) => {
        // Get selected products
        const selectedProducts = products.filter(p => productIds.includes(p.id));
        
        // Generate price tag data
        const priceTags = selectedProducts.flatMap(product => 
            product.variants.map(variant => ({
                productId: product.id,
                productName: product.name,
                variantName: variant.name,
                sku: variant.sku,
                barcode: variant.barcode,
                price: variant.salePrice,
                currency: getCurrencyConfigFromSettings(appSettings).symbol
            }))
        );
        
        // Create a printable HTML page
        const printWindow = window.open('', '_blank');
        if (printWindow) {
            printWindow.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Price Tags</title>
                    <style>
                        body { 
                            font-family: Arial, sans-serif; 
                            margin: 0; 
                            padding: 20px; 
                            background-color: #f5f5f5;
                        }
                        .tag-container {
                            display: grid;
                            grid-template-columns: repeat(3, 1fr);
                            gap: 20px;
                            max-width: 210mm;
                            margin: 0 auto;
                        }
                        .price-tag {
                            border: 1px solid #ddd;
                            border-radius: 8px;
                            padding: 15px;
                            background: white;
                            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
                            text-align: center;
                        }
                        .product-name {
                            font-size: 16px;
                            font-weight: bold;
                            margin-bottom: 10px;
                            color: #333;
                        }
                        .variant-name {
                            font-size: 14px;
                            color: #666;
                            margin-bottom: 15px;
                        }
                        .price {
                            font-size: 24px;
                            font-weight: bold;
                            color: #e74c3c;
                            margin: 10px 0;
                        }
                        .sku {
                            font-size: 12px;
                            color: #888;
                            font-family: monospace;
                        }
                        @media print {
                            body {
                                background-color: white;
                            }
                            .tag-container {
                                grid-template-columns: repeat(3, 1fr);
                            }
                        }
                    </style>
                </head>
                <body>
                    <div class="tag-container">
                        ${priceTags.map(tag => `
                            <div class="price-tag">
                                <div class="product-name">${tag.productName}</div>
                                <div class="variant-name">${tag.variantName}</div>
                                <div class="price">${tag.currency}${tag.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                                <div class="sku">SKU: ${tag.sku || 'N/A'}</div>
                                ${tag.barcode ? `<div class="sku">Barcode: ${tag.barcode}</div>` : ''}
                            </div>
                        `).join('')}
                    </div>
                    <script>
                        window.onload = function() {
                            window.print();
                        }
                    </script>
                </body>
                </html>
            `);
            printWindow.document.close();
        }
    };

    // Show loading state or error
    if (isLoadingProducts) {
        return (
            <div className="space-y-6">
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="animate-pulse space-y-4">
                        <div className="flex items-center justify-between gap-4">
                            <div className="h-8 w-56 rounded-lg bg-slate-200 dark:bg-slate-700" />
                            <div className="h-8 w-32 rounded-lg bg-slate-200 dark:bg-slate-700" />
                        </div>
                        <div className="grid grid-cols-1 gap-3">
                            {[...Array(6)].map((_, index) => (
                                <div key={index} className="h-16 rounded-xl bg-slate-100 dark:bg-slate-700/60" />
                            ))}
                        </div>
                    </div>
                    <p className="mt-4 text-center text-slate-600 dark:text-slate-400">Preparing inventory...</p>
                </div>
            </div>
        );
    }

    if (productsLoadError) {
        return (
            <div className="space-y-6">
                <div className="bg-red-50 dark:bg-red-900/20 p-8 rounded-xl shadow-sm border border-red-200 dark:border-red-800 text-center">
                    <Icon name="alert-triangle" size={48} className="text-red-500 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-red-800 dark:text-red-400 mb-2">Unable to Load Products</h3>
                    <p className="text-red-600 dark:text-red-300 mb-4">{productsLoadError}</p>
                    <button
                        onClick={() => window.location.reload()}
                        className="btn btn-primary"
                    >
                        Refresh Page
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <ActionToolbar 
                buttons={[
                    {
                        id: 'export-selected',
                        label: selectedProductIds.size > 0 ? `Export ${selectedProductIds.size} Selected` : 'Export CSV',
                        icon: (
                            <Icon name="download" size={13} />
                        ),
                        style: 'secondary',
                        onClick: handleDownloadCSV
                    },
                    {
                        id: 'export-filtered',
                        label: `Export Filtered (${filteredProducts.length})`,
                        icon: (
                            <Icon name="file-text" size={13} />
                        ),
                        style: 'secondary',
                        onClick: handleExportFiltered
                    },
                    ...(canEdit ? [
                        {
                            id: 'template',
                            label: 'Template',
                            icon: (
<Icon name="file-text" size={13} />
                            ),
                            style: 'secondary',
                            onClick: handleDownloadImportTemplate
                        },
                        {
                            id: 'import-csv',
                            label: 'Import CSV',
                            icon: (
<Icon name="upload" size={13} />
                            ),
                            style: 'secondary',
                            onClick: () => {
                                document.getElementById('csv-import')?.click();
                            }
                        },
                        {
                            id: 'add-product',
                            label: 'Add Product',
                            icon: (
<Icon name="plus" size={13} />
                            ),
                            style: 'primary',
                            onClick: openAddModal
                        },
                        {
                            id: 'transfer-stock',
                            label: 'Transfer Stock',
                            icon: (
<Icon name="arrow-right" size={13} />
                            ),
                            style: 'secondary',
                            onClick: () => setIsStockTransferModalOpen(true)
                        },
                        {
                            id: 'scan',
                            label: 'Scan',
                            icon: (
                                <Icon name="scan" size={13} />
                            ),
                            style: 'secondary',
                            onClick: handleMobileScan
                        },
                        {
                            id: 'bluetooth',
                            label: 'Bluetooth',
                            icon: (
                                <Icon name="bluetooth" size={13} />
                            ),
                            style: 'secondary',
                            onClick: handleBluetoothConnect
                        },
                        {
                            id: 'purchase-order',
                            label: 'Purchase Order',
                            icon: (
                                <Icon name="file-text" size={13} />
                            ),
                            style: 'secondary',
                            onClick: () => setIsPurchaseOrderModalOpen(true)
                        }
                    ] : [])
                ]}
                className="flex flex-wrap justify-end items-center gap-4"
            />
            {canEdit && (
                <input type="file" id="csv-import" accept=".csv,.xlsx" onChange={handleFileImport} className="hidden" />
              )}

            {/* Advanced Search & Filter Bar */}
            <InventoryCatalogFilters
                title="Filter Inventory"
                subtitle="Use one compact surface for product lookup, stock health, merchandising, and date or price narrowing."
                resultCount={filteredProducts.length}
                onReset={clearFilters}
                activeFilterCount={activeFilterCount}
                searchTerm={searchTerm}
                onSearchTermChange={setSearchTerm}
                searchPlaceholder="Search Name, SKU, Brand, ID..."
                categoryFilter={categoryFilter}
                onCategoryFilterChange={setCategoryFilter}
                categoryOptions={[
                    { value: 'all', label: 'All Categories' },
                    ...productCategories.map((category) => ({ value: category, label: category }))
                ]}
                stockFilter={stockFilter}
                onStockFilterChange={setStockFilter}
                stockOptions={[
                    { value: 'all', label: 'All Statuses' },
                    { value: 'in', label: 'In Stock' },
                    { value: 'low', label: 'Low Stock' },
                    { value: 'out', label: 'Out of Stock' }
                ]}
                salesTypeFilter={salesTypeFilter}
                onSalesTypeFilterChange={setSalesTypeFilter}
                sortValue={sortConfig ? `${sortConfig.key}-${sortConfig.direction}` : 'name-asc'}
                onSortValueChange={(value) => {
                    const [key, direction] = value.split('-');
                    setSortConfig({ key, direction: direction as 'asc' | 'desc' });
                }}
                sortOptions={[
                    { value: 'name-asc', label: 'Name (A-Z)' },
                    { value: 'name-desc', label: 'Name (Z-A)' },
                    { value: 'price-asc', label: 'Price (Low-High)' },
                    { value: 'price-desc', label: 'Price (High-Low)' },
                    { value: 'stock-asc', label: 'Stock (Low-High)' },
                    { value: 'stock-desc', label: 'Stock (High-Low)' }
                ]}
                minPrice={minPrice}
                onMinPriceChange={setMinPrice}
                maxPrice={maxPrice}
                onMaxPriceChange={setMaxPrice}
                collapsible
                defaultExpanded={false}
                extraFields={(
                    <>
                        <CompactFilterField label="Supplier">
                            <CompactFilterSelect value={supplierFilter} onChange={e => setSupplierFilter(e.target.value)}>
                                <option value="all">All Suppliers</option>
                                {suppliers.map(s => <option key={s} value={s} className="capitalize">{s}</option>)}
                            </CompactFilterSelect>
                        </CompactFilterField>
                        <CompactFilterField label="Condition">
                            <CompactFilterSelect value={conditionFilter} onChange={e => setConditionFilter(e.target.value)}>
                                <option value="all">All Conditions</option>
                                <option value="New">New</option>
                                <option value="Used">Used</option>
                            </CompactFilterSelect>
                        </CompactFilterField>
                        <CompactFilterField label="Marketplace">
                            <CompactFilterSelect value={marketplaceFilter} onChange={e => setMarketplaceFilter(e.target.value)}>
                                <option value="all">All Marketplaces</option>
                                <option value="any">Any Marketplace</option>
                                <option value="Shopee-Laptops">Shopee-Laptops</option>
                                <option value="Shopee-Parts">Shopee-Parts</option>
                                <option value="Lazada-Laptops">Lazada-Laptops</option>
                                <option value="Lazada-Parts">Lazada-Parts</option>
                                <option value="Shopee-Casterly">Shopee-Casterly</option>
                                <option value="Lazada-Casterly">Lazada-Casterly</option>
                                <option value="Tiktok-Casterly">Tiktok-Casterly</option>
                                <option value="Meta-JM505">Meta-JM505</option>
                                <option value="Ebay-JM505">Ebay-JM505</option>
                                <option value="Amazon-JM505">Amazon-JM505</option>
                                <option value="Ebay-Casterly">Ebay-Casterly</option>
                                <option value="Amazon-Casterly">Amazon-Casterly</option>
                            </CompactFilterSelect>
                        </CompactFilterField>
                        <CompactFilterField label="Start Date">
                            <CompactFilterInput type="date" value={dateRange.start} onChange={e => setDateRange(prev => ({ ...prev, start: e.target.value }))} />
                        </CompactFilterField>
                        <CompactFilterField label="End Date">
                            <CompactFilterInput type="date" value={dateRange.end} onChange={e => setDateRange(prev => ({ ...prev, end: e.target.value }))} />
                        </CompactFilterField>
                    </>
                )}
            />

                 {canEdit && selectedProductIds.size > 0 && (
                    <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-700 flex flex-wrap justify-between items-center gap-3">
                        <span className="font-medium text-slate-700 dark:text-slate-200 text-sm">{selectedProductIds.size} items selected</span>
                        <div className="flex flex-wrap gap-2">
                            <InventoryIconButton label="Batch Stock" onClick={() => setIsBatchStockModalOpen(true)} type="primary">
                                <Icon name="plus" size={13} />
                            </InventoryIconButton>
                            <InventoryIconButton label="Bulk Edit Info" onClick={() => setIsBulkEditModalOpen(true)} style={{ backgroundColor: '#f59e0b', borderColor: '#f59e0b', color: 'white' }}>
                                <Icon name="edit" size={13} />
                            </InventoryIconButton>
                            <InventoryIconButton label="Bulk Price Update" onClick={() => setIsBulkPriceUpdateModalOpen(true)} style={{ backgroundColor: '#10b981', borderColor: '#10b981', color: 'white' }}>
                                <Icon name="currency-dollar" size={13} />
                            </InventoryIconButton>
                            <InventoryIconButton label="Price Tags" onClick={() => handleGeneratePriceTags(Array.from(selectedProductIds))}>
                                <Icon name="tag" size={13} />
                            </InventoryIconButton>
                            <InventoryIconButton label="QR Codes" onClick={() => handleGenerateQRCodes(Array.from(selectedProductIds))}>
                                <Icon name="grid-3x3" size={13} />
                            </InventoryIconButton>
                            <InventoryIconButton label="Archive Selected" onClick={() => handleBulkArchive()} danger>
                                <Icon name="archive" size={13} />
                            </InventoryIconButton>
                        </div>
                    </div>
                )}

            <div className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
                <div
                    ref={productTableHeaderScrollRef}
                    onScroll={(event) => {
                        if (syncingProductTableScrollRef.current === 'table') {
                            syncingProductTableScrollRef.current = null;
                            return;
                        }
                        syncingProductTableScrollRef.current = 'header';
                        if (productTableScrollRef.current) {
                            productTableScrollRef.current.scrollLeft = event.currentTarget.scrollLeft;
                        }
                    }}
                    className="overflow-x-auto border-b border-slate-200 bg-slate-50/80 dark:border-slate-700 dark:bg-slate-900/30"
                    aria-label="Product list column scrollbar"
                >
                    <div style={{ width: `${productTableScrollWidth}px`, height: '1px' }} />
                </div>
                <div
                    ref={productTableScrollRef}
                    onScroll={(event) => {
                        if (syncingProductTableScrollRef.current === 'header') {
                            syncingProductTableScrollRef.current = null;
                            return;
                        }
                        syncingProductTableScrollRef.current = 'table';
                        if (productTableHeaderScrollRef.current) {
                            productTableHeaderScrollRef.current.scrollLeft = event.currentTarget.scrollLeft;
                        }
                    }}
                    className="overflow-x-auto"
                >
                <table className="w-full min-w-[1180px] text-left text-sm">
                    <thead className="sticky top-0 z-10 bg-slate-50 text-slate-600 dark:bg-slate-900/95 dark:text-slate-300">
                        <tr>
                            {canEdit && (
                                <th className="px-3 py-2.5">
                                    <input
                                        type="checkbox"
                                        checked={sortedFilteredProducts.length > 0 && selectedProductIds.size === sortedFilteredProducts.length}
                                        onChange={() => {
                                            if (selectedProductIds.size === sortedFilteredProducts.length) {
                                                setSelectedProductIds(new Set());
                                            } else {
                                                setSelectedProductIds(new Set(sortedFilteredProducts.map(p => p.id)));
                                            }
                                        }}
                                        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                    />
                                </th>
                            )}
                            <th className="px-3 py-2.5 font-semibold">Image</th>
                            <th className="w-[220px] px-3 py-2.5 font-semibold">
                                <button type="button" onClick={() => setSortConfig(sortConfig?.key === 'name' && sortConfig.direction === 'asc' ? { key: 'name', direction: 'desc' } : { key: 'name', direction: 'asc' })}>
                                    Product {sortConfig?.key === 'name' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}
                                </button>
                            </th>
                            <th className="px-3 py-2.5 font-semibold">
                                <button type="button" onClick={() => setSortConfig(sortConfig?.key === 'brand' && sortConfig.direction === 'asc' ? { key: 'brand', direction: 'desc' } : { key: 'brand', direction: 'asc' })}>
                                    Brand/Model {sortConfig?.key === 'brand' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}
                                </button>
                            </th>
                            <th className="px-3 py-2.5 font-semibold">
                                <button type="button" onClick={() => setSortConfig(sortConfig?.key === 'category' && sortConfig.direction === 'asc' ? { key: 'category', direction: 'desc' } : { key: 'category', direction: 'asc' })}>
                                    Category {sortConfig?.key === 'category' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}
                                </button>
                            </th>
                            <th className="px-3 py-2.5 text-center font-semibold">
                                <button type="button" onClick={() => setSortConfig(sortConfig?.key === 'stock' && sortConfig.direction === 'asc' ? { key: 'stock', direction: 'desc' } : { key: 'stock', direction: 'asc' })}>
                                    {currentBranchId === 'all' ? 'Total Stock' : 'Branch Stock'} {sortConfig?.key === 'stock' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}
                                </button>
                            </th>
                            <th className="px-3 py-2.5 text-right font-semibold">Retail Price</th>
                            <th className="px-3 py-2.5 text-right font-semibold">Wholesale Price</th>
                            <th className="px-3 py-2.5 text-center font-semibold">Variants</th>
                            <th className="px-3 py-2.5 font-semibold">Actions</th>
                            <th className="px-3 py-2.5 font-semibold">Live</th>
                        </tr>
                    </thead>
                    <tbody>
                        {paginatedProducts.length > 0 ? visiblePaginatedProducts.map((record) => {
                            const stockStatus = getProductStockStatus(record);
                            return (
                                  <tr
                                      key={record.id}
                                      className="border-t border-slate-200 dark:border-slate-700"
                                      style={{ contentVisibility: 'auto', containIntrinsicSize: '68px' }}
                                  >
                                    {canEdit && (
                                        <td className="px-3 py-2.5">
                                            <input
                                                type="checkbox"
                                                checked={selectedProductIds.has(record.id)}
                                                onChange={() => handleSelect(record.id)}
                                                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                            />
                                        </td>
                                    )}
                                    <td className="px-3 py-2.5">
                                        <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded bg-slate-100 text-slate-400 dark:bg-slate-700">
                                            {record.images && record.images.length > 0 ? (
                                                <img src={record.images[0]} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async" />
                                            ) : (
                                                <Icon name="image" size={20} className="opacity-30" />
                                            )}
                                        </div>
                                    </td>
                                    <td className="w-[220px] max-w-[220px] px-3 py-2.5">
                                        <button onClick={() => handleViewProduct(record)} className="block w-full truncate text-left font-medium text-slate-900 hover:underline dark:text-white" title={record.name}>
                                            {record.name}
                                        </button>
                                    </td>
                                    <td className="px-3 py-2.5 text-sm text-slate-500 dark:text-slate-400">
                                        <div>{record.brand || '-'}</div>
                                        <div className="text-xs">{record.model}</div>
                                    </td>
                                    <td className="px-3 py-2.5">{record.category}</td>
                                    <td className="px-3 py-2.5 text-center">
                                        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${
                                            stockStatus === 'out' ? 'bg-slate-100 text-slate-800 dark:bg-slate-600 dark:text-slate-200' :
                                            stockStatus === 'low' ? 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300' :
                                            'bg-green-100 text-green-800 dark:bg-green-500/20 dark:text-green-300'
                                        }`}>
                                            {getBranchStock(record)}
                                        </span>
                                    </td>
                                    <td className="px-3 py-2.5 text-right text-sm text-slate-700 dark:text-slate-200">
                                        {getInventoryListPriceSummary(record, 'salePrice')}
                                    </td>
                                    <td className="px-3 py-2.5 text-right text-sm text-slate-700 dark:text-slate-200">
                                        {getInventoryListPriceSummary(record, 'wholesalePrice')}
                                    </td>
                                    <td className="px-3 py-2.5 text-center">{record.variants?.length || 0}</td>
                                    <td className="px-3 py-2.5">
                                        {canEdit ? (
                                            <div className="flex flex-wrap gap-2">
                                                <InventoryIconButton label="Edit Product" type="primary" size="small" onClick={() => { setEditingProduct(record); setIsModalOpen(true); }}>
                                                    <Icon name="edit" size={12} />
                                                </InventoryIconButton>
                                                <InventoryIconButton
                                                    label="Add to Print Queue"
                                                    size="small"
                                                    onClick={() => {
                                                        if (record.variants && record.variants.length > 0) {
                                                            const variant = record.variants[0];
                                                            // Use first individual item if available, fallback to variant
                                                            const firstItem = (variant.individualItems && variant.individualItems.length > 0) ? variant.individualItems[0] : null;
                                                            const specSource = firstItem ?? variant;
                                                            const ram = [
                                                                specSource.ramSlot1,
                                                                specSource.ramSlot2,
                                                                specSource.ramSlot3,
                                                                specSource.ramSlot4,
                                                            ]
                                                                .map((slot) => slot?.trim())
                                                                .filter(Boolean)
                                                                .join(' + ');

                                                            addToPrintQueue({
                                                                productName: record.name,
                                                                variantName: variant.name || 'Standard',
                                                                barcode: variant.barcode || variant.sku || '',
                                                                sku: variant.sku || variant.barcode || '',
                                                                specs: record.specs || '',
                                                                brand: record.brand || '',
                                                                model: record.model || '',
                                                                ram,
                                                                storage: specSource.storage || '',
                                                                cpu: specSource.processor || '',
                                                                gpu: specSource.graphicsGpu || '',
                                                                resolution: specSource.resolution || '',
                                                                touchscreen: specSource.touchscreen ? 'Touch' : '',
                                                                condition: (firstItem?.condition ?? variant.condition ?? record.condition) || '',
                                                                price: variant.salePrice || 0
                                                            });
                                                            alert(`Added "${record.name}" to print queue`);
                                                        } else {
                                                            alert('No variants available for this product');
                                                        }
                                                    }}
                                                >
                                                    <Icon name="printer" size={12} />
                                                </InventoryIconButton>
                                                {!record.archived && (
                                                    <InventoryIconButton
                                                        label="Archive Product"
                                                        size="small"
                                                        danger
                                                        onClick={async () => {
                                                            if (window.confirm(`Archive "${record.name}"? This will set quantity to 0.`)) {
                                                                const archivedVariants = record.variants.map(v => ({
                                                                    ...v,
                                                                    quantity: 0,
                                                                    branchStock: {},
                                                                    individualItems: [],
                                                                    availableItems: [],
                                                                    soldItems: []
                                                                }));
                                                                await updateProduct({
                                                                    ...record,
                                                                    variants: archivedVariants,
                                                                    archived: true,
                                                                    live: false
                                                                });
                                                            }
                                                        }}
                                                    >
                                                        <Icon name="archive" size={12} />
                                                    </InventoryIconButton>
                                                )}
                                            </div>
                                        ) : null}
                                    </td>
                                    <td className="px-3 py-2.5">
                                        <Switch
                                            checked={record.live || false}
                                            onChange={async () => {
                                                console.log('=== INVENTORY LIVE TOGGLE DEBUG ===');
                                                console.log('Toggling live status for product:', record.id);
                                                console.log('Product name:', record.name);
                                                console.log('Current live status:', record.live);
                                                console.log('Full product object:', {
                                                    id: record.id,
                                                    name: record.name,
                                                    live: record.live,
                                                    liveType: typeof record.live
                                                });
                                                await store.toggleProductLiveStatus(record.id);
                                                console.log('===============================');
                                            }}
                                        />
                                    </td>
                                </tr>
                            );
                        }) : (
                            <tr>
                                <td colSpan={canEdit ? 11 : 10} className="px-3 py-8 text-center text-slate-500 dark:text-slate-400">
                                    No products found. Try clearing filters.
                                </td>
                            </tr>
                        )}
                    </tbody>
                  </table>
                  </div>
                  {paginatedProducts.length > visiblePaginatedProducts.length && (
                      <div
                          ref={loadMoreRowsRef}
                          className="border-t border-slate-200 px-4 py-3 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400"
                      >
                          Scroll to load more products...
                      </div>
                  )}
                  <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm dark:border-slate-700">
                    <span className="text-slate-500 dark:text-slate-400">
                        {(currentPage - 1) * itemsPerPage + 1}-{Math.min(currentPage * itemsPerPage, sortedFilteredProducts.length)} of {sortedFilteredProducts.length} items
                    </span>
                    <div className="flex items-center gap-2">
                        <InventoryIconButton label="Previous Page" size="small" onClick={() => setCurrentPage(Math.max(1, currentPage - 1))} disabled={currentPage === 1}>
                            <Icon name="chevron-left" size={12} />
                        </InventoryIconButton>
                        <span className="text-slate-500 dark:text-slate-400">Page {currentPage} of {totalPages}</span>
                        <InventoryIconButton label="Next Page" size="small" onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))} disabled={currentPage === totalPages || totalPages === 0}>
                            <Icon name="chevron-right" size={12} />
                        </InventoryIconButton>
                    </div>
                </div>
            </div>
            
            {isModalOpen && canEdit && (
                <Suspense fallback={null}>
                    <ProductProfileModal product={editingProduct} onClose={() => setIsModalOpen(false)} store={store} />
                </Suspense>
            )}
            {isBulkEditModalOpen && canEdit && (
              <BulkEditModal
                selectedCount={selectedProductIds.size}
                onClose={() => setIsBulkEditModalOpen(false)}
                onUpdate={(updates) => {
                  updateProducts(Array.from(selectedProductIds), updates);
                  setIsBulkEditModalOpen(false);
                  setSelectedProductIds(new Set());
                }}
              />
            )}
            {isBulkPriceUpdateModalOpen && canEdit && (
              <BulkPriceUpdateModal
                selectedProducts={products.filter(p => selectedProductIds.has(p.id))}
                onClose={() => setIsBulkPriceUpdateModalOpen(false)}
                store={store}
              />
            )}
            {isBatchStockModalOpen && canEdit && (
                <BatchStockModal
                    products={products.filter(p => selectedProductIds.has(p.id))}
                    onClose={() => setIsBatchStockModalOpen(false)}
                    store={store}
                    onConfirm={async (adjustments) => {
                        const updatedProducts = applyInventoryLogsToProducts(
                            products.filter((product) => selectedProductIds.has(product.id)),
                            adjustments
                        );
                        await Promise.all(updatedProducts.map((product) => updateProduct(product)));
                        await Promise.all(adjustments.map((adjustment) => addInventoryLog(adjustment)));
                        setIsBatchStockModalOpen(false);
                        setSelectedProductIds(new Set());
                    }}
                />
            )}
            {isStockTransferModalOpen && canEdit && (
                <StockTransferModal
                    products={products}
                    onClose={() => setIsStockTransferModalOpen(false)}
                    store={store}
                    onConfirm={async (sourceLogs, destinationLogs) => {
                        const transferLogs = [...sourceLogs, ...destinationLogs];
                        const updatedProducts = applyInventoryLogsToProducts(products, transferLogs);
                        await Promise.all(updatedProducts.map((product) => updateProduct(product)));
                        await Promise.all(transferLogs.map((log) => addInventoryLog(log)));
                        setIsStockTransferModalOpen(false);
                        setSelectedProductIds(new Set());
                    }}
                />
            )}
            {isPurchaseOrderModalOpen && canEdit && (
                <Suspense fallback={null}>
                    <PurchaseOrderModal
                        products={products}
                        onClose={() => setIsPurchaseOrderModalOpen(false)}
                        store={store}
                        onCreate={(order) => {
                            store.addPurchaseOrder(order);
                            setIsPurchaseOrderModalOpen(false);
                        }}
                    />
                </Suspense>
            )}
            {importReport && (
                <ProductImportReportModal
                    report={importReport}
                    onClose={() => setImportReport(null)}
                />
            )}
        </div>
    );
};

// ... (Other internal components like BatchStockModal, BulkEditModal, ProductDetail, StockHistoryView, PrintLabelsView remain unchanged but ensure they use standard classes)
// ... Include previous implementations for BatchStockModal, BulkEditModal etc.
// ...
// ... For brevity in response, assuming rest of file is kept and only tab/styling logic is key.
// But to be safe, I will include the full file content with the fixes.

const SerialNumberTrackingView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { products, currentBranchId } = store;
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'available' | 'sold'>('all');

    const serialRows = useMemo(() => {
        return products
            .filter((product) => product.archived !== true)
            .flatMap((product) =>
                product.variants.flatMap((variant) => {
                    const branchQuantity = currentBranchId === 'all'
                        ? (variant?.individualItems && variant?.availableItems ? variant.availableItems.length : variant?.quantity ?? 0)
                        : (variant?.branchStock?.[currentBranchId] ?? 0);

                    return (variant.individualItems || []).map((item) => ({
                        productId: product.id,
                        productName: product.name,
                        variantName: variant.name || 'Standard',
                        sku: variant.sku || '',
                        itemId: item.id,
                        serialNumber: item.serialNumber || '',
                        barcode: item.barcode || '',
                        rfidTag: item.rfidTag || '',
                        location: item.location || '',
                        status: item.sold ? 'sold' : 'available',
                        condition: item.condition || product.condition || '',
                        branchQuantity
                    }));
                })
            )
            .filter((row) => {
                const lowerSearchTerm = searchTerm.trim().toLowerCase();
                const matchesSearch = !lowerSearchTerm ||
                    row.productName.toLowerCase().includes(lowerSearchTerm) ||
                    row.variantName.toLowerCase().includes(lowerSearchTerm) ||
                    row.serialNumber.toLowerCase().includes(lowerSearchTerm) ||
                    row.barcode.toLowerCase().includes(lowerSearchTerm) ||
                    row.rfidTag.toLowerCase().includes(lowerSearchTerm) ||
                    row.itemId.toLowerCase().includes(lowerSearchTerm);
                const matchesStatus = statusFilter === 'all' || row.status === statusFilter;
                return matchesSearch && matchesStatus;
            });
    }, [products, currentBranchId, searchTerm, statusFilter]);

    return (
        <div className="space-y-6">
            <div>
                <p className="text-slate-500 dark:text-slate-400 mt-1">Track device-level serials, barcodes, RFID tags, and availability.</p>
            </div>

            <CompactFilterBar
                title="Serial Filters"
                subtitle="Search tracked device IDs, serial numbers, barcodes, and RFID tags."
                onReset={() => {
                    setSearchTerm('');
                    setStatusFilter('all');
                }}
                resetLabel="Clear Filters"
                activeFilterCount={(searchTerm.trim() ? 1 : 0) + (statusFilter !== 'all' ? 1 : 0)}
                summary={(
                    <div className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-900/70 dark:text-slate-300">
                        {serialRows.length} tracked items
                    </div>
                )}
            >
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <CompactFilterField label="Search">
                        <CompactFilterInput
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Search product, serial, barcode, RFID, or Device ID..."
                        />
                    </CompactFilterField>
                    <CompactFilterField label="Status">
                        <CompactFilterSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'all' | 'available' | 'sold')}>
                            <option value="all">All</option>
                            <option value="available">Available</option>
                            <option value="sold">Sold</option>
                        </CompactFilterSelect>
                    </CompactFilterField>
                </div>
            </CompactFilterBar>

            <div className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[980px] text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                            <tr>
                                <th className="p-3">Product</th>
                                <th className="p-3">Variant</th>
                                <th className="p-3">Device ID</th>
                                <th className="p-3">Serial</th>
                                <th className="p-3">Barcode</th>
                                <th className="p-3">RFID</th>
                                <th className="p-3">Location</th>
                                <th className="p-3 text-center">Condition</th>
                                <th className="p-3 text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {serialRows.length > 0 ? serialRows.map((row) => (
                                <tr key={row.itemId} className="border-t border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/40">
                                    <td className="p-3 font-medium text-slate-900 dark:text-white">{row.productName}</td>
                                    <td className="p-3 text-slate-600 dark:text-slate-400">
                                        <div>{row.variantName}</div>
                                        <div className="text-xs">{row.sku || 'No SKU'}</div>
                                    </td>
                                    <td className="p-3 font-mono text-xs text-slate-500">{row.itemId}</td>
                                    <td className="p-3">{row.serialNumber || '-'}</td>
                                    <td className="p-3">{row.barcode || '-'}</td>
                                    <td className="p-3">{row.rfidTag || '-'}</td>
                                    <td className="p-3">{row.location || '-'}</td>
                                    <td className="p-3 text-center">{row.condition || '-'}</td>
                                    <td className="p-3 text-center">
                                        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${row.status === 'sold' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' : 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'}`}>
                                            {row.status === 'sold' ? 'Sold' : 'Available'}
                                        </span>
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={9} className="p-8 text-center text-slate-500 dark:text-slate-400">
                                        No tracked serial/device records found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

const LowStockAlertsView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { products, appSettings, currentBranchId } = store;
    const [alertType, setAlertType] = useState<'low-stock' | 'safety-stock'>('low-stock');
    const activeProducts = useMemo(() => products.filter((product) => product.archived !== true), [products]);
    
    // Calculate low stock items
    const lowStockItems = useMemo(() => {
        const items: {
            product: Product;
            variant: ProductVariant;
            currentStock: number;
            threshold: number;
            daysUntilOutOfStock?: number;
        }[] = [];
        
        // Create a map of variant sales to avoid repeated filtering
        const variantSalesMap = new Map<string, any[]>();
        store.sales.forEach(sale => {
            sale.items.forEach(item => {
                if (!variantSalesMap.has(item.id)) {
                    variantSalesMap.set(item.id, []);
                }
                variantSalesMap.get(item.id)?.push(sale);
            });
        });
        
        activeProducts.forEach(product => {
            product.variants.forEach(variant => {
              const currentStock = currentBranchId === 'all' ? 
                (variant?.individualItems && variant?.availableItems ? variant.availableItems.length : variant?.quantity ?? 0) : 
                (variant?.branchStock?.[currentBranchId] ?? 0);
                const threshold = appSettings.inventory.lowStockThreshold;
                
                if (currentStock < threshold && currentStock > 0) {
                    // Calculate days until out of stock based on average daily sales
                    const variantSales = variantSalesMap.get(variant.id) || [];
                    
                    if (variantSales.length > 0) {
                        // Calculate total quantity sold
                        const totalSold = variantSales.reduce((sum, sale) => {
                            return sum + sale.items
                                .filter(item => item.id === variant.id)
                                .reduce((itemSum, item) => itemSum + item.cartQuantity, 0);
                        }, 0);
                        
                        // Calculate sales period in days
                        const firstSaleDate = new Date(Math.min(...variantSales.map(s => parseFirebaseDate(s.date).getTime())));
                        const lastSaleDate = new Date(Math.max(...variantSales.map(s => parseFirebaseDate(s.date).getTime())));
                        const salesPeriodDays = Math.ceil((lastSaleDate.getTime() - firstSaleDate.getTime()) / (1000 * 60 * 60 * 24));
                        
                        if (salesPeriodDays > 0) {
                            // Calculate average daily sales
                            const avgDailySales = totalSold / salesPeriodDays;
                            
                            // Calculate days until out of stock
                            const daysUntilOutOfStock = avgDailySales > 0 ? Math.ceil(currentStock / avgDailySales) : undefined;
                            
                            items.push({
                                product,
                                variant,
                                currentStock,
                                threshold,
                                daysUntilOutOfStock
                            });
                        } else {
                            items.push({
                                product,
                                variant,
                                currentStock,
                                threshold
                            });
                        }
                    } else {
                        items.push({
                            product,
                            variant,
                            currentStock,
                            threshold
                        });
                    }
                }
            });
        });
        
        // Sort by criticality (lowest stock first, then by days until out of stock)
        return items.sort((a, b) => {
            // First sort by stock level relative to threshold
            const aStockRatio = a.currentStock / a.threshold;
            const bStockRatio = b.currentStock / b.threshold;
            
            if (aStockRatio !== bStockRatio) {
                return aStockRatio - bStockRatio;
            }
            
            // If stock ratios are equal, sort by days until out of stock (if available)
            if (a.daysUntilOutOfStock !== undefined && b.daysUntilOutOfStock !== undefined) {
                return a.daysUntilOutOfStock - b.daysUntilOutOfStock;
            }
            
            // If one has daysUntilOutOfStock and the other doesn't, prioritize the one with the value
            if (a.daysUntilOutOfStock !== undefined) return -1;
            if (b.daysUntilOutOfStock !== undefined) return 1;
            
            // If neither has daysUntilOutOfStock, sort by current stock
            return a.currentStock - b.currentStock;
        });
    }, [activeProducts, appSettings.inventory.lowStockThreshold, currentBranchId, store.sales]);
    
    // Calculate safety stock violations
    const safetyStockAlerts = useMemo(() => {
        const items: {
            product: Product;
            variant: ProductVariant;
            currentStock: number;
            safetyStock: number;
            daysUntilCritical?: number;
        }[] = [];
        
        // Use the same approach as lowStockItems to avoid duplication
        const variantSalesMap = new Map<string, any[]>();
        store.sales.forEach(sale => {
            sale.items.forEach(item => {
                if (!variantSalesMap.has(item.id)) {
                    variantSalesMap.set(item.id, []);
                }
                variantSalesMap.get(item.id)?.push(sale);
            });
        });
        
        activeProducts.forEach(product => {
            product.variants.forEach(variant => {
              const currentStock = currentBranchId === 'all' ? 
                              (variant?.individualItems && variant?.availableItems ? variant.availableItems.length : variant?.quantity ?? 0) : 
                              (variant?.branchStock?.[currentBranchId] ?? 0);
                const safetyStock = variant.safetyStock || 0;
                
                if (safetyStock > 0 && currentStock < safetyStock) {
                    // Calculate days until safety stock is breached
                    const variantSales = variantSalesMap.get(variant.id) || [];
                    
                    let daysUntilCritical: number | undefined;
                    if (variantSales.length > 0) {
                        const totalSold = variantSales.reduce((sum, sale) => {
                            return sum + sale.items
                                .filter(item => item.id === variant.id)
                                .reduce((itemSum, item) => itemSum + item.cartQuantity, 0);
                        }, 0);
                        
                        const firstSaleDate = new Date(Math.min(...variantSales.map(s => parseFirebaseDate(s.date).getTime())));
                        const lastSaleDate = new Date(Math.max(...variantSales.map(s => parseFirebaseDate(s.date).getTime())));
                        const salesPeriodDays = Math.ceil((lastSaleDate.getTime() - firstSaleDate.getTime()) / (1000 * 60 * 60 * 24));
                        
                        if (salesPeriodDays > 0) {
                            const avgDailySales = totalSold / salesPeriodDays;
                            const stockBelowSafety = safetyStock - currentStock;
                            daysUntilCritical = avgDailySales > 0 ? Math.ceil(stockBelowSafety / avgDailySales) : undefined;
                        }
                    }
                    
                    items.push({
                        product,
                        variant,
                        currentStock,
                        safetyStock,
                        daysUntilCritical
                    });
                }
            });
        });
        
        return items.sort((a, b) => {
            const aStockRatio = a.currentStock / a.safetyStock;
            const bStockRatio = b.currentStock / b.safetyStock;
            return aStockRatio - bStockRatio;
        });
    }, [activeProducts, currentBranchId, store.sales]);
    
    // Select which alerts to display
    const displayAlerts = alertType === 'low-stock' ? lowStockItems : safetyStockAlerts;
    const safetyStockCount = safetyStockAlerts.length;
    
    // Format currency
    const formatCurrency = (amount: number) => {
        const currencyConfig = getCurrencyConfigFromSettings(appSettings);
        return formatCurrencyNew(amount, currencyConfig);
    };
    
    // Get stock status for styling
    const getStockStatusClass = (currentStock: number, threshold: number) => {
        const ratio = currentStock / threshold;
        if (ratio <= 0.25) return 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400';
        if (ratio <= 0.5) return 'bg-orange-100 text-orange-800 dark:bg-orange-900/20 dark:text-orange-400';
        return 'bg-amber-100 text-amber-800 dark:bg-amber-900/20 dark:text-amber-400';
    };
    
    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">Monitor low stock and safety stock violations</p>
                </div>
                <div className="flex gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
                    <button
                        onClick={() => setAlertType('low-stock')}
                        className={`px-4 py-2 text-sm font-medium rounded transition-colors ${
                            alertType === 'low-stock'
                                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                        Low Stock ({lowStockItems.length})
                    </button>
                    <button
                        onClick={() => setAlertType('safety-stock')}
                        className={`px-4 py-2 text-sm font-medium rounded transition-colors ${
                            alertType === 'safety-stock'
                                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                        Safety Stock ({safetyStockCount})
                    </button>
                </div>
            </div>
            {/* Summary Cards */}
            {alertType === 'low-stock' ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Total Low Stock Items</div>
                        <div className="text-2xl font-bold text-slate-900 dark:text-white">{lowStockItems.length}</div>
                    </div>
                    <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Critical Items</div>
                        <div className="text-2xl font-bold text-slate-900 dark:text-white">
                            {lowStockItems.filter(item => item.currentStock / item.threshold <= 0.25).length}
                        </div>
                    </div>
                    <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Threshold Value</div>
                        <div className="text-2xl font-bold text-slate-900 dark:text-white">{appSettings.inventory.lowStockThreshold}</div>
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Safety Stock Violations</div>
                        <div className="text-2xl font-bold text-slate-900 dark:text-white">{safetyStockAlerts.length}</div>
                    </div>
                    <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Critical Violations</div>
                        <div className="text-2xl font-bold text-slate-900 dark:text-white">
                            {safetyStockAlerts.filter(item => item.currentStock <= 0).length}
                        </div>
                    </div>
                    <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Total Value at Risk</div>
                        <div className="text-2xl font-bold text-slate-900 dark:text-white">
                            {formatCurrency(safetyStockAlerts.reduce((sum, item) => sum + ((item.safetyStock - item.currentStock) * item.variant.costPrice), 0))}
                        </div>
                    </div>
                </div>
            )}
            
            {/* Alerts Table */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="p-5 border-b border-slate-200 dark:border-slate-700">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                        {alertType === 'low-stock' ? 'Low Stock Items' : 'Safety Stock Violations'}
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                        {alertType === 'low-stock' ? 'Sorted by criticality (lowest stock first)' : 'Items below safety stock level'}
                    </p>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-sm">
                            <tr>
                                <th className="p-4">Product</th>
                                <th className="p-4">Variant</th>
                                <th className="p-4 text-center">Current Stock</th>
                                <th className="p-4 text-center">{alertType === 'low-stock' ? 'Threshold' : 'Safety Stock'}</th>
                                <th className="p-4 text-center">{alertType === 'low-stock' ? 'Days Until Out' : 'Days to Critical'}</th>
                                <th className="p-4 text-right">Value</th>
                                <th className="p-4 text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {displayAlerts.length > 0 ? (
                                displayAlerts.map((item) => {
                                    const displayItem = item as any;
                                    const isLowStock = alertType === 'low-stock';
                                    const threshold = isLowStock ? displayItem.threshold : displayItem.safetyStock;
                                    const daysValue = isLowStock ? displayItem.daysUntilOutOfStock : displayItem.daysUntilCritical;
                                    
                                    return (
                                        <tr key={`${displayItem.product.id}-${displayItem.variant.id}`} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                            <td className="p-4 font-medium">{displayItem.product.name}</td>
                                            <td className="p-4">
                                                <div>{displayItem.variant.name}</div>
                                                <div className="text-xs text-slate-500">{displayItem.variant.sku || 'No SKU'}</div>
                                            </td>
                                            <td className="p-4 text-center font-bold">{displayItem.currentStock}</td>
                                            <td className="p-4 text-center">{threshold}</td>
                                            <td className="p-4 text-center">
                                                {daysValue !== undefined ? (
                                                    <span className={daysValue <= 3 ? 'text-red-600 dark:text-red-400 font-bold' : ''}>
                                                        {daysValue} days
                                                    </span>
                                                ) : (
                                                    <span className="text-slate-400">N/A</span>
                                                )}
                                            </td>
                                            <td className="p-4 text-right">
                                                {formatCurrency(displayItem.currentStock * displayItem.variant.costPrice)}
                                            </td>
                                            <td className="p-4 text-center">
                                                <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                                                    isLowStock
                                                        ? getStockStatusClass(displayItem.currentStock, displayItem.threshold)
                                                        : displayItem.currentStock <= 0
                                                        ? 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400'
                                                        : 'bg-orange-100 text-orange-800 dark:bg-orange-900/20 dark:text-orange-400'
                                                }`}>
                                                    {isLowStock
                                                        ? (displayItem.currentStock / displayItem.threshold <= 0.25 ? 'Critical' :
                                                           displayItem.currentStock / displayItem.threshold <= 0.5 ? 'Low' : 'Warning')
                                                        : (displayItem.currentStock <= 0 ? 'Critical' : 'Below Safety')
                                                    }
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan={7} className="p-8 text-center text-slate-500 dark:text-slate-400">
                                        {alertType === 'low-stock'
                                            ? 'No low stock items found. All items are above the threshold.'
                                            : 'No safety stock violations. All items are above their safety levels.'
                                        }
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            
            {/* Action Recommendations */}
            {lowStockItems.length > 0 && (
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <h3 className="font-bold text-slate-900 dark:text-white mb-4">Action Recommendations</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                            <h4 className="font-bold text-blue-800 dark:text-blue-200 mb-2">Reorder Priority</h4>
                            <p className="text-sm text-blue-700 dark:text-blue-300">
                                Focus on critical items (red status) first. These are expected to run out soon.
                            </p>
                        </div>
                        <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
                            <h4 className="font-bold text-amber-800 dark:text-amber-200 mb-2">Supplier Contact</h4>
                            <p className="text-sm text-amber-700 dark:text-amber-300">
                                Review supplier lead times and place orders accordingly.
                            </p>
                        </div>
                        <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                            <h4 className="font-bold text-green-800 dark:text-green-200 mb-2">Inventory Review</h4>
                            <p className="text-sm text-green-700 dark:text-green-300">
                                Consider adjusting the low stock threshold for frequently low items.
                            </p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const BatchStockModal: React.FC<{
    products: Product[];
    onClose: () => void;
    store: AppStore;
    onConfirm: (adjustments: Omit<InventoryLog, 'id'|'date'>[]) => void;
}> = ({ products, onClose, store, onConfirm }) => {
    // ... (Same implementation)
    const { branches, currentBranchId } = store;
    const [mode, setMode] = useState<'add' | 'remove'>('add');
    const [adjustments, setAdjustments] = useState<Record<string, number>>({});
    const [reason, setReason] = useState('');
    const [barcodeInput, setBarcodeInput] = useState('');
    const [scanLog, setScanLog] = useState<string[]>([]);
    const [targetBranchId, setTargetBranchId] = useState(currentBranchId === 'all' ? branches[0].id : currentBranchId);
    const inputRef = useRef<HTMLInputElement>(null);

    // Universal Barcode Scanner for Batch Stock Modal
    const {
        isScanning: isBatchScanning,
        lastScan: lastBatchScan,
        handleKeyDown: handleBatchKeyDown,
        clearLastScan: clearLastBatchScan
    } = useBarcodeScanner({
        onScan: (result) => {
            if (mode !== 'remove') return; // Only for remove mode
            
            const currentRemoval = adjustments[result.variantId] || 0;
            const branchStock = result.stockByBranch[targetBranchId] || 0;
            
            if (branchStock < (currentRemoval + 1)) {
                alert(`Cannot remove more than current branch stock (${branchStock}) for ${result.name} - ${result.variantName}`);
            } else {
                setAdjustments(prev => ({
                    ...prev,
                    [result.variantId]: (prev[result.variantId] || 0) + 1
                }));
                setScanLog(prev => [`Scanned: ${result.variantName} (${result.barcode})`, ...prev].slice(0, 5));
                toast.success(`Added to removal: ${result.name} - ${result.variantName}`);
            }
            clearLastBatchScan();
        },
        onError: (error) => {
            if (error.type === 'not_found') {
                alert("Barcode not found in selected products.");
            }
        },
        autoFocus: false
    });

    // Attach barcode scanner listener
    useEffect(() => {
        window.addEventListener('keydown', handleBatchKeyDown);
        return () => window.removeEventListener('keydown', handleBatchKeyDown);
    }, [handleBatchKeyDown]);

    const variants = useMemo(() => products.flatMap(p => p.variants.map(v => ({...v, productName: p.name}))), [products]);

    // Reset adjustments when switching modes
    const prevModeRef = React.useRef(mode);
    
    useEffect(() => {
        const prevMode = prevModeRef.current;
        // Only reset when mode actually changes
        if (mode !== prevMode) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setAdjustments({});
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setScanLog([]);
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setBarcodeInput('');
            if (mode === 'remove') {
                setTimeout(() => inputRef.current?.focus(), 100);
            }
        }
        prevModeRef.current = mode;
    }, [mode]);

    const handleAdjustmentChange = (variantId: string, qty: number) => {
        setAdjustments(prev => ({
            ...prev,
            [variantId]: qty
        }));
    };

    const handleBarcodeScan = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            const code = barcodeInput.trim().toLowerCase();
            if (!code) return;

            const matchedVariant = variants.find(v => 
                (v.barcode && v.barcode.toLowerCase() === code) || 
                (v.sku && v.sku.toLowerCase() === code)
            );

            if (matchedVariant) {
                const currentRemoval = adjustments[matchedVariant.id] || 0;
                const branchStock = matchedVariant.branchStock?.[targetBranchId] || 0;
                
              if ( (branchStock ?? 0) < (currentRemoval + 1) ) {
                    alert(`Cannot remove more than current branch stock (${branchStock}) for ${matchedVariant.productName} - ${matchedVariant.name}`);
                } else {
                    setAdjustments(prev => ({
                        ...prev,
                        [matchedVariant.id]: (prev[matchedVariant.id] || 0) + 1
                    }));
                    setScanLog(prev => [`Scanned: ${matchedVariant.name} (${code})`, ...prev].slice(0, 5));
                    const audio = new Audio('data:audio/wav;base64,UklGRl9vT19XQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YU');
                    audio.play().catch(() => {});
                }
            } else {
                alert("Barcode not found in selected products.");
            }
            setBarcodeInput('');
        }
    };

    const handleConfirm = () => {
        const logs: Omit<InventoryLog, 'id'|'date'>[] = [];
        
        Object.entries(adjustments).forEach(([variantId, qty]) => {
            const quantity = Number(qty);
            if (quantity > 0) {
                const variant = variants.find(v => v.id === variantId);
                if (variant) {
                    logs.push({
                        productId: variant.productId,
                        variantId: variantId,
                        branchId: targetBranchId,
                        type: mode === 'add' ? 'Shipment' : 'Adjustment',
                        quantityChange: mode === 'add' ? quantity : -quantity,
                        notes: `Batch ${mode}: ${reason}`
                    });
                }
            }
        });

        if (logs.length === 0) return alert("No adjustments to save.");
        onConfirm(logs);
    };

    const handleGenerateTransferSlip = () => {
        // Generate a transfer slip for the current adjustments
        const transferItems = Object.entries(adjustments)
            .filter(([_, qty]) => Number(qty) > 0)
            .map(([variantId, qty]) => {
                const variant = variants.find(v => v.id === variantId);
                return variant ? {
                    productName: variant.productName,
                    variantName: variant.name,
                    sku: variant.sku,
                    quantity: Number(qty)
                } : null;
            })
            .filter(Boolean) as { productName: string; variantName: string; sku: string; quantity: number }[];

        if (transferItems.length === 0) {
            alert("No items to transfer.");
            return;
        }

        // Create printable transfer slip
        const printWindow = window.open('', '_blank');
        if (printWindow) {
            const currentDate = new Date().toLocaleDateString();
            const targetBranch = branches.find(b => b.id === targetBranchId)?.name || 'Unknown';
            
            printWindow.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Stock Transfer Slip</title>
                    <style>
                        body { 
                            font-family: Arial, sans-serif; 
                            margin: 40px; 
                            color: #333;
                        }
                        .header {
                            text-align: center;
                            border-bottom: 2px solid #333;
                            padding-bottom: 20px;
                            margin-bottom: 30px;
                        }
                        .title {
                            font-size: 24px;
                            font-weight: bold;
                        }
                        .details {
                            display: flex;
                            justify-content: space-between;
                            margin-bottom: 30px;
                        }
                        .detail-item {
                            margin-bottom: 10px;
                        }
                        .detail-label {
                            font-weight: bold;
                            display: inline-block;
                            width: 120px;
                        }
                        table {
                            width: 100%;
                            border-collapse: collapse;
                            margin-top: 20px;
                        }
                        th, td {
                            border: 1px solid #ddd;
                            padding: 12px;
                            text-align: left;
                        }
                        th {
                            background-color: #f2f2f2;
                            font-weight: bold;
                        }
                        .signature-section {
                            margin-top: 50px;
                            display: flex;
                            justify-content: space-between;
                        }
                        .signature-box {
                            width: 45%;
                            border-top: 1px solid #333;
                            padding-top: 10px;
                            text-align: center;
                        }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <div class="title">STOCK TRANSFER SLIP</div>
                        <div>Date: ${currentDate}</div>
                    </div>
                    
                    <div class="details">
                        <div>
                            <div class="detail-item">
                                <span class="detail-label">From:</span>
                                <span>Central Warehouse</span>
                            </div>
                            <div class="detail-item">
                                <span class="detail-label">To:</span>
                                <span>${targetBranch}</span>
                            </div>
                        </div>
                        <div>
                            <div class="detail-item">
                                <span class="detail-label">Transfer ID:</span>
                                <span>TR-${Date.now()}</span>
                            </div>
                            <div class="detail-item">
                                <span class="detail-label">Prepared By:</span>
                                <span>${store.currentUser?.name || 'User'}</span>
                            </div>
                        </div>
                    </div>
                    
                    <table>
                        <thead>
                            <tr>
                                <th>Product Name</th>
                                <th>Variant</th>
                                <th>SKU</th>
                                <th>Quantity</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${transferItems.map(item => `
                                <tr>
                                    <td>${item.productName}</td>
                                    <td>${item.variantName}</td>
                                    <td>${item.sku || 'N/A'}</td>
                                    <td>${item.quantity}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                    
                    <div class="signature-section">
                        <div class="signature-box">
                            Prepared By<br/>
                            <small>Signature & Date</small>
                        </div>
                        <div class="signature-box">
                            Received By<br/>
                            <small>Signature & Date</small>
                        </div>
                    </div>
                    
                    <script>
                        window.onload = function() {
                            window.print();
                        }
                    </script>
                </body>
                </html>
            `);
            printWindow.document.close();
        }
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-4">
            <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-3xl flex flex-col max-h-[90vh]">
                <div className="p-6 border-b dark:border-slate-700 flex justify-between items-center">
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">Batch Stock Adjustment</h2>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-600">&times;</button>
                </div>
                
                <div className="p-4 bg-slate-50 dark:bg-slate-900/50 flex flex-col gap-4 items-center">
                    <div className="w-full max-w-xs">
                        <label className="block text-xs font-bold uppercase text-slate-500 mb-1 text-center">Select Branch</label>
                        <select 
                            value={targetBranchId} 
                            onChange={e => setTargetBranchId(e.target.value)}
                            className="input-field w-full text-center"
                        >
                            {branches.map(b => (
                                <option key={b.id} value={b.id}>{b.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="bg-white dark:bg-slate-800 p-1 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 flex">
                        <button 
                            onClick={() => setMode('add')}
                            className={`px-6 py-2 rounded-md text-sm font-bold transition-colors ${mode === 'add' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'text-slate-500'}`}
                        >
                            + Add Stock
                        </button>
                        <button 
                            onClick={() => setMode('remove')}
                            className={`px-6 py-2 rounded-md text-sm font-bold transition-colors ${mode === 'remove' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' : 'text-slate-500'}`}
                        >
                            - Reduce Stock
                        </button>
                    </div>
                </div>

                <div className="p-6 flex-1 overflow-y-auto">
                    {mode === 'remove' && (
                        <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/30 rounded-lg">
                            <label className="block text-sm font-bold text-red-800 dark:text-red-300 mb-2">
                                Scan Barcode to Remove
                            </label>
                            <input 
                                ref={inputRef}
                                type="text" 
                                value={barcodeInput}
                                onChange={e => setBarcodeInput(e.target.value)}
                                onKeyDown={handleBarcodeScan}
                                className="input-field w-full text-lg font-mono"
                                placeholder="Scan item to confirm removal..."
                                autoFocus
                            />
                            <p className="text-xs text-red-600 dark:text-red-400 mt-2">
                                Safety Check: Items must be scanned to verify removal from <strong>{branches.find(b => b.id === targetBranchId)?.name}</strong>.
                            </p>
                            {scanLog.length > 0 && (
                                <div className="mt-2 text-xs text-slate-500 space-y-1">
                                    {scanLog.map((log, i) => <div key={i}>{log}</div>)}
                                </div>
                            )}
                        </div>
                    )}

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-500">
                                <tr>
                                    <th className="p-3">Product</th>
                                    <th className="p-3">Variant</th>
                                    <th className="p-3">Stock ({branches.find(b => b.id === targetBranchId)?.name})</th>
                                    <th className="p-3 w-32 text-center">{mode === 'add' ? 'Add Qty' : 'Remove Qty'}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                                {variants.map(v => {
                                    const currentBranchStock = v.branchStock?.[targetBranchId] || 0;
                                    return (
                                        <tr key={v.id}>
                                            <td className="p-3 font-medium">{v.productName}</td>
                                            <td className="p-3 text-slate-500">{v.name} <span className="text-xs block font-mono">{v.barcode}</span></td>
                                            <td className="p-3 font-mono">{currentBranchStock}</td>
                                            <td className="p-3">
                                                <input 
                                                    type="number" 
                                                    min="0" 
                                                    max={mode === 'remove' ? currentBranchStock : undefined}
                                                    value={adjustments[v.id] || ''}
                                                    onChange={e => handleAdjustmentChange(v.id, parseInt(e.target.value) || 0)}
                                                    className={`input-field text-center w-full ${mode === 'remove' ? 'bg-slate-100 dark:bg-slate-700' : ''}`}
                                                    placeholder="0"
                                                    disabled={mode === 'remove'} 
                                                />
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                    
                    <div className="mt-6">
                        <label className="block text-sm font-medium mb-1">Reason / Note</label>
                        <input 
                            type="text" 
                            value={reason} 
                            onChange={e => setReason(e.target.value)} 
                            className="input-field w-full" 
                            placeholder={mode === 'add' ? "e.g., Restock Shipment #123" : "e.g., Damaged, Expired"}
                        />
                    </div>
                </div>

                <div className="p-6 border-t dark:border-slate-700 flex justify-end gap-3 bg-slate-50 dark:bg-slate-900/50">
                    <InventoryIconButton label="Cancel" onClick={onClose}>
                        <Icon name="x" size={13} />
                    </InventoryIconButton>
                    <InventoryIconButton label="Generate Transfer Slip" onClick={handleGenerateTransferSlip}>
                        <Icon name="file-text" size={13} />
                    </InventoryIconButton>
                    <InventoryIconButton label="Confirm Adjustment" onClick={handleConfirm} type="primary">
                        <Icon name="check" size={13} />
                    </InventoryIconButton>
                </div>
            </div>
        </div>
    );
};

const BulkEditModal: React.FC<{
  selectedCount: number;
  onClose: () => void;
  onUpdate: (updates: Partial<Pick<Product, 'category' | 'supplier' | 'condition' | 'salesType' | 'marketplaceTargets' | 'productStatus'>>) => void;
}> = ({ selectedCount, onClose, onUpdate }) => {
  const [category, setCategory] = useState('');
  const [supplier, setSupplier] = useState('');
  const [condition, setCondition] = useState<'New' | 'Used' | ''>('');
  const [salesType, setSalesType] = useState<'Retail' | 'Wholesale' | 'Both' | ''>('');
  const [marketplaceTargets, setMarketplaceTargets] = useState<string[]>([]);
  const [productStatus, setProductStatus] = useState<'Service' | 'Ready' | ''>('');  
  // Marketplace options
  const marketplaceOptions = [
    { id: 'Shopee-Laptops', label: 'Shopee-Laptops' },
    { id: 'Shopee-Parts', label: 'Shopee-Parts' },
    { id: 'Lazada-Laptops', label: 'Lazada-Laptops' },
    { id: 'Lazada-Parts', label: 'Lazada-Parts' },
    { id: 'Shopee-Casterly', label: 'Shopee-Casterly' },
    { id: 'Lazada-Casterly', label: 'Lazada-Casterly' },
    { id: 'Tiktok-Casterly', label: 'Tiktok-Casterly' },
    { id: 'Meta-JM505', label: 'Meta-JM505' },
    { id: 'Ebay-JM505', label: 'Ebay-JM505' },
    { id: 'Amazon-JM505', label: 'Amazon-JM505' },
    { id: 'Ebay-Casterly', label: 'Ebay-Casterly' },
    { id: 'Amazon-Casterly', label: 'Amazon-Casterly' }
  ];
  
  const toggleMarketplace = (id: string) => {
    setMarketplaceTargets(prev => 
      prev.includes(id) 
        ? prev.filter(item => item !== id) 
        : [...prev, id]
    );
  };

  const handleUpdate = () => {
    onUpdate({
      ...(category && { category }),
      ...(supplier && { supplier }),
      ...(condition && { condition }),
      ...(salesType && { salesType }),
      ...(marketplaceTargets.length > 0 && { marketplaceTargets }),
      ...(productStatus && { productStatus })
    });
  };
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-4">
      <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
        <h2 className="text-2xl font-bold mb-2">Bulk Edit {selectedCount} Products</h2>
        <p className="text-slate-600 dark:text-slate-400 mb-6 text-sm">Only fill in the fields you want to update for the selected products.</p>
        
        <div className="space-y-4">
          <div>
            <label htmlFor="bulk-category" className="block text-sm font-medium text-slate-700 dark:text-slate-300">New Category</label>
            <input
              id="bulk-category"
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 input-field w-full"
              placeholder="e.g., Laptop, Component"
            />
          </div>
          
          <div>
            <label htmlFor="bulk-supplier" className="block text-sm font-medium text-slate-700 dark:text-slate-300">New Supplier</label>
            <input
              id="bulk-supplier"
              type="text"
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              className="mt-1 input-field w-full"
              placeholder="e.g., ASUS Tech, SpeedyStore"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Condition</label>
            <div className="flex gap-2">
              <button 
                onClick={() => setCondition('New')}
                className={`flex-1 py-2 rounded-md text-sm font-medium transition-colors ${condition === 'New' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'}`}
              >
                New
              </button>
              <button 
                onClick={() => setCondition('Used')}
                className={`flex-1 py-2 rounded-md text-sm font-medium transition-colors ${condition === 'Used' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'}`}
              >
                Used
              </button>
              <button 
                onClick={() => setCondition('' as any)}
                className="flex-1 py-2 rounded-md text-sm font-medium bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300"
              >
                Clear
              </button>
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Sales Type</label>
            <div className="grid grid-cols-3 gap-2">
              {(['Retail', 'Wholesale', 'Both'] as const).map(type => (
                <button 
                  key={type}
                  onClick={() => setSalesType(type)}
                  className={`py-2 rounded-md text-sm font-medium transition-colors ${salesType === type ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'}`}
                >
                  {type}
                </button>
              ))}
              <button 
                onClick={() => setSalesType('' as any)}
                className="py-2 rounded-md text-sm font-medium bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300 col-span-3 mt-2"
              >
                Clear Selection
              </button>
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Marketplace Targets</label>
            <div className="grid grid-cols-2 gap-2">
              {marketplaceOptions.map(option => (
                <button
                  key={option.id}
                  onClick={() => toggleMarketplace(option.id)}
                  className={`py-2 rounded-md text-sm font-medium transition-colors ${marketplaceTargets.includes(option.id) ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'}`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">Select marketplaces where these products should appear</p>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Product Status</label>
            <div className="flex gap-2">
              <button 
                onClick={() => setProductStatus('Service')}
                className={`flex-1 py-2 rounded-md text-sm font-medium transition-colors ${productStatus === 'Service' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'}`}
              >
                Service
              </button>
              <button 
                onClick={() => setProductStatus('Ready')}
                className={`flex-1 py-2 rounded-md text-sm font-medium transition-colors ${productStatus === 'Ready' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'}`}
              >
                Ready
              </button>
              <button 
                onClick={() => setProductStatus('' as any)}
                className="flex-1 py-2 rounded-md text-sm font-medium bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300"
              >
                Clear
              </button>
            </div>
          </div>
        </div>        
        <div className="flex justify-end space-x-4 mt-8">
          <InventoryIconButton label="Cancel" onClick={onClose}>
            <Icon name="x" size={13} />
          </InventoryIconButton>
          <InventoryIconButton label="Update Products" type="primary" onClick={handleUpdate}>
            <Icon name="check" size={13} />
          </InventoryIconButton>
        </div>
      </div>
    </div>
  );
};

// Bulk Price Update Modal Component
const BulkPriceUpdateModal: React.FC<{
  selectedProducts: Product[];
  onClose: () => void;
  store: AppStore;
}> = ({ selectedProducts, onClose, store }) => {
  const { 
    shopeeSettings, 
    lazadaSettings, 
    tikTokSettings, 
    metaSettings,
    updateProduct,  // We'll need this to update products locally after sync
    addNotification
  } = store;
  
  const [priceAdjustment, setPriceAdjustment] = useState({
    type: 'percentage' as 'percentage' | 'fixed',
    operation: 'increase' as 'increase' | 'decrease',
    value: 0
  });
  
  const [selectedPlatforms, setSelectedPlatforms] = useState<Record<string, boolean>>({
    shopee: false,
    lazada: false,
    tiktok: false,
    meta: false
  });
  
  const [isSyncing, setIsSyncing] = useState(false);
  
  const togglePlatform = (platform: string) => {
    setSelectedPlatforms(prev => ({
      ...prev,
      [platform]: !prev[platform]
    }));
  };
  
  const handlePriceUpdate = async () => {
    if (priceAdjustment.value === 0) {
      addNotification({
        id: `NOTIF-${Date.now()}`,
        type: 'warning',
        title: 'Invalid Input',
        message: 'Please enter a price adjustment value',
        timestamp: new Date(),
        read: false
      });
      return;
    }
    
    const selectedCount = Object.values(selectedPlatforms).filter(Boolean).length;
    if (selectedCount === 0) {
      addNotification({
        id: `NOTIF-${Date.now()}`,
        type: 'warning',
        title: 'No Platforms Selected',
        message: 'Please select at least one platform',
        timestamp: new Date(),
        read: false
      });
      return;
    }
    
    if (!confirm(`Update prices for ${selectedProducts.length} products on ${selectedCount} platforms?`)) {
      return;
    }
    
    setIsSyncing(true);
    
    try {
      // Process each selected platform
      const results = [];
      
      // Import marketplace APIs dynamically
      const ShopeeAPI = (await import('../utils/marketplace/shopeeAPI')).default;
      const LazadaAPI = (await import('../utils/marketplace/lazadaAPI')).default;
      const TikTokAPI = (await import('../utils/marketplace/tiktokAPI')).default;
      const MetaAPI = (await import('../utils/marketplace/metaAPI')).default;
      
      if (selectedPlatforms.shopee && shopeeSettings.isConnected) {
        try {
          const shopeeAPI = new ShopeeAPI({
            partnerId: shopeeSettings.partnerId,
            secretKey: shopeeSettings.secretKey,
            shopId: shopeeSettings.shopId
          });
          
          // Update prices for each product variant
          let successCount = 0;
          for (const product of selectedProducts) {
            for (const variant of product.variants) {
              // Calculate new price based on adjustment
              let newPrice = variant.salePrice;
              if (priceAdjustment.type === 'percentage') {
                const adjustment = (variant.salePrice * priceAdjustment.value) / 100;
                newPrice = priceAdjustment.operation === 'increase' 
                  ? variant.salePrice + adjustment
                  : variant.salePrice - adjustment;
              } else {
                newPrice = priceAdjustment.operation === 'increase' 
                  ? variant.salePrice + priceAdjustment.value
                  : variant.salePrice - priceAdjustment.value;
              }
              
              // Ensure price doesn't go below zero
              newPrice = Math.max(0, newPrice);
              
              // Update price on Shopee
              const success = await shopeeAPI.updatePrice(variant.id, newPrice);
              if (success) successCount++;
            }
          }
          
          results.push({ platform: 'Shopee', success: true, count: successCount });
        } catch (error) {
          console.error('Shopee price sync error:', error);
          results.push({ platform: 'Shopee', success: false, error: error.message });
        }
      }
      
      if (selectedPlatforms.lazada && lazadaSettings.isConnected) {
        try {
          const lazadaAPI = new LazadaAPI({
            appKey: lazadaSettings.appKey,
            appSecret: lazadaSettings.appSecret,
            accessToken: lazadaSettings.accessToken
          });
          
          // Update prices for each product variant
          let successCount = 0;
          for (const product of selectedProducts) {
            for (const variant of product.variants) {
              // Calculate new price based on adjustment
              let newPrice = variant.salePrice;
              if (priceAdjustment.type === 'percentage') {
                const adjustment = (variant.salePrice * priceAdjustment.value) / 100;
                newPrice = priceAdjustment.operation === 'increase' 
                  ? variant.salePrice + adjustment
                  : variant.salePrice - adjustment;
              } else {
                newPrice = priceAdjustment.operation === 'increase' 
                  ? variant.salePrice + priceAdjustment.value
                  : variant.salePrice - priceAdjustment.value;
              }
              
              // Ensure price doesn't go below zero
              newPrice = Math.max(0, newPrice);
              
              // Update price on Lazada
              const success = await lazadaAPI.updatePrice(variant.sku || variant.id, newPrice);
              if (success) successCount++;
            }
          }
          
          results.push({ platform: 'Lazada', success: true, count: successCount });
        } catch (error) {
          console.error('Lazada price sync error:', error);
          results.push({ platform: 'Lazada', success: false, error: error.message });
        }
      }
      
      if (selectedPlatforms.tiktok && tikTokSettings.isConnected) {
        try {
          const tiktokAPI = new TikTokAPI({
            appKey: tikTokSettings.appKey,
            appSecret: tikTokSettings.appSecret,
            accessToken: tikTokSettings.accessToken,
            shopId: tikTokSettings.shopId
          });
          
          // Update prices for each product variant
          let successCount = 0;
          for (const product of selectedProducts) {
            for (const variant of product.variants) {
              // Calculate new price based on adjustment
              let newPrice = variant.salePrice;
              if (priceAdjustment.type === 'percentage') {
                const adjustment = (variant.salePrice * priceAdjustment.value) / 100;
                newPrice = priceAdjustment.operation === 'increase' 
                  ? variant.salePrice + adjustment
                  : variant.salePrice - adjustment;
              } else {
                newPrice = priceAdjustment.operation === 'increase' 
                  ? variant.salePrice + priceAdjustment.value
                  : variant.salePrice - priceAdjustment.value;
              }
              
              // Ensure price doesn't go below zero
              newPrice = Math.max(0, newPrice);
              
              // Update price on TikTok
              const success = await tiktokAPI.updatePrice(variant.id, newPrice);
              if (success) successCount++;
            }
          }
          
          results.push({ platform: 'TikTok', success: true, count: successCount });
        } catch (error) {
          console.error('TikTok price sync error:', error);
          results.push({ platform: 'TikTok', success: false, error: error.message });
        }
      }
      
      if (selectedPlatforms.meta && metaSettings.isConnected) {
        try {
          const metaAPI = new MetaAPI({
            accessToken: metaSettings.accessToken,
            catalogId: metaSettings.catalogId,
            pageId: metaSettings.pageId,
            businessId: metaSettings.businessId,
            pixelId: metaSettings.pixelId
          });
          
          // Update prices for each product variant
          let successCount = 0;
          for (const product of selectedProducts) {
            for (const variant of product.variants) {
              // Calculate new price based on adjustment
              let newPrice = variant.salePrice;
              if (priceAdjustment.type === 'percentage') {
                const adjustment = (variant.salePrice * priceAdjustment.value) / 100;
                newPrice = priceAdjustment.operation === 'increase' 
                  ? variant.salePrice + adjustment
                  : variant.salePrice - adjustment;
              } else {
                newPrice = priceAdjustment.operation === 'increase' 
                  ? variant.salePrice + priceAdjustment.value
                  : variant.salePrice - priceAdjustment.value;
              }
              
              // Ensure price doesn't go below zero
              newPrice = Math.max(0, newPrice);
              
              // Update price on Meta
              const success = await metaAPI.updateProductPrice(variant.id, newPrice);
              if (success) successCount++;
            }
          }
          
          results.push({ platform: 'Meta', success: true, count: successCount });
        } catch (error) {
          console.error('Meta price sync error:', error);
          results.push({ platform: 'Meta', success: false, error: error.message });
        }
      }
      
      // Show results with notifications
      const successfulResults = results.filter(r => r.success);
      const failedResults = results.filter(r => !r.success);
      
      // Add success notification
      if (successfulResults.length > 0) {
        const totalUpdated = successfulResults.reduce((sum, r) => sum + (r.count || 0), 0);
        addNotification({
          id: `NOTIF-${Date.now()}`,
          type: 'success',
          title: 'Price Sync Completed',
          message: `Successfully updated prices for ${totalUpdated} variants across ${successfulResults.length} platforms`,
          timestamp: new Date(),
          read: false
        });
      }
      
      // Add error notifications for failed platforms
      failedResults.forEach(result => {
        addNotification({
          id: `NOTIF-${Date.now()}-${result.platform}`,
          type: 'error',
          title: `Price Sync Failed - ${result.platform}`,
          message: result.error || 'Unknown error occurred',
          timestamp: new Date(),
          read: false
        });
      });
      
      // Close modal after sync attempt
      onClose();
    } catch (error) {
      console.error('Price sync error:', error);
      addNotification({
        id: `NOTIF-${Date.now()}`,
        type: 'error',
        title: 'Price Sync Failed',
        message: 'Failed to sync prices. Please check the console for details.',
        timestamp: new Date(),
        read: false
      });
    } finally {
      setIsSyncing(false);
    }
  };
  
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-4">
      <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
        <h2 className="text-2xl font-bold mb-2">Bulk Price Update</h2>
        <p className="text-slate-600 dark:text-slate-400 mb-6 text-sm">Update prices for {selectedProducts.length} products across selected platforms.</p>
        
        <div className="space-y-6">
          {/* Price Adjustment Section */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Price Adjustment</label>
            <div className="flex gap-2 mb-3">
              <button 
                onClick={() => setPriceAdjustment(prev => ({ ...prev, operation: 'increase' }))}
                className={`flex-1 py-2 rounded-md text-sm font-medium transition-colors ${priceAdjustment.operation === 'increase' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'}`}
              >
                Increase
              </button>
              <button 
                onClick={() => setPriceAdjustment(prev => ({ ...prev, operation: 'decrease' }))}
                className={`flex-1 py-2 rounded-md text-sm font-medium transition-colors ${priceAdjustment.operation === 'decrease' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'}`}
              >
                Decrease
              </button>
            </div>
            
            <div className="flex gap-2 mb-3">
              <button 
                onClick={() => setPriceAdjustment(prev => ({ ...prev, type: 'percentage' }))}
                className={`flex-1 py-2 rounded-md text-sm font-medium transition-colors ${priceAdjustment.type === 'percentage' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'}`}
              >
                Percentage %
              </button>
              <button 
                onClick={() => setPriceAdjustment(prev => ({ ...prev, type: 'fixed' }))}
                className={`flex-1 py-2 rounded-md text-sm font-medium transition-colors ${priceAdjustment.type === 'fixed' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'}`}
              >
                Fixed Amount
              </button>
            </div>
            
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={priceAdjustment.value}
                onChange={(e) => setPriceAdjustment(prev => ({ ...prev, value: parseFloat(e.target.value) || 0 }))}
                className="input-field flex-1"
                placeholder="Enter value"
                min="0"
                step="0.01"
              />
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {priceAdjustment.type === 'percentage' ? '%' : getCurrencyConfigFromSettings(store.appSettings).symbol}
              </span>
            </div>
          </div>
          
          {/* Platform Selection */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Select Platforms</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => togglePlatform('shopee')}
                disabled={!shopeeSettings.isConnected}
                className={`py-3 rounded-md text-sm font-medium transition-colors flex flex-col items-center justify-center ${selectedPlatforms.shopee ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400' : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'} ${!shopeeSettings.isConnected ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <div className="font-bold">Shopee</div>
                {!shopeeSettings.isConnected && <div className="text-xs">(Not connected)</div>}
              </button>
              <button
                onClick={() => togglePlatform('lazada')}
                disabled={!lazadaSettings.isConnected}
                className={`py-3 rounded-md text-sm font-medium transition-colors flex flex-col items-center justify-center ${selectedPlatforms.lazada ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'} ${!lazadaSettings.isConnected ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <div className="font-bold">Lazada</div>
                {!lazadaSettings.isConnected && <div className="text-xs">(Not connected)</div>}
              </button>
              <button
                onClick={() => togglePlatform('tiktok')}
                disabled={!tikTokSettings.isConnected}
                className={`py-3 rounded-md text-sm font-medium transition-colors flex flex-col items-center justify-center ${selectedPlatforms.tiktok ? 'bg-black text-white dark:bg-gray-700' : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'} ${!tikTokSettings.isConnected ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <div className="font-bold">TikTok</div>
                {!tikTokSettings.isConnected && <div className="text-xs">(Not connected)</div>}
              </button>
              <button
                onClick={() => togglePlatform('meta')}
                disabled={!metaSettings.isConnected}
                className={`py-3 rounded-md text-sm font-medium transition-colors flex flex-col items-center justify-center ${selectedPlatforms.meta ? 'bg-blue-600 text-white dark:bg-blue-700' : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'} ${!metaSettings.isConnected ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <div className="font-bold">Meta</div>
                {!metaSettings.isConnected && <div className="text-xs">(Not connected)</div>}
              </button>
            </div>
          </div>
        </div>
        
        <div className="flex justify-end space-x-4 mt-8">
          <InventoryIconButton label="Cancel" onClick={onClose} disabled={isSyncing}>
            <Icon name="x" size={13} />
          </InventoryIconButton>
          <InventoryIconButton label={isSyncing ? 'Updating Prices' : 'Update Prices'} onClick={handlePriceUpdate} type="primary" disabled={isSyncing}>
            <Icon name={isSyncing ? 'refresh-cw' : 'check'} size={13} />
          </InventoryIconButton>
        </div>
      </div>
    </div>
  );
};

// Stock Transfer Modal Component
const StockTransferModal: React.FC<{
  products: Product[];
  onClose: () => void;
  store: AppStore;
  onConfirm: (sourceLogs: Omit<InventoryLog, 'id'|'date'>[], destinationLogs: Omit<InventoryLog, 'id'|'date'>[]) => void;
}> = ({ products, onClose, store, onConfirm }) => {
  const { branches, currentBranchId } = store;
  const [sourceBranchId, setSourceBranchId] = useState(currentBranchId === 'all' ? branches[0].id : currentBranchId);
  const [destinationBranchId, setDestinationBranchId] = useState(
    branches.length > 1 
      ? branches.find(b => b.id !== sourceBranchId)?.id || branches[0].id
      : branches[0].id
  );
  const [transfers, setTransfers] = useState<Record<string, number>>({});
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');
  
  const variants = useMemo(() => products.flatMap(p => p.variants.map(v => ({...v, productName: p.name}))), [products]);
  
  // Handle transfer quantity change
  const handleTransferChange = (variantId: string, qty: number) => {
    setTransfers(prev => ({
      ...prev,
      [variantId]: qty
    }));
  };
  
  // Handle source branch change
  const handleSourceBranchChange = (branchId: string) => {
    setSourceBranchId(branchId);
    // Reset transfers when changing source branch
    setTransfers({});
    
    // Update destination branch if it's the same as new source
    if (branchId === destinationBranchId && branches.length > 1) {
      const newDest = branches.find(b => b.id !== branchId)?.id || branches[0].id;
      setDestinationBranchId(newDest);
    }
  };
  
  // Handle destination branch change
  const handleDestinationBranchChange = (branchId: string) => {
    setDestinationBranchId(branchId);
    
    // Update source branch if it's the same as new destination
    if (branchId === sourceBranchId && branches.length > 1) {
      const newSource = branches.find(b => b.id !== branchId)?.id || branches[0].id;
      setSourceBranchId(newSource);
    }
  };
  
  // Confirm transfer
  const handleConfirm = () => {
    // Validate that source and destination are different
    if (sourceBranchId === destinationBranchId) {
      alert("Source and destination branches must be different.");
      return;
    }
    
    // Validate that we have items to transfer
    const hasTransfers = Object.values(transfers).some(qty => Number(qty) > 0);
    if (!hasTransfers) {
      alert("Please add at least one item to transfer.");
      return;
    }
    
    // Create inventory logs for both source and destination branches
    const sourceLogs: Omit<InventoryLog, 'id'|'date'>[] = [];
    const destinationLogs: Omit<InventoryLog, 'id'|'date'>[] = [];
    
    Object.entries(transfers).forEach(([variantId, qty]) => {
      const quantity = Number(qty);
      if (quantity > 0) {
        const variant = variants.find(v => v.id === variantId);
        if (variant) {
          // Check if source has enough stock
          const sourceStock = variant.branchStock?.[sourceBranchId] || 0;
          if (quantity > sourceStock) {
            alert(`Not enough stock for ${variant.productName} - ${variant.name}. Available: ${sourceStock}`);
            return;
          }
          
          // Source log (negative quantity)
          sourceLogs.push({
            productId: variant.productId,
            variantId: variantId,
            branchId: sourceBranchId,
            type: 'Adjustment',
            quantityChange: -quantity,
            notes: `Transfer to ${branches.find(b => b.id === destinationBranchId)?.name || 'Unknown'}${referenceNumber ? ` (#${referenceNumber})` : ''}${notes ? ` - ${notes}` : ''}`
          });
          
          // Destination log (positive quantity)
          destinationLogs.push({
            productId: variant.productId,
            variantId: variantId,
            branchId: destinationBranchId,
            type: 'Adjustment',
            quantityChange: quantity,
            notes: `Transfer from ${branches.find(b => b.id === sourceBranchId)?.name || 'Unknown'}${referenceNumber ? ` (#${referenceNumber})` : ''}${notes ? ` - ${notes}` : ''}`
          });
        }
      }
    });
    
    if (sourceLogs.length === 0 || destinationLogs.length === 0) {
      alert("No valid transfers to process.");
      return;
    }
    
    onConfirm(sourceLogs, destinationLogs);
  };
  
  // Generate transfer slip
  const handleGenerateTransferSlip = () => {
    // Validate that we have items to transfer
    const hasTransfers = Object.entries(transfers).some(([_, qty]) => Number(qty) > 0);
    if (!hasTransfers) {
      alert("No items to transfer.");
      return;
    }
    
    // Prepare transfer items for slip
    const transferItems = Object.entries(transfers)
      .filter(([_, qty]) => Number(qty) > 0)
      .map(([variantId, qty]) => {
        const variant = variants.find(v => v.id === variantId);
        return variant ? {
          productName: variant.productName,
          variantName: variant.name,
          sku: variant.sku,
          quantity: Number(qty)
        } : null;
      })
      .filter(Boolean) as { productName: string; variantName: string; sku: string; quantity: number }[];
    
    if (transferItems.length === 0) {
      alert("No valid items to transfer.");
      return;
    }
    
    // Create printable transfer slip
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      const currentDate = new Date().toLocaleDateString();
      const sourceBranch = branches.find(b => b.id === sourceBranchId)?.name || 'Unknown';
      const destinationBranch = branches.find(b => b.id === destinationBranchId)?.name || 'Unknown';
      
      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Stock Transfer Slip</title>
          <style>
            body { 
              font-family: Arial, sans-serif; 
              margin: 40px; 
              color: #333;
            }
            .header {
              text-align: center;
              border-bottom: 2px solid #333;
              padding-bottom: 20px;
              margin-bottom: 30px;
            }
            .title {
              font-size: 24px;
              font-weight: bold;
            }
            .details {
              display: flex;
              justify-content: space-between;
              margin-bottom: 30px;
            }
            .detail-item {
              margin-bottom: 10px;
            }
            .detail-label {
              font-weight: bold;
              display: inline-block;
              width: 120px;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 20px;
            }
            th, td {
              border: 1px solid #ddd;
              padding: 12px;
              text-align: left;
            }
            th {
              background-color: #f2f2f2;
              font-weight: bold;
            }
            .signature-section {
              margin-top: 50px;
              display: flex;
              justify-content: space-between;
            }
            .signature-box {
              width: 45%;
              border-top: 1px solid #333;
              padding-top: 10px;
              text-align: center;
            }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="title">STOCK TRANSFER SLIP</div>
            <div>Date: ${currentDate}</div>
          </div>
          
          <div class="details">
            <div>
              <div class="detail-item">
                <span class="detail-label">From:</span>
                <span>${sourceBranch}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">To:</span>
                <span>${destinationBranch}</span>
              </div>
            </div>
            <div>
              <div class="detail-item">
                <span class="detail-label">Transfer ID:</span>
                <span>TR-${Date.now()}</span>
              </div>
              ${referenceNumber ? `
              <div class="detail-item">
                <span class="detail-label">Reference:</span>
                <span>${referenceNumber}</span>
              </div>
              ` : ''}
              <div class="detail-item">
                <span class="detail-label">Prepared By:</span>
                <span>${store.currentUser?.name || 'User'}</span>
              </div>
            </div>
          </div>
          
          <table>
            <thead>
              <tr>
                <th>Product Name</th>
                <th>Variant</th>
                <th>SKU</th>
                <th>Quantity</th>
              </tr>
            </thead>
            <tbody>
              ${transferItems.map(item => `
                <tr>
                  <td>${item.productName}</td>
                  <td>${item.variantName}</td>
                  <td>${item.sku || 'N/A'}</td>
                  <td>${item.quantity}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          
          ${notes ? `
          <div style="margin-top: 20px; padding: 10px; background: #f5f5f5; border-radius: 4px;">
            <strong>Notes:</strong> ${notes}
          </div>
          ` : ''}
          
          <div class="signature-section">
            <div class="signature-box">
              Prepared By<br/>
              <small>Signature & Date</small>
            </div>
            <div class="signature-box">
              Received By<br/>
              <small>Signature & Date</small>
            </div>
          </div>
          
          <script>
            window.onload = function() {
              window.print();
            }
          </script>
        </body>
        </html>
      `);
      printWindow.document.close();
    }
  };
  
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-4">
      <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-4xl flex flex-col max-h-[90vh]">
        <div className="p-6 border-b dark:border-slate-700 flex justify-between items-center">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Stock Transfer</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">&times;</button>
        </div>
        
        <div className="p-4 bg-slate-50 dark:bg-slate-900/50 flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="w-full md:w-2/5">
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1 text-center">From Branch</label>
            <select 
              value={sourceBranchId} 
              onChange={e => handleSourceBranchChange(e.target.value)}
              className="input-field w-full text-center"
            >
              {branches.map(b => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
          
          <div className="text-slate-400 dark:text-slate-500">
<Icon name="arrow-right" size={24} />
          </div>
          
          <div className="w-full md:w-2/5">
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1 text-center">To Branch</label>
            <select 
              value={destinationBranchId} 
              onChange={e => handleDestinationBranchChange(e.target.value)}
              className="input-field w-full text-center"
            >
              {branches.map(b => (
                <option key={b.id} value={b.id} disabled={b.id === sourceBranchId}>{b.name}</option>
              ))}
            </select>
          </div>
        </div>
        
        <div className="p-6 flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <div>
              <label className="block text-sm font-medium mb-1">Reference Number</label>
              <input 
                type="text" 
                value={referenceNumber} 
                onChange={e => setReferenceNumber(e.target.value)} 
                className="input-field w-full" 
                placeholder="e.g., TR-2023-001"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Notes</label>
              <input 
                type="text" 
                value={notes} 
                onChange={e => setNotes(e.target.value)} 
                className="input-field w-full" 
                placeholder="Additional information"
              />
            </div>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-500">
                <tr>
                  <th className="p-3">Product</th>
                  <th className="p-3">Variant</th>
                  <th className="p-3">Stock ({branches.find(b => b.id === sourceBranchId)?.name})</th>
                  <th className="p-3 w-32 text-center">Transfer Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {variants.map(v => {
                  const sourceStock = v.branchStock?.[sourceBranchId] || 0;
                  return (
                    <tr key={v.id}>
                      <td className="p-3 font-medium">{v.productName}</td>
                      <td className="p-3 text-slate-500">{v.name} <span className="text-xs block font-mono">{v.barcode}</span></td>
                      <td className="p-3 font-mono">{sourceStock}</td>
                      <td className="p-3">
                        <input 
                          type="number" 
                          min="0" 
                          max={sourceStock}
                          value={transfers[v.id] || ''}
                          onChange={e => handleTransferChange(v.id, parseInt(e.target.value) || 0)}
                          className="input-field text-center w-full"
                          placeholder="0"
                          disabled={sourceStock === 0}
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
        
        <div className="p-6 border-t dark:border-slate-700 flex justify-end gap-3 bg-slate-50 dark:bg-slate-900/50">
          <InventoryIconButton label="Cancel" onClick={onClose}>
            <Icon name="x" size={13} />
          </InventoryIconButton>
          <InventoryIconButton label="Generate Transfer Slip" onClick={handleGenerateTransferSlip}>
            <Icon name="file-text" size={13} />
          </InventoryIconButton>
          <InventoryIconButton label="Confirm Transfer" onClick={handleConfirm} type="primary">
            <Icon name="check" size={13} />
          </InventoryIconButton>
        </div>
      </div>
    </div>
  );
};

const ProductDetail: React.FC<{ product: Product, productLogs: InventoryLog[], onBack: () => void, store: AppStore }> = ({ product, productLogs, onBack, store }) => {
    // ... (Same implementation)
    const { appSettings, currentBranchId } = store;
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    
    const getTotalStock = (variant: ProductVariant) => {
        if (currentBranchId === 'all') {
            return variant.quantity; // Total
        }
        return variant.branchStock?.[currentBranchId] || 0;
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center space-x-4">
                <button onClick={onBack} className="text-indigo-600 hover:text-indigo-800 p-2 rounded-full hover:bg-indigo-100 dark:hover:bg-slate-700"><Icon name="arrow-left" size={24} /></button>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white truncate">{product.name}</h2>
                <div className="ml-auto sm:ml-0">
                    <InventoryIconButton label="Edit Profile" onClick={() => setIsEditModalOpen(true)}>
                        <Icon name="edit" size={13} />
                    </InventoryIconButton>
                </div>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-1 space-y-6">
                    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        {product.images && product.images.length > 0 && (
                            <div className="mb-4 aspect-square rounded-lg overflow-hidden bg-slate-100">
                                <img src={product.images[0]} alt={product.name} className="w-full h-full object-cover" loading="lazy" decoding="async" />
                            </div>
                        )}
                        <h2 className="text-lg font-semibold mb-4 border-b pb-2 dark:border-slate-600">Details</h2>
                        <p className="text-sm text-slate-600 dark:text-slate-400">{product.description}</p>
                        <div className="mt-4 text-sm space-y-2">
                            <p><strong>Brand:</strong> {product.brand}</p>
                            <p><strong>Model:</strong> {product.model}</p>
                            <p><strong>Category:</strong> {product.category}</p>
                            <p><strong>Supplier:</strong> {product.supplier}</p>
                            {product.batteryCondition && (
                                <p><strong>Battery Condition:</strong> {product.batteryCondition}</p>
                            )}
                            <p><strong>RAM Upgrade:</strong> {product.canUpgradeRAM ? 'Supported' : 'Not Supported'}</p>
                            <p><strong>SSD Upgrade:</strong> {product.canUpgradeSSD ? 'Supported' : 'Not Supported'}</p>
                        </div>
                        {product.remark && (
                            <div className="mt-4 p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded text-sm text-yellow-800 dark:text-yellow-200 border border-yellow-100 dark:border-yellow-800">
                                <strong>Remark:</strong> {product.remark}
                            </div>
                        )}
                    </div>
                </div>
                <div className="lg:col-span-2 bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="text-lg font-semibold">Variants & Stock</h2>
                        {currentBranchId !== 'all' && <span className="text-xs bg-indigo-100 text-indigo-700 dark:bg-indigo-900/20 dark:text-indigo-300 px-2 py-1 rounded">Branch View</span>}
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead><tr className="border-b dark:border-slate-700"><th className="py-2">Variant</th><th className="py-2">SKU / Barcode</th><th className="py-2">Warranty</th><th className="py-2">Sale Price</th><th className="py-2 text-center">Stock</th><th className="py-2 text-center">Actions</th></tr></thead>
                            <tbody>
                            {product.variants.map(v => {
                                const currentStock = getTotalStock(v);
                                const isLowStock = currentStock < appSettings.inventory.lowStockThreshold;
                                return (
                                    <tr key={v.id} className={`border-b dark:border-slate-700 ${isLowStock ? 'bg-amber-50 dark:bg-amber-900/30' : ''}`}>
                                        <td className="py-2 font-medium">{v.name}</td>
                                        <td className="py-2 text-slate-500 dark:text-slate-400">
                                            <div>{v.sku || <span className="text-xs italic">N/A</span>}</div>
                                            {v.barcode && <div className="text-xs font-mono">{v.barcode}</div>}
                                        </td>
                                        <td className="py-2">{v.warranty || '-'}</td>
                                        <td className="py-2">{formatCurrencyNew(v.salePrice, getCurrencyConfigFromSettings(appSettings))}</td>
                                        <td className={`py-2 text-center font-bold ${isLowStock ? 'text-amber-600 dark:text-amber-400' : ''}`}>{currentStock}</td>
                                        <td className="py-2 text-center">
                                            {isLowStock && currentStock > 0 && (
                                                <HoverHint label="Notify Supplier">
                                                    <button 
                                                    onClick={() => {
                                                        // In a real implementation, this would send an actual notification to the supplier
                                                        // For now, we'll show a success toast notification
                                                        toast.success(`Notification sent to supplier ${product.supplier} for SKU: ${v.sku}`);
                                                    }}
                                                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500 text-white transition-colors hover:bg-amber-600"
                                                    aria-label="Notify Supplier"
                                                    title="Notify Supplier"
                                                >
                                                    <Icon name="bell" size={12} />
                                                </button>
                                                </HoverHint>
                                            )}
                                        </td>
                                    </tr>
                                )
                            })}
                            </tbody>
                        </table>
                    </div>

                    {product.specs && (
                        <div className="mt-8 pt-6 border-t dark:border-slate-700">
                            <h3 className="font-bold mb-2">Technical Specifications</h3>
                            <pre className="whitespace-pre-wrap font-sans text-sm text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg overflow-x-auto">{product.specs}</pre>
                        </div>
                    )}
                </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h2 className="text-lg font-semibold p-4 border-b dark:border-slate-700">Inventory History</h2>
                <div className="overflow-x-auto max-h-96">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-700/50"><tr><th className="p-3">Date</th><th className="p-3">Variant</th><th className="p-3">Branch</th><th className="p-3">Type</th><th className="p-3 text-center">Change</th><th className="p-3">Notes</th></tr></thead>
                        <tbody>
                        {[...productLogs]
                            .sort((a, b) => parseFirebaseDate(b.date).getTime() - parseFirebaseDate(a.date).getTime())
                            .map(log => {
                            const variant = product.variants.find(v => v.id === log.variantId);
                            const branchName = store.branches.find(b => b.id === log.branchId)?.name || 'Unknown';
                            return (
                                <tr key={log.id} className="border-b dark:border-slate-700">
                                    <td className="p-3">{formatFirebaseDate(log.date)}</td>
                                    <td className="p-3">{variant?.name || 'N/A'} ({variant?.sku})</td>
                                    <td className="p-3 text-xs text-slate-500">{branchName}</td>
                                    <td className="p-3">{log.type}</td>
                                    <td className={`p-3 text-center font-bold ${log.quantityChange > 0 ? 'text-green-500' : 'text-red-500'}`}>{log.quantityChange > 0 ? `+${log.quantityChange}` : log.quantityChange}</td>
                                    <td className="p-3">{log.notes}</td>
                                </tr>
                            )
                        })}
                        </tbody>
                    </table>
                </div>
            </div>
            {isEditModalOpen && (
                <Suspense fallback={null}>
                    <ProductProfileModal product={product} onClose={() => setIsEditModalOpen(false)} store={store} />
                </Suspense>
            )}
        </div>
    );
};

const StockHistoryView: React.FC<{ store: AppStore }> = ({ store }) => {
    // ... (Same implementation)
    const { inventoryLogs, products, branches, currentBranchId } = store;
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState<string>('All');

    const enrichedLogs = useMemo(() => {
        // Create indexed maps for faster lookups
        const productMap = new Map(products.map(p => [p.id, p]));
        const branchMap = new Map(branches.map(b => [b.id, b]));
        
        return inventoryLogs
            .filter(log => currentBranchId === 'all' || log.branchId === currentBranchId)
            .map(log => {
             const product = productMap.get(log.productId);
             const variant = product?.variants.find(v => v.id === log.variantId);
             const branch = branchMap.get(log.branchId);
             return {
                 ...log,
                 productName: product?.name || 'Unknown Product',
                 category: product?.category || 'Unknown',
                 variantName: variant ? `${variant.name} (${variant.sku})` : 'Unknown Variant',
                 variantSku: variant?.sku || '',
                 branchName: branch?.name || 'Unknown'
             };
        }).sort((a, b) => parseFirebaseDate(b.date).getTime() - parseFirebaseDate(a.date).getTime());
    }, [inventoryLogs, products, branches, currentBranchId]);
    
    // Memoized filtered logs
    // Memoized filtered logs
    const filteredLogs = useMemo(() => {
        return enrichedLogs.filter(log => {
            const matchesSearch = log.productName.toLowerCase().includes(searchTerm.toLowerCase()) || log.variantSku.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesType = filterType === 'All' || log.type === filterType;
            return matchesSearch && matchesType;
        });
    }, [enrichedLogs, searchTerm, filterType]);

    return (
        <div className="space-y-6">
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 grid grid-cols-1 md:grid-cols-3 gap-4">
                <input type="text" placeholder="Search Product Name or SKU..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="input-field md:col-span-2" />
                <select value={filterType} onChange={e => setFilterType(e.target.value)} className="input-field">
                    <option value="All">All Transaction Types</option>
                    <option value="Sale">Sale</option>
                    <option value="Return">Return</option>
                    <option value="Shipment">Shipment</option>
                    <option value="Adjustment">Adjustment</option>
                    <option value="Damage">Damage</option>
                </select>
            </div>
            
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                        <tr>
                            <th className="p-4">Date</th>
                            <th className="p-4">Product</th>
                            <th className="p-4">Branch</th>
                            <th className="p-4">Type</th>
                            <th className="p-4 text-center">Change</th>
                            <th className="p-4">Notes</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredLogs.length > 0 ? filteredLogs.map(log => (
                             <tr key={log.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                <td className="p-4 whitespace-nowrap text-slate-600 dark:text-slate-400">{formatFirebaseDate(log.date)}</td>
                                <td className="p-4">
                                    <div className="font-medium text-slate-900 dark:text-white">{log.productName}</div>
                                    <div className="text-xs text-slate-500 dark:text-slate-400">{log.variantName}</div>
                                </td>
                                <td className="p-4 text-slate-600 dark:text-slate-400">{log.branchName}</td>
                                <td className="p-4"><span className={`px-2 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300`}>{log.type}</span></td>
                                <td className={`p-4 text-center font-bold ${log.quantityChange > 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                                    {log.quantityChange > 0 ? '+' : ''}{log.quantityChange}
                                </td>
                                <td className="p-4 text-slate-500 dark:text-slate-400 max-w-xs truncate">{log.notes || '-'}</td>
                             </tr>
                        )) : (
                             <tr><td colSpan={6} className="p-8 text-center text-slate-500">No history records found.</td></tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

const PrintLabelsView: React.FC<{ store: AppStore }> = ({ store }) => {
    // ... (Same implementation)
    const { printQueue, removeFromPrintQueue, clearPrintQueue } = store;
    const [showPreview, setShowPreview] = useState(false);
    const [isPreparingPrint, setIsPreparingPrint] = useState(false);
    const [isSavingPdf, setIsSavingPdf] = useState(false);
    const [labelJobStatus, setLabelJobStatus] = useState<{ mode: 'print' | 'pdf'; currentPage: number; totalPages: number } | null>(null);
    const labelOffsetTopMm = Number(store.appSettings?.pos?.printCalibration?.labels?.offsetTopMm ?? 0);
    const labelOffsetLeftMm = Number(store.appSettings?.pos?.printCalibration?.labels?.offsetLeftMm ?? 0);
    const positiveLabelOffsetTopMm = Math.max(0, labelOffsetTopMm);
    const negativeLabelOffsetTopMm = Math.min(0, labelOffsetTopMm);
    const positiveLabelOffsetLeftMm = Math.max(0, labelOffsetLeftMm);
    const negativeLabelOffsetLeftMm = Math.min(0, labelOffsetLeftMm);
    const pageContentWidthMm = LABEL_PAGE_WIDTH_MM - positiveLabelOffsetLeftMm;
    const pageContentHeightMm = LABEL_PAGE_HEIGHT_MM - positiveLabelOffsetTopMm;
    const labelPages = useMemo(() => {
        const perPage = 30;
        const pages: typeof printQueue[] = [];
        for (let i = 0; i < printQueue.length; i += perPage) {
            pages.push(printQueue.slice(i, i + perPage));
        }
        return pages;
    }, [printQueue]);

    const cleanSpec = (value?: string, words: string[] = []) => {
        if (!value) return '';
        const withoutWords = words.length
            ? value.replace(new RegExp(`\\b(${words.join('|')})\\b`, 'ig'), '')
            : value;
        return withoutWords.replace(/\s+/g, ' ').trim();
    };

    const formatRamStorage = (ram?: string, storage?: string) => {
        const cleanRam = cleanSpec(ram, ['ram']);
        const cleanStorage = cleanSpec(storage, ['ssd', 'hdd', 'storage']);
        if (cleanRam && cleanStorage) return `${cleanRam} / ${cleanStorage}`;
        return cleanRam || cleanStorage || '';
    };

    const buildSpecLines = (item: PrintQueueItem) => {
        const lineOne: string[] = [];
        const lineTwo: string[] = [];

        if (item.condition) lineOne.push(cleanSpec(item.condition));
        if (item.cpu) lineOne.push(cleanSpec(item.cpu, ['cpu', 'processor']));
        if (item.gpu) lineOne.push(cleanSpec(item.gpu, ['gpu', 'graphics']));

        const ramStorage = formatRamStorage(item.ram, item.storage);
        if (ramStorage) lineTwo.push(ramStorage);
        if (item.resolution) lineTwo.push(cleanSpec(item.resolution));
        if (item.touchscreen) lineTwo.push(cleanSpec(item.touchscreen));

        return [lineOne.join(' • ').trim(), lineTwo.join(' • ').trim()].filter(Boolean);
    };

    const buildLabelTitle = (item: PrintQueueItem) => {
        const title = [item.brand, item.model]
            .filter(Boolean)
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
        return title || item.productName;
    };

    const renderBarcodeSvgMarkup = useCallback(async (value: string) => {
        const JsBarcodeModule = await import('jsbarcode');
        const JsBarcode = JsBarcodeModule.default;
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');

        JsBarcode(svg, value || 'N/A', {
            format: 'CODE128',
            width: LABEL_BARCODE_MODULE_WIDTH,
            height: LABEL_BARCODE_HEIGHT_PX,
            margin: 0,
            displayValue: false,
            background: '#ffffff',
            lineColor: '#000000',
        });

        return svg.outerHTML;
    }, []);

    const renderBarcodeDataUrl = useCallback(async (value: string) => {
        const JsBarcodeModule = await import('jsbarcode');
        const JsBarcode = JsBarcodeModule.default;
        const canvas = document.createElement('canvas');

        JsBarcode(canvas, value || 'N/A', {
            format: 'CODE128',
            width: LABEL_BARCODE_MODULE_WIDTH,
            height: LABEL_BARCODE_HEIGHT_PX,
            margin: 0,
            displayValue: false,
            background: '#ffffff',
            lineColor: '#000000',
        });

        return canvas.toDataURL('image/png');
    }, []);

    useEffect(() => {
        if (printQueue.length > 0 || showPreview) {
            preloadBarcode();
        }
    }, [printQueue.length, showPreview]);

    useEffect(() => {
        const handleAfterPrint = () => setIsPreparingPrint(false);
        window.addEventListener('afterprint', handleAfterPrint);
        return () => window.removeEventListener('afterprint', handleAfterPrint);
    }, []);

    const printAllLabels = useCallback(async () => {
        if (!printQueue.length || isPreparingPrint) return;

        setIsPreparingPrint(true);

        try {
            await ensureBarcodeComponentLoaded();

            const printWindow = window.open('', '_blank', 'noopener,noreferrer');
            if (!printWindow) {
                throw new Error('Print window blocked');
            }

            const pageMarkup = await Promise.all(
                labelPages.map(async (page, pageIndex) => {
                    setLabelJobStatus({ mode: 'print', currentPage: pageIndex + 1, totalPages: labelPages.length });
                    const labelMarkup = await Promise.all(
                        page.map(async (item) => {
                            const labelTitle = escapeHtml(buildLabelTitle(item));
                            const specLines = buildSpecLines(item)
                                .map((line) => `<div class="label-spec-line">${escapeHtml(line)}</div>`)
                                .join('');
                            const barcodeText = escapeHtml(item.barcode || 'N/A');
                            const barcodeSvg = await renderBarcodeSvgMarkup(item.barcode || 'N/A');

                            return `
                                <div class="label-item">
                                    <div class="label-title">${labelTitle}</div>
                                    <div class="label-specs">${specLines}</div>
                                    <div class="label-barcode">
                                        ${barcodeSvg}
                                        <span class="label-barcode-number">${barcodeText}</span>
                                    </div>
                                </div>
                            `;
                        })
                    );

                    const emptyCells = Math.max(0, 30 - page.length);
                    const emptyMarkup = Array.from({ length: emptyCells }, () => '<div class="label-item"></div>').join('');

                    return `
                        <div class="print-page">
                            ${labelMarkup.join('')}
                            ${emptyMarkup}
                        </div>
                    `;
                })
            );

            printWindow.document.open();
            printWindow.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="utf-8" />
                    <title>Label Print</title>
                    <style>
                        @page {
                            size: A4;
                            margin: 0;
                        }
                        html, body {
                            width: ${LABEL_PAGE_WIDTH_MM}mm;
                            margin: 0;
                            padding: 0;
                            background: #ffffff;
                            color: #000000;
                            -webkit-print-color-adjust: exact;
                            print-color-adjust: exact;
                            font-family: Arial, sans-serif;
                        }
                        body {
                            padding: ${positiveLabelOffsetTopMm}mm 0 0 ${positiveLabelOffsetLeftMm}mm;
                            box-sizing: border-box;
                            transform: translate(${negativeLabelOffsetLeftMm}mm, ${negativeLabelOffsetTopMm}mm);
                            transform-origin: top left;
                        }
                        .print-page {
                            width: ${pageContentWidthMm}mm;
                            height: ${pageContentHeightMm}mm;
                            display: grid;
                            grid-template-columns: repeat(${LABEL_COLUMNS}, 1fr);
                            grid-template-rows: repeat(${LABEL_ROWS}, 1fr);
                            gap: ${LABEL_GAP_MM}mm;
                            padding: ${LABEL_PAGE_PADDING_MM}mm;
                            box-sizing: border-box;
                            page-break-after: always;
                            break-after: page;
                            background: #ffffff;
                        }
                        .print-page:last-child {
                            page-break-after: auto;
                            break-after: auto;
                        }
                        .label-item {
                            padding: 1mm;
                            display: flex;
                            flex-direction: column;
                            justify-content: space-between;
                            align-items: center;
                            box-sizing: border-box;
                            overflow: hidden;
                            background: #ffffff;
                        }
                        .label-title {
                            width: 100%;
                            text-align: center;
                            font-size: 10px;
                            font-weight: bold;
                            line-height: 1.1;
                            white-space: nowrap;
                            overflow: hidden;
                            text-overflow: ellipsis;
                        }
                        .label-specs {
                            width: 100%;
                            display: flex;
                            flex-direction: column;
                            align-items: center;
                            gap: 0.4mm;
                        }
                        .label-spec-line {
                            width: 100%;
                            text-align: center;
                            font-size: 8px;
                            white-space: nowrap;
                            overflow: hidden;
                            text-overflow: ellipsis;
                        }
                        .label-barcode {
                            width: 100%;
                            display: flex;
                            flex-direction: column;
                            align-items: center;
                            justify-content: flex-end;
                            gap: 0.5mm;
                        }
                        .label-barcode svg {
                            display: block;
                            max-width: 100%;
                            height: ${LABEL_BARCODE_HEIGHT_PX}px;
                        }
                        .label-barcode-number {
                            font-size: 9px;
                            font-family: monospace;
                            text-align: center;
                            letter-spacing: 0.04em;
                        }
                    </style>
                </head>
                <body>
                    ${pageMarkup.join('')}
                    <script>
                        window.onload = function() {
                            setTimeout(function() {
                                window.print();
                            }, 150);
                        };
                        window.onafterprint = function() {
                            window.close();
                        };
                    </script>
                </body>
                </html>
            `);
            printWindow.document.close();
        } catch (error) {
            console.error('Failed to prepare labels for printing:', error);
            alert('Unable to prepare barcodes for printing. Please try again.');
        } finally {
            setLabelJobStatus(null);
            setIsPreparingPrint(false);
        }
    }, [
        buildLabelTitle,
        buildSpecLines,
        isPreparingPrint,
        labelPages,
        pageContentHeightMm,
        pageContentWidthMm,
        positiveLabelOffsetLeftMm,
        positiveLabelOffsetTopMm,
        negativeLabelOffsetLeftMm,
        negativeLabelOffsetTopMm,
        printQueue.length,
        renderBarcodeDataUrl,
        renderBarcodeSvgMarkup,
    ]);

    const saveLabelsPdf = useCallback(async () => {
        if (!printQueue.length || isSavingPdf) return;

        setIsSavingPdf(true);

        try {
            const [{ jsPDF }, JsBarcodeModule] = await Promise.all([
                import('jspdf'),
                import('jsbarcode'),
            ]);
            const JsBarcode = JsBarcodeModule.default;
            const doc = new jsPDF({
                orientation: 'portrait',
                unit: 'mm',
                format: 'a4',
                compress: true,
            });

            const gridWidthMm = pageContentWidthMm - (LABEL_PAGE_PADDING_MM * 2);
            const gridHeightMm = pageContentHeightMm - (LABEL_PAGE_PADDING_MM * 2);
            const cellWidthMm = (gridWidthMm - (LABEL_GAP_MM * (LABEL_COLUMNS - 1))) / LABEL_COLUMNS;
            const cellHeightMm = (gridHeightMm - (LABEL_GAP_MM * (LABEL_ROWS - 1))) / LABEL_ROWS;

            const truncateForWidth = (text: string, maxWidthMm: number, fontSizePt: number) => {
                const normalized = text.replace(/\s+/g, ' ').trim();
                if (!normalized) return '';

                let candidate = normalized;
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(fontSizePt);

                if (doc.getTextWidth(candidate) <= maxWidthMm) return candidate;

                while (candidate.length > 0 && doc.getTextWidth(`${candidate}...`) > maxWidthMm) {
                    candidate = candidate.slice(0, -1).trimEnd();
                }

                return candidate ? `${candidate}...` : normalized.slice(0, 1);
            };

            for (let pageIndex = 0; pageIndex < labelPages.length; pageIndex += 1) {
                setLabelJobStatus({ mode: 'pdf', currentPage: pageIndex + 1, totalPages: labelPages.length });
                if (pageIndex > 0) {
                    doc.addPage('a4', 'portrait');
                }

                for (let itemIndex = 0; itemIndex < labelPages[pageIndex].length; itemIndex += 1) {
                    const item = labelPages[pageIndex][itemIndex];
                    const row = Math.floor(itemIndex / LABEL_COLUMNS);
                    const column = itemIndex % LABEL_COLUMNS;
                    const cellX = positiveLabelOffsetLeftMm + LABEL_PAGE_PADDING_MM + (column * (cellWidthMm + LABEL_GAP_MM));
                    const cellY = positiveLabelOffsetTopMm + LABEL_PAGE_PADDING_MM + (row * (cellHeightMm + LABEL_GAP_MM));
                    const contentX = cellX + LABEL_CELL_INNER_PADDING_MM;
                    const contentY = cellY + LABEL_CELL_INNER_PADDING_MM;
                    const contentWidthMm = cellWidthMm - (LABEL_CELL_INNER_PADDING_MM * 2);
                    const contentHeightMm = cellHeightMm - (LABEL_CELL_INNER_PADDING_MM * 2);

                    const title = truncateForWidth(buildLabelTitle(item), contentWidthMm, 10);
                    const specLines = buildSpecLines(item).slice(0, 2).map((line) => truncateForWidth(line, contentWidthMm, 8));
                    const barcodeText = item.barcode || 'N/A';

                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(10);
                    doc.text(title, contentX + (contentWidthMm / 2), contentY + 4, { align: 'center', baseline: 'top' });

                    doc.setFont('helvetica', 'normal');
                    doc.setFontSize(8);
                    specLines.forEach((line, specIndex) => {
                        doc.text(line, contentX + (contentWidthMm / 2), contentY + 9 + (specIndex * 3.4), { align: 'center', baseline: 'top' });
                    });

                    const canvas = document.createElement('canvas');
                    JsBarcode(canvas, barcodeText, {
                        format: 'CODE128',
                        width: LABEL_BARCODE_MODULE_WIDTH,
                        height: LABEL_BARCODE_HEIGHT_PX,
                        margin: 0,
                        displayValue: false,
                        background: '#ffffff',
                        lineColor: '#000000',
                    });

                    const barcodeWidthMm = Math.min(contentWidthMm, 18 + (String(barcodeText).length * 0.9));
                    const barcodeHeightMm = 7.5;
                    const barcodeX = contentX + ((contentWidthMm - barcodeWidthMm) / 2);
                    const barcodeY = contentY + Math.max(specLines.length > 1 ? 15.5 : 12, contentHeightMm - barcodeHeightMm - 5.5);
                    doc.addImage(canvas.toDataURL('image/png'), 'PNG', barcodeX, barcodeY, barcodeWidthMm, barcodeHeightMm, undefined, 'FAST');

                    doc.setFont('courier', 'normal');
                    doc.setFontSize(9);
                    doc.text(barcodeText, contentX + (contentWidthMm / 2), barcodeY + barcodeHeightMm + 1.2, { align: 'center', baseline: 'top' });
                }
            }

            const timestamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
            doc.save(`labels-${printQueue.length}-${timestamp}.pdf`);
        } catch (error) {
            console.error('Failed to save labels PDF:', error);
            alert('Unable to save labels as PDF. Please try again.');
        } finally {
            setLabelJobStatus(null);
            setIsSavingPdf(false);
        }
    }, [
        buildLabelTitle,
        buildSpecLines,
        isSavingPdf,
        labelPages,
        pageContentHeightMm,
        pageContentWidthMm,
        positiveLabelOffsetLeftMm,
        positiveLabelOffsetTopMm,
        printQueue.length,
    ]);

    return (
        <div className="space-y-6">
            {labelJobStatus && (
                <div className="bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 rounded-xl px-4 py-3 print:hidden">
                    <div className="text-sm font-semibold text-indigo-900 dark:text-indigo-100">
                        {labelJobStatus.mode === 'print' ? 'Preparing print pages...' : 'Building PDF...'}
                    </div>
                    <div className="text-xs text-indigo-700 dark:text-indigo-300 mt-1">
                        Page {labelJobStatus.currentPage} of {labelJobStatus.totalPages}
                    </div>
                </div>
            )}
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-wrap justify-between items-center gap-4 print:hidden">
                <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Label Queue ({printQueue.length})</h2>
                    <p className="text-sm text-slate-500">Items added from Product Profile {'>'} Stock Tab.</p>
                </div>
                <div className="flex flex-wrap gap-3">
                    <InventoryIconButton label="Clear All" onClick={clearPrintQueue} danger>
                        <Icon name="trash" size={13} />
                    </InventoryIconButton>
                    <InventoryIconButton label="Print Sheet" onClick={printAllLabels} disabled={printQueue.length === 0 || isPreparingPrint || isSavingPdf}>
                        <Icon name="printer" size={13} />
                    </InventoryIconButton>
                    <InventoryIconButton label="Save PDF" onClick={saveLabelsPdf} disabled={printQueue.length === 0 || isPreparingPrint || isSavingPdf}>
                        <Icon name="download" size={13} />
                    </InventoryIconButton>
                    <InventoryIconButton label="Preview Print" onClick={() => setShowPreview(true)} disabled={printQueue.length === 0 || isPreparingPrint || isSavingPdf} type="primary">
                        <Icon name="eye" size={13} />
                    </InventoryIconButton>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden print:hidden">
                {printQueue.length === 0 ? (
                    <div className="p-12 text-center text-slate-500">
                        Queue is empty. Go to Inventory products and click the printer icon on stock items.
                    </div>
                ) : (
                    <div className="overflow-x-auto max-h-60">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 dark:bg-slate-700/50">
                                <tr>
                                    <th className="p-3">Product</th>
                                    <th className="p-3">Barcode</th>
                                    <th className="p-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {printQueue.map(item => (
                                    <tr key={item.id} className="border-b dark:border-slate-700">
                                        <td className="p-3">{item.productName} <span className="text-slate-500 text-xs">{item.variantName}</span></td>
                                        <td className="p-3 font-mono">{item.barcode}</td>
                                        <td className="p-3 text-right">
                                            <HoverHint label="Remove Label">
                                                <button
                                                    onClick={() => removeFromPrintQueue(item.id)}
                                                    className="flex h-6 w-6 items-center justify-center rounded-md text-red-500 transition-colors hover:bg-red-50"
                                                    aria-label="Remove Label"
                                                    title="Remove Label"
                                                >
                                                    <Icon name="trash" size={11} />
                                                </button>
                                            </HoverHint>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {showPreview && (
                <div className="fixed inset-0 bg-black/75 z-50 flex flex-col items-center justify-center p-4 print:hidden backdrop-blur-sm">
                    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-5xl h-[90vh] md:h-[85vh] flex flex-col overflow-hidden">
                        <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-900/50">
                            <div>
                                <h3 className="font-bold text-lg text-slate-900 dark:text-white">Preview Print</h3>
                                <p className="text-sm text-slate-500">A4 layout • 3 columns x 10 rows per page</p>
                            </div>
                            <button onClick={() => setShowPreview(false)} className="text-slate-400 hover:text-slate-600 text-2xl leading-none">&times;</button>
                        </div>
                        
                        <div className="flex-1 overflow-y-auto bg-slate-200/50 dark:bg-black/50 p-4 flex justify-center">
                            <div className="space-y-6 transform scale-75 sm:scale-90 md:scale-100 origin-top transition-transform">
                                {labelPages.map((page, pageIndex) => (
                                    <div
                                        key={`preview-page-${pageIndex}`}
                                        className="bg-white shadow-xl text-black box-border"
                                        style={{
                                            width: `${LABEL_PAGE_WIDTH_MM}mm`,
                                            height: `${LABEL_PAGE_HEIGHT_MM}mm`,
                                            paddingTop: `${positiveLabelOffsetTopMm}mm`,
                                            paddingLeft: `${positiveLabelOffsetLeftMm}mm`,
                                            marginTop: `${negativeLabelOffsetTopMm}mm`,
                                            marginLeft: `${negativeLabelOffsetLeftMm}mm`,
                                        }}
                                    >
                                        <div
                                            className="grid box-border"
                                            style={{
                                                width: `${pageContentWidthMm}mm`,
                                                height: `${pageContentHeightMm}mm`,
                                                gridTemplateColumns: `repeat(${LABEL_COLUMNS}, 1fr)`,
                                                gridTemplateRows: `repeat(${LABEL_ROWS}, 1fr)`,
                                                gap: `${LABEL_GAP_MM}mm`,
                                                padding: `${LABEL_PAGE_PADDING_MM}mm`,
                                            }}
                                        >
                                        {page.map(item => {
                                            const labelTitle = buildLabelTitle(item);
                                            const specLines = buildSpecLines(item);
                                            return (
                                                <div key={item.id} className="p-[1mm] flex flex-col justify-between items-center text-black bg-white overflow-hidden">
                                                    <p className="font-bold leading-tight text-center whitespace-nowrap overflow-hidden text-ellipsis" style={{ fontSize: '10px', lineHeight: '1.1', width: '100%' }}>{labelTitle}</p>
                                                    <div className="flex w-full flex-col items-center" style={{ gap: '0.4mm' }}>
                                                        {specLines.map((line, lineIndex) => (
                                                            <p key={`${item.id}-spec-${lineIndex}`} className="text-center whitespace-nowrap overflow-hidden text-ellipsis" style={{ fontSize: '8px', width: '100%' }}>{line}</p>
                                                        ))}
                                                    </div>
                                                    <div className="flex w-full flex-col items-center" style={{ gap: '0.5mm' }}>
                                                        <LazyBarcode
                                                            value={item.barcode || 'N/A'} 
                                                            format="CODE128"
                                                            width={LABEL_BARCODE_MODULE_WIDTH}
                                                            height={LABEL_BARCODE_HEIGHT_PX}
                                                            margin={0}
                                                            displayValue={false}
                                                            lineColor="#000000"
                                                            background="#ffffff"
                                                        />
                                                        <p className="font-mono text-center" style={{ fontSize: '9px', letterSpacing: '0.04em' }}>{item.barcode}</p>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        {Array.from({ length: Math.max(0, 30 - page.length) }).map((_, emptyIndex) => (
                                            <div key={`preview-empty-${pageIndex}-${emptyIndex}`} className="p-[1mm] bg-white" />
                                        ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="p-4 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex justify-between items-center">
                            <div className="text-sm text-slate-500">Total Labels: {printQueue.length}</div>
                            <div className="flex gap-3">
                                <InventoryIconButton label="Close Preview" onClick={() => setShowPreview(false)}>
                                    <Icon name="x" size={13} />
                                </InventoryIconButton>
                                <InventoryIconButton label="Print Sheet" onClick={printAllLabels} disabled={isPreparingPrint || isSavingPdf}>
                                    <Icon name="printer" size={13} />
                                </InventoryIconButton>
                                <InventoryIconButton label="Save PDF" onClick={saveLabelsPdf} disabled={isPreparingPrint || isSavingPdf}>
                                    <Icon name="download" size={13} />
                                </InventoryIconButton>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {printQueue.length > 0 && (
                <div className="print-only-root" style={{ display: 'none' }}>
                    <style>{`
                        @media print {
                            @page {
                                size: A4;
                                margin: 0;
                            }
                            html, body {
                                width: 210mm;
                                min-height: 297mm;
                                margin: 0 !important;
                                padding: 0 !important;
                                background: #ffffff !important;
                                -webkit-print-color-adjust: exact;
                                print-color-adjust: exact;
                                color: #000000 !important;
                            }
                            body * {
                                visibility: hidden;
                            }
                            .print-only-root, .print-only-root * {
                                visibility: visible;
                                color: #000000 !important;
                            }
                            .print-only-root {
                                display: block !important;
                                position: relative;
                                margin: 0 !important;
                                padding: ${positiveLabelOffsetTopMm}mm 0 0 ${positiveLabelOffsetLeftMm}mm !important;
                                width: ${LABEL_PAGE_WIDTH_MM}mm;
                                background: #ffffff !important;
                                box-sizing: border-box;
                                transform: translate(${negativeLabelOffsetLeftMm}mm, ${negativeLabelOffsetTopMm}mm);
                                transform-origin: top left;
                            }
                            .print-only-root .print-page {
                                width: ${pageContentWidthMm}mm;
                                height: ${pageContentHeightMm}mm;
                                display: grid;
                                grid-template-columns: repeat(${LABEL_COLUMNS}, 1fr);
                                grid-template-rows: repeat(${LABEL_ROWS}, 1fr);
                                gap: ${LABEL_GAP_MM}mm;
                                padding: ${LABEL_PAGE_PADDING_MM}mm;
                                page-break-after: always;
                                break-after: page;
                                box-sizing: border-box;
                                background: #ffffff !important;
                            }
                            .print-only-root .print-page:last-child {
                                page-break-after: auto;
                                break-after: auto;
                            }
                            .print-only-root .label-item {
                                border: none;
                                margin: 0;
                                padding: 1mm;
                                display: flex;
                                flex-direction: column;
                                justify-content: space-between;
                                box-sizing: border-box;
                                width: 100%;
                                height: 100%;
                                overflow: hidden;
                                background: #ffffff !important;
                            }
                            .print-only-root .label-title {
                                font-size: 10px;
                                font-weight: bold;
                                line-height: 1.1;
                                white-space: nowrap;
                                overflow: hidden;
                                text-overflow: ellipsis;
                                text-align: center;
                                width: 100%;
                            }
                            .print-only-root .label-specs {
                                display: flex;
                                flex-direction: column;
                                align-items: center;
                                gap: 0.4mm;
                                width: 100%;
                            }
                            .print-only-root .label-spec-line {
                                font-size: 8px;
                                white-space: nowrap;
                                overflow: hidden;
                                text-overflow: ellipsis;
                                text-align: center;
                                width: 100%;
                            }
                            .print-only-root .label-barcode {
                                display: flex;
                                flex-direction: column;
                                align-items: center;
                                justify-content: flex-end;
                                gap: 0.5mm;
                                width: 100%;
                            }
                            .print-only-root .label-barcode svg {
                                display: block;
                                max-width: 100%;
                                height: ${LABEL_BARCODE_HEIGHT_PX}px !important;
                            }
                            .print-only-root .label-barcode-number {
                                font-size: 9px;
                                font-family: monospace;
                                text-align: center;
                                letter-spacing: 0.04em;
                            }
                        }
                    `}</style>
                    {labelPages.map((page, pageIndex) => (
                        <div key={`print-page-${pageIndex}`} className="print-page">
                            {page.map(item => (
                                <div key={item.id} className="label-item" style={{ alignItems: 'center' }}>
                                    <div className="label-title">{buildLabelTitle(item)}</div>
                                    <div className="label-specs">
                                        {buildSpecLines(item).map((line, lineIndex) => (
                                            <div key={`${item.id}-print-spec-${lineIndex}`} className="label-spec-line">{line}</div>
                                        ))}
                                    </div>
                                    <div className="label-barcode">
                                        <LazyBarcode
                                            value={item.barcode || 'N/A'} 
                                            format="CODE128"
                                            width={LABEL_BARCODE_MODULE_WIDTH}
                                            height={LABEL_BARCODE_HEIGHT_PX}
                                            margin={0}
                                            displayValue={false}
                                            lineColor="#000000"
                                            background="#ffffff"
                                        />
                                        <span className="label-barcode-number">{item.barcode}</span>
                                    </div>
                                </div>
                            ))}
                            {Array.from({ length: Math.max(0, 30 - page.length) }).map((_, emptyIndex) => (
                                <div key={`empty-${pageIndex}-${emptyIndex}`} className="label-item" />
                            ))}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

// Archive View Component
const ArchiveView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { products, updateProduct, deleteProducts } = store;
    const currentBranchId = store.currentBranchId || 'all';
    const currentUserRole = store.currentUser?.role;
    const canPermanentlyDelete =
        currentUserRole === 'super-admin' ||
        currentUserRole === 'admin' ||
        currentUserRole === 'business-owner' ||
        currentUserRole === 'manager';
    const [archivePage, setArchivePage] = useState(1);
    const [archiveSearchTerm, setArchiveSearchTerm] = useState('');
    const archivePageSize = 20;
    
    // Get archived products
    const archivedProducts = useMemo(() => {
        return products.filter(p => p.archived === true);
    }, [products]);
    
    // Calculate stock for a product
    const getStock = (product: Product) => {
        return product.variants.reduce((sum, v) => {
            const val = currentBranchId === 'all' ? (v?.quantity ?? 0) : (v?.branchStock?.[currentBranchId] ?? 0);
            return sum + val;
        }, 0);
    };
    
    // Permanently delete product from archive
    const handleDelete = async (product: Product) => {
        if (window.confirm(`Permanently delete "${product.name}"? This action cannot be undone.`)) {
            deleteProducts([product.id]);
        }
    };

    const handleRestore = async (product: Product) => {
        await updateProduct({
            ...product,
            archived: false
        });
    };

    const filteredArchivedProducts = useMemo(() => {
        if (!archiveSearchTerm) {
            return archivedProducts;
        }

        const searchLower = archiveSearchTerm.toLowerCase();

        return archivedProducts.filter((product) => {
            const nameMatch = (product.name || '').toLowerCase().includes(searchLower);
            const brandMatch = (product.brand || '').toLowerCase().includes(searchLower);
            const modelMatch = (product.model || '').toLowerCase().includes(searchLower);
            const categoryMatch = (product.category || '').toLowerCase().includes(searchLower);
            const supplierMatch = (product.supplier || '').toLowerCase().includes(searchLower);
            const variantMatch = (product.variants || []).some((variant) =>
                (variant.sku || '').toLowerCase().includes(searchLower) ||
                (variant.barcode || '').toLowerCase().includes(searchLower)
            );

            return nameMatch || brandMatch || modelMatch || categoryMatch || supplierMatch || variantMatch;
        });
    }, [archivedProducts, archiveSearchTerm]);

    const noArchiveResultsMessage = archiveSearchTerm.trim()
        ? 'No archived products match your search.'
        : 'No archived products yet.';

    const paginatedArchivedProducts = filteredArchivedProducts.slice((archivePage - 1) * archivePageSize, archivePage * archivePageSize);
    const totalArchivePages = Math.max(1, Math.ceil(filteredArchivedProducts.length / archivePageSize));
    
    return (
        <div className="space-y-6">
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Archived Products</h2>
                <p className="text-sm text-slate-500">Restore archived products back into inventory, or permanently delete them from the system.</p>
                <div className="mt-4">
                    <input
                        type="text"
                        value={archiveSearchTerm}
                        onChange={(e) => {
                            setArchivePage(1);
                            setArchiveSearchTerm(e.target.value);
                        }}
                        placeholder="Search archived products..."
                        className="input-field"
                    />
                </div>
            </div>

            {filteredArchivedProducts.length === 0 ? (
                <div className="bg-white dark:bg-slate-800 p-12 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 text-center text-slate-500">
                    {noArchiveResultsMessage}
                </div>
            ) : (
                <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 text-slate-600 dark:bg-slate-900/40 dark:text-slate-300">
                                <tr>
                                    <th className="px-4 py-3 font-semibold">Product</th>
                                    <th className="px-4 py-3 font-semibold">Category</th>
                                    <th className="px-4 py-3 font-semibold">SKU</th>
                                    <th className="px-4 py-3 font-semibold">Barcode</th>
                                    <th className="px-4 py-3 font-semibold">Stock</th>
                                    <th className="px-4 py-3 font-semibold">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {paginatedArchivedProducts.map((record) => {
                                    const firstVariant = record.variants?.[0];
                                    return (
                                        <tr key={record.id} className="border-t border-slate-200 dark:border-slate-700">
                                            <td className="px-4 py-3">
                                                <div className="font-medium">{record.name}</div>
                                                <div className="text-xs text-slate-500">{record.brand} {record.model}</div>
                                            </td>
                                            <td className="px-4 py-3">{record.category}</td>
                                            <td className="px-4 py-3 text-xs">{firstVariant?.sku || '-'}</td>
                                            <td className="px-4 py-3 text-xs">{firstVariant?.barcode || '-'}</td>
                                            <td className="px-4 py-3">{getStock(record)}</td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-2">
                                                    <InventoryIconButton label="Restore Product" size="small" onClick={() => handleRestore(record)}>
                                                        <Icon name="corner-up-left" size={12} />
                                                    </InventoryIconButton>
                                                    {canPermanentlyDelete && (
                                                        <InventoryIconButton label="Delete Product" size="small" danger onClick={() => handleDelete(record)}>
                                                            <Icon name="trash" size={12} />
                                                        </InventoryIconButton>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                    <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm dark:border-slate-700">
                        <span className="text-slate-500 dark:text-slate-400">Page {archivePage} of {totalArchivePages}</span>
                        <div className="flex items-center gap-2">
                            <InventoryIconButton label="Previous Page" size="small" onClick={() => setArchivePage(Math.max(1, archivePage - 1))} disabled={archivePage === 1}>
                                <Icon name="chevron-left" size={12} />
                            </InventoryIconButton>
                            <InventoryIconButton label="Next Page" size="small" onClick={() => setArchivePage(Math.min(totalArchivePages, archivePage + 1))} disabled={archivePage === totalArchivePages}>
                                <Icon name="chevron-right" size={12} />
                            </InventoryIconButton>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

const SupplierAnalyticsView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { products, sales, appSettings } = store;
    
    // Calculate supplier performance metrics
    const supplierMetrics = useMemo(() => {
        const supplierData: Record<string, {
            name: string;
            totalRevenue: number;
            totalQuantity: number;
            productCount: number;
            avgMargin: number;
            lastSaleDate?: Date;
            onTimeDeliveryRate: number;
            qualityScore: number;
            leadTimeAvg: number;
            costCompetitiveness: number;
            reliabilityScore: number;
            totalOrders: number;
            delayedOrders: number;
            returnedItems: number;
            damagedItems: number;
        }> = {};
        
        // Get all unique suppliers
        const suppliers = [...new Set(products.map(p => p.supplier).filter(Boolean))] as string[];
        
        // Initialize supplier data
        suppliers.forEach(supplier => {
            supplierData[supplier] = {
                name: supplier,
                totalRevenue: 0,
                totalQuantity: 0,
                productCount: 0,
                avgMargin: 0,
                lastSaleDate: undefined,
                onTimeDeliveryRate: 100, // Default to 100% on-time delivery
                qualityScore: 100, // Default to perfect quality
                leadTimeAvg: 7, // Default 7-day lead time
                costCompetitiveness: 0, // Will be calculated
                reliabilityScore: 100, // Composite score
                totalOrders: 0,
                delayedOrders: 0,
                returnedItems: 0,
                damagedItems: 0
            };
        });
        
        // Calculate metrics based on sales data
        sales.forEach(sale => {
            sale.items.forEach(item => {
                const product = products.find(p => p.id === item.productId);
                if (product && product.supplier) {
                    const supplier = product.supplier;
                    const revenue = item.salePrice * item.cartQuantity;
                    const cost = item.costPrice * item.cartQuantity;
                    const margin = revenue - cost;
                    const marginPercent = revenue > 0 ? (margin / revenue) * 100 : 0;
                    
                    if (!supplierData[supplier]) {
                        supplierData[supplier] = {
                            name: supplier,
                            totalRevenue: 0,
                            totalQuantity: 0,
                            productCount: 0,
                            avgMargin: 0,
                            lastSaleDate: undefined,
                            onTimeDeliveryRate: 100,
                            qualityScore: 100,
                            leadTimeAvg: 7,
                            costCompetitiveness: 0,
                            reliabilityScore: 100,
                            totalOrders: 0,
                            delayedOrders: 0,
                            returnedItems: 0,
                            damagedItems: 0
                        };
                    }
                    
                    supplierData[supplier].totalRevenue += revenue;
                    supplierData[supplier].totalQuantity += item.cartQuantity;
                    supplierData[supplier].productCount += 1;
                    supplierData[supplier].totalOrders += 1;
                    
                    // Update last sale date
                    if (!supplierData[supplier].lastSaleDate || sale.date > supplierData[supplier].lastSaleDate) {
                        supplierData[supplier].lastSaleDate = sale.date;
                    }
                    
                    // Accumulate margin for average calculation
                    supplierData[supplier].avgMargin = ((supplierData[supplier].avgMargin * (supplierData[supplier].productCount - 1)) + marginPercent) / supplierData[supplier].productCount;
                    
                    // In a real system, this would come from actual supplier performance data
                    // For now, we only use data that comes from real transactions
                    // Artificial simulation removed to ensure data integrity
                    // NOTE: This was causing issues, so we'll handle it differently
                    // The artificial simulation has been removed elsewhere
                }
            });
        });
        
        // Calculate derived metrics
        Object.values(supplierData).forEach(supplier => {
            // On-time delivery rate
            if (supplier.totalOrders > 0) {
                supplier.onTimeDeliveryRate = ((supplier.totalOrders - supplier.delayedOrders) / supplier.totalOrders) * 100;
            }
            
            // Quality score (based on returns and damages)
            const totalItems = supplier.totalQuantity;
            if (totalItems > 0) {
                const returnRate = (supplier.returnedItems / totalItems) * 100;
                const damageRate = (supplier.damagedItems / totalItems) * 100;
                supplier.qualityScore = Math.max(0, 100 - (returnRate * 2) - (damageRate * 3));
            }
            
            // Lead time should come from actual supplier data
            // For now, we'll set it to null/undefined to indicate no data
            // supplier.leadTimeAvg = Math.max(1, 7 - (supplier.onTimeDeliveryRate / 20));
            // Actual lead time data should come from real supplier transactions
            supplier.leadTimeAvg = 0; // Set to 0 as default when no real data exists
            
            // Cost competitiveness (simplified - in real system would compare to market rates)
            supplier.costCompetitiveness = Math.min(100, supplier.avgMargin / 2);
            
            // Reliability score (composite of all metrics)
            // Since lead time is not real data, we exclude it from the calculation
            supplier.reliabilityScore = (
                (supplier.onTimeDeliveryRate * 0.4) +  // Increased weight
                (supplier.qualityScore * 0.4) +
                // (Math.max(0, 100 - (supplier.leadTimeAvg * 5)) * 0.2) +  // Excluded artificial lead time
                (supplier.costCompetitiveness * 0.2)  // Adjusted weight
            );
        });
        
        // Convert to array and sort by reliability score
        return Object.values(supplierData)
            .filter(s => s.totalRevenue > 0)
            .sort((a, b) => b.reliabilityScore - a.reliabilityScore);
    }, [products, sales]);
    
    // Format currency
    const formatCurrency = (amount: number) => {
        const currencyConfig = getCurrencyConfigFromSettings(appSettings);
        return formatCurrencyNew(amount, currencyConfig);
    };
    
    // Format date
    const formatDate = (date?: Date) => {
        if (!date) return 'N/A';
        return new Date(date).toLocaleDateString();
    };
    
    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">Supplier Analytics</h2>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">Performance metrics and insights for your suppliers</p>
                </div>
            </div>
            
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Total Suppliers</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{supplierMetrics.length}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Avg. Reliability</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">
                        {supplierMetrics.length > 0 ? (supplierMetrics.reduce((sum, s) => sum + s.reliabilityScore, 0) / supplierMetrics.length).toFixed(1) : '0'}%
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Top Performer</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white truncate">
                        N/A
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                        Connect supplier tracking
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Total Revenue</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">
                        {formatCurrency(supplierMetrics.reduce((sum, s) => sum + s.totalRevenue, 0))}
                    </div>
                </div>
            </div>
            
            {/* Supplier Performance Table */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="p-5 border-b border-slate-200 dark:border-slate-700">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Supplier Performance</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">Ranked by reliability score</p>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-sm">
                            <tr>
                                <th className="p-4 w-12">Rank</th>
                                <th className="p-4">Supplier</th>
                                <th className="p-4 text-right">Reliability</th>
                                <th className="p-4 text-right">On-Time Delivery</th>
                                <th className="p-4 text-right">Quality Score</th>
                                <th className="p-4 text-right">Lead Time</th>
                                <th className="p-4 text-right">Revenue</th>
                                <th className="p-4 text-right">Products</th>
                            </tr>
                        </thead>
                        <tbody>
                            {supplierMetrics.length > 0 ? (
                                supplierMetrics.map((supplier, index) => (
                                    <tr key={supplier.name} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                        <td className="p-4 font-bold text-slate-900 dark:text-white">#{index + 1}</td>
                                        <td className="p-4 font-medium">{supplier.name}</td>
                                        <td className="p-4 text-right">
                                            <div className="font-bold">{supplier.reliabilityScore.toFixed(1)}%</div>
                                            <div className="text-xs text-slate-500">Composite Score</div>
                                        </td>
                                        <td className="p-4 text-right">
                                            <div className="font-bold">{supplier.onTimeDeliveryRate.toFixed(1)}%</div>
                                            <div className="text-xs text-slate-500">{supplier.delayedOrders} delayed</div>
                                        </td>
                                        <td className="p-4 text-right">
                                            <div className="font-bold">{supplier.qualityScore.toFixed(1)}%</div>
                                            <div className="text-xs text-slate-500">{supplier.returnedItems + supplier.damagedItems} issues</div>
                                        </td>
                                        <td className="p-4 text-right">
                                            <div className="font-bold">{supplier.leadTimeAvg.toFixed(1)} days</div>
                                            <div className="text-xs text-slate-500">avg lead time</div>
                                        </td>
                                        <td className="p-4 text-right text-slate-900 dark:text-white">{formatCurrency(supplier.totalRevenue)}</td>
                                        <td className="p-4 text-right">{supplier.productCount}</td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={8} className="p-8 text-center text-slate-500 dark:text-slate-400">
                                        No supplier data available. Add products with supplier information to see analytics.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            
            {/* Supplier Insights */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <h3 className="font-bold text-slate-900 dark:text-white mb-4">Top Performing Suppliers</h3>
                    <div className="text-center py-8">
                        <div className="text-slate-400 mb-2">🏭</div>
                        <h4 className="text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">No Supplier Data</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-500">
                            Connect supplier tracking to enable performance metrics.
                        </p>
                    </div>
                </div>
                
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <h3 className="font-bold text-slate-900 dark:text-white mb-4">Performance Distribution</h3>
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="text-slate-600 dark:text-slate-300">Excellent (90%+)</div>
                            <div className="font-bold text-slate-900 dark:text-white">
                                {supplierMetrics.filter(s => s.reliabilityScore >= 90).length}
                            </div>
                        </div>
                        <div className="flex items-center justify-between">
                            <div className="text-slate-600 dark:text-slate-300">Good (75-89%)</div>
                            <div className="font-bold text-slate-900 dark:text-white">
                                {supplierMetrics.filter(s => s.reliabilityScore >= 75 && s.reliabilityScore < 90).length}
                            </div>
                        </div>
                        <div className="flex items-center justify-between">
                            <div className="text-slate-600 dark:text-slate-300">Needs Improvement (&lt;75%)</div>
                            <div className="font-bold text-slate-900 dark:text-white">
                                {supplierMetrics.filter(s => s.reliabilityScore < 75).length}
                            </div>
                        </div>
                        <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
                            <div className="flex items-center justify-between">
                                <div className="text-slate-600 dark:text-slate-300 font-bold">Avg. On-Time Delivery</div>
                                <div className="font-bold text-slate-900 dark:text-white">
                                    {supplierMetrics.length > 0 ? 
                                        (supplierMetrics.reduce((sum, s) => sum + s.onTimeDeliveryRate, 0) / supplierMetrics.length).toFixed(1) + '%' : '0%'}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

// ABC Analysis View Component
const ABCAnalysisView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { products, appSettings, currentBranchId, sales } = store;
    
    // Calculate ABC analysis data
    const abcData = useMemo(() => {
        // Create indexed maps for faster lookups
        const productMap = new Map(products.map(p => [p.id, p]));
        
        // Calculate item values (quantity * cost price)
        const items: {
            product: Product;
            variant: ProductVariant;
            currentValue: number;
            currentStock: number;
            salesValue: number;
            category: 'A' | 'B' | 'C';
        }[] = [];
        
        // Create a map of variant sales to avoid repeated filtering
        const variantSalesMap = new Map<string, any[]>();
        sales.forEach(sale => {
            sale.items.forEach(item => {
                if (!variantSalesMap.has(item.id)) {
                    variantSalesMap.set(item.id, []);
                }
                variantSalesMap.get(item.id)?.push(sale);
            });
        });
        
        // Calculate total inventory value
        let totalInventoryValue = 0;
        
        products.forEach(product => {
            product.variants.forEach(variant => {
                const currentStock = currentBranchId === 'all' ? 
                    (variant?.individualItems && variant?.availableItems ? variant.availableItems.length : variant.quantity) : 
                    (variant.branchStock?.[currentBranchId] || 0);
                const currentValue = currentStock * variant.costPrice;
                totalInventoryValue += currentValue;
                
                // Calculate sales value for this variant using the map
                let salesValue = 0;
                const variantSales = variantSalesMap.get(variant.id) || [];
                
                variantSales.forEach(sale => {
                    sale.items.forEach(item => {
                        if (item.id === variant.id) {
                            salesValue += item.salePrice * item.cartQuantity;
                        }
                    });
                });
                
                items.push({
                    product,
                    variant,
                    currentValue,
                    currentStock,
                    salesValue,
                    category: 'C' // Will be updated below
                });
            });
        });
        
        // Sort items by current value (descending)
        items.sort((a, b) => b.currentValue - a.currentValue);
        
        // Apply ABC categorization
        let cumulativeValue = 0;
        items.forEach(item => {
            cumulativeValue += item.currentValue;
            const percentage = (cumulativeValue / totalInventoryValue) * 100;
            
            if (percentage <= 80) {
                item.category = 'A'; // Top 80% value items
            } else if (percentage <= 95) {
                item.category = 'B'; // Next 15% value items
            } else {
                item.category = 'C'; // Remaining 5% value items
            }
        });
        
        return items;
    }, [products, currentBranchId, sales]);
    
    // Calculate category summaries
    const categorySummary = useMemo(() => {
        const summary = {
            A: { count: 0, value: 0, sales: 0 },
            B: { count: 0, value: 0, sales: 0 },
            C: { count: 0, value: 0, sales: 0 }
        };
        
        abcData.forEach(item => {
            summary[item.category].count++;
            summary[item.category].value += item.currentValue;
            summary[item.category].sales += item.salesValue;
        });
        
        return summary;
    }, [abcData]);
    
    // Format currency
    const formatCurrency = (amount: number) => {
        const currencyConfig = getCurrencyConfigFromSettings(appSettings);
        return formatCurrencyNew(amount, currencyConfig);
    };
    
    // Get category color
    const getCategoryColor = (category: 'A' | 'B' | 'C') => {
        switch (category) {
            case 'A': return 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400';
            case 'B': return 'bg-orange-100 text-orange-800 dark:bg-orange-900/20 dark:text-orange-400';
            case 'C': return 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400';
            default: return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
        }
    };
    
    const handleGenerateQRCodes = (productIds: string[]) => {
        // Get selected products
        const selectedProducts = products.filter(p => productIds.includes(p.id));
        
        // Generate QR code data
        const qrCodes = selectedProducts.flatMap(product => 
            product.variants.map(variant => ({
                productId: product.id,
                productName: product.name,
                variantName: variant.name,
                sku: variant.sku,
                barcode: variant.barcode,
                price: variant.salePrice,
                currency: getCurrencyConfigFromSettings(appSettings).symbol,
                // Create a JSON string with product information for the QR code
                qrData: JSON.stringify({
                    id: product.id,
                    name: product.name,
                    variantId: variant.id,
                    variantName: variant.name,
                    sku: variant.sku,
                    barcode: variant.barcode,
                    price: variant.salePrice,
                    currency: getCurrencyConfigFromSettings(appSettings).symbol
                })
            }))
        );
        
        // Create a printable HTML page with QR codes
        const printWindow = window.open('', '_blank');
        if (printWindow) {
            printWindow.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Product QR Codes</title>
                    <style>
                        body { 
                            font-family: Arial, sans-serif; 
                            margin: 0; 
                            padding: 20px; 
                            background-color: #f5f5f5;
                        }
                        .qr-container {
                            display: grid;
                            grid-template-columns: repeat(3, 1fr);
                            gap: 20px;
                            max-width: 210mm;
                            margin: 0 auto;
                        }
                        .qr-card {
                            border: 1px solid #ddd;
                            border-radius: 8px;
                            padding: 15px;
                            background: white;
                            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
                            text-align: center;
                        }
                        .product-name {
                            font-size: 16px;
                            font-weight: bold;
                            margin-bottom: 10px;
                            color: #333;
                        }
                        .variant-name {
                            font-size: 14px;
                            color: #666;
                            margin-bottom: 15px;
                        }
                        .qr-code {
                            margin: 10px 0;
                            display: flex;
                            justify-content: center;
                        }
                        .price {
                            font-size: 18px;
                            font-weight: bold;
                            color: #e74c3c;
                            margin: 10px 0;
                        }
                        .info {
                            font-size: 12px;
                            color: #888;
                            font-family: monospace;
                        }
                        @media print {
                            body {
                                background-color: white;
                            }
                            .qr-container {
                                grid-template-columns: repeat(3, 1fr);
                            }
                        }
                    </style>
                </head>
                <body>
                    <div class="qr-container">
                        ${qrCodes.map(qr => `
                            <div class="qr-card">
                                <div class="product-name">${qr.productName}</div>
                                <div class="variant-name">${qr.variantName}</div>
                                <div class="qr-code">
                                    <div id="qr-${qr.productId}-${qr.variantName.replace(/[^a-zA-Z0-9]/g, '')}" style="padding: 10px; background: white; display: inline-block;"></div>
                                </div>
                                <div class="price">${qr.currency}${qr.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                                <div class="info">SKU: ${qr.sku || 'N/A'}</div>
                                ${qr.barcode ? `<div class="info">Barcode: ${qr.barcode}</div>` : ''}
                            </div>
                        `).join('')}
                    </div>
                    <script src="https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js"></script>
                    <script>
                        window.onload = function() {
                            ${qrCodes.map(qr => `
                                try {
                                    const qrData = ${JSON.stringify(qr.qrData)};
                                    const qrCode = qrcode(0, 'M');
                                    qrCode.addData(qrData);
                                    qrCode.make();
                                    document.getElementById('qr-${qr.productId}-${qr.variantName.replace(/[^a-zA-Z0-9]/g, '')}').innerHTML = qrCode.createImgTag(4);
                                } catch (e) {
                                    console.error('Error generating QR code:', e);
                                    document.getElementById('qr-${qr.productId}-${qr.variantName.replace(/[^a-zA-Z0-9]/g, '')}').innerHTML = '<div>QR Code Error</div>';
                                }
                            `).join('')}
                            window.print();
                        }
                    </script>
                </body>
                </html>
            `);
            printWindow.document.close();
        }
    };
    
    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">Inventory categorization based on value and importance</p>
                </div>
            </div>
            
            {/* ABC Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center justify-between">
                        <div>
                            <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Category A Items</div>
                            <div className="text-2xl font-bold text-slate-900 dark:text-white">{categorySummary.A.count}</div>
                        </div>
                        <div className={`px-3 py-1 rounded-full text-sm font-bold ${getCategoryColor('A')}`}>
                            A
                        </div>
                    </div>
                    <div className="mt-3 text-sm">
                        <div className="flex justify-between">
                            <span className="text-slate-500 dark:text-slate-400">Value:</span>
                            <span className="font-medium">{formatCurrency(categorySummary.A.value)}</span>
                        </div>
                        <div className="flex justify-between mt-1">
                            <span className="text-slate-500 dark:text-slate-400">Sales:</span>
                            <span className="font-medium">{formatCurrency(categorySummary.A.sales)}</span>
                        </div>
                    </div>
                </div>
                
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center justify-between">
                        <div>
                            <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Category B Items</div>
                            <div className="text-2xl font-bold text-slate-900 dark:text-white">{categorySummary.B.count}</div>
                        </div>
                        <div className={`px-3 py-1 rounded-full text-sm font-bold ${getCategoryColor('B')}`}>
                            B
                        </div>
                    </div>
                    <div className="mt-3 text-sm">
                        <div className="flex justify-between">
                            <span className="text-slate-500 dark:text-slate-400">Value:</span>
                            <span className="font-medium">{formatCurrency(categorySummary.B.value)}</span>
                        </div>
                        <div className="flex justify-between mt-1">
                            <span className="text-slate-500 dark:text-slate-400">Sales:</span>
                            <span className="font-medium">{formatCurrency(categorySummary.B.sales)}</span>
                        </div>
                    </div>
                </div>
                
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center justify-between">
                        <div>
                            <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Category C Items</div>
                            <div className="text-2xl font-bold text-slate-900 dark:text-white">{categorySummary.C.count}</div>
                        </div>
                        <div className={`px-3 py-1 rounded-full text-sm font-bold ${getCategoryColor('C')}`}>
                            C
                        </div>
                    </div>
                    <div className="mt-3 text-sm">
                        <div className="flex justify-between">
                            <span className="text-slate-500 dark:text-slate-400">Value:</span>
                            <span className="font-medium">{formatCurrency(categorySummary.C.value)}</span>
                        </div>
                        <div className="flex justify-between mt-1">
                            <span className="text-slate-500 dark:text-slate-400">Sales:</span>
                            <span className="font-medium">{formatCurrency(categorySummary.C.sales)}</span>
                        </div>
                    </div>
                </div>
            </div>
            
            {/* ABC Analysis Table */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="p-5 border-b border-slate-200 dark:border-slate-700">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Inventory Items by ABC Category</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">Sorted by inventory value (highest first)</p>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-sm">
                            <tr>
                                <th className="p-4">Product</th>
                                <th className="p-4">Variant</th>
                                <th className="p-4 text-center">Current Stock</th>
                                <th className="p-4 text-right">Unit Cost</th>
                                <th className="p-4 text-right">Current Value</th>
                                <th className="p-4 text-right">Sales Value</th>
                                <th className="p-4 text-center">Category</th>
                            </tr>
                        </thead>
                        <tbody>
                            {abcData.length > 0 ? (
                                abcData.map((item, index) => (
                                    <tr key={`${item.product.id}-${item.variant.id}`} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                        <td className="p-4 font-medium">{item.product.name}</td>
                                        <td className="p-4">
                                            <div>{item.variant.name}</div>
                                            <div className="text-xs text-slate-500">{item.variant.sku || 'No SKU'}</div>
                                        </td>
                                        <td className="p-4 text-center">{item.currentStock}</td>
                                        <td className="p-4 text-right">{formatCurrency(item.variant.costPrice)}</td>
                                        <td className="p-4 text-right font-bold">{formatCurrency(item.currentValue)}</td>
                                        <td className="p-4 text-right">{formatCurrency(item.salesValue)}</td>
                                        <td className="p-4 text-center">
                                            <span className={`px-2 py-1 rounded-full text-xs font-semibold ${getCategoryColor(item.category)}`}>
                                                {item.category}
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={7} className="p-8 text-center text-slate-500 dark:text-slate-400">
                                        No inventory items found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            
            {/* ABC Analysis Explanation */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h3 className="font-bold text-slate-900 dark:text-white mb-4">ABC Analysis Methodology</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
                        <h4 className="font-bold text-red-800 dark:text-red-200 mb-2">Category A (80%)</h4>
                        <p className="text-sm text-red-700 dark:text-red-300">
                            High-value items that typically represent 20% of inventory but account for 80% of total value. These require the most attention and control.
                        </p>
                    </div>
                    <div className="p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                        <h4 className="font-bold text-orange-800 dark:text-orange-200 mb-2">Category B (15%)</h4>
                        <p className="text-sm text-orange-700 dark:text-orange-300">
                            Medium-value items that typically represent 30% of inventory and account for 15% of total value. These require moderate control.
                        </p>
                    </div>
                    <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                        <h4 className="font-bold text-green-800 dark:text-green-200 mb-2">Category C (5%)</h4>
                        <p className="text-sm text-green-700 dark:text-green-300">
                            Low-value items that typically represent 50% of inventory but account for only 5% of total value. These require minimal control.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};


export default Inventory;




import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import type { AppStore, Product, ProductVariant, InventoryLog, PurchaseOrder, PurchaseOrderItem, QualityCheckpoint, PrintQueueItem } from '../types';
import { useModal } from '../hooks/useModal';
import { useModal as useEntityModal } from './modals/ModalContext';
import ProductProfileModal from './ProductProfileModal';
import UniversalSegmentedTabs from './UniversalSegmentedTabs';
import ActionToolbar from './ActionToolbar';
import { BrowserMultiFormatReader, NotFoundException } from '@zxing/library';
import { Icon } from './icons';
import toast from 'react-hot-toast';
import { formatCurrency as formatCurrencyNew, getCurrencyConfigFromSettings } from '../utils/currencyFormatter';
import { Table, Button, Switch } from 'antd';
import { useBarcodeScanner } from '../hooks/useBarcodeScanner';
import Barcode from 'react-barcode';
import { parseProductsFromImportCsv } from '../utils/productImport';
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
}

const Inventory: React.FC<{ store: AppStore }> = ({ store }) => {
    // Global modal hook for the entire inventory component
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { closeModal } = useModal<any>();
    
    // Entity modal hook
    const { openModal: openEntityModal } = useEntityModal();

    const [activeTab, setActiveTab] = useState<'products' | 'services' | 'history' | 'print' | 'archive' | 'suppliers' | 'alerts' | 'serial' | 'expiry' | 'batch'>('products');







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
                {activeTab === 'expiry' && <ExpirationMonitoringView store={store} />}
                {activeTab === 'batch' && <BatchTrackingView store={store} />}
                {activeTab === 'audit' && <AuditTrailView store={store} />}
                {activeTab === 'aging' && <InventoryAgingView store={store} />}
                {activeTab === 'forecast' && <DemandForecastingView store={store} />}
                {activeTab === 'transfers' && <TransferHistoryView store={store} />}
                {activeTab === 'purchase-orders' && <PurchaseOrdersView store={store} />}
                {activeTab === 'pre-orders' && <PreOrderInventoryView store={store} />}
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

    const { products, sales, updateProducts, deleteProducts, currentUser, importProducts, appSettings, productCategories, addInventoryLog, currentBranchId, updateProduct } = store;
    
    // Filter products to show only services
    const serviceProducts = useMemo(() => {
        return products.filter(product => product.productStatus === 'Service');
    }, [products]);
    
    // Custom onViewProduct that opens the new entity view modal
    const handleViewProduct = (product: Product) => {
        openEntityModal('product', product.id);
    };
    
    // Monitor products loading - ONLY set error on actual network/permission issues
    useEffect(() => {
        if (store.currentUser) {
            // Set loading to false after initial load attempt (regardless of product count)
            const timer = setTimeout(() => {
                setIsLoadingProducts(false);
                // Only show error if we suspect actual loading failure (not empty success)
                if (serviceProducts.length === 0) {
                    // This is a valid empty state, not an error
                    console.log('Service products loaded successfully - collection is empty');
                }
            }, 3000);

            return () => clearTimeout(timer);
        } else {
            setIsLoadingProducts(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [store.currentUser]);

    // Reset error when products load successfully
    useEffect(() => {
        if (serviceProducts.length >= 0) { // Changed from > 0 to >= 0 to handle empty collections
            setProductsLoadError(null);
            setIsLoadingProducts(false);
        }
         
    }, [serviceProducts.length]);
    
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
    
    // Get branch stock for current branch
    const getBranchStock = useCallback((product: Product) => {
        if (currentBranchId === 'all') {
            // Return total stock across all branches
            return product.variants.reduce((total, variant) => {
                return total + (variant.quantity || 0);
            }, 0);
        } else {
            // Return stock for current branch
            return product.variants.reduce((total, variant) => {
                return total + ((variant.branchStock?.[currentBranchId] as number) || 0);
            }, 0);
        }
    }, [currentBranchId]);
    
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
                escapeCsvCell((variant.availableItems && Array.isArray(variant.availableItems)) ? variant.availableItems.length : variant.quantity),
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
                        condition: (values[headers.indexOf('condition')] || 'New') as 'New' | 'Used',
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
                        condition: 'New',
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
                <div className="bg-white dark:bg-slate-800 p-8 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
                    <p className="text-slate-600 dark:text-slate-400">Loading service products...</p>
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
                            <Icon name="download" size={16} />
                        ),
                        style: 'secondary',
                        onClick: handleDownloadCSV
                    },
                    {
                        id: 'export-filtered',
                        label: 'Export Filtered',
                        icon: (
                            <Icon name="download" size={16} />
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
                                    escapeCsvCell(variant.quantity),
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
                            <Icon name="upload" size={16} />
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
                            <Icon name="plus" size={16} />
                        ),
                        style: 'primary',
                        onClick: openAddModal
                    },
                    {
                        id: 'bulk-edit',
                        label: selectedProductIds.size > 0 ? `Bulk Edit (${selectedProductIds.size})` : 'Bulk Edit',
                        icon: (
                            <Icon name="edit" size={16} />
                        ),
                        style: 'secondary',
                        onClick: () => setIsBulkEditModalOpen(true),
                        disabled: selectedProductIds.size === 0
                    },
                    {
                        id: 'bulk-delete',
                        label: selectedProductIds.size > 0 ? `Delete (${selectedProductIds.size})` : 'Delete Selected',
                        icon: (
                            <Icon name="trash" size={16} />
                        ),
                        style: 'danger',
                        onClick: handleBulkDelete,
                        disabled: selectedProductIds.size === 0
                    }
                ]}
            />
            
            {/* Filters */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-4">
                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Search</label>
                        <input 
                            type="text" 
                            placeholder="Search services..." 
                            value={searchTerm} 
                            onChange={e => setSearchTerm(e.target.value)} 
                            className="input-field w-full"
                        />
                    </div>
                    
                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Stock Status</label>
                        <select value={stockFilter} onChange={e => setStockFilter(e.target.value)} className="input-field w-full">
                            <option value="all">All Statuses</option>
                            <option value="in">In Stock</option>
                            <option value="low">Low Stock</option>
                            <option value="out">Out of Stock</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Category</label>
                        <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="input-field w-full">
                            <option value="all">All Categories</option>
                            {productCategories.map(cat => <option key={cat} value={cat}>{cat}</option>).slice(0, 20)}
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Supplier</label>
                        <select value={supplierFilter} onChange={e => setSupplierFilter(e.target.value)} className="input-field w-full">
                            <option value="all">All Suppliers</option>
                            {[...new Set(serviceProducts.map(p => p.supplier))].map(supplier => (
                                <option key={supplier} value={supplier}>{supplier}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Condition</label>
                        <select value={conditionFilter} onChange={e => setConditionFilter(e.target.value)} className="input-field w-full">
                            <option value="all">All Conditions</option>
                            <option value="New">New</option>
                            <option value="Used">Used</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Sales Type</label>
                        <select value={salesTypeFilter} onChange={e => setSalesTypeFilter(e.target.value)} className="input-field w-full">
                            <option value="all">All Types</option>
                            <option value="Retail">Retail</option>
                            <option value="Wholesale">Wholesale</option>
                            <option value="Both">Both</option>
                        </select>
                    </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Min Price</label>
                        <input type="number" placeholder="0" value={minPrice} onChange={e => setMinPrice(e.target.value)} className="input-field w-full" />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Max Price</label>
                        <input type="number" placeholder="∞" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} className="input-field w-full" />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Items Per Page</label>
                        <select value={itemsPerPage} onChange={e => setItemsPerPage(parseInt(e.target.value))} className="input-field w-full">
                            <option value={20}>20 per page</option>
                            <option value={50}>50 per page</option>
                            <option value={100}>100 per page</option>
                        </select>
                    </div>
                    <div className="flex items-end">
                        <button 
                            onClick={() => {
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
                            className="btn btn-secondary w-full"
                        >
                            Clear Filters
                        </button>
                    </div>
                </div>
            </div>
            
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
                                                    <button 
                                                        onClick={() => handleViewProduct(product)}
                                                        className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400"
                                                        title="View Product"
                                                    >
                                                        <Icon name="eye" size={16} />
                                                    </button>
                                                    <button 
                                                        onClick={() => {
                                                            setEditingProduct(product);
                                                            setIsModalOpen(true);
                                                        }}
                                                        className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400"
                                                        title="Edit Product"
                                                    >
                                                        <Icon name="edit" size={16} />
                                                    </button>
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
                        <button 
                            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                            disabled={currentPage === 1}
                            className={`px-4 py-2 rounded-lg ${currentPage === 1 ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-600'}`}
                        >
                            Previous
                        </button>
                        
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
                        
                        <button 
                            onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                            disabled={currentPage === totalPages}
                            className={`px-4 py-2 rounded-lg ${currentPage === totalPages ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-600'}`}
                        >
                            Next
                        </button>
                    </div>
                </div>
            )}
            
            {/* Product Profile Modal */}
            {isModalOpen && (
                <ProductProfileModal 
                    product={editingProduct} 
                    onClose={() => {
                        setIsModalOpen(false);
                        setEditingProduct(null);
                    }} 
                    store={store} 
                />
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

    const { products, sales, updateProducts, deleteProducts, currentUser, importProducts, appSettings, productCategories, addInventoryLog, currentBranchId, updateProduct, addToPrintQueue } = store;
    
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

    // Monitor products loading - ONLY set error on actual network/permission issues
    useEffect(() => {
        if (store.currentUser) {
            // Set loading to false after initial load attempt (regardless of product count)
            const timer = setTimeout(() => {
                setIsLoadingProducts(false);
                // Only show error if we suspect actual loading failure (not empty success)
                if (products.length === 0) {
                    // This is a valid empty state, not an error
                    console.log('Products loaded successfully - collection is empty');
                }
            }, 3000);

            return () => clearTimeout(timer);
        } else {
            setIsLoadingProducts(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [store.currentUser]);

    // Reset error when products load successfully
    useEffect(() => {
        if (products.length >= 0) { // Changed from > 0 to >= 0 to handle empty collections
            setProductsLoadError(null);
            setIsLoadingProducts(false);
        }
    }, [products.length]);
    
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
                    condition: 'New'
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
            
            // Initialize ZXing barcode reader
            const codeReader = new BrowserMultiFormatReader();
            
            // Barcode scanning function
            let scanInterval: NodeJS.Timeout | null = null;
            
            const scanFrame = async () => {
                if (video.readyState === video.HAVE_ENOUGH_DATA) {
                    try {
                        // Attempt to decode barcode from video
                        const result = await codeReader.decodeFromVideoElement(video);
                        if (result) {
                            alert(`Barcode detected: ${result.getText()}`);
                            
                            // Process the scanned barcode
                            handleScan(result.getText());
                            
                            // Close the scanner
                            closeModal();
                        }
                    } catch (err) {
                        // NotFoundException is expected when no barcode is found
                        if (!(err instanceof NotFoundException)) {
                            console.error('Error decoding barcode:', err);
                        }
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
    
    const getBranchStock = (p: Product) => {
      const variants = p?.variants ?? [];
      return variants.reduce((sum, v) => {
        const val = currentBranchId === 'all' ? (v?.quantity ?? 0) : (v?.branchStock?.[currentBranchId] ?? 0);
        return sum + val;
      }, 0);
    }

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
        const firstSaleDate = new Date(Math.min(...productSales.map(s => s.date.getTime())));
        const lastSaleDate = new Date(Math.max(...productSales.map(s => s.date.getTime())));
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
            const matchesSalesType = salesTypeFilter === 'all' || p.salesType === salesTypeFilter;
            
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
        // eslint-disable-next-line react-hooks/exhaustive-deps
    , [products, searchTerm, stockFilter, supplierFilter, categoryFilter, minPrice, maxPrice, sortConfig, appSettings.inventory.lowStockThreshold, currentBranchId]);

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
                    branchStock: {}
                }));
                await updateProduct({
                    ...product,
                    variants: archivedVariants,
                    archived: true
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
            
        const headers = ['productId', 'productName', 'brand', 'model', 'category', 'supplier', 'description', 'specs', 'remark', 'salesType', 'condition', 'marketplaceTargets', 'marketingTitle', 'marketingDescription', 'marketingTags', 'socialMediaCaption', 'variantId', 'variantName', 'sku', 'barcode', 'warranty', 'costPrice', 'salePrice', 'wholesalePrice', 'ecommercePrice', 'quantity', 'variantMarketingTitle', 'variantMarketingDescription', 'variantMarketingTags', 'variantSocialMediaCaption'];
        const rows = productsToExport.flatMap(p => 
            p.variants.map(v => 
                [
                    p.id, 
                    p.name, 
                    p.brand, 
                    p.model, 
                    p.category, 
                    p.supplier, 
                    p.description, 
                    p.specs, 
                    p.remark, 
                    p.salesType, 
                    p.condition, 
                    p.marketplaceTargets?.join(','), 
                    p.marketingContent?.title || '',
                    p.marketingContent?.description || '',
                    '', // tags field doesn't exist in MarketingContent type
                    '', // socialMediaCaption (product level doesn't exist)
                    v.id, 
                    v.name, 
                    v.sku, 
                    v.barcode, 
                    v.warranty, 
                    v.costPrice, 
                    v.salePrice, 
                    v.wholesalePrice, 
                    v.ecommercePrice, 
                    v.quantity,
                    v.marketingTitle || '',
                    v.marketingDescription || '',
                    v.marketingTags?.join(';') || '',
                    v.socialMediaCaption || ''
                ].map(escapeCsvCell).join(','))
        );
        const csvContent = [headers.join(','), ...rows].join('\n');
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
            
        const headers = ['productId', 'productName', 'brand', 'model', 'category', 'supplier', 'description', 'specs', 'remark', 'salesType', 'condition', 'marketplaceTargets', 'variantId', 'variantName', 'sku', 'barcode', 'warranty', 'costPrice', 'salePrice', 'wholesalePrice', 'ecommercePrice', 'quantity'];
        const rows = productsToExport.flatMap(p => 
            p.variants.map(v => 
                [
                    p.id, 
                    p.name, 
                    p.brand, 
                    p.model, 
                    p.category, 
                    p.supplier, 
                    p.description, 
                    p.specs, 
                    p.remark, 
                    p.salesType, 
                    p.condition, 
                    p.marketplaceTargets?.join(','), 
                    v.id, 
                    v.name, 
                    v.sku, 
                    v.barcode, 
                    v.warranty, 
                    v.costPrice, 
                    v.salePrice, 
                    v.wholesalePrice, 
                    v.ecommercePrice, 
                    v.quantity
                ].map(escapeCsvCell).join(','))
            );
        const csvContent = [headers.join(','), ...rows].join('\n');
        const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `filtered_inventory_${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
    };

    const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (e) => {
            const text = e.target?.result as string;
            const { products: importedProducts, warnings } = parseProductsFromImportCsv(text, { mode: 'products' });

            if (!importedProducts.length) {
                toast.error(warnings[0] || 'No rows imported.');
                return;
            }

            if (warnings.length) {
                console.warn('Product import warnings:', warnings);
            }

            try {
                await importProducts(importedProducts);
                toast.success(`Imported ${importedProducts.length} product(s).`);
            } catch (error) {
                console.error('Import Error:', error);
                toast.error(error instanceof Error ? error.message : 'Failed to import products.');
            }
        };

        reader.readAsText(file);
        event.target.value = '';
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
                <div className="bg-white dark:bg-slate-800 p-8 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
                    <p className="text-slate-600 dark:text-slate-400">Loading products...</p>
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
                            <Icon name="download" size={16} />
                        ),
                        style: 'secondary',
                        onClick: handleDownloadCSV
                    },
                    {
                        id: 'export-filtered',
                        label: `Export Filtered (${filteredProducts.length})`,
                        icon: (
                            <Icon name="file-text" size={16} />
                        ),
                        style: 'secondary',
                        onClick: handleExportFiltered
                    },
                    ...(canEdit ? [
                        {
                            id: 'template',
                            label: 'Template',
                            icon: (
<Icon name="file-text" size={16} />
                            ),
                            style: 'secondary',
                            onClick: () => {
                                const link = document.createElement('a');
                                link.href = '/templates/product_import_template.csv';
                                link.download = 'product_import_template.csv';
                                link.click();
                            }
                        },
                        {
                            id: 'import-csv',
                            label: 'Import CSV',
                            icon: (
<Icon name="upload" size={16} />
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
<Icon name="plus" size={16} />
                            ),
                            style: 'primary',
                            onClick: openAddModal
                        },
                        {
                            id: 'transfer-stock',
                            label: 'Transfer Stock',
                            icon: (
<Icon name="arrow-right" size={16} />
                            ),
                            style: 'secondary',
                            onClick: () => setIsStockTransferModalOpen(true)
                        },
                        {
                            id: 'scan',
                            label: 'Scan',
                            icon: (
                                <Icon name="scan" size={16} />
                            ),
                            style: 'secondary',
                            onClick: handleMobileScan
                        },
                        {
                            id: 'bluetooth',
                            label: 'Bluetooth',
                            icon: (
                                <Icon name="bluetooth" size={16} />
                            ),
                            style: 'secondary',
                            onClick: handleBluetoothConnect
                        },
                        {
                            id: 'purchase-order',
                            label: 'Purchase Order',
                            icon: (
                                <Icon name="file-text" size={16} />
                            ),
                            style: 'secondary',
                            onClick: () => setIsPurchaseOrderModalOpen(true)
                        }
                    ] : [])
                ]}
                className="flex flex-wrap justify-end items-center gap-4"
            />
            {canEdit && (
                <input type="file" id="csv-import" accept=".csv" onChange={handleFileImport} className="hidden" />
            )}

            {/* Advanced Search & Filter Bar */}
            <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="flex justify-between items-center mb-4 border-b border-slate-100 dark:border-slate-700 pb-2">
                    <h3 className="font-bold text-slate-700 dark:text-slate-300 text-sm uppercase tracking-wider">Filter Inventory</h3>
                    <button onClick={clearFilters} className="text-xs text-indigo-600 hover:underline">Reset Filters</button>
                </div>

                <div className="flex flex-col gap-4">
                    {/* Row 1: Search */}
                    <div className="w-full">
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Search</label>
                        <input type="text" placeholder="Search Name, SKU, Brand, ID..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="input-field w-full" />
                    </div>

                    {/* Row 2: Filters Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Category</label>
                            <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="input-field w-full">
                                <option value="all">All Categories</option>
                                {productCategories.map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Supplier</label>
                            <select value={supplierFilter} onChange={e => setSupplierFilter(e.target.value)} className="input-field w-full">
                                <option value="all">All Suppliers</option>
                                {suppliers.map(s => <option key={s} value={s} className="capitalize">{s}</option>)}
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Stock Status</label>
                            <select value={stockFilter} onChange={e => setStockFilter(e.target.value)} className="input-field w-full">
                                <option value="all">All Statuses</option>
                                <option value="in">In Stock</option>
                                <option value="low">Low Stock</option>
                                <option value="out">Out of Stock</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Sort By</label>
                            <select value={sortConfig ? `${sortConfig.key}-${sortConfig.direction}` : 'name-asc'} onChange={e => { const [key, direction] = e.target.value.split('-'); setSortConfig({ key, direction: direction as 'asc'|'desc' })}} className="input-field w-full">
                                <option value="name-asc">Name (A-Z)</option>
                                <option value="name-desc">Name (Z-A)</option>
                                <option value="price-asc">Price (Low-High)</option>
                                <option value="price-desc">Price (High-Low)</option>
                                <option value="stock-asc">Stock (Low-High)</option>
                                <option value="stock-desc">Stock (High-Low)</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Min Price</label>
                            <input type="number" placeholder="0" value={minPrice} onChange={e => setMinPrice(e.target.value)} className="input-field w-full" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Max Price</label>
                            <input type="number" placeholder="∞" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} className="input-field w-full" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Condition</label>
                            <select value={conditionFilter} onChange={e => setConditionFilter(e.target.value)} className="input-field w-full">
                                <option value="all">All Conditions</option>
                                <option value="New">New</option>
                                <option value="Used">Used</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Sales Type</label>
                            <select value={salesTypeFilter} onChange={e => setSalesTypeFilter(e.target.value)} className="input-field w-full">
                                <option value="all">All Types</option>
                                <option value="Retail">Retail</option>
                                <option value="Wholesale">Wholesale</option>
                                <option value="Both">Both</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Marketplace</label>
                            <select value={marketplaceFilter} onChange={e => setMarketplaceFilter(e.target.value)} className="input-field w-full">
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
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Start Date</label>
                            <input 
                                type="date" 
                                value={dateRange.start} 
                                onChange={e => setDateRange(prev => ({ ...prev, start: e.target.value }))} 
                                className="input-field w-full" 
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">End Date</label>
                            <input 
                                type="date" 
                                value={dateRange.end} 
                                onChange={e => setDateRange(prev => ({ ...prev, end: e.target.value }))} 
                                className="input-field w-full" 
                            />
                        </div>
                    </div>
                </div>

                 {canEdit && selectedProductIds.size > 0 && (
                    <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-700 flex flex-wrap justify-between items-center gap-3">
                        <span className="font-medium text-slate-700 dark:text-slate-200 text-sm">{selectedProductIds.size} items selected</span>
                        <div className="flex flex-wrap gap-2">
                            <Button onClick={() => setIsBatchStockModalOpen(true)} type="primary" className="flex items-center gap-2">
                                <span className="font-bold">+ / -</span> Batch Stock
                            </Button>
                            <Button onClick={() => setIsBulkEditModalOpen(true)} type="default" danger={false} style={{ backgroundColor: '#f59e0b', borderColor: '#f59e0b', color: 'white' }}>
                                Bulk Edit Info
                            </Button>
                            <Button onClick={() => setIsBulkPriceUpdateModalOpen(true)} type="default" danger={false} style={{ backgroundColor: '#10b981', borderColor: '#10b981', color: 'white' }}>
                                Bulk Price Update
                            </Button>
                            <Button onClick={() => handleGeneratePriceTags(Array.from(selectedProductIds))} type="default" className="flex items-center gap-1">
                                <Icon name="tag" size={16} />
                                Price Tags
                            </Button>
                            <Button onClick={() => handleGenerateQRCodes(Array.from(selectedProductIds))} type="default" className="flex items-center gap-1">
                                <Icon name="grid-3x3" size={16} />
                                QR Codes
                            </Button>
                            <Button onClick={() => handleBulkArchive()} type="default" danger>
                                Archive Selected
                            </Button>
                        </div>
                    </div>
                )}
            </div>

            <Table
                size="small"
                rowSelection={canEdit ? {
                    selectedRowKeys: Array.from(selectedProductIds),
                    onChange: (selectedRowKeys) => {
                        setSelectedProductIds(new Set(selectedRowKeys as string[]));
                    },
                    onSelect: (record, selected) => {
                        const product = record as Product;
                        handleSelect(product.id);
                    },
                    onSelectAll: (selected, selectedRows, changeRows) => {
                        if (selected) {
                            setSelectedProductIds(new Set(sortedFilteredProducts ? sortedFilteredProducts.map(p => p.id) : []));
                        } else {
                            setSelectedProductIds(new Set());
                        }
                    }
                } : undefined}
                dataSource={(sortedFilteredProducts ? sortedFilteredProducts.filter(p => p?.id).slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage) : [])}
                onChange={(pagination, filters, sorter, extra) => {
                    // Handle sorting
                    if (sorter) {
                        const sortInfo = Array.isArray(sorter) ? sorter[0] : sorter;
                        if (sortInfo.columnKey && sortInfo.order) {
                            setSortConfig({
                                key: sortInfo.columnKey as string,
                                direction: sortInfo.order === 'ascend' ? 'asc' : 'desc'
                            });
                            // Reset to first page when sorting changes
                            setCurrentPage(1);
                        } else {
                            // If no sorting, reset sortConfig to null
                            setSortConfig(null);
                        }
                    }
                }}
                columns={[
                    {
                        title: 'Image',
                        dataIndex: 'images',
                        key: 'image',
                        render: (images: string[]) => (
                            <div className="w-10 h-10 rounded bg-slate-100 dark:bg-slate-700 overflow-hidden flex items-center justify-center text-slate-400">
                                {images && images.length > 0 ? (
                                    <img src={images[0]} alt="" className="w-full h-full object-cover" loading="lazy" decoding="async" />
                                ) : (
                                    <Icon name="image" size={20} className="opacity-30" />
                                )}
                            </div>
                        ),
                        width: 80,
                    },
                    {
                        title: 'ID',
                        dataIndex: 'id',
                        key: 'id',
                        sorter: (a: Product, b: Product) => a.id.localeCompare(b.id),
                        render: (id: string) => <span className="font-mono text-xs text-slate-500">{id}</span>,
                        width: 120,
                    },
                    {
                        title: 'Product',
                        dataIndex: 'name',
                        key: 'name',
                        sorter: (a: Product, b: Product) => a.name.localeCompare(b.name),
                        render: (name: string, record: Product) => (
                            <button 
                                onClick={() => handleViewProduct(record)} 
                                className="text-indigo-600 hover:underline text-left font-medium"
                            >
                                {name}
                            </button>
                        ),
                    },
                    {
                        title: 'Brand/Model',
                        key: 'brand-model',
                        render: (text: any, record: Product) => (
                            <div className="text-slate-500 dark:text-slate-400 text-sm">
                                <div>{record.brand || '-'}</div>
                                <div className="text-xs">{record.model}</div>
                            </div>
                        ),
                        sorter: (a: Product, b: Product) => (a.brand || '').localeCompare(b.brand || ''),
                    },
                    {
                        title: 'Category',
                        dataIndex: 'category',
                        key: 'category',
                        sorter: (a: Product, b: Product) => a.category.localeCompare(b.category),
                    },
                    {
                        title: currentBranchId === 'all' ? 'Total Stock' : 'Branch Stock',
                        key: 'stock',
                        render: (text: any, record: Product) => {
                            const totalStock = getBranchStock(record);
                            const stockStatus = getProductStockStatus(record);
                            return (
                                <div className="text-center">
                                    <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                                        stockStatus === 'out' ? 'bg-slate-100 text-slate-800 dark:bg-slate-600 dark:text-slate-200' :
                                        stockStatus === 'low' ? 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300' :
                                        'bg-green-100 text-green-800 dark:bg-green-500/20 dark:text-green-300'
                                    }`}>
                                        {totalStock}
                                    </span>
                                </div>
                            );
                        },
                        sorter: (a: Product, b: Product) => getBranchStock(a) - getBranchStock(b),
                        responsive: ['lg'],
                    },
                    {
                        title: 'Variants',
                        key: 'variants',
                        render: (text: any, record: Product) => record.variants?.length || 0,
                        sorter: (a: Product, b: Product) => (a.variants?.length || 0) - (b.variants?.length || 0),
                        responsive: ['lg'],
                    },
                    {
                        title: 'Actions',
                        key: 'actions',
                        render: (text: any, record: Product) => (
                            canEdit ? (
                                <div className="flex gap-2">
                                    <Button 
                                        type="primary" 
                                        onClick={() => { 
                                            setEditingProduct(record); 
                                            setIsModalOpen(true); 
                                        }}
                                        size="small"
                                    >
                                        Edit
                                    </Button>
                                    <Button
                                        size="small"
                                        onClick={() => {
                                            // Add first variant to print queue
                                            if (record.variants && record.variants.length > 0) {
                                                const variant = record.variants[0];
                                                
                                                // Extract RAM and Storage from specs if available
                                                const specs = record.specs || '';
                                                const ramMatch = specs.match(/RAM[:\s]*([\w\s]+?)(?:,|$|\n)/i) || specs.match(/([\d]+GB?\s*RAM)/i);
                                                const storageMatch = specs.match(/(?:SSD|HDD|Storage)[:\s]*([\w\s]+?)(?:,|$|\n)/i) || specs.match(/([\d]+GB?\s*(?:SSD|HDD))/i);
                                                const cpuMatch = specs.match(/(?:CPU|Processor)[:\s]*([\w\s]+?)(?:,|$|\n)/i);
                                                
                                                addToPrintQueue({
                                                    productName: record.name,
                                                    variantName: variant.name || 'Standard',
                                                    barcode: variant.barcode || variant.sku || '',
                                                    sku: variant.sku || variant.barcode || '',
                                                    specs: record.specs || '',
                                                    brand: record.brand || '',
                                                    model: record.model || '',
                                                    ram: ramMatch ? ramMatch[1].trim() : (record.canUpgradeRAM ? 'Upgradable' : ''),
                                                    storage: storageMatch ? storageMatch[1].trim() : (record.canUpgradeSSD ? 'Upgradable' : ''),
                                                    cpu: cpuMatch ? cpuMatch[1].trim() : '',
                                                    condition: record.condition || '',
                                                    price: variant.salePrice || 0
                                                });
                                                alert(`Added "${record.name}" to print queue`);
                                            } else {
                                                alert('No variants available for this product');
                                            }
                                        }}
                                        title="Add to Print Queue"
                                    >
                                        <Icon name="printer" size={14} />
                                    </Button>
                                    {/* Archive Button */}
                                    {!record.archived && (
                                        <Button
                                            size="small"
                                            danger
                                            onClick={async () => {
                                                if (window.confirm(`Archive "${record.name}"? This will set quantity to 0.`)) {
                                                    // Set all variant quantities to 0
                                                    const archivedVariants = record.variants.map(v => ({
                                                        ...v,
                                                        quantity: 0,
                                                        branchStock: {}
                                                    }));
                                                    await updateProduct({
                                                        ...record,
                                                        variants: archivedVariants,
                                                        archived: true
                                                    });
                                                }
                                            }}
                                            title="Archive Product"
                                        >
                                            <Icon name="archive" size={14} />
                                        </Button>
                                    )}
                                </div>
                            ) : null
                        ),
                    },
                    {
                        title: 'Live',
                        key: 'live',
                        render: (text: any, record: Product) => (
                            <Switch
                                checked={record.live || false}
                                onChange={async (checked) => {
                                    console.log('=== INVENTORY LIVE TOGGLE DEBUG ===');
                                    console.log('Toggling live status for product:', record.id);
                                    console.log('Product name:', record.name);
                                    console.log('Current live status:', record.live);
                                    console.log('New live status will be:', checked);
                                    console.log('Full product object:', {
                                        id: record.id,
                                        name: record.name,
                                        live: record.live,
                                        liveType: typeof record.live
                                    });
                                    
                                    // Use the store's built-in toggle function which handles the update and sync
                                    await store.toggleProductLiveStatus(record.id);
                                    console.log('===============================');
                                }}
                            />
                        ),
                        responsive: ['md'],
                    },
                ]}
                rowKey="id"
                pagination={{
                    current: currentPage,
                    pageSize: itemsPerPage,
                    total: sortedFilteredProducts.length,
                    onChange: (page) => setCurrentPage(page),
                    showSizeChanger: false,
                    showQuickJumper: true,
                    showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} items`
                }}
                scroll={{ x: 1200 }}
                locale={{
                    emptyText: 'No products found. Try clearing filters.'
                }}
            />
            
            {isModalOpen && canEdit && <ProductProfileModal product={editingProduct} onClose={() => setIsModalOpen(false)} store={store} />}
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
                    onConfirm={(adjustments) => {
                        adjustments.forEach(adj => addInventoryLog(adj));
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
                    onConfirm={(sourceLogs, destinationLogs) => {
                        // Add both source and destination logs
                        sourceLogs.forEach(log => addInventoryLog(log));
                        destinationLogs.forEach(log => addInventoryLog(log));
                        setIsStockTransferModalOpen(false);
                        setSelectedProductIds(new Set());
                    }}
                />
            )}
            {isPurchaseOrderModalOpen && canEdit && (
                <PurchaseOrderModal
                    products={products}
                    onClose={() => setIsPurchaseOrderModalOpen(false)}
                    store={store}
                    onCreate={(order) => {
                        store.addPurchaseOrder(order);
                        setIsPurchaseOrderModalOpen(false);
                    }}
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

// Purchase Order Modal Component
const PurchaseOrderModal: React.FC<{
  products: Product[];
  onClose: () => void;
  store: AppStore;
  onCreate: (order: Omit<PurchaseOrder, 'id' | 'createdAt' | 'updatedAt'>) => void;
}> = ({ products, onClose, store, onCreate }) => {
  const { suppliers } = store;
  const [supplier, setSupplier] = useState('');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedProducts, setSelectedProducts] = useState<Record<string, { quantity: number; unitCost: number } | undefined>>({});
  
  // Get unique suppliers from products
  const uniqueSuppliers = useMemo(() => {
    const supplierSet = new Set(products.map(p => p.supplier).filter(Boolean));
    return Array.from(supplierSet);
  }, [products]);
  
  // Filter products by selected supplier
  const supplierProducts = useMemo(() => {
    return products.filter(p => p.supplier === supplier);
  }, [products, supplier]);
  
  // Handle product selection
  const handleProductSelect = (productId: string, variantId: string) => {
    const key = `${productId}-${variantId}`;
    setSelectedProducts(prev => ({
      ...prev,
      [key]: prev[key] ? undefined : { quantity: 1, unitCost: 0 }
    }));
  };
  
  // Handle quantity change
  const handleQuantityChange = (productId: string, variantId: string, quantity: number) => {
    const key = `${productId}-${variantId}`;
    setSelectedProducts(prev => ({
      ...prev,
      [key]: prev[key] ? { ...prev[key], quantity } : prev[key]
    }));
  };
  
  // Handle unit cost change
  const handleUnitCostChange = (productId: string, variantId: string, unitCost: number) => {
    const key = `${productId}-${variantId}`;
    setSelectedProducts(prev => ({
      ...prev,
      [key]: prev[key] ? { ...prev[key], unitCost } : prev[key]
    }));
  };
  
  // Calculate total amount
  const totalAmount = useMemo(() => {
    return Object.entries(selectedProducts).reduce((sum, [key, item]) => {
      if (item && typeof item === 'object' && 'quantity' in item && 'unitCost' in item) {
        const typedItem = item as { quantity: number; unitCost: number };
        return sum + (typedItem.quantity * typedItem.unitCost);
      }
      return sum;
    }, 0);
  }, [selectedProducts]);
  
  // Handle create order
  const handleCreateOrder = () => {
    if (!supplier) {
      alert('Please select a supplier');
      return;
    }
    
    if (Object.keys(selectedProducts).length === 0) {
      alert('Please select at least one product');
      return;
    }
    
    // Validate quantities and costs
    const hasInvalidItems = Object.values(selectedProducts).some(item => {
      if (item && typeof item === 'object' && 'quantity' in item && 'unitCost' in item) {
        const typedItem = item as { quantity: number; unitCost: number };
        return typedItem.quantity <= 0 || typedItem.unitCost <= 0;
      }
      return false;
    });
    
    if (hasInvalidItems) {
      alert('Please enter valid quantities and unit costs for all selected items');
      return;
    }
    
    // Create order items
    const orderItems: PurchaseOrderItem[] = Object.entries(selectedProducts)
      .filter((entry): entry is [string, { quantity: number; unitCost: number }] => {
        const [key, item] = entry;
        if (item && typeof item === 'object' && 'quantity' in item && 'unitCost' in item) {
          const typedItem = item as { quantity: number; unitCost: number };
          return typedItem.quantity > 0 && typedItem.unitCost > 0;
        }
        return false;
      })
      .map(([key, item]) => {
        const [productId, variantId] = key.split('-');
        const product = products.find(p => p.id === productId);
        const variant = product?.variants.find(v => v.id === variantId);
        
        if (!product || !variant || !item) {
          throw new Error('Product or variant not found');
        }
        
        return {
          productId,
          variantId,
          productName: product.name,
          variantName: variant.name,
          sku: variant.sku,
          quantity: item.quantity,
          unitCost: item.unitCost,
          totalPrice: item.quantity * item.unitCost
        };
      });
    
    // Create order
    const order: Omit<PurchaseOrder, 'id' | 'createdAt' | 'updatedAt'> = {
      supplier,
      orderDate: new Date(),
      expectedDeliveryDate: expectedDeliveryDate ? new Date(expectedDeliveryDate) : undefined,
      status: 'Pending',
      items: orderItems,
      totalAmount,
      notes,
      createdBy: store.currentUser?.name || 'Unknown'
    };
    
    onCreate(order);
  };
  
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 animate-fade-in">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-6 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Create Purchase Order</h2>
          <button 
            onClick={onClose}
            className="text-slate-400 hover:text-slate-500 dark:text-slate-400 dark:hover:text-slate-300"
          >
<Icon name="x" size={24} />
          </button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Supplier Selection */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Supplier *</label>
              <select 
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                className="input-field w-full"
              >
                <option value="">Select a supplier</option>
                {uniqueSuppliers.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Expected Delivery Date</label>
              <input 
                type="date"
                value={expectedDeliveryDate}
                onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                className="input-field w-full"
              />
            </div>
          </div>
          
          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Notes</label>
            <textarea 
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="input-field w-full"
              rows={3}
              placeholder="Additional notes for this purchase order..."
            />
          </div>
          
          {/* Product Selection */}
          {supplier && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Select Products</h3>
              
              <div className="bg-white dark:bg-slate-700 rounded-lg border border-slate-200 dark:border-slate-600 overflow-hidden">
                <div className="overflow-x-auto">
                  <Table 
                    size="small"
                    dataSource={supplierProducts.flatMap(product => 
                      product.variants.map(variant => ({
                        ...product,
                        variant,
                        key: `${product.id}-${variant.id}`,
                        isSelected: !!selectedProducts[`${product.id}-${variant.id}`],
                        item: selectedProducts[`${product.id}-${variant.id}`]
                      }))
                    )}
                    columns={[{
                      title: '',
                      key: 'checkbox',
                      width: '5%',
                      render: (_, record) => (
                        <input 
                          type="checkbox" 
                          checked={record.isSelected}
                          onChange={() => handleProductSelect(record.id, record.variant.id)}
                          className="form-checkbox text-indigo-600 rounded"
                        />
                      ),
                    }, {
                      title: 'Product',
                      key: 'product',
                      width: '25%',
                      render: (_, record) => (
                        <div>
                          <div className="font-medium text-slate-900 dark:text-white">{record.name}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{record.id}</div>
                        </div>
                      ),
                    }, {
                      title: 'Variant',
                      key: 'variant',
                      width: '20%',
                      render: (_, record) => (
                        <div>
                          <div>{record.variant.name}</div>
                          {record.variant.sku && <div className="text-xs text-slate-500 dark:text-slate-400">SKU: {record.variant.sku}</div>}
                        </div>
                      ),
                    }, {
                      title: 'Current Stock',
                      dataIndex: ['variant', 'quantity'],
                      key: 'currentStock',
                      align: 'right' as const,
                      width: '15%',
                      render: (quantity: number) => (
                        <span className="text-slate-900 dark:text-white">{quantity}</span>
                      ),
                    }, {
                      title: 'Quantity',
                      key: 'quantity',
                      width: '15%',
                      render: (_, record) => {
                        if (record.isSelected) {
                          return (
                            <input 
                              type="number" 
                              min="1"
                              value={record.item?.quantity || 1}
                              onChange={(e) => handleQuantityChange(record.id, record.variant.id, parseInt(e.target.value) || 1)}
                              className="input-field w-full"
                            />
                          );
                        } else {
                          return <span className="text-slate-400">-</span>;
                        }
                      },
                    }, {
                      title: 'Unit Cost',
                      key: 'unitCost',
                      width: '15%',
                      render: (_, record) => {
                        if (record.isSelected) {
                          return (
                            <input 
                              type="number" 
                              min="0"
                              step="0.01"
                              value={record.item?.unitCost || 0}
                              onChange={(e) => handleUnitCostChange(record.id, record.variant.id, parseFloat(e.target.value) || 0)}
                              className="input-field w-full"
                            />
                          );
                        } else {
                          return <span className="text-slate-400">-</span>;
                        }
                      },
                    }, {
                      title: 'Total',
                      key: 'total',
                      align: 'right' as const,
                      width: '15%',
                      render: (_, record) => {
                        if (record.isSelected) {
                          return (
                            <span className="font-medium text-slate-900 dark:text-white">
                              {formatCurrencyNew(((record.item?.quantity || 0) * (record.item?.unitCost || 0)), getCurrencyConfigFromSettings(store.appSettings))}
                            </span>
                          );
                        } else {
                          return <span className="text-slate-400">-</span>;
                        }
                      },
                    }]}
                    pagination={false}
                    rowClassName={(record) => 
                      record.isSelected ? 'bg-indigo-50 dark:bg-indigo-500/10' : 'hover:bg-slate-50 dark:hover:bg-slate-700/50'
                    }
                    locale={{
                      emptyText: 'No products found for this supplier.'
                    }}
                  />
                </div>
              </div>
            </div>
          )}
          
          {/* Order Summary */}
          <div className="bg-slate-50 dark:bg-slate-700/50 rounded-lg p-4 border border-slate-200 dark:border-slate-600">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-medium text-slate-900 dark:text-white">Order Summary</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {Object.keys(selectedProducts).filter(key => selectedProducts[key]).length} items selected
                </p>
              </div>
              <div className="text-right">
                <div className="text-sm text-slate-500 dark:text-slate-400">Total Amount</div>
                <div className="text-xl font-bold text-slate-900 dark:text-white">
                  {formatCurrencyNew(totalAmount, getCurrencyConfigFromSettings(store.appSettings))}
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <div className="p-6 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-3">
          <button 
            onClick={onClose}
            className="btn btn-secondary"
          >
            Cancel
          </button>
          <button 
            onClick={handleCreateOrder}
            className="btn btn-primary"
            disabled={!supplier || Object.keys(selectedProducts).length === 0}
          >
            Create Purchase Order
          </button>
        </div>
      </div>
    </div>
  );
};

const LowStockAlertsView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { products, appSettings, currentBranchId } = store;
    const [alertType, setAlertType] = useState<'low-stock' | 'safety-stock'>('low-stock');
    
    // Calculate low stock items
    const lowStockItems = useMemo(() => {
        // Create indexed maps for faster lookups
        const productMap = new Map(products.map(p => [p.id, p]));
        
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
        
        products.forEach(product => {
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
                        const firstSaleDate = new Date(Math.min(...variantSales.map(s => s.date.getTime())));
                        const lastSaleDate = new Date(Math.max(...variantSales.map(s => s.date.getTime())));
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
    }, [products, appSettings.inventory.lowStockThreshold, currentBranchId, store.sales]);
    
    // Calculate safety stock violations
    const safetyStockAlerts = useMemo(() => {
        // Create indexed maps for faster lookups
        const productMap = new Map(products.map(p => [p.id, p]));
        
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
        
        products.forEach(product => {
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
                        
                        const firstSaleDate = new Date(Math.min(...variantSales.map(s => s.date.getTime())));
                        const lastSaleDate = new Date(Math.max(...variantSales.map(s => s.date.getTime())));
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
    }, [products, currentBranchId, store.sales]);
    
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
                    <button onClick={onClose} className="btn btn-secondary">Cancel</button>
                    <button onClick={handleGenerateTransferSlip} className="btn btn-secondary">Generate Transfer Slip</button>
                    <button onClick={handleConfirm} className="btn btn-primary">Confirm Adjustment</button>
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
          <Button onClick={onClose} className="">Cancel</Button>
          <Button type="primary" onClick={handleUpdate} className="">Update Products</Button>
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
          <button onClick={onClose} className="btn btn-secondary" disabled={isSyncing}>Cancel</button>
          <button onClick={handlePriceUpdate} className="btn btn-primary" disabled={isSyncing}>
            {isSyncing ? 'Updating...' : 'Update Prices'}
          </button>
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
          <button onClick={onClose} className="btn btn-secondary">Cancel</button>
          <button onClick={handleGenerateTransferSlip} className="btn btn-secondary">Generate Transfer Slip</button>
          <button onClick={handleConfirm} className="btn btn-primary">Confirm Transfer</button>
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
                <button onClick={() => setIsEditModalOpen(true)} className="btn btn-secondary btn-sm ml-auto sm:ml-0">Edit Profile</button>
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
                                                <button 
                                                    onClick={() => {
                                                        // In a real implementation, this would send an actual notification to the supplier
                                                        // For now, we'll show a success toast notification
                                                        toast.success(`Notification sent to supplier ${product.supplier} for SKU: ${v.sku}`);
                                                    }}
                                                    className="btn btn-warning btn-sm"
                                                >
                                                    Notify Supplier
                                                </button>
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
                        {productLogs.map(log => {
                            const variant = product.variants.find(v => v.id === log.variantId);
                            const branchName = store.branches.find(b => b.id === log.branchId)?.name || 'Unknown';
                            return (
                                <tr key={log.id} className="border-b dark:border-slate-700">
                                    <td className="p-3">{log.date.toLocaleString()}</td>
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
            {isEditModalOpen && <ProductProfileModal product={product} onClose={() => setIsEditModalOpen(false)} store={store} />}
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
        }).sort((a, b) => b.date.getTime() - a.date.getTime());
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
                                <td className="p-4 whitespace-nowrap text-slate-600 dark:text-slate-400">{log.date.toLocaleString()}</td>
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
    const labelOffsetTopMm = Number(store.appSettings?.pos?.printCalibration?.labels?.offsetTopMm ?? 0);
    const labelOffsetLeftMm = Number(store.appSettings?.pos?.printCalibration?.labels?.offsetLeftMm ?? 0);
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

    const buildLabelTitle = (item: PrintQueueItem) => {
        const title = [item.brand, item.model]
            .filter(Boolean)
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
        return title || item.productName;
    };

    const buildSpecLine = (item: PrintQueueItem) => {
        const parts: string[] = [];
        if (item.cpu) parts.push(cleanSpec(item.cpu));
        const ramStorage = formatRamStorage(item.ram, item.storage);
        if (ramStorage) parts.push(ramStorage);
        return parts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    };
    
    const printAllLabels = () => {
        if (!printQueue.length) return;
        window.print();
    };

    return (
        <div className="space-y-6">
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-wrap justify-between items-center gap-4 print:hidden">
                <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Label Queue ({printQueue.length})</h2>
                    <p className="text-sm text-slate-500">Items added from Product Profile {'>'} Stock Tab.</p>
                </div>
                <div className="flex flex-wrap gap-3">
                    <button onClick={clearPrintQueue} className="btn btn-secondary btn-sm text-red-600 hover:bg-red-50">Clear All</button>
                    <button onClick={printAllLabels} disabled={printQueue.length === 0} className="btn btn-secondary">
                        Print Sheet
                    </button>
                    <button onClick={() => setShowPreview(true)} disabled={printQueue.length === 0} className="btn btn-primary flex items-center gap-2">
                        Preview Print
                    </button>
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
                                            <button onClick={() => removeFromPrintQueue(item.id)} className="text-red-500 hover:underline text-xs">Remove</button>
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
                                    <div key={`preview-page-${pageIndex}`} className="bg-white shadow-xl w-[210mm] h-[297mm] grid grid-cols-3 grid-rows-10 gap-[1mm] p-[2mm] text-black box-border">
                                        {page.map(item => {
                                            const labelTitle = buildLabelTitle(item);
                                            const specLine = buildSpecLine(item);
                                            return (
                                                <div key={item.id} className="p-[1mm] flex flex-col justify-between items-center text-black bg-white" style={{ minHeight: '27.7mm', maxHeight: '27.7mm' }}>
                                                    <p className="font-bold leading-tight truncate text-center" style={{ fontSize: '10px', lineHeight: '1.1', width: '100%' }}>{labelTitle}</p>
                                                    <p className="truncate text-center" style={{ fontSize: '9px', width: '100%' }}>{specLine}</p>
                                                    <div className="flex flex-col items-center">
                                                        <Barcode 
                                                            value={item.barcode || 'N/A'} 
                                                            format="CODE128"
                                                            width={1}
                                                            height={20}
                                                            displayValue={false}
                                                            background="transparent"
                                                        />
                                                        <p className="font-mono tracking-widest text-center" style={{ fontSize: '9px' }}>{item.barcode}</p>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        {Array.from({ length: Math.max(0, 30 - page.length) }).map((_, emptyIndex) => (
                                            <div key={`preview-empty-${pageIndex}-${emptyIndex}`} className="p-[1mm] bg-white" />
                                        ))}
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="p-4 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex justify-between items-center">
                            <div className="text-sm text-slate-500">Total Labels: {printQueue.length}</div>
                            <div className="flex gap-3">
                                <button onClick={() => setShowPreview(false)} className="btn btn-secondary">Close</button>
                                <button onClick={printAllLabels} className="btn btn-secondary">Print Sheet</button>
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
                                position: fixed;
                                left: ${labelOffsetLeftMm}mm;
                                top: ${labelOffsetTopMm}mm;
                                margin: 0 !important;
                                padding: 0 !important;
                                width: 210mm;
                                background: #ffffff !important;
                                box-sizing: border-box;
                            }
                            .print-only-root .print-page {
                                width: 210mm;
                                height: 297mm;
                                display: grid;
                                grid-template-columns: repeat(3, 1fr);
                                grid-template-rows: repeat(10, 1fr);
                                gap: 1mm;
                                padding: 2mm;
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
                                font-size: 9px;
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
                            }
                            .print-only-root .label-barcode svg {
                                width: 100% !important;
                                height: 20px !important;
                            }
                            .print-only-root .label-barcode-number {
                                font-size: 9px;
                                font-family: monospace;
                                text-align: center;
                            }
                        }
                    `}</style>
                    {labelPages.map((page, pageIndex) => (
                        <div key={`print-page-${pageIndex}`} className="print-page">
                            {page.map(item => (
                                <div key={item.id} className="label-item" style={{ alignItems: 'center' }}>
                                    <div className="label-title">{buildLabelTitle(item)}</div>
                                    <div className="label-specs">{buildSpecLine(item)}</div>
                                    <div className="label-barcode">
                                        <Barcode 
                                            value={item.barcode || 'N/A'} 
                                            format="CODE128"
                                            width={1}
                                            height={20}
                                            displayValue={false}
                                            background="transparent"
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
    
    return (
        <div className="space-y-6">
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Archived Products</h2>
                <p className="text-sm text-slate-500">Permanently delete archived products from the system</p>
            </div>
            
            {archivedProducts.length === 0 ? (
                <div className="bg-white dark:bg-slate-800 p-12 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 text-center text-slate-500">
                    No archived products
                </div>
            ) : (
                <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                    <Table
                        dataSource={archivedProducts}
                        rowKey="id"
                        pagination={{ pageSize: 20 }}
                        size="small"
                        columns={[
                            {
                                title: 'Product',
                                dataIndex: 'name',
                                key: 'name',
                                render: (text, record) => (
                                    <div>
                                        <div className="font-medium">{text}</div>
                                        <div className="text-xs text-slate-500">{record.brand} {record.model}</div>
                                    </div>
                                )
                            },
                            {
                                title: 'Category',
                                dataIndex: 'category',
                                key: 'category'
                            },
                            {
                                title: 'Stock',
                                key: 'stock',
                                render: (_, record) => getStock(record)
                            },
                            {
                                title: 'Actions',
                                key: 'actions',
                                render: (_, record) => (
                                    <Button
                                        size="small"
                                        danger
                                        onClick={() => handleDelete(record)}
                                    >
                                        Delete
                                    </Button>
                                )
                            }
                        ]}
                    />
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

// Expiration Date Monitoring View Component
const ExpirationMonitoringView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { products, appSettings } = store;
    
    // Get all variants with expiration dates
    const expiringItems = useMemo(() => {
        const items: {
            product: Product;
            variant: ProductVariant;
            daysUntilExpiry: number;
            expiryDate: string;
            currentStock: number;
        }[] = [];
        
        const today = new Date();
        
        products.forEach(product => {
            product.variants.forEach(variant => {
                if (variant.expiryDate) {
                    const expiryDate = new Date(variant.expiryDate);
                    const timeDiff = expiryDate.getTime() - today.getTime();
                    const daysUntilExpiry = Math.ceil(timeDiff / (1000 * 3600 * 24));
                    
                    items.push({
                        product,
                        variant,
                        daysUntilExpiry,
                        expiryDate: variant.expiryDate,
                        currentStock: (variant?.individualItems && variant?.availableItems ? variant.availableItems.length : variant.quantity)
                    });
                }
            });
        });
        
        // Sort by days until expiry (closest first)
        return items.sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry);
    }, [products]);
    
    // Filter items by expiration status
    const expiredItems = expiringItems.filter(item => item.daysUntilExpiry < 0);
    const expiringSoonItems = expiringItems.filter(item => item.daysUntilExpiry >= 0 && item.daysUntilExpiry <= 30);
    const expiringLaterItems = expiringItems.filter(item => item.daysUntilExpiry > 30);
    
    // Format currency
    const formatCurrency = (amount: number) => {
        const currencyConfig = getCurrencyConfigFromSettings(appSettings);
        return formatCurrencyNew(amount, currencyConfig);
    };
    
    // Get expiration status for styling
    const getExpirationStatusClass = (daysUntilExpiry: number) => {
        if (daysUntilExpiry < 0) return 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400';
        if (daysUntilExpiry <= 7) return 'bg-orange-100 text-orange-800 dark:bg-orange-900/20 dark:text-orange-400';
        if (daysUntilExpiry <= 30) return 'bg-amber-100 text-amber-800 dark:bg-amber-900/20 dark:text-amber-400';
        return 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400';
    };
    
    // Get expiration status text
    const getExpirationStatusText = (daysUntilExpiry: number) => {
        if (daysUntilExpiry < 0) return 'Expired';
        if (daysUntilExpiry === 0) return 'Expires Today';
        if (daysUntilExpiry === 1) return 'Expires Tomorrow';
        return `Expires in ${daysUntilExpiry} days`;
    };
    
    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">Expiration Monitoring</h2>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">Track items with expiration dates and prevent losses</p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400">Total Items with Expiry</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{expiringItems.length}</div>
                </div>
            </div>
            
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Expired Items</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{expiredItems.length}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Expiring Soon (≤30 days)</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{expiringSoonItems.length}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Expiring Later (&gt;30 days)</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{expiringLaterItems.length}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Total Value at Risk</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">
                        {formatCurrency(expiringItems.reduce((sum, item) => sum + (item.currentStock * item.variant.costPrice), 0))}
                    </div>
                </div>
            </div>
            
            {/* Expiring Items Table */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="p-5 border-b border-slate-200 dark:border-slate-700">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Items with Expiration Dates</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">Sorted by expiration date (closest first)</p>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-sm">
                            <tr>
                                <th className="p-4">Product</th>
                                <th className="p-4">Variant</th>
                                <th className="p-4 text-center">Current Stock</th>
                                <th className="p-4 text-center">Expiry Date</th>
                                <th className="p-4 text-center">Status</th>
                                <th className="p-4 text-right">Value</th>
                            </tr>
                        </thead>
                        <tbody>
                            {expiringItems.length > 0 ? (
                                expiringItems.map((item, index) => (
                                    <tr key={`${item.product.id}-${item.variant.id}`} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                        <td className="p-4 font-medium">{item.product.name}</td>
                                        <td className="p-4">
                                            <div>{item.variant.name}</div>
                                            <div className="text-xs text-slate-500">{item.variant.sku || 'No SKU'}</div>
                                        </td>
                                        <td className="p-4 text-center font-bold">{item.currentStock}</td>
                                        <td className="p-4 text-center">
                                            <div>{new Date(item.expiryDate).toLocaleDateString()}</div>
                                            <div className="text-xs text-slate-500">
                                                {item.daysUntilExpiry < 0 ? `${Math.abs(item.daysUntilExpiry)} days ago` : `in ${item.daysUntilExpiry} days`}
                                            </div>
                                        </td>
                                        <td className="p-4 text-center">
                                            <span className={`px-2 py-1 rounded-full text-xs font-semibold ${getExpirationStatusClass(item.daysUntilExpiry)}`}>
                                                {getExpirationStatusText(item.daysUntilExpiry)}
                                            </span>
                                        </td>
                                        <td className="p-4 text-right">
                                            {formatCurrency(item.currentStock * item.variant.costPrice)}
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={6} className="p-8 text-center text-slate-500 dark:text-slate-400">
                                        No items with expiration dates found. Add expiry dates to product variants to track them here.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            
            {/* Action Recommendations */}
            {expiringItems.length > 0 && (
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <h3 className="font-bold text-slate-900 dark:text-white mb-4">Action Recommendations</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
                            <h4 className="font-bold text-red-800 dark:text-red-200 mb-2">Expired Items ({expiredItems.length})</h4>
                            <p className="text-sm text-red-700 dark:text-red-300">
                                These items have already expired and should be removed from inventory to prevent losses.
                            </p>
                        </div>
                        <div className="p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                            <h4 className="font-bold text-orange-800 dark:text-orange-200 mb-2">Expiring Soon ({expiringSoonItems.length})</h4>
                            <p className="text-sm text-orange-700 dark:text-orange-300">
                                These items will expire within 30 days. Consider discounting or promoting them to reduce waste.
                            </p>
                        </div>
                        <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                            <h4 className="font-bold text-green-800 dark:text-green-200 mb-2">Long-term Stock ({expiringLaterItems.length})</h4>
                            <p className="text-sm text-green-700 dark:text-green-300">
                                These items have longer shelf lives. Monitor them regularly to ensure optimal rotation.
                            </p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

// Batch Tracking View Component
const BatchTrackingView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { products, appSettings } = store;
    
    // Get all variants with batch numbers
    const batchItems = useMemo(() => {
        const items: {
            product: Product;
            variant: ProductVariant;
            batchNumber: string;
            currentStock: number;
            expiryDate?: string;
        }[] = [];
        
        products.forEach(product => {
            product.variants.forEach(variant => {
                if (variant.batchNumber) {
                    items.push({
                        product,
                        variant,
                        batchNumber: variant.batchNumber,
                        currentStock: (variant?.individualItems && variant?.availableItems ? variant.availableItems.length : variant.quantity),
                        expiryDate: variant.expiryDate
                    });
                }
            });
        });
        
        // Sort by product name and then by batch number
        return items.sort((a, b) => {
            if (a.product.name !== b.product.name) {
                return a.product.name.localeCompare(b.product.name);
            }
            return a.batchNumber.localeCompare(b.batchNumber);
        });
    }, [products]);
    
    // Format currency
    const formatCurrency = (amount: number) => {
        return `${getCurrencyConfigFromSettings(appSettings).symbol}${amount.toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;
    };
    
    // Get stock status for styling
    const getStockStatusClass = (currentStock: number) => {
        if (currentStock === 0) return 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400';
        if (currentStock <= 5) return 'bg-amber-100 text-amber-800 dark:bg-amber-900/20 dark:text-amber-400';
        return 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400';
    };
    
    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">Track inventory by batch numbers</p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400">Total Batches</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{batchItems.length}</div>
                </div>
            </div>
            
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Unique Products</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">
                        {[...new Set(batchItems.map(item => item.product.id))].length}
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Total Stock</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">
                        {batchItems.reduce((sum, item) => sum + item.currentStock, 0)}
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Total Value</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">
                        {formatCurrency(batchItems.reduce((sum, item) => sum + (item.currentStock * item.variant.costPrice), 0))}
                    </div>
                </div>
            </div>
            
            {/* Batch Items Table */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="p-5 border-b border-slate-200 dark:border-slate-700">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Batch Inventory</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">All items with assigned batch numbers</p>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-sm">
                            <tr>
                                <th className="p-4">Product</th>
                                <th className="p-4">Variant</th>
                                <th className="p-4">Batch Number</th>
                                <th className="p-4 text-center">Current Stock</th>
                                <th className="p-4 text-center">Expiry Date</th>
                                <th className="p-4 text-right">Value</th>
                                <th className="p-4 text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {batchItems.length > 0 ? (
                                batchItems.map((item, index) => (
                                    <tr key={`${item.product.id}-${item.variant.id}-${item.batchNumber}`} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                        <td className="p-4 font-medium">{item.product.name}</td>
                                        <td className="p-4">
                                            <div>{item.variant.name}</div>
                                            <div className="text-xs text-slate-500">{item.variant.sku || 'No SKU'}</div>
                                        </td>
                                        <td className="p-4 font-mono text-sm">{item.batchNumber}</td>
                                        <td className="p-4 text-center font-bold">{item.currentStock}</td>
                                        <td className="p-4 text-center">
                                            {item.expiryDate ? new Date(item.expiryDate).toLocaleDateString() : 'N/A'}
                                        </td>
                                        <td className="p-4 text-right">
                                            {formatCurrency(item.currentStock * item.variant.costPrice)}
                                        </td>
                                        <td className="p-4 text-center">
                                            <span className={`px-2 py-1 rounded-full text-xs font-semibold ${getStockStatusClass(item.currentStock)}`}>
                                                {item.currentStock === 0 ? 'Out of Stock' : `${item.currentStock} units`}
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={7} className="p-8 text-center text-slate-500 dark:text-slate-400">
                                        No items with batch numbers found. Add batch numbers to product variants to track them here.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            
            {/* Instructions */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h3 className="font-bold text-slate-900 dark:text-white mb-4">How to Track Items by Batch</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                        <h4 className="font-bold text-blue-800 dark:text-blue-200 mb-2">1. Add Batch Numbers</h4>
                        <p className="text-sm text-blue-700 dark:text-blue-300">
                            Go to the product details and add batch numbers to variants in the Stock tab.
                        </p>
                    </div>
                    <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
                        <h4 className="font-bold text-amber-800 dark:text-amber-200 mb-2">2. Monitor Stock</h4>
                        <p className="text-sm text-amber-700 dark:text-amber-300">
                            Track inventory by batch to monitor availability and rotation.
                        </p>
                    </div>
                    <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                        <h4 className="font-bold text-green-800 dark:text-green-200 mb-2">3. FIFO Management</h4>
                        <p className="text-sm text-green-700 dark:text-green-300">
                            Use batch tracking to implement First In, First Out (FIFO) inventory management.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

// Economic Order Quantity Optimization View Component
const EOQOptimizationView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { products, appSettings, sales } = store;
    
    // Calculate EOQ and safety stock for each product variant
    const eoqData = useMemo(() => {
        const items: {
            product: Product;
            variant: ProductVariant;
            annualDemand: number;
            orderingCost: number;
            holdingCost: number;
            eoq: number;
            safetyStock: number;
            reorderPoint: number;
            currentStock: number;
            recommendedOrderQty: number;
            totalAnnualCost: number;
            leadTimeDays: number;
            dailyDemand: number;
            stockoutRisk: number;
        }[] = [];
        
        products.forEach(product => {
            product.variants.forEach(variant => {
                // Calculate annual demand based on sales history
                const variantSales = sales.filter(sale => 
                    sale.items.some(item => item.id === variant.id)
                );
                
                // Calculate total quantity sold
                const totalSold = variantSales.reduce((sum, sale) => {
                    return sum + sale.items
                        .filter(item => item.id === variant.id)
                        .reduce((itemSum, item) => itemSum + item.cartQuantity, 0);
                }, 0);
                
                // Calculate sales period in days
                if (variantSales.length > 0) {
                    const firstSaleDate = new Date(Math.min(...variantSales.map(s => s.date.getTime())));
                    const lastSaleDate = new Date(Math.max(...variantSales.map(s => s.date.getTime())));
                    const salesPeriodDays = Math.ceil((lastSaleDate.getTime() - firstSaleDate.getTime()) / (1000 * 60 * 60 * 24));
                    
                    if (salesPeriodDays > 0) {
                        // Annualize demand (assuming 365 days in a year)
                        const annualDemand = (totalSold / salesPeriodDays) * 365;
                        
                        // Estimate ordering cost (fixed cost per order)
                        // This could be made configurable in appSettings
                        const orderingCost = appSettings.inventory.orderingCost || 50; // Default $50 per order
                        
                        // Holding cost (annual holding cost as percentage of unit cost)
                        const holdingCostRate = appSettings.inventory.holdingCostRate || 0.2; // Default 20% of unit cost
                        const holdingCost = variant.costPrice * holdingCostRate;
                        
                        // Calculate EOQ using formula: √(2DS/H)
                        // Where D = Annual Demand, S = Ordering Cost, H = Holding Cost
                        const eoq = Math.sqrt((2 * annualDemand * orderingCost) / holdingCost);
                        
                        // Calculate safety stock with more sophisticated approach
                        // Using standard deviation of daily demand for better accuracy
                        const dailyDemand = annualDemand / 365;
                        
                        // Calculate standard deviation of daily demand
                        const dailyDemands: number[] = [];
                        variantSales.forEach(sale => {
                            sale.items.forEach(item => {
                                if (item.id === variant.id) {
                                    // Distribute cart quantity across sales period if needed
                                    dailyDemands.push(item.cartQuantity);
                                }
                            });
                        });
                        
                        // Calculate standard deviation
                        let stdDevDailyDemand = 0;
                        if (dailyDemands.length > 1) {
                            const mean = dailyDemands.reduce((a, b) => a + b, 0) / dailyDemands.length;
                            const squareDiffs = dailyDemands.map(value => Math.pow(value - mean, 2));
                            const avgSquareDiff = squareDiffs.reduce((a, b) => a + b, 0) / squareDiffs.length;
                            stdDevDailyDemand = Math.sqrt(avgSquareDiff);
                        } else {
                            // Fallback to simple estimation
                            stdDevDailyDemand = dailyDemand * 0.2; // Assume 20% variability
                        }
                        
                        // Lead time (could be made configurable per supplier)
                        const leadTimeDays = variant.leadTimeDays || appSettings.inventory.defaultLeadTime || 7;
                        
                        // Service level factor (Z-score for desired service level)
                        // 1.65 for 95% service level, 2.33 for 99% service level
                        const serviceLevelFactor = appSettings.inventory.serviceLevelFactor || 1.65; // Default 95%
                        
                        // Safety stock = Z * σ * √L
                        const safetyStock = serviceLevelFactor * stdDevDailyDemand * Math.sqrt(leadTimeDays);
                        
                        // Calculate reorder point
                        const reorderPoint = (dailyDemand * leadTimeDays) + safetyStock;
                        
                        // Current stock level
                        const currentStock = (variant?.individualItems && variant?.availableItems ? variant.availableItems.length : variant.quantity);
                        
                        // Recommended order quantity (if below reorder point)
                        const recommendedOrderQty = currentStock < reorderPoint ? eoq : 0;
                        
                        // Calculate total inventory cost
                        const orderingCostComponent = (annualDemand / eoq) * orderingCost;
                        const holdingCostComponent = (eoq / 2) * holdingCost;
                        const safetyStockHoldingCost = safetyStock * holdingCost;
                        const totalAnnualCost = orderingCostComponent + holdingCostComponent + safetyStockHoldingCost;
                        
                        // Calculate stockout risk
                        const stockoutRisk = 100 - (serviceLevelFactor * 100);
                        
                        items.push({
                            product,
                            variant,
                            annualDemand,
                            orderingCost,
                            holdingCost,
                            eoq: isNaN(eoq) || !isFinite(eoq) ? 0 : Math.ceil(eoq),
                            safetyStock: isNaN(safetyStock) || !isFinite(safetyStock) ? 0 : Math.ceil(safetyStock),
                            reorderPoint: isNaN(reorderPoint) || !isFinite(reorderPoint) ? 0 : Math.ceil(reorderPoint),
                            currentStock,
                            recommendedOrderQty: isNaN(recommendedOrderQty) || !isFinite(recommendedOrderQty) ? 0 : Math.ceil(recommendedOrderQty),
                            totalAnnualCost: isNaN(totalAnnualCost) || !isFinite(totalAnnualCost) ? 0 : totalAnnualCost,
                            leadTimeDays,
                            dailyDemand,
                            stockoutRisk: isNaN(stockoutRisk) || !isFinite(stockoutRisk) ? 0 : stockoutRisk
                        });
                    }
                }
            });
        });
        
        // Sort by annual demand (highest first)
        return items.sort((a, b) => b.annualDemand - a.annualDemand);
    }, [products, sales, appSettings.inventory.defaultLeadTime, appSettings.inventory.holdingCostRate, appSettings.inventory.orderingCost, appSettings.inventory.serviceLevelFactor]);
    
    // Format currency
    const formatCurrency = (amount: number) => {
        return `${getCurrencyConfigFromSettings(appSettings).symbol}${amount.toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;
    };
    
    // Get stock status for styling
    const getStockStatusClass = (currentStock: number, reorderPoint: number) => {
        if (currentStock < reorderPoint * 0.5) return 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400';
        if (currentStock < reorderPoint) return 'bg-orange-100 text-orange-800 dark:bg-orange-900/20 dark:text-orange-400';
        return 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400';
    };
    
    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">Economic Order Quantity and safety stock recommendations</p>
                </div>
            </div>
            
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Total Items</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{eoqData.length}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Items Needing Orders</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{eoqData.filter(item => item.recommendedOrderQty > 0).length}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Total Recommended Orders</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">
                        {eoqData.reduce((sum, item) => sum + (item.recommendedOrderQty > 0 ? 1 : 0), 0)}
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Total Value of Orders</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">
                        {formatCurrency(eoqData.reduce((sum, item) => sum + (item.recommendedOrderQty * item.variant.costPrice), 0))}
                    </div>
                </div>
            </div>
            
            {/* EOQ & Safety Stock Table */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="p-5 border-b border-slate-200 dark:border-slate-700">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Inventory Optimization Recommendations</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">Sorted by annual demand (highest first)</p>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-sm">
                            <tr>
                                <th className="p-4">Product</th>
                                <th className="p-4">Variant</th>
                                <th className="p-4 text-right">Annual Demand</th>
                                <th className="p-4 text-right">Current Stock</th>
                                <th className="p-4 text-right">EOQ</th>
                                <th className="p-4 text-right">Safety Stock</th>
                                <th className="p-4 text-right">Reorder Point</th>
                                <th className="p-4 text-right">Recommended Order</th>
                                <th className="p-4 text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {eoqData.length > 0 ? (
                                eoqData.map((item, index) => (
                                    <tr key={`${item.product.id}-${item.variant.id}`} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                        <td className="p-4 font-medium">{item.product.name}</td>
                                        <td className="p-4">
                                            <div>{item.variant.name}</div>
                                            <div className="text-xs text-slate-500">{item.variant.sku || 'No SKU'}</div>
                                        </td>
                                        <td className="p-4 text-right">{Math.ceil(item.annualDemand)}</td>
                                        <td className="p-4 text-right font-bold">{item.currentStock}</td>
                                        <td className="p-4 text-right">{item.eoq}</td>
                                        <td className="p-4 text-right">{item.safetyStock}</td>
                                        <td className="p-4 text-right">{item.reorderPoint}</td>
                                        <td className="p-4 text-right font-bold text-indigo-600 dark:text-indigo-400">{item.recommendedOrderQty > 0 ? item.recommendedOrderQty : '-'}</td>
                                        <td className="p-4 text-center">
                                            <span className={`px-2 py-1 rounded-full text-xs font-semibold ${getStockStatusClass(item.currentStock, item.reorderPoint)}`}>
                                                {item.currentStock < item.reorderPoint * 0.5 ? 'Critical' : 
                                                 item.currentStock < item.reorderPoint ? 'Low' : 'Adequate'}
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={9} className="p-8 text-center text-slate-500 dark:text-slate-400">
                                        No inventory items found with sales history.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            
            {/* EOQ Explanation */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h3 className="font-bold text-slate-900 dark:text-white mb-4">Understanding EOQ & Safety Stock</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                        <h4 className="font-bold text-blue-800 dark:text-blue-200 mb-2">Economic Order Quantity (EOQ)</h4>
                        <p className="text-sm text-blue-700 dark:text-blue-300">
                            EOQ minimizes the total costs of ordering and holding inventory. It balances the cost of placing orders with the cost of storing inventory.
                        </p>
                        <p className="text-xs text-blue-600 dark:text-blue-400 mt-2 font-mono">
                            Formula: √(2DS/H) where D=Annual Demand, S=Ordering Cost, H=Holding Cost
                        </p>
                    </div>
                    <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
                        <h4 className="font-bold text-amber-800 dark:text-amber-200 mb-2">Safety Stock</h4>
                        <p className="text-sm text-amber-700 dark:text-amber-300">
                            Safety stock protects against unexpected demand surges or supply disruptions. It ensures you don't run out of stock during lead time.
                        </p>
                        <p className="text-xs text-amber-600 dark:text-amber-400 mt-2 font-mono">
                            Formula: Daily Demand × Lead Time × Buffer Factor
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

// Serial Number Tracking View Component
const SerialNumberTrackingView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { products, appSettings } = store;
    
    // Get all variants with serial numbers
    const serialNumberItems = useMemo(() => {
        const items: {
            product: Product;
            variant: ProductVariant;
            serialNumber: string;
            currentStock: number;
        }[] = [];
        
        products.forEach(product => {
            product.variants.forEach(variant => {
                if (variant.serialNumber) {
                    items.push({
                        product,
                        variant,
                        serialNumber: variant.serialNumber,
                        currentStock: (variant?.individualItems && variant?.availableItems ? variant.availableItems.length : variant.quantity)
                    });
                }
            });
        });
        
        // Sort by product name and then by serial number
        return items.sort((a, b) => {
            if (a.product.name !== b.product.name) {
                return a.product.name.localeCompare(b.product.name);
            }
            return a.serialNumber.localeCompare(b.serialNumber);
        });
    }, [products]);
    
    // Format currency
    const formatCurrency = (amount: number) => {
        return `${getCurrencyConfigFromSettings(appSettings).symbol}${amount.toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;
    };
    
    // Get stock status for styling
    const getStockStatusClass = (currentStock: number) => {
        if (currentStock === 0) return 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400';
        if (currentStock === 1) return 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400';
        return 'bg-amber-100 text-amber-800 dark:bg-amber-900/20 dark:text-amber-400';
    };
    
    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">Track individual items by their serial numbers</p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400">Total Tracked Items</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{serialNumberItems.length}</div>
                </div>
            </div>
            
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Unique Products</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">
                        {[...new Set(serialNumberItems.map(item => item.product.id))].length}
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">In Stock</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">
                        {serialNumberItems.filter(item => item.currentStock > 0).length}
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Out of Stock</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">
                        {serialNumberItems.filter(item => item.currentStock === 0).length}
                    </div>
                </div>
            </div>
            
            {/* Serial Number Items Table */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="p-5 border-b border-slate-200 dark:border-slate-700">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Tracked Items</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">All items with assigned serial numbers</p>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-sm">
                            <tr>
                                <th className="p-4">Product</th>
                                <th className="p-4">Variant</th>
                                <th className="p-4">Serial Number</th>
                                <th className="p-4 text-center">Current Stock</th>
                                <th className="p-4 text-right">Value</th>
                                <th className="p-4 text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {serialNumberItems.length > 0 ? (
                                serialNumberItems.map((item, index) => (
                                    <tr key={`${item.product.id}-${item.variant.id}-${item.serialNumber}`} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                        <td className="p-4 font-medium">{item.product.name}</td>
                                        <td className="p-4">
                                            <div>{item.variant.name}</div>
                                            <div className="text-xs text-slate-500">{item.variant.sku || 'No SKU'}</div>
                                        </td>
                                        <td className="p-4 font-mono text-sm">{item.serialNumber}</td>
                                        <td className="p-4 text-center font-bold">{item.currentStock}</td>
                                        <td className="p-4 text-right">
                                            {formatCurrency(item.currentStock * item.variant.costPrice)}
                                        </td>
                                        <td className="p-4 text-center">
                                            <span className={`px-2 py-1 rounded-full text-xs font-semibold ${getStockStatusClass(item.currentStock)}`}>
                                                {item.currentStock === 0 ? 'Out of Stock' : 
                                                 item.currentStock === 1 ? 'In Stock' : 'Multiple'}
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={6} className="p-8 text-center text-slate-500 dark:text-slate-400">
                                        No items with serial numbers found. Add serial numbers to product variants to track them here.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            
            {/* Instructions */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h3 className="font-bold text-slate-900 dark:text-white mb-4">How to Track Items by Serial Number</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                        <h4 className="font-bold text-blue-800 dark:text-blue-200 mb-2">1. Add Serial Numbers</h4>
                        <p className="text-sm text-blue-700 dark:text-blue-300">
                            Go to the product details and add serial numbers to variants in the Stock tab.
                        </p>
                    </div>
                    <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
                        <h4 className="font-bold text-amber-800 dark:text-amber-200 mb-2">2. Monitor Stock</h4>
                        <p className="text-sm text-amber-700 dark:text-amber-300">
                            Track individual items by their serial numbers to monitor availability.
                        </p>
                    </div>
                    <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                        <h4 className="font-bold text-green-800 dark:text-green-200 mb-2">3. Prevent Loss</h4>
                        <p className="text-sm text-green-700 dark:text-green-300">
                            Use serial number tracking for high-value items to prevent theft or loss.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

// Inventory Aging Report View Component
const InventoryAgingView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { products, appSettings, currentBranchId } = store;
    
    // Calculate inventory aging data
    const agingData = useMemo(() => {
        const items: {
            product: Product;
            variant: ProductVariant;
            currentStock: number;
            ageInDays: number;
            ageCategory: '0-30' | '31-60' | '61-90' | '91-180' | '181+';
            value: number;
            turnoverRate?: number;
        }[] = [];
        
        const today = new Date();
        
        products.forEach(product => {
            product.variants.forEach(variant => {
                // Use product creation date or a default date if not available
                const createdDate = product.createdAt ? new Date(product.createdAt) : new Date(product.id); // Fallback to ID for date
                const ageInDays = Math.ceil((today.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24));
                
                // Determine age category
                let ageCategory: '0-30' | '31-60' | '61-90' | '91-180' | '181+' = '181+';
                if (ageInDays <= 30) {
                    ageCategory = '0-30';
                } else if (ageInDays <= 60) {
                    ageCategory = '31-60';
                } else if (ageInDays <= 90) {
                    ageCategory = '61-90';
                } else if (ageInDays <= 180) {
                    ageCategory = '91-180';
                }
                
                const currentStock = currentBranchId === 'all' ? 
                    (variant?.individualItems && variant?.availableItems ? variant.availableItems.length : variant.quantity) : 
                    (variant.branchStock?.[currentBranchId] || 0);
                const value = currentStock * variant.costPrice;
                
                // Only include items with stock
                if (currentStock > 0) {
                    items.push({
                        product,
                        variant,
                        currentStock,
                        ageInDays,
                        ageCategory,
                        value
                    });
                }
            });
        });
        
        // Sort by age (oldest first)
        return items.sort((a, b) => b.ageInDays - a.ageInDays);
    }, [products, currentBranchId]);
    
    // Calculate aging summary
    const agingSummary = useMemo(() => {
        const summary: Record<string, { count: number; value: number; items: number }> = {
            '0-30': { count: 0, value: 0, items: 0 },
            '31-60': { count: 0, value: 0, items: 0 },
            '61-90': { count: 0, value: 0, items: 0 },
            '91-180': { count: 0, value: 0, items: 0 },
            '181+': { count: 0, value: 0, items: 0 }
        };
        
        agingData.forEach(item => {
            summary[item.ageCategory].count += 1;
            summary[item.ageCategory].value += item.value;
            summary[item.ageCategory].items += item.currentStock;
        });
        
        return summary;
    }, [agingData]);
    
    // Format currency
    const formatCurrency = (amount: number) => {
        return `${getCurrencyConfigFromSettings(appSettings).symbol}${amount.toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;
    };
    
    // Get age category color
    const getAgeCategoryColor = (ageCategory: string) => {
        switch (ageCategory) {
            case '0-30': return 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400';
            case '31-60': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400';
            case '61-90': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-400';
            case '91-180': return 'bg-orange-100 text-orange-800 dark:bg-orange-900/20 dark:text-orange-400';
            case '181+': return 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400';
            default: return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
        }
    };
    
    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">Track slow-moving inventory by age categories</p>
                </div>
            </div>
            
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">0-30 Days</div>
                    <div className="text-xl font-bold text-slate-900 dark:text-white">{agingSummary['0-30'].count}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{formatCurrency(agingSummary['0-30'].value)}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">31-60 Days</div>
                    <div className="text-xl font-bold text-slate-900 dark:text-white">{agingSummary['31-60'].count}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{formatCurrency(agingSummary['31-60'].value)}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">61-90 Days</div>
                    <div className="text-xl font-bold text-slate-900 dark:text-white">{agingSummary['61-90'].count}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{formatCurrency(agingSummary['61-90'].value)}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">91-180 Days</div>
                    <div className="text-xl font-bold text-slate-900 dark:text-white">{agingSummary['91-180'].count}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{formatCurrency(agingSummary['91-180'].value)}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">181+ Days</div>
                    <div className="text-xl font-bold text-slate-900 dark:text-white">{agingSummary['181+'].count}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{formatCurrency(agingSummary['181+'].value)}</div>
                </div>
            </div>
            
            {/* Aging Distribution Chart */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h3 className="font-bold text-slate-900 dark:text-white mb-4">Inventory Age Distribution</h3>
                <div className="space-y-3">
                    {Object.entries(agingSummary).map(([category, data]) => {
                        // Calculate total value with proper typing
                        let totalValue = 0;
                        Object.values(agingSummary).forEach(cat => {
                            totalValue += (cat as { count: number; value: number; items: number }).value;
                        });
                        
                        const typedData = data as { count: number; value: number; items: number };
                        const percentage = totalValue > 0 ? (typedData.value / totalValue) * 100 : 0;
                        
                        return (
                            <div key={category} className="space-y-1">
                                <div className="flex justify-between text-sm">
                                    <span className="font-medium">{category} days</span>
                                    <span>{formatCurrency(typedData.value)} ({percentage.toFixed(1)}%)</span>
                                </div>
                                <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
                                    <div 
                                        className={`h-2 rounded-full ${getAgeCategoryColor(category)}`.replace('text-', 'bg-').replace('dark:bg-', 'dark:bg-')}
                                        style={{ width: `${percentage}%` }}
                                    ></div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
            
            {/* Aging Details Table */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="p-5 border-b border-slate-200 dark:border-slate-700">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Inventory Items by Age</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">{agingData.length} items found</p>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-sm">
                            <tr>
                                <th className="p-4">Product</th>
                                <th className="p-4">Variant</th>
                                <th className="p-4 text-center">Current Stock</th>
                                <th className="p-4 text-center">Age (Days)</th>
                                <th className="p-4 text-center">Age Category</th>
                                <th className="p-4 text-right">Value</th>
                            </tr>
                        </thead>
                        <tbody>
                            {agingData.length > 0 ? (
                                agingData.map((item, index) => (
                                    <tr key={`${item.product.id}-${item.variant.id}`} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                        <td className="p-4 font-medium">{item.product.name}</td>
                                        <td className="p-4">
                                            <div>{item.variant.name}</div>
                                            <div className="text-xs text-slate-500">{item.variant.sku || 'No SKU'}</div>
                                        </td>
                                        <td className="p-4 text-center">{item.currentStock}</td>
                                        <td className="p-4 text-center font-bold">{item.ageInDays}</td>
                                        <td className="p-4 text-center">
                                            <span className={`px-2 py-1 rounded-full text-xs font-semibold ${getAgeCategoryColor(item.ageCategory)}`}>
                                                {item.ageCategory} days
                                            </span>
                                        </td>
                                        <td className="p-4 text-right">{formatCurrency(item.value)}</td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={6} className="p-8 text-center text-slate-500 dark:text-slate-400">
                                        No inventory items found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            
            {/* Recommendations */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h3 className="font-bold text-slate-900 dark:text-white mb-4">Recommendations</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
                        <h4 className="font-bold text-red-800 dark:text-red-200 mb-2">Review Long-term Stock</h4>
                        <p className="text-sm text-red-700 dark:text-red-300">
                            Items over 180 days old may need promotional pricing or special attention to move inventory.
                        </p>
                    </div>
                    <div className="p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                        <h4 className="font-bold text-orange-800 dark:text-orange-200 mb-2">Monitor Medium-term Items</h4>
                        <p className="text-sm text-orange-700 dark:text-orange-300">
                            Items aged 90-180 days should be tracked closely to prevent them from becoming obsolete.
                        </p>
                    </div>
                    <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                        <h4 className="font-bold text-green-800 dark:text-green-200 mb-2">Healthy Rotation</h4>
                        <p className="text-sm text-green-700 dark:text-green-300">
                            Items under 60 days indicate good inventory turnover. Maintain current practices.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

// Inventory Audit Trail View Component
const AuditTrailView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { inventoryLogs, products, branches, currentBranchId } = store;
    
    // Enrich inventory logs with product, variant, and branch information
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
                // Note: The current InventoryLog type doesn't have a userId field
                // This would need to be added to track which user performed the action
                
                return {
                    ...log,
                    productName: product?.name || 'Unknown Product',
                    category: product?.category || 'Unknown',
                    variantName: variant ? `${variant.name} (${variant.sku || 'No SKU'})` : 'Unknown Variant',
                    variantSku: variant?.sku || '',
                    branchName: branch?.name || 'Unknown Branch',
                    userName: 'System', // Placeholder since userId is not in the current InventoryLog type
                    costPrice: variant?.costPrice || 0,
                    salePrice: variant?.salePrice || 0
                };
            })
            .sort((a, b) => b.date.getTime() - a.date.getTime());
    }, [inventoryLogs, products, branches, currentBranchId]);
    
    // Format currency
    const formatCurrency = (amount: number) => {
        return `${getCurrencyConfigFromSettings(store.appSettings).symbol}${amount.toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;
    };
    
    // Get type badge styling
    const getTypeBadgeClass = (type: string) => {
        switch (type) {
            case 'Sale': return 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400';
            case 'Return': return 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400';
            case 'Shipment': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400';
            case 'Adjustment': return 'bg-purple-100 text-purple-800 dark:bg-purple-900/20 dark:text-purple-400';
            case 'Damage': return 'bg-orange-100 text-orange-800 dark:bg-orange-900/20 dark:text-orange-400';
            default: return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
        }
    };
    
    // Calculate summary statistics
    const summaryStats = useMemo(() => {
        const stats = {
            totalTransactions: enrichedLogs.length,
            totalQuantityIn: 0,
            totalQuantityOut: 0,
            totalValueIn: 0,
            totalValueOut: 0,
            uniqueProducts: new Set(enrichedLogs.map(log => log.productId)).size,
            uniqueBranches: new Set(enrichedLogs.map(log => log.branchId)).size
        };
        
        enrichedLogs.forEach(log => {
            if (log.quantityChange > 0) {
                stats.totalQuantityIn += log.quantityChange;
                stats.totalValueIn += log.quantityChange * log.costPrice;
            } else {
                stats.totalQuantityOut -= log.quantityChange;
                stats.totalValueOut -= log.quantityChange * log.costPrice;
            }
        });
        
        return stats;
    }, [enrichedLogs]);
    
    // Filter states
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState('All');
    const [filterBranch, setFilterBranch] = useState('All');
    
    // Filtered logs
    const filteredLogs = useMemo(() => {
        return enrichedLogs.filter(log => {
            const matchesSearch = log.productName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                                log.variantSku.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                log.userName.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesType = filterType === 'All' || log.type === filterType;
            const matchesBranch = filterBranch === 'All' || log.branchId === filterBranch;
            
            return matchesSearch && matchesType && matchesBranch;
        });
    }, [enrichedLogs, searchTerm, filterType, filterBranch]);
    
    // Helper function for CSV export
    const escapeCsvCell = (cell: any) => {
        if (cell === null || cell === undefined) return '';
        const str = String(cell);
        // Escape quotes by doubling them, then wrap in quotes if needed
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
            return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
    };
    
    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">Complete history of all inventory transactions</p>
                </div>
            </div>
            
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Total Transactions</div>
                    <div className="text-xl font-bold text-slate-900 dark:text-white">{summaryStats.totalTransactions}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Items In</div>
                    <div className="text-xl font-bold text-slate-900 dark:text-white">{summaryStats.totalQuantityIn}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{formatCurrency(summaryStats.totalValueIn)}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Items Out</div>
                    <div className="text-xl font-bold text-slate-900 dark:text-white">{summaryStats.totalQuantityOut}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{formatCurrency(summaryStats.totalValueOut)}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Unique Products</div>
                    <div className="text-xl font-bold text-slate-900 dark:text-white">{summaryStats.uniqueProducts}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Branches</div>
                    <div className="text-xl font-bold text-slate-900 dark:text-white">{summaryStats.uniqueBranches}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Net Change</div>
                    <div className="text-xl font-bold text-slate-900 dark:text-white">{summaryStats.totalQuantityIn - summaryStats.totalQuantityOut}</div>
                </div>
            </div>
            
            {/* Filters */}
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 grid grid-cols-1 md:grid-cols-4 gap-4">
                <input 
                    type="text" 
                    placeholder="Search product, SKU, or user..." 
                    value={searchTerm} 
                    onChange={e => setSearchTerm(e.target.value)} 
                    className="input-field" 
                />
                <select 
                    value={filterType} 
                    onChange={e => setFilterType(e.target.value)} 
                    className="input-field"
                >
                    <option value="All">All Transaction Types</option>
                    <option value="Sale">Sale</option>
                    <option value="Return">Return</option>
                    <option value="Shipment">Shipment</option>
                    <option value="Adjustment">Adjustment</option>
                    <option value="Damage">Damage</option>
                </select>
                <select 
                    value={filterBranch} 
                    onChange={e => setFilterBranch(e.target.value)} 
                    className="input-field"
                >
                    <option value="All">All Branches</option>
                    {branches.map(branch => (
                        <option key={branch.id} value={branch.id}>{branch.name}</option>
                    ))}
                </select>
                <button 
                    onClick={() => {
                        setSearchTerm('');
                        setFilterType('All');
                        setFilterBranch('All');
                    }}
                    className="btn btn-secondary"
                >
                    Clear Filters
                </button>
            </div>
            
            {/* Audit Trail Table */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="p-5 border-b border-slate-200 dark:border-slate-700">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Transaction History</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">{filteredLogs.length} transactions found</p>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                            <tr>
                                <th className="p-3">Date & Time</th>
                                <th className="p-3">Product</th>
                                <th className="p-3">Variant</th>
                                <th className="p-3">Branch</th>
                                <th className="p-3">User</th>
                                <th className="p-3">Type</th>
                                <th className="p-3 text-center">Quantity</th>
                                <th className="p-3 text-right">Value</th>
                                <th className="p-3">Notes</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredLogs.length > 0 ? filteredLogs.map(log => (
                                <tr key={log.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                    <td className="p-3 whitespace-nowrap text-slate-600 dark:text-slate-400">
                                        {log.date.toLocaleDateString()}<br/>
                                        <span className="text-xs">{log.date.toLocaleTimeString()}</span>
                                    </td>
                                    <td className="p-3 font-medium">{log.productName}</td>
                                    <td className="p-3">
                                        <div>{log.variantName}</div>
                                        <div className="text-xs text-slate-500">{log.category}</div>
                                    </td>
                                    <td className="p-3 text-slate-600 dark:text-slate-400">{log.branchName}</td>
                                    <td className="p-3 text-slate-600 dark:text-slate-400">{log.userName}</td>
                                    <td className="p-3">
                                        <span className={`px-2 py-1 rounded-full text-xs font-semibold ${getTypeBadgeClass(log.type)}`}>
                                            {log.type}
                                        </span>
                                    </td>
                                    <td className={`p-3 text-center font-bold ${log.quantityChange > 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                                        {log.quantityChange > 0 ? '+' : ''}{log.quantityChange}
                                    </td>
                                    <td className={`p-3 text-right ${log.quantityChange > 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                                        {formatCurrency(Math.abs(log.quantityChange * log.costPrice))}
                                    </td>
                                    <td className="p-3 text-slate-500 dark:text-slate-400 max-w-xs truncate">{log.notes || '-'}</td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={9} className="p-8 text-center text-slate-500 dark:text-slate-400">
                                        No audit trail records found matching your filters.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            
            {/* Export Options */}
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-wrap gap-3 justify-between items-center">
                <div className="text-sm text-slate-600 dark:text-slate-400">
                    Showing {filteredLogs.length} of {enrichedLogs.length} transactions
                </div>
                <div className="flex gap-2">
                    <button 
                        onClick={() => {
                            // Export to CSV functionality
                            const headers = ['Date', 'Product', 'Variant', 'Branch', 'User', 'Type', 'Quantity Change', 'Value', 'Notes'];
                            const rows = filteredLogs.map(log => [
                                log.date.toISOString(),
                                log.productName,
                                log.variantName,
                                log.branchName,
                                log.userName,
                                log.type,
                                log.quantityChange.toString(),
                                (Math.abs(log.quantityChange * log.costPrice)).toString(),
                                log.notes || ''
                            ].map(escapeCsvCell));
                            
                            const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
                            const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
                            const link = document.createElement('a');
                            link.href = URL.createObjectURL(blob);
                            link.download = `inventory_audit_trail_${new Date().toISOString().split('T')[0]}.csv`;
                            link.click();
                        }}
                        className="btn btn-secondary flex items-center gap-2"
                    >
                        <Icon name="download" size={16} />
                        Export CSV
                    </button>
                </div>
            </div>
        </div>
    );
};

// Transfer History View Component
const TransferHistoryView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { inventoryLogs, products, branches, currentBranchId } = store;
    
    // Filter and enrich transfer logs
    const transferLogs = useMemo(() => {
        return inventoryLogs
            .filter(log => currentBranchId === 'all' || log.branchId === currentBranchId)
            .filter(log => log.type === 'Adjustment' && log.notes?.includes('Transfer'))
            .map(log => {
                const product = products.find(p => p.id === log.productId);
                const variant = product?.variants.find(v => v.id === log.variantId);
                const branch = branches.find(b => b.id === log.branchId);
                
                // Extract transfer information from notes
                let transferInfo = '';
                let transferDirection = '';
                if (log.notes?.includes('Transfer to')) {
                    transferInfo = log.notes.replace('Transfer to ', '');
                    transferDirection = 'Out';
                } else if (log.notes?.includes('Transfer from')) {
                    transferInfo = log.notes.replace('Transfer from ', '');
                    transferDirection = 'In';
                }
                
                return {
                    ...log,
                    productName: product?.name || 'Unknown Product',
                    variantName: variant ? `${variant.name} (${variant.sku || 'No SKU'})` : 'Unknown Variant',
                    branchName: branch?.name || 'Unknown Branch',
                    transferInfo,
                    transferDirection,
                    costPrice: variant?.costPrice || 0
                };
            })
            .sort((a, b) => b.date.getTime() - a.date.getTime());
    }, [inventoryLogs, products, branches, currentBranchId]);
    
    // Format currency
    const formatCurrency = (amount: number) => {
        return `${getCurrencyConfigFromSettings(store.appSettings).symbol}${amount.toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;
    };
    
    // Filter states
    const [searchTerm, setSearchTerm] = useState('');
    const [filterBranch, setFilterBranch] = useState('All');
    
    // Filtered logs
    const filteredLogs = useMemo(() => {
        return transferLogs.filter(log => {
            const matchesSearch = log.productName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                                log.transferInfo.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesBranch = filterBranch === 'All' || log.branchId === filterBranch;
            
            return matchesSearch && matchesBranch;
        });
    }, [transferLogs, searchTerm, filterBranch]);
    
    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">Complete history of all stock transfers between locations</p>
                </div>
            </div>
            
            {/* Filters */}
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 grid grid-cols-1 md:grid-cols-3 gap-4">
                <input 
                    type="text" 
                    placeholder="Search product or location..." 
                    value={searchTerm} 
                    onChange={e => setSearchTerm(e.target.value)} 
                    className="input-field" 
                />
                <select 
                    value={filterBranch} 
                    onChange={e => setFilterBranch(e.target.value)} 
                    className="input-field"
                >
                    <option value="All">All Branches</option>
                    {branches.map(branch => (
                        <option key={branch.id} value={branch.id}>{branch.name}</option>
                    ))}
                </select>
                <button 
                    onClick={() => {
                        setSearchTerm('');
                        setFilterBranch('All');
                    }}
                    className="btn btn-secondary"
                >
                    Clear Filters
                </button>
            </div>
            
            {/* Transfer History Table */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="p-5 border-b border-slate-200 dark:border-slate-700">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Transfer Records</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">{filteredLogs.length} transfers found</p>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                            <tr>
                                <th className="p-3">Date & Time</th>
                                <th className="p-3">Product</th>
                                <th className="p-3">Variant</th>
                                <th className="p-3">Branch</th>
                                <th className="p-3">Transfer Direction</th>
                                <th className="p-3">Destination/Source</th>
                                <th className="p-3 text-center">Quantity</th>
                                <th className="p-3 text-right">Value</th>
                                <th className="p-3">Reference</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredLogs.length > 0 ? filteredLogs.map(log => (
                                <tr key={log.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                    <td className="p-3 whitespace-nowrap text-slate-600 dark:text-slate-400">
                                        {log.date.toLocaleDateString()}<br/>
                                        <span className="text-xs">{log.date.toLocaleTimeString()}</span>
                                    </td>
                                    <td className="p-3 font-medium">{log.productName}</td>
                                    <td className="p-3">{log.variantName}</td>
                                    <td className="p-3 text-slate-600 dark:text-slate-400">{log.branchName}</td>
                                    <td className="p-3">
                                        <span className={`px-2 py-1 rounded-full text-xs font-semibold ${log.transferDirection === 'In' ? 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400' : 'bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400'}`}>
                                            {log.transferDirection}
                                        </span>
                                    </td>
                                    <td className="p-3 text-slate-600 dark:text-slate-400">{log.transferInfo.split(' (#')[0]}</td>
                                    <td className={`p-3 text-center font-bold ${log.quantityChange > 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                                        {Math.abs(log.quantityChange)}
                                    </td>
                                    <td className={`p-3 text-right ${log.quantityChange > 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                                        {formatCurrency(Math.abs(log.quantityChange * log.costPrice))}
                                    </td>
                                    <td className="p-3 text-slate-500 dark:text-slate-400 max-w-xs truncate">
                                        {log.transferInfo.includes(' (#') ? log.transferInfo.split(' (#')[1].split(')')[0] : '-'}
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={9} className="p-8 text-center text-slate-500 dark:text-slate-400">
                                        No transfer records found matching your filters.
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

// Purchase Orders View Component
const PurchaseOrdersView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { purchaseOrders, products, appSettings, addPurchaseOrder } = store;
    const [showAutoReorderSuggestions, setShowAutoReorderSuggestions] = useState(true);
    
    // Filter out archived products
    const activeProducts = useMemo(() => {
        return products.filter(p => p.archived !== true);
    }, [products]);
    
    // Calculate items needing reorder
    const itemsNeedingReorder = useMemo(() => {
        const items: {
            product: Product;
            variant: ProductVariant;
            currentStock: number;
            reorderPoint: number;
            recommendedQuantity: number;
            supplier: string;
        }[] = [];
        
        activeProducts.forEach(product => {
            product.variants.forEach(variant => {
                const reorderPoint = variant.reorderPoint || 10;
                const maxStock = variant.maxStock || (reorderPoint * 3);
                const recommendedQuantity = Math.max(0, maxStock - variant.quantity);
                
                if (variant.quantity <= reorderPoint && recommendedQuantity > 0) {
                    items.push({
                        product,
                        variant,
                        currentStock: (variant?.individualItems && variant?.availableItems ? variant.availableItems.length : variant.quantity),
                        reorderPoint,
                        recommendedQuantity,
                        supplier: product.supplier || 'Unknown'
                    });
                }
            });
        });
        
        return items.sort((a, b) => (a.currentStock / a.reorderPoint) - (b.currentStock / b.reorderPoint));
    }, [activeProducts]);
    
    const handleCreateAutoReorderPO = () => {
        if (itemsNeedingReorder.length === 0) return;
        
        // Group items by supplier
        const supplierGroups: Record<string, typeof itemsNeedingReorder> = {};
        itemsNeedingReorder.forEach(item => {
            if (!supplierGroups[item.supplier]) supplierGroups[item.supplier] = [];
            supplierGroups[item.supplier].push(item);
        });
        
        // Create a PO for each supplier
        Object.entries(supplierGroups).forEach(([supplier, items]) => {
            const poItems: PurchaseOrderItem[] = items.map(item => ({
                productId: item.product.id,
                variantId: item.variant.id,
                productName: item.product.name,
                variantName: item.variant.name,
                sku: item.variant.sku,
                quantity: item.recommendedQuantity,
                unitCost: item.variant.costPrice,
                totalPrice: item.recommendedQuantity * item.variant.costPrice
            }));
            
            const totalAmount = poItems.reduce((sum, item) => sum + item.totalPrice, 0);
            
            addPurchaseOrder({
                supplier,
                orderDate: new Date(),
                expectedDeliveryDate: new Date(Date.now() + (7 * 24 * 60 * 60 * 1000)), // 7 days from now
                status: 'Draft',
                items: poItems,
                totalAmount,
                notes: 'Auto-generated reorder based on reorder points',
                createdBy: store.currentUser?.id || 'system',
                createdAt: new Date(),
                updatedAt: new Date()
            });
        });
    };
    
    // Format currency
    const formatCurrency = (amount: number) => {
        return `${getCurrencyConfigFromSettings(appSettings).symbol}${amount.toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;
    };
    
    // Format date
    const formatDate = (date?: Date) => {
        if (!date) return 'N/A';
        return new Date(date).toLocaleDateString();
    };
    
    // Get status badge class
    const getStatusBadgeClass = (status: string) => {
        switch (status) {
            case 'Draft':
                return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
            case 'Pending':
                return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300';
            case 'Confirmed':
                return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300';
            case 'Received':
                return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
            case 'Cancelled':
                return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
            default:
                return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
        }
    };
    
    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">Manage and track your purchase orders</p>
                </div>
                <div className="flex gap-3">
                    <button 
                        onClick={() => document.dispatchEvent(new CustomEvent('openPurchaseOrderModal'))}
                        className="btn btn-primary flex items-center gap-2"
                    >
                        <Icon name="plus" size={20} />
                        New Purchase Order
                    </button>
                </div>
            </div>
            
            {/* Auto-Reorder Suggestions */}
            {itemsNeedingReorder.length > 0 && (
                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-5">
                    <div className="flex justify-between items-start">
                        <div className="flex-1">
                            <h3 className="font-bold text-blue-900 dark:text-blue-200 mb-2">Auto-Reorder Suggestions</h3>
                            <p className="text-sm text-blue-800 dark:text-blue-300 mb-3">
                                {itemsNeedingReorder.length} item(s) are below their reorder points. Click below to automatically create purchase orders grouped by supplier.
                            </p>
                            <div className="space-y-1 text-sm text-blue-700 dark:text-blue-400 mb-4">
                                {itemsNeedingReorder.slice(0, 3).map(item => (
                                    <div key={`${item.product.id}-${item.variant.id}`}>
                                        • {item.product.name} ({item.variant.name}): {item.currentStock} of {item.reorderPoint} units
                                    </div>
                                ))}
                                {itemsNeedingReorder.length > 3 && (
                                    <div>• ... and {itemsNeedingReorder.length - 3} more</div>
                                )}
                            </div>
                        </div>
                        <button
                            onClick={handleCreateAutoReorderPO}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium whitespace-nowrap ml-4"
                        >
                            Create Purchase Orders
                        </button>
                    </div>
                </div>
            )}
            
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Total Orders</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{purchaseOrders.length}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Pending Orders</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">
                        {purchaseOrders.filter(po => po.status === 'Pending').length}
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Total Value</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">
                        {formatCurrency(purchaseOrders.reduce((sum, po) => sum + po.totalAmount, 0))}
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Received Orders</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">
                        {purchaseOrders.filter(po => po.status === 'Received').length}
                    </div>
                </div>
            </div>
            
            {/* Purchase Orders Table */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="p-5 border-b border-slate-200 dark:border-slate-700">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Recent Purchase Orders</h2>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-sm">
                            <tr>
                                <th className="p-4">Order ID</th>
                                <th className="p-4">Supplier</th>
                                <th className="p-4">Date</th>
                                <th className="p-4">Expected Delivery</th>
                                <th className="p-4">Items</th>
                                <th className="p-4 text-right">Total Amount</th>
                                <th className="p-4 text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {purchaseOrders.length > 0 ? (
                                [...purchaseOrders].sort((a, b) => 
                                    new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime()
                                ).map(order => (
                                    <tr key={order.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                        <td className="p-4 font-mono text-sm font-medium text-slate-900 dark:text-white">{order.id}</td>
                                        <td className="p-4 font-medium">{order.supplier}</td>
                                        <td className="p-4 text-slate-500 dark:text-slate-400">{formatDate(order.orderDate)}</td>
                                        <td className="p-4 text-slate-500 dark:text-slate-400">{order.expectedDeliveryDate ? formatDate(order.expectedDeliveryDate) : 'N/A'}</td>
                                        <td className="p-4">{order.items.length} items</td>
                                        <td className="p-4 text-right font-bold text-slate-900 dark:text-white">{formatCurrency(order.totalAmount)}</td>
                                        <td className="p-4 text-center">
                                            <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wide ${getStatusBadgeClass(order.status)}`}>
                                                {order.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={7} className="p-8 text-center text-slate-500 dark:text-slate-400">
                                        No purchase orders found. Create your first purchase order to get started.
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

// Demand Forecasting View Component
const DemandForecastingView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { products, sales, appSettings } = store;
    
    // Calculate demand forecasting data using linear regression
    const forecastData = useMemo(() => {
        const forecasts: {
            product: Product;
            variant: ProductVariant;
            historicalData: { date: Date; quantity: number }[];
            forecastNext30Days: number;
            forecastNext90Days: number;
            trend: 'increasing' | 'decreasing' | 'stable';
            confidence: number;
            seasonalFactors: Record<string, number>; // Month-based seasonal factors
        }[] = [];
        
        products.forEach(product => {
            product.variants.forEach(variant => {
                // Get sales history for this variant
                const variantSales = sales
                    .filter(sale => sale.items.some(item => item.id === variant.id))
                    .sort((a, b) => a.date.getTime() - b.date.getTime());
                
                if (variantSales.length === 0) return;
                
                // Prepare historical data
                const historicalData: { date: Date; quantity: number }[] = [];
                const monthlySales: Record<string, number> = {};
                
                variantSales.forEach(sale => {
                    const items = sale.items.filter(item => item.id === variant.id);
                    const quantity = items.reduce((sum, item) => sum + item.cartQuantity, 0);
                    
                    historicalData.push({
                        date: sale.date,
                        quantity
                    });
                    
                    // Group by month for seasonal analysis
                    const monthKey = `${sale.date.getFullYear()}-${sale.date.getMonth()}`;
                    monthlySales[monthKey] = (monthlySales[monthKey] || 0) + quantity;
                });
                
                // Calculate seasonal factors
                const seasonalFactors: Record<string, number> = {};
                const monthlyAverages: number[] = Object.values(monthlySales);
                const overallAverage = monthlyAverages.reduce((sum, val) => sum + val, 0) / monthlyAverages.length || 1;
                
                Object.keys(monthlySales).forEach(monthKey => {
                    seasonalFactors[monthKey] = monthlySales[monthKey] / overallAverage;
                });
                
                // Linear regression for trend analysis
                if (historicalData.length > 1) {
                    // Prepare data for linear regression
                    const n = historicalData.length;
                    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
                    
                    historicalData.forEach((data, index) => {
                        const x = index; // Use index as x value
                        const y = data.quantity;
                        sumX += x;
                        sumY += y;
                        sumXY += x * y;
                        sumXX += x * x;
                    });
                    
                    // Calculate slope and intercept
                    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
                    const intercept = (sumY - slope * sumX) / n;
                    
                    // Forecast for next 30 and 90 days
                    const lastDataPointIndex = historicalData.length - 1;
                    const forecastNext30Days = Math.max(0, Math.round(slope * (lastDataPointIndex + 30) + intercept));
                    const forecastNext90Days = Math.max(0, Math.round(slope * (lastDataPointIndex + 90) + intercept));
                    
                    // Determine trend
                    let trend: 'increasing' | 'decreasing' | 'stable' = 'stable';
                    if (Math.abs(slope) > 0.1) {
                        trend = slope > 0 ? 'increasing' : 'decreasing';
                    }
                    
                    // Calculate confidence based on R-squared value
                    let ssTot = 0, ssRes = 0;
                    const meanY = sumY / n;
                    
                    historicalData.forEach((data, index) => {
                        const predictedY = slope * index + intercept;
                        ssTot += Math.pow(data.quantity - meanY, 2);
                        ssRes += Math.pow(data.quantity - predictedY, 2);
                    });
                    
                    const rSquared = 1 - (ssRes / ssTot);
                    const confidence = Math.max(0, Math.min(100, Math.round(rSquared * 100)));
                    
                    forecasts.push({
                        product,
                        variant,
                        historicalData,
                        forecastNext30Days,
                        forecastNext90Days,
                        trend,
                        confidence,
                        seasonalFactors
                    });
                } else {
                    // Simple average for products with limited history
                    const avgQuantity = historicalData.reduce((sum, data) => sum + data.quantity, 0) / historicalData.length;
                    forecasts.push({
                        product,
                        variant,
                        historicalData,
                        forecastNext30Days: Math.round(avgQuantity * 30),
                        forecastNext90Days: Math.round(avgQuantity * 90),
                        trend: 'stable',
                        confidence: 50, // Low confidence due to limited data
                        seasonalFactors
                    });
                }
            });
        });
        
        // Sort by confidence (highest first)
        return forecasts.sort((a, b) => b.confidence - a.confidence);
    }, [products, sales]);
    
    // Format currency
    const formatCurrency = (amount: number) => {
        return `${getCurrencyConfigFromSettings(appSettings).symbol}${amount.toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;
    };
    
    // Get trend indicator
    const getTrendIndicator = (trend: 'increasing' | 'decreasing' | 'stable') => {
        switch (trend) {
            case 'increasing': return '↑';
            case 'decreasing': return '↓';
            case 'stable': return '→';
            default: return '';
        }
    };
    
    // Get trend class
    const getTrendClass = (trend: 'increasing' | 'decreasing' | 'stable') => {
        switch (trend) {
            case 'increasing': return 'text-green-600 dark:text-green-400';
            case 'decreasing': return 'text-red-600 dark:text-red-400';
            case 'stable': return 'text-slate-600 dark:text-slate-400';
            default: return 'text-slate-600 dark:text-slate-400';
        }
    };
    
    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">Predictive analytics for inventory planning</p>
                </div>
            </div>
            
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Total Products</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{forecastData.length}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">High Confidence</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{forecastData.filter(f => f.confidence > 80).length}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Increasing Demand</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{forecastData.filter(f => f.trend === 'increasing').length}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Decreasing Demand</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{forecastData.filter(f => f.trend === 'decreasing').length}</div>
                </div>
            </div>
            
            {/* Forecasting Table */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="p-5 border-b border-slate-200 dark:border-slate-700">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Demand Forecasts</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">Sorted by confidence level</p>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-sm">
                            <tr>
                                <th className="p-4">Product</th>
                                <th className="p-4">Variant</th>
                                <th className="p-4 text-right">Historical Sales</th>
                                <th className="p-4 text-right">30-Day Forecast</th>
                                <th className="p-4 text-right">90-Day Forecast</th>
                                <th className="p-4 text-center">Trend</th>
                                <th className="p-4 text-center">Confidence</th>
                            </tr>
                        </thead>
                        <tbody>
                            {forecastData.length > 0 ? (
                                forecastData.map((forecast, index) => (
                                    <tr key={`${forecast.product.id}-${forecast.variant.id}`} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                        <td className="p-4 font-medium">{forecast.product.name}</td>
                                        <td className="p-4">
                                            <div>{forecast.variant.name}</div>
                                            <div className="text-xs text-slate-500">{forecast.variant.sku || 'No SKU'}</div>
                                        </td>
                                        <td className="p-4 text-right">{forecast.historicalData.reduce((sum, data) => sum + data.quantity, 0)}</td>
                                        <td className="p-4 text-right font-bold text-indigo-600 dark:text-indigo-400">{forecast.forecastNext30Days}</td>
                                        <td className="p-4 text-right font-bold text-indigo-600 dark:text-indigo-400">{forecast.forecastNext90Days}</td>
                                        <td className="p-4 text-center">
                                            <span className={`font-bold ${getTrendClass(forecast.trend)}`}>
                                                {getTrendIndicator(forecast.trend)} {forecast.trend.charAt(0).toUpperCase() + forecast.trend.slice(1)}
                                            </span>
                                        </td>
                                        <td className="p-4 text-center">
                                            <div className="flex items-center justify-center">
                                                <div className="w-16 bg-slate-200 dark:bg-slate-700 rounded-full h-2">
                                                    <div 
                                                        className={`h-2 rounded-full ${
                                                            forecast.confidence > 80 ? 'bg-green-500' : 
                                                            forecast.confidence > 60 ? 'bg-yellow-500' : 'bg-red-500'
                                                        }`} 
                                                        style={{ width: `${forecast.confidence}%` }}
                                                    ></div>
                                                </div>
                                                <span className="ml-2 text-sm font-medium">{forecast.confidence}%</span>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={7} className="p-8 text-center text-slate-500 dark:text-slate-400">
                                        No products with sufficient sales history for forecasting.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            
            {/* Forecasting Explanation */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h3 className="font-bold text-slate-900 dark:text-white mb-4">Understanding Demand Forecasting</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                        <h4 className="font-bold text-blue-800 dark:text-blue-200 mb-2">Linear Regression</h4>
                        <p className="text-sm text-blue-700 dark:text-blue-300">
                            Uses historical sales data to predict future demand trends. The algorithm calculates the best-fit line through historical data points.
                        </p>
                    </div>
                    <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
                        <h4 className="font-bold text-amber-800 dark:text-amber-200 mb-2">Confidence Levels</h4>
                        <p className="text-sm text-amber-700 dark:text-amber-300">
                            Indicates how reliable the forecast is based on historical data consistency. Higher confidence means more reliable predictions.
                        </p>
                    </div>
                    <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                        <h4 className="font-bold text-green-800 dark:text-green-200 mb-2">Seasonal Factors</h4>
                        <p className="text-sm text-green-700 dark:text-green-300">
                            Accounts for recurring patterns in sales data, such as higher demand during certain months or seasons.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

// Quality Control View Component
const QualityControlView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { products, addQualityCheckpoint, updateQualityCheckpoint, removeQualityCheckpoint, currentUser } = store;
    const [selectedProductId, setSelectedProductId] = useState<string>('');
    const [selectedVariantId, setSelectedVariantId] = useState<string>('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingCheckpoint, setEditingCheckpoint] = useState<QualityCheckpoint | null>(null);
    const [formData, setFormData] = useState<Omit<QualityCheckpoint, 'id'>>({
        name: '',
        description: '',
        required: false,
        completed: false,
        notes: ''
    });

    const selectedProduct = useMemo(() => 
        products.find(p => p.id === selectedProductId) || null, 
        [products, selectedProductId]
    );

    const selectedVariant = useMemo(() => 
        selectedProduct?.variants.find(v => v.id === selectedVariantId) || null,
        [selectedProduct, selectedVariantId]
    );

    const qualityCheckpoints = useMemo(() => 
        selectedVariant?.qualityCheckpoints || [], 
        [selectedVariant]
    );

    const handleProductChange = (productId: string) => {
        setSelectedProductId(productId);
        setSelectedVariantId('');
    };

    const handleVariantChange = (variantId: string) => {
        setSelectedVariantId(variantId);
    };

    const handleAddCheckpoint = () => {
        setEditingCheckpoint(null);
        setFormData({
            name: '',
            description: '',
            required: false,
            completed: false,
            notes: ''
        });
        setIsModalOpen(true);
    };

    const handleEditCheckpoint = (checkpoint: QualityCheckpoint) => {
        setEditingCheckpoint(checkpoint);
        setFormData({
            name: checkpoint.name,
            description: checkpoint.description || '',
            required: checkpoint.required,
            completed: checkpoint.completed,
            notes: checkpoint.notes || ''
        });
        setIsModalOpen(true);
    };

    const handleSaveCheckpoint = () => {
        if (!selectedProductId || !selectedVariantId) return;

        if (editingCheckpoint) {
            // Update existing checkpoint
            updateQualityCheckpoint(
                selectedProductId, 
                selectedVariantId, 
                editingCheckpoint.id, 
                formData
            );
        } else {
            // Add new checkpoint
            addQualityCheckpoint(selectedProductId, selectedVariantId, formData);
        }

        setIsModalOpen(false);
        setEditingCheckpoint(null);
    };

    const handleDeleteCheckpoint = (checkpointId: string) => {
        if (!selectedProductId || !selectedVariantId) return;
        
        if (window.confirm('Are you sure you want to delete this quality checkpoint?')) {
            removeQualityCheckpoint(selectedProductId, selectedVariantId, checkpointId);
        }
    };

    const handleToggleCompletion = (checkpointId: string, completed: boolean) => {
        if (!selectedProductId || !selectedVariantId) return;
        
        updateQualityCheckpoint(
            selectedProductId, 
            selectedVariantId, 
            checkpointId, 
            {
                completed,
                completedBy: completed ? currentUser?.name : undefined,
                completedDate: completed ? new Date() : undefined
            }
        );
    };

    const getCompletionStatusClass = (completed: boolean) => {
        return completed 
            ? 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400' 
            : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-400';
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">Manage quality checkpoints for your inventory items</p>
                </div>
            </div>

            {/* Product and Variant Selection */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-sm font-medium mb-2">Select Product</label>
                        <select
                            value={selectedProductId}
                            onChange={(e) => handleProductChange(e.target.value)}
                            className="input-field w-full"
                        >
                            <option value="">Choose a product</option>
                            {products.map(product => (
                                <option key={product.id} value={product.id}>
                                    {product.name}
                                </option>
                            ))}
                        </select>
                    </div>
                    
                    <div>
                        <label className="block text-sm font-medium mb-2">Select Variant</label>
                        <select
                            value={selectedVariantId}
                            onChange={(e) => handleVariantChange(e.target.value)}
                            disabled={!selectedProduct}
                            className="input-field w-full"
                        >
                            <option value="">Choose a variant</option>
                            {selectedProduct?.variants.map(variant => (
                                <option key={variant.id} value={variant.id}>
                                    {variant.name} {variant.sku ? `(${variant.sku})` : ''}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            {/* Checkpoints Section */}
            {selectedVariant && (
                <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="p-5 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center">
                        <div>
                            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                                Quality Checkpoints for {selectedVariant.name}
                            </h2>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                                {qualityCheckpoints.length} checkpoints configured
                            </p>
                        </div>
                        <button 
                            onClick={handleAddCheckpoint}
                            className="btn btn-primary flex items-center gap-2"
                        >
                            <Icon name="plus" size={20} />
                            Add Checkpoint
                        </button>
                    </div>
                    
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-sm">
                                <tr>
                                    <th className="p-4">Checkpoint</th>
                                    <th className="p-4">Description</th>
                                    <th className="p-4 text-center">Required</th>
                                    <th className="p-4 text-center">Status</th>
                                    <th className="p-4">Completed By</th>
                                    <th className="p-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {qualityCheckpoints.length > 0 ? (
                                    qualityCheckpoints.map(checkpoint => (
                                        <tr key={checkpoint.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                            <td className="p-4 font-medium">
                                                <div className="flex items-center">
                                                    <input
                                                        type="checkbox"
                                                        checked={checkpoint.completed}
                                                        onChange={(e) => handleToggleCompletion(checkpoint.id, e.target.checked)}
                                                        className="mr-3 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                                    />
                                                    {checkpoint.name}
                                                </div>
                                            </td>
                                            <td className="p-4 text-slate-600 dark:text-slate-400 max-w-xs">
                                                {checkpoint.description || '-'}
                                            </td>
                                            <td className="p-4 text-center">
                                                <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wide ${
                                                    checkpoint.required 
                                                        ? 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400' 
                                                        : 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
                                                }`}>
                                                    {checkpoint.required ? 'Required' : 'Optional'}
                                                </span>
                                            </td>
                                            <td className="p-4 text-center">
                                                <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wide ${getCompletionStatusClass(checkpoint.completed)}`}>
                                                    {checkpoint.completed ? 'Completed' : 'Pending'}
                                                </span>
                                            </td>
                                            <td className="p-4">
                                                {checkpoint.completedBy ? (
                                                    <div>
                                                        <div className="font-medium">{checkpoint.completedBy}</div>
                                                        <div className="text-xs text-slate-500 dark:text-slate-400">
                                                            {checkpoint.completedDate?.toLocaleDateString()}
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <span className="text-slate-500 dark:text-slate-400">-</span>
                                                )}
                                            </td>
                                            <td className="p-4 text-right">
                                                <div className="flex justify-end gap-2">
                                                    <button
                                                        onClick={() => handleEditCheckpoint(checkpoint)}
                                                        className="p-2 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-full hover:bg-indigo-100 dark:hover:bg-slate-700"
                                                    >
                                                        <Icon name="edit" size={16} />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDeleteCheckpoint(checkpoint.id)}
                                                        className="p-2 text-slate-500 hover:text-red-600 dark:hover:text-red-400 rounded-full hover:bg-red-100 dark:hover:bg-slate-700"
                                                    >
                                                        <Icon name="trash-2" size={16} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={6} className="p-8 text-center text-slate-500 dark:text-slate-400">
                                            No quality checkpoints configured for this variant. Add your first checkpoint to get started.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Summary Stats */}
            {selectedVariant && (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Total Checkpoints</div>
                        <div className="text-2xl font-bold text-slate-900 dark:text-white">{qualityCheckpoints.length}</div>
                    </div>
                    <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Completed</div>
                        <div className="text-2xl font-bold text-slate-900 dark:text-white">
                            {qualityCheckpoints.filter(c => c.completed).length}
                        </div>
                    </div>
                    <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Pending</div>
                        <div className="text-2xl font-bold text-slate-900 dark:text-white">
                            {qualityCheckpoints.filter(c => !c.completed).length}
                        </div>
                    </div>
                    <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Completion Rate</div>
                        <div className="text-2xl font-bold text-slate-900 dark:text-white">
                            {qualityCheckpoints.length > 0 
                                ? `${Math.round((qualityCheckpoints.filter(c => c.completed).length / qualityCheckpoints.length) * 100)}%` 
                                : '0%'}
                        </div>
                    </div>
                </div>
            )}

            {/* Add/Edit Checkpoint Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 w-full max-w-md">
                        <div className="p-5 border-b border-slate-200 dark:border-slate-700">
                            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                                {editingCheckpoint ? 'Edit Checkpoint' : 'Add Checkpoint'}
                            </h3>
                        </div>
                        
                        <div className="p-5 space-y-4">
                            <div>
                                <label className="block text-sm font-medium mb-1">Checkpoint Name *</label>
                                <input
                                    type="text"
                                    value={formData.name}
                                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                                    className="input-field w-full"
                                    placeholder="e.g., Visual Inspection"
                                />
                            </div>
                            
                            <div>
                                <label className="block text-sm font-medium mb-1">Description</label>
                                <textarea
                                    value={formData.description}
                                    onChange={(e) => setFormData({...formData, description: e.target.value})}
                                    className="input-field w-full"
                                    placeholder="Describe what this checkpoint involves..."
                                    rows={3}
                                />
                            </div>
                            
                            <div>
                                <label className="block text-sm font-medium mb-1">Notes</label>
                                <textarea
                                    value={formData.notes}
                                    onChange={(e) => setFormData({...formData, notes: e.target.value})}
                                    className="input-field w-full"
                                    placeholder="Additional notes or instructions..."
                                    rows={2}
                                />
                            </div>
                            
                            <div className="flex items-center">
                                <input
                                    type="checkbox"
                                    id="required"
                                    checked={formData.required}
                                    onChange={(e) => setFormData({...formData, required: e.target.checked})}
                                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                />
                                <label htmlFor="required" className="ml-2 block text-sm text-slate-900 dark:text-white">
                                    Required Checkpoint
                                </label>
                            </div>
                        </div>
                        
                        <div className="p-5 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-3">
                            <button
                                onClick={() => setIsModalOpen(false)}
                                className="btn btn-secondary"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSaveCheckpoint}
                                disabled={!formData.name.trim()}
                                className="btn btn-primary"
                            >
                                {editingCheckpoint ? 'Update' : 'Add'} Checkpoint
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

// Pre-Order Inventory View Component
const PreOrderInventoryView: React.FC<{ store: AppStore }> = ({ store }) => {
    const [filterStatus, setFilterStatus] = useState<string>('all');
    const [searchTerm, setSearchTerm] = useState('');

    const filteredPreOrders = store.preOrders.filter(po => {
        const matchesSearch = 
            po.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
            po.customerName.toLowerCase().includes(searchTerm.toLowerCase());
        
        const matchesStatus = filterStatus === 'all' || po.status === filterStatus;
        return matchesSearch && matchesStatus;
    });

    // Calculate pre-order summary
    const summary = {
        total: store.preOrders.length,
        pending: store.preOrders.filter(po => po.status === 'pending').length,
        confirmed: store.preOrders.filter(po => po.status === 'confirmed').length,
        partialPaid: store.preOrders.filter(po => po.status === 'partial_paid').length,
        paid: store.preOrders.filter(po => po.status === 'paid').length,
        stockArrived: store.preOrders.filter(po => po.status === 'stock_arrived').length,
        fulfilled: store.preOrders.filter(po => po.status === 'fulfilled').length,
        cancelled: store.preOrders.filter(po => po.status === 'cancelled').length,
        totalRevenue: store.preOrders
            .filter(po => po.status !== 'cancelled')
            .reduce((sum, po) => sum + po.totalAmount, 0),
        totalDeposits: store.preOrders
            .filter(po => po.status !== 'cancelled')
            .reduce((sum, po) => sum + po.depositPaid, 0)
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'fulfilled': return 'bg-green-100 text-green-800';
            case 'cancelled': return 'bg-red-100 text-red-800';
            case 'paid': return 'bg-blue-100 text-blue-800';
            case 'stock_arrived': return 'bg-purple-100 text-purple-800';
            case 'partial_paid': return 'bg-yellow-100 text-yellow-800';
            default: return 'bg-slate-100 text-slate-800';
        }
    };

    const formatStatus = (status: string): string => {
        return status
            .split('_')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ');
    };

    return (
        <div className="space-y-6">
            {/* Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-800 rounded-lg p-4 border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-600 dark:text-slate-400">Total Pre-Orders</p>
                    <p className="text-2xl font-bold text-slate-900 dark:text-white">{summary.total}</p>
                </div>
                <div className="bg-white dark:bg-slate-800 rounded-lg p-4 border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-600 dark:text-slate-400">Total Revenue</p>
                    <p className="text-2xl font-bold text-blue-600">${summary.totalRevenue.toFixed(2)}</p>
                </div>
                <div className="bg-white dark:bg-slate-800 rounded-lg p-4 border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-600 dark:text-slate-400">Deposits Collected</p>
                    <p className="text-2xl font-bold text-green-600">${summary.totalDeposits.toFixed(2)}</p>
                </div>
                <div className="bg-white dark:bg-slate-800 rounded-lg p-4 border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-600 dark:text-slate-400">Pending Fulfillment</p>
                    <p className="text-2xl font-bold text-orange-600">{summary.pending + summary.partialPaid + summary.paid + summary.stockArrived}</p>
                </div>
            </div>

            {/* Status Breakdown */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                <div className="bg-slate-50 dark:bg-slate-700/50 rounded p-3 border border-slate-200 dark:border-slate-600">
                    <p className="text-xs text-slate-600 dark:text-slate-400">Pending</p>
                    <p className="text-lg font-bold text-slate-900 dark:text-white">{summary.pending}</p>
                </div>
                <div className="bg-yellow-50 dark:bg-yellow-900/20 rounded p-3 border border-yellow-200 dark:border-yellow-800">
                    <p className="text-xs text-yellow-700 dark:text-yellow-300">Partially Paid</p>
                    <p className="text-lg font-bold text-yellow-900 dark:text-yellow-200">{summary.partialPaid}</p>
                </div>
                <div className="bg-blue-50 dark:bg-blue-900/20 rounded p-3 border border-blue-200 dark:border-blue-800">
                    <p className="text-xs text-blue-700 dark:text-blue-300">Paid</p>
                    <p className="text-lg font-bold text-blue-900 dark:text-blue-200">{summary.paid}</p>
                </div>
                <div className="bg-green-50 dark:bg-green-900/20 rounded p-3 border border-green-200 dark:border-green-800">
                    <p className="text-xs text-green-700 dark:text-green-300">Fulfilled</p>
                    <p className="text-lg font-bold text-green-900 dark:text-green-200">{summary.fulfilled}</p>
                </div>
            </div>

            {/* Search and Filter */}
            <div className="flex gap-4">
                <input
                    type="text"
                    placeholder="Search by ID or customer name..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="flex-1 px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
                <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                    <option value="all">All Status</option>
                    <option value="pending">Pending</option>
                    <option value="partial_paid">Partially Paid</option>
                    <option value="paid">Paid</option>
                    <option value="stock_arrived">Stock Arrived</option>
                    <option value="fulfilled">Fulfilled</option>
                    <option value="cancelled">Cancelled</option>
                </select>
            </div>

            {/* Pre-Orders Table */}
            <div className="overflow-x-auto">
                <table className="w-full text-sm">
                    <thead className="bg-slate-100 dark:bg-slate-700 border-b border-slate-200 dark:border-slate-600">
                        <tr>
                            <th className="px-4 py-2 text-left font-semibold text-slate-900 dark:text-white">ID</th>
                            <th className="px-4 py-2 text-left font-semibold text-slate-900 dark:text-white">Customer</th>
                            <th className="px-4 py-2 text-left font-semibold text-slate-900 dark:text-white">Items</th>
                            <th className="px-4 py-2 text-right font-semibold text-slate-900 dark:text-white">Total</th>
                            <th className="px-4 py-2 text-right font-semibold text-slate-900 dark:text-white">Deposit Paid</th>
                            <th className="px-4 py-2 text-left font-semibold text-slate-900 dark:text-white">Status</th>
                            <th className="px-4 py-2 text-left font-semibold text-slate-900 dark:text-white">Expected Delivery</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredPreOrders.length === 0 ? (
                            <tr>
                                <td colSpan={7} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                                    No pre-orders found
                                </td>
                            </tr>
                        ) : (
                            filteredPreOrders.map(po => (
                                <tr key={po.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                    <td className="px-4 py-3 font-mono text-slate-900 dark:text-white">{po.id}</td>
                                    <td className="px-4 py-3">
                                        <div className="text-slate-900 dark:text-white font-medium">{po.customerName}</div>
                                        <div className="text-xs text-slate-500 dark:text-slate-400">{po.customerEmail || po.customerPhone}</div>
                                    </td>
                                    <td className="px-4 py-3 text-slate-900 dark:text-white">{po.items.length} items</td>
                                    <td className="px-4 py-3 text-right font-semibold text-slate-900 dark:text-white">${po.totalAmount.toFixed(2)}</td>
                                    <td className="px-4 py-3 text-right">
                                        <div className="text-green-600 font-semibold">${po.depositPaid.toFixed(2)}</div>
                                        <div className="text-xs text-slate-500 dark:text-slate-400">of ${po.depositRequired.toFixed(2)}</div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(po.status)}`}>
                                            {formatStatus(po.status)}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-slate-900 dark:text-white">
                                        {po.expectedDeliveryDate 
                                            ? new Date(po.expectedDeliveryDate).toLocaleDateString()
                                            : 'N/A'
                                        }
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

// Stock Recheck View Component
const StockRecheckView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { products, addInventoryLog, currentUser } = store;
    const [selectedBranchId, setSelectedBranchId] = useState<string>('');
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedProducts, setSelectedProducts] = useState<Record<string, boolean>>({});
    const [isRechecking, setIsRechecking] = useState(false);
    const [recheckResults, setRecheckResults] = useState<Record<string, { physical: number; system: number; variance: number; status: 'match' | 'shortage' | 'overage' }>>({});
    const [showResults, setShowResults] = useState(false);
    const [notes, setNotes] = useState('');
    
    // Filter products based on search term
    const filteredProducts = useMemo(() => {
        if (!searchTerm.trim()) return products;
        const term = searchTerm.toLowerCase();
        return products.filter(p => 
            p.name.toLowerCase().includes(term) || 
            p.brand.toLowerCase().includes(term) || 
            p.model.toLowerCase().includes(term) ||
            p.category.toLowerCase().includes(term) ||
            p.variants.some(v => 
                (v.sku && v.sku.toLowerCase().includes(term)) ||
                (v.barcode && v.barcode.toLowerCase().includes(term))
            )
        );
    }, [products, searchTerm]);
    
    // Toggle product selection
    const toggleProductSelection = (productId: string) => {
        setSelectedProducts(prev => ({
            ...prev,
            [productId]: !prev[productId]
        }));
    };
    
    // Toggle all products
    const toggleAllProducts = () => {
        const allSelected = Object.keys(selectedProducts).length === filteredProducts.length;
        const newSelection: Record<string, boolean> = {};
        if (!allSelected) {
            filteredProducts.forEach(p => {
                newSelection[p.id] = true;
            });
        }
        setSelectedProducts(newSelection);
    };
    
    // State to hold physical quantities entered by user
    const [physicalQuantities, setPhysicalQuantities] = useState<Record<string, number>>({});
    
    // Update physical quantity for a variant
    const updatePhysicalQuantity = (productId: string, variantId: string, quantity: number) => {
        const key = `${productId}-${variantId}`;
        setPhysicalQuantities(prev => ({
            ...prev,
            [key]: quantity
        }));
    };
    
    // Handle recheck submission
    const handleRecheck = async () => {
        if (Object.keys(selectedProducts).length === 0) {
            alert('Please select at least one product to recheck');
            return;
        }
        
        setIsRechecking(true);
        
        // Process recheck
        const results: Record<string, { physical: number; system: number; variance: number; status: 'match' | 'shortage' | 'overage' }> = {};
        
        // Keep track of products that need updating
        const productsToUpdate: Record<string, Product> = {};
        
        // Process each selected product
        for (const productId of Object.keys(selectedProducts)) {
            if (selectedProducts[productId]) {
                const product = products.find(p => p.id === productId);
                if (product) {
                    // Clone the product for potential updates
                    const updatedProduct = { ...product, variants: [...product.variants] };
                    let productChanged = false;
                    
                    for (let i = 0; i < updatedProduct.variants.length; i++) {
                        const variant = updatedProduct.variants[i];
                        const systemQty = variant.quantity || 0;
                        // Get physical quantity from user input or default to system quantity
                        const key = `${productId}-${variant.id}`;
                        const physicalQty = physicalQuantities[key] !== undefined ? physicalQuantities[key] : systemQty;
                        const variance = physicalQty - systemQty;
                        
                        results[key] = {
                            physical: physicalQty,
                            system: systemQty,
                            variance,
                            status: variance === 0 ? 'match' : variance > 0 ? 'overage' : 'shortage'
                        };
                        
                        // Update variant quantity if there's a discrepancy
                        if (variance !== 0) {
                            updatedProduct.variants[i] = { ...variant, quantity: physicalQty };
                            productChanged = true;
                            
                            // Add inventory log for discrepancies
                            await addInventoryLog({
                                productId,
                                variantId: variant.id,
                                branchId: selectedBranchId || 'main',
                                type: 'Adjustment',
                                quantityChange: variance,
                                notes: `Stock recheck adjustment. Physical: ${physicalQty}, System: ${systemQty}${notes ? `. Notes: ${notes}` : ''}`
                            });
                        }
                    }
                    
                    // If the product was changed, add it to the update list
                    if (productChanged) {
                        productsToUpdate[productId] = updatedProduct;
                    }
                }
            }
        }
        
        // Update all changed products
        for (const product of Object.values(productsToUpdate)) {
            await store.updateProduct(product);
        }
        
        setRecheckResults(results);
        setShowResults(true);
        setIsRechecking(false);
        
        // Show completion notification
        const discrepancyCount = Object.values(results).filter(r => r.variance !== 0).length;
        const updatedProductCount = Object.keys(productsToUpdate).length;
        alert(`Stock recheck completed for ${Object.keys(selectedProducts).filter(id => selectedProducts[id]).length} products. ${discrepancyCount} discrepancies found. ${updatedProductCount} products updated.`);
    };
    
    // Reset the recheck process
    const handleReset = () => {
        setSelectedProducts({});
        setRecheckResults({});
        setShowResults(false);
        setNotes('');
    };
    
    // Export results to CSV
    const exportToCSV = () => {
        if (Object.keys(recheckResults).length === 0) return;
        
        // Create CSV content
        let csvContent = "Product,Brand,Model,Variant,SKU,System Quantity,Physical Quantity,Variance,Status,Notes\n";
        
        Object.entries(recheckResults).forEach(([key, result]) => {
            const [productId, variantId] = key.split('-');
            const product = products.find(p => p.id === productId);
            const variant = product?.variants.find(v => v.id === variantId);
            
            const row = [
                product?.name || '',
                product?.brand || '',
                product?.model || '',
                variant?.name || '',
                variant?.sku || '',
                result.system,
                result.physical,
                result.variance,
                result.status,
                notes
            ].map(field => `"${String(field).replace(/"/g, '""')}"`).join(',');
            
            csvContent += row + '\n';
        });
        
        // Create download link
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `stock_recheck_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };
    
    // Get status badge class
    const getStatusClass = (status: 'match' | 'shortage' | 'overage') => {
        switch (status) {
            case 'match': return 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400';
            case 'shortage': return 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400';
            case 'overage': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-400';
            default: return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
        }
    };
    
    // Get variance text
    const getVarianceText = (variance: number) => {
        if (variance === 0) return 'Match';
        return variance > 0 ? `+${variance}` : `${variance}`;
    };
    
    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">Stock Recheck</h2>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">Verify physical stock quantities against system records</p>
                </div>
            </div>
            
            {!showResults ? (
                <>
                    {/* Filters and Controls */}
                    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div>
                                <label className="block text-sm font-medium mb-2">Search Products</label>
                                <input
                                    type="text"
                                    placeholder="Search by name, brand, model, SKU, or barcode..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="input-field w-full"
                                />
                            </div>
                            
                            <div>
                                <label className="block text-sm font-medium mb-2">Branch</label>
                                <select
                                    value={selectedBranchId}
                                    onChange={(e) => setSelectedBranchId(e.target.value)}
                                    className="input-field w-full"
                                >
                                    <option value="">All Branches</option>
                                    <option value="main">Main Branch</option>
                                    {/* Add other branches as needed */}
                                </select>
                            </div>
                            
                            <div className="flex items-end">
                                <button
                                    onClick={toggleAllProducts}
                                    className="btn btn-secondary w-full"
                                >
                                    {Object.keys(selectedProducts).length === filteredProducts.length && filteredProducts.length > 0 
                                        ? 'Deselect All' 
                                        : 'Select All'}
                                </button>
                            </div>
                        </div>
                        
                        <div className="mt-6">
                            <label className="block text-sm font-medium mb-2">Notes (Optional)</label>
                            <textarea
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder="Add any notes about this recheck..."
                                className="input-field w-full"
                                rows={2}
                            />
                        </div>
                    </div>
                    
                    {/* Product List */}
                    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="p-5 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center">
                            <div>
                                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                                    Products to Recheck
                                </h2>
                                <p className="text-sm text-slate-500 dark:text-slate-400">
                                    {filteredProducts.length} products found
                                    {Object.keys(selectedProducts).filter(id => selectedProducts[id]).length > 0 && 
                                     `, ${Object.keys(selectedProducts).filter(id => selectedProducts[id]).length} selected`}
                                </p>
                            </div>
                            <div className="flex gap-3">
                                <button
                                    onClick={handleReset}
                                    className="btn btn-secondary"
                                    disabled={isRechecking}
                                >
                                    Reset
                                </button>
                                <button
                                    onClick={handleRecheck}
                                    className="btn btn-primary flex items-center gap-2"
                                    disabled={isRechecking || Object.keys(selectedProducts).filter(id => selectedProducts[id]).length === 0}
                                >
                                    {isRechecking ? (
                                        <>
                                            <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                            </svg>
                                            Processing...
                                        </>
                                    ) : 'Start Recheck'}
                                </button>
                            </div>
                        </div>
                        
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-sm">
                                    <tr>
                                        <th className="p-4 w-12">
                                            <input
                                                type="checkbox"
                                                checked={Object.keys(selectedProducts).length > 0 && 
                                                       Object.keys(selectedProducts).length === filteredProducts.length}
                                                onChange={toggleAllProducts}
                                                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                            />
                                        </th>
                                        <th className="p-4">Product</th>
                                        <th className="p-4">Variant</th>
                                        <th className="p-4 text-right">System Qty</th>
                                        <th className="p-4 text-right">Physical Qty</th>
                                        <th className="p-4 text-right">Variance</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredProducts.length > 0 ? (
                                        filteredProducts.map(product => (
                                            product.variants.map((variant, idx) => (
                                                <tr key={`${product.id}-${variant.id}`} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                                    <td className="p-4">
                                                        <input
                                                            type="checkbox"
                                                            checked={!!selectedProducts[product.id]}
                                                            onChange={() => toggleProductSelection(product.id)}
                                                            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                                        />
                                                    </td>
                                                    <td className="p-4">
                                                        <div className="font-medium">{product.name}</div>
                                                        <div className="text-sm text-slate-500 dark:text-slate-400">
                                                            {product.brand} {product.model}
                                                        </div>
                                                    </td>
                                                    <td className="p-4">
                                                        <div>{variant.name}</div>
                                                        {variant.sku && (
                                                            <div className="text-sm text-slate-500 dark:text-slate-400">
                                                                SKU: {variant.sku}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="p-4 text-right">
                                                        <div className="font-medium">{variant.quantity || 0}</div>
                                                    </td>
                                                    <td className="p-4 text-right">
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            value={physicalQuantities[`${product.id}-${variant.id}`] !== undefined ? physicalQuantities[`${product.id}-${variant.id}`] : (variant.quantity || 0)}
                                                            onChange={(e) => updatePhysicalQuantity(product.id, variant.id, parseInt(e.target.value) || 0)}
                                                            className="input-field w-20 text-right"
                                                            disabled={!selectedProducts[product.id]}
                                                        />
                                                    </td>
                                                    <td className="p-4 text-right">
                                                        <div className="font-medium">-</div>
                                                    </td>
                                                </tr>
                                            ))
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan={6} className="p-8 text-center text-slate-500 dark:text-slate-400">
                                                No products found matching your search.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            ) : (
                /* Results View */
                <>
                    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="flex justify-between items-center">
                            <div>
                                <h2 className="text-xl font-bold text-slate-900 dark:text-white">Recheck Results</h2>
                                <p className="text-slate-500 dark:text-slate-400 mt-1">
                                    Completed by {currentUser?.name || 'Unknown'} on {new Date().toLocaleDateString()}
                                </p>
                            </div>
                            <div className="flex gap-3">
                                <button
                                    onClick={exportToCSV}
                                    className="btn btn-secondary"
                                >
                                    Export CSV
                                </button>
                                <button
                                    onClick={handleReset}
                                    className="btn btn-primary"
                                >
                                    New Recheck
                                </button>
                            </div>
                        </div>
                        
                        {notes && (
                            <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                                <h3 className="font-medium text-blue-800 dark:text-blue-200 mb-1">Notes</h3>
                                <p className="text-blue-700 dark:text-blue-300">{notes}</p>
                            </div>
                        )}
                    </div>
                    
                    {/* Results Summary */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                        <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Total Items</div>
                            <div className="text-2xl font-bold text-slate-900 dark:text-white">
                                {Object.keys(recheckResults).length}
                            </div>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Matches</div>
                            <div className="text-2xl font-bold text-slate-900 dark:text-white">
                                {Object.values(recheckResults).filter(r => r.status === 'match').length}
                            </div>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Shortages</div>
                            <div className="text-2xl font-bold text-red-600 dark:text-red-400">
                                {Object.values(recheckResults).filter(r => r.status === 'shortage').length}
                            </div>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Overages</div>
                            <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
                                {Object.values(recheckResults).filter(r => r.status === 'overage').length}
                            </div>
                        </div>
                    </div>
                    
                    {/* Detailed Results */}
                    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="p-5 border-b border-slate-200 dark:border-slate-700">
                            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                                Detailed Results
                            </h2>
                        </div>
                        
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 text-sm">
                                    <tr>
                                        <th className="p-4">Product</th>
                                        <th className="p-4">Variant</th>
                                        <th className="p-4 text-right">System Qty</th>
                                        <th className="p-4 text-right">Physical Qty</th>
                                        <th className="p-4 text-right">Variance</th>
                                        <th className="p-4 text-center">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {Object.entries(recheckResults).map(([key, result]) => {
                                        const [productId, variantId] = key.split('-');
                                        const product = products.find(p => p.id === productId);
                                        const variant = product?.variants.find(v => v.id === variantId);
                                        
                                        return (
                                            <tr key={key} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                                <td className="p-4">
                                                    <div className="font-medium">{product?.name || 'Unknown Product'}</div>
                                                    <div className="text-sm text-slate-500 dark:text-slate-400">
                                                        {product?.brand} {product?.model}
                                                    </div>
                                                </td>
                                                <td className="p-4">
                                                    <div>{variant?.name || 'Unknown Variant'}</div>
                                                    {variant?.sku && (
                                                        <div className="text-sm text-slate-500 dark:text-slate-400">
                                                            SKU: {variant.sku}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="p-4 text-right font-medium">{result.system}</td>
                                                <td className="p-4 text-right font-medium">{result.physical}</td>
                                                <td className="p-4 text-right font-medium">
                                                    <span className={result.variance === 0 ? '' : result.variance > 0 ? 'text-yellow-600 dark:text-yellow-400' : 'text-red-600 dark:text-red-400'}>
                                                        {getVarianceText(result.variance)}
                                                    </span>
                                                </td>
                                                <td className="p-4 text-center">
                                                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wide ${getStatusClass(result.status)}`}>
                                                        {result.status}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

export default Inventory;

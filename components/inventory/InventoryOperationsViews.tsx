import React, { useEffect, useMemo, useState } from 'react';
import type { AppStore, Product, ProductVariant, PurchaseOrderItem } from '../../types';
import CompactFilterBar, { CompactFilterField, CompactFilterInput, CompactFilterSelect } from '../CompactFilterBar';
import { formatCurrency as formatCurrencyNew, getCurrencyConfigFromSettings } from '../../utils/currencyFormatter';
import { parseFirebaseDate, formatFirebaseDate } from '../../utils/dateUtils';
import { Icon } from '../icons';
import UniversalLoader from '../UniversalLoader';

const toSafeDate = (value: unknown): Date | null => {
    if (!value) return null;
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
    if (typeof value === 'object' && value !== null && 'toDate' in (value as Record<string, unknown>)) {
        const converted = (value as { toDate: () => Date }).toDate();
        return Number.isNaN(converted.getTime()) ? null : converted;
    }
    const parsed = new Date(value as string | number);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
};

// Transfer History View Component
export const TransferHistoryView: React.FC<{ store: AppStore }> = ({ store }) => {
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
                    safeDate: toSafeDate(log.date),
                    productName: product?.name || 'Unknown Product',
                    variantName: variant ? `${variant.name} (${variant.sku || 'No SKU'})` : 'Unknown Variant',
                    branchName: branch?.name || 'Unknown Branch',
                    transferInfo,
                    transferDirection,
                    costPrice: variant?.costPrice || 0
                };
            })
            .sort((a, b) => (b.safeDate?.getTime() || 0) - (a.safeDate?.getTime() || 0));
    }, [inventoryLogs, products, branches, currentBranchId]);
    
    // Format currency
    const formatCurrency = (amount: number) => {
        return formatCurrencyNew(amount, getCurrencyConfigFromSettings(store.appSettings));
    };
    
    // Filter states
    const [searchTerm, setSearchTerm] = useState('');
    const [filterBranch, setFilterBranch] = useState('All');
    const clearFilters = () => {
        setSearchTerm('');
        setFilterBranch('All');
    };
    const activeFilterCount =
        (searchTerm.trim() ? 1 : 0) +
        (filterBranch !== 'All' ? 1 : 0);
    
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
            
            <CompactFilterBar
                title="Transfer Filters"
                subtitle="Use the shared compact filter layout for transfer history search and branch narrowing."
                onReset={clearFilters}
                resetLabel="Clear Filters"
                activeFilterCount={activeFilterCount}
                summary={(
                    <div className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-900/70 dark:text-slate-300">
                        {filteredLogs.length} transfers
                    </div>
                )}
            >
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <CompactFilterField label="Search">
                        <CompactFilterInput
                            type="text"
                            placeholder="Search product or location..."
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                        />
                    </CompactFilterField>
                    <CompactFilterField label="Branch">
                        <CompactFilterSelect
                            value={filterBranch}
                            onChange={e => setFilterBranch(e.target.value)}
                        >
                            <option value="All">All Branches</option>
                            {branches.map(branch => (
                                <option key={branch.id} value={branch.id}>{branch.name}</option>
                            ))}
                        </CompactFilterSelect>
                    </CompactFilterField>
                </div>
            </CompactFilterBar>
            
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
                                        {log.safeDate ? log.safeDate.toLocaleDateString() : 'N/A'}<br/>
                                        <span className="text-xs">{log.safeDate ? log.safeDate.toLocaleTimeString() : '-'}</span>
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
export const PurchaseOrdersView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { products, appSettings, addPurchaseOrder } = store;
    const purchaseOrders = store.purchaseOrders || [];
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
        return formatCurrencyNew(amount, getCurrencyConfigFromSettings(appSettings));
    };
    
    // Format date
    const formatDate = (date?: Date) => {
        const safeDate = toSafeDate(date);
        if (!safeDate) return 'N/A';
        return safeDate.toLocaleDateString();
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
                                    (toSafeDate(b.orderDate)?.getTime() || 0) - (toSafeDate(a.orderDate)?.getTime() || 0)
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
                    .sort((a, b) => parseFirebaseDate(a.date).getTime() - parseFirebaseDate(b.date).getTime());
                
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
                    const monthKey = `${parseFirebaseDate(sale.date).getFullYear()}-${parseFirebaseDate(sale.date).getMonth()}`;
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
        return formatCurrencyNew(amount, getCurrencyConfigFromSettings(appSettings));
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
export const PreOrderInventoryView: React.FC<{ store: AppStore }> = ({ store }) => {
    const preOrders = store.preOrders || [];
    const [filterStatus, setFilterStatus] = useState<string>('all');
    const [searchTerm, setSearchTerm] = useState('');

    const filteredPreOrders = preOrders.filter(po => {
        const matchesSearch = 
            po.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
            po.customerName.toLowerCase().includes(searchTerm.toLowerCase());
        
        const matchesStatus = filterStatus === 'all' || po.status === filterStatus;
        return matchesSearch && matchesStatus;
    });

    // Calculate pre-order summary
    const summary = {
        total: preOrders.length,
        pending: preOrders.filter(po => po.status === 'pending').length,
        confirmed: preOrders.filter(po => po.status === 'confirmed').length,
        partialPaid: preOrders.filter(po => po.status === 'partial_paid').length,
        paid: preOrders.filter(po => po.status === 'paid').length,
        stockArrived: preOrders.filter(po => po.status === 'stock_arrived').length,
        fulfilled: preOrders.filter(po => po.status === 'fulfilled').length,
        cancelled: preOrders.filter(po => po.status === 'cancelled').length,
        totalRevenue: preOrders
            .filter(po => po.status !== 'cancelled')
            .reduce((sum, po) => sum + po.totalAmount, 0),
        totalDeposits: preOrders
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
                                        {toSafeDate(po.expectedDeliveryDate)?.toLocaleDateString() || 'N/A'}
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
                                            <UniversalLoader size="xs" centered={false} label={null} className="shrink-0" />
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



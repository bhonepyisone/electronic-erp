import React, { useMemo, useState } from 'react';
import type { AppStore, Product, ProductVariant } from '../../types';
import CompactFilterBar, {
    CompactFilterField,
    CompactFilterInput,
    CompactFilterSelect
} from '../CompactFilterBar';
import { formatCurrency as formatCurrencyNew, getCurrencyConfigFromSettings } from '../../utils/currencyFormatter';
import { parseFirebaseDate, formatFirebaseDate } from '../../utils/dateUtils';

export const ExpirationMonitoringView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { products, appSettings } = store;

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
                if (!variant.expiryDate) return;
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
            });
        });

        return items.sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry);
    }, [products]);

    const expiredItems = expiringItems.filter(item => item.daysUntilExpiry < 0);
    const expiringSoonItems = expiringItems.filter(item => item.daysUntilExpiry >= 0 && item.daysUntilExpiry <= 30);
    const expiringLaterItems = expiringItems.filter(item => item.daysUntilExpiry > 30);

    const formatCurrency = (amount: number) => {
        const currencyConfig = getCurrencyConfigFromSettings(appSettings);
        return formatCurrencyNew(amount, currencyConfig);
    };

    const getExpirationStatusClass = (daysUntilExpiry: number) => {
        if (daysUntilExpiry < 0) return 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400';
        if (daysUntilExpiry <= 7) return 'bg-orange-100 text-orange-800 dark:bg-orange-900/20 dark:text-orange-400';
        if (daysUntilExpiry <= 30) return 'bg-amber-100 text-amber-800 dark:bg-amber-900/20 dark:text-amber-400';
        return 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400';
    };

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
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Expired Items</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{expiredItems.length}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">Expiring Soon (&lt;=30 days)</div>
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
                                expiringItems.map(item => (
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
                                        <td className="p-4 text-right">{formatCurrency(item.currentStock * item.variant.costPrice)}</td>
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
        </div>
    );
};

export const BatchTrackingView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { products, appSettings } = store;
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
                if (!variant.batchNumber) return;
                items.push({
                    product,
                    variant,
                    batchNumber: variant.batchNumber,
                    currentStock: (variant?.individualItems && variant?.availableItems ? variant.availableItems.length : variant.quantity),
                    expiryDate: variant.expiryDate
                });
            });
        });

        return items.sort((a, b) => a.product.name.localeCompare(b.product.name) || a.batchNumber.localeCompare(b.batchNumber));
    }, [products]);

    const formatCurrency = (amount: number) => formatCurrencyNew(amount, getCurrencyConfigFromSettings(appSettings));
    const getStockStatusClass = (currentStock: number) => currentStock === 0
        ? 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400'
        : currentStock <= 5
            ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/20 dark:text-amber-400'
            : 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400';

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
                                batchItems.map(item => (
                                    <tr key={`${item.product.id}-${item.variant.id}-${item.batchNumber}`} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                        <td className="p-4 font-medium">{item.product.name}</td>
                                        <td className="p-4">
                                            <div>{item.variant.name}</div>
                                            <div className="text-xs text-slate-500">{item.variant.sku || 'No SKU'}</div>
                                        </td>
                                        <td className="p-4 font-mono text-sm">{item.batchNumber}</td>
                                        <td className="p-4 text-center font-bold">{item.currentStock}</td>
                                        <td className="p-4 text-center">{item.expiryDate ? new Date(item.expiryDate).toLocaleDateString() : 'N/A'}</td>
                                        <td className="p-4 text-right">{formatCurrency(item.currentStock * item.variant.costPrice)}</td>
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
        </div>
    );
};

export const InventoryAgingView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { products, appSettings, currentBranchId } = store;
    const agingData = useMemo(() => {
        const items: {
            product: Product;
            variant: ProductVariant;
            currentStock: number;
            ageInDays: number;
            ageCategory: '0-30' | '31-60' | '61-90' | '91-180' | '181+';
            value: number;
        }[] = [];
        const today = new Date();

        products.forEach(product => {
            product.variants.forEach(variant => {
                const createdDate = product.createdAt ? new Date(product.createdAt) : new Date(product.id);
                const ageInDays = Math.ceil((today.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24));
                const ageCategory = ageInDays <= 30 ? '0-30' : ageInDays <= 60 ? '31-60' : ageInDays <= 90 ? '61-90' : ageInDays <= 180 ? '91-180' : '181+';
                const currentStock = currentBranchId === 'all'
                    ? (variant?.individualItems && variant?.availableItems ? variant.availableItems.length : variant.quantity)
                    : (variant.branchStock?.[currentBranchId] || 0);
                if (currentStock <= 0) return;
                items.push({ product, variant, currentStock, ageInDays, ageCategory, value: currentStock * variant.costPrice });
            });
        });

        return items.sort((a, b) => b.ageInDays - a.ageInDays);
    }, [products, currentBranchId]);

    const agingSummary = useMemo(() => {
        const summary: Record<string, { count: number; value: number }> = {
            '0-30': { count: 0, value: 0 },
            '31-60': { count: 0, value: 0 },
            '61-90': { count: 0, value: 0 },
            '91-180': { count: 0, value: 0 },
            '181+': { count: 0, value: 0 }
        };
        agingData.forEach(item => {
            summary[item.ageCategory].count += 1;
            summary[item.ageCategory].value += item.value;
        });
        return summary;
    }, [agingData]);

    const formatCurrency = (amount: number) => formatCurrencyNew(amount, getCurrencyConfigFromSettings(appSettings));

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                {Object.entries(agingSummary).map(([category, data]) => (
                    <div key={category} className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="text-sm text-slate-500 dark:text-slate-400 mb-1">{category} Days</div>
                        <div className="text-xl font-bold text-slate-900 dark:text-white">{data.count}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{formatCurrency(data.value)}</div>
                    </div>
                ))}
            </div>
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
                                agingData.map(item => (
                                    <tr key={`${item.product.id}-${item.variant.id}`} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                        <td className="p-4 font-medium">{item.product.name}</td>
                                        <td className="p-4">
                                            <div>{item.variant.name}</div>
                                            <div className="text-xs text-slate-500">{item.variant.sku || 'No SKU'}</div>
                                        </td>
                                        <td className="p-4 text-center">{item.currentStock}</td>
                                        <td className="p-4 text-center font-bold">{item.ageInDays}</td>
                                        <td className="p-4 text-center">{item.ageCategory} days</td>
                                        <td className="p-4 text-right">{formatCurrency(item.value)}</td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={6} className="p-8 text-center text-slate-500 dark:text-slate-400">No inventory items found.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export const AuditTrailView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { inventoryLogs, products, branches, currentBranchId } = store;
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState('All');
    const [filterBranch, setFilterBranch] = useState('All');

    const enrichedLogs = useMemo(() => {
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
                    variantName: variant ? `${variant.name} (${variant.sku || 'No SKU'})` : 'Unknown Variant',
                    variantSku: variant?.sku || '',
                    branchName: branch?.name || 'Unknown Branch',
                    userName: 'System',
                    costPrice: variant?.costPrice || 0
                };
            })
            .sort((a, b) => parseFirebaseDate(b.date).getTime() - parseFirebaseDate(a.date).getTime());
    }, [inventoryLogs, products, branches, currentBranchId]);

    const filteredLogs = useMemo(() => {
        return enrichedLogs.filter(log => {
            const matchesSearch = log.productName.toLowerCase().includes(searchTerm.toLowerCase())
                || log.variantSku.toLowerCase().includes(searchTerm.toLowerCase())
                || log.userName.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesType = filterType === 'All' || log.type === filterType;
            const matchesBranch = filterBranch === 'All' || log.branchId === filterBranch;
            return matchesSearch && matchesType && matchesBranch;
        });
    }, [enrichedLogs, searchTerm, filterType, filterBranch]);

    const activeFilterCount = (searchTerm.trim() ? 1 : 0) + (filterType !== 'All' ? 1 : 0) + (filterBranch !== 'All' ? 1 : 0);
    const formatCurrency = (amount: number) => formatCurrencyNew(amount, getCurrencyConfigFromSettings(store.appSettings));

    return (
        <div className="space-y-6">
            <CompactFilterBar
                title="Transaction Filters"
                subtitle="Use the shared compact filter layout for inventory transaction search, type, and branch."
                onReset={() => {
                    setSearchTerm('');
                    setFilterType('All');
                    setFilterBranch('All');
                }}
                resetLabel="Clear Filters"
                activeFilterCount={activeFilterCount}
                summary={<div className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-900/70 dark:text-slate-300">{filteredLogs.length} results</div>}
            >
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <CompactFilterField label="Search">
                        <CompactFilterInput type="text" placeholder="Search product, SKU, or user..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
                    </CompactFilterField>
                    <CompactFilterField label="Transaction Type">
                        <CompactFilterSelect value={filterType} onChange={e => setFilterType(e.target.value)}>
                            <option value="All">All Transaction Types</option>
                            <option value="Sale">Sale</option>
                            <option value="Return">Return</option>
                            <option value="Shipment">Shipment</option>
                            <option value="Adjustment">Adjustment</option>
                            <option value="Damage">Damage</option>
                        </CompactFilterSelect>
                    </CompactFilterField>
                    <CompactFilterField label="Branch">
                        <CompactFilterSelect value={filterBranch} onChange={e => setFilterBranch(e.target.value)}>
                            <option value="All">All Branches</option>
                            {branches.map(branch => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                        </CompactFilterSelect>
                    </CompactFilterField>
                </div>
            </CompactFilterBar>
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
                                    <td className="p-3 whitespace-nowrap text-slate-600 dark:text-slate-400">{formatFirebaseDate(log.date)}<br /><span className="text-xs">{parseFirebaseDate(log.date).toLocaleTimeString()}</span></td>
                                    <td className="p-3 font-medium">{log.productName}</td>
                                    <td className="p-3"><div>{log.variantName}</div><div className="text-xs text-slate-500">{log.category}</div></td>
                                    <td className="p-3 text-slate-600 dark:text-slate-400">{log.branchName}</td>
                                    <td className="p-3 text-slate-600 dark:text-slate-400">{log.userName}</td>
                                    <td className="p-3">{log.type}</td>
                                    <td className={`p-3 text-center font-bold ${log.quantityChange > 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>{log.quantityChange > 0 ? '+' : ''}{log.quantityChange}</td>
                                    <td className={`p-3 text-right ${log.quantityChange > 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>{formatCurrency(Math.abs(log.quantityChange * log.costPrice))}</td>
                                    <td className="p-3 text-slate-500 dark:text-slate-400 max-w-xs truncate">{log.notes || '-'}</td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={9} className="p-8 text-center text-slate-500 dark:text-slate-400">No audit trail records found matching your filters.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};


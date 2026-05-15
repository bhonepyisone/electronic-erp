import React, { useState, useEffect, useMemo, useRef } from 'react';
import type { AppStore, Product, ProductVariant, Marketplace } from '../types';
import { getEnabledMarketplaces, ensureMarketplacesExist } from '../services/firestore/marketplace.service';
import { executeRequest } from '../utils/marketplace/UniversalMarketplaceService';
import toast from 'react-hot-toast';

const getMarketplaceButtonStyle = (marketplace: Marketplace, active: boolean): React.CSSProperties => {
    if (!marketplace.color) {
        return {};
    }

    return active
        ? {
            color: marketplace.color,
            boxShadow: `inset 0 0 0 1px ${marketplace.color}33`
        }
        : {
            color: marketplace.color
        };
};

const StockControl: React.FC<{ store: AppStore }> = ({ store }) => {
    const { currentUser, products, appSettings, updateProduct } = store;
    const canAccessStockControl = currentUser?.role === 'super-admin' || currentUser?.role === 'admin';
    
    // State to hold marketplaces from Firestore
    const [marketplaces, setMarketplaces] = useState<Marketplace[]>([]);
    
    // ONE-TIME INITIALIZATION REF FOR MARKETPLACES
    const initializedRef = useRef(false);
    
    // Load marketplaces from Firestore on component mount - RUN ONLY ONCE
    useEffect(() => {
        if (initializedRef.current) return;
        initializedRef.current = true;
        
        const loadMarketplaces = async () => {
            try {
                // Ensure marketplaces collection exists with required data
                await ensureMarketplacesExist();
                
                // Load enabled marketplaces
                const loadedMarketplaces = await getEnabledMarketplaces();
                setMarketplaces(loadedMarketplaces);
                
                // Log for debugging - should only appear once
                console.log('📦 Loaded marketplaces count (ONCE):', loadedMarketplaces.length);
                console.log('📦 Loaded marketplace keys:', loadedMarketplaces.map(m => m.key));
            } catch (error) {
                console.error('Error loading marketplaces:', error);
            }
        };
        
        loadMarketplaces();
    }, []); // EMPTY DEPENDENCIES - RUN ONCE
    
    // Get enabled marketplaces from state and deduplicate by key
    const enabledMarketplaces = useMemo(() => {
        const seenKeys = new Set();
        return marketplaces.filter(m => m.enabled).filter(m => {
            if (seenKeys.has(m.key)) {
                return false;
            }
            seenKeys.add(m.key);
            return true;
        });
    }, [marketplaces]);

    // Initialize view with first marketplace if available
    const [view, setView] = useState<string>(() => {
        return enabledMarketplaces.length > 0 ? enabledMarketplaces[0]?.key || '' : '';
    });

    useEffect(() => {
        if (enabledMarketplaces.length === 0) {
            if (view !== '') {
                setView('');
            }
            return;
        }

        const hasSelectedMarketplace = enabledMarketplaces.some((marketplace) => marketplace.key === view);
        if (!hasSelectedMarketplace) {
            setView(enabledMarketplaces[0].key);
        }
    }, [enabledMarketplaces, view]);

    if (!canAccessStockControl) {
        return (
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-12 text-center">
                <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-2">Access Restricted</h3>
                <p className="text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    Stock control and marketplace sync operations are limited to admin and super-admin accounts.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col justify-between items-start gap-4">
                <div className="w-full overflow-x-auto">
                    <div className="flex flex-nowrap items-center bg-slate-100 dark:bg-slate-800/50 p-1 rounded-xl border border-slate-200 dark:border-slate-700 min-w-max">
                        {enabledMarketplaces.map(marketplace => (
                            <button 
                                key={marketplace.key} 
                                onClick={() => setView(marketplace.key)} 
                                className={`flex items-center gap-2 px-3 py-2 text-sm font-semibold rounded-lg transition-all duration-200 whitespace-nowrap mr-2 ${
                                    view === marketplace.key 
                                    ? 'bg-white dark:bg-slate-700 shadow-sm ring-1 ring-black/5'
                                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-700/50'
                                }`}
                                style={getMarketplaceButtonStyle(marketplace, view === marketplace.key)}
                            >
                                <span
                                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                                    style={{ backgroundColor: marketplace.color || '#6366f1' }}
                                />
                               {marketplace.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            <div className="animate-fade-in">
                {view && <MarketplaceStockTab store={store} marketplace={view} marketplaces={marketplaces} />}
                {enabledMarketplaces.length === 0 && (
                    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-12 text-center">
                        <div className="mx-auto w-16 h-16 bg-slate-100 dark:bg-slate-700 rounded-full flex items-center justify-center mb-4">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                            </svg>
                        </div>
                        <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-2">No Marketplaces Enabled</h3>
                        <p className="text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                            No marketplaces are enabled in the registry. Enable marketplaces in the Settings page to see them here.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};

const MarketplaceStockTab: React.FC<{ store: AppStore, marketplace: string, marketplaces: Marketplace[] }> = ({ store, marketplace, marketplaces }) => {
    const { products, updateProduct, appSettings } = store;
    
    // Get marketplace details from registry
    const marketplaceDetails = marketplaces.find(m => m.key === marketplace);
    
    const [syncingItems, setSyncingItems] = useState<Record<string, boolean>>({});
    const [syncLogs, setSyncLogs] = useState<{ id: string; timestamp: Date; status: 'success' | 'error'; message: string }[]>([]);
    
    // Filter products that belong to this marketplace
    const marketplaceProducts = useMemo(() => {
        return products.filter(product => 
            product.marketplaceTargets && 
            Array.isArray(product.marketplaceTargets) && 
            product.marketplaceTargets.includes(marketplace)
        );
    }, [products, marketplace]);
    
    // Handle update to marketplace based on status
    const handleUpdateToMarketplace = async (product: Product, variant: ProductVariant) => {
        const itemKey = `${product.id}-${variant.id}`;
        if (syncingItems[itemKey]) return;
        
        setSyncingItems(prev => ({ ...prev, [itemKey]: true }));
        
        const currentStatus = getProductStatus(product);
        const logId = `sync-${Date.now()}`;
        const quantity = (variant.availableItems && Array.isArray(variant.availableItems)) ? variant.availableItems.length : variant.quantity;
        
        try {
            const result = await executeRequest(marketplace, 'updateStock', {
                productId: product.id,
                variantId: variant.id,
                sku: variant.sku,
                quantity,
                ecommercePrice: variant.ecommercePrice,
                salePrice: variant.salePrice,
            });
            
            const newStatus = result.success ? 'Updated' : 'Posted';
            
            // Update product's marketplace status
            const updatedMarketplaceStatus = {
                ...(product.marketplaceStatus || {}),
                [marketplace]: newStatus
            };
            
            const updatedProduct = {
                ...product,
                marketplaceStatus: updatedMarketplaceStatus
            };
            
            await updateProduct(updatedProduct);
            
            if (result.success) {
                setSyncLogs(prev => [{ id: logId, timestamp: new Date(), status: 'success', message: `Sync succeeded: ${product.name} on ${marketplace}` }, ...prev]);
                toast.success(`${product.name} synced to ${marketplace}`);
            } else {
                setSyncLogs(prev => [{ id: logId, timestamp: new Date(), status: 'error', message: `${marketplace}: ${result.error || 'Sync returned failure'}` }, ...prev]);
                toast.error(`Sync to ${marketplace} failed: ${result.error || 'Unknown error'}`);
            }
        } catch (error: any) {
            console.error(`Error updating ${marketplace}:`, error);
            setSyncLogs(prev => [{ id: logId, timestamp: new Date(), status: 'error', message: `${marketplace}: ${error?.message || 'Sync failed for ' + product.name}` }, ...prev]);
            toast.error(`Failed to update ${product.name} on ${marketplace}. Please try again.`);
        } finally {
            setSyncingItems(prev => ({ ...prev, [itemKey]: false }));
        }
    };
    
    // Get status for a product on this marketplace
    const getProductStatus = (product: Product) => {
        return product.marketplaceStatus?.[marketplace] || 'Not Posted';
    };
    
    // Get status display info (color and text)
    const getStatusDisplayInfo = (status: string) => {
        switch (status) {
            case 'Not Posted':
                return { color: 'bg-red-500', text: 'Not Posted', textColor: 'text-red-700 dark:text-red-400' };
            case 'Posted':
                return { color: 'bg-green-500', text: 'Posted', textColor: 'text-green-700 dark:text-green-400' };
            case 'Need Update':
                return { color: 'bg-orange-500', text: 'Need Update', textColor: 'text-orange-700 dark:text-orange-400' };
            case 'Updated':
                return { color: 'bg-blue-500', text: 'Updated', textColor: 'text-blue-700 dark:text-blue-400' };
            default:
                return { color: 'bg-gray-500', text: status, textColor: 'text-gray-700 dark:text-gray-400' };
        }
    };
    
    // Check if update is needed based on status
    const isUpdateNeeded = (status: string) => {
        return status === 'Need Update' || status === 'Not Posted';
    };
    
    // Check if update is disabled
    const isUpdateDisabled = (status: string) => {
        return status === 'Posted' || !isApiEnabled;
    };
    
    // Check if API connection is enabled
    const isApiEnabled = (appSettings.platformConnections[marketplace] as any)?.isEnabled;
    
    // Monitor product changes to detect when status should become "Need Update"
    useEffect(() => {
        const checkForUpdates = async () => {
            for (const product of marketplaceProducts) {
                const currentStatus = product.marketplaceStatus?.[marketplace] || 'Not Posted';
                
                // Skip if already marked as Need Update
                if (currentStatus === 'Need Update') continue;
                
                // Check if product is out of stock
                const isOutOfStock = product.variants.some(v => {
                    // Use individual item tracking if available
                    if (v.availableItems && Array.isArray(v.availableItems)) {
                        return v.availableItems.length === 0;
                    }
                    return v.quantity === 0;
                });
                
                if (isOutOfStock && currentStatus === 'Posted') {
                    // Product went out of stock while posted - needs update
                    const updatedMarketplaceStatus = {
                        ...(product.marketplaceStatus || {}),
                        [marketplace]: 'Need Update'
                    };
                    
                    const updatedProduct = {
                        ...product,
                        marketplaceStatus: updatedMarketplaceStatus
                    };
                    
                    await updateProduct(updatedProduct);
                    console.log(`Marked ${product.name} as Need Update (out of stock)`);
                }
                // Note: In a real implementation, you'd also monitor:
                // - Sales events that reduce stock
                // - Manual inventory adjustments
                // - Product data changes (title, price, description, etc.)
            }
        };
        
        checkForUpdates();
    }, [marketplaceProducts, marketplace, updateProduct]);
    
    return (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-700">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    {marketplaceDetails ? marketplaceDetails.label : marketplace} Products
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                    {marketplaceProducts.length} product{marketplaceProducts.length !== 1 ? 's' : ''} assigned to this marketplace
                </p>
            </div>
            
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 dark:bg-slate-700/50 border-b border-slate-200 dark:border-slate-700">
                        <tr>
                            <th className="p-4 font-bold text-slate-600 dark:text-slate-300">Product</th>
                            <th className="p-4 font-bold text-slate-600 dark:text-slate-300">Brand</th>
                            <th className="p-4 font-bold text-slate-600 dark:text-slate-300">SKU</th>
                            <th className="p-4 font-bold text-slate-600 dark:text-slate-300">Stock</th>
                            <th className="p-4 font-bold text-slate-600 dark:text-slate-300">E-commerce Price</th>
                            <th className="p-4 font-bold text-slate-600 dark:text-slate-300">Condition</th>
                            <th className="p-4 font-bold text-slate-600 dark:text-slate-300">Status</th>
                            <th className="p-4 font-bold text-slate-600 dark:text-slate-300">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                        {marketplaceProducts.map(product => (
                            <React.Fragment key={product.id}>
                                {product.variants.map(variant => (
                                    <tr key={`${product.id}-${variant.id}`} className="hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                        <td className="p-4">
                                            <div className="flex items-center gap-3">
                                                {product.images && product.images[0] ? (
                                                    <img 
                                                        src={product.images[0]} 
                                                        alt={product.name} 
                                                        className="w-12 h-12 object-contain bg-white border border-slate-200 dark:border-slate-600 rounded-lg"
                                                    />
                                                ) : (
                                                    <div className="w-12 h-12 bg-slate-100 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg flex items-center justify-center">
                                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                                        </svg>
                                                    </div>
                                                )}
                                                <div>
                                                    <div className="font-medium text-slate-900 dark:text-white">{product.name}</div>
                                                    <div className="text-xs text-slate-500 dark:text-slate-400">{variant.name}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-4 font-medium text-slate-900 dark:text-white">{product.brand || 'N/A'}</td>
                                        <td className="p-4 font-mono text-slate-600 dark:text-slate-400">{variant.sku || 'N/A'}</td>
                                        <td className="p-4 font-bold text-slate-900 dark:text-white">
                                            {variant.availableItems && Array.isArray(variant.availableItems) 
                                                ? variant.availableItems.length 
                                                : variant.quantity}
                                        </td>
                                        <td className="p-4 font-medium text-slate-900 dark:text-white">
                                            {variant.ecommercePrice ? `₱${variant.ecommercePrice.toFixed(2)}` : 
                                             variant.salePrice ? `₱${variant.salePrice.toFixed(2)}` : 'N/A'}
                                        </td>
                                        <td className="p-4">
                                            <span className="px-2 py-1 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-200">
                                                {product.condition || 'New'}
                                            </span>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex items-center gap-2">
                                                <div className={`w-3 h-3 rounded-full ${getStatusDisplayInfo(getProductStatus(product)).color}`}></div>
                                                <span className={`text-sm font-medium ${getStatusDisplayInfo(getProductStatus(product)).textColor}`}>
                                                    {getStatusDisplayInfo(getProductStatus(product)).text}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            <button
                                                onClick={() => handleUpdateToMarketplace(product, variant)}
                                                disabled={isUpdateDisabled(getProductStatus(product)) || syncingItems[`${product.id}-${variant.id}`]}
                                                className={`px-3 py-1.5 text-sm rounded-lg font-medium transition-colors inline-flex items-center gap-2 ${
                                                    isUpdateDisabled(getProductStatus(product)) || syncingItems[`${product.id}-${variant.id}`]
                                                        ? 'bg-slate-200 dark:bg-slate-700 text-slate-500 cursor-not-allowed'
                                                        : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                                                }`}
                                                title={getProductStatus(product) === 'Posted' ? 'No update needed' : ''}
                                            >
                                                {syncingItems[`${product.id}-${variant.id}`] ? (
                                                    <>
                                                        <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                                        </svg>
                                                        Syncing...
                                                    </>
                                                ) : (
                                                    getProductStatus(product) === 'Posted' ? 'Up to Date' : 'Update'
                                                )}
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </React.Fragment>
                        ))}
                    </tbody>
                </table>
            </div>
            
            {marketplaceProducts.length === 0 && (
                <div className="p-12 text-center">
                    <div className="mx-auto w-16 h-16 bg-slate-100 dark:bg-slate-700 rounded-full flex items-center justify-center mb-4">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                        </svg>
                    </div>
                    <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-2">No Products Assigned</h3>
                    <p className="text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                        No products are assigned to {marketplaceDetails ? marketplaceDetails.label : marketplace} yet. Assign products to this marketplace in the Product Profile.
                    </p>
                </div>
            )}

            {/* Sync History Log */}
            {syncLogs.length > 0 && (
                <div className="border-t border-slate-200 dark:border-slate-700">
                    <div className="p-4">
                        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Sync History</h3>
                        <div className="max-h-48 overflow-y-auto space-y-1">
                            {syncLogs.map(log => (
                                <div key={log.id} className="flex items-start gap-2 text-xs">
                                    <span className="text-slate-400 whitespace-nowrap font-mono">
                                        {log.timestamp.toLocaleTimeString()}
                                    </span>
                                    {log.status === 'success' ? (
                                        <svg className="w-3.5 h-3.5 mt-0.5 text-green-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                    ) : (
                                        <svg className="w-3.5 h-3.5 mt-0.5 text-red-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                                    )}
                                    <span className={log.status === 'success' ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}>
                                        {log.message}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StockControl;

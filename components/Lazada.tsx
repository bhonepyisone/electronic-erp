
import React, { useState, useMemo } from 'react';
import type { AppStore, LazadaSettings, LazadaOrder, Product, MarketplacePriceRule } from '../types';
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, AreaChart, Area, Line } from 'recharts';
import CompactTabs from './CompactTabs';
import { Icon } from './icons';

const Lazada: React.FC<{ store: AppStore; target?: string }> = ({ store, target }) => {
    const { lazadaSettings, updateLazadaSettings, lazadaOrders, syncLazadaOrders, shipLazadaOrder, products, productCategories, appSettings, syncProductMarketingToLazada } = store;
    const [activeTab, setActiveTab] = useState<'dashboard' | 'orders' | 'products' | 'finance' | 'settings'>('dashboard');

    const displayProducts = useMemo(() => {
        if (!target) return products;
        return products.filter(p => p.marketplaceTargets?.includes(target));
    }, [products, target]);

    if (!lazadaSettings.isConnected && activeTab !== 'settings') {
        return (
            <div className="h-full flex flex-col items-center justify-center p-8 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="bg-gradient-to-br from-blue-100 to-cyan-50 dark:from-blue-900/20 dark:to-cyan-900/10 p-8 rounded-full mb-6 ring-8 ring-blue-50 dark:ring-blue-900/5">
                    <Icon name="lazada" className="h-24 w-24 text-blue-600 dark:text-blue-400" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-3">Connect to Lazada</h2>
                <p className="text-slate-500 dark:text-slate-400 max-w-lg text-center text-lg mb-10 leading-relaxed">
                    Link your Lazada Seller Center to synchronize inventory, process orders, and view financial statements seamlessly.
                </p>
                <div className="flex flex-col sm:flex-row gap-4 w-full max-w-md">
                    <button onClick={() => setActiveTab('settings')} className="flex-1 btn btn-primary bg-blue-600 hover:bg-blue-700 border-transparent text-white text-lg py-3 shadow-blue-200 dark:shadow-none shadow-lg">
                        Connect Store
                    </button>
                    <button onClick={() => updateLazadaSettings({ isConnected: true })} className="flex-1 btn btn-secondary text-lg py-3">
                        Enter Demo Mode
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-8">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 border-b border-slate-200 dark:border-slate-700 pb-6 w-full">
                <div className="w-full sm:w-auto">
                    <CompactTabs 
                        tabs={([
                            { id: 'dashboard', label: 'Dashboard' },
                            { id: 'orders', label: 'Orders' },
                            { id: 'products', label: 'Products' },
                            { id: 'finance', label: 'Finance' },
                            { id: 'settings', label: 'Settings' }
                        ])}
                        activeTab={activeTab}
                        onTabChange={setActiveTab}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 max-w-full"
                    />
                </div>
            </div>

            <div className="animate-fade-in">
                {activeTab === 'dashboard' && <LazadaDashboard orders={lazadaOrders} currency={appSettings.financials.currencySymbol} />}
                {activeTab === 'orders' && <LazadaOrdersView orders={lazadaOrders} syncOrders={syncLazadaOrders} shipLazadaOrder={shipLazadaOrder} currency={appSettings.financials.currencySymbol} />}
                {activeTab === 'products' && <LazadaProductsView products={displayProducts} erpCategories={productCategories} settings={lazadaSettings} currency={appSettings.financials.currencySymbol} onUpdateSettings={updateLazadaSettings} syncProductMarketingToLazada={syncProductMarketingToLazada} />}
                {activeTab === 'finance' && <LazadaFinanceView currency={appSettings.financials.currencySymbol} />}
                {activeTab === 'settings' && <LazadaSettingsView settings={lazadaSettings} onSave={updateLazadaSettings} currency={appSettings.financials.currencySymbol} />}
            </div>
        </div>
    );
};

// ... (Rest of Lazada implementation components)
const LazadaDashboard: React.FC<{ orders: LazadaOrder[], currency: string }> = ({ orders, currency }) => {
    // ... same logic
    const totalRevenue = orders.reduce((sum, o) => sum + o.price, 0);
    
    const performanceData = [
        { date: 'Mon', revenue: 3500, visitors: 120 },
        { date: 'Tue', revenue: 4200, visitors: 150 },
        { date: 'Wed', revenue: 3800, visitors: 140 },
        { date: 'Thu', revenue: 5100, visitors: 180 },
        { date: 'Fri', revenue: 6200, visitors: 220 },
        { date: 'Sat', revenue: 7500, visitors: 250 },
        { date: 'Sun', revenue: 7100, visitors: 230 },
    ];

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="bg-gradient-to-br from-blue-600 to-indigo-600 text-white p-6 rounded-2xl shadow-lg shadow-blue-200 dark:shadow-none relative overflow-hidden">
                    <div className="relative z-10">
                        <p className="text-blue-100 text-sm font-medium mb-1">Total Revenue</p>
                        <p className="text-3xl font-bold">{currency}{totalRevenue.toLocaleString()}</p>
                        <p className="text-xs text-blue-200 mt-4 bg-white/20 w-fit px-2 py-1 rounded">All Time</p>
                    </div>
                    <div className="absolute -right-6 -bottom-6 opacity-20">
                        <ChartBarIcon className="h-32 w-32 text-white" />
                    </div>
                </div>
                <StatCard title="Visitors" value="1,290" change="↑ 5.2%" isPositive={true} />
                <StatCard title="Conversion Rate" value="3.8%" change="↓ 0.4%" isPositive={false} />
                <StatCard title="Revenue per Buyer" value={`${currency}760`} change="↑ 2.1%" isPositive={true} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="flex justify-between items-center mb-6">
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Business Advisor</h2>
                        <div className="flex gap-2">
                            <span className="flex items-center gap-1 text-xs text-blue-600 font-medium"><div className="w-2 h-2 rounded-full bg-blue-600"></div> Revenue</span>
                            <span className="flex items-center gap-1 text-xs text-emerald-500 font-medium"><div className="w-2 h-2 rounded-full bg-emerald-500"></div> Visitors</span>
                        </div>
                    </div>
                    <div className="h-80">
                        <ResponsiveContainer width="100%" height={288}>
                            <AreaChart data={performanceData}>
                                <defs>
                                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.1}/>
                                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(128,128,128,0.1)" />
                                <XAxis dataKey="date" tick={{fontSize: 12, fill: '#94a3b8'}} axisLine={false} tickLine={false} dy={10} />
                                <YAxis yAxisId="left" tick={{fontSize: 12, fill: '#94a3b8'}} axisLine={false} tickLine={false} />
                                <YAxis yAxisId="right" orientation="right" hide />
                                <Tooltip 
                                    contentStyle={{ backgroundColor: 'rgba(30, 41, 59, 0.9)', border: 'none', borderRadius: '8px', color: 'white' }}
                                    labelStyle={{ color: '#cbd5e1' }}
                                />
                                <Area yAxisId="left" type="monotone" dataKey="revenue" stroke="#2563eb" strokeWidth={3} fill="url(#colorRevenue)" />
                                <Line yAxisId="right" type="monotone" dataKey="visitors" stroke="#10b981" strokeWidth={2} dot={false} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <h2 className="text-lg font-bold mb-6 text-slate-900 dark:text-white">Store Health</h2>
                    <div className="space-y-6">
                        <HealthBar label="Ship On Time Rate" value={98} color="bg-green-500" displayValue="98%" />
                        <HealthBar label="Cancellation Rate" value={2} color="bg-blue-500" displayValue="0.5%" />
                        <HealthBar label="Return Rate" value={5} color="bg-red-500" displayValue="1.2%" />
                        <HealthBar label="Positive Seller Rating" value={96} color="bg-yellow-500" displayValue="4.8/5.0" />
                    </div>
                    <div className="mt-8 p-4 bg-blue-50 dark:bg-blue-900/10 rounded-xl border border-blue-100 dark:border-blue-900/30">
                        <p className="text-sm text-blue-800 dark:text-blue-300 font-medium">Keep it up!</p>
                        <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">Your metrics qualify for the Preferred Seller program.</p>
                    </div>
                </div>
            </div>
        </div>
    )
}

const StatCard: React.FC<{ title: string, value: string, change: string, isPositive: boolean }> = ({ title, value, change, isPositive }) => (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
        <p className="text-slate-500 text-sm font-medium mb-1">{title}</p>
        <div className="flex justify-between items-end">
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{value}</p>
            <span className={`text-xs font-bold px-2 py-1 rounded-full ${isPositive ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'}`}>
                {change}
            </span>
        </div>
    </div>
);

const HealthBar: React.FC<{ label: string, value: number, color: string, displayValue: string }> = ({ label, value, color, displayValue }) => (
    <div>
        <div className="flex justify-between mb-2">
            <span className="text-sm text-slate-600 dark:text-slate-400 font-medium">{label}</span>
            <span className="text-sm font-bold text-slate-800 dark:text-slate-200">{displayValue}</span>
        </div>
        <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-2.5 overflow-hidden">
            <div className={`h-2.5 rounded-full ${color}`} style={{ width: `${value}%` }}></div>
        </div>
    </div>
);

const LazadaOrdersView: React.FC<{ orders: LazadaOrder[], syncOrders: () => void, shipLazadaOrder: (id: string, tracking: string) => void, currency: string }> = ({ orders, syncOrders, shipLazadaOrder, currency }) => {
    const [filter, setFilter] = useState<'all' | 'pending' | 'ready_to_ship' | 'shipped' | 'delivered'>('all');
    const filteredOrders = orders.filter(o => filter === 'all' || o.status === filter);

    const generateTrackingNumber = () => {
        return `LZD${Date.now().toString().slice(-7)}MY`;
    };

    const handleShip = (id: string) => {
        const tracking = generateTrackingNumber();
        if(confirm(`Set Order ${id} to Ready to Ship? Tracking: ${tracking}`)) {
            shipLazadaOrder(id, tracking);
        }
    }

    return (
        <div className="space-y-6">
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-wrap justify-between items-center gap-4">
                <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
                    {['all', 'pending', 'ready_to_ship', 'shipped', 'delivered'].map(status => (
                        <button key={status} onClick={() => setFilter(status as any)} className={`px-4 py-1.5 rounded-full text-xs font-bold uppercase transition-all ${filter === status ? 'bg-blue-600 text-white shadow-lg shadow-blue-200 dark:shadow-none' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'}`}>
                            {status.replace(/_/g, ' ')}
                        </button>
                    ))}
                </div>
                <button onClick={syncOrders} className="btn btn-secondary btn-sm flex items-center gap-2 hover:text-blue-600"><RefreshIcon /> Sync Orders</button>
            </div>
            
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 uppercase text-xs tracking-wider">
                            <tr><th className="p-4">Order ID</th><th className="p-4">Customer</th><th className="p-4">Items</th><th className="p-4">Total</th><th className="p-4">Status</th><th className="p-4 text-right">Actions</th></tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                            {filteredOrders.map(order => (
                                <tr key={order.orderId} className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors">
                                    <td className="p-4">
                                        <div className="font-mono font-medium text-blue-600 dark:text-blue-400">{order.orderId}</div>
                                        <div className="text-xs text-slate-500 mt-1">{new Date(order.createdAt).toLocaleDateString()}</div>
                                    </td>
                                    <td className="p-4 font-medium text-slate-800 dark:text-white">{order.customerName}</td>
                                    <td className="p-4">
                                        {order.items.map(item => (
                                            <div key={item.orderItemId} className="text-xs mb-1 last:mb-0 text-slate-600 dark:text-slate-300">
                                                {item.name} <span className="text-slate-400">x1</span>
                                            </div>
                                        ))}
                                    </td>
                                    <td className="p-4 font-bold text-slate-900 dark:text-white">{currency}{order.price.toFixed(2)}</td>
                                    <td className="p-4">
                                        <span className={`text-[10px] font-bold uppercase px-2.5 py-1 rounded-full ${
                                            order.status === 'delivered' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 
                                            order.status === 'ready_to_ship' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400' :
                                            'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400'
                                        }`}>
                                            {order.status.replace(/_/g, ' ')}
                                        </span>
                                    </td>
                                    <td className="p-4 text-right">
                                        {order.status === 'pending' && <button onClick={() => handleShip(order.orderId)} className="btn btn-primary btn-sm bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-100 dark:shadow-none">Ready to Ship</button>}
                                        {order.status === 'ready_to_ship' && <button onClick={() => {
                                                                    // Generate and print shipping label
                                                                    alert(`Generating shipping label for order ${order.orderId}...`);
                                                                    // In a real implementation, this would generate a label and trigger print
                                                                    window.print();
                                                                }} className="btn btn-secondary btn-sm text-xs">Print Label</button>}
                                    </td>
                                </tr>
                            ))}
                            {filteredOrders.length === 0 && <tr><td colSpan={6} className="p-12 text-center text-slate-500">No orders found matching current filter.</td></tr>}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

const LAZADA_CATEGORIES = [
    { id: '2001', name: 'Mobiles & Tablets' },
    { id: '2002', name: 'Laptops & Computers' },
    { id: '2003', name: 'Consumer Electronics' },
    { id: '2004', name: 'Cameras' },
    { id: '2005', name: 'Home Appliances' },
    { id: '2006', name: 'Accessories' },
    { id: '2007', name: 'Gaming' }
];

const LazadaProductsView: React.FC<{ products: Product[], erpCategories: string[], settings: LazadaSettings, currency: string, onUpdateSettings: (s: Partial<LazadaSettings>) => void, syncProductMarketingToLazada: (productId: string) => Promise<void> }> = ({ products, erpCategories, settings, currency, onUpdateSettings, syncProductMarketingToLazada }) => {
    const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set());
    const [isSyncing, setIsSyncing] = useState(false);
    const [priceOverrides, setPriceOverrides] = useState<Record<string, number>>({});

    // Map ERP categories to Lazada ID on change
    const handleCategoryMapChange = (erpCat: string, lazadaId: string) => {
        const newMapping = { ...settings.categoryMapping, [erpCat]: lazadaId };
        onUpdateSettings({ categoryMapping: newMapping });
    };

    const calculateLazadaPrice = (erpPrice: number) => {
        const { type, value, operation } = settings.priceRule;
        let price = erpPrice;
        if (type === 'percentage') {
            const amount = erpPrice * (value / 100);
            price = operation === 'increase' ? erpPrice + amount : erpPrice - amount;
        } else {
            price = operation === 'increase' ? erpPrice + value : erpPrice - value;
        }
        return Math.max(0, price);
    };

    const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.checked) {
            setSelectedProducts(new Set(products.map(p => p.id)));
        } else {
            setSelectedProducts(new Set());
        }
    };

    const handleSelectProduct = (id: string) => {
        const newSet = new Set(selectedProducts);
        if (newSet.has(id)) newSet.delete(id);
        else newSet.add(id);
        setSelectedProducts(newSet);
    };

    const handleSync = () => {
        if (selectedProducts.size === 0) return alert("Please select products to sync.");
        
        const unmappedProducts = products.filter(p => selectedProducts.has(p.id) && !settings.categoryMapping[p.category]);
        if (unmappedProducts.length > 0) {
            return alert(`Please map categories for: ${unmappedProducts.map(p => p.category).filter((v, i, a) => a.indexOf(v) === i).join(', ')}`);
        }

        setIsSyncing(true);
        setTimeout(() => {
            setIsSyncing(false);
            alert(`Successfully synced ${selectedProducts.size} products to Lazada!`);
            setSelectedProducts(new Set());
        }, 1500);
    }

    const handleSyncMarketingToLazada = async () => {
        if (selectedProducts.size === 0) return alert("Please select products to sync marketing content.");
        
        setIsSyncing(true);
        
        try {
            // Sync marketing content for each selected product
            for (const productId of Array.from(selectedProducts)) {
                await syncProductMarketingToLazada(productId);
            }
            
            alert(`Successfully synced marketing content for ${selectedProducts.size} products to Lazada!`);
            setSelectedProducts(new Set());
        } catch (error) {
            console.error('Marketing sync error:', error);
            alert('Failed to sync marketing content to Lazada. Please check the console for details.');
        } finally {
            setIsSyncing(false);
        }
    }

    return (
        <div className="space-y-6">
             <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                <div className="flex items-center gap-3 mb-6">
                    <div className="p-2 bg-slate-100 dark:bg-slate-700 rounded-lg">
                        <ChartBarIcon className="h-5 w-5 text-slate-600" />
                    </div>
                    <div>
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Category Mapping</h2>
                        <p className="text-sm text-slate-500">Map your internal ERP categories to Lazada's structure.</p>
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {erpCategories.map(cat => (
                        <div key={cat} className="flex flex-col gap-1.5">
                            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">{cat}</label>
                            <select 
                                value={settings.categoryMapping[cat] || ''} 
                                onChange={(e) => handleCategoryMapChange(cat, e.target.value)}
                                className="input-field bg-slate-50 dark:bg-slate-900/50 border-slate-300 dark:border-slate-600 focus:ring-blue-500"
                            >
                                <option value="">-- Select Lazada Category --</option>
                                {LAZADA_CATEGORIES.map(lc => (
                                    <option key={lc.id} value={lc.id}>{lc.name}</option>
                                ))}
                            </select>
                        </div>
                    ))}
                </div>
            </div>

             <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-wrap justify-between items-center gap-4 sticky top-0 z-20">
                <div className="flex items-center gap-6">
                    <label className="flex items-center gap-2 cursor-pointer group">
                        <input 
                            type="checkbox" 
                            checked={settings.autoSync} 
                            onChange={e => onUpdateSettings({ autoSync: e.target.checked })} 
                            className="form-checkbox h-5 w-5 text-blue-600 rounded focus:ring-blue-500" 
                        />
                        <div className="flex flex-col">
                            <span className="font-medium text-slate-700 dark:text-slate-300 group-hover:text-blue-600 transition-colors">Auto Sync Inventory</span>
                            <span className="text-[10px] text-slate-400">Background</span>
                        </div>
                    </label>
                </div>
                <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-slate-500">{selectedProducts.size} selected</span>
                    <button 
                        onClick={handleSyncMarketingToLazada} 
                        disabled={isSyncing || selectedProducts.size === 0}
                        className="btn btn-secondary bg-purple-600 hover:bg-purple-700 text-white disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-purple-200 dark:shadow-none"
                    >
                        {isSyncing ? 'Syncing...' : 'Sync Marketing'}
                    </button>
                    <button 
                        onClick={handleSync} 
                        disabled={isSyncing || selectedProducts.size === 0}
                        className="btn btn-primary bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-blue-200 dark:shadow-none"
                    >
                        {isSyncing ? 'Syncing...' : 'Push to Lazada'}
                    </button>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 uppercase text-xs tracking-wider">
                            <tr>
                                <th className="p-4 w-10"><input type="checkbox" className="form-checkbox text-blue-600 rounded focus:ring-blue-500" onChange={handleSelectAll} checked={products.length > 0 && selectedProducts.size === products.length} /></th>
                                <th className="p-4">Product</th>
                                <th className="p-4">Category Map</th>
                                <th className="p-4 text-right">ERP Price</th>
                                <th className="p-4 text-right">Lazada Price</th>
                                <th className="p-4 text-center">Stock</th>
                                <th className="p-4">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                            {products.map(p => {
                                const mappedId = settings.categoryMapping[p.category];
                                const mappedName = LAZADA_CATEGORIES.find(lc => lc.id === mappedId)?.name;
                                const erpPrice = p.variants[0]?.salePrice || 0;
                                const calculatedPrice = calculateLazadaPrice(erpPrice);
                                const finalPrice = priceOverrides[p.id] ?? calculatedPrice;
                                const totalStock = p.variants.reduce((acc, v) => acc + v.quantity, 0);

                                return (
                                    <tr key={p.id} className={`group hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors ${selectedProducts.has(p.id) ? 'bg-blue-50 dark:bg-blue-900/10' : ''}`}>
                                        <td className="p-4"><input type="checkbox" className="form-checkbox text-blue-600 rounded focus:ring-blue-500" checked={selectedProducts.has(p.id)} onChange={() => handleSelectProduct(p.id)} /></td>
                                        <td className="p-4 font-medium text-slate-900 dark:text-white">
                                            {p.name}
                                            <div className="text-xs text-slate-500 mt-0.5">{p.variants[0]?.sku || '-'}</div>
                                        </td>
                                        <td className="p-4">
                                            {mappedName ? (
                                                <span className="text-green-600 font-medium flex items-center gap-1 text-xs bg-green-50 dark:bg-green-900/20 px-2 py-1 rounded-md w-fit"><CheckCircleIcon className="h-3 w-3"/> {mappedName}</span>
                                            ) : (
                                                <span className="text-red-500 text-xs italic bg-red-50 dark:bg-red-900/20 px-2 py-1 rounded-md">Unmapped</span>
                                            )}
                                        </td>
                                        <td className="p-4 text-right font-mono text-slate-500">{currency}{erpPrice.toFixed(2)}</td>
                                        <td className="p-4 text-right">
                                            <div className="flex items-center justify-end gap-1">
                                                <span className="text-slate-400 text-xs">{currency}</span>
                                                <input 
                                                    type="number" 
                                                    value={finalPrice} 
                                                    onChange={(e) => setPriceOverrides(prev => ({...prev, [p.id]: parseFloat(e.target.value)}))}
                                                    className="w-20 text-right bg-transparent border-b border-slate-300 dark:border-slate-600 focus:border-blue-500 outline-none font-bold text-slate-900 dark:text-white p-0.5"
                                                />
                                            </div>
                                        </td>
                                        <td className="p-4 text-center font-mono">{totalStock}</td>
                                        <td className="p-4">
                                            {settings.autoSync ? (
                                                <span className="text-green-600 font-bold text-[10px] uppercase flex items-center gap-1">
                                                    <CheckCircleIcon className="h-3 w-3"/> Synced
                                                </span>
                                            ) : (
                                                <span className="text-slate-400 text-xs italic">Draft</span>
                                            )}
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}

const LazadaFinanceView: React.FC<{ currency: string }> = ({ currency }) => {
    const data = [
        { name: 'Mon', income: 400 }, { name: 'Tue', income: 300 }, { name: 'Wed', income: 550 },
        { name: 'Thu', income: 450 }, { name: 'Fri', income: 600 }, { name: 'Sat', income: 800 }, { name: 'Sun', income: 700 },
    ];

    const handleDownload = () => alert("Downloading financial statement...");

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h2 className="text-lg font-bold mb-6 text-slate-900 dark:text-white">Income Analysis</h2>
                <div className="h-72">
                    <ResponsiveContainer width="100%" height={288}>
                        <BarChart data={data}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(128,128,128,0.1)" />
                            <XAxis dataKey="name" tick={{fontSize: 12, fill: '#94a3b8'}} axisLine={false} tickLine={false} />
                            <YAxis tick={{fontSize: 12, fill: '#94a3b8'}} axisLine={false} tickLine={false} />
                            <Tooltip 
                                contentStyle={{borderRadius: '8px', border: 'none', backgroundColor: '#1e293b', color: '#fff'}} 
                                cursor={{fill: 'rgba(59, 130, 246, 0.1)'}}
                                formatter={(val: number) => `${currency}${val}`} 
                            />
                            <Bar dataKey="income" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={40} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
            <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col h-full">
                <h2 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Balance</h2>
                <div className="flex-1 space-y-6">
                    <div>
                        <p className="text-sm text-slate-500 mb-1">Pending Release</p>
                        <p className="text-2xl font-bold text-slate-900 dark:text-white">{currency}1,240.50</p>
                    </div>
                    <div className="pt-4 border-t dark:border-slate-700">
                        <div className="flex justify-between mb-2">
                            <span className="text-sm text-slate-500">Available to Withdraw</span>
                            <span className="text-sm font-bold text-green-600">{currency}4,500.00</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-sm text-slate-500">Fees (MTD)</span>
                            <span className="text-sm font-bold text-red-500">-{currency}120.00</span>
                        </div>
                    </div>
                </div>
                <button onClick={handleDownload} className="btn btn-secondary w-full mt-6 py-3">Statement Download</button>
            </div>
        </div>
    );
}

const LazadaSettingsView: React.FC<{ settings: LazadaSettings, onSave: (s: Partial<LazadaSettings>) => void, currency: string }> = ({ settings, onSave, currency }) => {
    // ... (Same implementation)
    const [form, setForm] = useState(settings);
    const [showSecret, setShowSecret] = useState(false);

    const handlePriceRuleChange = (field: keyof MarketplacePriceRule, value: any) => {
        setForm(prev => ({
            ...prev,
            priceRule: {
                ...prev.priceRule,
                [field]: value
            }
        }));
    };

    return (
         <div className="max-w-3xl mx-auto bg-white dark:bg-slate-800 p-8 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h2 className="text-xl font-bold mb-8 border-b dark:border-slate-700 pb-4">Lazada API Settings</h2>
            <div className="space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">App Key</label>
                        <input type="text" className="input-field w-full bg-slate-50 dark:bg-slate-900/50" value={form.appKey} onChange={e => setForm({...form, appKey: e.target.value})} />
                    </div>
                    <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">App Secret</label>
                        <div className="relative">
                            <input 
                                type={showSecret ? "text" : "password"}
                                className="input-field w-full bg-slate-50 dark:bg-slate-900/50 font-mono pr-10" 
                                value={form.appSecret} 
                                onChange={e => setForm({...form, appSecret: e.target.value})} 
                            />
                            <button
                                type="button"
                                onClick={() => setShowSecret(!showSecret)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600 focus:outline-none"
                            >
                                {showSecret ? (
                                    <Icon name="eye-off" size={20} />
                                ) : (
                                    <Icon name="eye" size={20} />
                                )}
                            </button>
                        </div>
                    </div>
                </div>
                <div>
                    <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Access Token</label>
                    <input type="text" className="input-field w-full bg-slate-50 dark:bg-slate-900/50 font-mono text-xs" value={form.accessToken} onChange={e => setForm({...form, accessToken: e.target.value})} />
                </div>

                <div className="p-6 bg-blue-50 dark:bg-blue-900/10 rounded-xl border border-blue-100 dark:border-blue-900/30">
                    <h3 className="font-bold text-blue-800 dark:text-blue-300 mb-4 flex items-center gap-2">
                        <ChartBarIcon className="h-5 w-5"/> Price Adjustment Rule
                    </h3>
                    <div className="flex flex-wrap gap-4 items-end">
                        <div className="flex-1 min-w-[150px]">
                            <label className="block text-xs font-semibold text-blue-700 dark:text-blue-400 uppercase mb-1">Operation</label>
                            <select 
                                value={form.priceRule.operation} 
                                onChange={e => handlePriceRuleChange('operation', e.target.value)}
                                className="input-field bg-white dark:bg-slate-800 border-blue-200 dark:border-blue-800"
                            >
                                <option value="increase">Increase by</option>
                                <option value="decrease">Decrease by</option>
                            </select>
                        </div>
                        <div className="w-32">
                            <label className="block text-xs font-semibold text-blue-700 dark:text-blue-400 uppercase mb-1">Value</label>
                            <input 
                                type="number" 
                                value={form.priceRule.value} 
                                onChange={e => handlePriceRuleChange('value', parseFloat(e.target.value))}
                                className="input-field bg-white dark:bg-slate-800 border-blue-200 dark:border-blue-800 font-bold"
                            />
                        </div>
                        <div className="flex-1 min-w-[150px]">
                            <label className="block text-xs font-semibold text-blue-700 dark:text-blue-400 uppercase mb-1">Type</label>
                            <select 
                                value={form.priceRule.type} 
                                onChange={e => handlePriceRuleChange('type', e.target.value)}
                                className="input-field bg-white dark:bg-slate-800 border-blue-200 dark:border-blue-800"
                            >
                                <option value="percentage">% (Percentage)</option>
                                <option value="fixed">{currency} (Fixed Amount)</option>
                            </select>
                        </div>
                    </div>
                    <p className="text-xs text-blue-600 dark:text-blue-400 mt-3 flex items-center gap-1">
                        <span className="font-bold">Example:</span> ERP {currency}100 → Lazada {currency}
                        {form.priceRule.type === 'percentage' 
                            ? (form.priceRule.operation === 'increase' ? 100 * (1 + form.priceRule.value/100) : 100 * (1 - form.priceRule.value/100)).toFixed(2)
                            : (form.priceRule.operation === 'increase' ? 100 + form.priceRule.value : 100 - form.priceRule.value).toFixed(2)
                        }
                    </p>
                </div>

                <div className="pt-6 flex justify-end gap-4 border-t dark:border-slate-700">
                    {settings.isConnected && <button onClick={() => onSave({isConnected: false})} className="btn btn-danger text-sm">Disconnect Store</button>}
                    <button onClick={() => onSave({...form, isConnected: true})} className="btn btn-primary bg-blue-600 hover:bg-blue-700 text-white px-8 shadow-lg shadow-blue-200 dark:shadow-none">Save & Authorize</button>
                </div>
            </div>
        </div>
    );
}

const RefreshIcon = () => <Icon name="refresh" size={16} />;
const CheckCircleIcon = ({className}: {className?:string}) => <Icon name="check-circle" className={className} />;
const ChartBarIcon = ({className}: {className?:string}) => <Icon name="chart-bar" className={className} />;

export default Lazada;

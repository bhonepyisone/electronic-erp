
import React, { useState } from 'react';
import type { AppStore, TikTokSettings, TikTokOrder, Product, MarketplacePriceRule } from '../types';
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, Legend } from 'recharts';
import CompactTabs from './CompactTabs';
import { Icon } from './icons';
import { getCurrencyConfigFromSettings } from '../utils/currencyFormatter';
import { useTikTokAnalytics } from '../hooks/useTikTokAnalytics';

const TikTok: React.FC<{ store: AppStore }> = ({ store }) => {
    const { tikTokSettings, updateTikTokSettings, tikTokOrders, syncTikTokOrders, shipTikTokOrder, products, productCategories, appSettings, syncProductMarketingToTikTok } = store;
    const [activeTab, setActiveTab] = useState<'dashboard' | 'orders' | 'products' | 'finance' | 'settings'>('dashboard');
    
    useTikTokAnalytics();

    if (!tikTokSettings.isConnected && activeTab !== 'settings') {
        return (
            <div className="h-full flex flex-col items-center justify-center p-8 bg-[var(--color-surface)] rounded-2xl shadow-sm border border-[var(--color-border)]">
                <div className="bg-black p-8 rounded-2xl mb-6 shadow-xl relative overflow-hidden group">
                    <TikTokLogo className="h-24 w-24 text-[var(--color-text)] z-10 relative" />
                    <div className="absolute inset-0 bg-gradient-to-tr from-[var(--color-primary)] to-[var(--color-secondary)] opacity-0 group-hover:opacity-20 transition-opacity duration-500"></div>
                </div>
                <h2 className="text-2xl font-bold text-[var(--color-text)] mb-3">TikTok Shop Integration</h2>
                <p className="text-[var(--color-text-secondary)] max-w-lg text-center text-lg mb-10 leading-relaxed">
                    Connect your TikTok Shop to synchronize products, manage orders, and track your social commerce performance directly.
                </p>
                <div className="flex flex-col sm:flex-row gap-4 w-full max-w-md">
                    <button onClick={() => setActiveTab('settings')} className="flex-1 btn bg-black hover:bg-slate-800 text-white text-lg py-3 shadow-lg hover:shadow-xl transition-all">
                        Connect Shop
                    </button>
                    <button onClick={() => updateTikTokSettings({ isConnected: true })} className="flex-1 btn btn-secondary text-lg py-3">
                        Demo Mode
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 border-b border-[var(--color-border)] pb-6 w-full">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-black rounded-lg">
                        <TikTokLogo className="h-6 w-6 text-white" />
                    </div>
                    <h2 className="text-xl font-bold text-[var(--color-text)]">TikTok Shop</h2>
                </div>
                <div className="w-full sm:w-auto overflow-hidden">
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
                        className="rounded-lg border border-[var(--color-border)] w-full"
                    />
                </div>
            </div>

            <div>
                {activeTab === 'dashboard' && <TikTokDashboard orders={tikTokOrders} currency={getCurrencyConfigFromSettings(appSettings).symbol} store={store} />}
                {activeTab === 'orders' && <TikTokOrdersView orders={tikTokOrders} syncOrders={syncTikTokOrders} shipOrder={shipTikTokOrder} currency={getCurrencyConfigFromSettings(appSettings).symbol} />}
                {activeTab === 'products' && <TikTokProductsView products={products} erpCategories={productCategories} settings={tikTokSettings} onUpdateSettings={updateTikTokSettings} currency={getCurrencyConfigFromSettings(appSettings).symbol} syncProductMarketingToTikTok={syncProductMarketingToTikTok} />}
                {activeTab === 'finance' && <TikTokFinanceView currency={getCurrencyConfigFromSettings(appSettings).symbol} />}
                {activeTab === 'settings' && <TikTokSettingsView settings={tikTokSettings} onSave={updateTikTokSettings} currency={getCurrencyConfigFromSettings(appSettings).symbol} />}
            </div>
        </div>
    );
};

// --- Sub-components ---

const TikTokDashboard: React.FC<{ store: any }> = ({ store }) => {
    // Extract necessary props from store
    const orders = store?.tikTokOrders || [];
    const currency = getCurrencyConfigFromSettings(store?.appSettings || { financials: { currencySymbol: '$', taxRate: 0 } }).symbol || '$';
    
    const today = new Date();
    today.setHours(0,0,0,0);
    
    const salesToday = orders
        .filter(o => o.createTime * 1000 >= today.getTime())
        .reduce((sum, o) => sum + o.totalAmount, 0);

    const toShipCount = orders.filter(o => o.orderStatus === 'AWAITING_SHIPMENT').length;
    
    // Use actual TikTok analytics data from store
    const chartData = store?.tikTokAnalyticsData || [];

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <DashboardCard title="GMV Today" value={`${currency}${salesToday?.toLocaleString() || '0'}`} icon={<ChartBarIcon className="h-6 w-6 text-[var(--color-button-text)"/>} color="bg-gradient-to-br from-[var(--color-text)] to-[var(--color-text-secondary)]" />
                <DashboardCard title="To Ship" value={toShipCount?.toString() || '0'} icon={<TruckIcon className="h-6 w-6 text-[var(--color-button-text)"/>} color="bg-gradient-to-br from-[var(--color-error)] to-red-600" />
                <DashboardCard title="Refunds" value={store.tikTokOrders?.filter(o => o.orderStatus === 'REFUNDED')?.length?.toString() || '0'} icon={<RefreshIcon className="h-6 w-6 text-[var(--color-button-text)"/>} color="bg-gradient-to-br from-[var(--color-success)] to-teal-500" />
                <DashboardCard title="Violations" value={store.tikTokOrders?.filter(o => o.violationStatus === 'VIOLATED')?.length?.toString() || '0'} icon={<ExclamationIcon className="h-6 w-6 text-[var(--color-button-text)"/>} color="bg-gradient-to-br from-slate-500 to-slate-600" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-[var(--color-surface)] p-6 rounded-2xl shadow-sm border border-[var(--color-border)]">
                    <h3 className="font-bold text-lg mb-6 text-[var(--color-text)]">Live Stream Revenue</h3>
                    <div className="h-72">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={chartData}>
                                <defs>
                                    <linearGradient id="colorTikTok" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#FE2C55" stopOpacity={0.1}/>
                                        <stop offset="95%" stopColor="#FE2C55" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(128,128,128,0.1)" />
                                <XAxis dataKey="name" tick={{fontSize: 12, fill: '#94a3b8'}} axisLine={false} tickLine={false} />
                                <YAxis tick={{fontSize: 12, fill: '#94a3b8'}} axisLine={false} tickLine={false} />
                                <Tooltip 
                                    contentStyle={{borderRadius: '8px', border: 'none', backgroundColor: '#1e293b', color: '#fff'}} 
                                    formatter={(val: number) => `${currency}${val}`}
                                />
                                <Area type="monotone" dataKey="sales" stroke="#FE2C55" strokeWidth={3} fill="url(#colorTikTok)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <h3 className="font-bold text-lg mb-6 text-slate-900 dark:text-white">Affiliate Performance</h3>
                    <div className="space-y-6">
                        <PerformanceBar label="Top Creator" value="Jane Doe" subValue="$1,200 Sales" percent={85} color="bg-[var(--color-error)]" />
                        <PerformanceBar label="Video Views" value="45.2K" subValue="+12% vs last week" percent={60} color="bg-[var(--color-success)]" />
                        <PerformanceBar label="Click-Through Rate" value="3.4%" subValue="Industry Avg: 2.1%" percent={75} color="bg-[var(--color-text)]" />
                    </div>
                </div>
            </div>
        </div>
    );
};

const DashboardCard: React.FC<{ title: string, value: string, icon: React.ReactNode, color: string }> = ({ title, value, icon, color }) => (
    <div className="bg-[var(--color-surface)] p-6 rounded-2xl shadow-sm border border-[var(--color-border)] relative overflow-hidden group">
        <div className={`absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity ${color} rounded-bl-full w-24 h-24 -mr-4 -mt-4`}></div>
        <div className="flex justify-between items-start relative z-10">
            <div>
                <p className="text-sm font-bold text-[var(--color-text-secondary)] uppercase tracking-wider">{title}</p>
                <p className="text-2xl font-extrabold text-[var(--color-text)] mt-1">{value}</p>
            </div>
            <div className={`p-3 rounded-xl shadow-lg ${color}`}>
                {icon}
            </div>
        </div>
    </div>
);

const PerformanceBar: React.FC<{ label: string, value: string, subValue: string, percent: number, color: string }> = ({ label, value, subValue, percent, color }) => (
    <div>
        <div className="flex justify-between mb-1">
            <span className="text-xs font-bold uppercase text-[var(--color-text-secondary)]">{label}</span>
            <span className="text-xs font-medium text-[var(--color-text)]">{value}</span>
        </div>
        <div className="w-full bg-[var(--color-surface)] rounded-full h-2 mb-1 overflow-hidden">
            <div className={`h-full rounded-full ${color}`} style={{ width: `${percent}%` }}></div>
        </div>
        <p className="text-[10px] text-[var(--color-text-secondary)]">{subValue}</p>
    </div>
);

const TikTokOrdersView: React.FC<{ orders: TikTokOrder[], syncOrders: () => void, shipOrder: (id: string, tracking: string) => void, currency: string }> = ({ orders, syncOrders, shipOrder, currency }) => {
    const [filter, setFilter] = useState('ALL');
    const [selectedOrders, setSelectedOrders] = useState<Set<string>>(new Set());

    const filteredOrders = orders.filter(o => filter === 'ALL' || o.orderStatus === filter);

    const generateTrackingNumber = () => {
        return `TTS${Date.now().toString().slice(-8)}`;
    };

    const handleShip = (id: string) => {
        const tracking = generateTrackingNumber();
        if (confirm(`Ship Order ${id}? Tracking: ${tracking}`)) {
            shipOrder(id, tracking);
        }
    };

    return (
        <div className="space-y-6">
            <div className="bg-[var(--color-surface)] p-4 rounded-xl shadow-sm border border-[var(--color-border)] flex flex-wrap justify-between items-center gap-4">
                <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
                    {['ALL', 'AWAITING_SHIPMENT', 'AWAITING_COLLECTION', 'IN_TRANSIT', 'DELIVERED', 'COMPLETED', 'CANCELLED'].map(status => (
                        <button 
                            key={status} 
                            onClick={() => setFilter(status)}
                            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap ${
                                filter === status 
                                ? 'bg-[var(--color-text)] text-[var(--color-button-text)] dark:bg-[var(--color-button-text)] dark:text-[var(--color-text)] shadow-lg' 
                                : 'bg-[var(--color-surface)] text-[var(--color-text)] dark:bg-[var(--color-text-secondary)] dark:text-[var(--color-text)] hover:bg-[var(--color-border)] dark:hover:bg-[var(--color-text)]'
                            }`}
                        >
                            {status.replace(/_/g, ' ')}
                        </button>
                    ))}
                </div>
                <button onClick={syncOrders} className="btn btn-secondary btn-sm flex gap-2 items-center"><RefreshIcon className="h-4 w-4"/> Sync</button>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-[var(--color-surface)] text-[var(--color-text-secondary)] uppercase text-xs tracking-wider">
                            <tr>
                                <th className="p-4 w-10"></th>
                                <th className="p-4">Order ID</th>
                                <th className="p-4">Product Info</th>
                                <th className="p-4 text-right">Amount</th>
                                <th className="p-4 text-center">Status</th>
                                <th className="p-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                            {filteredOrders.map(order => (
                                <tr key={order.orderId} className="hover:bg-[var(--color-surface)]">
                                    <td className="p-4"><input type="checkbox" className="form-checkbox text-black rounded border-slate-300" /></td>
                                    <td className="p-4">
                                        <div className="font-mono font-medium text-[var(--color-text)]">{order.orderId}</div>
                                        <div className="text-xs text-[var(--color-text-secondary)] mt-1">{new Date(order.createTime * 1000).toLocaleDateString()}</div>
                                        <div className="text-xs text-[#FE2C55] font-bold mt-1">{order.buyerName}</div>
                                    </td>
                                    <td className="p-4">
                                        {order.lineItems.map(item => (
                                            <div key={item.id} className="mb-1 text-xs">
                                                <span className="font-medium text-[var(--color-text)]">{item.productName}</span>
                                                <span className="text-[var(--color-text-secondary)] ml-1">x{item.quantity}</span>
                                            </div>
                                        ))}
                                    </td>
                                    <td className="p-4 text-right font-bold">{currency}{order.totalAmount.toFixed(2)}</td>
                                    <td className="p-4 text-center">
                                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                                            order.orderStatus === 'AWAITING_SHIPMENT' ? 'bg-[var(--color-error)]/10 text-[var(--color-error)]' :
                                            order.orderStatus === 'COMPLETED' ? 'bg-[var(--color-success)]/10 text-[var(--color-success)]' :
                                            'bg-[var(--color-surface)] text-[var(--color-text-secondary)]'
                                        }`}>
                                            {order.orderStatus.replace(/_/g, ' ')}
                                        </span>
                                    </td>
                                    <td className="p-4 text-right">
                                        {order.orderStatus === 'AWAITING_SHIPMENT' && (
                                            <button onClick={() => handleShip(order.orderId)} className="btn btn-primary btn-sm bg-black hover:bg-slate-800 text-white dark:bg-white dark:text-black dark:hover:bg-slate-200">Ship</button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {filteredOrders.length === 0 && <tr><td colSpan={6} className="p-12 text-center text-slate-500">No orders found.</td></tr>}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

const TIKTOK_CATEGORIES = [
    { id: '8001', name: 'Computers & Office' },
    { id: '8002', name: 'Phones & Electronics' },
    { id: '8003', name: 'Home Appliances' },
    { id: '8004', name: 'Gaming' },
    { id: '8005', name: 'Accessories' }
];

const TikTokProductsView: React.FC<{ 
    products: Product[], 
    erpCategories: string[], 
    settings: TikTokSettings, 
    onUpdateSettings: (s: Partial<TikTokSettings>) => void,
    currency: string,
    syncProductMarketingToTikTok: (productId: string) => Promise<void>
}> = ({ products, erpCategories, settings, onUpdateSettings, currency, syncProductMarketingToTikTok }) => {
    const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set());
    const [isSyncing, setIsSyncing] = useState(false);

    const handleCategoryMapChange = (erpCat: string, ttId: string) => {
        onUpdateSettings({ categoryMapping: { ...settings.categoryMapping, [erpCat]: ttId } });
    };

    const handleSync = () => {
        if (selectedProducts.size === 0) return alert("Select products first.");
        setIsSyncing(true);
        setTimeout(() => {
            setIsSyncing(false);
            alert(`Synced ${selectedProducts.size} products to TikTok Shop.`);
            setSelectedProducts(new Set());
        }, 1500);
    };

    const handleSyncMarketingToTikTok = async () => {
        if (selectedProducts.size === 0) return alert("Please select products to sync marketing content.");
        
        setIsSyncing(true);
        
        try {
            // Sync marketing content for each selected product
            for (const productId of Array.from(selectedProducts)) {
                await syncProductMarketingToTikTok(productId);
            }
            
            alert(`Successfully synced marketing content for ${selectedProducts.size} products to TikTok!`);
            setSelectedProducts(new Set());
        } catch (error) {
            console.error('Marketing sync error:', error);
            alert('Failed to sync marketing content to TikTok. Please check the console for details.');
        } finally {
            setIsSyncing(false);
        }
    };

    const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSelectedProducts(e.target.checked ? new Set(products.map(p => p.id)) : new Set());
    };

    return (
        <div className="space-y-6">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h3 className="font-bold text-lg mb-4 text-[var(--color-text)]">Category Mapping</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {erpCategories.map(cat => (
                        <div key={cat} className="flex flex-col gap-1.5">
                            <label className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider">{cat}</label>
                            <select 
                                value={settings.categoryMapping[cat] || ''} 
                                onChange={(e) => handleCategoryMapChange(cat, e.target.value)}
                                className="input-field bg-[var(--color-surface)]"
                            >
                                <option value="">-- TikTok Category --</option>
                                {TIKTOK_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                        </div>
                    ))}
                </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="p-4 border-b dark:border-slate-700 bg-slate-50 dark:bg-slate-900/30 flex justify-between items-center">
                    <h3 className="font-bold">Product Catalog</h3>
                    <div className="flex gap-2">
                        <button onClick={handleSyncMarketingToTikTok} disabled={isSyncing} className="btn btn-secondary btn-sm bg-purple-600 hover:bg-purple-700 border-transparent text-white">
                            {isSyncing ? 'Syncing...' : 'Sync Marketing'}
                        </button>
                        <button onClick={handleSync} disabled={isSyncing} className="btn btn-primary btn-sm bg-[#FE2C55] hover:bg-red-600 border-transparent text-white">
                            {isSyncing ? 'Syncing...' : 'Sync Selected'}
                        </button>
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 uppercase text-xs">
                            <tr>
                                <th className="p-4 w-10"><input type="checkbox" className="form-checkbox text-black rounded" onChange={handleSelectAll} checked={products.length > 0 && selectedProducts.size === products.length} /></th>
                                <th className="p-4">Product</th>
                                <th className="p-4">TikTok Category</th>
                                <th className="p-4 text-right">Base Price</th>
                                <th className="p-4 text-center">Stock</th>
                                <th className="p-4">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                            {products.map(p => {
                                const mappedId = settings.categoryMapping[p.category];
                                const mappedName = TIKTOK_CATEGORIES.find(c => c.id === mappedId)?.name;
                                return (
                                    <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                                        <td className="p-4"><input type="checkbox" className="form-checkbox text-black rounded" checked={selectedProducts.has(p.id)} onChange={() => {
                                            const s = new Set(selectedProducts);
                                            s.has(p.id) ? s.delete(p.id) : s.add(p.id);
                                            setSelectedProducts(s);
                                        }} /></td>
                                        <td className="p-4 font-medium">{p.name}</td>
                                        <td className="p-4">
                                            {mappedName ? <span className="text-green-600 text-xs font-bold px-2 py-1 bg-green-50 dark:bg-green-900/20 rounded">{mappedName}</span> : <span className="text-red-500 text-xs italic">Unmapped</span>}
                                        </td>
                                        <td className="p-4 text-right font-mono">{currency}{p.variants[0]?.salePrice.toFixed(2)}</td>
                                        <td className="p-4 text-center">{p.variants.reduce((a, v) => a + v.quantity, 0)}</td>
                                        <td className="p-4"><span className="text-slate-400 text-xs">Draft</span></td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

const TikTokFinanceView: React.FC<{ currency: string }> = ({ currency }) => {
    const data = [
        { name: 'Funds', value: 8500, fill: '#000000' },
        { name: 'Frozen', value: 1200, fill: '#94a3b8' },
    ];

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col justify-center items-center">
                <h3 className="text-lg font-bold mb-6 text-slate-900 dark:text-white">Account Balance</h3>
                <div className="relative">
                    <PieChart width={300} height={300}>
                        <Pie data={data} cx="50%" cy="50%" innerRadius={80} outerRadius={100} paddingAngle={5} dataKey="value">
                            {data.map((entry, index) => <Cell key={index} fill={entry.fill} />)}
                        </Pie>
                        <Tooltip formatter={(val: number) => `${currency}${val}`} />
                        <Legend verticalAlign="bottom" height={36} />
                    </PieChart>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pb-12">
                        <span className="text-xs text-slate-500 uppercase tracking-wider">Available</span>
                        <span className="text-3xl font-bold text-slate-900 dark:text-white">{currency}8,500</span>
                    </div>
                </div>
            </div>
            
            <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h3 className="text-lg font-bold mb-6 text-slate-900 dark:text-white">Withdrawal</h3>
                <div className="space-y-4">
                    <div className="p-4 bg-slate-50 dark:bg-slate-700/30 rounded-xl border border-slate-100 dark:border-slate-600">
                        <p className="text-sm text-slate-500 mb-1">Bank Account</p>
                        <p className="font-mono font-bold text-lg">**** 8829</p>
                    </div>
                    <div className="p-4 bg-slate-50 dark:bg-slate-700/30 rounded-xl border border-slate-100 dark:border-slate-600 flex justify-between items-center">
                        <span className="text-sm text-slate-500">Auto-Withdrawal</span>
                        <span className="text-green-600 font-bold text-sm">Enabled (Weekly)</span>
                    </div>
                    <button className="btn w-full bg-[#FE2C55] hover:bg-red-600 text-white py-3 font-bold shadow-lg shadow-red-200 dark:shadow-none">
                        Withdraw Now
                    </button>
                </div>
            </div>
        </div>
    );
};

const TikTokSettingsView: React.FC<{ settings: TikTokSettings, onSave: (s: Partial<TikTokSettings>) => void, currency: string }> = ({ settings, onSave, currency }) => {
    const [form, setForm] = useState(settings);
    const [showSecret, setShowSecret] = useState(false);

    const handlePriceRuleChange = (field: keyof MarketplacePriceRule, value: any) => {
        setForm(prev => ({ ...prev, priceRule: { ...prev.priceRule, [field]: value } }));
    };

    return (
        <div className="max-w-3xl mx-auto bg-white dark:bg-slate-800 p-8 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h2 className="text-xl font-bold mb-8 border-b dark:border-slate-700 pb-4">API Configuration</h2>
            <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">App Key</label>
                        <input type="text" className="input-field w-full" value={form.appKey} onChange={e => setForm({...form, appKey: e.target.value})} />
                    </div>
                    <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">App Secret</label>
                        <div className="relative">
                            <input type={showSecret ? "text" : "password"} className="input-field w-full pr-10" value={form.appSecret} onChange={e => setForm({...form, appSecret: e.target.value})} />
                            <button type="button" onClick={() => setShowSecret(!showSecret)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-black">
                                {showSecret ? 'Hide' : 'Show'}
                            </button>
                        </div>
                    </div>
                </div>
                <div>
                    <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Access Token</label>
                    <input type="text" className="input-field w-full font-mono text-xs" value={form.accessToken} onChange={e => setForm({...form, accessToken: e.target.value})} />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Shop ID</label>
                        <input type="text" className="input-field w-full" value={form.shopId} onChange={e => setForm({...form, shopId: e.target.value})} />
                    </div>
                    <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Shop Cipher</label>
                        <input type="text" className="input-field w-full" value={form.shopCipher} onChange={e => setForm({...form, shopCipher: e.target.value})} />
                    </div>
                </div>

                <div className="p-6 bg-slate-50 dark:bg-slate-700/30 rounded-xl border border-slate-200 dark:border-slate-600">
                    <h3 className="font-bold mb-4">Price Rule</h3>
                    <div className="flex flex-wrap gap-4 items-end">
                        <div className="flex-1 min-w-[120px]">
                            <select value={form.priceRule.operation} onChange={e => handlePriceRuleChange('operation', e.target.value)} className="input-field w-full">
                                <option value="increase">Increase by</option>
                                <option value="decrease">Decrease by</option>
                            </select>
                        </div>
                        <div className="w-24">
                            <input type="number" value={form.priceRule.value} onChange={e => handlePriceRuleChange('value', parseFloat(e.target.value))} className="input-field w-full" />
                        </div>
                        <div className="flex-1 min-w-[120px]">
                            <select value={form.priceRule.type} onChange={e => handlePriceRuleChange('type', e.target.value)} className="input-field w-full">
                                <option value="percentage">%</option>
                                <option value="fixed">{currency}</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div className="pt-6 flex justify-end gap-4 border-t dark:border-slate-700">
                    <button onClick={() => onSave({...form, isConnected: true})} className="btn bg-[var(--color-text)] hover:bg-[var(--color-text-secondary)] text-[var(--color-button-text)] px-8">Save Settings</button>
                </div>
            </div>
        </div>
    );
};

// Icons
const TikTokLogo = ({ className }: { className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
        <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-5.2 1.74 2.89 2.89 0 012.31-4.64 2.93 2.93 0 01.88.13V9.4a6.84 6.84 0 101 13.6 6.84 6.84 0 006.84-6.84V8.47a7.31 7.31 0 004.15 1.1v-3.3a3.91 3.91 0 01-2.76-.58z" />
    </svg>
);
const RefreshIcon = ({ className }: { className?: string }) => <Icon name="refresh" className={className} />;
const TruckIcon = ({ className }: { className?: string }) => <Icon name="truck" className={className} />;
const ChartBarIcon = ({ className }: { className?: string }) => <Icon name="chart-bar" className={className} />;
const ExclamationIcon = ({ className }: { className?: string }) => <Icon name="exclamation" className={className} />;

export default TikTok;

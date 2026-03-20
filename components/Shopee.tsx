
import React, { useState, useMemo } from 'react';
import type { AppStore, ShopeeSettings, ShopeeOrder, Product, MarketplacePriceRule } from '../types';
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import CompactTabs from './CompactTabs';
import { Icon } from './icons';
import { getCurrencyConfigFromSettings } from '../utils/currencyFormatter';

const Shopee: React.FC<{ store: AppStore; target?: string }> = ({ store, target }) => {
    const { shopeeSettings, updateShopeeSettings, shopeeOrders, syncShopeeOrders, shipShopeeOrder, products, productCategories, appSettings, syncProductMarketingToShopee } = store;
    const [activeTab, setActiveTab] = useState<'dashboard' | 'orders' | 'products' | 'finance' | 'settings'>('dashboard');

    // Filter products based on target (if provided)
    const displayProducts = useMemo(() => {
        if (!target) return products;
        return products.filter(p => p.marketplaceTargets?.includes(target));
    }, [products, target]);

    if (!shopeeSettings.isConnected && activeTab !== 'settings') {
        return (
            <div className="h-full flex flex-col items-center justify-center p-8 bg-[var(--color-surface)] rounded-2xl shadow-sm border border-[var(--color-border)]">
                <div className="bg-gradient-to-br from-orange-100 to-red-50 dark:from-orange-900/20 dark:to-red-900/10 p-8 rounded-full mb-6 ring-8 ring-orange-50 dark:ring-orange-900/5">
                    <ShopeeLogo className="h-24 w-24 text-orange-600" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-3">Shopee Integration</h2>
                <p className="text-slate-500 dark:text-slate-400 max-w-lg text-center text-lg mb-10 leading-relaxed">
                    Connect your Shopee seller account to synchronize inventory, manage orders, and track revenue directly from your ERP dashboard.
                </p>
                <div className="flex flex-col sm:flex-row gap-4 w-full max-w-md">
                    <button onClick={() => setActiveTab('settings')} className="flex-1 btn btn-primary bg-orange-600 hover:bg-orange-700 border-transparent text-white text-lg py-3 shadow-orange-200 dark:shadow-none shadow-lg">
                        Connect Store
                    </button>
                    <button onClick={() => updateShopeeSettings({ isConnected: true })} className="flex-1 btn btn-secondary text-lg py-3">
                        Demo Mode
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-8">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 border-b border-slate-200 dark:border-slate-700 pb-6 w-full">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-orange-100 dark:bg-orange-900/30 rounded-lg">
                        <ShopeeLogo className="h-8 w-8 text-orange-600" />
                    </div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">Shopee Center {target && <span className="text-sm font-normal text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded ml-2 uppercase">({target.replace('shopee-', '')})</span>}</h2>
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
                        className="rounded-lg border border-slate-200 dark:border-slate-700 w-full"
                    />
                </div>
            </div>

            <div className="animate-fade-in">
                {activeTab === 'dashboard' && <ShopeeDashboard orders={shopeeOrders} currency={getCurrencyConfigFromSettings(appSettings).symbol} />}
                {activeTab === 'orders' && <ShopeeOrdersView orders={shopeeOrders} syncOrders={syncShopeeOrders} shipOrder={shipShopeeOrder} currency={getCurrencyConfigFromSettings(appSettings).symbol} />}
                {activeTab === 'products' && <ShopeeProductsView products={displayProducts} erpCategories={productCategories} settings={shopeeSettings} onUpdateSettings={updateShopeeSettings} currency={getCurrencyConfigFromSettings(appSettings).symbol} syncProductMarketingToShopee={syncProductMarketingToShopee} />}
                {activeTab === 'finance' && <ShopeeFinanceView currency={getCurrencyConfigFromSettings(appSettings).symbol} />}
                {activeTab === 'settings' && <ShopeeSettingsView settings={shopeeSettings} onSave={updateShopeeSettings} currency={getCurrencyConfigFromSettings(appSettings).symbol} />}
            </div>
        </div>
    );
};

// ... (Rest of component implementation remains unchanged)
const ShopeeDashboard: React.FC<{ orders: ShopeeOrder[], currency: string }> = ({ orders, currency }) => {
    // ... same logic
    const today = new Date();
    today.setHours(0,0,0,0);
    
    const salesToday = orders
        .filter(o => o.createTime * 1000 >= today.getTime())
        .reduce((sum, o) => sum + o.totalAmount, 0);

    const toShipCount = orders.filter(o => o.orderStatus === 'READY_TO_SHIP').length;
    const pendingPayout = orders
        .filter(o => o.orderStatus === 'COMPLETED')
        .reduce((sum, o) => sum + o.totalAmount, 0);

    const salesData = [
        { date: 'Mon', sales: 1200, orders: 12 },
        { date: 'Tue', sales: 1900, orders: 18 },
        { date: 'Wed', sales: 1500, orders: 15 },
        { date: 'Thu', sales: 2200, orders: 22 },
        { date: 'Fri', sales: 2800, orders: 25 },
        { date: 'Sat', sales: 3500, orders: 30 },
        { date: 'Sun', sales: 3100, orders: 28 },
    ];

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <DashboardCard title="Sales Today" value={`${currency}${salesToday.toLocaleString()}`} icon={<ChartBarIcon className="h-6 w-6 text-white" />} gradient="from-orange-500 to-red-500" />
                <DashboardCard title="To Ship" value={`${toShipCount} Orders`} icon={<TruckIcon className="h-6 w-6 text-white" />} gradient="from-blue-500 to-indigo-500" />
                <DashboardCard title="Pending Payout" value={`${currency}${pendingPayout.toLocaleString()}`} icon={<CashIcon className="h-6 w-6 text-white" />} gradient="from-emerald-500 to-teal-500" />
                <DashboardCard title="Return / Refund" value="0" icon={<RefreshIcon className="h-6 w-6 text-white" />} gradient="from-slate-500 to-slate-600" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="flex justify-between items-center mb-6">
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Revenue Overview</h2>
                        <select className="text-xs bg-slate-100 dark:bg-slate-700 border-none rounded-md px-2 py-1 outline-none cursor-pointer">
                            <option>Last 7 Days</option>
                            <option>Last 30 Days</option>
                        </select>
                    </div>
                    <div className="h-80">
                        <ResponsiveContainer width="100%" height={288}>
                            <AreaChart data={salesData}>
                                <defs>
                                    <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#f97316" stopOpacity={0.1}/>
                                        <stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(128,128,128,0.1)" />
                                <XAxis dataKey="date" tick={{fontSize: 12, fill: '#94a3b8'}} axisLine={false} tickLine={false} dy={10} />
                                <YAxis tick={{fontSize: 12, fill: '#94a3b8'}} axisLine={false} tickLine={false} dx={-10} />
                                <Tooltip 
                                    contentStyle={{ backgroundColor: 'rgba(30, 41, 59, 0.9)', border: 'none', borderRadius: '8px', color: 'white', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }}
                                    itemStyle={{ color: '#fdba74' }}
                                    formatter={(value: number) => [`${currency}${value}`, 'Sales']}
                                />
                                <Area type="monotone" dataKey="sales" stroke="#f97316" strokeWidth={3} fill="url(#colorSales)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>
                
                <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <h2 className="text-lg font-bold mb-6 text-slate-900 dark:text-white">Quick Actions</h2>
                    <div className="space-y-3">
                        <ActionItem label="Unpaid Orders" count={0} color="bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400" />
                        <ActionItem label="To Process Shipment" count={toShipCount} color="bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" />
                        <ActionItem label="Pending Cancellation" count={0} color="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" />
                        <ActionItem label="Banned Products" count={0} color="bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300" />
                    </div>
                    <div className="mt-8 p-4 bg-slate-50 dark:bg-slate-700/30 rounded-xl border border-slate-100 dark:border-slate-700">
                        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Shop Rating</h3>
                        <div className="flex items-end gap-2">
                            <span className="text-3xl font-bold text-slate-900 dark:text-white">4.8</span>
                            <div className="flex pb-1.5 text-yellow-400 text-sm">
                                ★★★★★
                            </div>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">Based on 128 reviews</p>
                    </div>
                </div>
            </div>
        </div>
    );
};

const DashboardCard: React.FC<{ title: string, value: string, icon: React.ReactNode, gradient: string }> = ({ title, value, icon, gradient }) => (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 relative overflow-hidden group hover:shadow-md transition-shadow">
        <div className={`absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity bg-gradient-to-br ${gradient} rounded-bl-full w-24 h-24 -mr-4 -mt-4`}></div>
        <div className="flex justify-between items-start relative z-10">
            <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{title}</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{value}</p>
            </div>
            <div className={`p-3 rounded-xl bg-gradient-to-br ${gradient} shadow-lg shadow-orange-500/20`}>
                {icon}
            </div>
        </div>
    </div>
);

const ActionItem: React.FC<{ label: string, count: number, color: string }> = ({ label, count, color }) => (
    <div className="flex justify-between items-center p-3 hover:bg-slate-50 dark:hover:bg-slate-700/50 rounded-lg transition-colors cursor-pointer group">
        <span className="text-sm font-medium text-slate-700 dark:text-slate-300 group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">{label}</span>
        <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${color}`}>{count}</span>
    </div>
);

const ShopeeOrdersView: React.FC<{ orders: ShopeeOrder[], syncOrders: () => void, shipOrder: (sn: string, tracking: string) => void, currency: string }> = ({ orders, syncOrders, shipOrder, currency }) => {
    const [filter, setFilter] = useState<'ALL' | 'READY_TO_SHIP' | 'SHIPPED' | 'COMPLETED' | 'CANCELLED'>('ALL');
    const [selectedOrders, setSelectedOrders] = useState<Set<string>>(new Set());
    
    const filteredOrders = orders.filter(o => filter === 'ALL' || o.orderStatus === filter);

    const handleArrangeShipment = (sn: string) => {
        const tracking = `SPX${Math.floor(Math.random() * 10000000)}`;
        if(confirm(`Arrange shipment for Order ${sn}? Generated Tracking: ${tracking}`)) {
            shipOrder(sn, tracking);
        }
    };

    const handleSelectOrder = (sn: string) => {
        setSelectedOrders(prev => {
            const newSet = new Set(prev);
            if (newSet.has(sn)) newSet.delete(sn);
            else newSet.add(sn);
            return newSet;
        });
    };

    const handleMassShip = () => {
        if (selectedOrders.size === 0) return;
        if (confirm(`Arrange shipment for ${selectedOrders.size} selected orders?`)) {
            selectedOrders.forEach(sn => {
                const tracking = `SPX${Math.floor(Math.random() * 10000000)}`;
                shipOrder(sn, tracking);
            });
            setSelectedOrders(new Set());
        }
    };

    return (
        <div className="space-y-6">
             <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-wrap justify-between items-center gap-4">
                <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
                     {(['ALL', 'READY_TO_SHIP', 'SHIPPED', 'COMPLETED', 'CANCELLED'] as const).map(status => (
                        <button 
                            key={status} 
                            onClick={() => setFilter(status)}
                            className={`px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                                filter === status 
                                ? 'bg-orange-600 text-white shadow-md shadow-orange-500/20' 
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'
                            }`}
                        >
                            {status.replace(/_/g, ' ')}
                        </button>
                    ))}
                </div>
                <div className="flex gap-3">
                    {selectedOrders.size > 0 && (
                        <button onClick={handleMassShip} className="btn btn-primary btn-sm bg-orange-600 hover:bg-orange-700 text-white shadow-sm">
                            Mass Ship ({selectedOrders.size})
                        </button>
                    )}
                    <button onClick={syncOrders} className="btn btn-secondary btn-sm flex gap-2 items-center hover:text-orange-600"><RefreshIcon /> Sync Orders</button>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 uppercase text-xs tracking-wider">
                            <tr>
                                <th className="p-4 w-10"></th>
                                <th className="p-4">Order Details</th>
                                <th className="p-4">Products</th>
                                <th className="p-4">Total</th>
                                <th className="p-4">Status</th>
                                <th className="p-4">Logistics</th>
                                <th className="p-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                            {filteredOrders.map(order => (
                                <tr key={order.orderSn} className={`group hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors ${selectedOrders.has(order.orderSn) ? 'bg-orange-50 dark:bg-orange-900/10' : ''}`}>
                                    <td className="p-4">
                                        {order.orderStatus === 'READY_TO_SHIP' && (
                                            <input 
                                                type="checkbox" 
                                                checked={selectedOrders.has(order.orderSn)} 
                                                onChange={() => handleSelectOrder(order.orderSn)}
                                                className="form-checkbox text-orange-600 rounded border-slate-300 focus:ring-orange-500"
                                            />
                                        )}
                                    </td>
                                    <td className="p-4">
                                        <p className="font-mono font-medium text-slate-900 dark:text-white">{order.orderSn}</p>
                                        <p className="text-xs text-slate-500 mt-1">{new Date(order.createTime * 1000).toLocaleDateString()}</p>
                                        <p className="text-xs text-indigo-600 dark:text-indigo-400 mt-0.5 font-medium">{order.buyerUsername}</p>
                                    </td>
                                    <td className="p-4">
                                        {order.items.map(item => (
                                            <div key={item.itemId} className="mb-2 last:mb-0">
                                                <p className="font-medium text-slate-800 dark:text-slate-200 text-xs line-clamp-1" title={item.itemName}>{item.itemName}</p>
                                                <p className="text-[10px] text-slate-500">Var: {item.modelName} • x{item.quantity}</p>
                                            </div>
                                        ))}
                                    </td>
                                    <td className="p-4 font-bold text-orange-600">{currency}{order.totalAmount.toFixed(2)}</td>
                                    <td className="p-4">
                                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                                            order.orderStatus === 'COMPLETED' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' :
                                            order.orderStatus === 'READY_TO_SHIP' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' :
                                            order.orderStatus === 'SHIPPED' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400' :
                                            'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400'
                                        }`}>
                                            {order.orderStatus.replace(/_/g, ' ')}
                                        </span>
                                    </td>
                                    <td className="p-4">
                                        {order.trackingNumber ? (
                                            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 px-2 py-1 rounded">
                                                <TruckIcon className="h-3.5 w-3.5 text-green-500"/> 
                                                {order.trackingNumber}
                                            </div>
                                        ) : (
                                            <span className="text-xs text-slate-400 italic">Pending</span>
                                        )}
                                    </td>
                                    <td className="p-4 text-right space-x-2">
                                        {order.orderStatus === 'READY_TO_SHIP' && (
                                            <button onClick={() => handleArrangeShipment(order.orderSn)} className="btn btn-primary btn-sm bg-orange-600 hover:bg-orange-700 text-white shadow-sm">Ship</button>
                                        )}
                                        {(order.orderStatus === 'SHIPPED' || order.orderStatus === 'COMPLETED') && (
                                             <button onClick={() => {
                                                                         // Generate and print shipping label
                                                                         alert(`Generating shipping label for order ${order.orderSn}...`);
                                                                         // In a real implementation, this would generate a label and trigger print
                                                                         window.print();
                                                                     }} className="btn btn-secondary btn-sm text-xs">Label</button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {filteredOrders.length === 0 && <tr><td colSpan={7} className="p-12 text-center text-slate-500">No orders found matching current filter.</td></tr>}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}

const ShopeeFinanceView: React.FC<{ currency: string }> = ({ currency }) => {
    const transactions = [
        { id: 'TXN12345678', date: '2023-10-25', type: 'Order Income', amount: 1250.00, status: 'Completed' },
        { id: 'TXN12345679', date: '2023-10-24', type: 'Withdrawal', amount: -5000.00, status: 'Processing' },
        { id: 'TXN12345680', date: '2023-10-23', type: 'Order Income', amount: 450.00, status: 'Completed' },
        { id: 'TXN12345681', date: '2023-10-22', type: 'Adjustment', amount: -15.50, status: 'Completed' },
    ];

    const handleWithdraw = () => alert("Withdrawal request of 8,430.50 submitted to registered bank account.");
    const handleHistory = () => alert("Redirecting to full transaction history report...");

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 h-fit">
                <h2 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Seller Balance</h2>
                <div className="flex items-baseline gap-1 mb-8">
                    <span className="text-sm text-slate-500 font-medium">{currency}</span>
                    <span className="text-5xl font-bold text-slate-900 dark:text-white tracking-tight">8,430.50</span>
                </div>
                <div className="space-y-3">
                    <button onClick={handleWithdraw} className="btn btn-primary bg-orange-600 hover:bg-orange-700 text-white w-full py-3 text-base shadow-lg shadow-orange-200 dark:shadow-none">Withdraw to Bank</button>
                    <button onClick={handleHistory} className="btn btn-secondary w-full py-3">Transaction History</button>
                </div>
                <div className="mt-6 pt-6 border-t dark:border-slate-700">
                    <div className="flex justify-between text-sm mb-2">
                        <span className="text-slate-500">Bank Account</span>
                        <span className="font-medium">**** 8829</span>
                    </div>
                    <div className="flex justify-between text-sm">
                        <span className="text-slate-500">Next Auto-Withdrawal</span>
                        <span className="font-medium">Oct 30</span>
                    </div>
                </div>
            </div>

            <div className="lg:col-span-2 bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h2 className="text-lg font-bold mb-6 text-slate-900 dark:text-white">Recent Transactions</h2>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-500 uppercase text-xs tracking-wider">
                            <tr>
                                <th className="p-4 rounded-l-lg">Date</th>
                                <th className="p-4">Reference</th>
                                <th className="p-4">Type</th>
                                <th className="p-4 text-right">Amount</th>
                                <th className="p-4 text-center rounded-r-lg">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                            {transactions.map(tx => (
                                <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                                    <td className="p-4 text-slate-600 dark:text-slate-400 font-medium">{tx.date}</td>
                                    <td className="p-4 font-mono text-xs text-slate-500">{tx.id}</td>
                                    <td className="p-4 text-slate-700 dark:text-slate-300">{tx.type}</td>
                                    <td className={`p-4 text-right font-bold ${tx.amount > 0 ? 'text-green-600' : 'text-slate-900 dark:text-white'}`}>
                                        {tx.amount > 0 ? '+' : ''}{currency}{tx.amount.toFixed(2)}
                                    </td>
                                    <td className="p-4 text-center">
                                        <span className={`text-[10px] uppercase font-bold px-2 py-1 rounded-full ${tx.status === 'Completed' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'}`}>
                                            {tx.status}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

const SHOPEE_CATEGORIES = [
    { id: '1001', name: 'Computers & Laptops' },
    { id: '1002', name: 'Computer Accessories' },
    { id: '1003', name: 'Mobile & Gadgets' },
    { id: '1004', name: 'Gaming & Consoles' },
    { id: '1005', name: 'Camera & Drones' },
    { id: '1006', name: 'Home Appliances' },
    { id: '1007', name: 'Others' }
];

const ShopeeProductsView: React.FC<{ 
    products: Product[], 
    erpCategories: string[],
    settings: ShopeeSettings,
    onUpdateSettings: (s: Partial<ShopeeSettings>) => void,
    currency: string,
    syncProductMarketingToShopee: (productId: string) => Promise<void>
}> = ({ products, erpCategories, settings, onUpdateSettings, currency, syncProductMarketingToShopee }) => {
    // ... (Same implementation)
    const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set());
    const [syncStatus, setSyncStatus] = useState<Record<string, { status: 'Synced' | 'Pending' | 'Error', lastSync?: Date }>>({});
    const [isSyncing, setIsSyncing] = useState(false);
    const [priceOverrides, setPriceOverrides] = useState<Record<string, number>>({});

    // Map ERP categories to Shopee ID on change
    const handleCategoryMapChange = (erpCat: string, shopeeId: string) => {
        const newMapping = { ...settings.categoryMapping, [erpCat]: shopeeId };
        onUpdateSettings({ categoryMapping: newMapping });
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

    const calculateShopeePrice = (erpPrice: number) => {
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

    const handlePushToShopee = () => {
        if (selectedProducts.size === 0) return alert("Please select products to sync.");
        
        // Validation: Check if selected products have mapped categories
        const unmappedProducts = products.filter(p => selectedProducts.has(p.id) && !settings.categoryMapping[p.category]);
        if (unmappedProducts.length > 0) {
            return alert(`Please map categories for: ${unmappedProducts.map(p => p.category).filter((v, i, a) => a.indexOf(v) === i).join(', ')}`);
        }

        setIsSyncing(true);
        
        // Simulation of API Call
        setTimeout(() => {
            const newStatus = { ...syncStatus };
            selectedProducts.forEach(id => {
                newStatus[id] = { status: 'Synced', lastSync: new Date() };
            });
            setSyncStatus(newStatus);
            setIsSyncing(false);
            alert(`Successfully synced ${selectedProducts.size} products to Shopee!`);
            setSelectedProducts(new Set());
        }, 1500);
    };

    const handleSyncMarketingToShopee = async () => {
        if (selectedProducts.size === 0) return alert("Please select products to sync marketing content.");
        
        setIsSyncing(true);
        
        try {
            // Sync marketing content for each selected product
            for (const productId of Array.from(selectedProducts)) {
                await syncProductMarketingToShopee(productId);
                
                // Update sync status
                setSyncStatus(prev => ({
                    ...prev,
                    [productId]: { status: 'Synced', lastSync: new Date() }
                }));
            }
            
            alert(`Successfully synced marketing content for ${selectedProducts.size} products to Shopee!`);
            setSelectedProducts(new Set());
        } catch (error) {
            console.error('Marketing sync error:', error);
            alert('Failed to sync marketing content to Shopee. Please check the console for details.');
        } finally {
            setIsSyncing(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Category Mapping Section */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                <div className="flex items-center gap-3 mb-6">
                    <div className="p-2 bg-slate-100 dark:bg-slate-700 rounded-lg">
                        <ChartBarIcon className="h-5 w-5 text-slate-600" />
                    </div>
                    <div>
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Category Mapping</h2>
                        <p className="text-sm text-slate-500">Map ERP categories to Shopee categories for accurate listing.</p>
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {erpCategories.map(cat => (
                        <div key={cat} className="flex flex-col gap-1.5">
                            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">{cat}</label>
                            <select 
                                value={settings.categoryMapping[cat] || ''} 
                                onChange={(e) => handleCategoryMapChange(cat, e.target.value)}
                                className="input-field bg-slate-50 dark:bg-slate-900/50 border-slate-300 dark:border-slate-600 focus:ring-orange-500"
                            >
                                <option value="">-- Select Shopee Category --</option>
                                {SHOPEE_CATEGORIES.map(sc => (
                                    <option key={sc.id} value={sc.id}>{sc.name}</option>
                                ))}
                            </select>
                        </div>
                    ))}
                </div>
            </div>

            {/* Sync Controls */}
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-wrap justify-between items-center gap-4 sticky top-0 z-20">
                <div className="flex items-center gap-6">
                    <label className="flex items-center gap-2 cursor-pointer group">
                        <input 
                            type="checkbox" 
                            checked={settings.syncPrice} 
                            onChange={e => onUpdateSettings({ syncPrice: e.target.checked })} 
                            className="form-checkbox h-5 w-5 text-orange-600 rounded focus:ring-orange-500" 
                        />
                        <span className="font-medium text-slate-700 dark:text-slate-300 group-hover:text-orange-600 transition-colors">Sync Price</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer group">
                        <input 
                            type="checkbox" 
                            checked={settings.syncStock} 
                            onChange={e => onUpdateSettings({ syncStock: e.target.checked })} 
                            className="form-checkbox h-5 w-5 text-orange-600 rounded focus:ring-orange-500" 
                        />
                        <span className="font-medium text-slate-700 dark:text-slate-300 group-hover:text-orange-600 transition-colors">Sync Stock</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer group">
                        <input 
                            type="checkbox" 
                            checked={settings.autoSync} 
                            onChange={e => onUpdateSettings({ autoSync: e.target.checked })} 
                            className="form-checkbox h-5 w-5 text-orange-600 rounded focus:ring-orange-500" 
                        />
                        <div className="flex flex-col">
                            <span className="font-medium text-slate-700 dark:text-slate-300 group-hover:text-orange-600 transition-colors">Auto Sync</span>
                            <span className="text-[10px] text-slate-400">Background</span>
                        </div>
                    </label>
                </div>
                <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-slate-500">{selectedProducts.size} selected</span>
                    <button 
                        onClick={handleSyncMarketingToShopee} 
                        disabled={isSyncing || selectedProducts.size === 0}
                        className="btn btn-secondary bg-purple-600 hover:bg-purple-700 text-white disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-purple-200 dark:shadow-none"
                    >
                        {isSyncing ? 'Syncing...' : 'Sync Marketing'}
                    </button>
                    <button 
                        onClick={handlePushToShopee} 
                        disabled={isSyncing || selectedProducts.size === 0}
                        className="btn btn-primary bg-orange-600 hover:bg-orange-700 text-white disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-orange-200 dark:shadow-none"
                    >
                        {isSyncing ? 'Syncing...' : 'Push to Shopee'}
                    </button>
                </div>
            </div>

            {/* Products Table */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 uppercase text-xs tracking-wider">
                            <tr>
                                <th className="p-4 w-10"><input type="checkbox" className="form-checkbox text-orange-600 rounded focus:ring-orange-500" onChange={handleSelectAll} checked={products.length > 0 && selectedProducts.size === products.length} /></th>
                                <th className="p-4">Product Name</th>
                                <th className="p-4">Category Map</th>
                                <th className="p-4 text-right">ERP Price</th>
                                <th className="p-4 text-right">Shopee Price</th>
                                <th className="p-4 text-center">Stock</th>
                                <th className="p-4">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                            {products.map(p => {
                                const mappedId = settings.categoryMapping[p.category];
                                const mappedName = SHOPEE_CATEGORIES.find(sc => sc.id === mappedId)?.name;
                                const status = syncStatus[p.id];
                                const totalStock = p.variants.reduce((acc, v) => acc + v.quantity, 0);
                                const erpPrice = p.variants[0]?.salePrice || 0;
                                const calculatedPrice = calculateShopeePrice(erpPrice);
                                const finalPrice = priceOverrides[p.id] ?? calculatedPrice;

                                return (
                                    <tr key={p.id} className={`group hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors ${selectedProducts.has(p.id) ? 'bg-orange-50 dark:bg-orange-900/10' : ''}`}>
                                        <td className="p-4"><input type="checkbox" className="form-checkbox text-orange-600 rounded focus:ring-orange-500" checked={selectedProducts.has(p.id)} onChange={() => handleSelectProduct(p.id)} /></td>
                                        <td className="p-4 font-medium text-slate-900 dark:text-white">
                                            {p.name}
                                            <div className="text-xs text-slate-500 mt-0.5">{p.variants.length} variants</div>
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
                                                    className="w-20 text-right bg-transparent border-b border-slate-300 dark:border-slate-600 focus:border-orange-500 outline-none font-bold text-slate-900 dark:text-white p-0.5"
                                                />
                                            </div>
                                        </td>
                                        <td className="p-4 text-center font-mono">{totalStock}</td>
                                        <td className="p-4">
                                            {status || settings.autoSync ? (
                                                <div>
                                                    <span className={`flex items-center gap-1 text-xs font-bold ${status?.status === 'Error' ? 'text-red-500' : 'text-green-600'}`}>
                                                        <CheckCircleIcon className="h-4 w-4"/> {status?.status || 'Live'}
                                                    </span>
                                                    {(status?.lastSync || settings.autoSync) && <div className="text-[10px] text-slate-400 mt-1">{status?.lastSync?.toLocaleTimeString() || 'Auto'}</div>}
                                                </div>
                                            ) : (
                                                <span className="text-slate-400 text-xs bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded-full">Draft</span>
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

const ShopeeSettingsView: React.FC<{ settings: ShopeeSettings, onSave: (s: Partial<ShopeeSettings>) => void, currency: string }> = ({ settings, onSave, currency }) => {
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
            <h2 className="text-xl font-bold mb-8 border-b dark:border-slate-700 pb-4">API Configuration & Rules</h2>
            <div className="space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Shop ID</label>
                        <input type="text" className="input-field w-full bg-slate-50 dark:bg-slate-900/50" value={form.shopId} onChange={e => setForm({...form, shopId: e.target.value})} placeholder="e.g. 123456" />
                    </div>
                    <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Partner ID</label>
                        <input type="text" className="input-field w-full bg-slate-50 dark:bg-slate-900/50" value={form.partnerId} onChange={e => setForm({...form, partnerId: e.target.value})} placeholder="e.g. 888888" />
                    </div>
                </div>
                <div>
                    <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Secret Key</label>
                    <div className="relative">
                        <input 
                            type={showSecret ? "text" : "password"}
                            className="input-field w-full bg-slate-50 dark:bg-slate-900/50 font-mono pr-10" 
                            value={form.secretKey} 
                            onChange={e => setForm({...form, secretKey: e.target.value})} 
                            placeholder="••••••••••••••••" 
                        />
                        <button
                            type="button"
                            onClick={() => setShowSecret(!showSecret)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-orange-600 focus:outline-none"
                        >
                            {showSecret ? (
                                <Icon name="eye-off" size={20} />
                            ) : (
                                <Icon name="eye" size={20} />
                            )}
                        </button>
                    </div>
                </div>

                <div className="p-6 bg-orange-50 dark:bg-orange-900/10 rounded-xl border border-orange-100 dark:border-orange-900/30">
                    <h3 className="font-bold text-orange-800 dark:text-orange-300 mb-4 flex items-center gap-2">
                        <CashIcon className="h-5 w-5"/> Price Preset Rule
                    </h3>
                    <div className="flex flex-wrap gap-4 items-end">
                        <div className="flex-1 min-w-[150px]">
                            <label className="block text-xs font-semibold text-orange-700 dark:text-orange-400 uppercase mb-1">Operation</label>
                            <select 
                                value={form.priceRule.operation} 
                                onChange={e => handlePriceRuleChange('operation', e.target.value)}
                                className="input-field bg-white dark:bg-slate-800 border-orange-200 dark:border-orange-800"
                            >
                                <option value="increase">Increase by</option>
                                <option value="decrease">Decrease by</option>
                            </select>
                        </div>
                        <div className="w-32">
                            <label className="block text-xs font-semibold text-orange-700 dark:text-orange-400 uppercase mb-1">Value</label>
                            <input 
                                type="number" 
                                value={form.priceRule.value} 
                                onChange={e => handlePriceRuleChange('value', parseFloat(e.target.value))}
                                className="input-field bg-white dark:bg-slate-800 border-orange-200 dark:border-orange-800 font-bold"
                            />
                        </div>
                        <div className="flex-1 min-w-[150px]">
                            <label className="block text-xs font-semibold text-orange-700 dark:text-orange-400 uppercase mb-1">Type</label>
                            <select 
                                value={form.priceRule.type} 
                                onChange={e => handlePriceRuleChange('type', e.target.value)}
                                className="input-field bg-white dark:bg-slate-800 border-orange-200 dark:border-orange-800"
                            >
                                <option value="percentage">% (Percentage)</option>
                                <option value="fixed">{currency} (Fixed Amount)</option>
                            </select>
                        </div>
                    </div>
                    <p className="text-xs text-orange-600 dark:text-orange-400 mt-3 flex items-center gap-1">
                        <span className="font-bold">Preview:</span> ERP {currency}100 → Shopee {currency}
                        {form.priceRule.type === 'percentage' 
                            ? (form.priceRule.operation === 'increase' ? 100 * (1 + form.priceRule.value/100) : 100 * (1 - form.priceRule.value/100)).toFixed(2)
                            : (form.priceRule.operation === 'increase' ? 100 + form.priceRule.value : 100 - form.priceRule.value).toFixed(2)
                        }
                    </p>
                </div>

                <div className="pt-6 flex justify-end gap-4 border-t dark:border-slate-700">
                    {settings.isConnected && <button onClick={() => onSave({isConnected: false})} className="btn btn-danger text-sm">Disconnect Store</button>}
                    <button onClick={() => onSave({...form, isConnected: true})} className="btn btn-primary bg-orange-600 hover:bg-orange-700 text-white px-8 shadow-lg shadow-orange-200 dark:shadow-none">Save Configuration</button>
                </div>
            </div>
        </div>
    )
}

// Icons
const ShopeeLogo = ({ className }: { className?: string }) => <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="currentColor"><path d="M17.9 8.2c.1 0 .2.1.2.2v1.3c0 .1-.1.2-.2.2h-1.8c-.3 0-.5.2-.5.5v.8c0 .3.2.5.5.5h1.8c.1 0 .2.1.2.2v1.3c0 .1-.1.2-.2.2h-1.8c-.3 0-.5.2-.5.5v.8c0 .3.2.5.5.5h1.8c.1 0 .2.1.2.2v1.3c0 .1-.1.2-.2.2h-5.3c-1.8 0-3.2-1.4-3.2-3.2V8.9c0-.3.2-.5.5-.5h5.3c.1 0 .2.1.2.2v1.3c0 .1-.1.2-.2.2H9.8c-.3 0-.5.2-.5.5v1.6c0 .3.2.5.5.5h3.2c.3 0 .5-.2.5-.5v-.8c0-.3-.2-.5-.5-.5H9.8c-.1 0-.2-.1-.2-.2V8.9c0-.1.1-.2.2-.2h8.1zM6 3h12c1.7 0 3 1.3 3 3v12c0 1.7-1.3 3-3 3H6c-1.7 0-3-1.3-3-3V6c0-1.7 1.3-3 3-3z" opacity="0.8"/><path d="M14.9 16.5l-2-3.5-2 3.5c-.3.6-1 .8-1.6.5-.6-.3-.8-1-.5-1.6l2.5-4.4c.3-.6 1-.8 1.6-.5.2.1.4.3.5.5l2.5 4.4c.3.6.1 1.3-.5 1.6-.2.1-.4.2-.5.2-.4 0-.8-.2-1-.5z"/></svg>;
const RefreshIcon = () => <Icon name="refresh" size={16} />;
const TruckIcon = ({className}: {className?:string}) => <Icon name="truck" className={className} />;
const CheckCircleIcon = ({className}: {className?:string}) => <Icon name="check-circle" className={className} />;
const ChartBarIcon = ({className}: {className?:string}) => <Icon name="chart-bar" className={className} />;
const CashIcon = ({className}: {className?:string}) => <Icon name="cash" className={className} />;

export default Shopee;

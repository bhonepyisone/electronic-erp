
import React, { Suspense, useState, useMemo, useEffect } from 'react';
import type { AppStore, SaleTransaction, ShopeeOrder, LazadaOrder, FulfillmentStatus } from '../types';
import { Icon } from './icons';
import { getCurrencyConfigFromSettings } from '../utils/currencyFormatter';
import Invoice from './Invoice';
import CompactFilterBar, { CompactFilterField, CompactFilterInput, CompactFilterSelect } from './CompactFilterBar';
import UniversalLoader from './UniversalLoader';

const FinancialChart = React.lazy(() => import('./FinancialChart'));

const parseSaleDate = (value: unknown): Date | null => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (value && typeof value === 'object' && 'toDate' in (value as Record<string, unknown>)) {
    const converter = (value as { toDate?: () => Date }).toDate;
    if (typeof converter === 'function') {
      const converted = converter();
      return Number.isNaN(converted.getTime()) ? null : converted;
    }
  }

  const parsed = new Date(String(value ?? ''));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const ChartFallback = () => (
    <div className="flex h-72 items-center justify-center rounded-xl bg-slate-50/70 dark:bg-slate-900/30">
        <UniversalLoader size="md" label={null} />
    </div>
);

interface UnifiedOrder {
    id: string;
    source: 'Internal' | 'Shopee' | 'Lazada';
    customer: string;
    date: Date;
    total: number;
    status: FulfillmentStatus;
    items: string;
    trackingNumber?: string;
    carrier?: string;
    originalOrder?: any;
    channel: string; // Changed from optional to required for display
}

const Track: React.FC<{ store: AppStore }> = ({ store }) => {
    const { sales, shopeeOrders, lazadaOrders, tikTokOrders, appSettings, updateSaleFulfillment } = store;
    
    // Debug sales data
    useEffect(() => {
        console.log('📦 Track - Sales data:', {
            totalSales: sales.length,
            sampleSales: sales.slice(0, 2).map(s => ({
                id: s.id,
                date: s.date,
                customerName: s.customerName,
                totalAmount: s.totalAmount,
                branchId: s.branchId,
                fulfillmentStatus: s.fulfillmentStatus
            }))
        });
    }, [sales]);
    const [view, setView] = useState<'dashboard' | 'kanban' | 'list' | 'processing'>('dashboard');
    const [editingOrder, setEditingOrder] = useState<UnifiedOrder | null>(null);
    const [viewingInvoice, setViewingInvoice] = useState<SaleTransaction | null>(null);
    const [syncing, setSyncing] = useState(false);
    const [lastSyncTime, setLastSyncTime] = useState<Record<string, Date>>({});
    const [syncStatus, setSyncStatus] = useState<Record<string, { success: boolean; message: string }>>({});

    // Automatic Sync Effect
    useEffect(() => {
        const interval = setInterval(async () => {
            if (store.shopeeSettings.isConnected && store.shopeeSettings.autoSync) {
                await store.syncShopeeOrders();
                setLastSyncTime(prev => ({ ...prev, shopee: new Date() }));
            }
            if (store.lazadaSettings.isConnected && store.lazadaSettings.autoSync) {
                await store.syncLazadaOrders();
                setLastSyncTime(prev => ({ ...prev, lazada: new Date() }));
            }
            if (store.tikTokSettings.isConnected && store.tikTokSettings.autoSync) {
                await store.syncTikTokOrders();
                setLastSyncTime(prev => ({ ...prev, tiktok: new Date() }));
            }
        }, 30000); // Auto-sync every 30 seconds

        return () => clearInterval(interval);
    }, [store.shopeeSettings.isConnected, store.shopeeSettings.autoSync, store.lazadaSettings.isConnected, store.lazadaSettings.autoSync, store.tikTokSettings.isConnected, store.tikTokSettings.autoSync, store]);

    const handleManualSync = async () => {
        setSyncing(true);
        try {
            if (store.shopeeSettings.isConnected) {
                await store.syncShopeeOrders();
                setLastSyncTime(prev => ({ ...prev, shopee: new Date() }));
                setSyncStatus(prev => ({ ...prev, shopee: { success: true, message: 'Synced successfully' } }));
            }
            if (store.lazadaSettings.isConnected) {
                await store.syncLazadaOrders();
                setLastSyncTime(prev => ({ ...prev, lazada: new Date() }));
                setSyncStatus(prev => ({ ...prev, lazada: { success: true, message: 'Synced successfully' } }));
            }
            if (store.tikTokSettings.isConnected) {
                await store.syncTikTokOrders();
                setLastSyncTime(prev => ({ ...prev, tiktok: new Date() }));
                setSyncStatus(prev => ({ ...prev, tiktok: { success: true, message: 'Synced successfully' } }));
            }
        } catch (error: any) {
            setSyncStatus(prev => ({ ...prev, error: { success: false, message: error.message || 'Sync failed' } }));
        } finally {
            setSyncing(false);
        }
    };

    // Normalize Data
    const unifiedOrders: UnifiedOrder[] = useMemo(() => {
        const internal = sales
            .map(s => ({
                id: s.id,
                source: 'Internal' as const,
                customer: s.customerName || 'Guest',
                date: new Date(s.date),
                total: s.totalAmount,
                status: s.fulfillmentStatus || 'Pending',
                items: s.items.map(i => {
                    let itemStr = `${i.productName} (x${i.cartQuantity})`;
                    if (i.individualItemsSold && i.individualItemsSold.length > 0) {
                        itemStr += ` [${i.individualItemsSold.map(indItem => indItem.barcode).join(', ')}]`;
                    }
                    return itemStr;
                }).join(', '),
                trackingNumber: s.trackingNumber,
                carrier: s.carrier,
                originalOrder: s,
                channel: s.channel || 'POS'
            }));

        const shopee = shopeeOrders.map(o => ({
            id: o.orderSn,
            source: 'Shopee' as const,
            customer: o.buyerUsername,
            date: new Date(o.createTime * 1000),
            total: o.totalAmount,
            status: mapShopeeStatus(o.orderStatus),
            items: o.items.map(i => `${i.itemName} (x${i.quantity})`).join(', '),
            trackingNumber: o.trackingNumber,
            carrier: o.shippingCarrier,
            originalOrder: o,
            channel: 'Shopee'
        }));

        const lazada = lazadaOrders.map(o => ({
            id: o.orderId,
            source: 'Lazada' as const,
            customer: o.customerName,
            date: new Date(o.createdAt),
            total: o.price,
            status: mapLazadaStatus(o.status),
            items: o.items.map(i => `${i.name} (x1)`).join(', '),
            originalOrder: o,
            channel: 'Lazada'
        }));

        const tiktok = tikTokOrders.map(o => ({
            id: o.orderId,
            source: 'Lazada' as const, // Will add TikTok source type
            customer: o.buyerName,
            date: new Date(o.createTime * 1000),
            total: o.totalAmount,
            status: mapTikTokStatus(o.orderStatus),
            items: o.lineItems.map(i => `${i.productName} (x${i.quantity})`).join(', '),
            originalOrder: o,
            channel: 'TikTok'
        }));

        return [...internal, ...shopee, ...lazada, ...tiktok].sort((a, b) => b.date.getTime() - a.date.getTime());
    }, [sales, shopeeOrders, lazadaOrders, tikTokOrders]);

    const handleEditOrder = (order: UnifiedOrder) => {
        if (order.source === 'Internal') {
            setEditingOrder(order);
        } else {
            alert("Marketplace orders are automatically synced and cannot be manually edited here.");
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 dark:border-slate-700 pb-6">
                <div>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Monitor and fulfill orders from all channels.</p>
                </div>
                
                <div className="flex flex-wrap items-center gap-3">
                    <button onClick={handleManualSync} disabled={syncing} className="btn btn-secondary btn-sm flex items-center gap-2 hover:text-indigo-600 disabled:opacity-50">
                        {syncing ? <UniversalLoader size="xs" centered={false} label={null} className="shrink-0" /> : <RefreshIcon className="h-4 w-4" />} {syncing ? 'Syncing...' : 'Sync External'}
                    </button>
                    {Object.entries(lastSyncTime).length > 0 && (
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                            Last sync: {new Date(Math.max(...Object.values(lastSyncTime).map(d => d.getTime()))).toLocaleTimeString()}
                        </div>
                    )}
                    {Object.entries(syncStatus).map(([marketplace, status]) => (
                        <span key={marketplace} className={`text-xs px-2 py-1 rounded ${status.success ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'}`}>
                            {marketplace}: {status.message}
                        </span>
                    ))}
                    <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
                        {(['dashboard', 'kanban', 'list', 'processing'] as const).map(v => (
                            <button 
                                key={v} 
                                onClick={() => setView(v)} 
                                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all capitalize ${
                                    view === v 
                                    ? 'bg-white dark:bg-slate-600 text-indigo-600 dark:text-white shadow-sm' 
                                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                                }`}
                            >
                                {v}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            <div className="animate-fade-in">
                {view === 'dashboard' && <TrackDashboard orders={unifiedOrders} />}
                {view === 'kanban' && <TrackKanban orders={unifiedOrders} onUpdateStatus={updateSaleFulfillment} onEdit={handleEditOrder} />}
                {view === 'list' && <TrackList orders={unifiedOrders} sales={sales} currency={getCurrencyConfigFromSettings(appSettings).symbol} onEdit={handleEditOrder} onViewInvoice={setViewingInvoice} />}
                {view === 'processing' && <TrackProcessing orders={unifiedOrders} store={store} currency={getCurrencyConfigFromSettings(appSettings).symbol} />}
            </div>

            {editingOrder && (
                <EditOrderModal 
                    order={editingOrder} 
                    store={store}
                    onClose={() => setEditingOrder(null)} 
                    onSave={(id, status, tracking, carrier) => {
                        updateSaleFulfillment(id, status, tracking, carrier);
                        setEditingOrder(null);
                    }} 
                />
            )}
            {viewingInvoice && (
                <div className="fixed inset-0 bg-black bg-opacity-60 flex justify-center items-center z-50 p-4">
                    <div className={`bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full flex flex-col ${store.appSettings.pos.receiptPaperSize === 'A4' ? 'max-w-5xl h-[95vh]' : 'max-w-2xl h-[90vh]'}`}>
                        <div id="invoice-content" className="flex-1 overflow-y-auto p-4 sm:p-8 bg-white dark:bg-white">
                            <Invoice transaction={viewingInvoice} companyInfo={store.companyInfo} store={store} />
                        </div>
                        <div className="p-4 bg-slate-50 dark:bg-slate-700/50 flex justify-end space-x-2 print:hidden border-t dark:border-slate-700 shrink-0">
                            <button onClick={() => window.print()} className="btn btn-primary">Print</button>
                            <button onClick={() => setViewingInvoice(null)} className="btn btn-secondary">Close</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const mapShopeeStatus = (status: ShopeeOrder['orderStatus']): FulfillmentStatus => {
    switch (status) {
        case 'UNPAID': return 'Pending';
        case 'READY_TO_SHIP': return 'Processing';
        case 'PROCESSED': return 'Processing';
        case 'SHIPPED': return 'Shipped';
        case 'COMPLETED': return 'Delivered';
        case 'IN_CANCEL': 
        case 'CANCELLED': return 'Cancelled';
        default: return 'Pending';
    }
};

const mapLazadaStatus = (status: LazadaOrder['status']): FulfillmentStatus => {
    switch (status) {
        case 'pending': return 'Pending';
        case 'packed': return 'Processing';
        case 'ready_to_ship': return 'Processing';
        case 'shipped': return 'Shipped';
        case 'delivered': return 'Delivered';
        case 'canceled': 
        case 'failed': return 'Cancelled';
        default: return 'Pending';
    }
};

const mapTikTokStatus = (status: string): FulfillmentStatus => {
    switch (status) {
        case 'AWAITING_SHIPMENT': return 'Processing';
        case 'AWAITING_COLLECTION': return 'Processing';
        case 'IN_TRANSIT': return 'Shipped';
        case 'DELIVERED': return 'Delivered';
        case 'COMPLETED': return 'Delivered';
        case 'CANCELLED': return 'Cancelled';
        default: return 'Pending';
    }
};

const TrackDashboard: React.FC<{ orders: UnifiedOrder[] }> = ({ orders }) => {
    const stats = {
        total: orders.length,
        pending: orders.filter(o => o.status === 'Pending').length,
        processing: orders.filter(o => o.status === 'Processing').length,
        shipped: orders.filter(o => o.status === 'Shipped').length,
        delivered: orders.filter(o => o.status === 'Delivered').length,
        issues: orders.filter(o => ['Cancelled', 'Returned'].includes(o.status)).length,
    };

    // Data for Charts
    const channelData = useMemo(() => {
        const counts: Record<string, number> = {};
        orders.forEach(o => {
            const ch = o.channel || 'Unknown';
            counts[ch] = (counts[ch] || 0) + 1;
        });
        return Object.entries(counts).map(([name, value]) => ({ name, value }));
    }, [orders]);

    const statusData = useMemo(() => {
        const counts: Record<string, number> = {};
        orders.forEach(o => {
            counts[o.status] = (counts[o.status] || 0) + 1;
        });
        return Object.entries(counts).map(([name, value]) => ({ name, value }));
    }, [orders]);

    const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#3b82f6'];

    return (
        <div className="space-y-6">
            {/* Stats Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <StatCard title="Pending" value={stats.pending} icon={<ClockIcon className="w-5 h-5 text-amber-600" />} color="bg-amber-50 dark:bg-amber-900/20 border-amber-100 dark:border-amber-800" />
                <StatCard title="Processing" value={stats.processing} icon={<Icon name="package" size={20} className="text-blue-600" />} color="bg-blue-50 dark:bg-blue-900/20 border-blue-100 dark:border-blue-800" />
                <StatCard title="Shipped" value={stats.shipped} icon={<TruckIcon className="w-5 h-5 text-indigo-600" />} color="bg-indigo-50 dark:bg-indigo-900/20 border-indigo-100 dark:border-indigo-800" />
                <StatCard title="Delivered" value={stats.delivered} icon={<CheckCircleIcon className="w-5 h-5 text-green-600" />} color="bg-green-50 dark:bg-green-900/20 border-green-100 dark:border-green-800" />
                <StatCard title="Issues" value={stats.issues} icon={<ExclamationCircleIcon className="w-5 h-5 text-red-600" />} color="bg-red-50 dark:bg-red-900/20 border-red-100 dark:border-red-800" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Channel Chart */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <h2 className="text-lg font-bold mb-6 text-slate-800 dark:text-white">Orders by Channel</h2>
                    <div className="h-72">
                        <Suspense fallback={<ChartFallback />}>
                            <FinancialChart
                                type="bar"
                                data={channelData}
                                layout="vertical"
                                bars={[{ dataKey: 'value', name: 'Orders', fill: '#6366f1' }]}
                                xType="number"
                                yType="category"
                                yDataKey="name"
                                yWidth={100}
                                margin={{ left: 10 }}
                                height={288}
                            />
                        </Suspense>
                    </div>
                </div>

                {/* Status Chart */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <h2 className="text-lg font-bold mb-6 text-slate-800 dark:text-white">Status Breakdown</h2>
                    <div className="h-72">
                        <Suspense fallback={<ChartFallback />}>
                            <FinancialChart
                                type="pie"
                                data={statusData}
                                dataKey="value"
                                nameKey="name"
                                colors={COLORS}
                                innerRadius={60}
                                outerRadius={90}
                                paddingAngle={5}
                                height={288}
                            />
                        </Suspense>
                    </div>
                </div>
            </div>
        </div>
    );
};

const StatCard: React.FC<{ title: string; value: number; icon: React.ReactNode; color: string }> = ({ title, value, icon, color }) => (
    <div className={`p-4 rounded-xl border ${color} flex items-center gap-4 transition-transform hover:scale-[1.02]`}>
        <div className="p-2 bg-white dark:bg-slate-800 rounded-full shadow-sm">
            {icon}
        </div>
        <div>
            <span className="text-2xl font-bold block text-slate-900 dark:text-white">{value}</span>
            <span className="text-xs font-semibold uppercase tracking-wider opacity-60 text-slate-700 dark:text-slate-300">{title}</span>
        </div>
    </div>
);

const TrackKanban: React.FC<{ orders: UnifiedOrder[], onUpdateStatus: (id: string, status: FulfillmentStatus) => void, onEdit: (order: UnifiedOrder) => void }> = ({ orders, onUpdateStatus, onEdit }) => {
    const columns: FulfillmentStatus[] = ['Pending', 'Processing', 'Shipped', 'Delivered'];
    const activeOrders = orders.filter(o => !['Cancelled', 'Returned'].includes(o.status));
    const [draggedOrderId, setDraggedOrderId] = useState<string | null>(null);

    const handleDragStart = (e: React.DragEvent, id: string) => {
        setDraggedOrderId(id);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', id);
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
    };

    const handleDrop = (e: React.DragEvent, status: FulfillmentStatus) => {
        e.preventDefault();
        const id = e.dataTransfer.getData('text/plain');
        if (id) {
             onUpdateStatus(id, status);
        }
        setDraggedOrderId(null);
    };

    return (
        <div className="flex gap-6 overflow-x-auto pb-6 h-[calc(100vh-200px)] items-start">
            {columns.map(status => (
                <div key={status} className="flex-shrink-0 w-80 flex flex-col h-full">
                    <div className="flex justify-between items-center mb-3 px-1">
                        <h3 className="font-bold text-slate-700 dark:text-slate-300">{status}</h3>
                        <span className="bg-slate-200 dark:bg-slate-700 px-2 py-0.5 rounded-full text-xs font-bold text-slate-600 dark:text-slate-400">{activeOrders.filter(o => o.status === status).length}</span>
                    </div>
                    <div 
                        className={`flex-1 bg-slate-100/50 dark:bg-slate-800/50 rounded-xl p-3 overflow-y-auto space-y-3 border border-slate-200 dark:border-slate-700 transition-colors ${draggedOrderId ? 'bg-indigo-50/50 dark:bg-indigo-900/10' : ''}`}
                        onDragOver={handleDragOver}
                        onDrop={(e) => handleDrop(e, status)}
                    >
                        {activeOrders.filter(o => o.status === status).map(order => (
                            <div 
                                key={order.id} 
                                draggable={order.source === 'Internal'}
                                onDragStart={(e) => handleDragStart(e, order.id)}
                                onClick={() => order.source === 'Internal' && onEdit(order)}
                                className={`bg-white dark:bg-slate-700 p-4 rounded-lg shadow-sm border border-slate-200 dark:border-slate-600 group transition-all
                                    ${order.source === 'Internal' ? 'cursor-pointer hover:ring-2 hover:ring-indigo-500 hover:shadow-md' : 'cursor-default opacity-80'}
                                    ${draggedOrderId === order.id ? 'opacity-40 rotate-2 scale-95' : ''}
                                `}
                            >
                                <div className="flex justify-between items-start mb-2">
                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                                        order.channel === 'Shopee' ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300' : 
                                        order.channel === 'Lazada' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' : 
                                        order.channel === 'POS' ? 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300' :
                                        'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300'
                                    }`}>{order.channel}</span>
                                    <span className="text-[10px] text-slate-400">{parseSaleDate(order.date)?.toLocaleDateString() || 'N/A'}</span>
                                </div>
                                
                                <div className="mb-2">
                                    <div className="font-bold text-sm text-slate-800 dark:text-white">{order.customer}</div>
                                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">{order.id}</div>
                                </div>
                                
                                <div className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 mb-3 p-2 bg-slate-50 dark:bg-slate-800 rounded border border-slate-100 dark:border-slate-600">
                                    {order.items}
                                </div>
                                
                                {order.source === 'Internal' ? (
                                    <div className="flex justify-between items-center pt-2 border-t dark:border-slate-600">
                                        <span className="text-[10px] text-slate-400">{order.trackingNumber || 'No Tracking'}</span>
                                        <span className="text-xs text-indigo-600 font-medium flex items-center gap-1">
                                            Edit Details
                                            <Icon name="pencil" size={12} />
                                        </span>
                                    </div>
                                ) : (
                                    <div className="pt-2 border-t dark:border-slate-600 text-center">
                                        <span className="text-[10px] text-slate-400 italic">Synced from Marketplace</span>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
};

const TrackList: React.FC<{ orders: UnifiedOrder[], sales: SaleTransaction[], currency: string, onEdit: (order: UnifiedOrder) => void, onViewInvoice: (sale: SaleTransaction) => void }> = ({ orders, sales, currency, onEdit, onViewInvoice }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('All');
    const [channelFilter, setChannelFilter] = useState('All');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    const filteredOrders = useMemo(() => {
        return orders.filter(o => {
            const matchesSearch = o.id.toLowerCase().includes(searchTerm.toLowerCase()) || o.customer.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesStatus = statusFilter === 'All' || o.status === statusFilter;
            const matchesChannel = channelFilter === 'All' || o.channel === channelFilter;
            
            let matchesDate = true;
            if (startDate) matchesDate = matchesDate && o.date >= new Date(startDate);
            if (endDate) {
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                matchesDate = matchesDate && o.date <= end;
            }

            return matchesSearch && matchesStatus && matchesChannel && matchesDate;
        });
    }, [orders, searchTerm, statusFilter, channelFilter, startDate, endDate]);

    const clearFilters = () => {
        setSearchTerm('');
        setStatusFilter('All');
        setChannelFilter('All');
        setStartDate('');
        setEndDate('');
    }
    const activeFilterCount =
        (searchTerm.trim() ? 1 : 0) +
        (statusFilter !== 'All' ? 1 : 0) +
        (channelFilter !== 'All' ? 1 : 0) +
        (startDate ? 1 : 0) +
        (endDate ? 1 : 0);

    return (
        <div className="space-y-4">
            <CompactFilterBar
                title="Filter Orders"
                subtitle="Use the same compact filter pattern for order search, fulfillment state, channel, and date window."
                onReset={clearFilters}
                resetLabel="Reset Filters"
                activeFilterCount={activeFilterCount}
                summary={(
                    <div className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-900/70 dark:text-slate-300">
                        {filteredOrders.length} results
                    </div>
                )}
            >
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
                    <CompactFilterField label="Search" className="lg:col-span-2">
                        <CompactFilterInput
                            type="text"
                            placeholder="Order ID or Customer..."
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                        />
                    </CompactFilterField>
                    <CompactFilterField label="Status">
                        <CompactFilterSelect value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                            <option value="All">All Statuses</option>
                            {['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Returned'].map(s => <option key={s} value={s}>{s}</option>)}
                        </CompactFilterSelect>
                    </CompactFilterField>
                    <CompactFilterField label="Channel">
                        <CompactFilterSelect value={channelFilter} onChange={e => setChannelFilter(e.target.value)}>
                            <option value="All">All Channels</option>
                            {Array.from(new Set(orders.map(o => o.channel))).map(c => <option key={c} value={c}>{c}</option>)}
                        </CompactFilterSelect>
                    </CompactFilterField>
                    <CompactFilterField label="From Date">
                        <CompactFilterInput type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
                    </CompactFilterField>
                    <CompactFilterField label="To Date">
                        <CompactFilterInput type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
                    </CompactFilterField>
                </div>
            </CompactFilterBar>

            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 uppercase text-xs tracking-wider">
                            <tr>
                                <th className="p-4">ID</th>
                                <th className="p-4">Date</th>
                                <th className="p-4">Channel</th>
                                <th className="p-4">Customer</th>
                                <th className="p-4">Items</th>
                                <th className="p-4">Total</th>
                                <th className="p-4">Status</th>
                                <th className="p-4">Tracking</th>
                                <th className="p-4 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                            {filteredOrders.map(order => {
                                const internalSale = order.source === 'Internal' ? order.originalOrder as SaleTransaction : undefined;
                                const originalSale = internalSale?.originalSaleId ? sales.find(sale => sale.id === internalSale.originalSaleId) : undefined;
                                return (
                                <tr key={order.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                                    <td className="p-4 font-mono text-xs font-medium text-slate-700 dark:text-slate-300">{order.id}</td>
                                    <td className="p-4 text-slate-500 whitespace-nowrap">{parseSaleDate(order.date)?.toLocaleDateString() || 'N/A'}</td>
                                    <td className="p-4">
                                        <span className={`text-[10px] font-bold px-2 py-1 rounded uppercase ${
                                            order.channel === 'Shopee' ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300' : 
                                            order.channel === 'Lazada' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' : 
                                            order.channel === 'POS' ? 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300' :
                                            'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300'
                                        }`}>{order.channel}</span>
                                    </td>
                                    <td className="p-4 font-medium text-slate-800 dark:text-white">{order.customer}</td>
                                    <td className="p-4 max-w-xs truncate text-slate-600 dark:text-slate-400" title={order.items}>{order.items}</td>
                                    <td className="p-4 font-bold text-slate-900 dark:text-white">{currency}{order.total.toFixed(2)}</td>
                                    <td className="p-4">
                                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                                            order.status === 'Delivered' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' :
                                            order.status === 'Shipped' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400' :
                                            ['Cancelled', 'Returned'].includes(order.status) ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' :
                                            'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                                        }`}>{order.status}</span>
                                    </td>
                                    <td className="p-4 text-xs">
                                        {order.trackingNumber ? (
                                            <div>
                                                <span className="font-mono font-medium text-slate-700 dark:text-slate-300">{order.trackingNumber}</span>
                                                {order.carrier && <div className="text-[10px] text-slate-400 uppercase">{order.carrier}</div>}
                                            </div>
                                        ) : <span className="text-slate-400">-</span>}
                                    </td>
                                    <td className="p-4 text-right">
                                        {order.source === 'Internal' ? (
                                            <div className="flex justify-end gap-2">
                                                <button onClick={() => onViewInvoice(internalSale!)} className="btn btn-secondary btn-sm">View</button>
                                                {originalSale && <button onClick={() => onViewInvoice(originalSale)} className="btn btn-ghost btn-sm text-indigo-600">Original</button>}
                                                <button onClick={() => onEdit(order)} className="btn btn-ghost btn-sm text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-900/20">Edit</button>
                                            </div>
                                        ) : (
                                            <span className="text-xs text-slate-400 italic">Synced</span>
                                        )}
                                    </td>
                                </tr>
                                );
                            })}
                            {filteredOrders.length === 0 && <tr><td colSpan={9} className="p-8 text-center text-slate-500">No orders found matching filters.</td></tr>}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

const EditOrderModal: React.FC<{ 
    order: UnifiedOrder, 
    store: AppStore,
    onClose: () => void, 
    onSave: (id: string, status: FulfillmentStatus, tracking: string, carrier: string) => void 
}> = ({ order, store, onClose, onSave }) => {
    const [status, setStatus] = useState<FulfillmentStatus>(order.status);
    const [tracking, setTracking] = useState(order.trackingNumber || '');
    const [carrier, setCarrier] = useState(order.carrier || '');
    
    // Quality Checkpoints state
    const [checkpoints, setCheckpoints] = useState(store.appSettings.qualityCheckpoints.map(qc => ({
        ...qc,
        result: 'Pass' as 'Pass' | 'Fail',
        remark: ''
    })));
    
    // Reminders state
    const [reminders, setReminders] = useState({
        saveMedia: false,
        informCustomer: false
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        
        // In a real implementation, you would save this data to the order
        // For now, we'll just call the existing onSave function
        // But we'll also log the quality checkpoints and reminders for demonstration
        console.log('Quality Checkpoints:', checkpoints);
        console.log('Reminders:', reminders);
        
        // Here you would typically update the order with the quality checkpoints data
        // For example: updateOrderWithQualityCheckpoints(order.id, checkpoints, reminders)
        
        onSave(order.id, status, tracking, carrier);
    };
    
    // Close modal when clicking outside
    const handleBackdropClick = (e: React.MouseEvent) => {
        if (e.target === e.currentTarget) {
            onClose();
        }
    };
    
    const statuses: FulfillmentStatus[] = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Returned'];

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-4 overflow-y-auto" onClick={handleBackdropClick}>
            <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-md border border-slate-200 dark:border-slate-700 relative my-8 max-h-[calc(100vh-4rem)] flex flex-col">
                <div className="flex justify-between items-center p-6 pb-4 border-b border-slate-200 dark:border-slate-700">
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">Update Order #{order.id}</h2>
                    <button 
                        onClick={onClose} 
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 text-2xl leading-none w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                        aria-label="Close"
                    >
                        <Icon name="x" size={20} />
                    </button>
                </div>
                <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
                    <div className="overflow-y-auto p-6 flex-1">
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Fulfillment Status</label>
                            <select value={status} onChange={e => setStatus(e.target.value as FulfillmentStatus)} className="input-field w-full">
                                {statuses.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                            <p className="text-[10px] text-slate-400 mt-1">Changing to "Cancelled" or "Returned" will restock items.</p>
                        </div>
                        
                        {/* Quality Checkpoints */}
                        <div className="border rounded-lg border-slate-200 dark:border-slate-700 overflow-hidden mt-6">
                            <div className="bg-slate-50 dark:bg-slate-700/30 px-4 py-2 border-b border-slate-200 dark:border-slate-700">
                                <h3 className="font-medium text-slate-900 dark:text-white">Quality Checkpoints</h3>
                            </div>
                            <div className="p-4 space-y-4 max-h-60 overflow-y-auto">
                                {checkpoints.length > 0 ? (
                                    checkpoints.map((checkpoint, index) => (
                                        <div key={checkpoint.id} className="grid grid-cols-12 gap-3 items-center">
                                            <div className="col-span-4">
                                                <label className="block text-sm font-medium text-slate-900 dark:text-white">
                                                    {checkpoint.name}
                                                    {checkpoint.required && <span className="text-red-500 ml-1">*</span>}
                                                </label>
                                                {checkpoint.description && (
                                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{checkpoint.description}</p>
                                                )}
                                            </div>
                                            <div className="col-span-3">
                                                <select 
                                                    value={checkpoint.result}
                                                    onChange={(e) => {
                                                        const newCheckpoints = [...checkpoints];
                                                        newCheckpoints[index].result = e.target.value as 'Pass' | 'Fail';
                                                        setCheckpoints(newCheckpoints);
                                                    }}
                                                    className="input-field w-full text-sm"
                                                >
                                                    <option value="Pass">Pass</option>
                                                    <option value="Fail">Fail</option>
                                                </select>
                                            </div>
                                            <div className="col-span-5">
                                                <input 
                                                    type="text" 
                                                    value={checkpoint.remark}
                                                    onChange={(e) => {
                                                        const newCheckpoints = [...checkpoints];
                                                        newCheckpoints[index].remark = e.target.value;
                                                        setCheckpoints(newCheckpoints);
                                                    }}
                                                    placeholder="Remark (optional)"
                                                    className="input-field w-full text-sm"
                                                />
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-2">
                                        No quality checkpoints configured. You can configure them in Settings &gt; Inventory.
                                    </p>
                                )}
                            </div>
                        </div>
                        
                        {/* Reminders */}
                        <div className="border rounded-lg border-slate-200 dark:border-slate-700 overflow-hidden mt-6">
                            <div className="bg-slate-50 dark:bg-slate-700/30 px-4 py-2 border-b border-slate-200 dark:border-slate-700">
                                <h3 className="font-medium text-slate-900 dark:text-white">Reminders</h3>
                            </div>
                            <div className="p-4 space-y-3">
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input 
                                        type="checkbox" 
                                        checked={reminders.saveMedia}
                                        onChange={(e) => setReminders({...reminders, saveMedia: e.target.checked})}
                                        className="form-checkbox"
                                    />
                                    <span className="text-sm text-slate-900 dark:text-white">Save Photos & Videos</span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input 
                                        type="checkbox" 
                                        checked={reminders.informCustomer}
                                        onChange={(e) => setReminders({...reminders, informCustomer: e.target.checked})}
                                        className="form-checkbox"
                                    />
                                    <span className="text-sm text-slate-900 dark:text-white">Inform Customer in Advance (in case of issues)</span>
                                </label>
                            </div>
                        </div>
                        
                        <div className="mt-6">
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Tracking Number</label>
                            <input type="text" value={tracking} onChange={e => setTracking(e.target.value)} placeholder="e.g. TH123456789" className="input-field w-full" />
                        </div>
                        <div className="mt-4">
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Carrier</label>
                            <input type="text" value={carrier} onChange={e => setCarrier(e.target.value)} placeholder="e.g. Kerry Express, Flash" className="input-field w-full" />
                        </div>
                    </div>
                    <div className="flex justify-end gap-3 p-6 pt-4 border-t dark:border-slate-700">
                        <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
                        <button type="submit" className="btn btn-primary">Save Changes</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

const TrackProcessing: React.FC<{ orders: UnifiedOrder[], store: AppStore, currency: string }> = ({ orders, store, currency }) => {
    const processingOrders = orders.filter(order => order.status === 'Processing');
    
    // Get assigned processor for an order
    const getAssignedProcessor = (orderId: string) => {
        const assignment = store.processingAssignments[orderId];
        if (assignment && !assignment.completedAt) {
            const user = store.users.find(u => u.id === assignment.userId);
            return user ? user.name : 'Unknown User';
        }
        return null;
    };
    
    // Get completion status
    const isCompleted = (orderId: string) => {
        const assignment = store.processingAssignments[orderId];
        return assignment?.completedAt ? true : false;
    };
    
    // Handle assign processor
    const handleAssignProcessor = (orderId: string) => {
        const userId = prompt('Enter User ID to assign this order to:');
        if (userId) {
            const userExists = store.users.some(u => u.id === userId);
            if (userExists) {
                store.assignOrderProcessor(orderId, userId);
            } else {
                alert('User not found!');
            }
        }
    };
    
    // Handle complete processing
    const handleCompleteProcessing = (orderId: string) => {
        if (window.confirm('Mark this order as completed?')) {
            store.completeOrderProcessing(orderId);
        }
    };
    
    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Processing Orders</h2>
                <div className="text-sm text-slate-500 dark:text-slate-400">
                    {processingOrders.length} orders to process
                </div>
            </div>
            
            {processingOrders.length === 0 ? (
                <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-12 text-center">
                    <Icon name="package" size={48} className="text-slate-400" />
                    <h3 className="mt-2 text-sm font-medium text-slate-900 dark:text-white">No processing orders</h3>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        All orders have been processed or there are no orders in processing status.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {processingOrders.map(order => {
                        const assignedProcessor = getAssignedProcessor(order.id);
                        const completed = isCompleted(order.id);
                        
                        return (
                            <div key={order.id} className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                                <div className="p-5 border-b border-slate-200 dark:border-slate-700">
                                    <div className="flex justify-between items-start">
                                        <div>
                                            <h3 className="font-bold text-slate-900 dark:text-white">#{order.id}</h3>
                                            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{order.customer}</p>
                                        </div>
                                        <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                                            order.channel === 'Shopee' ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300' : 
                                            order.channel === 'Lazada' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' : 
                                            order.channel === 'POS' ? 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300' :
                                            'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300'
                                        }`}>
                                            {order.channel}
                                        </span>
                                    </div>
                                    
                                    <div className="mt-4">
                                        <p className="text-lg font-bold text-slate-900 dark:text-white">{currency}{order.total.toFixed(2)}</p>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                            {parseSaleDate(order.date)?.toLocaleDateString() || 'N/A'} • {order.items.split(',').length} items
                                        </p>
                                    </div>
                                </div>
                                
                                <div className="p-5 bg-slate-50 dark:bg-slate-700/30">
                                    <div className="space-y-3">
                                        {assignedProcessor ? (
                                            <div className="flex justify-between items-center">
                                                <div>
                                                    <p className="text-xs text-slate-500 dark:text-slate-400">Assigned to</p>
                                                    <p className="font-medium text-slate-900 dark:text-white">{assignedProcessor}</p>
                                                </div>
                                                {completed ? (
                                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">
                                                        Completed
                                                    </span>
                                                ) : (
                                                    <button 
                                                        onClick={() => handleCompleteProcessing(order.id)}
                                                        className="btn btn-sm btn-primary"
                                                    >
                                                        Mark Complete
                                                    </button>
                                                )}
                                            </div>
                                        ) : (
                                            <button 
                                                onClick={() => handleAssignProcessor(order.id)}
                                                className="w-full btn btn-secondary btn-sm"
                                            >
                                                Assign Processor
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

// Icons
const ClockIcon = ({className}: {className?: string}) => <Icon name="clock" className={className} />;
const PackageIcon = ({className}: {className?: string}) => <Icon name="package" className={className} />;
const TruckIcon = ({className}: {className?: string}) => <Icon name="truck" className={className} />;
const CheckCircleIcon = ({className}: {className?: string}) => <Icon name="check-circle" className={className} />;
const ExclamationCircleIcon = ({className}: {className?: string}) => <Icon name="exclamation-circle" className={className} />;
const RefreshIcon = ({className}: {className?: string}) => <Icon name="refresh" className={className} />;

export default Track;

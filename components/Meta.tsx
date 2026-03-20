
import React, { useState, useMemo } from 'react';
import type { AppStore, MetaSettings, Product } from '../types';
import { 
    XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, 
    BarChart, Bar, PieChart, Pie, Cell, Legend 
} from 'recharts';
import CompactTabs from './CompactTabs';
import { Icon } from './icons';
import { useMetaAnalytics } from '../hooks/useMetaAnalytics';
import { useMetaAudience } from '../hooks/useMetaAudience';

const Meta: React.FC<{ store: AppStore }> = ({ store }) => {
    const { metaSettings, updateMetaSettings, syncMetaCatalog, products, appSettings, syncProductMarketingToMeta } = store;
    const [activeTab, setActiveTab] = useState<'dashboard' | 'catalog' | 'ads' | 'audience' | 'pixel' | 'settings'>('dashboard');
    
    useMetaAnalytics();
    useMetaAudience();

    if (!metaSettings.isConnected && activeTab !== 'settings') {
        return (
            <div className="h-full flex flex-col items-center justify-center p-8 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="bg-gradient-to-br from-[#1877F2] to-[#0057b7] p-8 rounded-[2rem] mb-8 ring-8 ring-blue-50 dark:ring-blue-900/10 shadow-xl shadow-blue-200 dark:shadow-none">
                    <MetaLogo className="h-24 w-24 text-white" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-4">Meta Business Suite</h2>
                <p className="text-slate-500 dark:text-slate-400 max-w-lg text-center text-lg mb-10 leading-relaxed">
                    Unlock the power of the Graph API. Sync your ERP catalog to Commerce Manager, run targeted ad campaigns, and analyze audience insights in real-time.
                </p>
                <div className="flex flex-col sm:flex-row gap-4 w-full max-w-md">
                    <button onClick={() => setActiveTab('settings')} className="flex-1 btn btn-primary bg-[#1877F2] hover:bg-[#166fe5] border-transparent text-white text-lg py-3 shadow-lg shadow-blue-200 dark:shadow-none transition-transform hover:scale-105">
                        Connect Assets
                    </button>
                    <button onClick={() => updateMetaSettings({ isConnected: true })} className="flex-1 btn btn-secondary text-lg py-3">
                        Demo Dashboard
                    </button>
                </div>
                <div className="mt-8 flex gap-6 text-xs text-slate-400 font-medium uppercase tracking-widest">
                    <span className="flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-green-500"></div> Commerce API</span>
                    <span className="flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-green-500"></div> Marketing API</span>
                    <span className="flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-green-500"></div> Insights API</span>
                </div>
            </div>
        );
    }

    const tabs = [
        { id: 'dashboard', label: 'Overview' },
        { id: 'catalog', label: 'Catalog Manager' },
        { id: 'ads', label: 'Ad Center' },
        { id: 'audience', label: 'Audience' },
        { id: 'pixel', label: 'Pixel & Events' },
        { id: 'settings', label: 'Settings' },
    ];

    return (
        <div className="space-y-8 animate-fade-in">
            {/* Header */}
            <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-6 border-b border-slate-200 dark:border-slate-700 pb-6 w-full">
                <div>
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-[#1877F2] rounded-lg shadow-md">
                            <MetaLogo className="h-6 w-6 text-white" />
                        </div>
                        Meta Business
                    </div>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 ml-14">
                        Connected to: <span className="font-bold text-slate-700 dark:text-slate-300">JM505 Official Page</span> • ID: {metaSettings.pageId || 'Pending'}
                    </p>
                </div>
                
                <div className="w-full xl:w-auto overflow-hidden">
                    <CompactTabs 
                      tabs={tabs}
                      activeTab={activeTab}
                      onTabChange={setActiveTab}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 w-full"
                    />
                </div>
            </div>

            {/* Content Views */}
            <div className="min-h-[500px]">
                {activeTab === 'dashboard' && <MetaDashboard store={store} />}
                {activeTab === 'catalog' && <MetaCatalogView products={products} syncCatalog={syncMetaCatalog} settings={metaSettings} currency={appSettings.financials.currencySymbol} syncProductMarketingToMeta={syncProductMarketingToMeta} />}
                {activeTab === 'ads' && <MetaAdsManager products={products} currency={appSettings.financials.currencySymbol} />}
                {activeTab === 'audience' && <MetaAudienceInsights store={store} />}
                {activeTab === 'pixel' && <MetaPixelTester />}
                {activeTab === 'settings' && <MetaSettingsView settings={metaSettings} onSave={updateMetaSettings} />}
            </div>
        </div>
    );
};

// --- 1. Dashboard View ---
const MetaDashboard: React.FC<{ store: any }> = ({ store }) => {
    // Use actual Meta analytics data from store
    const data = store.metaAnalyticsData || [];

    return (
        <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard 
                    title="Total Reach" 
                    value={store.metaAnalyticsData?.[0]?.reach?.toLocaleString() || '0'} 
                    change="+12.5%" 
                    trend="up"
                    icon={<GlobeIcon className="h-6 w-6 text-white"/>} 
                    color="bg-gradient-to-br from-blue-500 to-blue-600" 
                />
                <StatCard 
                    title="Ad Impressions" 
                    value={store.metaAnalyticsData?.[0]?.impressions?.toLocaleString() || '0'} 
                    change="+5.2%" 
                    trend="up"
                    icon={<EyeIcon className="h-6 w-6 text-white"/>} 
                    color="bg-gradient-to-br from-purple-500 to-purple-600" 
                />
                <StatCard 
                    title="ROAS" 
                    value={`${store.metaAnalyticsData?.[0]?.roas?.toFixed(1) || '0'}x`} 
                    change="+0.4%" 
                    trend="up"
                    icon={<ChartBarIcon className="h-6 w-6 text-white"/>} 
                    color="bg-gradient-to-br from-emerald-500 to-emerald-600" 
                />
                <StatCard 
                    title="Catalog Items" 
                    value={store.products?.length?.toString() || '0'} 
                    change="Synced" 
                    trend="neutral"
                    icon={<TagIcon className="h-6 w-6 text-white"/>} 
                    color="bg-gradient-to-br from-slate-700 to-slate-800" 
                />
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Main Chart */}
                <div className="lg:col-span-2 bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <div className="flex justify-between items-center mb-6">
                        <div>
                            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Page Performance</h2>
                            <p className="text-xs text-slate-500">Reach vs Engagement (Last 7 Days)</p>
                        </div>
                        <select className="input-field w-32 py-1 text-xs">
                            <option>Last 7 Days</option>
                            <option>Last 28 Days</option>
                        </select>
                    </div>
                    <div className="h-80">
                        <ResponsiveContainer width="100%" height={288}>
                            <AreaChart data={data}>
                                <defs>
                                    <linearGradient id="colorReach" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.1}/>
                                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                                    </linearGradient>
                                    <linearGradient id="colorEngage" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.1}/>
                                        <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(128,128,128,0.1)" />
                                <XAxis dataKey="name" tick={{fontSize: 12, fill: '#94a3b8'}} axisLine={false} tickLine={false} />
                                <YAxis tick={{fontSize: 12, fill: '#94a3b8'}} axisLine={false} tickLine={false} />
                                <Tooltip 
                                    contentStyle={{borderRadius: '12px', border: 'none', backgroundColor: '#1e293b', color: '#fff', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'}} 
                                />
                                <Legend />
                                <Area type="monotone" dataKey="reach" stroke="#3b82f6" strokeWidth={3} fillOpacity={1} fill="url(#colorReach)" name="Reach" />
                                <Area type="monotone" dataKey="engagement" stroke="#8b5cf6" strokeWidth={3} fillOpacity={1} fill="url(#colorEngage)" name="Engagement" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Notifications / Activity */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Latest Notifications</h2>
                    <div className="space-y-4 flex-1 overflow-y-auto pr-2 custom-scrollbar">
                        <ActivityItem 
                            icon={<CheckCircleIcon className="w-4 h-4 text-green-500" />}
                            title="Catalog Sync Successful" 
                            desc="142 items updated in Commerce Manager."
                            time="2h ago" 
                        />
                        <ActivityItem 
                            icon={<MegaphoneIcon className="w-4 h-4 text-blue-500" />}
                            title="Ad Approved" 
                            desc="'Summer Sale Promo' is now active."
                            time="5h ago" 
                        />
                        <ActivityItem 
                            icon={<ExclamationIcon className="w-4 h-4 text-amber-500" />}
                            title="Pixel Warning" 
                            desc="Purchase event value mismatch detected."
                            time="1d ago" 
                        />
                        <ActivityItem 
                            icon={<Icon name="users" size={16} className="text-indigo-500" />}
                            title="New Follower Milestone" 
                            desc="You reached 10k followers!"
                            time="2d ago" 
                        />
                    </div>
                    <button className="w-full mt-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700/50 rounded-lg transition-colors">
                        View All Activity
                    </button>
                </div>
            </div>
        </div>
    );
};

// --- 2. Catalog View ---
const MetaCatalogView: React.FC<{ products: Product[], syncCatalog: () => void, settings: MetaSettings, currency: string, syncProductMarketingToMeta: (productId: string) => Promise<void> }> = ({ products, syncCatalog, settings, currency, syncProductMarketingToMeta }) => {
    const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set());
    const [isSyncing, setIsSyncing] = useState(false);
    const [filterIssues, setFilterIssues] = useState(false);

    // Simulated validation logic
    const getProductStatus = (p: Product) => {
        if (!p.description || p.description.length < 20) return { status: 'Warning', issue: 'Description too short' };
        if (p.images.length === 0) return { status: 'Error', issue: 'Missing image' };
        if (!p.variants[0]?.sku) return { status: 'Error', issue: 'Missing SKU' };
        return { status: 'Ready', issue: '' };
    };

    const displayProducts = filterIssues 
        ? products.filter(p => getProductStatus(p).status !== 'Ready')
        : products;

    const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.checked) setSelectedProducts(new Set(displayProducts.map(p => p.id)));
        else setSelectedProducts(new Set());
    };

    const handleSync = () => {
        if (selectedProducts.size === 0) return alert("Please select products to sync.");
        setIsSyncing(true);
        setTimeout(() => {
            syncCatalog();
            setIsSyncing(false);
            alert(`Pushed ${selectedProducts.size} items to Meta Commerce Manager.`);
            setSelectedProducts(new Set());
        }, 1500);
    };

    const handleSyncMarketingToMeta = async () => {
        if (selectedProducts.size === 0) return alert("Please select products to sync marketing content.");
        
        setIsSyncing(true);
        
        try {
            // Sync marketing content for each selected product
            for (const productId of Array.from(selectedProducts)) {
                await syncProductMarketingToMeta(productId);
            }
            
            alert(`Successfully synced marketing content for ${selectedProducts.size} products to Meta!`);
            setSelectedProducts(new Set());
        } catch (error) {
            console.error('Marketing sync error:', error);
            alert('Failed to sync marketing content to Meta. Please check the console for details.');
        } finally {
            setIsSyncing(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Catalog Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <div>
                        <p className="text-sm text-slate-500">Total Items</p>
                        <p className="text-2xl font-bold text-slate-900 dark:text-white">{products.length}</p>
                    </div>
                    <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-blue-600">
                        <TagIcon className="h-6 w-6"/>
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <div>
                        <p className="text-sm text-slate-500">Diagnostics Issues</p>
                        <p className="text-2xl font-bold text-amber-500">{products.filter(p => getProductStatus(p).status !== 'Ready').length}</p>
                    </div>
                    <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg text-amber-500">
                        <ExclamationIcon className="h-6 w-6"/>
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <div>
                        <p className="text-sm text-slate-500">Last Sync</p>
                        <p className="text-xl font-bold text-slate-900 dark:text-white">Just now</p>
                    </div>
                    <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg text-green-600">
                        <CheckCircleIcon className="h-6 w-6"/>
                    </div>
                </div>
            </div>

            {/* Toolbar */}
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-wrap justify-between items-center gap-4 sticky top-0 z-10">
                <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" className="form-checkbox text-blue-600 rounded" checked={filterIssues} onChange={e => setFilterIssues(e.target.checked)} />
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Show Issues Only</span>
                    </label>
                    <div className="h-6 w-px bg-slate-200 dark:bg-slate-700"></div>
                    <span className="text-sm font-medium text-slate-500">{selectedProducts.size} selected</span>
                </div>
                <div className="flex gap-3">
                    <button 
                        onClick={handleSyncMarketingToMeta} 
                        disabled={isSyncing || selectedProducts.size === 0}
                        className="btn btn-secondary bg-purple-600 hover:bg-purple-700 text-white disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
                    >
                        {isSyncing ? 'Syncing...' : 'Sync Marketing'}
                    </button>
                    <button 
                        onClick={handleSync} 
                        disabled={isSyncing || selectedProducts.size === 0}
                        className="btn btn-primary bg-[#1877F2] hover:bg-[#166fe5] text-white disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
                    >
                        {isSyncing ? 'Pushing...' : 'Push to Facebook/Instagram'}
                    </button>
                </div>
            </div>

            {/* Table */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                        <tr>
                            <th className="p-4 w-10"><input type="checkbox" className="form-checkbox text-blue-600 rounded" onChange={handleSelectAll} checked={displayProducts.length > 0 && selectedProducts.size === displayProducts.length} /></th>
                            <th className="p-4">Product</th>
                            <th className="p-4">Brand</th>
                            <th className="p-4 text-right">Price</th>
                            <th className="p-4 text-center">Stock</th>
                            <th className="p-4">Meta Status</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                        {displayProducts.map(p => {
                            const { status, issue } = getProductStatus(p);
                            return (
                                <tr key={p.id} className={`hover:bg-slate-50 dark:hover:bg-slate-700/30 ${selectedProducts.has(p.id) ? 'bg-blue-50 dark:bg-blue-900/10' : ''}`}>
                                    <td className="p-4"><input type="checkbox" className="form-checkbox text-blue-600 rounded" checked={selectedProducts.has(p.id)} onChange={() => {
                                        const newSet = new Set(selectedProducts);
                                        if(newSet.has(p.id)) newSet.delete(p.id); else newSet.add(p.id);
                                        setSelectedProducts(newSet);
                                    }} /></td>
                                    <td className="p-4">
                                        <div className="font-medium text-slate-900 dark:text-white">{p.name}</div>
                                        <div className="text-xs text-slate-500 font-mono">{p.id}</div>
                                    </td>
                                    <td className="p-4">{p.brand}</td>
                                    <td className="p-4 text-right font-mono">{currency}{p.variants[0]?.salePrice.toFixed(2)}</td>
                                    <td className="p-4 text-center">{p.variants.reduce((acc, v) => acc + v.quantity, 0)}</td>
                                    <td className="p-4">
                                        {status === 'Ready' ? (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                                                <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span> Ready
                                            </span>
                                        ) : (
                                            <div className="flex items-center gap-2 text-xs text-red-600 dark:text-red-400 font-medium bg-red-50 dark:bg-red-900/20 px-3 py-1 rounded-full w-fit">
                                                <ExclamationIcon className="w-3.5 h-3.5"/> {issue}
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            )
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

// --- 3. Ads Manager View ---
const MetaAdsManager: React.FC<{ products: Product[], currency: string }> = ({ products, currency }) => {
    const [view, setView] = useState<'list' | 'create'>('list');
    
    // Mock Campaigns
    const campaigns = [
        { id: 'CMP-001', name: 'Summer Sale 2024', status: 'Active', objective: 'Sales', spend: 1250.00, roas: 4.2, impressions: 45000 },
        { id: 'CMP-002', name: 'New Arrivals - Laptops', status: 'Active', objective: 'Traffic', spend: 850.50, roas: 2.1, impressions: 32000 },
        { id: 'CMP-003', name: 'Retargeting - Cart Abandon', status: 'Paused', objective: 'Sales', spend: 320.00, roas: 5.5, impressions: 12000 },
    ];

    if (view === 'create') {
        return <CreateAdWizard products={products} currency={currency} onBack={() => setView('list')} />;
    }

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">Ad Campaigns</h2>
                <button onClick={() => setView('create')} className="btn btn-primary bg-green-600 hover:bg-green-700 text-white flex items-center gap-2">
                    <Icon name="plus" size={20}/> Create Campaign
                </button>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                        <tr>
                            <th className="p-4">Switch</th>
                            <th className="p-4">Campaign Name</th>
                            <th className="p-4">Delivery</th>
                            <th className="p-4 text-right">Amount Spent</th>
                            <th className="p-4 text-right">ROAS</th>
                            <th className="p-4 text-right">Impressions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                        {campaigns.map(camp => (
                            <tr key={camp.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                                <td className="p-4">
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input type="checkbox" className="sr-only peer" checked={camp.status === 'Active'} readOnly />
                                        <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
                                    </label>
                                </td>
                                <td className="p-4">
                                    <div className="font-bold text-slate-900 dark:text-white">{camp.name}</div>
                                    <div className="text-xs text-slate-500">{camp.id} • {camp.objective}</div>
                                </td>
                                <td className="p-4">
                                    <span className={`text-[10px] uppercase font-bold px-2 py-1 rounded-full ${camp.status === 'Active' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400'}`}>
                                        {camp.status}
                                    </span>
                                </td>
                                <td className="p-4 text-right font-mono">{currency}{camp.spend.toFixed(2)}</td>
                                <td className="p-4 text-right font-bold text-blue-600">{camp.roas}x</td>
                                <td className="p-4 text-right text-slate-500">{camp.impressions.toLocaleString()}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

// Wizard Sub-component for Ads
const CreateAdWizard: React.FC<{ products: Product[], currency: string, onBack: () => void }> = ({ products, currency, onBack }) => {
    const [step, setStep] = useState(1);
    const [objective, setObjective] = useState('OUTCOME_SALES');
    const [selectedProduct, setSelectedProduct] = useState<string>('');
    const [budget, setBudget] = useState(20);

    const steps = [
        { num: 1, title: 'Objective' },
        { num: 2, title: 'Ad Set' },
        { num: 3, title: 'Creative' }
    ];

    const currentProduct = products.find(p => p.id === selectedProduct);

    return (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col h-[600px]">
            {/* Wizard Header */}
            <div className="bg-slate-50 dark:bg-slate-900/50 p-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center">
                <h3 className="font-bold text-lg text-slate-900 dark:text-white">Create Campaign</h3>
                <div className="flex items-center gap-2">
                    {steps.map(s => (
                        <div key={s.num} className={`flex items-center gap-2 text-sm ${step === s.num ? 'text-blue-600 font-bold' : 'text-slate-400'}`}>
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${step === s.num ? 'bg-blue-600 text-white' : 'bg-slate-200 dark:bg-slate-700'}`}>
                                {s.num}
                            </div>
                            <span className="hidden sm:block">{s.title}</span>
                            {s.num < 3 && <div className="w-8 h-px bg-slate-300 mx-2"></div>}
                        </div>
                    ))}
                </div>
                <button onClick={onBack} className="text-slate-400 hover:text-slate-600">&times;</button>
            </div>

            {/* Wizard Content */}
            <div className="flex-1 p-8 overflow-y-auto">
                {step === 1 && (
                    <div className="max-w-2xl mx-auto space-y-6">
                        <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">Choose your objective</h2>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {['OUTCOME_SALES', 'OUTCOME_TRAFFIC', 'OUTCOME_AWARENESS'].map(obj => (
                                <button 
                                    key={obj}
                                    onClick={() => setObjective(obj)}
                                    className={`p-6 rounded-xl border-2 text-left transition-all ${
                                        objective === obj 
                                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-500' 
                                        : 'border-slate-200 dark:border-slate-700 hover:border-blue-300'
                                    }`}
                                >
                                    <div className="mb-3 p-3 bg-white dark:bg-slate-800 rounded-full w-fit shadow-sm">
                                        {obj === 'OUTCOME_SALES' && <TagIcon className="w-6 h-6 text-green-500" />}
                                        {obj === 'OUTCOME_TRAFFIC' && <Icon name="users" size={24} className="text-blue-500" />}
                                        {obj === 'OUTCOME_AWARENESS' && <MegaphoneIcon className="w-6 h-6 text-purple-500" />}
                                    </div>
                                    <h4 className="font-bold text-slate-900 dark:text-white mb-1">
                                        {obj === 'OUTCOME_SALES' ? 'Sales' : obj === 'OUTCOME_TRAFFIC' ? 'Traffic' : 'Awareness'}
                                    </h4>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        {obj === 'OUTCOME_SALES' ? 'Find people likely to purchase your goods.' : 
                                         obj === 'OUTCOME_TRAFFIC' ? 'Send people to your website or app.' : 
                                         'Show your ads to people who are most likely to remember them.'}
                                    </p>
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {step === 2 && (
                    <div className="max-w-2xl mx-auto space-y-6">
                        <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">Budget & Schedule</h2>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Daily Budget</label>
                                <div className="relative">
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">{currency}</span>
                                    <input 
                                        type="number" 
                                        value={budget} 
                                        onChange={e => setBudget(parseFloat(e.target.value))}
                                        className="input-field pl-8 text-lg font-bold"
                                    />
                                </div>
                            </div>
                            <div className="p-4 bg-blue-50 dark:bg-blue-900/10 rounded-lg border border-blue-100 dark:border-blue-900/30">
                                <p className="text-sm text-blue-800 dark:text-blue-300">
                                    Estimated Daily Results: <strong>1.2K - 3.4K Reach</strong>
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {step === 3 && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 h-full">
                        <div className="space-y-6">
                            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Ad Creative</h2>
                            <div>
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Select Product</label>
                                <select 
                                    className="input-field w-full"
                                    value={selectedProduct}
                                    onChange={e => setSelectedProduct(e.target.value)}
                                >
                                    <option value="">-- Choose a product to promote --</option>
                                    {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Primary Text</label>
                                <textarea className="input-field w-full" rows={3} defaultValue="Don't miss out on our latest collection! Shop now for the best deals." />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Headline</label>
                                <input type="text" className="input-field w-full" defaultValue={currentProduct ? `Get ${currentProduct.name} Today` : 'Limited Time Offer'} />
                            </div>
                        </div>

                        <div className="bg-slate-100 dark:bg-slate-900 rounded-xl p-6 flex flex-col items-center justify-center border border-slate-200 dark:border-slate-700">
                            <p className="text-xs font-bold text-slate-400 mb-4 uppercase tracking-widest">Preview: Facebook Feed</p>
                            
                            <div className="bg-white dark:bg-slate-800 w-full max-w-[350px] rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                                {/* Ad Header */}
                                <div className="p-3 flex items-center gap-2">
                                    <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700"></div>
                                    <div>
                                        <div className="h-2 w-24 bg-slate-200 dark:bg-slate-700 rounded mb-1"></div>
                                        <div className="text-[10px] text-slate-400">Sponsored • <GlobeIcon className="inline w-2 h-2"/></div>
                                    </div>
                                </div>
                                {/* Ad Text */}
                                <div className="px-3 pb-2 text-sm text-slate-700 dark:text-slate-300 line-clamp-2">
                                    Don&apos;t miss out on our latest collection! Shop now for the best deals.
                                </div>
                                {/* Ad Media */}
                                <div className="aspect-square bg-slate-100 dark:bg-slate-900 flex items-center justify-center overflow-hidden">
                                    {currentProduct && currentProduct.images.length > 0 ? (
                                        <img src={currentProduct.images[0]} alt="Ad" className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="text-slate-400 text-xs">Product Image</div>
                                    )}
                                </div>
                                {/* Ad CTA */}
                                <div className="p-3 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-700 flex justify-between items-center">
                                    <div>
                                        <div className="text-xs text-slate-500 uppercase">jm505.com</div>
                                        <div className="font-bold text-sm text-slate-900 dark:text-white truncate w-40">{currentProduct ? `Get ${currentProduct.name} Today` : 'Limited Time Offer'}</div>
                                    </div>
                                    <button className="px-4 py-1.5 bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white text-xs font-bold rounded">Shop Now</button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Wizard Footer */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 flex justify-end gap-3">
                {step > 1 && <button onClick={() => setStep(s => s - 1)} className="btn btn-secondary">Back</button>}
                <button 
                    onClick={() => {
                        if (step < 3) setStep(s => s + 1);
                        else { alert("Campaign Created!"); onBack(); }
                    }} 
                    className="btn btn-primary bg-[#1877F2] hover:bg-[#166fe5] text-white"
                >
                    {step === 3 ? 'Publish Campaign' : 'Next'}
                </button>
            </div>
        </div>
    );
};

// --- 4. Audience Insights View ---
const MetaAudienceInsights: React.FC<{ store?: any }> = ({ store }) => {
    // Safely extract age and gender data
    const allAudienceData = store?.metaAudienceData || [];
    
    const ageData = allAudienceData.filter(d => d.type === 'age') || [];

    const genderData = allAudienceData.filter(d => d.type === 'gender') || [];

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h3 className="font-bold text-lg mb-6 text-slate-900 dark:text-white">Age Distribution</h3>
                <div className="h-72">
                    <ResponsiveContainer width="100%" height={288}>
                        <BarChart data={ageData} layout="vertical" margin={{ left: 20 }}>
                            <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} />
                            <XAxis type="number" hide />
                            <YAxis dataKey="name" type="category" width={40} tick={{ fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                            <Tooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '8px', border: 'none', backgroundColor: '#1e293b', color: '#fff' }} />
                            <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={32} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h3 className="font-bold text-lg mb-6 text-slate-900 dark:text-white">Gender Split</h3>
                <div className="h-72 flex items-center justify-center relative">
                    <ResponsiveContainer width="100%" height={288}>
                        <PieChart>
                            <Pie 
                                data={genderData} 
                                cx="50%" 
                                cy="50%" 
                                innerRadius={80} 
                                outerRadius={100} 
                                paddingAngle={5} 
                                dataKey="value"
                            >
                                {genderData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={entry.color} strokeWidth={0} />
                                ))}
                            </Pie>
                            <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', backgroundColor: '#1e293b', color: '#fff' }} />
                            <Legend verticalAlign="bottom" iconType="circle" />
                        </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pb-8">
                        <span className="text-3xl font-bold text-slate-900 dark:text-white">128K</span>
                        <span className="text-xs text-slate-500 uppercase tracking-widest">Audience</span>
                    </div>
                </div>
            </div>

            <div className="lg:col-span-2 bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h3 className="font-bold text-lg mb-6 text-slate-900 dark:text-white">Top Locations</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                    {['Bangkok', 'Chiang Mai', 'Phuket', 'Pattaya'].map((city, i) => (
                        <div key={city} className="p-4 bg-slate-50 dark:bg-slate-700/30 rounded-xl flex items-center justify-between">
                            <span className="font-medium text-slate-700 dark:text-slate-300">{city}</span>
                            <span className="text-sm font-bold text-blue-600 dark:text-blue-400">{40 - i * 8}%</span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

// --- 5. Pixel Tester ---
const MetaPixelTester: React.FC = () => {
    const [eventsLog, setEventsLog] = useState<string[]>([]);

    const fireEvent = (eventName: string) => {
        const timestamp = new Date().toLocaleTimeString();
        setEventsLog(prev => [`[${timestamp}] Fired event: ${eventName} (Server-Side)`, ...prev]);
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h3 className="font-bold text-lg mb-4">Test Server Events</h3>
                <p className="text-sm text-slate-500 mb-6">Simulate Conversion API events to ensure your tracking is working correctly.</p>
                <div className="grid grid-cols-2 gap-4">
                    <button onClick={() => fireEvent('PageView')} className="btn btn-secondary justify-start">📄 PageView</button>
                    <button onClick={() => fireEvent('ViewContent')} className="btn btn-secondary justify-start">👁️ ViewContent</button>
                    <button onClick={() => fireEvent('AddToCart')} className="btn btn-secondary justify-start">🛒 AddToCart</button>
                    <button onClick={() => fireEvent('InitiateCheckout')} className="btn btn-secondary justify-start">💳 InitiateCheckout</button>
                    <button onClick={() => fireEvent('Purchase')} className="btn btn-primary bg-green-600 hover:bg-green-700 text-white justify-start border-transparent">💰 Purchase</button>
                    <button onClick={() => fireEvent('Lead')} className="btn btn-secondary justify-start">🎯 Lead</button>
                </div>
            </div>
            
            <div className="bg-slate-900 text-green-400 p-6 rounded-2xl shadow-inner font-mono text-sm h-80 flex flex-col">
                <div className="flex justify-between items-center mb-2 border-b border-slate-800 pb-2">
                    <span className="font-bold">Event Log Console</span>
                    <button onClick={() => setEventsLog([])} className="text-xs text-slate-500 hover:text-slate-300">Clear</button>
                </div>
                <div className="flex-1 overflow-y-auto space-y-1">
                    {eventsLog.length === 0 && <span className="text-slate-600 italic">// No events fired yet...</span>}
                    {eventsLog.map((log, i) => (
                        <div key={i}>{log}</div>
                    ))}
                </div>
            </div>
        </div>
    );
};

// --- Settings & Utils ---
const MetaSettingsView: React.FC<{ settings: MetaSettings, onSave: (s: Partial<MetaSettings>) => void }> = ({ settings, onSave }) => {
    const [form, setForm] = useState(settings);
    const [showSecret, setShowSecret] = useState(false);

    return (
        <div className="max-w-3xl mx-auto bg-white dark:bg-slate-800 p-8 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h2 className="text-xl font-bold mb-8 border-b dark:border-slate-700 pb-4">Meta API Configuration</h2>
            <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">App ID</label>
                        <input type="text" className="input-field w-full bg-slate-50 dark:bg-slate-900/50" value={form.appId} onChange={e => setForm({...form, appId: e.target.value})} placeholder="e.g. 1234567890" />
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
                                {showSecret ? 'Hide' : 'Show'}
                            </button>
                        </div>
                    </div>
                </div>
                <div>
                    <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Access Token</label>
                    <input type="text" className="input-field w-full bg-slate-50 dark:bg-slate-900/50 font-mono text-xs" value={form.accessToken} onChange={e => setForm({...form, accessToken: e.target.value})} placeholder="Long-lived page access token" />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Page ID</label>
                        <input type="text" className="input-field w-full" value={form.pageId} onChange={e => setForm({...form, pageId: e.target.value})} />
                    </div>
                    <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Business ID</label>
                        <input type="text" className="input-field w-full" value={form.businessId} onChange={e => setForm({...form, businessId: e.target.value})} />
                    </div>
                    <div>
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Catalog ID</label>
                        <input type="text" className="input-field w-full" value={form.catalogId} onChange={e => setForm({...form, catalogId: e.target.value})} />
                    </div>
                </div>
                
                <div className="p-4 bg-slate-100 dark:bg-slate-700/30 rounded-lg flex items-center justify-between">
                    <div>
                        <h4 className="font-bold text-sm">Auto-Sync Inventory</h4>
                        <p className="text-xs text-slate-500">Automatically push stock updates to Meta Commerce Manager.</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={form.autoSync} onChange={e => setForm({...form, autoSync: e.target.checked})} />
                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
                    </label>
                </div>

                <div className="pt-6 flex justify-end gap-4 border-t dark:border-slate-700">
                    {settings.isConnected && <button onClick={() => onSave({isConnected: false})} className="btn btn-danger text-sm">Disconnect</button>}
                    <button onClick={() => onSave({...form, isConnected: true})} className="btn btn-primary bg-blue-600 hover:bg-blue-700 text-white px-8 shadow-lg">Save Settings</button>
                </div>
            </div>
        </div>
    );
};

// Sub-components & Icons
const StatCard: React.FC<{ title: string, value: string, change: string, trend: 'up'|'down'|'neutral', icon: React.ReactNode, color: string }> = ({ title, value, change, trend, icon, color }) => (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 flex justify-between items-start transition-transform hover:scale-[1.02]">
        <div>
            <p className="text-slate-500 text-sm font-medium mb-1">{title}</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{value}</p>
            <span className={`text-xs font-bold ${trend === 'up' ? 'text-green-600' : trend === 'down' ? 'text-red-600' : 'text-slate-500'}`}>{change}</span>
        </div>
        <div className={`p-3 rounded-xl shadow-lg shadow-blue-500/20 ${color}`}>
            {icon}
        </div>
    </div>
);

const ActivityItem: React.FC<{ icon: React.ReactNode, title: string, desc: string, time: string }> = ({ icon, title, desc, time }) => (
    <div className="flex items-start gap-3 p-3 hover:bg-slate-50 dark:hover:bg-slate-700/50 rounded-lg transition-colors">
        <div className="mt-1">{icon}</div>
        <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{title}</p>
            <p className="text-xs text-slate-500 truncate">{desc}</p>
        </div>
        <span className="text-[10px] text-slate-400 whitespace-nowrap">{time}</span>
    </div>
);

const MetaLogo = ({ className }: { className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
        <path d="M16.92 12.333c-1.397-.573-2.92-1.127-4.49-1.68l-.43-.15v-.004l-.43.153c-1.573.553-3.093 1.107-4.493 1.68-2.613 1.07-4.08 1.667-4.08 3.324 0 1.943 2.653 2.6 6.093 2.6 2.123 0 4.093-.25 5.56-.633 1.697.357 3.513.633 5.427.633 3.44 0 6.093-.657 6.093-2.6 0-1.657-1.467-2.254-4.08-3.324h-.003l-.004.004-.006-.003zm-11.16 3.973c-.58.14-1.18.213-1.787.213-1.873 0-2.813-.446-2.813-.853 0-.323.556-.676 2.213-1.353 1.294-.53 2.76-1.07 4.347-1.617l.093-.033v2.873a8.91 8.91 0 01-2.054.77zm6.72 0a8.887 8.887 0 01-2.053-.77v-2.873l.094.033c1.586.547 3.053 1.087 4.346 1.617 1.657.677 2.213 1.03 2.213 1.353 0 .407-.94.853-2.813.853-.606 0-1.206-.073-1.786-.213zM12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z"/>
    </svg>
);

const GlobeIcon = ({ className }: { className?: string }) => <Icon name="globe" className={className} />;
const UsersIcon = ({ className }: { className?: string }) => <Icon name="users" className={className} />;
const TagIcon = ({ className }: { className?: string }) => <Icon name="tag" className={className} />;
const EyeIcon = ({ className }: { className?: string }) => <Icon name="eye" className={className} />;
const ChartBarIcon = ({ className }: { className?: string }) => <Icon name="chart-bar" className={className} />;
const CheckCircleIcon = ({ className }: { className?: string }) => <Icon name="check-circle" className={className} />;
const MegaphoneIcon = ({ className }: { className?: string }) => <Icon name="megaphone" className={className} />;
const ExclamationIcon = ({ className }: { className?: string }) => <Icon name="exclamation" className={className} />;
const PlusIcon = ({ className }: { className?: string }) => <Icon name="plus" className={className} />;

export default Meta;

import React, { useState } from 'react';
import type { AppStore, Product } from '../types';
import ProductProfileModal from './ProductProfileModal';
import { Icon } from './icons';

type DMView = 'platforms';

const DM: React.FC<{ store: AppStore }> = ({ store }) => {
    const { products, platforms, platformPostStatus, updatePlatformPostStatus, addPlatform, updatePlatformName, deletePlatform, appSettings, markProductAsConfigured } = store;
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
    const [view, setView] = useState<DMView>('platforms');
    
    // Filter newly added products
    const newlyAddedProducts = products.filter(product => product.isNewlyAdded);
    
    // Merge platforms from store and platformConnections from AppSettings
    const allPlatforms = [
        ...platforms,
        ...Object.keys(appSettings.platformConnections || {})
            .filter(name => appSettings.platformConnections[name].isEnabled)
    ];
    
    // Remove duplicates
    const uniquePlatforms = [...new Set(allPlatforms)];
    
    // Function to manually mark all newly added products as configured
    const markAllAsConfigured = async () => {
        for (const product of newlyAddedProducts) {
            await markProductAsConfigured(product.id);
        }
    };

    const menuItems = [
        { id: 'platforms', label: 'Social Platforms' },
    ];

    return (
        <div className="space-y-6">
            {/* Reminders Section */}
            {newlyAddedProducts.length > 0 && (
                <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-xl p-4">
                    <div className="flex items-start gap-3">
                        <div className="mt-0.5 text-yellow-500">
                            <Icon name="exclamation-triangle" size={20} />
                        </div>
                        <div className="flex-1">
                            <h3 className="font-bold text-yellow-800 dark:text-yellow-200">Reminder: Newly Added Products</h3>
                            <p className="text-sm text-yellow-700 dark:text-yellow-300 mt-1">
                                The following products have been recently added to inventory but haven&apos;t been posted to social media platforms yet:
                            </p>
                            <ul className="mt-2 list-disc list-inside text-sm text-yellow-700 dark:text-yellow-300">
                                {newlyAddedProducts.map(product => (
                                    <li key={product.id}>{product.name}</li>
                                ))}
                            </ul>
                            <p className="text-xs text-yellow-600 dark:text-yellow-400 mt-2">
                                Please update their social media status in the table below.
                            </p>
                        </div>
                        <button 
                            onClick={markAllAsConfigured}
                            className="text-xs bg-yellow-100 dark:bg-yellow-800/30 hover:bg-yellow-200 dark:hover:bg-yellow-700/50 text-yellow-800 dark:text-yellow-200 px-2 py-1 rounded"
                        >
                            Dismiss
                        </button>
                    </div>
                </div>
            )}
            
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                <div className="flex flex-wrap items-center bg-slate-100 dark:bg-slate-800/50 p-1 rounded-xl border border-slate-200 dark:border-slate-700 overflow-x-auto">
                    {menuItems.map(item => (
                        <button 
                            key={item.id} 
                            onClick={() => setView(item.id as DMView)} 
                            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all duration-200 whitespace-nowrap ${
                                view === item.id 
                                ? `bg-white dark:bg-slate-700 shadow-sm ring-1 ring-black/5 text-indigo-600 dark:text-white` 
                                : `text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-700/50`
                            }`}
                        >
                           {item.label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="animate-fade-in">
                {view === 'platforms' && (
                    <PlatformsView
                        products={products}
                        platforms={uniquePlatforms}
                        platformPostStatus={platformPostStatus}
                        updatePlatformPostStatus={updatePlatformPostStatus}
                        addPlatform={addPlatform}
                        updatePlatformName={updatePlatformName}
                        deletePlatform={deletePlatform}
                        onProductSelect={setSelectedProduct}
                        markProductAsConfigured={markProductAsConfigured}
                    />
                )}
            </div>

            {selectedProduct && (
                <ProductProfileModal 
                    product={selectedProduct} 
                    onClose={() => setSelectedProduct(null)} 
                    store={store} 
                    initialTab="marketing"
                />
            )}
        </div>
    );
};

const PlatformsView: React.FC<{
    products: Product[];
    platforms: string[];
    platformPostStatus: AppStore['platformPostStatus'];
    updatePlatformPostStatus: AppStore['updatePlatformPostStatus'];
    addPlatform: AppStore['addPlatform'];
    updatePlatformName: AppStore['updatePlatformName'];
    deletePlatform: AppStore['deletePlatform'];
    onProductSelect: (product: Product) => void;
    markProductAsConfigured: AppStore['markProductAsConfigured'];
}> = ({ products, platforms, platformPostStatus, updatePlatformPostStatus, addPlatform, updatePlatformName, deletePlatform, onProductSelect, markProductAsConfigured }) => {
    const [newPlatformName, setNewPlatformName] = useState('');
    const [editingPlatform, setEditingPlatform] = useState<{ oldName: string, newName: string} | null>(null);
    const [deletingPlatform, setDeletingPlatform] = useState<string | null>(null);
    
    // Track which products have been updated
    const handleUpdatePlatformPostStatus = async (productId: string, platform: string, status: boolean) => {
        updatePlatformPostStatus(productId, platform, status);
        
        // Check if this product has been newly added and now has at least one platform status set
        const product = products.find(p => p.id === productId);
        if (product && product.isNewlyAdded) {
            // Count how many platforms have been set for this product
            const productStatuses = platformPostStatus[productId] || {};
            const updatedStatuses = { ...productStatuses, [platform]: status };
            const platformsSet = Object.values(updatedStatuses).filter(Boolean).length;
            
            // If at least one platform status is set, mark as configured
            if (platformsSet > 0) {
                await markProductAsConfigured(productId);
            }
        }
    };

    const handleAddPlatform = () => {
        if (newPlatformName.trim()) {
            addPlatform(newPlatformName.trim());
            setNewPlatformName('');
        }
    };
    
    const handleStartEditing = (name: string) => {
        setEditingPlatform({ oldName: name, newName: name });
    };

    const handleSaveEdit = () => {
        if (editingPlatform && editingPlatform.newName.trim() && editingPlatform.oldName !== editingPlatform.newName.trim()) {
            updatePlatformName(editingPlatform.oldName, editingPlatform.newName.trim());
        }
        setEditingPlatform(null);
    };
    
    const handleConfirmDelete = () => {
        if (deletingPlatform) {
            deletePlatform(deletingPlatform);
            setDeletingPlatform(null);
        }
    };

    return (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-900/30">
                <h3 className="font-bold text-slate-700 dark:text-slate-200">Social Media Tracker</h3>
                <p className="text-xs text-slate-500">Track where your products are posted.</p>
            </div>
            <div className="overflow-x-auto relative max-h-[calc(100vh-300px)]">
                <table className="w-full text-left min-w-[800px]">
                    <thead className="bg-slate-100 dark:bg-slate-900/70 backdrop-blur-sm text-slate-600 dark:text-slate-300 uppercase text-xs sticky top-0 z-10">
                        <tr>
                            <th className="p-4 w-1/3 min-w-64 sticky left-0 z-20 bg-inherit border-r border-slate-200 dark:border-slate-700 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">Product</th>
                            {platforms.map(platform => (
                                <th key={platform} className="p-4 text-center group min-w-40 border-r border-slate-200 dark:border-slate-800 last:border-0">
                                    {editingPlatform?.oldName === platform ? (
                                        <div className="flex items-center gap-1">
                                            <input 
                                                type="text"
                                                value={editingPlatform.newName}
                                                onChange={e => setEditingPlatform({...editingPlatform, newName: e.target.value})}
                                                onBlur={handleSaveEdit}
                                                onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                                                className="input-field !text-xs w-full text-center"
                                                autoFocus
                                            />
                                        </div>
                                    ) : (
                                        <div className="flex items-center justify-center gap-2">
                                            <span>{platform}</span>
                                            <div className="opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                                                <button onClick={() => handleStartEditing(platform)} className="text-indigo-500 hover:text-indigo-400 p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700"><PencilIcon className="h-3.5 w-3.5"/></button>
                                                <button onClick={() => setDeletingPlatform(platform)} className="text-red-500 hover:text-red-400 p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700"><TrashIcon className="h-3.5 w-3.5"/></button>
                                            </div>
                                        </div>
                                    )}
                                </th>
                            ))}
                            <th className="p-2 w-64 bg-slate-50 dark:bg-slate-800/50">
                                <form onSubmit={(e) => { e.preventDefault(); handleAddPlatform(); }} className="flex items-center gap-2">
                                    <input 
                                        type="text" 
                                        value={newPlatformName} 
                                        onChange={e => setNewPlatformName(e.target.value)} 
                                        placeholder="Add platform..."
                                        className="input-field !py-1.5 !text-xs flex-grow"
                                    />
                                    <button type="submit" className="btn btn-primary !p-1.5 shrink-0">
                                        <Icon name="plus" size={16} />
                                    </button>
                                </form>
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {products.length === 0 ? (
                            <tr><td colSpan={platforms.length + 2} className="text-center p-8 text-slate-500 dark:text-slate-400">No products found. Add products in the Inventory section.</td></tr>
                        ) : platforms.length === 0 ? (
                             <tr><td colSpan={2} className="text-center p-8 text-slate-500 dark:text-slate-400">No platforms configured. Add your first platform using the input in the header.</td></tr>
                        ) : (
                            products.map(product => (
                                <tr key={product.id} className="border-b border-slate-200 dark:border-slate-700 odd:bg-white even:bg-slate-50 dark:odd:bg-slate-800 dark:even:bg-slate-800/50 hover:bg-indigo-50 dark:hover:bg-indigo-900/20">
                                    <td className="p-4 font-medium sticky left-0 z-0 bg-inherit border-r border-slate-200 dark:border-slate-700 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                                        <button onClick={() => onProductSelect(product)} className="text-indigo-600 hover:underline text-left text-sm">
                                            {product.name}
                                        </button>
                                    </td>
                                    {platforms.map(platform => (
                                        <td key={platform} className="p-4 text-center border-r border-slate-100 dark:border-slate-800 last:border-0">
                                            <input
                                                type="checkbox"
                                                className="h-5 w-5 rounded border-slate-300 dark:border-slate-600 text-indigo-600 bg-slate-100 dark:bg-slate-900 focus:ring-indigo-500 dark:focus:ring-indigo-600 dark:ring-offset-slate-800 focus:ring-2 cursor-pointer transition-all"
                                                checked={!!platformPostStatus[product.id]?.[platform]}
                                                onChange={e => handleUpdatePlatformPostStatus(product.id, platform, e.target.checked)}
                                            />
                                        </td>
                                    ))}
                                    <td className="p-4 bg-slate-50 dark:bg-slate-800/50"></td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
            {deletingPlatform && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50">
                    <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl p-8 w-full max-w-md">
                        <h2 className="text-2xl font-bold mb-4">Confirm Deletion</h2>
                        <p className="text-slate-600 dark:text-slate-400 mb-8">
                            Are you sure you want to permanently delete the <strong>&quot;{deletingPlatform}&quot;</strong> platform column? This action cannot be undone.
                        </p>
                        <div className="flex justify-end space-x-4">
                            <button onClick={() => setDeletingPlatform(null)} className="btn btn-secondary">
                                Cancel
                            </button>
                            <button onClick={handleConfirmDelete} className="btn btn-danger">
                                Delete Platform
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const PencilIcon: React.FC<{ className?: string }> = ({ className = "h-5 w-5" }) => (
    <Icon name="pencil" className={className} />
);

const TrashIcon: React.FC<{ className?: string }> = ({ className = "h-5 w-5" }) => (
    <Icon name="trash" className={className} />
);



export default DM;
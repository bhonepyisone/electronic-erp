
import React, { useState, useRef } from 'react';
import type { AppStore, Product, ProductVariant, ProductHistoryEntry } from '../types';
import CompactTabs from './CompactTabs';
import { formatCurrency, getCurrencyConfigFromSettings } from '../utils/currencyFormatter';
import toast from 'react-hot-toast';
import { cloudinaryService } from '../services/cloudinary';

// Utility function for generating unique IDs
const generateUniqueId = (() => {
  let counter = 0;
  return (prefix: string = 'id') => `${prefix}_${counter++}`;
})();

interface ProductProfileModalProps {
    product: Product | null;
    onClose: () => void;
    store: AppStore;
    readOnly?: boolean;
    initialTab?: 'general' | 'specs' | 'pricing' | 'stock' | 'images' | 'marketing' | 'history';
}

const ProductProfileModal: React.FC<ProductProfileModalProps> = ({ product, onClose, store, readOnly = false, initialTab = 'general' }) => {
    const { addProduct, updateProduct, productCategories, appSettings, updateProductMarketingContent, addToPrintQueue } = store;
    const [activeTab, setActiveTab] = useState(initialTab);
    const [showNotification, setShowNotification] = useState(false);
    const [notificationMessage, setNotificationMessage] = useState('');
    
    // Store the original product data for comparison
    const originalProductRef = useRef(product);
    
    const handleCopy = (text: string | undefined) => {
        if (!text) return;
        navigator.clipboard.writeText(text);
        // Show a subtle notification
        setNotificationMessage('Copied to clipboard!');
        setShowNotification(true);
        setTimeout(() => {
            setShowNotification(false);
        }, 2000);
    };
    
    const CopyButton = ({ text }: { text: string | undefined }) => (
        <button 
            onClick={() => handleCopy(text)}
            className="absolute top-2 right-2 p-1.5 bg-white dark:bg-slate-700 text-slate-400 hover:text-indigo-600 rounded shadow-sm border border-slate-200 dark:border-slate-600 transition-colors"
            title="Copy"
        >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
        </button>
    );
    
    // Form State
    const [formData, setFormData] = useState<Omit<Product, 'id' | 'createdAt'>>({
        name: product?.name || '',
        brand: product?.brand || '',
        model: product?.model || '',
        category: product?.category || productCategories[0] || 'General',
        supplier: product?.supplier || '',
        date: product?.date || new Date().toISOString().slice(0, 10),
        customerId: product?.customerId || '',
        description: product?.description || '',
        specs: product?.specs || '',
        remark: product?.remark || '',
        images: product?.images || [],
        variants: product?.variants || [{ 
            id: generateUniqueId('v'),
            productId: '', 
            name: 'Standard', 
            costPrice: 0, 
            salePrice: 0, 
            wholesalePrice: 0, 
            ecommercePrice: undefined,
            quantity: 0,
            sku: '',
            barcode: '',
            rfidTag: '',
            serialNumber: '',
            trackSerials: false,
            processor: '',
            cores: undefined,
            ramSlot1: '',
            ramSlot2: '',
            ramSlot3: '',
            ramSlot4: '',
            storage: '',
            storageUpgrade: false,
            graphicsGpu: '',
            resolution: '',
            touchscreen: false,
            webcam: false,
            backlitKb: false,
            fingerprint: false,
            wifiStandard: '',
            portType: '',
            simNetwork: '',
            batteryHealth: 100,
            batteryCycles: 0,
            designCapacity: '',
            fullChargeCap: '',
            os: '',
            keyboardTest: 'pending',
            displayTest: 'pending',
            portsTest: 'pending',
            speakerTest: 'pending',
            micTest: 'pending',
            cameraTest: 'pending',
            bodyAPhoto: '',
            bodyBPhoto: '',
            bodyCPhoto: '',
            bodyDPhoto: '',
            warranty: '',
            batchNumber: '',
            expiryDate: '',
            marketingTitle: '',
            marketingDescription: '',
            marketingTags: [],
            socialMediaCaption: '',
            notes: '',
            price: 0,
            qty: 0
        }],
        salesType: product?.salesType || 'Both',
        marketplaceTargets: product?.marketplaceTargets || [],
        condition: product?.condition || 'New',
        productStatus: product?.productStatus || undefined, // New field
        history: product?.history || [], // Initialize with existing history
        batteryCondition: product?.batteryCondition, // Battery condition
        canUpgradeRAM: product?.canUpgradeRAM || false, // RAM upgrade capability
        canUpgradeSSD: product?.canUpgradeSSD || false, // SSD upgrade capability
        marketingContent: product?.marketingContent || { 
            cta: appSettings.marketing?.defaultCTA || '',
            category: 'Parts' // Default to Parts category
        }
    });
    const fileInputRef = useRef<HTMLInputElement>(null);
    const bodyPhotoInputRef = useRef<HTMLInputElement>(null);
    const [bodyPhotoTarget, setBodyPhotoTarget] = useState<{
        variantIndex: number;
        field: 'bodyAPhoto' | 'bodyBPhoto' | 'bodyCPhoto' | 'bodyDPhoto';
    } | null>(null);

    // --- Handlers ---

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleVariantChange = (index: number, field: keyof ProductVariant, value: any) => {
        const newVariants = [...formData.variants];
        newVariants[index] = { ...newVariants[index], [field]: value };
        setFormData(prev => ({ ...prev, variants: newVariants }));
    };

    const addLabelsForVariant = (variant: ProductVariant) => {
        if (!variant.barcode && !variant.sku) {
            return 0;
        }

        const specs = formData.specs || '';
        const ramMatch = specs.match(/RAM[:\s]*([\w\s]+?)(?:,|$|\n)/i) || specs.match(/([\d]+GB?\s*RAM)/i);
        const storageMatch = specs.match(/(?:SSD|HDD|Storage)[:\s]*([\w\s]+?)(?:,|$|\n)/i) || specs.match(/([\d]+GB?\s*(?:SSD|HDD))/i);
        const cpuMatch = specs.match(/(?:CPU|Processor)[:\s]*([\w\s]+?)(?:,|$|\n)/i);

        let addedCount = 0;
        const individualItems = variant.individualItems || [];
        if (individualItems.length > 0) {
            for (const item of individualItems) {
                if (!item.sold) {
                    addToPrintQueue({
                        productName: formData.name,
                        variantName: variant.name,
                        barcode: item.barcode,
                        sku: item.barcode,
                        specs: formData.specs || '',
                        brand: formData.brand || '',
                        model: formData.model || '',
                        ram: ramMatch ? ramMatch[1].trim() : (formData.canUpgradeRAM ? 'Upgradable' : ''),
                        storage: storageMatch ? storageMatch[1].trim() : (formData.canUpgradeSSD ? 'Upgradable' : ''),
                        cpu: cpuMatch ? cpuMatch[1].trim() : '',
                        condition: formData.condition || '',
                        price: variant.salePrice || 0
                    });
                    addedCount += 1;
                }
            }
            return addedCount;
        }

        const itemCount = (variant.availableItems && Array.isArray(variant.availableItems)) ? variant.availableItems.length : variant.quantity;
        for (let i = 0; i < itemCount; i++) {
            const itemBarcode = `${variant.barcode || variant.sku || 'N/A'}-${i + 1}`;
            addToPrintQueue({
                productName: formData.name,
                variantName: variant.name,
                barcode: itemBarcode,
                sku: itemBarcode,
                specs: formData.specs || '',
                brand: formData.brand || '',
                model: formData.model || '',
                ram: ramMatch ? ramMatch[1].trim() : (formData.canUpgradeRAM ? 'Upgradable' : ''),
                storage: storageMatch ? storageMatch[1].trim() : (formData.canUpgradeSSD ? 'Upgradable' : ''),
                cpu: cpuMatch ? cpuMatch[1].trim() : '',
                condition: formData.condition || '',
                price: variant.salePrice || 0
            });
            addedCount += 1;
        }

        return addedCount;
    };

    const pickBodyPhoto = (variantIndex: number, field: 'bodyAPhoto' | 'bodyBPhoto' | 'bodyCPhoto' | 'bodyDPhoto') => {
        setBodyPhotoTarget({ variantIndex, field });
        bodyPhotoInputRef.current?.click();
    };

    const handleBodyPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !bodyPhotoTarget) return;

        const { cloudinaryStorage } = appSettings;
        if (!(cloudinaryStorage?.enabled && cloudinaryStorage.cloudName && cloudinaryStorage.apiKey)) {
            toast.error('Cloudinary must be enabled to upload body photos.');
            e.target.value = '';
            return;
        }

        try {
            const result = await cloudinaryService.uploadProductImage(file, store.currentBranchId, formData.name);
            handleVariantChange(bodyPhotoTarget.variantIndex, bodyPhotoTarget.field as any, result.secure_url);
            toast.success('Body photo uploaded to Cloudinary.');
        } catch (error) {
            console.error('Body photo upload failed:', error);
            toast.error(`Body photo upload failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        } finally {
            setBodyPhotoTarget(null);
            e.target.value = '';
        }
    };
    
    // Generate suggested ID/SKU/Barcode based on product info
    const generateProductId = () => {
        if (!formData.brand || !formData.category) return '';
        return `P-${formData.brand.substring(0, 3).toUpperCase()}${formData.category.substring(0, 3).toUpperCase()}${generateUniqueId('').slice(-6)}`;
    };
    
    const generateSku = () => {
        if (!formData.brand || !formData.model || !formData.category) return '';
        return `${formData.brand.substring(0, 3).toUpperCase()}-${formData.model.substring(0, 5).toUpperCase()}-${formData.category.substring(0, 3).toUpperCase()}`;
    };
    
    const generateBarcode = () => {
        if (!formData.brand || !formData.model || !formData.category) return '';
        return `${formData.brand.substring(0, 2).toUpperCase()}${formData.model.substring(0, 3).toUpperCase()}${formData.category.substring(0, 2).toUpperCase()}${generateUniqueId('').slice(-4)}`;
    };
    
    const autoFillVariantIds = (index: number) => {
        const productId = product?.id || generateProductId();
        const sku = formData.variants[index].sku || generateSku();
        const barcode = formData.variants[index].barcode || generateBarcode();
        
        handleVariantChange(index, 'productId', productId);
        handleVariantChange(index, 'sku', sku);
        handleVariantChange(index, 'barcode', barcode);
    };
    
    const autoFillAllVariants = () => {
        const productId = product?.id || generateProductId();
        const sku = generateSku();
        const barcode = generateBarcode();
        
        const newVariants = formData.variants.map((variant) => ({
            ...variant,
            productId: productId,
            sku: variant.sku || sku,
            barcode: variant.barcode || barcode
        }));
        
        setFormData(prev => ({ ...prev, variants: newVariants }));
    };

    const addVariant = () => {
        setFormData(prev => ({
            ...prev,
            variants: [...prev.variants, {
                id: generateUniqueId('v'),
                productId: product?.id || generateProductId(),
                name: '',
                costPrice: 0,
                salePrice: 0,
                wholesalePrice: 0,
                quantity: 0,
                sku: '',
                barcode: '',
                warranty: '',
                rfidTag: '',
                serialNumber: '',
                trackSerials: false,
                batchNumber: '',
                expiryDate: '',
                notes: ''
            }]
        }));
    };

    const removeVariant = (index: number) => {
        if (formData.variants.length > 1) {
            setFormData(prev => ({
                ...prev,
                variants: prev.variants.filter((_, i) => i !== index)
            }));
        }
    };

    // Helper function to compress image
    const compressImage = (file: File, quality: number = 0.8): Promise<Blob> => {
        return new Promise((resolve, reject) => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            const img = new Image();

            img.onload = () => {
                canvas.width = img.width;
                canvas.height = img.height;
                ctx?.drawImage(img, 0, 0);

                canvas.toBlob(
                    (blob) => {
                        if (blob) {
                            resolve(blob);
                        } else {
                            reject(new Error('Compression failed'));
                        }
                    },
                    'image/jpeg', // Always output as JPEG for better compression
                    quality
                );
            };

            img.onerror = () => reject(new Error('Image load failed'));
            img.src = URL.createObjectURL(file);
        });
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // 1. Size Limit Check (1000 KB)
        const sizeKB = file.size / 1024;
        if (sizeKB > 1000) {
            alert(`File too large (${sizeKB.toFixed(0)} KB). Please upload an image under 1000 KB.`);
            return;
        }

        // 2. Compress image if JPEG or PNG
        let uploadFile = file;
        if (file.type === 'image/jpeg' || file.type === 'image/jpg' || file.type === 'image/png') {
            try {
                const compressedBlob = await compressImage(file, 0.8); // 80% quality for JPEG
                if (compressedBlob.size < file.size) {
                    // Convert to JPEG for better compression
                    const compressedFileName = file.name.replace(/\.(png|jpg|jpeg)$/i, '.jpg');
                    uploadFile = new File([compressedBlob], compressedFileName, { type: 'image/jpeg' });
                }
            } catch (error) {
                console.warn('Compression failed, using original:', error);
            }
        }

        const reader = new FileReader();
        reader.onloadend = async () => {
            const base64String = reader.result as string;

            // 3. Check for Cloudinary Storage Settings first
            const { cloudinaryStorage, githubStorage } = appSettings;

            // Try Cloudinary first if enabled
            if (cloudinaryStorage?.enabled && cloudinaryStorage.cloudName && cloudinaryStorage.apiKey) {
                try {
                    const result = await cloudinaryService.uploadProductImage(
                        uploadFile,
                        store.currentBranchId,
                        formData.name // Pass product name for categorization
                    );
                    setFormData(prev => ({ ...prev, images: [...prev.images, result.secure_url] }));
                    toast.success('Image uploaded to Cloudinary successfully!');
                } catch (error) {
                    console.error('Cloudinary Upload Failed:', error);
                    toast.error(`Cloudinary Upload Failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
                }
            }
            // Fallback to GitHub if Cloudinary is not enabled or fails
            else if (githubStorage?.enabled && githubStorage.token && githubStorage.owner && githubStorage.repo) {
                try {
                    // Upload to GitHub
                    const content = base64String.split(',')[1]; // Remove data:image/png;base64, prefix
                    const cleanName = uploadFile.name.replace(/[^a-zA-Z0-9.]/g, '_');
                    const filename = `${generateUniqueId('upload')}_${cleanName}`;
                    const path = githubStorage.path ? `${githubStorage.path}/${store.currentBranchId}/${filename}` : `${store.currentBranchId}/${filename}`;

                    const url = `https://api.github.com/repos/${githubStorage.owner}/${githubStorage.repo}/contents/${path}`;

                    const response = await fetch(url, {
                        method: 'PUT',
                        headers: {
                            'Authorization': `Bearer ${githubStorage.token}`,
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            message: `Upload ${filename} via ${store.companyInfo.name} ERP`,
                            content: content,
                            branch: githubStorage.branch || 'main'
                        })
                    });

                    if (response.ok) {
                        const data = await response.json();
                        // Use the download_url provided by GitHub API
                        setFormData(prev => ({ ...prev, images: [...prev.images, data.content.download_url] }));
                    } else {
                        const error = await response.json();
                        console.error('GitHub Upload Failed:', error);
                        alert(`GitHub Upload Failed: ${error.message}`);
                    }
                } catch (error) {
                    console.error('Network Error:', error);
                    alert('Failed to upload image to GitHub due to network error.');
                }
            } else {
                // Fallback to local Base64 storage
                setFormData(prev => ({ ...prev, images: [...prev.images, base64String] }));
            }
        };
        reader.readAsDataURL(uploadFile);
    };

    const removeImage = (index: number) => {
        setFormData(prev => ({
            ...prev,
            images: prev.images.filter((_, i) => i !== index)
        }));
    };

    const handleSubmit = async () => {
        if (!formData.name) return alert("Product Name is required");

        const preparedVariants = (formData.variants || []).map((v) => {
            const safeQty = Math.max(0, Math.trunc(Number.isFinite(Number(v.quantity)) ? Number(v.quantity) : 0));
            const safePrice = Number.isFinite(Number(v.salePrice)) ? Number(v.salePrice) : 0;
            return {
                ...v,
                quantity: safeQty,
                qty: safeQty,
                salePrice: safePrice,
                price: safePrice
            };
        });

        const saveData = { ...formData, variants: preparedVariants };
        
        // Prepare marketing content
        const marketingContent = {
            ...(product?.marketingContent || {}),
            title: formData.name,
            description: formData.description,
            cta: formData.marketingContent?.cta || ''
        };
        
        // Create history entries for changes
        const historyEntries: ProductHistoryEntry[] = [];
        const currentUser = store.currentUser?.name || 'Unknown User';
        const currentDate = new Date();
        
        try {
            if (product) {
                // Compare simple fields and create history entries
                Object.keys(formData).forEach(key => {
                    // Skip complex objects and arrays for now
                    if (key === 'variants' || key === 'images' || key === 'marketingContent' || key === 'history') return;
                    
                    const oldValue = (product as any)[key];
                    const newValue = (formData as any)[key];
                    
                    if (oldValue !== newValue) {
                        historyEntries.push({
                            id: generateUniqueId('hist'),
                            user: currentUser,
                            field: key,
                            oldValue: String(oldValue ?? ''),
                            newValue: String(newValue ?? ''),
                            date: currentDate
                        });
                    }
                });
                
                // Handle marketing content changes
                if (product.marketingContent?.cta !== formData.marketingContent?.cta) {
                    historyEntries.push({
                        id: generateUniqueId('hist'),
                        user: currentUser,
                        field: 'marketingContent.cta',
                        oldValue: product.marketingContent?.cta || '',
                        newValue: formData.marketingContent?.cta || '',
                        date: currentDate
                    });
                }
                
                // Handle variant changes
                if (product.variants && formData.variants) {
                    // Compare each variant
                    formData.variants.forEach((newVariant, index) => {
                        const oldVariant = product.variants[index];
                        if (oldVariant) {
                            // Compare each field in the variant
                            Object.keys(newVariant).forEach(field => {
                                // Skip complex objects
                                if (field === 'qualityCheckpoints') return;
                                
                                const oldValue = (oldVariant as any)[field];
                                const newValue = (newVariant as any)[field];
                                
                                if (oldValue !== newValue) {
                                    historyEntries.push({
                                        id: generateUniqueId('hist'),
                                        user: currentUser,
                                        field: `variants[${index}].${field}`,
                                        oldValue: String(oldValue ?? ''),
                                        newValue: String(newValue ?? ''),
                                        date: currentDate
                                    });
                                }
                            });
                        } else {
                            // New variant added
                            historyEntries.push({
                                id: generateUniqueId('hist'),
                                user: currentUser,
                                field: `variants[${index}]`,
                                oldValue: '',
                                newValue: `New variant: ${newVariant.name}`,
                                date: currentDate
                            });
                        }
                    });
                    
                    // Check if variants were removed
                    if (formData.variants.length < product.variants.length) {
                        for (let i = formData.variants.length; i < product.variants.length; i++) {
                            historyEntries.push({
                                id: generateUniqueId('hist'),
                                user: currentUser,
                                field: `variants[${i}]`,
                                oldValue: `Removed variant: ${product.variants[i].name}`,
                                newValue: '',
                                date: currentDate
                            });
                        }
                    }
                }
                
                // Combine with existing history
                const updatedHistory = [...(product.history || []), ...historyEntries];
                
                await updateProduct({ ...product, ...saveData, marketingContent, history: updatedHistory });
            } else {
                // For new products, initialize with empty history
                await addProduct({ ...saveData, marketingContent, history: [] });
            }
            onClose();
        } catch (e) {
            console.error('Failed to save product:', e);
            toast.error(e instanceof Error ? e.message : 'Failed to save product');
        }
    };

    const tabs = [
        { id: 'general', label: 'General' },
        { id: 'specs', label: 'Specs' },
        { id: 'pricing', label: 'Pricing' },
        { id: 'stock', label: 'Stock' },
        { id: 'images', label: 'Images' },
        { id: 'marketing', label: 'Marketing' },
        { id: 'history', label: 'History' }
    ];

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex justify-center items-center p-4 h-full">
            <div className="bg-white dark:bg-slate-900 w-full max-w-5xl h-[90vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
                
                {/* Notification */}
                {showNotification && (
                    <div className="fixed top-4 right-4 bg-green-500 text-white px-4 py-2 rounded-lg shadow-lg z-50 animate-fade-in">
                        {notificationMessage}
                    </div>
                )}
                
                {/* Header */}
                <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-900/50">
                    <div>
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                            {readOnly ? 'Product Details' : (product ? 'Edit Product' : 'New Product')}
                        </h2>
                        <p className="text-sm text-slate-500">{product ? `ID: ${product.id}` : 'Create a new inventory item'}</p>
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-3xl leading-none">&times;</button>
                </div>

                {/* Tabs */}
                <div className="w-full overflow-hidden">
                    <CompactTabs 
                        tabs={tabs}
                        activeTab={activeTab}
                        onTabChange={(tabId) => setActiveTab(tabId as 'general' | 'specs' | 'pricing' | 'stock' | 'images' | 'marketing' | 'history')}
                        className="px-2 bg-white dark:bg-slate-900 w-full"
                    />
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto p-6 bg-slate-50 dark:bg-slate-900/30">
                    
                    {/* General Tab */}
                    {activeTab === 'general' && (
                        <div className="space-y-6 max-w-3xl mx-auto">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="md:col-span-2">
                                    <label className="block text-sm font-medium mb-1">Product Name</label>
                                    <div className="relative">
                                        <input type="text" name="name" value={formData.name} onChange={handleChange} className="input-field w-full px-4 py-3 text-lg font-medium" disabled={readOnly} placeholder="e.g. MacBook Pro 14 M3" />
                                        <CopyButton text={formData.name} />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium mb-1">Brand</label>
                                    <div className="relative">
                                        <input type="text" name="brand" value={formData.brand} onChange={handleChange} className="input-field w-full px-3 py-2.5" disabled={readOnly} placeholder="e.g. Apple" />
                                        <CopyButton text={formData.brand} />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium mb-1">Model</label>
                                    <div className="relative">
                                        <input type="text" name="model" value={formData.model} onChange={handleChange} className="input-field w-full px-3 py-2.5" disabled={readOnly} placeholder="e.g. A2992" />
                                        <CopyButton text={formData.model} />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium mb-1">Category</label>
                                    <select name="category" value={formData.category} onChange={handleChange} className="custom-select w-full" disabled={readOnly}>
                                        {productCategories.map(c => <option key={c} value={c}>{c}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium mb-1">Supplier</label>
                                    <div className="relative">
                                        <input type="text" name="supplier" value={formData.supplier} onChange={handleChange} className="input-field w-full px-3 py-2.5" disabled={readOnly} />
                                        <CopyButton text={formData.supplier} />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium mb-1">Date</label>
                                    <div className="relative">
                                        <input
                                            type="date"
                                            name="date"
                                            value={formData.date || ''}
                                            onChange={handleChange}
                                            className="input-field w-full px-3 py-2.5"
                                            disabled={readOnly}
                                        />
                                        <CopyButton text={formData.date || ''} />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium mb-1">Customer ID</label>
                                    <div className="relative">
                                        <input
                                            type="text"
                                            name="customerId"
                                            value={formData.customerId || ''}
                                            onChange={handleChange}
                                            className="input-field w-full px-3 py-2.5"
                                            disabled={readOnly}
                                            placeholder="Must exist in customerIds/{customerId}"
                                        />
                                        <CopyButton text={formData.customerId || ''} />
                                    </div>
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block text-sm font-medium mb-1">Description</label>
                                    <div className="relative">
                                        <textarea name="description" value={formData.description} onChange={handleChange} rows={4} className="input-field w-full px-3 py-2.5" disabled={readOnly}></textarea>
                                        <CopyButton text={formData.description} />
                                    </div>
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block text-sm font-medium mb-1">Internal Remark (Private)</label>
                                    <div className="relative">
                                        <textarea name="remark" value={formData.remark} onChange={handleChange} rows={2} className="input-field w-full px-3 py-2 bg-yellow-50 dark:bg-yellow-900/10 border-yellow-200 dark:border-yellow-800" disabled={readOnly} placeholder="Costing notes, supplier issues, etc." ></textarea>
                                        <CopyButton text={formData.remark} />
                                    </div>
                                </div>
                                
                                {/* Marketplace Targets */}
                                <div className="md:col-span-2">
                                    <label className="block text-sm font-medium mb-1">Marketplace Targets</label>
                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                                        <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                                            <input 
                                                type="checkbox" 
                                                checked={formData.marketplaceTargets?.includes('Shopee-Laptops')}
                                                onChange={(e) => {
                                                    const targets = formData.marketplaceTargets || [];
                                                    if (e.target.checked) {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: [...targets, 'Shopee-Laptops'] }));
                                                    } else {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: targets.filter(t => t !== 'Shopee-Laptops') }));
                                                    }
                                                }}
                                                className="form-checkbox h-5 w-5 text-orange-600 rounded focus:ring-orange-500"
                                                disabled={readOnly}
                                            />
                                            <div>
                                                <div className="font-medium">Shopee-Laptops</div>
                                                <div className="text-xs text-slate-500">Laptop marketplace</div>
                                            </div>
                                        </label>
                                        <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                                            <input 
                                                type="checkbox" 
                                                checked={formData.marketplaceTargets?.includes('Shopee-Parts')}
                                                onChange={(e) => {
                                                    const targets = formData.marketplaceTargets || [];
                                                    if (e.target.checked) {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: [...targets, 'Shopee-Parts'] }));
                                                    } else {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: targets.filter(t => t !== 'Shopee-Parts') }));
                                                    }
                                                }}
                                                className="form-checkbox h-5 w-5 text-orange-600 rounded focus:ring-orange-500"
                                                disabled={readOnly}
                                            />
                                            <div>
                                                <div className="font-medium">Shopee-Parts</div>
                                                <div className="text-xs text-slate-500">Parts marketplace</div>
                                            </div>
                                        </label>
                                        <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                                            <input 
                                                type="checkbox" 
                                                checked={formData.marketplaceTargets?.includes('Lazada-Laptops')}
                                                onChange={(e) => {
                                                    const targets = formData.marketplaceTargets || [];
                                                    if (e.target.checked) {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: [...targets, 'Lazada-Laptops'] }));
                                                    } else {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: targets.filter(t => t !== 'Lazada-Laptops') }));
                                                    }
                                                }}
                                                className="form-checkbox h-5 w-5 text-blue-600 rounded focus:ring-blue-500"
                                                disabled={readOnly}
                                            />
                                            <div>
                                                <div className="font-medium">Lazada-Laptops</div>
                                                <div className="text-xs text-slate-500">Laptop marketplace</div>
                                            </div>
                                        </label>
                                        <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                                            <input 
                                                type="checkbox" 
                                                checked={formData.marketplaceTargets?.includes('Lazada-Parts')}
                                                onChange={(e) => {
                                                    const targets = formData.marketplaceTargets || [];
                                                    if (e.target.checked) {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: [...targets, 'Lazada-Parts'] }));
                                                    } else {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: targets.filter(t => t !== 'Lazada-Parts') }));
                                                    }
                                                }}
                                                className="form-checkbox h-5 w-5 text-blue-600 rounded focus:ring-blue-500"
                                                disabled={readOnly}
                                            />
                                            <div>
                                                <div className="font-medium">Lazada-Parts</div>
                                                <div className="text-xs text-slate-500">Parts marketplace</div>
                                            </div>
                                        </label>
                                        <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                                            <input 
                                                type="checkbox" 
                                                checked={formData.marketplaceTargets?.includes('Shopee-Casterly')}
                                                onChange={(e) => {
                                                    const targets = formData.marketplaceTargets || [];
                                                    if (e.target.checked) {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: [...targets, 'Shopee-Casterly'] }));
                                                    } else {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: targets.filter(t => t !== 'Shopee-Casterly') }));
                                                    }
                                                }}
                                                className="form-checkbox h-5 w-5 text-orange-600 rounded focus:ring-orange-500"
                                                disabled={readOnly}
                                            />
                                            <div>
                                                <div className="font-medium">Shopee-Casterly</div>
                                                <div className="text-xs text-slate-500">Casterly branded items</div>
                                            </div>
                                        </label>
                                        <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                                            <input 
                                                type="checkbox" 
                                                checked={formData.marketplaceTargets?.includes('Lazada-Casterly')}
                                                onChange={(e) => {
                                                    const targets = formData.marketplaceTargets || [];
                                                    if (e.target.checked) {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: [...targets, 'Lazada-Casterly'] }));
                                                    } else {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: targets.filter(t => t !== 'Lazada-Casterly') }));
                                                    }
                                                }}
                                                className="form-checkbox h-5 w-5 text-blue-600 rounded focus:ring-blue-500"
                                                disabled={readOnly}
                                            />
                                            <div>
                                                <div className="font-medium">Lazada-Casterly</div>
                                                <div className="text-xs text-slate-500">Casterly branded items</div>
                                            </div>
                                        </label>
                                        <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                                            <input 
                                                type="checkbox" 
                                                checked={formData.marketplaceTargets?.includes('Tiktok-Casterly')}
                                                onChange={(e) => {
                                                    const targets = formData.marketplaceTargets || [];
                                                    if (e.target.checked) {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: [...targets, 'Tiktok-Casterly'] }));
                                                    } else {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: targets.filter(t => t !== 'Tiktok-Casterly') }));
                                                    }
                                                }}
                                                className="form-checkbox h-5 w-5 text-purple-600 rounded focus:ring-purple-500"
                                                disabled={readOnly}
                                            />
                                            <div>
                                                <div className="font-medium">Tiktok-Casterly</div>
                                                <div className="text-xs text-slate-500">Casterly branded items</div>
                                            </div>
                                        </label>
                                        <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                                            <input 
                                                type="checkbox" 
                                                checked={formData.marketplaceTargets?.includes('Meta-JM505')}
                                                onChange={(e) => {
                                                    const targets = formData.marketplaceTargets || [];
                                                    if (e.target.checked) {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: [...targets, 'Meta-JM505'] }));
                                                    } else {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: targets.filter(t => t !== 'Meta-JM505') }));
                                                    }
                                                }}
                                                className="form-checkbox h-5 w-5 text-blue-500 rounded focus:ring-blue-500"
                                                disabled={readOnly}
                                            />
                                            <div>
                                                <div className="font-medium">Meta-JM505</div>
                                                <div className="text-xs text-slate-500">JM505 branded items</div>
                                            </div>
                                        </label>
                                        <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                                            <input 
                                                type="checkbox" 
                                                checked={formData.marketplaceTargets?.includes('Ebay-JM505')}
                                                onChange={(e) => {
                                                    const targets = formData.marketplaceTargets || [];
                                                    if (e.target.checked) {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: [...targets, 'Ebay-JM505'] }));
                                                    } else {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: targets.filter(t => t !== 'Ebay-JM505') }));
                                                    }
                                                }}
                                                className="form-checkbox h-5 w-5 text-gray-600 rounded focus:ring-gray-500"
                                                disabled={readOnly}
                                            />
                                            <div>
                                                <div className="font-medium">Ebay-JM505</div>
                                                <div className="text-xs text-slate-500">JM505 branded items</div>
                                            </div>
                                        </label>
                                        <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                                            <input 
                                                type="checkbox" 
                                                checked={formData.marketplaceTargets?.includes('Amazon-JM505')}
                                                onChange={(e) => {
                                                    const targets = formData.marketplaceTargets || [];
                                                    if (e.target.checked) {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: [...targets, 'Amazon-JM505'] }));
                                                    } else {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: targets.filter(t => t !== 'Amazon-JM505') }));
                                                    }
                                                }}
                                                className="form-checkbox h-5 w-5 text-yellow-600 rounded focus:ring-yellow-500"
                                                disabled={readOnly}
                                            />
                                            <div>
                                                <div className="font-medium">Amazon-JM505</div>
                                                <div className="text-xs text-slate-500">JM505 branded items</div>
                                            </div>
                                        </label>
                                        <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                                            <input 
                                                type="checkbox" 
                                                checked={formData.marketplaceTargets?.includes('Ebay-Casterly')}
                                                onChange={(e) => {
                                                    const targets = formData.marketplaceTargets || [];
                                                    if (e.target.checked) {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: [...targets, 'Ebay-Casterly'] }));
                                                    } else {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: targets.filter(t => t !== 'Ebay-Casterly') }));
                                                    }
                                                }}
                                                className="form-checkbox h-5 w-5 text-gray-600 rounded focus:ring-gray-500"
                                                disabled={readOnly}
                                            />
                                            <div>
                                                <div className="font-medium">Ebay-Casterly</div>
                                                <div className="text-xs text-slate-500">Casterly branded items</div>
                                            </div>
                                        </label>
                                        <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                                            <input 
                                                type="checkbox" 
                                                checked={formData.marketplaceTargets?.includes('Amazon-Casterly')}
                                                onChange={(e) => {
                                                    const targets = formData.marketplaceTargets || [];
                                                    if (e.target.checked) {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: [...targets, 'Amazon-Casterly'] }));
                                                    } else {
                                                        setFormData(prev => ({ ...prev, marketplaceTargets: targets.filter(t => t !== 'Amazon-Casterly') }));
                                                    }
                                                }}
                                                className="form-checkbox h-5 w-5 text-yellow-600 rounded focus:ring-yellow-500"
                                                disabled={readOnly}
                                            />
                                            <div>
                                                <div className="font-medium">Amazon-Casterly</div>
                                                <div className="text-xs text-slate-500">Casterly branded items</div>
                                            </div>
                                        </label>
                                    </div>
                                    <p className="text-xs text-slate-500 mt-2">Select which marketplaces this product should appear on. All products will appear on Meta and TikTok by default.</p>
                                </div>
                                
                                {/* Sales Type */}
                                <div>
                                    <label className="block text-sm font-medium mb-1">Sales Type</label>
                                    <select 
                                        name="salesType" 
                                        value={formData.salesType || 'Both'} 
                                        onChange={handleChange} 
                                        className="custom-select w-full" 
                                        disabled={readOnly}
                                    >
                                        <option value="Retail">Retail Only</option>
                                        <option value="Wholesale">Wholesale Only</option>
                                        <option value="Both">Both Retail & Wholesale</option>
                                    </select>
                                </div>
                                
                                {/* Condition */}
                                <div>
                                    <label className="block text-sm font-medium mb-1">Condition</label>
                                    <select 
                                        name="condition" 
                                        value={formData.condition || 'New'} 
                                        onChange={handleChange} 
                                        className="custom-select w-full" 
                                        disabled={readOnly}
                                    >
                                        <option value="New">New</option>
                                        <option value="Used">Used</option>
                                    </select>
                                </div>
                                
                                {/* Product Status */}
                                <div>
                                    <label className="block text-sm font-medium mb-1">Product Status</label>
                                    <select 
                                        name="productStatus" 
                                        value={formData.productStatus || ''} 
                                        onChange={handleChange} 
                                        className="custom-select w-full" 
                                        disabled={readOnly}
                                    >
                                        <option value="">Select Status</option>
                                        <option value="Service">Service</option>
                                        <option value="Ready">Ready</option>
                                    </select>
                                </div>                            </div>
                        </div>
                    )}

                    {/* Specs Tab */}
                    {activeTab === 'specs' && (
                        <div className="max-w-3xl mx-auto space-y-6">
                            {/* Hardware Condition & Upgrade Options Section */}
                            <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                                <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-700 pb-2">Hardware Condition & Upgrade Options</h3>
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium mb-1">Battery Condition</label>
                                        <select 
                                            name="batteryCondition"
                                            value={formData.batteryCondition || ''}
                                            onChange={(e) => setFormData(prev => ({ ...prev, batteryCondition: e.target.value || undefined }))}
                                            className="input-field w-full"
                                            disabled={readOnly}
                                        >
                                            <option value="">Select Battery Condition</option>
                                            <option value="Excellent">Excellent</option>
                                            <option value="Good">Good</option>
                                            <option value="Fair">Fair</option>
                                            <option value="Poor">Poor</option>
                                            <option value="Not Applicable">Not Applicable</option>
                                        </select>
                                    </div>
                                    
                                    <div className="flex items-end">
                                        <div className="flex-1">
                                            <label className="block text-sm font-medium mb-1">Upgrade Capabilities</label>
                                            <div className="flex gap-4">
                                                <label className="flex items-center gap-2">
                                                    <input 
                                                        type="checkbox" 
                                                        checked={!!formData.canUpgradeRAM}
                                                        onChange={(e) => setFormData(prev => ({ ...prev, canUpgradeRAM: e.target.checked }))}
                                                        className="form-checkbox h-5 w-5 text-indigo-600 rounded focus:ring-indigo-500"
                                                        disabled={readOnly}
                                                    />
                                                    <span className="text-sm">RAM Upgrade Supported</span>
                                                </label>
                                                
                                                <label className="flex items-center gap-2">
                                                    <input 
                                                        type="checkbox" 
                                                        checked={!!formData.canUpgradeSSD}
                                                        onChange={(e) => setFormData(prev => ({ ...prev, canUpgradeSSD: e.target.checked }))}
                                                        className="form-checkbox h-5 w-5 text-indigo-600 rounded focus:ring-indigo-500"
                                                        disabled={readOnly}
                                                    />
                                                    <span className="text-sm">SSD Upgrade Supported</span>
                                                </label>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            
                            {/* Structured Device/QC Fields (per variant) */}
                            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                                <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-700 pb-2">
                                    Device Details (Per Variant)
                                </h3>

                                <div className="space-y-6">
                                    {formData.variants.map((variant, index) => (
                                        <div key={index} className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
                                            <div className="font-medium text-slate-800 dark:text-slate-200 mb-3">
                                                {variant.name || `Variant ${index + 1}`}
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                {!!variant.trackSerials && (
                                                    <div>
                                                        <label className="block text-sm font-medium mb-1">Serial Number</label>
                                                        <input
                                                            type="text"
                                                            value={variant.serialNumber || ''}
                                                            onChange={(e) => handleVariantChange(index, 'serialNumber', e.target.value)}
                                                            className="input-field w-full"
                                                            disabled={readOnly}
                                                        />
                                                    </div>
                                                )}
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Processor</label>
                                                    <input
                                                        type="text"
                                                        value={variant.processor || ''}
                                                        onChange={(e) => handleVariantChange(index, 'processor', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Cores</label>
                                                    <input
                                                        type="number"
                                                        value={variant.cores ?? ''}
                                                        onChange={(e) => handleVariantChange(index, 'cores', e.target.value === '' ? undefined : Number(e.target.value))}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                        min={0}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">GPU</label>
                                                    <input
                                                        type="text"
                                                        value={variant.graphicsGpu || ''}
                                                        onChange={(e) => handleVariantChange(index, 'graphicsGpu', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>

                                                <div>
                                                    <label className="block text-sm font-medium mb-1">RAM S1</label>
                                                    <input
                                                        type="text"
                                                        value={variant.ramSlot1 || ''}
                                                        onChange={(e) => handleVariantChange(index, 'ramSlot1', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">RAM S2</label>
                                                    <input
                                                        type="text"
                                                        value={variant.ramSlot2 || ''}
                                                        onChange={(e) => handleVariantChange(index, 'ramSlot2', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">RAM S3</label>
                                                    <input
                                                        type="text"
                                                        value={variant.ramSlot3 || ''}
                                                        onChange={(e) => handleVariantChange(index, 'ramSlot3', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">RAM S4</label>
                                                    <input
                                                        type="text"
                                                        value={variant.ramSlot4 || ''}
                                                        onChange={(e) => handleVariantChange(index, 'ramSlot4', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>

                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Storage</label>
                                                    <input
                                                        type="text"
                                                        value={variant.storage || ''}
                                                        onChange={(e) => handleVariantChange(index, 'storage', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Upgrade</label>
                                                    <select
                                                        value={variant.storageUpgrade ? 'Yes' : 'No'}
                                                        onChange={(e) => handleVariantChange(index, 'storageUpgrade', e.target.value === 'Yes')}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    >
                                                        <option value="No">No</option>
                                                        <option value="Yes">Yes</option>
                                                    </select>
                                                </div>

                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Resolution</label>
                                                    <input
                                                        type="text"
                                                        value={variant.resolution || ''}
                                                        onChange={(e) => handleVariantChange(index, 'resolution', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">OS</label>
                                                    <input
                                                        type="text"
                                                        value={variant.os || ''}
                                                        onChange={(e) => handleVariantChange(index, 'os', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>

                                                <div>
                                                    <label className="block text-sm font-medium mb-1">WiFi</label>
                                                    <input
                                                        type="text"
                                                        value={variant.wifiStandard || ''}
                                                        onChange={(e) => handleVariantChange(index, 'wifiStandard', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Ports</label>
                                                    <input
                                                        type="text"
                                                        value={variant.portType || ''}
                                                        onChange={(e) => handleVariantChange(index, 'portType', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">SIM</label>
                                                    <input
                                                        type="text"
                                                        value={variant.simNetwork || ''}
                                                        onChange={(e) => handleVariantChange(index, 'simNetwork', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>

                                                <div className="md:col-span-2">
                                                    <label className="block text-sm font-medium mb-1">Features</label>
                                                    <div className="flex flex-wrap gap-4">
                                                        <label className="flex items-center gap-2">
                                                            <input
                                                                type="checkbox"
                                                                checked={!!variant.touchscreen}
                                                                onChange={(e) => handleVariantChange(index, 'touchscreen', e.target.checked)}
                                                                disabled={readOnly}
                                                            />
                                                            <span className="text-sm">Touch</span>
                                                        </label>
                                                        <label className="flex items-center gap-2">
                                                            <input
                                                                type="checkbox"
                                                                checked={!!variant.webcam}
                                                                onChange={(e) => handleVariantChange(index, 'webcam', e.target.checked)}
                                                                disabled={readOnly}
                                                            />
                                                            <span className="text-sm">Webcam</span>
                                                        </label>
                                                        <label className="flex items-center gap-2">
                                                            <input
                                                                type="checkbox"
                                                                checked={!!variant.backlitKb}
                                                                onChange={(e) => handleVariantChange(index, 'backlitKb', e.target.checked)}
                                                                disabled={readOnly}
                                                            />
                                                            <span className="text-sm">Backlit</span>
                                                        </label>
                                                        <label className="flex items-center gap-2">
                                                            <input
                                                                type="checkbox"
                                                                checked={!!variant.fingerprint}
                                                                onChange={(e) => handleVariantChange(index, 'fingerprint', e.target.checked)}
                                                                disabled={readOnly}
                                                            />
                                                            <span className="text-sm">Fingerprint</span>
                                                        </label>
                                                    </div>
                                                </div>

                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Battery Health</label>
                                                    <input
                                                        type="number"
                                                        value={variant.batteryHealth ?? ''}
                                                        onChange={(e) => handleVariantChange(index, 'batteryHealth', e.target.value === '' ? undefined : Number(e.target.value))}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                        min={0}
                                                        max={100}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Cycles</label>
                                                    <input
                                                        type="number"
                                                        value={variant.batteryCycles ?? ''}
                                                        onChange={(e) => handleVariantChange(index, 'batteryCycles', e.target.value === '' ? undefined : Number(e.target.value))}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                        min={0}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Design Cap</label>
                                                    <input
                                                        type="text"
                                                        value={variant.designCapacity || ''}
                                                        onChange={(e) => handleVariantChange(index, 'designCapacity', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Full Cap</label>
                                                    <input
                                                        type="text"
                                                        value={variant.fullChargeCap || ''}
                                                        onChange={(e) => handleVariantChange(index, 'fullChargeCap', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>

                                                <div className="md:col-span-2">
                                                    <label className="block text-sm font-medium mb-1">QC Tests</label>
                                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                                                        {[
                                                            { key: 'keyboardTest', label: 'KB' },
                                                            { key: 'displayTest', label: 'Disp' },
                                                            { key: 'portsTest', label: 'Port' },
                                                            { key: 'speakerTest', label: 'Spk' },
                                                            { key: 'micTest', label: 'Mic' },
                                                            { key: 'cameraTest', label: 'Cam' }
                                                        ].map(({ key, label }) => (
                                                            <div key={key}>
                                                                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">{label}</label>
                                                                <select
                                                                    value={(variant as any)[key] || 'pending'}
                                                                    onChange={(e) => handleVariantChange(index, key as any, e.target.value)}
                                                                    className="input-field w-full"
                                                                    disabled={readOnly}
                                                                >
                                                                    <option value="pending">pending</option>
                                                                    <option value="pass">pass</option>
                                                                    <option value="fail">fail</option>
                                                                </select>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="flex justify-between items-center">
                                <label className="block text-sm font-medium">Technical Specifications</label>
                            </div>
                            <div className="relative">
                                <textarea 
                                    name="specs" 
                                    value={formData.specs} 
                                    onChange={handleChange} 
                                    rows={15} 
                                    className="input-field w-full px-3 py-2.5 font-mono text-sm leading-relaxed"
                                    disabled={readOnly}
                                    placeholder="- Processor: ...&#10;- RAM: ...&#10;- Storage: ..."
                                ></textarea>
                                <CopyButton text={formData.specs} />
                            </div>
                        </div>
                    )}

                    {/* Pricing Tab */}
                    {activeTab === 'pricing' && (
                        <div className="space-y-6">
                            {formData.variants.map((variant, index) => (
                                <div key={index} className="bg-white dark:bg-slate-800 p-6 rounded-xl border border-slate-200 dark:border-slate-700 relative group">
                                    {!readOnly && formData.variants.length > 1 && (
                                        <button onClick={() => removeVariant(index)} className="absolute top-4 right-4 text-red-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity">Remove Variant</button>
                                    )}
                                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                                        <div className="md:col-span-4">
                                            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Variant Name</label>
                                            <input 
                                                type="text" 
                                                value={variant.name} 
                                                onChange={e => handleVariantChange(index, 'name', e.target.value)} 
                                                className="input-field w-full px-3 py-2.5 font-medium" 
                                                disabled={readOnly}
                                                placeholder="e.g. 16GB RAM / 512GB SSD"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">SKU</label>
                                            <div className="flex gap-2">
                                                <input type="text" value={variant.sku} onChange={e => handleVariantChange(index, 'sku', e.target.value)} className="input-field w-full px-3 py-2 font-mono" disabled={readOnly} />
                                                {!readOnly && !variant.sku && (
                                                    <button 
                                                        onClick={() => autoFillVariantIds(index)}
                                                        className="btn btn-secondary btn-sm"
                                                        title="Auto-fill SKU"
                                                    >
                                                        Auto
                                                    </button>
                                                )}
                                            </div>
                                            <div className="text-xs text-slate-500 mt-1">Auto-generated: {generateSku()}</div>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Barcode</label>
                                            <div className="flex gap-2">
                                                <input type="text" value={variant.barcode} onChange={e => handleVariantChange(index, 'barcode', e.target.value)} className="input-field w-full px-3 py-2 font-mono" disabled={readOnly} />
                                                {!readOnly && !variant.barcode && (
                                                    <button 
                                                        onClick={() => autoFillVariantIds(index)}
                                                        className="btn btn-secondary btn-sm"
                                                        title="Auto-fill Barcode"
                                                    >
                                                        Auto
                                                    </button>
                                                )}
                                            </div>
                                            <div className="text-xs text-slate-500 mt-1">Auto-generated: {generateBarcode()}</div>
                                        </div>
                                        <div className="flex items-end">
                                            <label className="flex items-center gap-2">
                                                <input
                                                    type="checkbox"
                                                    checked={!!variant.trackSerials}
                                                    onChange={(e) => handleVariantChange(index, 'trackSerials', e.target.checked)}
                                                    className="form-checkbox h-5 w-5 text-indigo-600 rounded focus:ring-indigo-500"
                                                    disabled={readOnly}
                                                />
                                                <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Track Serials / Advanced Fields</span>
                                            </label>
                                        </div>
                                        {!!variant.trackSerials && (
                                            <div>
                                                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">RFID Tag</label>
                                                <input type="text" value={variant.rfidTag} onChange={e => handleVariantChange(index, 'rfidTag', e.target.value)} className="input-field w-full px-3 py-2" disabled={readOnly} placeholder="e.g. RFID123456789" />
                                            </div>
                                        )}
                                        <div>
                                            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Warranty</label>
                                            <input type="text" value={variant.warranty} onChange={e => handleVariantChange(index, 'warranty', e.target.value)} className="input-field w-full px-3 py-2" disabled={readOnly} placeholder="e.g. 1 Year" />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Quantity</label>
                                            <div className="flex flex-col gap-1">
                                                <input type="number" value={variant.quantity} onChange={e => handleVariantChange(index, 'quantity', parseFloat(e.target.value))} className="input-field w-full px-3 py-2" disabled={readOnly} min="0" />
                                                {variant.availableItems && Array.isArray(variant.availableItems) && (
                                                    <div className="text-xs text-slate-500 mt-1">
                                                        Available: {variant.availableItems.length} | Sold: {variant.soldItems?.length || 0}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Cost Price</label>
                                            <input type="number" value={variant.costPrice} onChange={e => handleVariantChange(index, 'costPrice', parseFloat(e.target.value))} className="input-field-lg w-full px-4 py-3 font-medium" disabled={readOnly} />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Retail Price</label>
                                            <input type="number" value={variant.salePrice} onChange={e => handleVariantChange(index, 'salePrice', parseFloat(e.target.value))} className="input-field-lg w-full px-4 py-3 font-bold text-indigo-600" disabled={readOnly} />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Wholesale Price</label>
                                            <input type="number" value={variant.wholesalePrice} onChange={e => handleVariantChange(index, 'wholesalePrice', parseFloat(e.target.value))} className="input-field-lg w-full px-4 py-3" disabled={readOnly} />
                                        </div>
                                        
                                        {/* E-commerce Price */}
                                        <div>
                                            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">E-commerce Price</label>
                                            <input type="number" value={variant.ecommercePrice || ''} onChange={e => handleVariantChange(index, 'ecommercePrice', parseFloat(e.target.value) || undefined)} className="input-field-lg w-full px-4 py-3" disabled={readOnly} />
                                        </div>
                                        
                                        <div>
                                            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Margin (%)</label>
                                            {readOnly ? (
                                                <div className="p-2 bg-slate-50 dark:bg-slate-800 rounded text-center font-medium">
                                                    {variant.costPrice && variant.salePrice && variant.salePrice !== 0 ? 
                                                        `${Math.round(((variant.salePrice - variant.costPrice) / variant.salePrice) * 100)}%` : 
                                                        'N/A'
                                                    }
                                                </div>
                                            ) : (
                                                <div className="flex items-center gap-2">
                                                    <input 
                                                        type="number" 
                                                        value={variant.costPrice && variant.salePrice && variant.salePrice !== 0 ? 
                                                            Math.round(((variant.salePrice - variant.costPrice) / variant.salePrice) * 100) : 0
                                                        } 
                                                        onChange={(e) => {
                                                            const margin = parseFloat(e.target.value);
                                                            if (!isNaN(margin) && variant.costPrice > 0) {
                                                                // Calculate sale price based on margin
                                                                const newSalePrice = Math.round((variant.costPrice / (1 - margin / 100)) * 100) / 100;
                                                                handleVariantChange(index, 'salePrice', newSalePrice);
                                                            }
                                                        }} 
                                                        className="custom-select-sm" 
                                                        min="0" 
                                                        max="100" 
                                                    />
                                                    <span className="text-slate-500">%</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    
                                    {!readOnly && (
                                        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700 flex flex-wrap gap-2">
                                            <button 
                                                onClick={() => {
                                                    // Apply 10% markup to retail price
                                                    const newPrice = Math.round(variant.costPrice * 1.1 * 100) / 100;
                                                    handleVariantChange(index, 'salePrice', newPrice);
                                                }}
                                                className="btn btn-secondary btn-sm"
                                            >
                                                +10% Markup
                                            </button>
                                            <button 
                                                onClick={() => {
                                                    // Apply 20% markup to retail price
                                                    const newPrice = Math.round(variant.costPrice * 1.2 * 100) / 100;
                                                    handleVariantChange(index, 'salePrice', newPrice);
                                                }}
                                                className="btn btn-secondary btn-sm"
                                            >
                                                +20% Markup
                                            </button>
                                            <button 
                                                onClick={() => {
                                                    // Apply 30% markup to retail price
                                                    const newPrice = Math.round(variant.costPrice * 1.3 * 100) / 100;
                                                    handleVariantChange(index, 'salePrice', newPrice);
                                                }}
                                                className="btn btn-secondary btn-sm"
                                            >
                                                +30% Markup
                                            </button>
                                            <button 
                                                onClick={() => {
                                                    // Match retail price to wholesale price (for products sold only wholesale)
                                                    handleVariantChange(index, 'salePrice', variant.wholesalePrice);
                                                }}
                                                className="btn btn-secondary btn-sm"
                                            >
                                                Match Wholesale
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ))}
                            {!readOnly && (
                                <div className="flex flex-wrap gap-3">
                                    <button onClick={addVariant} className="btn btn-secondary flex-1 border-dashed border-2 py-3">+ Add Variant</button>
                                    <button onClick={autoFillAllVariants} className="btn btn-primary py-3 px-4">Auto-fill All IDs</button>
                                    <button 
                                        onClick={() => {
                                            // Apply 20% markup to all variants
                                            const newVariants = formData.variants.map(v => ({
                                                ...v,
                                                salePrice: Math.round(v.costPrice * 1.2 * 100) / 100
                                            }));
                                            setFormData(prev => ({ ...prev, variants: newVariants }));
                                            alert('20% markup applied to all variants');
                                        }}
                                        className="btn btn-warning py-3 px-4"
                                    >
                                        Apply 20% Markup to All
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Stock Tab */}
                    {activeTab === 'stock' && (
                        <div className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg border border-blue-100 dark:border-blue-800 text-sm text-blue-800 dark:text-blue-300">
                                    <div className="text-xs uppercase font-bold mb-1">Total Stock</div>
                                    <div className="text-2xl font-bold">{formData.variants.reduce((acc, v) => acc + (v.quantity || 0), 0)}</div>
                                </div>
                                <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg border border-green-100 dark:border-green-800 text-sm text-green-800 dark:text-green-300">
                                    <div className="text-xs uppercase font-bold mb-1">Total Value</div>
                                    <div className="text-2xl font-bold">{formatCurrency(Math.round(formData.variants.reduce((acc, v) => acc + (v.quantity * v.costPrice || 0), 0) * 100) / 100, getCurrencyConfigFromSettings(appSettings))}</div>
                                </div>
                                <div className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-lg border border-amber-100 dark:border-amber-800 text-sm text-amber-800 dark:text-amber-300">
                                    <div className="text-xs uppercase font-bold mb-1">Avg. Cost</div>
                                    <div className="text-2xl font-bold">{formData.variants.length > 0 ? formatCurrency(Math.round(formData.variants.reduce((acc, v) => acc + v.costPrice, 0) / formData.variants.length * 100) / 100, getCurrencyConfigFromSettings(appSettings)) : '0.00'}</div>
                                </div>
                            </div>

                            {!readOnly && (
                                <div className="flex flex-wrap gap-3">
                                    <button
                                        onClick={() => {
                                            let addedCount = 0;
                                            for (const variant of formData.variants) {
                                                addedCount += addLabelsForVariant(variant);
                                            }
                                            if (addedCount === 0) {
                                                toast.error('No labels were added. Please set barcode or SKU first.', {
                                                    position: 'top-right',
                                                    duration: 3000
                                                });
                                            } else {
                                                toast.success(`Added ${addedCount} labels to print queue`, {
                                                    position: 'top-right',
                                                    duration: 3000,
                                                    icon: '🖨️'
                                                });
                                            }
                                        }}
                                        className="btn btn-primary"
                                    >
                                        Add All New SKUs to Labels
                                    </button>
                                </div>
                            )}
                            
                            <div className="space-y-6">
                                {formData.variants.map((variant, index) => {
                                    const showAdvanced = !!variant.trackSerials;
                                    return (
                                    <div key={index} className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                                        <div className="p-4 border-b border-slate-200 dark:border-slate-700">
                                            <h3 className="font-medium text-slate-800 dark:text-slate-200">{variant.name} ({(variant.availableItems && Array.isArray(variant.availableItems) ? variant.availableItems.length : variant.quantity)} items)</h3>
                                        </div>
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left text-sm">
                                                <thead className="bg-slate-50 dark:bg-slate-800">
                                                    <tr>
                                                        <th className="p-3 text-center">#</th>
                                                        <th className="p-3 text-center">Auto-generated Barcode</th>
                                                        {showAdvanced && <th className="p-3 text-center">Serial Number</th>}
                                                        {showAdvanced && <th className="p-3 text-center">RFID Tag</th>}
                                                        {showAdvanced && <th className="p-3 text-center">Batch Number</th>}
                                                        {showAdvanced && <th className="p-3 text-center">Expiry Date</th>}
                                                        {showAdvanced && <th className="p-3 text-center">Location Notes</th>}
                                                        <th className="p-3 text-center">Print</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                                                    {(variant.availableItems && Array.isArray(variant.availableItems) ? variant.availableItems.length : variant.quantity) > 100 ? (
                                                        // Show summary view for large quantities to prevent performance issues
                                                        <tr className="hover:bg-slate-50 dark:hover:bg-slate-800">
                                                            <td colSpan={showAdvanced ? 8 : 3} className="p-4 text-center">
                                                                <div className="text-slate-600 dark:text-slate-300">
                                                                    Large quantity detected ({(variant.availableItems && Array.isArray(variant.availableItems) ? variant.availableItems.length : variant.quantity)} items). Individual tracking skipped for performance.
                                                                    <br />
                                                                    <button 
                                                                        onClick={() => {
                                                                            // Bulk print functionality for large quantities
                                                                            if (!variant.barcode && !variant.sku) {
                                                                                alert('Please set barcode or SKU first');
                                                                                return;
                                                                            }
                                                                            
                                                                            // Print all items in bulk
                                                                            const individualItems = variant.individualItems || [];
                                                                            let addedCount = 0;
                                                                            
                                                                            // If we have individual items tracking, use those
                                                                            if (individualItems.length > 0) {
                                                                                // Print all individual items
                                                                                for (const item of individualItems) {
                                                                                    if (!item.sold) { // Only print items that haven't been sold
                                                                                        // Extract specs info
                                                                                        const specs = formData.specs || '';
                                                                                        const ramMatch = specs.match(/RAM[:\s]*([\w\s]+?)(?:,|$|\n)/i) || specs.match(/([\d]+GB?\s*RAM)/i);
                                                                                        const storageMatch = specs.match(/(?:SSD|HDD|Storage)[:\s]*([\w\s]+?)(?:,|$|\n)/i) || specs.match(/([\d]+GB?\s*(?:SSD|HDD))/i);
                                                                                        const cpuMatch = specs.match(/(?:CPU|Processor)[:\s]*([\w\s]+?)(?:,|$|\n)/i);
                                                                                        
                                                                                        addToPrintQueue({
                                                                                            productName: formData.name,
                                                                                            variantName: variant.name,
                                                                                            barcode: item.barcode,
                                                                                            sku: item.barcode,
                                                                                            specs: formData.specs || '',
                                                                                            brand: formData.brand || '',
                                                                                            model: formData.model || '',
                                                                                            ram: ramMatch ? ramMatch[1].trim() : (formData.canUpgradeRAM ? 'Upgradable' : ''),
                                                                                            storage: storageMatch ? storageMatch[1].trim() : (formData.canUpgradeSSD ? 'Upgradable' : ''),
                                                                                            cpu: cpuMatch ? cpuMatch[1].trim() : '',
                                                                                            condition: formData.condition || '',
                                                                                            price: variant.salePrice || 0
                                                                                        });
                                                                                        addedCount += 1;
                                                                                    }
                                                                                }
                                                                            } else {
                                                                                // Fallback to the old behavior if no individual items exist
                                                                                const itemCount = (variant.availableItems && Array.isArray(variant.availableItems)) ? variant.availableItems.length : variant.quantity;
                                                                                for (let i = 0; i < itemCount; i++) {
                                                                                    const itemBarcode = `${variant.barcode || variant.sku || 'N/A'}-${i + 1}`;
                                                                                    
                                                                                    // Extract specs info
                                                                                    const specs = formData.specs || '';
                                                                                    const ramMatch = specs.match(/RAM[:\s]*([\w\s]+?)(?:,|$|\n)/i) || specs.match(/([\d]+GB?\s*RAM)/i);
                                                                                    const storageMatch = specs.match(/(?:SSD|HDD|Storage)[:\s]*([\w\s]+?)(?:,|$|\n)/i) || specs.match(/([\d]+GB?\s*(?:SSD|HDD))/i);
                                                                                    const cpuMatch = specs.match(/(?:CPU|Processor)[:\s]*([\w\s]+?)(?:,|$|\n)/i);
                                                                                    
                                                                                    addToPrintQueue({
                                                                                        productName: formData.name,
                                                                                        variantName: variant.name,
                                                                                        barcode: itemBarcode,
                                                                                        sku: itemBarcode,
                                                                                        specs: formData.specs || '',
                                                                                        brand: formData.brand || '',
                                                                                        model: formData.model || '',
                                                                                        ram: ramMatch ? ramMatch[1].trim() : (formData.canUpgradeRAM ? 'Upgradable' : ''),
                                                                                        storage: storageMatch ? storageMatch[1].trim() : (formData.canUpgradeSSD ? 'Upgradable' : ''),
                                                                                        cpu: cpuMatch ? cpuMatch[1].trim() : '',
                                                                                        condition: formData.condition || '',
                                                                                        price: variant.salePrice || 0
                                                                                    });
                                                                                    addedCount += 1;
                                                                                }
                                                                            }
                                                                            if (addedCount === 0) {
                                                                                toast.error('No printable items were added to the queue', {
                                                                                    position: 'top-right',
                                                                                    duration: 3000
                                                                                });
                                                                            } else {
                                                                                toast.success(`Added ${addedCount} items to print queue`, {
                                                                                    position: 'top-right',
                                                                                    duration: 3000,
                                                                                    icon: '🖨️'
                                                                                });
                                                                            }
                                                                        }}
                                                                        className="mt-2 px-4 py-2 bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-200 rounded-lg hover:bg-indigo-200 dark:hover:bg-indigo-800 transition-colors text-sm inline-flex items-center gap-2"
                                                                        title="Bulk Print All Labels"
                                                                    >
                                                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                                                                        </svg>
                                                                        Bulk Print All ({(variant.availableItems && Array.isArray(variant.availableItems) ? variant.availableItems.length : variant.quantity)} items)
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        // Render individual items only for small quantities
                                                        Array.from({ length: (variant.availableItems && Array.isArray(variant.availableItems)) ? variant.availableItems.length : variant.quantity }, (_, i) => {
                                                            // Generate unique barcode for each item
                                                            const itemBarcode = `${variant.barcode || variant.sku || 'N/A'}-${i + 1}`;
                                                            return (
                                                                <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800">
                                                                    <td className="p-3 text-center font-medium">{i + 1}</td>
                                                                    <td className="p-3 text-center font-mono">
                                                                        <div className="font-bold">{itemBarcode}</div>
                                                                        <div className="text-xs text-slate-500 mt-1">{variant.name}</div>
                                                                    </td>
                                                                    {showAdvanced && (
                                                                        <td className="p-3 text-center">
                                                                            {!readOnly ? (
                                                                                <input 
                                                                                    type="text" 
                                                                                    value={variant.serialNumber || ''} 
                                                                                    onChange={e => handleVariantChange(index, 'serialNumber', e.target.value)}
                                                                                    className="input-field w-full px-2 py-1.5 text-sm"
                                                                                    placeholder="Serial #"
                                                                                />
                                                                            ) : (
                                                                                <div>{variant.serialNumber || 'N/A'}</div>
                                                                            )}
                                                                        </td>
                                                                    )}
                                                                    {showAdvanced && (
                                                                        <td className="p-3 text-center">
                                                                            {!readOnly ? (
                                                                                <input 
                                                                                    type="text" 
                                                                                    value={variant.rfidTag || ''} 
                                                                                    onChange={e => handleVariantChange(index, 'rfidTag', e.target.value)}
                                                                                    className="input-field w-full px-2 py-1.5 text-sm"
                                                                                    placeholder="RFID Tag"
                                                                                />
                                                                            ) : (
                                                                                <div>{variant.rfidTag || 'N/A'}</div>
                                                                            )}
                                                                        </td>
                                                                    )}
                                                                    {showAdvanced && (
                                                                        <td className="p-3 text-center">
                                                                            {!readOnly ? (
                                                                                <input 
                                                                                    type="text" 
                                                                                    value={variant.batchNumber || ''} 
                                                                                    onChange={e => handleVariantChange(index, 'batchNumber', e.target.value)}
                                                                                    className="input-field w-full px-2 py-1.5 text-sm"
                                                                                    placeholder="Batch #"
                                                                                />
                                                                            ) : (
                                                                                <div>{variant.batchNumber || 'N/A'}</div>
                                                                            )}
                                                                        </td>
                                                                    )}
                                                                    {showAdvanced && (
                                                                        <td className="p-3 text-center">
                                                                            {!readOnly ? (
                                                                                <input 
                                                                                    type="date" 
                                                                                    value={variant.expiryDate || ''} 
                                                                                    onChange={e => handleVariantChange(index, 'expiryDate', e.target.value)}
                                                                                    className="input-field w-full px-2 py-1.5 text-sm"
                                                                                />
                                                                            ) : (
                                                                                <div>{variant.expiryDate ? new Date(variant.expiryDate).toLocaleDateString() : 'N/A'}</div>
                                                                            )}
                                                                        </td>
                                                                    )}
                                                                    {showAdvanced && (
                                                                        <td className="p-3 text-center">
                                                                            {!readOnly ? (
                                                                                <input 
                                                                                    type="text" 
                                                                                    value={variant.notes || ''} 
                                                                                    onChange={e => handleVariantChange(index, 'notes', e.target.value)}
                                                                                    className="input-field w-full px-2 py-1.5 text-sm"
                                                                                    placeholder="Aisle, shelf, rack, etc."
                                                                                />
                                                                            ) : (
                                                                                <div>{variant.notes || 'N/A'}</div>
                                                                            )}
                                                                        </td>
                                                                    )}
                                                                    <td className="p-3 text-center">
                                                                        <button 
                                                                            onClick={() => {
                                                                                if (!itemBarcode || itemBarcode === 'N/A-1') {
                                                                                    alert('Please set barcode or SKU first');
                                                                                    return;
                                                                                }
                                                                                // Extract specs info
                                                                                const specs = formData.specs || '';
                                                                                const ramMatch = specs.match(/RAM[:\s]*([\w\s]+?)(?:,|$|\n)/i) || specs.match(/([\d]+GB?\s*RAM)/i);
                                                                                const storageMatch = specs.match(/(?:SSD|HDD|Storage)[:\s]*([\w\s]+?)(?:,|$|\n)/i) || specs.match(/([\d]+GB?\s*(?:SSD|HDD))/i);
                                                                                const cpuMatch = specs.match(/(?:CPU|Processor)[:\s]*([\w\s]+?)(?:,|$|\n)/i);
                                                                                
                                                                                addToPrintQueue({
                                                                                    productName: formData.name,
                                                                                    variantName: variant.name,
                                                                                    barcode: itemBarcode,
                                                                                    sku: itemBarcode,
                                                                                    specs: formData.specs || '',
                                                                                    brand: formData.brand || '',
                                                                                    model: formData.model || '',
                                                                                    ram: ramMatch ? ramMatch[1].trim() : (formData.canUpgradeRAM ? 'Upgradable' : ''),
                                                                                    storage: storageMatch ? storageMatch[1].trim() : (formData.canUpgradeSSD ? 'Upgradable' : ''),
                                                                                    cpu: cpuMatch ? cpuMatch[1].trim() : '',
                                                                                    condition: formData.condition || '',
                                                                                    price: variant.salePrice || 0
                                                                                });
                                                                                toast.success(`Added "${itemBarcode}" to print queue`, {
                                                                                    position: 'top-right',
                                                                                    duration: 2000,
                                                                                    icon: '🖨️'
                                                                                });
                                                                            }}
                                                                            className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg transition-colors"
                                                                            title="Print Label"
                                                                        >
                                                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                                                                            </svg>
                                                                        </button>
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                );
                                })}
                            </div>
                            
                            {!readOnly && (
                                <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
                                    <h3 className="font-medium text-slate-800 dark:text-slate-200 mb-3">Quick Stock Actions</h3>
                                    <div className="flex flex-wrap gap-3">
                                        <button 
                                            onClick={() => {
                                                // Set all variants to zero stock
                                                const newVariants = formData.variants.map(v => ({ ...v, quantity: 0 }));
                                                setFormData(prev => ({ ...prev, variants: newVariants }));
                                                alert('All variant stocks set to zero');
                                            }}
                                            className="btn btn-danger btn-sm flex items-center gap-1"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                            Zero All Stock
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Images Tab */}
                    {activeTab === 'images' && (
                        <div className="space-y-6">
                            {!readOnly && (
                                <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-8 text-center hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                                    <input 
                                        type="file" 
                                        ref={fileInputRef} 
                                        className="hidden" 
                                        accept="image/*" 
                                        onChange={handleImageUpload} 
                                    />
                                    <input
                                        type="file"
                                        ref={bodyPhotoInputRef}
                                        className="hidden"
                                        accept="image/*"
                                        onChange={handleBodyPhotoUpload}
                                    />
                                    <div className="text-slate-400 mb-2">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                    </div>
                                    <p className="text-sm font-medium text-slate-600 dark:text-slate-300">Click to upload image</p>
                                    <p className="text-xs text-slate-400 mt-1">
                                        Max size: 1 MB. 
                                        {appSettings.githubStorage?.enabled ? ' Uploads to GitHub.' : ' Stored locally.'}
                                    </p>
                                </div>
                            )}
                            
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                                {formData.images.map((img, index) => (
                                    <div key={index} className="relative group aspect-square rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-white">
                                        <img src={img} alt={`Product ${index}`} className="w-full h-full object-contain" />
                                        {!readOnly && (
                                            <button 
                                                onClick={() => removeImage(index)} 
                                                className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>

                            <div className="pt-6 border-t border-slate-200 dark:border-slate-700">
                                <h3 className="text-lg font-semibold mb-4 text-slate-800 dark:text-slate-200">Body Photos (Per Variant)</h3>
                                <p className="text-sm text-slate-500 mb-4">Ph A / Ph B / Ph C / Ph D are stored as Cloudinary URLs.</p>

                                <div className="space-y-6">
                                    {formData.variants.map((variant, index) => (
                                        <div key={index} className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
                                            <div className="font-medium text-slate-700 dark:text-slate-300 mb-3">
                                                {variant.name || `Variant ${index + 1}`}
                                            </div>

                                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                                {([
                                                    { key: 'bodyAPhoto', label: 'Ph A' },
                                                    { key: 'bodyBPhoto', label: 'Ph B' },
                                                    { key: 'bodyCPhoto', label: 'Ph C' },
                                                    { key: 'bodyDPhoto', label: 'Ph D' }
                                                ] as const).map(({ key, label }) => {
                                                    const url = (variant as any)[key] as string | undefined;
                                                    return (
                                                        <div key={key} className="space-y-2">
                                                            <div className="text-xs font-bold uppercase text-slate-500">{label}</div>
                                                            <div className="aspect-square rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-white">
                                                                {url ? (
                                                                    <img src={url} alt={`${label}`} className="w-full h-full object-contain" />
                                                                ) : (
                                                                    <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                                                                        No photo
                                                                    </div>
                                                                )}
                                                            </div>
                                                            {!readOnly && (
                                                                <div className="flex gap-2">
                                                                    <button
                                                                        type="button"
                                                                        className="btn btn-secondary btn-sm flex-1"
                                                                        onClick={() => pickBodyPhoto(index, key)}
                                                                    >
                                                                        Upload
                                                                    </button>
                                                                    {url && (
                                                                        <button
                                                                            type="button"
                                                                            className="btn btn-danger btn-sm"
                                                                            onClick={() => handleVariantChange(index, key as any, '')}
                                                                        >
                                                                            Clear
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Marketing Tab */}
                    {activeTab === 'marketing' && (
                        <div className="space-y-6 max-w-3xl mx-auto">
                            <div className="space-y-6">
                                <div>
                                    <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Product Title for Marketing</label>
                                    <div className="relative">
                                        <input 
                                            value={formData.name}
                                            onChange={(e) => setFormData({...formData, name: e.target.value})}
                                            className="input-field w-full px-4 py-3 text-lg font-medium"
                                            placeholder="e.g. Premium Gaming Laptop - RTX 4070"
                                        />
                                        <CopyButton text={formData.name} />
                                    </div>
                                </div>
                                
                                <div>
                                    <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Marketing Description</label>
                                    <div className="relative">
                                        <textarea 
                                            value={formData.description}
                                            onChange={(e) => setFormData({...formData, description: e.target.value})}
                                            rows={6} 
                                            className="input-field w-full px-3 py-2.5" 
                                            placeholder="Enter marketing description for the product"
                                        />
                                        <CopyButton text={formData.description} />
                                    </div>
                                </div>
                                
                                <div>
                                    <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Key Features/Benefits</label>
                                    <div className="relative">
                                        <textarea 
                                            value={formData.specs}
                                            onChange={(e) => setFormData({...formData, specs: e.target.value})}
                                            rows={6} 
                                            className="input-field w-full px-3 py-2.5 font-mono text-sm leading-relaxed" 
                                            placeholder="Enter key features and benefits for marketing"
                                        />
                                        <CopyButton text={formData.specs} />
                                    </div>
                                </div>
                                
                                <div>
                                    <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Target Category</label>
                                    <select 
                                        value={formData.marketingContent?.category || 'Parts'}
                                        onChange={(e) => {
                                            const category = e.target.value as 'Parts' | 'Laptops' | 'Bory';
                                            let cta = '';
                                            switch (category) {
                                                case 'Parts':
                                                    cta = appSettings.marketing?.partsCTA || appSettings.marketing?.defaultCTA || '';
                                                    break;
                                                case 'Laptops':
                                                    cta = appSettings.marketing?.laptopsCTA || appSettings.marketing?.defaultCTA || '';
                                                    break;
                                                case 'Bory':
                                                    cta = appSettings.marketing?.boryCTA || appSettings.marketing?.defaultCTA || '';
                                                    break;
                                                default:
                                                    cta = appSettings.marketing?.defaultCTA || '';
                                            }
                                            setFormData({
                                                ...formData, 
                                                marketingContent: { 
                                                    ...formData.marketingContent, 
                                                    category,
                                                    cta
                                                }
                                            });
                                        }}
                                        className="custom-select w-full"
                                    >
                                        <option value="Parts">Parts</option>
                                        <option value="Laptops">Laptops</option>
                                        <option value="Bory">Bory</option>
                                    </select>
                                </div>
                                
                                <div>
                                    <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Call-to-Action (CTA)</label>
                                    <div className="relative">
                                        <input 
                                            value={formData.marketingContent?.cta || ''}
                                            onChange={(e) => setFormData({...formData, marketingContent: {...formData.marketingContent, cta: e.target.value}})}
                                            className="input-field w-full px-3 py-2.5" 
                                            placeholder="e.g. Buy Now, Shop Today, Limited Offer"
                                        />
                                        <CopyButton text={formData.marketingContent?.cta || ''} />
                                    </div>
                                    <p className="text-xs text-slate-500 mt-1">
                                        {formData.marketingContent?.category === 'Parts' && `Using Parts CTA from Settings: ${appSettings.marketing?.partsCTA || 'Not set'}`}
                                        {formData.marketingContent?.category === 'Laptops' && `Using Laptops CTA from Settings: ${appSettings.marketing?.laptopsCTA || 'Not set'}`}
                                        {formData.marketingContent?.category === 'Bory' && `Using Bory CTA from Settings: ${appSettings.marketing?.boryCTA || 'Not set'}`}
                                        {!formData.marketingContent?.category && `Using Default CTA from Settings: ${appSettings.marketing?.defaultCTA || 'Not set'}`}
                                    </p>
                                </div>
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Short Description</label>
                                        <div className="relative">
                                            <textarea 
                                                value={formData.description?.substring(0, 100) + (formData.description && formData.description.length > 100 ? '...' : '')}
                                                rows={3} 
                                                className="input-field w-full px-3 py-2 bg-slate-50 dark:bg-slate-800"
                                                placeholder="Short description for listings"
                                                readOnly
                                            />
                                            <CopyButton text={formData.description?.substring(0, 100) + (formData.description && formData.description.length > 100 ? '...' : '')} />
                                        </div>
                                    </div>
                                    
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Bullet Points</label>
                                        <div className="relative">
                                            <textarea 
                                                value={formData.specs ? formData.specs.split('\n').filter(line => line.trim().startsWith('-')).join('\n') : ''}
                                                rows={3} 
                                                className="input-field w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 font-mono text-sm" 
                                                placeholder="Key bullet points from specs"
                                                readOnly
                                            />
                                            <CopyButton text={formData.specs ? formData.specs.split('\n').filter(line => line.trim().startsWith('-')).join('\n') : ''} />
                                        </div>
                                    </div>
                                </div>
                                
                                <div>
                                    <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Social Media Post</label>
                                    <div className="relative">
                                        <textarea 
                                            value={`${formData.name} - ${formData.description?.substring(0, 100)}${formData.description && formData.description.length > 100 ? '...' : ''}`}
                                            rows={4} 
                                            className="input-field w-full px-3 py-2 bg-slate-50 dark:bg-slate-800"
                                            placeholder="Auto-generated social media post"
                                            readOnly
                                        />
                                        <CopyButton text={`${formData.name} - ${formData.description?.substring(0, 100)}${formData.description && formData.description.length > 100 ? '...' : ''}`} />
                                    </div>
                                </div>
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-slate-500 mb-2">SEO Keywords</label>
                                        <div className="relative">
                                            <input 
                                                value={`${formData.brand} ${formData.model} ${formData.category}`}
                                                className="input-field w-full px-3 py-2 bg-slate-50 dark:bg-slate-800"
                                                placeholder="Auto-generated SEO keywords"
                                                readOnly
                                            />
                                            <CopyButton text={`${formData.brand} ${formData.model} ${formData.category}`} />
                                        </div>
                                    </div>
                                    
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Hashtags</label>
                                        <div className="relative">
                                            <input 
                                                value={`#${formData.brand?.replace(/\s+/g, '')} #${formData.category?.replace(/\s+/g, '')} #${formData.model?.replace(/\s+/g, '')}`}
                                                className="input-field w-full px-3 py-2 bg-slate-50 dark:bg-slate-800"
                                                placeholder="Auto-generated hashtags"
                                                readOnly
                                            />
                                            <CopyButton text={`#${formData.brand?.replace(/\s+/g, '')} #${formData.category?.replace(/\s+/g, '')} #${formData.model?.replace(/\s+/g, '')}`} />
                                        </div>
                                    </div>
                                </div>
                                
                                <div>
                                    <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Email Newsletter Snippet</label>
                                    <div className="relative">
                                        <textarea 
                                            value={`🔥 NEW ARRIVAL 🔥

${formData.name}

${formData.description?.substring(0, 150)}${formData.description && formData.description.length > 150 ? '...' : ''}

👉 Click to learn more!`}
                                            rows={5} 
                                            className="input-field w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 font-mono text-sm" 
                                            placeholder="Newsletter snippet"
                                            readOnly
                                        />
                                        <CopyButton text={`🔥 NEW ARRIVAL 🔥

${formData.name}

${formData.description?.substring(0, 150)}${formData.description && formData.description.length > 150 ? '...' : ''}

👉 Click to learn more!`} />
                                    </div>
                                </div>

                                {/* Variant-Specific Marketing Content */}
                                <div className="pt-6 border-t border-slate-200 dark:border-slate-700">
                                    <h3 className="text-lg font-semibold mb-4 text-slate-800 dark:text-slate-200">Variant-Specific Marketing Content</h3>
                                    <div className="space-y-6">
                                        {formData.variants.map((variant, index) => (
                                            <div key={index} className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
                                                <h4 className="font-medium text-slate-700 dark:text-slate-300 mb-3">{variant.name || `Variant ${index + 1}`}</h4>
                                                
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <div>
                                                        <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Variant Marketing Title</label>
                                                        <input 
                                                            type="text" 
                                                            value={variant.marketingTitle || ''}
                                                            onChange={(e) => handleVariantChange(index, 'marketingTitle', e.target.value)}
                                                            className="input-field w-full px-3 py-2" 
                                                            placeholder="e.g. Premium Version with Extended Warranty"
                                                            disabled={readOnly}
                                                        />
                                                    </div>
                                                    
                                                    <div>
                                                        <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Social Media Caption</label>
                                                        <input 
                                                            type="text" 
                                                            value={variant.socialMediaCaption || ''}
                                                            onChange={(e) => handleVariantChange(index, 'socialMediaCaption', e.target.value)}
                                                            className="input-field w-full px-3 py-2" 
                                                            placeholder="e.g. Get yours now with exclusive deal!"
                                                            disabled={readOnly}
                                                        />
                                                    </div>
                                                </div>
                                                
                                                <div className="mt-3">
                                                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Variant Marketing Description</label>
                                                    <textarea 
                                                        value={variant.marketingDescription || ''}
                                                        onChange={(e) => handleVariantChange(index, 'marketingDescription', e.target.value)}
                                                        rows={3} 
                                                        className="input-field w-full px-3 py-2" 
                                                        placeholder="Describe this specific variant for marketing purposes"
                                                        disabled={readOnly}
                                                    />
                                                </div>
                                                
                                                <div className="mt-3">
                                                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Marketing Tags (comma separated)</label>
                                                    <input 
                                                        type="text" 
                                                        value={variant.marketingTags?.join(', ') || ''}
                                                        onChange={(e) => handleVariantChange(index, 'marketingTags', e.target.value.split(',').map(tag => tag.trim()).filter(tag => tag))}
                                                        className="input-field w-full px-3 py-2" 
                                                        placeholder="e.g. premium, extended-warranty, limited-edition"
                                                        disabled={readOnly}
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* History Tab */}
                    {activeTab === 'history' && (
                        <div className="space-y-6">
                            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                                <h2 className="text-lg font-semibold p-4 border-b dark:border-slate-700">Product Change History</h2>
                                <div className="overflow-x-auto max-h-96">
                                    <table className="w-full text-left text-sm">
                                        <thead className="bg-slate-50 dark:bg-slate-700/50">
                                            <tr>
                                                <th className="p-3">Date</th>
                                                <th className="p-3">User</th>
                                                <th className="p-3">Field</th>
                                                <th className="p-3">Old Value</th>
                                                <th className="p-3">New Value</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {product?.history?.length ? product.history.map((entry, index) => (
                                                <tr key={index} className="border-b dark:border-slate-700">
                                                    <td className="p-3">{new Date(entry.date).toLocaleString()}</td>
                                                    <td className="p-3">{entry.user}</td>
                                                    <td className="p-3 font-medium">{entry.field}</td>
                                                    <td className="p-3 max-w-xs truncate">{entry.oldValue || '-'}</td>
                                                    <td className="p-3 max-w-xs truncate">{entry.newValue || '-'}</td>
                                                </tr>
                                            )) : (
                                                <tr>
                                                    <td colSpan={5} className="p-8 text-center text-slate-500">
                                                        No change history found for this product.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                </div>

                {/* Footer */}
                <div className="p-5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex justify-end gap-3">
                    <button onClick={onClose} className="btn btn-secondary">Close</button>
                    {!readOnly && (
                        <button onClick={handleSubmit} className="btn btn-primary px-8">Save Product</button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ProductProfileModal;

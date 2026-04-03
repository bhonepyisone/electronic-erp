
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AppStore, Product, ProductVariant, ProductHistoryEntry } from '../types';
import CompactTabs from './CompactTabs';
import CompactFilterBar, { CompactFilterChipGroup, CompactFilterField, CompactFilterInput, CompactFilterSelect } from './CompactFilterBar';
import { formatCurrency, getCurrencyConfigFromSettings } from '../utils/currencyFormatter';
import toast from 'react-hot-toast';
import { cloudinaryService } from '../services/cloudinary';

// Utility function for generating unique IDs
const generateUniqueId = (() => {
  let counter = 0;
  return (prefix: string = 'id') => `${prefix}_${counter++}`;
})();

type ProductStatusValue = NonNullable<Product['productStatus']>;

type ProductIndividualItem = NonNullable<NonNullable<ProductVariant['individualItems']>[number]>;

type BodyPhotoField = 'bodyAPhoto' | 'bodyBPhoto' | 'bodyCPhoto' | 'bodyDPhoto';

type DeviceNavigatorStatusFilter = 'all' | 'Ready' | 'Service' | 'unassigned';
type DeviceNavigatorQcFilter = 'all' | 'all-pass' | 'has-fail' | 'pending';
type DeviceNavigatorPhotoFilter = 'all' | 'none' | 'partial' | 'complete';
type DeviceNavigatorIdentityFilter = 'all' | 'complete' | 'missing-serial' | 'missing-rfid' | 'missing-location';
type DeviceNavigatorAttentionFlag =
    | 'ready'
    | 'service'
    | 'qc-fail'
    | 'qc-pending'
    | 'missing-serial'
    | 'missing-rfid'
    | 'missing-location'
    | 'missing-photos';

const QC_FIELDS = [
    { key: 'keyboardTest', label: 'KB' },
    { key: 'displayTest', label: 'Disp' },
    { key: 'portsTest', label: 'Port' },
    { key: 'speakerTest', label: 'Spk' },
    { key: 'micTest', label: 'Mic' },
    { key: 'cameraTest', label: 'Cam' }
] as const;

interface ProductProfileModalProps {
    product: Product | null;
    onClose: () => void;
    store: AppStore;
    readOnly?: boolean;
    initialTab?: 'general' | 'specs' | 'pricing' | 'stock' | 'images' | 'marketing' | 'history';
}

const ProductProfileModal: React.FC<ProductProfileModalProps> = ({ product, onClose, store, readOnly = false, initialTab = 'general' }) => {
    const { addProduct, updateProduct, productCategories, appSettings, updateProductMarketingContent, addToPrintQueue } = store;
    const isEditingExistingProduct = !!product?.id;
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

    const ScopeBadge = ({ children, tone = 'device' }: { children: React.ReactNode; tone?: 'device' | 'shared' }) => (
        <span
            className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${
                tone === 'device'
                    ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-200'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
        >
            {children}
        </span>
    );

    const ScopeBanner = ({
        title,
        description,
        tone = 'device'
    }: {
        title: string;
        description: string;
        tone?: 'device' | 'shared';
    }) => (
        <div
            className={`rounded-xl border px-4 py-3 ${
                tone === 'device'
                    ? 'border-indigo-200 bg-indigo-50/80 text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950/30 dark:text-indigo-100'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-200'
            }`}
        >
            <div className="flex flex-wrap items-center gap-2">
                <ScopeBadge tone={tone}>{tone === 'device' ? 'Per Device ID' : 'Shared Scope'}</ScopeBadge>
                <div className="text-sm font-semibold">{title}</div>
            </div>
            <p className="mt-2 text-sm leading-6 opacity-90">{description}</p>
        </div>
    );

    const normalizeVariantProductStatus = (status?: ProductVariant['productStatus'] | ''): ProductVariant['productStatus'] | undefined => {
        return status === 'Ready' || status === 'Service' ? status : undefined;
    };

    const normalizeItemProductStatus = (status?: ProductIndividualItem['productStatus'] | ''): ProductIndividualItem['productStatus'] | undefined => {
        return status === 'Ready' || status === 'Service' ? status : undefined;
    };

    const defaultNewProductStatus: Product['productStatus'] = 'Ready';
    const defaultNewCondition: NonNullable<Product['condition']> = 'Used';

    const hydrateIndividualItem = (
        item: ProductIndividualItem,
        variant: ProductVariant
    ): ProductIndividualItem => ({
        ...item,
        productStatus: normalizeItemProductStatus(item.productStatus || variant.productStatus || product?.productStatus),
        processor: item.processor ?? variant.processor,
        cores: item.cores ?? variant.cores,
        ramSlot1: item.ramSlot1 ?? variant.ramSlot1,
        ramSlot2: item.ramSlot2 ?? variant.ramSlot2,
        ramSlot3: item.ramSlot3 ?? variant.ramSlot3,
        ramSlot4: item.ramSlot4 ?? variant.ramSlot4,
        storage: item.storage ?? variant.storage,
        storageUpgrade: item.storageUpgrade ?? variant.storageUpgrade,
        graphicsGpu: item.graphicsGpu ?? variant.graphicsGpu,
        resolution: item.resolution ?? variant.resolution,
        touchscreen: item.touchscreen ?? variant.touchscreen,
        webcam: item.webcam ?? variant.webcam,
        backlitKb: item.backlitKb ?? variant.backlitKb,
        fingerprint: item.fingerprint ?? variant.fingerprint,
        wifiStandard: item.wifiStandard ?? variant.wifiStandard,
        portType: item.portType ?? variant.portType,
        simNetwork: item.simNetwork ?? variant.simNetwork,
        batteryCondition: item.batteryCondition ?? product?.batteryCondition,
        batteryHealth: item.batteryHealth ?? variant.batteryHealth,
        batteryCycles: item.batteryCycles ?? variant.batteryCycles,
        designCapacity: item.designCapacity ?? variant.designCapacity,
        fullChargeCap: item.fullChargeCap ?? variant.fullChargeCap,
        os: item.os ?? variant.os,
        keyboardTest: item.keyboardTest ?? variant.keyboardTest,
        displayTest: item.displayTest ?? variant.displayTest,
        portsTest: item.portsTest ?? variant.portsTest,
        speakerTest: item.speakerTest ?? variant.speakerTest,
        micTest: item.micTest ?? variant.micTest,
        cameraTest: item.cameraTest ?? variant.cameraTest,
        bodyAPhoto: item.bodyAPhoto ?? variant.bodyAPhoto,
        bodyBPhoto: item.bodyBPhoto ?? variant.bodyBPhoto,
        bodyCPhoto: item.bodyCPhoto ?? variant.bodyCPhoto,
        bodyDPhoto: item.bodyDPhoto ?? variant.bodyDPhoto,
        warranty: item.warranty ?? variant.warranty,
        serialNumber: item.serialNumber ?? variant.serialNumber,
        rfidTag: item.rfidTag ?? variant.rfidTag,
        batchNumber: item.batchNumber ?? variant.batchNumber,
        expiryDate: item.expiryDate ?? variant.expiryDate,
        condition: item.condition ?? formData.condition ?? product?.condition ?? defaultNewCondition,
        notes: item.notes ?? variant.notes
    });

    const deriveVariantProductStatusFromItems = (
        variant: ProductVariant,
        fallback?: ProductStatusValue
    ): ProductVariant['productStatus'] | undefined => {
        const itemStatuses = (variant.individualItems || [])
            .map((item) => normalizeItemProductStatus(item.productStatus))
            .filter((status): status is ProductStatusValue => !!status);

        if (itemStatuses.length === 0) {
            return normalizeVariantProductStatus(variant.productStatus || fallback);
        }

        const uniqueStatuses = Array.from(new Set(itemStatuses));
        if (uniqueStatuses.length === 1) {
            return uniqueStatuses[0];
        }

        return uniqueStatuses.includes('Ready') ? 'Ready' : 'Service';
    };

    const deriveProductStatusFromVariants = (
        variants: ProductVariant[],
        fallback?: Product['productStatus']
    ): Product['productStatus'] | undefined => {
        const variantStatuses = variants
            .map((variant) => deriveVariantProductStatusFromItems(variant, fallback))
            .filter((status): status is NonNullable<Product['productStatus']> => !!status);

        if (variantStatuses.length === 0) {
            return fallback;
        }

        const uniqueStatuses = Array.from(new Set(variantStatuses));
        if (uniqueStatuses.length === 1) {
            return uniqueStatuses[0];
        }

        return uniqueStatuses.includes('Ready') ? 'Ready' : 'Service';
    };
    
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
        variants: (product?.variants || [{ 
            id: generateUniqueId('v'),
            productId: '', 
            name: 'Standard', 
            productStatus: isEditingExistingProduct ? product?.productStatus || undefined : defaultNewProductStatus,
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
            batteryHealth: undefined,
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
        }]).map((variant) => ({
            ...variant,
            individualItems: variant.individualItems?.map((item) => hydrateIndividualItem(item, variant)),
            productStatus: normalizeVariantProductStatus(variant.productStatus || (isEditingExistingProduct ? product?.productStatus : defaultNewProductStatus))
        })),
        salesType: product?.salesType || 'Both',
        marketplaceTargets: product?.marketplaceTargets || [],
        condition: isEditingExistingProduct ? product?.condition || defaultNewCondition : defaultNewCondition,
        productStatus: isEditingExistingProduct ? product?.productStatus || defaultNewProductStatus : defaultNewProductStatus,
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
        itemId?: string;
        field: BodyPhotoField;
    } | null>(null);
    const [selectedDeviceIdsByVariant, setSelectedDeviceIdsByVariant] = useState<Record<string, string>>({});
    const [deviceNavigatorFilters, setDeviceNavigatorFilters] = useState<{
        search: string;
        status: DeviceNavigatorStatusFilter;
        qc: DeviceNavigatorQcFilter;
        photos: DeviceNavigatorPhotoFilter;
        condition: string;
        identity: DeviceNavigatorIdentityFilter;
        flags: DeviceNavigatorAttentionFlag[];
    }>({
        search: '',
        status: 'all',
        qc: 'all',
        photos: 'all',
        condition: 'all',
        identity: 'all',
        flags: []
    });

    const hasIndividualDeviceRecords = formData.variants.some((variant) => (variant.individualItems || []).length > 0);
    const firstVariantWithItemsIndex = formData.variants.findIndex((variant) => (variant.individualItems || []).length > 0);
    const [selectedWorkspaceVariantIndex, setSelectedWorkspaceVariantIndex] = useState(
        firstVariantWithItemsIndex >= 0 ? firstVariantWithItemsIndex : 0
    );

    // --- Handlers ---

    const normalizeBatteryConditionInput = (value: string) => {
        const trimmedValue = value.trim();
        if (!trimmedValue) return undefined;

        const numericMatch = trimmedValue.match(/^(\d{1,3})(?:\s*%)?$/);
        if (!numericMatch) {
            return trimmedValue;
        }

        const clampedValue = Math.min(100, Math.max(0, Number(numericMatch[1])));
        return `${clampedValue}%`;
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const syncVariantDeviceRecords = (variant: ProductVariant): ProductVariant => {
        const normalizedQuantity = Math.max(0, Math.trunc(Number.isFinite(Number(variant.quantity)) ? Number(variant.quantity) : 0));

        if (!variant.trackSerials) {
            return {
                ...variant,
                quantity: normalizedQuantity,
                qty: normalizedQuantity
            };
        }

        const baseIdentifier = variant.barcode || variant.sku;
        const existingItems = (variant.individualItems || []).map((item) => hydrateIndividualItem(item, variant));
        const soldItemIds = new Set((variant.soldItems || []).filter(Boolean));
        const preservedSoldItems = existingItems.filter((item) => item.sold || soldItemIds.has(item.id));
        const nextAvailableCount = Math.max(0, normalizedQuantity - preservedSoldItems.length);
        const nextItems: ProductIndividualItem[] = [...preservedSoldItems];

        for (let i = 0; i < nextAvailableCount; i += 1) {
            const sequenceNumber = i + 1;
            const existingAvailableItem = existingItems.find((item) => !item.sold && !soldItemIds.has(item.id) && item.id === `${variant.id}-item-${sequenceNumber}`);

            nextItems.push(hydrateIndividualItem(existingAvailableItem ? {
                ...existingAvailableItem,
                barcode: baseIdentifier ? `${baseIdentifier}-${sequenceNumber}` : existingAvailableItem.barcode
            } : {
                id: `${variant.id}-item-${sequenceNumber}`,
                barcode: baseIdentifier ? `${baseIdentifier}-${sequenceNumber}` : '',
                sold: false,
                condition: formData.condition || defaultNewCondition
            }, variant));
        }

        const availableItems = nextItems.filter((item) => !item.sold).map((item) => item.id);
        const soldItems = nextItems.filter((item) => item.sold).map((item) => item.id);

        return {
            ...variant,
            quantity: normalizedQuantity,
            qty: normalizedQuantity,
            individualItems: nextItems,
            availableItems,
            soldItems
        };
    };

    const handleVariantChange = (index: number, field: keyof ProductVariant, value: any) => {
        const newVariants = [...formData.variants];
        const nextVariant = syncVariantDeviceRecords({ ...newVariants[index], [field]: value });
        newVariants[index] = nextVariant;
        setFormData(prev => ({ ...prev, variants: newVariants }));
    };

    const handleIndividualItemChange = (
        variantIndex: number,
        itemId: string,
        field: keyof ProductIndividualItem,
        value: string | number | boolean | Date | undefined
    ) => {
        const newVariants = [...formData.variants];
        const variant = newVariants[variantIndex];
        const individualItems = (variant.individualItems || []).map((item) =>
            item.id === itemId ? { ...item, [field]: value } : item
        );

        newVariants[variantIndex] = {
            ...variant,
            individualItems,
            productStatus: deriveVariantProductStatusFromItems(
                { ...variant, individualItems },
                formData.productStatus
            )
        };

        setFormData(prev => ({ ...prev, variants: newVariants }));
    };

    const getVariantSelectionKey = (variant: ProductVariant, index: number) => variant.id || `variant-${index}`;

    const getSelectedIndividualItem = (variant: ProductVariant, index: number) => {
        const items = variant.individualItems || [];
        if (items.length === 0) return null;

        const selectedId = selectedDeviceIdsByVariant[getVariantSelectionKey(variant, index)];
        return items.find((item) => item.id === selectedId) || items[0];
    };

    const setSelectedIndividualItem = (variant: ProductVariant, index: number, itemId: string) => {
        const key = getVariantSelectionKey(variant, index);
        setSelectedDeviceIdsByVariant((prev) => ({ ...prev, [key]: itemId }));
    };

    useEffect(() => {
        const syncedVariants = formData.variants.map((variant) => syncVariantDeviceRecords(variant));
        const hasChanges = syncedVariants.some((variant, index) => {
            const currentVariant = formData.variants[index];
            const currentItems = currentVariant.individualItems || [];
            const nextItems = variant.individualItems || [];

            if ((currentVariant.quantity || 0) !== (variant.quantity || 0)) return true;
            if ((currentVariant.qty || 0) !== (variant.qty || 0)) return true;
            if ((currentVariant.availableItems || []).join('|') !== (variant.availableItems || []).join('|')) return true;
            if ((currentVariant.soldItems || []).join('|') !== (variant.soldItems || []).join('|')) return true;
            if (currentItems.length !== nextItems.length) return true;

            return nextItems.some((item, itemIndex) => {
                const currentItem = currentItems[itemIndex];
                return !currentItem || currentItem.id !== item.id || currentItem.barcode !== item.barcode;
            });
        });

        if (!hasChanges) return;

        setFormData((prev) => ({ ...prev, variants: syncedVariants }));
    }, [formData.variants]);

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
                        condition: item.condition || formData.condition || '',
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

    const pickBodyPhoto = (variantIndex: number, field: BodyPhotoField, itemId?: string) => {
        setBodyPhotoTarget({ variantIndex, itemId, field });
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
            if (bodyPhotoTarget.itemId) {
                handleIndividualItemChange(bodyPhotoTarget.variantIndex, bodyPhotoTarget.itemId, bodyPhotoTarget.field, result.secure_url);
            } else {
                handleVariantChange(bodyPhotoTarget.variantIndex, bodyPhotoTarget.field as any, result.secure_url);
            }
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
    
    const getSalesTypeForConfirmedQuantity = (
        quantity: number,
        currentSalesType: Product['salesType']
    ): Product['salesType'] => {
        if (quantity >= 5 && (!currentSalesType || currentSalesType === 'Both')) {
            return 'Wholesale';
        }

        return currentSalesType || 'Both';
    };

    const autoFillVariantIds = (index: number) => {
        const productId = product?.id || generateProductId();
        setFormData((prev) => {
            const newVariants = [...prev.variants];
            const targetVariant = newVariants[index];
            if (!targetVariant) {
                return prev;
            }

            const nextVariant = syncVariantDeviceRecords({
                ...targetVariant,
                productId,
                sku: targetVariant.sku || generateSku(),
                barcode: targetVariant.barcode || generateBarcode()
            });
            newVariants[index] = nextVariant;

            return {
                ...prev,
                variants: newVariants,
                salesType: getSalesTypeForConfirmedQuantity(
                    Number(nextVariant.quantity) || 0,
                    prev.salesType
                )
            };
        });
    };

    const generateDeviceRecordsForVariant = (index: number) => {
        let selectedItemId = '';
        const variantSelectionKey = formData.variants[index]?.id || `variant-${index}`;

        setFormData((prev) => {
            const variant = prev.variants[index];
            if (!variant) {
                return prev;
            }

            const nextVariant = syncVariantDeviceRecords({
                ...variant,
                productId: variant.productId || product?.id || generateProductId(),
                sku: variant.sku || generateSku(),
                barcode: variant.barcode || generateBarcode(),
                trackSerials: true
            });

            selectedItemId = nextVariant.individualItems?.[0]?.id || '';
            const newVariants = [...prev.variants];
            newVariants[index] = nextVariant;
            return { ...prev, variants: newVariants };
        });

        if (selectedItemId) {
            setSelectedDeviceIdsByVariant((prev) => ({
                ...prev,
                [variantSelectionKey]: selectedItemId
            }));
        }
    };

    const addVariant = () => {
        setFormData(prev => ({
            ...prev,
            variants: [...prev.variants, {
                id: generateUniqueId('v'),
                productId: product?.id || generateProductId(),
                name: '',
                productStatus: normalizeVariantProductStatus(prev.productStatus || defaultNewProductStatus),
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
            const preparedItems = (v.individualItems || []).map((item) =>
                hydrateIndividualItem(
                    {
                        ...item,
                        productStatus: normalizeItemProductStatus(item.productStatus || v.productStatus || formData.productStatus)
                    },
                    v
                )
            );
            return {
                ...v,
                individualItems: preparedItems.length > 0 ? preparedItems : v.individualItems,
                productStatus: deriveVariantProductStatusFromItems(
                    {
                        ...v,
                        individualItems: preparedItems.length > 0 ? preparedItems : v.individualItems
                    },
                    formData.productStatus
                ),
                quantity: safeQty,
                qty: safeQty,
                salePrice: safePrice,
                price: safePrice
            };
        });

        const saveData = {
            ...formData,
            productStatus: deriveProductStatusFromVariants(preparedVariants, formData.productStatus),
            variants: preparedVariants
        };
        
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
            if (isEditingExistingProduct && product) {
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

    const clampedWorkspaceVariantIndex = Math.min(
        Math.max(selectedWorkspaceVariantIndex, 0),
        Math.max(formData.variants.length - 1, 0)
    );
    const workspaceVariant = formData.variants[clampedWorkspaceVariantIndex];
    const workspaceItem = workspaceVariant ? getSelectedIndividualItem(workspaceVariant, clampedWorkspaceVariantIndex) : null;
    const workspaceVariantEntries = hasIndividualDeviceRecords && workspaceVariant
        ? [{ variant: workspaceVariant, index: clampedWorkspaceVariantIndex }]
        : formData.variants.map((variant, index) => ({ variant, index }));
    const workspaceStatusCounts = formData.variants.flatMap((variant) => variant.individualItems || []).reduce(
        (acc, item) => {
            const status = item.productStatus || 'Unassigned';
            acc[status] = (acc[status] || 0) + 1;
            return acc;
        },
        {} as Record<string, number>
    );
    const getDeviceQcSummary = (item?: ProductIndividualItem | null) => {
        if (!item) return { passed: 0, failed: 0, pending: 0 };
        return QC_FIELDS.reduce((acc, { key }) => {
            const value = (item as any)[key] || 'pending';
            if (value === 'pass') acc.passed += 1;
            else if (value === 'fail') acc.failed += 1;
            else acc.pending += 1;
            return acc;
        }, { passed: 0, failed: 0, pending: 0 });
    };
    const getDevicePhotoCount = (item?: ProductIndividualItem | null) =>
        ['bodyAPhoto', 'bodyBPhoto', 'bodyCPhoto', 'bodyDPhoto'].reduce((count, field) => {
            return count + ((item as any)?.[field] ? 1 : 0);
        }, 0);
    const getDeviceConditionLabel = (item?: ProductIndividualItem | null) => item?.condition || formData.condition || 'Unknown';
    const getDeviceBatteryConditionLabel = (item?: ProductIndividualItem | null) => item?.batteryCondition || formData.batteryCondition || 'N/A';
    const getDeviceBatteryHealthLabel = (item?: ProductIndividualItem | null) =>
        typeof item?.batteryHealth === 'number' ? `${item.batteryHealth}%` : 'N/A';
    const deviceHasSerial = (item?: ProductIndividualItem | null) => !!item?.serialNumber?.trim();
    const deviceHasRfid = (item?: ProductIndividualItem | null) => !!item?.rfidTag?.trim();
    const deviceHasLocation = (item?: ProductIndividualItem | null) => !!item?.location?.trim();
    const deviceMatchesAttentionFlag = (item: ProductIndividualItem, flag: DeviceNavigatorAttentionFlag) => {
        const qc = getDeviceQcSummary(item);
        const photoCount = getDevicePhotoCount(item);

        switch (flag) {
            case 'ready':
                return item.productStatus === 'Ready';
            case 'service':
                return item.productStatus === 'Service';
            case 'qc-fail':
                return qc.failed > 0;
            case 'qc-pending':
                return qc.pending > 0;
            case 'missing-serial':
                return !deviceHasSerial(item);
            case 'missing-rfid':
                return !deviceHasRfid(item);
            case 'missing-location':
                return !deviceHasLocation(item);
            case 'missing-photos':
                return photoCount < 4;
            default:
                return true;
        }
    };
    const getDeviceCardTone = (item?: ProductIndividualItem | null) => {
        const qc = getDeviceQcSummary(item);
        if ((item?.productStatus || '') === 'Service' || qc.failed > 0) {
            return 'border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-900/20';
        }
        if ((item?.productStatus || '') === 'Ready' && qc.pending === 0) {
            return 'border-green-300 bg-green-50 dark:border-green-800 dark:bg-green-900/20';
        }
        return 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800/70';
    };
    const workspaceDeviceConditionOptions = useMemo(() => {
        const values = new Set<string>();
        (workspaceVariant?.individualItems || []).forEach((item) => {
            const condition = getDeviceConditionLabel(item);
            if (condition && condition !== 'Unknown') {
                values.add(condition);
            }
        });
        if (formData.condition) {
            values.add(formData.condition);
        }
        return Array.from(values);
    }, [formData.condition, workspaceVariant]);
    const filteredWorkspaceItems = useMemo(() => {
        const items = workspaceVariant?.individualItems || [];
        const searchValue = deviceNavigatorFilters.search.trim().toLowerCase();

        return items.filter((item) => {
            const qc = getDeviceQcSummary(item);
            const photoCount = getDevicePhotoCount(item);
            const itemStatus = item.productStatus || 'unassigned';
            const condition = getDeviceConditionLabel(item);
            const searchable = [
                item.id,
                item.serialNumber,
                item.barcode,
                item.rfidTag,
                item.batchNumber,
                item.location
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();

            if (searchValue && !searchable.includes(searchValue)) return false;
            if (deviceNavigatorFilters.status !== 'all') {
                if (deviceNavigatorFilters.status === 'unassigned') {
                    if (itemStatus === 'Ready' || itemStatus === 'Service') return false;
                } else if (itemStatus !== deviceNavigatorFilters.status) {
                    return false;
                }
            }

            if (deviceNavigatorFilters.qc === 'all-pass' && (qc.failed > 0 || qc.pending > 0)) return false;
            if (deviceNavigatorFilters.qc === 'has-fail' && qc.failed === 0) return false;
            if (deviceNavigatorFilters.qc === 'pending' && qc.pending === 0) return false;

            if (deviceNavigatorFilters.photos === 'none' && photoCount !== 0) return false;
            if (deviceNavigatorFilters.photos === 'partial' && (photoCount === 0 || photoCount === 4)) return false;
            if (deviceNavigatorFilters.photos === 'complete' && photoCount !== 4) return false;

            if (deviceNavigatorFilters.condition !== 'all' && condition !== deviceNavigatorFilters.condition) return false;

            if (deviceNavigatorFilters.identity === 'complete' && (!deviceHasSerial(item) || !deviceHasRfid(item) || !deviceHasLocation(item))) return false;
            if (deviceNavigatorFilters.identity === 'missing-serial' && deviceHasSerial(item)) return false;
            if (deviceNavigatorFilters.identity === 'missing-rfid' && deviceHasRfid(item)) return false;
            if (deviceNavigatorFilters.identity === 'missing-location' && deviceHasLocation(item)) return false;

            if (deviceNavigatorFilters.flags.length > 0) {
                return deviceNavigatorFilters.flags.every((flag) => deviceMatchesAttentionFlag(item, flag));
            }

            return true;
        });
    }, [deviceNavigatorFilters, workspaceVariant, formData.condition]);
    const filteredWorkspaceItemIds = useMemo(
        () => new Set(filteredWorkspaceItems.map((item) => item.id)),
        [filteredWorkspaceItems]
    );
    const deviceNavigatorQuickFlagOptions = useMemo(() => {
        const items = workspaceVariant?.individualItems || [];
        const countFor = (flag: DeviceNavigatorAttentionFlag) =>
            items.filter((item) => deviceMatchesAttentionFlag(item, flag)).length;

        return [
            { value: 'ready', label: 'Ready', count: countFor('ready') },
            { value: 'service', label: 'Service', count: countFor('service') },
            { value: 'qc-fail', label: 'QC Fail', count: countFor('qc-fail') },
            { value: 'qc-pending', label: 'QC Pending', count: countFor('qc-pending') },
            { value: 'missing-serial', label: 'No Serial', count: countFor('missing-serial') },
            { value: 'missing-rfid', label: 'No RFID', count: countFor('missing-rfid') },
            { value: 'missing-location', label: 'No Location', count: countFor('missing-location') },
            { value: 'missing-photos', label: 'Missing Photos', count: countFor('missing-photos') }
        ];
    }, [workspaceVariant]);
    const activeDeviceNavigatorFilterCount = [
        deviceNavigatorFilters.search.trim() ? 1 : 0,
        deviceNavigatorFilters.status !== 'all' ? 1 : 0,
        deviceNavigatorFilters.qc !== 'all' ? 1 : 0,
        deviceNavigatorFilters.photos !== 'all' ? 1 : 0,
        deviceNavigatorFilters.condition !== 'all' ? 1 : 0,
        deviceNavigatorFilters.identity !== 'all' ? 1 : 0,
        deviceNavigatorFilters.flags.length
    ].reduce((total, count) => total + count, 0);
    const clearDeviceNavigatorFilters = () => {
        setDeviceNavigatorFilters({
            search: '',
            status: 'all',
            qc: 'all',
            photos: 'all',
            condition: 'all',
            identity: 'all',
            flags: []
        });
    };

    useEffect(() => {
        if (!workspaceVariant?.individualItems?.length || filteredWorkspaceItems.length === 0) return;

        const selectedItemId = workspaceItem?.id;
        const firstVisibleItem = filteredWorkspaceItems[0];
        if (!selectedItemId || !filteredWorkspaceItemIds.has(selectedItemId)) {
            setSelectedIndividualItem(workspaceVariant, clampedWorkspaceVariantIndex, firstVisibleItem.id);
        }
    }, [workspaceItem?.id, workspaceVariant, clampedWorkspaceVariantIndex, filteredWorkspaceItemIds, filteredWorkspaceItems]);

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex justify-center items-center p-3 lg:p-4 h-full">
            <div className="bg-white dark:bg-slate-900 w-full max-w-[96vw] xl:max-w-[1800px] h-[95vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
                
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
                            {readOnly ? 'Product Details' : (isEditingExistingProduct ? 'Edit Product' : 'New Product')}
                        </h2>
                        <p className="text-sm text-slate-500">{isEditingExistingProduct ? `ID: ${product?.id}` : 'Create a new inventory item'}</p>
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
                    {hasIndividualDeviceRecords && ['specs', 'stock', 'images'].includes(activeTab) && workspaceVariant && (
                        <div className="w-full mb-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm">
                            <div className="flex flex-col lg:flex-row lg:items-end gap-4">
                                <div className="flex-1">
                                    <div className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">Device Workspace</div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Variant</label>
                                            <select
                                                value={clampedWorkspaceVariantIndex}
                                                onChange={(e) => setSelectedWorkspaceVariantIndex(Number(e.target.value))}
                                                className="input-field w-full"
                                                disabled={readOnly}
                                            >
                                                {formData.variants.map((variant, index) => (
                                                    <option key={variant.id || index} value={index}>
                                                        {variant.name || `Variant ${index + 1}`} ({(variant.individualItems || []).length || variant.quantity || 0} units)
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium mb-1">Device</label>
                                            {workspaceItem ? (
                                                <select
                                                    value={workspaceItem.id}
                                                    onChange={(e) => setSelectedIndividualItem(workspaceVariant, clampedWorkspaceVariantIndex, e.target.value)}
                                                    className="input-field w-full"
                                                    disabled={readOnly}
                                                >
                                                    {(workspaceVariant.individualItems || []).map((item) => (
                                                        <option key={item.id} value={item.id}>
                                                            {item.id}{item.serialNumber ? ` | ${item.serialNumber}` : ''}
                                                        </option>
                                                    ))}
                                                </select>
                                            ) : (
                                                <div className="input-field w-full bg-slate-50 dark:bg-slate-900/40 text-slate-500 dark:text-slate-400">
                                                    This variant is still using variant-level editing.
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 md:grid-cols-6 gap-2 min-w-0">
                                    <div className="rounded-xl bg-slate-50 dark:bg-slate-900/40 px-3 py-2">
                                        <div className="text-[11px] font-bold uppercase text-slate-500">Status</div>
                                        <div className="text-sm font-semibold text-slate-900 dark:text-white">{workspaceItem?.productStatus || workspaceVariant.productStatus || 'Unassigned'}</div>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 dark:bg-slate-900/40 px-3 py-2">
                                        <div className="text-[11px] font-bold uppercase text-slate-500">Condition</div>
                                        <div className="text-sm font-semibold text-slate-900 dark:text-white">{workspaceItem?.condition || formData.condition || 'N/A'}</div>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 dark:bg-slate-900/40 px-3 py-2">
                                        <div className="text-[11px] font-bold uppercase text-slate-500">Serial</div>
                                        <div className="text-sm font-semibold text-slate-900 dark:text-white">{workspaceItem?.serialNumber || 'N/A'}</div>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 dark:bg-slate-900/40 px-3 py-2">
                                        <div className="text-[11px] font-bold uppercase text-slate-500">Location</div>
                                        <div className="text-sm font-semibold text-slate-900 dark:text-white">{workspaceItem?.location || 'N/A'}</div>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 dark:bg-slate-900/40 px-3 py-2">
                                        <div className="text-[11px] font-bold uppercase text-slate-500">Battery</div>
                                        <div className="text-sm font-semibold text-slate-900 dark:text-white">{getDeviceBatteryConditionLabel(workspaceItem)}</div>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 dark:bg-slate-900/40 px-3 py-2">
                                        <div className="text-[11px] font-bold uppercase text-slate-500">Health</div>
                                        <div className="text-sm font-semibold text-slate-900 dark:text-white">{getDeviceBatteryHealthLabel(workspaceItem)}</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                    
                    {/* General Tab */}
                    {activeTab === 'general' && (
                        <div className="space-y-6 max-w-6xl mx-auto">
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
                                    {hasIndividualDeviceRecords ? (
                                        <div className="custom-select w-full flex items-center text-slate-500 dark:text-slate-400">
                                            Managed per unique device in the `Specs` tab.
                                        </div>
                                    ) : (
                                        <select 
                                            name="condition" 
                                            value={formData.condition || defaultNewCondition} 
                                            onChange={handleChange} 
                                            className="custom-select w-full" 
                                            disabled={readOnly}
                                        >
                                            <option value="New">New</option>
                                            <option value="Used">Used</option>
                                        </select>
                                    )}
                                </div>
                                
                                {hasIndividualDeviceRecords && (
                                    <div className="md:col-span-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-sm text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950/30 dark:text-indigo-100">
                                        Product status is managed per Device ID in the <span className="font-semibold">Stock</span> tab now.
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Specs Tab */}
                    {activeTab === 'specs' && (
                        <div className="max-w-6xl mx-auto space-y-6">
                            {/* Upgrade Options Section */}
                            <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                                <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-700 pb-2">Upgrade Options</h3>
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                            
                            {/* Structured Device/QC Fields */}
                            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                                <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-700 pb-2">
                                    <span className="flex flex-wrap items-center gap-2">
                                        <span>Device Details</span>
                                        {hasIndividualDeviceRecords && <ScopeBadge>Per Device ID</ScopeBadge>}
                                    </span>
                                </h3>
                                {hasIndividualDeviceRecords && (
                                    <div className="mb-4 space-y-3">
                                        <p className="text-sm text-slate-500 dark:text-slate-400">
                                            Showing the currently selected device workspace only, to avoid duplicate editing surfaces.
                                        </p>
                                        <ScopeBanner
                                            title={workspaceItem ? `Editing Device ID ${workspaceItem.id}` : 'Editing the selected device workspace'}
                                            description={workspaceItem
                                                ? 'Fields inside this device panel save directly to the selected Device ID. Switch the Device Workspace picker above if you need to update another unit.'
                                                : 'Once a unique device is selected, the fields in this panel save to that Device ID instead of the whole variant.'}
                                        />
                                    </div>
                                )}

                                <div className="space-y-6">
                                    {workspaceVariantEntries.map(({ variant, index }) => {
                                        const selectedItem = getSelectedIndividualItem(variant, index);
                                        const deviceIdentity = selectedItem?.serialNumber || selectedItem?.barcode || 'No serial yet';

                                        return (
                                        <div key={index} className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
                                            <div className="font-medium text-slate-800 dark:text-slate-200 mb-3">
                                                {variant.name || `Variant ${index + 1}`}
                                            </div>

                                            {selectedItem && (
                                                <div className="mb-4 rounded-2xl border border-indigo-200 bg-white/80 p-4 shadow-sm dark:border-indigo-800 dark:bg-slate-900/40">
                                                    <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                                                        <div className="flex-1">
                                                            <div className="mb-2 flex flex-wrap items-center gap-2">
                                                                <ScopeBadge>Per Device ID</ScopeBadge>
                                                                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                                                                    Changes below save to {selectedItem.id}
                                                                </div>
                                                            </div>
                                                            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                                                                <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/80">
                                                                    <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Device ID</div>
                                                                    <div className="text-sm font-semibold text-slate-900 dark:text-white">{selectedItem.id}</div>
                                                                </div>
                                                                <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/80">
                                                                    <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Identity</div>
                                                                    <div className="text-sm font-semibold text-slate-900 dark:text-white">{deviceIdentity}</div>
                                                                </div>
                                                                <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/80">
                                                                    <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Status</div>
                                                                    <div className="text-sm font-semibold text-slate-900 dark:text-white">{selectedItem.productStatus || variant.productStatus || 'Unassigned'}</div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div className="w-full lg:max-w-sm">
                                                            <label className="mb-1 block text-sm font-medium">Unique Device ID</label>
                                                            <select
                                                                value={selectedItem.id}
                                                                onChange={(e) => setSelectedIndividualItem(variant, index, e.target.value)}
                                                                className="input-field w-full"
                                                                disabled={readOnly}
                                                            >
                                                                {(variant.individualItems || []).map((item) => (
                                                                    <option key={item.id} value={item.id}>{item.id}</option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                {selectedItem && (
                                                    <div>
                                                        <label className="block text-sm font-medium mb-1">Barcode</label>
                                                        <input
                                                            type="text"
                                                            value={selectedItem.barcode || ''}
                                                            onChange={(e) => handleIndividualItemChange(index, selectedItem.id, 'barcode', e.target.value)}
                                                            className="input-field w-full"
                                                            disabled={readOnly}
                                                        />
                                                    </div>
                                                )}
                                                {!!variant.trackSerials && (
                                                    <div>
                                                        <label className="block text-sm font-medium mb-1">Serial Number</label>
                                                        <input
                                                            type="text"
                                                            value={selectedItem ? (selectedItem.serialNumber || '') : (variant.serialNumber || '')}
                                                            onChange={(e) => selectedItem
                                                                ? handleIndividualItemChange(index, selectedItem.id, 'serialNumber', e.target.value)
                                                                : handleVariantChange(index, 'serialNumber', e.target.value)}
                                                            className="input-field w-full"
                                                            disabled={readOnly}
                                                        />
                                                    </div>
                                                )}
                                                {selectedItem && (
                                                    <div>
                                                        <label className="block text-sm font-medium mb-1">Condition</label>
                                                        <select
                                                            value={selectedItem.condition || formData.condition || defaultNewCondition}
                                                            onChange={(e) => handleIndividualItemChange(index, selectedItem.id, 'condition', e.target.value)}
                                                            className="input-field w-full"
                                                            disabled={readOnly}
                                                        >
                                                            <option value="New">New</option>
                                                            <option value="Used">Used</option>
                                                        </select>
                                                    </div>
                                                )}
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Battery Condition (%)</label>
                                                    <input
                                                        type="text"
                                                        inputMode="numeric"
                                                        value={selectedItem ? (selectedItem.batteryCondition || '') : (formData.batteryCondition || '')}
                                                        onChange={(e) => selectedItem
                                                            ? handleIndividualItemChange(index, selectedItem.id, 'batteryCondition', e.target.value || undefined)
                                                            : setFormData(prev => ({ ...prev, batteryCondition: e.target.value || undefined }))}
                                                        onBlur={(e) => selectedItem
                                                            ? handleIndividualItemChange(index, selectedItem.id, 'batteryCondition', normalizeBatteryConditionInput(e.target.value))
                                                            : setFormData(prev => ({ ...prev, batteryCondition: normalizeBatteryConditionInput(e.target.value) }))}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                        placeholder="e.g. 85%"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Processor</label>
                                                    <input
                                                        type="text"
                                                        value={selectedItem ? (selectedItem.processor || '') : (variant.processor || '')}
                                                        onChange={(e) => selectedItem
                                                            ? handleIndividualItemChange(index, selectedItem.id, 'processor', e.target.value)
                                                            : handleVariantChange(index, 'processor', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Cores</label>
                                                    <input
                                                        type="number"
                                                        value={selectedItem?.cores ?? variant.cores ?? ''}
                                                        onChange={(e) => selectedItem
                                                            ? handleIndividualItemChange(index, selectedItem.id, 'cores', e.target.value === '' ? undefined : Number(e.target.value))
                                                            : handleVariantChange(index, 'cores', e.target.value === '' ? undefined : Number(e.target.value))}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                        min={0}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">GPU</label>
                                                    <input
                                                        type="text"
                                                        value={selectedItem ? (selectedItem.graphicsGpu || '') : (variant.graphicsGpu || '')}
                                                        onChange={(e) => selectedItem
                                                            ? handleIndividualItemChange(index, selectedItem.id, 'graphicsGpu', e.target.value)
                                                            : handleVariantChange(index, 'graphicsGpu', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>

                                                <div>
                                                    <label className="block text-sm font-medium mb-1">RAM S1</label>
                                                    <input
                                                        type="text"
                                                        value={selectedItem ? (selectedItem.ramSlot1 || '') : (variant.ramSlot1 || '')}
                                                        onChange={(e) => selectedItem
                                                            ? handleIndividualItemChange(index, selectedItem.id, 'ramSlot1', e.target.value)
                                                            : handleVariantChange(index, 'ramSlot1', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">RAM S2</label>
                                                    <input
                                                        type="text"
                                                        value={selectedItem ? (selectedItem.ramSlot2 || '') : (variant.ramSlot2 || '')}
                                                        onChange={(e) => selectedItem
                                                            ? handleIndividualItemChange(index, selectedItem.id, 'ramSlot2', e.target.value)
                                                            : handleVariantChange(index, 'ramSlot2', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">RAM S3</label>
                                                    <input
                                                        type="text"
                                                        value={selectedItem ? (selectedItem.ramSlot3 || '') : (variant.ramSlot3 || '')}
                                                        onChange={(e) => selectedItem
                                                            ? handleIndividualItemChange(index, selectedItem.id, 'ramSlot3', e.target.value)
                                                            : handleVariantChange(index, 'ramSlot3', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">RAM S4</label>
                                                    <input
                                                        type="text"
                                                        value={selectedItem ? (selectedItem.ramSlot4 || '') : (variant.ramSlot4 || '')}
                                                        onChange={(e) => selectedItem
                                                            ? handleIndividualItemChange(index, selectedItem.id, 'ramSlot4', e.target.value)
                                                            : handleVariantChange(index, 'ramSlot4', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>

                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Storage</label>
                                                    <input
                                                        type="text"
                                                        value={selectedItem ? (selectedItem.storage || '') : (variant.storage || '')}
                                                        onChange={(e) => selectedItem
                                                            ? handleIndividualItemChange(index, selectedItem.id, 'storage', e.target.value)
                                                            : handleVariantChange(index, 'storage', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Upgrade</label>
                                                    <select
                                                        value={(selectedItem?.storageUpgrade ?? variant.storageUpgrade) ? 'Yes' : 'No'}
                                                        onChange={(e) => selectedItem
                                                            ? handleIndividualItemChange(index, selectedItem.id, 'storageUpgrade', e.target.value === 'Yes')
                                                            : handleVariantChange(index, 'storageUpgrade', e.target.value === 'Yes')}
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
                                                        value={selectedItem ? (selectedItem.resolution || '') : (variant.resolution || '')}
                                                        onChange={(e) => selectedItem
                                                            ? handleIndividualItemChange(index, selectedItem.id, 'resolution', e.target.value)
                                                            : handleVariantChange(index, 'resolution', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">OS</label>
                                                    <input
                                                        type="text"
                                                        value={selectedItem ? (selectedItem.os || '') : (variant.os || '')}
                                                        onChange={(e) => selectedItem
                                                            ? handleIndividualItemChange(index, selectedItem.id, 'os', e.target.value)
                                                            : handleVariantChange(index, 'os', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>

                                                <div>
                                                    <label className="block text-sm font-medium mb-1">WiFi</label>
                                                    <input
                                                        type="text"
                                                        value={selectedItem ? (selectedItem.wifiStandard || '') : (variant.wifiStandard || '')}
                                                        onChange={(e) => selectedItem
                                                            ? handleIndividualItemChange(index, selectedItem.id, 'wifiStandard', e.target.value)
                                                            : handleVariantChange(index, 'wifiStandard', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Ports</label>
                                                    <input
                                                        type="text"
                                                        value={selectedItem ? (selectedItem.portType || '') : (variant.portType || '')}
                                                        onChange={(e) => selectedItem
                                                            ? handleIndividualItemChange(index, selectedItem.id, 'portType', e.target.value)
                                                            : handleVariantChange(index, 'portType', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">SIM</label>
                                                    <input
                                                        type="text"
                                                        value={selectedItem ? (selectedItem.simNetwork || '') : (variant.simNetwork || '')}
                                                        onChange={(e) => selectedItem
                                                            ? handleIndividualItemChange(index, selectedItem.id, 'simNetwork', e.target.value)
                                                            : handleVariantChange(index, 'simNetwork', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>
                                                {selectedItem && (
                                                    <div>
                                                        <label className="block text-sm font-medium mb-1">RFID Tag</label>
                                                        <input
                                                            type="text"
                                                            value={selectedItem.rfidTag || ''}
                                                            onChange={(e) => handleIndividualItemChange(index, selectedItem.id, 'rfidTag', e.target.value)}
                                                            className="input-field w-full"
                                                            disabled={readOnly}
                                                        />
                                                    </div>
                                                )}
                                                {selectedItem && (
                                                    <div>
                                                        <label className="block text-sm font-medium mb-1">Location</label>
                                                        <input
                                                            type="text"
                                                            value={selectedItem.location || ''}
                                                            onChange={(e) => handleIndividualItemChange(index, selectedItem.id, 'location', e.target.value)}
                                                            className="input-field w-full"
                                                            disabled={readOnly}
                                                            placeholder="Aisle, shelf, rack, etc."
                                                        />
                                                    </div>
                                                )}
                                                {selectedItem && (
                                                    <div>
                                                        <label className="block text-sm font-medium mb-1">Warranty</label>
                                                        <input
                                                            type="text"
                                                            value={selectedItem.warranty || ''}
                                                            onChange={(e) => handleIndividualItemChange(index, selectedItem.id, 'warranty', e.target.value)}
                                                            className="input-field w-full"
                                                            disabled={readOnly}
                                                        />
                                                    </div>
                                                )}

                                                <div className="md:col-span-2">
                                                    <div className="mb-1 flex flex-wrap items-center gap-2">
                                                        <label className="block text-sm font-medium">Features</label>
                                                        {selectedItem && <ScopeBadge>Per Device ID</ScopeBadge>}
                                                    </div>
                                                    <div className="flex flex-wrap gap-4">
                                                        <label className="flex items-center gap-2">
                                                            <input
                                                                type="checkbox"
                                                                checked={!!(selectedItem?.touchscreen ?? variant.touchscreen)}
                                                                onChange={(e) => selectedItem
                                                                    ? handleIndividualItemChange(index, selectedItem.id, 'touchscreen', e.target.checked)
                                                                    : handleVariantChange(index, 'touchscreen', e.target.checked)}
                                                                disabled={readOnly}
                                                            />
                                                            <span className="text-sm">Touch</span>
                                                        </label>
                                                        <label className="flex items-center gap-2">
                                                            <input
                                                                type="checkbox"
                                                                checked={!!(selectedItem?.webcam ?? variant.webcam)}
                                                                onChange={(e) => selectedItem
                                                                    ? handleIndividualItemChange(index, selectedItem.id, 'webcam', e.target.checked)
                                                                    : handleVariantChange(index, 'webcam', e.target.checked)}
                                                                disabled={readOnly}
                                                            />
                                                            <span className="text-sm">Webcam</span>
                                                        </label>
                                                        <label className="flex items-center gap-2">
                                                            <input
                                                                type="checkbox"
                                                                checked={!!(selectedItem?.backlitKb ?? variant.backlitKb)}
                                                                onChange={(e) => selectedItem
                                                                    ? handleIndividualItemChange(index, selectedItem.id, 'backlitKb', e.target.checked)
                                                                    : handleVariantChange(index, 'backlitKb', e.target.checked)}
                                                                disabled={readOnly}
                                                            />
                                                            <span className="text-sm">Backlit</span>
                                                        </label>
                                                        <label className="flex items-center gap-2">
                                                            <input
                                                                type="checkbox"
                                                                checked={!!(selectedItem?.fingerprint ?? variant.fingerprint)}
                                                                onChange={(e) => selectedItem
                                                                    ? handleIndividualItemChange(index, selectedItem.id, 'fingerprint', e.target.checked)
                                                                    : handleVariantChange(index, 'fingerprint', e.target.checked)}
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
                                                        value={selectedItem?.batteryHealth ?? variant.batteryHealth ?? ''}
                                                        onChange={(e) => selectedItem
                                                            ? handleIndividualItemChange(index, selectedItem.id, 'batteryHealth', e.target.value === '' ? undefined : Number(e.target.value))
                                                            : handleVariantChange(index, 'batteryHealth', e.target.value === '' ? undefined : Number(e.target.value))}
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
                                                        value={selectedItem?.batteryCycles ?? variant.batteryCycles ?? ''}
                                                        onChange={(e) => selectedItem
                                                            ? handleIndividualItemChange(index, selectedItem.id, 'batteryCycles', e.target.value === '' ? undefined : Number(e.target.value))
                                                            : handleVariantChange(index, 'batteryCycles', e.target.value === '' ? undefined : Number(e.target.value))}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                        min={0}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Design Cap</label>
                                                    <input
                                                        type="text"
                                                        value={selectedItem?.designCapacity || variant.designCapacity || ''}
                                                        onChange={(e) => selectedItem
                                                            ? handleIndividualItemChange(index, selectedItem.id, 'designCapacity', e.target.value)
                                                            : handleVariantChange(index, 'designCapacity', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Full Cap</label>
                                                    <input
                                                        type="text"
                                                        value={selectedItem?.fullChargeCap || variant.fullChargeCap || ''}
                                                        onChange={(e) => selectedItem
                                                            ? handleIndividualItemChange(index, selectedItem.id, 'fullChargeCap', e.target.value)
                                                            : handleVariantChange(index, 'fullChargeCap', e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    />
                                                </div>

                                                <div className="md:col-span-2">
                                                    <div className="mb-1 flex flex-wrap items-center gap-2">
                                                        <label className="block text-sm font-medium">QC Tests</label>
                                                        {selectedItem && <ScopeBadge>Per Device ID</ScopeBadge>}
                                                    </div>
                                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                                                        {QC_FIELDS.map(({ key, label }) => (
                                                            <div key={key}>
                                                                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">{label}</label>
                                                                <select
                                                                    value={(selectedItem ? (selectedItem as any)[key] : (variant as any)[key]) || 'pending'}
                                                                    onChange={(e) => selectedItem
                                                                        ? handleIndividualItemChange(index, selectedItem.id, key, e.target.value)
                                                                        : handleVariantChange(index, key as any, e.target.value)}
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
                                                {selectedItem && (
                                                    <div className="md:col-span-2">
                                                        <label className="block text-sm font-medium mb-1">Device Notes</label>
                                                        <textarea
                                                            value={selectedItem.notes || ''}
                                                            onChange={(e) => handleIndividualItemChange(index, selectedItem.id, 'notes', e.target.value)}
                                                            rows={3}
                                                            className="input-field w-full"
                                                            disabled={readOnly}
                                                            placeholder="Notes for this specific unit only"
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )})}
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
                                        <div className="md:col-span-4">
                                            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-900/30">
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
                                                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                                                    <div className="text-xs leading-5 text-slate-500 dark:text-slate-400">
                                                        {variant.trackSerials
                                                            ? `${variant.individualItems?.length || 0} Device ID records ready for Stock tab`
                                                            : 'Enable tracking to manage fields per Device ID in Stock, Specs, and Images.'}
                                                    </div>
                                                </div>
                                            </div>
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
                                            <div className="mb-1 flex items-center gap-2">
                                                <label className="block text-xs font-bold uppercase text-slate-500">Quantity</label>
                                                {!readOnly && (
                                                    <button
                                                        type="button"
                                                        onClick={() => autoFillVariantIds(index)}
                                                        className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-indigo-200 bg-indigo-50 text-indigo-600 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-200 dark:hover:bg-indigo-900/60"
                                                        disabled={!variant.trackSerials || !variant.quantity}
                                                        title="Confirm quantity and generate Device IDs"
                                                        aria-label="Confirm quantity and generate Device IDs"
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                                        </svg>
                                                    </button>
                                                )}
                                            </div>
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
                                {hasIndividualDeviceRecords && (
                                    <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-4 text-sm text-slate-500 dark:text-slate-400">
                                        Stock details below are focused on the selected workspace variant/device. Inventory totals above still reflect all variants.
                                    </div>
                                )}
                                {workspaceVariantEntries.map(({ variant, index }) => {
                                    const showAdvanced = !!variant.trackSerials;
                                    const hasTrackedItems = !!variant.individualItems?.length;
                                    const visibleTrackedItems = hasTrackedItems ? filteredWorkspaceItems : [];
                                    return (
                                    <div key={index} className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                                        <div className="p-4 border-b border-slate-200 dark:border-slate-700">
                                            <h3 className="font-medium text-slate-800 dark:text-slate-200">{variant.name} ({(variant.availableItems && Array.isArray(variant.availableItems) ? variant.availableItems.length : variant.quantity)} items)</h3>
                                        </div>
                                        {!!variant.individualItems?.length && (
                                            <div className="p-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/30 space-y-4">
                                                <CompactFilterBar
                                                    title="Device Filters"
                                                    subtitle="Find a device by readiness, QC, identity, or missing details without taking over the whole tab."
                                                    activeFilterCount={activeDeviceNavigatorFilterCount}
                                                    onReset={clearDeviceNavigatorFilters}
                                                    resetLabel="Clear all"
                                                    collapsible
                                                    defaultExpanded={false}
                                                    summary={(
                                                        <div className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-900/70 dark:text-slate-300">
                                                            Showing {visibleTrackedItems.length} of {variant.individualItems.length}
                                                        </div>
                                                    )}
                                                >
                                                    <div className="grid grid-cols-1 gap-3 lg:grid-cols-5">
                                                        <CompactFilterField label="Search" className="lg:col-span-2">
                                                            <CompactFilterInput
                                                                type="text"
                                                                value={deviceNavigatorFilters.search}
                                                                onChange={(e) => setDeviceNavigatorFilters((prev) => ({ ...prev, search: e.target.value }))}
                                                                placeholder="Device ID, serial, barcode, RFID, location..."
                                                                compact
                                                            />
                                                        </CompactFilterField>
                                                        <CompactFilterField label="Status">
                                                            <CompactFilterSelect
                                                                value={deviceNavigatorFilters.status}
                                                                onChange={(e) => setDeviceNavigatorFilters((prev) => ({ ...prev, status: e.target.value as DeviceNavigatorStatusFilter }))}
                                                                compact
                                                            >
                                                                <option value="all">All Status</option>
                                                                <option value="Ready">Ready</option>
                                                                <option value="Service">Service</option>
                                                                <option value="unassigned">Unassigned</option>
                                                            </CompactFilterSelect>
                                                        </CompactFilterField>
                                                        <CompactFilterField label="QC">
                                                            <CompactFilterSelect
                                                                value={deviceNavigatorFilters.qc}
                                                                onChange={(e) => setDeviceNavigatorFilters((prev) => ({ ...prev, qc: e.target.value as DeviceNavigatorQcFilter }))}
                                                                compact
                                                            >
                                                                <option value="all">All QC</option>
                                                                <option value="all-pass">All Pass</option>
                                                                <option value="has-fail">Has Fail</option>
                                                                <option value="pending">Has Pending</option>
                                                            </CompactFilterSelect>
                                                        </CompactFilterField>
                                                        <CompactFilterField label="Photos">
                                                            <CompactFilterSelect
                                                                value={deviceNavigatorFilters.photos}
                                                                onChange={(e) => setDeviceNavigatorFilters((prev) => ({ ...prev, photos: e.target.value as DeviceNavigatorPhotoFilter }))}
                                                                compact
                                                            >
                                                                <option value="all">All Photos</option>
                                                                <option value="none">No Photos</option>
                                                                <option value="partial">Partial</option>
                                                                <option value="complete">Complete</option>
                                                            </CompactFilterSelect>
                                                        </CompactFilterField>
                                                    </div>

                                                    <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-3">
                                                        <CompactFilterField label="Condition">
                                                            <CompactFilterSelect
                                                                value={deviceNavigatorFilters.condition}
                                                                onChange={(e) => setDeviceNavigatorFilters((prev) => ({ ...prev, condition: e.target.value }))}
                                                                compact
                                                            >
                                                                <option value="all">All Conditions</option>
                                                                {workspaceDeviceConditionOptions.map((condition) => (
                                                                    <option key={condition} value={condition}>{condition}</option>
                                                                ))}
                                                            </CompactFilterSelect>
                                                        </CompactFilterField>
                                                        <CompactFilterField label="Identity">
                                                            <CompactFilterSelect
                                                                value={deviceNavigatorFilters.identity}
                                                                onChange={(e) => setDeviceNavigatorFilters((prev) => ({ ...prev, identity: e.target.value as DeviceNavigatorIdentityFilter }))}
                                                                compact
                                                            >
                                                                <option value="all">All Identity</option>
                                                                <option value="complete">Complete Identity</option>
                                                                <option value="missing-serial">Missing Serial</option>
                                                                <option value="missing-rfid">Missing RFID</option>
                                                                <option value="missing-location">Missing Location</option>
                                                            </CompactFilterSelect>
                                                        </CompactFilterField>
                                                        <CompactFilterChipGroup
                                                            label="Attention Flags"
                                                            selectedValues={deviceNavigatorFilters.flags}
                                                            onToggle={(value) => setDeviceNavigatorFilters((prev) => ({
                                                                ...prev,
                                                                flags: prev.flags.includes(value as DeviceNavigatorAttentionFlag)
                                                                    ? prev.flags.filter((flag) => flag !== value)
                                                                    : [...prev.flags, value as DeviceNavigatorAttentionFlag]
                                                            }))}
                                                            options={deviceNavigatorQuickFlagOptions}
                                                        />
                                                    </div>
                                                </CompactFilterBar>

                                                {visibleTrackedItems.length === 0 && (
                                                    <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                                                        No devices match the current filter set.
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left text-sm">
                                                <thead className="bg-slate-50 dark:bg-slate-800">
                                                    <tr>
                                                        <th className="p-3 text-center">#</th>
                                                        {hasTrackedItems && <th className="p-3 text-left">Device Record</th>}
                                                        <th className="p-3 text-center">Auto-generated Barcode</th>
                                                        {showAdvanced && <th className="p-3 text-center">Serial Number</th>}
                                                        {showAdvanced && <th className="p-3 text-center">Location Notes</th>}
                                                        <th className="p-3 text-center">Print</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                                                    {(variant.availableItems && Array.isArray(variant.availableItems) ? variant.availableItems.length : variant.quantity) > 100 ? (
                                                        // Show summary view for large quantities to prevent performance issues
                                                        <tr className="hover:bg-slate-50 dark:hover:bg-slate-800">
                                                            <td colSpan={(showAdvanced ? 5 : 3) + (hasTrackedItems ? 1 : 0)} className="p-4 text-center">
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
                                                                                            condition: item.condition || formData.condition || '',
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
                                                        hasTrackedItems ? visibleTrackedItems.map((currentItem, i) => {
                                                            const currentIndex = variant.individualItems?.findIndex((item) => item.id === currentItem.id) ?? i;
                                                            const itemBarcode = currentItem?.barcode || `${variant.barcode || variant.sku || 'N/A'}-${i + 1}`;
                                                            const isSelectedRow = currentItem?.id === (getSelectedIndividualItem(variant, index)?.id || '');
                                                            return (
                                                                <tr key={currentItem.id} className={`${isSelectedRow ? 'bg-indigo-50 dark:bg-indigo-900/20' : 'hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
                                                                    <td className="p-3 text-center font-medium">{currentIndex + 1}</td>
                                                                    <td className="p-3 align-top">
                                                                        <div className="space-y-3">
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => setSelectedIndividualItem(variant, index, currentItem.id)}
                                                                                className="text-left"
                                                                            >
                                                                                <div className="font-semibold text-slate-900 dark:text-white">{currentItem.id}</div>
                                                                                <div className="text-xs text-slate-500 dark:text-slate-400">{currentItem.serialNumber || currentItem.barcode || 'No serial yet'}</div>
                                                                            </button>
                                                                            {!readOnly ? (
                                                                                <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                                                                                    <input
                                                                                        type="text"
                                                                                        value={currentItem.barcode || ''}
                                                                                        onChange={(e) => handleIndividualItemChange(index, currentItem.id, 'barcode', e.target.value)}
                                                                                        className="input-field w-full px-2 py-1.5 text-sm"
                                                                                        placeholder="Barcode"
                                                                                    />
                                                                                    <select
                                                                                        value={currentItem.productStatus || ''}
                                                                                        onChange={(e) => handleIndividualItemChange(index, currentItem.id, 'productStatus', normalizeItemProductStatus(e.target.value as ProductIndividualItem['productStatus'] | ''))}
                                                                                        className="input-field w-full px-2 py-1.5 text-sm"
                                                                                    >
                                                                                        <option value="">Status</option>
                                                                                        <option value="Service">Service</option>
                                                                                        <option value="Ready">Ready</option>
                                                                                    </select>
                                                                                    <select
                                                                                        value={currentItem.condition || formData.condition || defaultNewCondition}
                                                                                        onChange={(e) => handleIndividualItemChange(index, currentItem.id, 'condition', e.target.value)}
                                                                                        className="input-field w-full px-2 py-1.5 text-sm"
                                                                                    >
                                                                                        <option value="New">New</option>
                                                                                        <option value="Used">Used</option>
                                                                                    </select>
                                                                                    <input
                                                                                        type="text"
                                                                                        inputMode="numeric"
                                                                                        value={currentItem.batteryCondition || ''}
                                                                                        onChange={(e) => handleIndividualItemChange(index, currentItem.id, 'batteryCondition', e.target.value || undefined)}
                                                                                        onBlur={(e) => handleIndividualItemChange(index, currentItem.id, 'batteryCondition', normalizeBatteryConditionInput(e.target.value))}
                                                                                        className="input-field w-full px-2 py-1.5 text-sm"
                                                                                        placeholder="Battery %"
                                                                                    />
                                                                                    <input
                                                                                        type="number"
                                                                                        value={currentItem.batteryHealth ?? ''}
                                                                                        onChange={(e) => handleIndividualItemChange(index, currentItem.id, 'batteryHealth', e.target.value === '' ? undefined : Number(e.target.value))}
                                                                                        className="input-field w-full px-2 py-1.5 text-sm"
                                                                                        placeholder="Health %"
                                                                                        min={0}
                                                                                        max={100}
                                                                                    />
                                                                                </div>
                                                                            ) : (
                                                                                <div className="flex flex-wrap gap-2 text-[11px] font-medium">
                                                                                    <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                                                                        {currentItem.barcode || 'No barcode'}
                                                                                    </span>
                                                                                    <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                                                                        {currentItem.productStatus || 'Unassigned'}
                                                                                    </span>
                                                                                    <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                                                                        {getDeviceConditionLabel(currentItem)}
                                                                                    </span>
                                                                                    <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                                                                        Battery {getDeviceBatteryConditionLabel(currentItem)}
                                                                                    </span>
                                                                                    <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                                                                        Health {getDeviceBatteryHealthLabel(currentItem)}
                                                                                    </span>
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    </td>
                                                                    <td className="p-3 text-center font-mono">
                                                                        <div className="font-bold">{itemBarcode}</div>
                                                                        <div className="text-xs text-slate-500 mt-1">{variant.name}</div>
                                                                    </td>
                                                                    {showAdvanced && (
                                                                        <td className="p-3 text-center">
                                                                            {!readOnly ? (
                                                                                <input 
                                                                                    type="text" 
                                                                                    value={currentItem?.serialNumber || ''} 
                                                                                    onChange={e => currentItem
                                                                                        ? handleIndividualItemChange(index, currentItem.id, 'serialNumber', e.target.value)
                                                                                        : handleVariantChange(index, 'serialNumber', e.target.value)}
                                                                                    className="input-field w-full px-2 py-1.5 text-sm"
                                                                                    placeholder="Serial #"
                                                                                />
                                                                            ) : (
                                                                                <div>{currentItem?.serialNumber || 'N/A'}</div>
                                                                            )}
                                                                        </td>
                                                                    )}
                                                                    {showAdvanced && (
                                                                        <td className="p-3 text-center">
                                                                            {!readOnly ? (
                                                                                <input 
                                                                                    type="text" 
                                                                                    value={currentItem?.location || ''} 
                                                                                    onChange={e => currentItem
                                                                                        ? handleIndividualItemChange(index, currentItem.id, 'location', e.target.value)
                                                                                        : handleVariantChange(index, 'notes', e.target.value)}
                                                                                    className="input-field w-full px-2 py-1.5 text-sm"
                                                                                    placeholder="Aisle, shelf, rack, etc."
                                                                                />
                                                                            ) : (
                                                                                <div>{currentItem?.location || 'N/A'}</div>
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
                                                                                    condition: currentItem?.condition || formData.condition || '',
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
                                                        }) : Array.from({ length: (variant.availableItems && Array.isArray(variant.availableItems)) ? variant.availableItems.length : variant.quantity }, (_, i) => {
                                                            const itemBarcode = `${variant.barcode || variant.sku || 'N/A'}-${i + 1}`;
                                                            return (
                                                                <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800">
                                                                    <td className="p-3 text-center font-medium">{i + 1}</td>
                                                                    <td className="p-3 text-center font-mono">
                                                                        <div className="font-bold">{itemBarcode}</div>
                                                                        <div className="text-xs text-slate-500 mt-1">{variant.name}</div>
                                                                    </td>
                                                                    {showAdvanced && <td className="p-3 text-center text-slate-400">N/A</td>}
                                                                    {showAdvanced && <td className="p-3 text-center text-slate-400">N/A</td>}
                                                                    {showAdvanced && <td className="p-3 text-center text-slate-400">N/A</td>}
                                                                    {showAdvanced && <td className="p-3 text-center text-slate-400">N/A</td>}
                                                                    {showAdvanced && <td className="p-3 text-center text-slate-400">N/A</td>}
                                                                    <td className="p-3 text-center">
                                                                        <button 
                                                                            onClick={() => {
                                                                                if (!itemBarcode || itemBarcode === 'N/A-1') {
                                                                                    alert('Please set barcode or SKU first');
                                                                                    return;
                                                                                }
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
                                <div className="mb-4 flex flex-wrap items-center gap-2">
                                    <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200">Body Photos</h3>
                                    <ScopeBadge>Per Device ID</ScopeBadge>
                                </div>
                                <p className="text-sm text-slate-500 mb-4">Ph A / Ph B / Ph C / Ph D are stored as Cloudinary URLs.</p>
                                {hasIndividualDeviceRecords && (
                                    <div className="mb-4 space-y-3">
                                        <p className="text-sm text-slate-500">
                                            Photo editing is focused on the selected workspace device to keep image ownership clear.
                                        </p>
                                        <ScopeBanner
                                            title={workspaceItem ? `Photos are linked to ${workspaceItem.id}` : 'Photos follow the selected device'}
                                            description="Upload and clear actions in this section affect the active Device ID, not every unit in the variant."
                                        />
                                    </div>
                                )}

                                <div className="space-y-6">
                                    {workspaceVariantEntries.map(({ variant, index }) => {
                                        const selectedItem = getSelectedIndividualItem(variant, index);

                                        return (
                                        <div key={index} className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
                                            <div className="font-medium text-slate-700 dark:text-slate-300 mb-3">
                                                {variant.name || `Variant ${index + 1}`}
                                            </div>

                                            {selectedItem && (
                                                <div className="mb-4">
                                                    <label className="block text-sm font-medium mb-1">Unique Device ID</label>
                                                    <select
                                                        value={selectedItem.id}
                                                        onChange={(e) => setSelectedIndividualItem(variant, index, e.target.value)}
                                                        className="input-field w-full"
                                                        disabled={readOnly}
                                                    >
                                                        {(variant.individualItems || []).map((item) => (
                                                            <option key={item.id} value={item.id}>{item.id}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                            )}

                                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                                {([
                                                    { key: 'bodyAPhoto', label: 'Ph A' },
                                                    { key: 'bodyBPhoto', label: 'Ph B' },
                                                    { key: 'bodyCPhoto', label: 'Ph C' },
                                                    { key: 'bodyDPhoto', label: 'Ph D' }
                                                ] as const).map(({ key, label }) => {
                                                    const url = selectedItem ? (selectedItem as any)[key] as string | undefined : (variant as any)[key] as string | undefined;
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
                                                                        onClick={() => pickBodyPhoto(index, key, selectedItem?.id)}
                                                                    >
                                                                        Upload
                                                                    </button>
                                                                    {url && (
                                                                        <button
                                                                            type="button"
                                                                            className="btn btn-danger btn-sm"
                                                                            onClick={() => selectedItem
                                                                                ? handleIndividualItemChange(index, selectedItem.id, key, '')
                                                                                : handleVariantChange(index, key as any, '')}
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
                                    )})}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Marketing Tab */}
                    {activeTab === 'marketing' && (
                        <div className="space-y-6 max-w-6xl mx-auto">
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
                                            {product?.history?.length ? [...product.history]
                                                .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                                                .map((entry, index) => (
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

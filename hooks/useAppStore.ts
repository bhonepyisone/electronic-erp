import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';
import { 
    signInWithEmailAndPassword
} from "firebase/auth";
import { 
    collection, 
    addDoc, 
    updateDoc, 
    deleteDoc, 
    doc, 
    Timestamp, 
    serverTimestamp,
    arrayUnion,
    writeBatch,
    getDocs,
    getDoc,
    setDoc,
    onSnapshot
} from "firebase/firestore";
import { auth, db, githubConfig, cloudinaryConfig } from '../firebase';
import type { AppStore, CompanyInfo, Branch, User, UserRole, AppSettings, Product, SaleTransaction, Customer, InventoryLog, Task, Expense, FixedAsset, DepreciationEntry, FinancialSnapshot, GiftCard, GiftCardTransaction, Appointment, BankAccount, BankReconciliation, Payroll, Notification, Subscription, SubscriptionPayment, CartItem, ProductVariant, LayawayOrder, PreOrder, TrainingCourse, UserTraining, PerformanceEvaluation, TimeEntry, LeaveRequest, Skill, UserSkill, SkillAssessment } from '../types';
import { logErrorToFirebase } from '../utils/errorTracking';
import { normalizeUserRole } from '../utils/roleUtils';
import { generateSaleId } from '../utils/idGenerator';
import { applyInventoryMovementToVariant, shouldForceProductOffline } from './inventoryMovement';
import { fetchProductsOnce } from '../services/firestore/product.service';
import { resolveProductForInventoryMutation } from '../services/firestore/product-resolution';
import { subscribeToPublicProducts as subscribeToPublicProductsService } from '../services/firestore/public.service';

const USERNAME_EMAIL_DOMAIN = 'jm505.com';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULT_PRODUCT_CATEGORIES = ['Laptop', 'Component', 'Accessory', 'System', 'AOC'];

const sanitizeUserEmail = (value?: string): string => (value || '').trim().toLowerCase();
const sanitizeUserUsername = (value?: string): string => (value || '').trim();

const buildUserEmail = (email?: string, username?: string): string => {
    const normalizedEmail = sanitizeUserEmail(email);
    if (normalizedEmail) {
        return normalizedEmail;
    }

    const normalizedUsername = sanitizeUserUsername(username);
    if (!normalizedUsername) {
        return '';
    }

    return `${normalizedUsername}@${USERNAME_EMAIL_DOMAIN}`.toLowerCase();
};

const getStartupBranchIdForUser = (user?: Partial<User> | null): string => {
    if (!user) {
        return 'MAIN';
    }

    return user.branchId || user.branchIds?.[0] || 'MAIN';
};

const getCallableFunction = async (name: string) => {
    const { getFunctions, httpsCallable } = await import('firebase/functions');
    const functions = getFunctions();
    functions.region = 'us-central1';
    return httpsCallable(functions, name);
};

const loadHrAdminActions = async () => {
    return import('./storeHrAdminActions');
};

const loadMarketplaceActions = async () => {
    return import('./storeMarketplaceActions');
};

const loadPreOrderActions = async () => {
    return import('./storePreOrderActions');
};

const loadPreOrderFulfillment = async () => {
    return import('./storePreOrderFulfillment');
};

const loadFinancialAdminActions = async () => {
    return import('./storeFinancialAdminActions');
};

const loadSettingsAdminActions = async () => {
    return import('./storeSettingsAdminActions');
};

const loadCheckoutAdminActions = async () => {
    return import('./storeCheckoutAdminActions');
};

// Helper function to generate individual item tracking data
const generateIndividualItemsForVariant = (variant: any, quantity: number) => {
    const baseIdentifier = variant.barcode || variant.sku || variant.id;
    const individualItems = [];
    const availableItems = [];
    
    for (let i = 0; i < quantity; i++) {
        const itemId = `${variant.id}-item-${i + 1}`;
        const itemBarcode = `${baseIdentifier}-${i + 1}`;
        
        individualItems.push({
            id: itemId,
            barcode: itemBarcode,
            productStatus: variant.productStatus,
            processor: variant.processor,
            cores: variant.cores,
            ramSlot1: variant.ramSlot1,
            ramSlot2: variant.ramSlot2,
            ramSlot3: variant.ramSlot3,
            ramSlot4: variant.ramSlot4,
            storage: variant.storage,
            storageUpgrade: variant.storageUpgrade,
            graphicsGpu: variant.graphicsGpu,
            resolution: variant.resolution,
            touchscreen: variant.touchscreen,
            webcam: variant.webcam,
            backlitKb: variant.backlitKb,
            fingerprint: variant.fingerprint,
            wifiStandard: variant.wifiStandard,
            portType: variant.portType,
            simNetwork: variant.simNetwork,
            batteryCondition: variant.batteryCondition,
            batteryHealth: variant.batteryHealth,
            batteryCycles: variant.batteryCycles,
            designCapacity: variant.designCapacity,
            fullChargeCap: variant.fullChargeCap,
            os: variant.os,
            keyboardTest: variant.keyboardTest,
            displayTest: variant.displayTest,
            portsTest: variant.portsTest,
            speakerTest: variant.speakerTest,
            micTest: variant.micTest,
            cameraTest: variant.cameraTest,
            bodyAPhoto: variant.bodyAPhoto,
            bodyBPhoto: variant.bodyBPhoto,
            bodyCPhoto: variant.bodyCPhoto,
            bodyDPhoto: variant.bodyDPhoto,
            warranty: variant.warranty,
            serialNumber: variant.serialNumber,
            rfidTag: variant.rfidTag,
            batchNumber: variant.batchNumber,
            expiryDate: variant.expiryDate,
            sold: false,
            location: variant.location,
            condition: variant.condition,
            notes: variant.notes
        });
        
        availableItems.push(itemId);
    }
    
    return {
        individualItems,
        availableItems,
        soldItems: []
    };
};

// Helper function to update individual item tracking when quantity changes
const updateIndividualItemsForVariant = (existingVariant: any, newQuantity: number) => {
    const baseIdentifier = existingVariant.barcode || existingVariant.sku || existingVariant.id;
    const individualItems = [...(existingVariant.individualItems || [])];
    const soldItemIds = new Set(
        (existingVariant.soldItems || []).filter((itemId: unknown): itemId is string => typeof itemId === 'string' && itemId.length > 0)
    );
    const availableItems: string[] = [];
    const normalizedSoldItems: string[] = [];

    for (const item of individualItems) {
        const itemId = typeof item?.id === 'string' ? item.id : '';
        if (!itemId) {
            continue;
        }

        if (item?.sold || soldItemIds.has(itemId)) {
            item.sold = true;
            normalizedSoldItems.push(itemId);
        } else {
            item.sold = false;
            availableItems.push(itemId);
        }
    }

    let nextItemNumber = 1;
    if (individualItems.length > 0) {
        const itemNumbers = individualItems.map(item => {
            const itemId = typeof item?.id === 'string' ? item.id : '';
            const idMatch = itemId.match(/-(\d+)$/);
            if (idMatch) {
                return parseInt(idMatch[1], 10);
            }

            const barcode = typeof item?.barcode === 'string' ? item.barcode : '';
            const barcodeMatch = barcode.match(/-(\d+)$/);
            return barcodeMatch ? parseInt(barcodeMatch[1], 10) : 0;
        }).filter(num => num > 0);

        if (itemNumbers.length > 0) {
            nextItemNumber = Math.max(...itemNumbers) + 1;
        }
    }

    while (availableItems.length < newQuantity) {
        const itemId = `${existingVariant.id}-item-${nextItemNumber}`;
        const itemBarcode = `${baseIdentifier}-${nextItemNumber}`;
        const newItem = {
            id: itemId,
            barcode: itemBarcode,
            productStatus: existingVariant.productStatus,
            processor: existingVariant.processor,
            cores: existingVariant.cores,
            ramSlot1: existingVariant.ramSlot1,
            ramSlot2: existingVariant.ramSlot2,
            ramSlot3: existingVariant.ramSlot3,
            ramSlot4: existingVariant.ramSlot4,
            storage: existingVariant.storage,
            storageUpgrade: existingVariant.storageUpgrade,
            graphicsGpu: existingVariant.graphicsGpu,
            resolution: existingVariant.resolution,
            touchscreen: existingVariant.touchscreen,
            webcam: existingVariant.webcam,
            backlitKb: existingVariant.backlitKb,
            fingerprint: existingVariant.fingerprint,
            wifiStandard: existingVariant.wifiStandard,
            portType: existingVariant.portType,
            simNetwork: existingVariant.simNetwork,
            batteryCondition: existingVariant.batteryCondition,
            batteryHealth: existingVariant.batteryHealth,
            batteryCycles: existingVariant.batteryCycles,
            designCapacity: existingVariant.designCapacity,
            fullChargeCap: existingVariant.fullChargeCap,
            os: existingVariant.os,
            keyboardTest: existingVariant.keyboardTest,
            displayTest: existingVariant.displayTest,
            portsTest: existingVariant.portsTest,
            speakerTest: existingVariant.speakerTest,
            micTest: existingVariant.micTest,
            cameraTest: existingVariant.cameraTest,
            bodyAPhoto: existingVariant.bodyAPhoto,
            bodyBPhoto: existingVariant.bodyBPhoto,
            bodyCPhoto: existingVariant.bodyCPhoto,
            bodyDPhoto: existingVariant.bodyDPhoto,
            warranty: existingVariant.warranty,
            serialNumber: existingVariant.serialNumber,
            rfidTag: existingVariant.rfidTag,
            batchNumber: existingVariant.batchNumber,
            expiryDate: existingVariant.expiryDate,
            sold: false,
            location: existingVariant.location,
            condition: existingVariant.condition,
            notes: existingVariant.notes
        };

        individualItems.push(newItem);
        availableItems.push(itemId);
        nextItemNumber++;
    }

    while (availableItems.length > newQuantity) {
        const removedId = availableItems.pop();
        if (!removedId) {
            break;
        }

        const removableIndex = individualItems.findIndex((item) => item?.id === removedId && !item?.sold);
        if (removableIndex !== -1) {
            individualItems.splice(removableIndex, 1);
        }
    }

    if (baseIdentifier) {
        const seenBarcodes = new Set<string>();

        for (const item of individualItems) {
            const itemId = typeof item?.id === 'string' ? item.id : '';
            const expectedSuffixMatch = itemId.match(/-(\d+)$/);
            const expectedSuffix = expectedSuffixMatch ? expectedSuffixMatch[1] : '';
            const expectedBarcode = expectedSuffix ? `${baseIdentifier}-${expectedSuffix}` : '';
            const currentBarcode = typeof item?.barcode === 'string' ? item.barcode.trim() : '';
            const looksAutoGenerated = !currentBarcode || currentBarcode.startsWith(`${baseIdentifier}-`);
            const isDuplicateAutoGenerated = currentBarcode ? seenBarcodes.has(currentBarcode) && looksAutoGenerated : false;

            if (expectedBarcode && (looksAutoGenerated || isDuplicateAutoGenerated)) {
                item.barcode = expectedBarcode;
            }

            if (typeof item?.barcode === 'string' && item.barcode.trim()) {
                seenBarcodes.add(item.barcode.trim());
            }
        }
    }

    return {
        individualItems,
        availableItems,
        soldItems: normalizedSoldItems
    };
};

const hasSoldTrackedItems = (variant: any) => {
    const soldItemIds = new Set((variant?.soldItems || []).filter(Boolean));
    return (variant?.individualItems || []).some((item: any) => item?.sold || soldItemIds.has(item?.id));
};

const hasBrokenAutoGeneratedBarcodes = (variant: any) => {
    if (!variant?.trackSerials) {
        return false;
    }

    const baseIdentifier = variant.barcode || variant.sku || variant.id;
    if (!baseIdentifier) {
        return false;
    }

    const unsoldItems = (variant.individualItems || []).filter((item: any) => !item?.sold);
    if (unsoldItems.length <= 1) {
        return false;
    }

    const seenBarcodes = new Set<string>();

    for (const item of unsoldItems) {
        const itemId = typeof item?.id === 'string' ? item.id : '';
        const barcode = typeof item?.barcode === 'string' ? item.barcode.trim() : '';
        const expectedSuffix = itemId.startsWith(`${variant.id}-item-`)
            ? itemId.slice(`${variant.id}-item-`.length)
            : '';
        const expectedBarcode = expectedSuffix ? `${baseIdentifier}-${expectedSuffix}` : '';
        const looksAutoGenerated = !barcode || barcode.startsWith(`${baseIdentifier}-`);

        if (barcode) {
            if (seenBarcodes.has(barcode) && looksAutoGenerated) {
                return true;
            }
            seenBarcodes.add(barcode);
        }

        if (expectedBarcode && barcode !== expectedBarcode && looksAutoGenerated) {
            return true;
        }
    }

    return false;
};

const buildIndividualItemData = (variant: any, quantity: number) => {
    if (quantity <= 0 && !hasSoldTrackedItems(variant)) {
        return {
            individualItems: [],
            availableItems: [],
            soldItems: []
        };
    }

    if (hasBrokenAutoGeneratedBarcodes(variant) && !hasSoldTrackedItems(variant)) {
        return generateIndividualItemsForVariant(variant, quantity);
    }

    if (variant.individualItems && Array.isArray(variant.individualItems) && variant.individualItems.length > 0) {
        return updateIndividualItemsForVariant(variant, quantity);
    }
    return generateIndividualItemsForVariant(variant, quantity);
};

const getTotalQuantityFromBranchStock = (branchStock?: Record<string, number>) => {
    if (!branchStock) {
        return 0;
    }

    return Object.values(branchStock).reduce((total, value) => {
        const numericValue = Number(value);
        if (!Number.isFinite(numericValue)) {
            return total;
        }
        return total + Math.max(0, numericValue);
    }, 0);
};

const reconcileBranchStockWithQuantity = (
    branchStock: Record<string, number>,
    currentBranchId: string,
    desiredQuantity: number
) => {
    const currentTotal = getTotalQuantityFromBranchStock(branchStock);
    const quantityDelta = desiredQuantity - currentTotal;

    if (quantityDelta === 0) {
        return branchStock;
    }

    if (quantityDelta > 0) {
        branchStock[currentBranchId] = Math.max(0, (branchStock[currentBranchId] || 0) + quantityDelta);
        return branchStock;
    }

    let remainingReduction = Math.abs(quantityDelta);
    const branchIds = [
        currentBranchId,
        ...Object.keys(branchStock).filter((branchId) => branchId !== currentBranchId)
    ];

    for (const branchId of branchIds) {
        if (remainingReduction <= 0) {
            break;
        }

        const currentQuantity = Math.max(0, Number(branchStock[branchId]) || 0);
        const removableQuantity = Math.min(currentQuantity, remainingReduction);
        const nextQuantity = currentQuantity - removableQuantity;

        if (nextQuantity > 0) {
            branchStock[branchId] = nextQuantity;
        } else {
            delete branchStock[branchId];
        }

        remainingReduction -= removableQuantity;
    }

    return branchStock;
};

// Helper function to sell specific individual items
const normalizeVariantStock = (variant: any, currentBranchId: string) => {
    const branchStock = Object.entries(variant?.branchStock || {}).reduce<Record<string, number>>((acc, [branchId, value]) => {
        const numericValue = Number(value);
        if (Number.isFinite(numericValue)) {
            acc[branchId] = Math.max(0, numericValue);
        }
        return acc;
    }, {});

    const fallbackQuantity = Math.max(0, Number(variant?.quantity) || 0);

    if (currentBranchId && currentBranchId !== 'all') {
        if (Object.keys(branchStock).length === 0) {
            branchStock[currentBranchId] = fallbackQuantity;
        } else {
            reconcileBranchStockWithQuantity(branchStock, currentBranchId, fallbackQuantity);
        }
    }

    const normalizedQuantity = Object.keys(branchStock).length > 0
        ? getTotalQuantityFromBranchStock(branchStock)
        : fallbackQuantity;
    const individualItemData = buildIndividualItemData(variant, normalizedQuantity);

    return {
        ...variant,
        quantity: normalizedQuantity,
        branchStock: Object.keys(branchStock).length > 0 ? branchStock : undefined,
        individualItems: individualItemData.individualItems,
        availableItems: individualItemData.availableItems,
        soldItems: individualItemData.soldItems
  };
};

const getDefaultProductSalesType = (variants: any[], currentSalesType: 'Retail' | 'Wholesale' | 'Both' | undefined) => {
    if (currentSalesType) {
        return currentSalesType;
    }

    const totalQuantity = (variants || []).reduce((sum, variant) => sum + (Number(variant?.quantity) || 0), 0);
    return totalQuantity >= 5 ? 'Wholesale' : 'Both';
};

const ensureProductSku = (product: any) => {
    if (product?.sku) return product.sku;

    const firstVariantSku = product?.variants?.[0]?.sku;
    if (firstVariantSku) {
        product.sku = firstVariantSku;
        return product.sku;
    }

    const brand = product?.brand || '';
    const model = product?.model || '';
    const category = product?.category || '';
    const generatedSku = `${brand.substring(0, 3).toUpperCase()}-${model.substring(0, 5).toUpperCase()}-${category.substring(0, 3).toUpperCase()}`;
    product.sku = generatedSku;
    return product.sku;
};

const resolveInventoryWriteBranchId = (currentBranchId: string | undefined, branches: Array<{ id: string }> | undefined) => {
    if (currentBranchId && currentBranchId !== 'all') {
        return currentBranchId;
    }

    return branches?.find((branch) => branch.id && branch.id !== 'all')?.id || 'MAIN';
};

const cleanFirestoreValue = (value: any): any => {
    if (value === undefined) {
        return undefined;
    }

    if (value === null) {
        return null;
    }

    if (Array.isArray(value)) {
        return value
            .map((item) => cleanFirestoreValue(item))
            .filter((item) => item !== undefined);
    }

    if (typeof value !== 'object') {
        return value;
    }

    if (value instanceof Date) {
        return value;
    }

    if (typeof value.toDate === 'function' || typeof value.isEqual === 'function') {
        return value;
    }

    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
        return value;
    }

    return Object.fromEntries(
        Object.entries(value)
            .map(([key, innerValue]) => [key, cleanFirestoreValue(innerValue)])
            .filter(([, innerValue]) => innerValue !== undefined)
    );
};

// Default configuration fallback
const defaultCompanyInfo: CompanyInfo = {
    name: 'My Company',
    address: '',
    phone: '',
    email: '',
    website: '',
    socials: {
        facebook: '#',
        instagram: '#',
        tiktok: '#',
        whatsapp: '#',
        line: '#',
        wechat: '#',
        shopee: '#',
        lazada: '#',
        viber: '#'
    },
    socialLinks: [
        { id: '1', name: 'Facebook', url: '#', iconName: 'FaFacebook', color: '#1877F2', order: 1, visible: true },
        { id: '2', name: 'Instagram', url: '#', iconName: 'FaInstagram', color: '#E4405F', order: 2, visible: true },
        { id: '3', name: 'TikTok', url: '#', iconName: 'FaTiktok', color: '#000000', order: 3, visible: true },
        { id: '4', name: 'WhatsApp', url: '#', iconName: 'FaWhatsapp', color: '#25D366', order: 4, visible: true },
        { id: '5', name: 'LINE', url: '#', iconName: 'FaLine', color: '#00C300', order: 5, visible: true },
        { id: '6', name: 'Shopee', url: '#', iconName: 'SiShopee', color: '#EE4D2D', order: 6, visible: true },
        { id: '7', name: 'Lazada', url: '#', iconName: 'SiLazada', color: '#0F146D', order: 7, visible: true },
    ]
};

const ensureCustomerIdsExist = async (customerIds: Array<string | undefined | null>) => {
    const ids = Array.from(new Set((customerIds || []).map(id => (id || '').trim()).filter(Boolean)));
    if (!ids.length) return;
    if (!db) throw new Error('Firebase database not initialized');

    const results = await Promise.all(ids.map(async (id) => {
        const snap = await getDoc(doc(db, 'customerIds', id));
        return { id, exists: snap.exists() };
    }));

    const missing = results.filter(r => !r.exists).map(r => r.id);
    if (missing.length) {
        throw new Error(`Customer ID(s) not found in customerIds: ${missing.join(', ')}`);
    }
};

const defaultSettings: AppSettings = {
    appearance: { theme: 'dark' },
    marketing: { 
        defaultCTA: 'Shop Now',
        partsCTA: 'Buy Parts',
        laptopsCTA: 'Buy Laptop',
        boryCTA: 'Buy Bory',
        
        // Loyalty Program Settings
        loyalty: {
            enabled: true,
            pointsPerDollar: 1,
            redemptionRate: 0.01,
            welcomeBonus: 100,
            tierThresholds: {
                bronze: 0,
                silver: 1000,
                gold: 2500,
                platinum: 5000
            },
            tierBenefits: {
                bronze: ['Basic Discounts'],
                silver: ['10% Off', 'Early Access Sales'],
                gold: ['15% Off', 'Free Shipping', 'Priority Support'],
                platinum: ['20% Off', 'Free Shipping', 'VIP Support', 'Exclusive Events']
            },
            expirationDays: 365
        },
        
        // Promotions Settings
        promotions: {
            enabled: true,
            minCartValue: 50,
            discountPercent: 10,
            stackWithLoyalty: true
        },
        
        // Email Marketing Settings
        email: {
            enabled: true,
            signupIncentive: '10% off first purchase',
            doubleOptIn: true
        }
    },
    platformConnections: {},
    qualityCheckpoints: [
        { id: 'body-condition', name: 'Body Condition', required: true, completed: false },
        { id: 'lcd', name: 'LCD', required: true, completed: false },
        { id: 'keyboard', name: 'Keyboard', required: true, completed: false },
        { id: 'battery', name: 'Battery', required: true, completed: false },
        { id: 'camera', name: 'Camera', required: true, completed: false }
    ],
    financials: { 
        currencySymbol: '$', 
        taxRate: 0,
        // Multi-currency support
        supportedCurrencies: ['USD', 'EUR', 'THB', 'GBP'],
        currencyRates: { 'USD': 1, 'EUR': 0.85, 'THB': 32.5, 'GBP': 0.75 },
        baseCurrency: 'USD'
    },
    inventory: { lowStockThreshold: 5, enableNegativeStock: true, reorderPoint: 10, overstockThreshold: 100, barcode: { autoGenerate: true, prefix: 'PROD', format: 'CODE128' }, supplier: { required: false, autoCreate: true } },
    pos: { 
        defaultTaxRate: 0,
        receiptPaperSize: '80mm', 
        invoiceHeaderText: '', 
        invoiceFooterText: 'Thank you for shopping!', 
        termsAndConditions: '', 
        showLogo: true, 
        showCustomerDetails: true, 
        showStaffName: true, 
        showBarcode: true, 
        paymentMethods: ['Cash', 'Card', 'QR'],
        
        // Receipt Customization Options
        showDiscounts: true,
        showTaxBreakdown: true,
        showItemSKU: true,
        showItemWarranty: true,
        showItemDescription: true,
        receiptCompanyName: '',
        receiptHeaderMessage: '',
        receiptFooterMessage: '',
        receiptLogo: '',
        receiptFooterImage: '',
        showPromotionalMessage: false,
        promotionalMessage: '',
        
        // Receipt Printing Settings
        receipts: {
            autoPrint: false,
            includeCustomerDetails: true,
            footerMessage: 'Thank you for your business!'
        },
        printCalibration: {
            labels: {
                offsetTopMm: 0,
                offsetLeftMm: 0
            },
            receipt: {
                offsetTopMm: 0,
                offsetLeftMm: 0
            }
        },
        
        // Quick Sale Templates
        quickSaleTemplates: [],
        
        // Customer Display Screen
        customerDisplay: {
            enabled: true,
            showPromotions: true,
            showCompanyInfo: true,
            showRunningTotal: true,
            showItemDetails: true,
            customMessage: 'Thank you for shopping with us!'
        },
        
        // Tip Processing
        tipProcessing: {
            enabled: true,
            defaultMethods: ['Cash', 'Card', 'QR'],
            allowCustomMethod: true,
            showOnPOS: true
        },
        
        // Return/Exchange Processing
        returnProcessing: {
            enabled: true,
            requireReason: true,
            allowExchange: true,
            refundMethods: ['Cash', 'Card', 'Bank Transfer'],
            exchangeTimeLimitDays: 30,
            restockingFeePercentage: 10
        },
        
            // Gift Card Processing
            giftCard: {
                enabled: true,
                allowIssue: true,
                allowRedeem: true,
                defaultExpiryDays: 365,
                minimumIssueAmount: 10,
                maximumIssueAmount: 1000,
                allowPartialRedemption: true
            },
                
            // Purchase History Recommendations
            purchaseHistory: {
                enabled: true,
                maxRecommendations: 5,
                showLastPurchasedDate: true,
                showTotalSpent: true
            },
            
            // Cross-Selling & Upselling Recommendations
            crossSell: {
                enabled: true,
                maxRecommendations: 5,
                showComplementaryItems: true,
                showHigherValueAlternatives: true,
                showFrequentlyBoughtTogether: true,
                minConfidenceThreshold: 70 // 70% confidence threshold
            },
            
            // Sales Target Dashboard
            salesTarget: {
                enabled: true,
                monthlyTarget: 50000,
                quarterlyTarget: 150000,
                yearlyTarget: 600000,
                showTeamTargets: true,
                showIndividualTargets: true
            },
            
            // Mobile POS Capabilities
        mobile: {
            enabled: true,
            enableTouchOptimizedUI: true,
            enableLargeButtons: true,
            enableQuickAddMode: true,
            enableSwipeActions: true,
            enableVoiceSearch: true,
            enableCameraScanner: true,
            defaultView: 'standard',
            maxRecentCustomers: 10,
            maxRecentProducts: 20
        }
    },
    // AI features have been removed
ai: { 
      enabled: false, 
      dashboardInsightsModel: 'removed', 
      salesForecastModel: 'removed', 
      customerSummaryModel: 'removed', 
      financialsSummaryModel: 'removed', 
      productContentModel: 'removed',
      chatModel: 'gemini-pro',
      tone: 'professional',
      systemPrompt: 'You are a helpful customer service assistant.',
        apiKey: '',
        vozz: {
          enabled: true,
          provider: 'local',
          apiKey: '',
          localEndpoint: 'http://localhost:11434',
          remoteEndpoint: '',
          localHost: '127.0.0.1',
        model: 'qwen2.5:1.5b',
        temperature: 0.7,
        maxTokens: 500,
        systemPrompt: 'Your name is Vozz. You are a professional ERP assistant for JM505 laptop parts business. You are knowledgeable, efficient, and always provide accurate information. You help with inventory management, sales, customers, and business operations. Be concise, friendly, and professional.',
        enabledRoles: ['super-admin', 'admin', 'business-owner', 'manager', 'staff'],
        rolePrompts: {
          'super-admin': 'You are Vozz, a professional ERP assistant. You have full admin access to JM505 ERP system including user management, all reports, financials, inventory, sales, and system settings. Provide accurate, actionable insights.',
          'admin': 'You are Vozz, a professional ERP assistant. You have admin access to inventory management, sales, customers, reports, and settings. Help users efficiently with day-to-day operations and provide accurate data.',
          'business-owner': 'You are Vozz, a professional ERP assistant. You focus on business insights - sales performance, revenue, inventory turnover, customer trends, and profitability. Provide concise business summaries.',
          'manager': 'You are Vozz, a professional ERP assistant. You help branch managers coordinate daily operations, monitor staff workflows, review branch sales activity, and resolve operational exceptions.',
          'staff': 'You are Vozz, a professional ERP assistant. Help with POS operations, product lookups, stock checks, and customer inquiries. Be efficient and helpful.',
          'customer': 'You are Vozz, representing JM505. Help customers with product information, order status, and general inquiries.'
        },
        context: {
          includeInventory: true,
          includeSales: true,
          includeCustomers: true,
          includeFinancials: false,
          includeUsers: false,
          includeSettings: false
        },
        features: {
          enableQuickReplies: true,
          enableDataAnalysis: false,
          enableReportGeneration: false,
          enableProductSearch: true,
          enableActions: true
        },
        display: {
          showInPublicStore: false,
          primaryColor: '#818cf8',
          position: 'bottom-right'
        }
      }
    },
    // Mobile POS Capabilities
    mobile: {
        enabled: true,
        enableTouchOptimizedUI: true,
        enableLargeButtons: true,
        enableQuickAddMode: true,
        enableSwipeActions: true,
        enableVoiceSearch: true,
        enableCameraScanner: true,
        defaultView: 'standard',
        maxRecentCustomers: 10,
        maxRecentProducts: 20
    },
    githubStorage: { 
        enabled: !!githubConfig.token && !!githubConfig.owner && !!githubConfig.repo,
        owner: githubConfig.owner,
        repo: githubConfig.repo,
        branch: githubConfig.branch,
        token: githubConfig.token,
        path: 'images' 
    },
    cloudinaryStorage: { 
        enabled: !!(cloudinaryConfig.cloudName && 
                    cloudinaryConfig.cloudName !== 'your_cloudinary_cloud_name' && 
                    cloudinaryConfig.apiKey && 
                    cloudinaryConfig.apiKey !== 'your_cloudinary_api_key'),
        cloudName: cloudinaryConfig.cloudName,
        apiKey: cloudinaryConfig.apiKey,
        apiSecret: cloudinaryConfig.apiSecret,
        folder: 'erp-uploads' 
    },
    
    // Loyalty Program Settings
    loyalty: {
        enabled: true,
        pointsPerDollar: 1,
        tierThresholds: {
            bronze: 0,
            silver: 1000,
            gold: 2500,
            platinum: 5000
        },
        tierBenefits: {
            bronze: ['Basic Discounts'],
            silver: ['10% Off', 'Early Access Sales'],
            gold: ['15% Off', 'Free Shipping', 'Priority Support'],
            platinum: ['20% Off', 'Free Shipping', 'VIP Support', 'Exclusive Events']
        },
        expirationDays: 365
    },
    
    // Layaway Settings
    layaway: {
        enabled: true,
        minimumDownPayment: 20, // 20% minimum down payment
        defaultTermDays: 30, // 30 days default term
        allowPartialPickup: true, // Allow partial pickup
        cancellationFee: 10, // 10% cancellation fee
        expirationDays: 90 // 90 days expiration
    },
    
    // Appointment Scheduling Settings
    appointments: {
        enabled: true,
        defaultDuration: 30, // 30 minutes
        startTime: '09:00', // 9:00 AM
        endTime: '18:00', // 6:00 PM
        interval: 15, // 15 minutes
        services: ['Repair', 'Consultation', 'Installation', 'Maintenance'],
        allowCustomerBooking: true,
        reminderEnabled: true,
        reminderTime: 24 // 24 hours before appointment
    },
    
    // Offline Mode Settings
    offline: {
        enabled: true,
        autoSync: true,
        syncInterval: 5, // 5 minutes
        maxRetryAttempts: 3,
        showOfflineIndicator: true
    },
    
    // API Settings
    api: {
        enabled: false,
        key: '',
        rateLimit: 1000
    },
    
    // Bank Reconciliation Settings
    bankReconciliation: {
        enabled: true,
        autoMatchThreshold: 95,
        requireApproval: true,
        defaultCurrency: 'USD',
        showVarianceAlerts: true,
        varianceAlertThreshold: 100
    },
    
    // Pre-Order Settings
    preOrder: {
        enabled: true,
        requireDeposit: true,
        depositPercentage: 30,
        maxPreOrderDays: 90,
        minDepositAmount: 50,
        allowPartialPayment: true,
        notifyCustomerDaysBeforeDelivery: 3,
        autoFulfillWhenStockArrives: true,
        refundDepositOnCancel: true,
        depositRefundDays: 14
    }
};



type AuthClaims = Record<string, unknown>;

const getClaimRole = (claims: AuthClaims): UserRole | null => {
    const normalizedRole = normalizeUserRole(claims.role);
    if (normalizedRole) {
        return normalizedRole;
    }

    if (claims.manager === true) {
        return 'manager';
    }

    return null;
};

const hasAdminAccessClaims = (claims: AuthClaims): boolean => {
    const role = getClaimRole(claims);
    return claims.admin === true || role === 'super-admin' || role === 'admin';
};

const isSuperAdminClaims = (claims: AuthClaims): boolean => {
    return claims.superAdmin === true || getClaimRole(claims) === 'super-admin';
};

const hasBusinessPrivilegesClaims = (claims: AuthClaims): boolean => {
    const role = getClaimRole(claims);
    return hasAdminAccessClaims(claims) || claims.owner === true || role === 'business-owner';
};

const hasStaffAccessClaims = (claims: AuthClaims): boolean => {
    const role = getClaimRole(claims);
    return claims.staff === true || hasBusinessPrivilegesClaims(claims) || role === 'manager' || role === 'staff';
};

const canAddCustomerClaims = (claims: AuthClaims, role?: UserRole | null): boolean => {
    if (hasBusinessPrivilegesClaims(claims)) {
        return true;
    }

    return role === 'super-admin' || role === 'admin' || role === 'business-owner';
};

const canManageRoleWithClaims = (claims: AuthClaims, targetRole: UserRole): boolean => {
    if (isSuperAdminClaims(claims)) {
        return true;
    }

    if (hasAdminAccessClaims(claims)) {
        return targetRole !== 'super-admin';
    }

    if (getClaimRole(claims) === 'business-owner' || claims.owner === true) {
        return targetRole === 'staff';
    }

    return false;
};

// Extend the store with Sync Setters for the App listeners
interface AppStoreWithSync extends AppStore {
    setProducts: (products: Product[]) => void;
    subscribeToPublicProducts: (callback: (products: Product[]) => void) => () => void;
    setSales: (sales: SaleTransaction[]) => void;
    setCustomers: (customers: Customer[]) => void;
    setUsers: (users: User[]) => void;
    setInventoryLogs: (inventoryLogs: InventoryLog[]) => void;
    setTasks: (tasks: Task[]) => void;
    setExpenses: (expenses: Expense[]) => void;
    setFixedAssets: (fixedAssets: FixedAsset[]) => void;
    setDepreciationEntries: (depreciationEntries: DepreciationEntry[]) => void;
    setFinancialSnapshots: (financialSnapshots: FinancialSnapshot[]) => void;
    setNotifications: (notifications: Notification[]) => void;
    setGiftCards: (giftCards: GiftCard[]) => void;
    setLayawayOrders: (layawayOrders: LayawayOrder[]) => void;
    setAppointments: (appointments: Appointment[]) => void;
    setBankAccounts: (bankAccounts: BankAccount[]) => void;
    setBankReconciliations: (bankReconciliations: BankReconciliation[]) => void;
    setPreOrders: (preOrders: PreOrder[]) => void;
    setTrainingCourses: (trainingCourses: TrainingCourse[]) => void;
    setUserTrainings: (userTrainings: UserTraining[]) => void;
    setPerformanceEvaluations: (performanceEvaluations: PerformanceEvaluation[]) => void;
    setTimeEntries: (timeEntries: TimeEntry[]) => void;
    setLeaveRequests: (leaveRequests: LeaveRequest[]) => void;
    setSkills: (skills: Skill[]) => void;
    setUserSkills: (userSkills: UserSkill[]) => void;
    setSkillAssessments: (skillAssessments: SkillAssessment[]) => void;
    subscriptions: Subscription[];
    subscriptionPayments: SubscriptionPayment[];
    addSubscription: (subscription: Omit<Subscription, 'id' | 'createdAt' | 'updatedAt'>) => void;
    updateSubscription: (id: string, updates: Partial<Subscription>) => void;
    cancelSubscription: (id: string) => void;
    processSubscriptionPayment: (payment: Omit<SubscriptionPayment, 'id' | 'date'>) => void;
    updateSubscriptionPayment: (id: string, updates: Partial<SubscriptionPayment>) => void;
    pending2FASession?: any;
    complete2FALogin: (sessionId: string, token: string) => Promise<{ success: boolean; error?: string }>;
}

export const useAppStore = create<AppStoreWithSync>((set, get) => ({    currentUser: null,
    users: [], // Start with empty users, they will be populated from Firebase
    companyInfo: defaultCompanyInfo,
    branches: [{ id: 'MAIN', name: 'Main Store', address: 'HQ' }], // Default branch
    currentBranchId: 'MAIN',
    products: [],
    productsSyncStatus: 'idle',
    productCategories: DEFAULT_PRODUCT_CATEGORIES,
    sales: [],
    customers: [],
    inventoryLogs: [],
    expenses: [],
    fixedAssets: [],
    depreciationEntries: [],
    financialSnapshots: [],
    expenseCategories: ['Rent', 'Utilities', 'Salaries', 'Supplies', 'Other'],
    tasks: [],
    historyLogs: [],
    systemLogs: [],
    printQueue: [],
    purchaseOrders: [],
    layawayOrders: [],
    giftCards: [],
    appointments: [],
    offlineTransactions: [],
    bankAccounts: [],
    bankReconciliations: [],
    warehouseLayouts: [],
    pickLists: [],
    // Marketing prompts for AI features (removed)
    marketingPrompts: {
        title: { mainInstruction: '', toneOfVoice: '', includeKeywords: '', targetAudience: '', negativeConstraints: '' },
        description: { mainInstruction: '', toneOfVoice: '', includeKeywords: '', targetAudience: '', negativeConstraints: '' },
        socialMediaPost: { mainInstruction: '', toneOfVoice: '', includeKeywords: '', targetAudience: '', negativeConstraints: '' }
    },
    appSettings: defaultSettings,
    shopeeSettings: { isConnected: false, shopId: '', partnerId: '', secretKey: '', syncPrice: false, syncStock: false, autoSync: false, categoryMapping: {}, priceRule: { operation: 'increase', type: 'percentage', value: 0 } },
    shopeeOrders: [],
    lazadaSettings: { isConnected: false, appKey: '', appSecret: '', accessToken: '', syncPrice: false, syncStock: false, autoSync: false, categoryMapping: {}, priceRule: { operation: 'increase', type: 'percentage', value: 0 } },
    lazadaOrders: [],
    metaSettings: { isConnected: false, appId: '', appSecret: '', accessToken: '', pageId: '', businessId: '', catalogId: '', pixelId: '', autoSync: false, syncStock: false },
    tikTokSettings: { isConnected: false, appKey: '', appSecret: '', accessToken: '', shopId: '', shopCipher: '', syncPrice: false, syncStock: false, autoSync: false, categoryMapping: {}, priceRule: { operation: 'increase', type: 'percentage', value: 0 } },
    tikTokOrders: [],
    platformPostStatus: {},
    platforms: ['Facebook', 'Instagram'],
    marketplaces: [
        { key: 'Shopee-Laptops', label: 'Shopee - Laptops', platform: 'Shopee', brand: 'Laptops', enabled: true, color: '#F16A25' },
        { key: 'Shopee-Parts', label: 'Shopee - Parts', platform: 'Shopee', brand: 'Parts', enabled: true, color: '#F16A25' },
        { key: 'Lazada-Laptops', label: 'Lazada - Laptops', platform: 'Lazada', brand: 'Laptops', enabled: true, color: '#0066CC' },
        { key: 'Lazada-Parts', label: 'Lazada - Parts', platform: 'Lazada', brand: 'Parts', enabled: true, color: '#0066CC' },
        { key: 'Shopee-Casterly', label: 'Shopee - Casterly', platform: 'Shopee', brand: 'Casterly', enabled: true, color: '#F16A25' },
        { key: 'Lazada-Casterly', label: 'Lazada - Casterly', platform: 'Lazada', brand: 'Casterly', enabled: true, color: '#0066CC' },
        { key: 'Tiktok-Casterly', label: 'TikTok - Casterly', platform: 'TikTok', brand: 'Casterly', enabled: true, color: '#000000' },
        { key: 'Meta-JM505', label: 'Meta - JM505', platform: 'Meta', brand: 'JM505', enabled: true, color: '#1877F2' },
        { key: 'Ebay-JM505', label: 'eBay - JM505', platform: 'eBay', brand: 'JM505', enabled: true, color: '#F2C200' },
        { key: 'Amazon-JM505', label: 'Amazon - JM505', platform: 'Amazon', brand: 'JM505', enabled: true, color: '#FF9900' },
        { key: 'Ebay-Casterly', label: 'eBay - Casterly', platform: 'eBay', brand: 'Casterly', enabled: true, color: '#F2C200' },
        { key: 'Amazon-Casterly', label: 'Amazon - Casterly', platform: 'Amazon', brand: 'Casterly', enabled: true, color: '#FF9900' },
    ],
    cart: [],
    currentCustomerId: undefined,
    // Analytics and Reporting Data
    metaAnalyticsData: [],
    metaAudienceAgeData: [],
    metaAudienceGenderData: [],
    tikTokAnalyticsData: [],
    chatMessages: [],
    processingAssignments: {},
    payrolls: [],
    preOrders: [],
    trainingCourses: [],
    performanceEvaluations: [],
    timeEntries: [],
    leaveRequests: [],
    skills: [],
    userSkills: [],
    skillAssessments: [],
    userTrainings: [],
    notifications: [],
    subscriptions: [],
    subscriptionPayments: [],
    // --- Data Sync Setters (Called by App.tsx listeners) ---
    setProducts: (products) => {
        const state = get();
        // Deduplicate products based on ID to prevent duplicates
        const uniqueProducts = products
            .filter((product, index, self) =>
                index === self.findIndex(p => p.id === product.id)
            )
            .map((product) => {
                const branchIdForStock = resolveInventoryWriteBranchId(
                    product.branchId || state.currentBranchId,
                    state.branches
                );

                return {
                    ...product,
                    variants: (product.variants || []).map((variant) => normalizeVariantStock(variant, branchIdForStock))
                };
            });
        set({ products: uniqueProducts, productsSyncStatus: 'ready' });
    },
    setProductsSyncStatus: (productsSyncStatus) => set({ productsSyncStatus }),
    setSales: (sales) => {
      const normalizeDate = (value: unknown): Date => {
        if (value instanceof Date) return Number.isNaN(value.getTime()) ? new Date() : value;
        if (value && typeof value === 'object' && 'toDate' in (value as Record<string, unknown>)) {
          const converter = (value as { toDate?: () => Date }).toDate;
          if (typeof converter === 'function') {
            const converted = converter();
            return Number.isNaN(converted.getTime()) ? new Date() : converted;
          }
        }
        if (value === null || value === undefined || value === '') return new Date();
        const parsed = new Date(String(value));
        return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
      };
      
      const normalizedSales = sales.map(sale => ({
        ...sale,
        date: normalizeDate((sale as Record<string, unknown>).date)
      }));
      set({ sales: normalizedSales });
    },
    setCustomers: (customers) => set({ customers }),
    setUsers: (users) => set({ users }),
    setInventoryLogs: (inventoryLogs) => set({ inventoryLogs }),
    setTasks: (tasks) => set({ tasks }),
    setExpenses: (expenses) => set({ expenses }),
    setFixedAssets: (fixedAssets) => set({ fixedAssets }),
    setDepreciationEntries: (depreciationEntries) => set({ depreciationEntries }),
    setFinancialSnapshots: (financialSnapshots) => set({ financialSnapshots }),
    setNotifications: (notifications) => set({ notifications }),
    setGiftCards: (giftCards) => set({ giftCards }),
    setLayawayOrders: (layawayOrders) => set({ layawayOrders }),
    setAppointments: (appointments) => set({ appointments }),
    setBankAccounts: (bankAccounts) => set({ bankAccounts }),
    setBankReconciliations: (bankReconciliations) => set({ bankReconciliations }),
    setPreOrders: (preOrders) => set({ preOrders }),
    setTrainingCourses: (trainingCourses) => set({ trainingCourses }),
    setUserTrainings: (userTrainings) => set({ userTrainings }),
    setPerformanceEvaluations: (performanceEvaluations) => set({ performanceEvaluations }),
    setTimeEntries: (timeEntries) => set({ timeEntries }),
    setLeaveRequests: (leaveRequests) => set({ leaveRequests }),
    setSkills: (skills) => set({ skills }),
    setUserSkills: (userSkills) => set({ userSkills }),
    setSkillAssessments: (skillAssessments) => set({ skillAssessments }),
    setSystemLogs: (systemLogs) => set({ systemLogs }),
    setHistoryLogs: (historyLogs) => set({ historyLogs }),
    
    // Analytics and Reporting Data Setters
    setMetaAnalyticsData: (data) => set({ metaAnalyticsData: data }),
    setMetaAudienceData: (data) => set({ metaAudienceData: data }),
    setTikTokAnalyticsData: (data) => set({ tikTokAnalyticsData: data }),
    setChatMessages: (messages) => set({ chatMessages: messages }),
    setPayrolls: (payrolls) => set({ payrolls }),
    setMarketplaces: (marketplaces) => set({ marketplaces }),
        
    // --- Authentication ---
    setCurrentUser: (userId) => {
        // Find the user in the users array
        const user = get().users.find(u => u.id === userId);
        
        if (user) {
            set({ currentUser: user });
        }
    },
    
    // Ensure super admins exist in Firebase
    ensureSuperAdmins: async () => {
        try {
            // This function can be used to ensure super admins exist in the system
            // Implementation will depend on how super admins are created
        } catch (error) {
            console.error('Error ensuring super admins exist:', error);
        }
    },
    
    // Function to check if current user has admin privileges
    hasAdminPrivileges: async (): Promise<boolean> => {
        try {
            if (!auth.currentUser) {
                console.log('No user is currently signed in');
                return false;
            }
            
            // Get the current token to check claims
            const idTokenResult = await auth.currentUser.getIdTokenResult();
            
            const claims = idTokenResult.claims as AuthClaims;
            const isAdmin = hasAdminAccessClaims(claims);
            const isOwner = claims.owner === true || getClaimRole(claims) === 'business-owner';
            const isStaff = hasStaffAccessClaims(claims);
            
            console.log('Current user claims:', {
                admin: isAdmin,
                owner: isOwner,
                staff: isStaff,
                allClaims: claims
            });
            
            return isAdmin;
        } catch (error) {
            console.error('Error checking admin privileges:', error);
            return false;
        }
    },
    
    // Diagnostic function to check Firebase connection
    checkFirebaseConnection: () => {
        console.log('=== Firebase Connection Diagnostics ===');
        console.log('Auth object:', auth);
        console.log('DB object:', db);
        console.log('Auth current user:', auth?.currentUser);
        console.log('DB type:', typeof db);
        console.log('DB collection method:', typeof db?.collection);
        console.log('========================================');
        
        return {
            authInitialized: !!auth,
            dbInitialized: !!db && typeof db === 'object',
            userSignedIn: !!auth?.currentUser,
            collectionAvailable: typeof db === 'object' && db !== null
        };
    },
    
    // Function to manually refresh the user's authentication token to get latest claims
    refreshAuthToken: async () => {
        try {
            if (auth.currentUser) {
                // Force refresh the ID token to get latest custom claims
                const token = await auth.currentUser.getIdToken(true);
                console.log('Authentication token refreshed');
                
                // Update the current user in the store with the new token information
                const userId = auth.currentUser.uid;
                const user = get().users.find(u => u.id === userId);
                
                if (user) {
                    set({ currentUser: user });
                    console.log('Current user updated in store after token refresh');
                }
                
                // Verify the updated claims
                const decodedToken = await auth.currentUser.getIdTokenResult();
                console.log('Updated user claims:', decodedToken.claims);
                
                return decodedToken.claims;
            }
        } catch (error) {
            console.error('Error refreshing auth token:', error);
            throw error;
        }
    },
    
    // Function to manually refresh the user list from Firestore
    refreshUsers: async () => {
        try {
            if (db) {
                const usersSnapshot = await getDocs(collection(db, 'users'));
                const freshUsers: User[] = [];
                usersSnapshot.forEach((doc) => {
                    const userData = { ...doc.data(), id: doc.id } as User;
                    // Only add users that are not marked as deleted
                    if ((userData as any).status !== 'Deleted') {
                        freshUsers.push(userData);
                    }
                });
                
                set({ users: freshUsers });
                console.log(`Refreshed users list: ${freshUsers.length} active users loaded`);
                
                return freshUsers;
            }
            return [];
        } catch (error) {
            console.error('Error refreshing users:', error);
            throw error;
        }
    },
    login: async (username, password) => {
        try {
            // First, try to sign in with Firebase Authentication
            let userCredential;
            try {
                // Try with username first, then try with email
                userCredential = await signInWithEmailAndPassword(auth, username, password);
            } catch (authError: any) {
                // If username failed, try with email format
                if (authError.code === 'auth/user-not-found') {
                    // Try with various email formats for backward compatibility
                    // First try with @jm505.com domain
                    try {
                        userCredential = await signInWithEmailAndPassword(auth, username.includes('@') ? username : `${username}@jm505.com`, password);
                    } catch (emailError: any) {
                        if (emailError.code === 'auth/user-not-found') {
                            // Try with @jm505.io domain
                            userCredential = await signInWithEmailAndPassword(auth, username.includes('@') ? username : `${username}@jm505.io`, password);
                        } else {
                            throw emailError;
                        }
                    }
                } else {
                    throw authError; // Re-throw if it's a different error
                }
            }
            
            // Get the authenticated user's UID
            const userId = userCredential.user.uid;

            try {
                const tokenResult = await userCredential.user.getIdTokenResult();
                const claims = (tokenResult.claims || {}) as Record<string, unknown>;
                let userData: (Partial<User> & { twoFactorSetup?: { enabled?: boolean } }) | undefined;
                let twoFactorEnabled: boolean | undefined;

                if (typeof claims.twoFactorEnabled === 'boolean') {
                    twoFactorEnabled = claims.twoFactorEnabled;
                } else {
                    const userDoc = await getDoc(doc(db, 'users', userId));
                    userData = userDoc.exists() ? userDoc.data() as Partial<User> & { twoFactorSetup?: { enabled?: boolean } } : undefined;
                    twoFactorEnabled =
                        userData?.twoFactorEnabled === true ||
                        userData?.twoFactorSetup?.enabled === true;
                }

                if (twoFactorEnabled) {
                    const create2FALoginSession = await getCallableFunction('create2FALoginSession');
                    const sessionResult: any = await create2FALoginSession({
                        userId: userId
                    });

                    if (!userData) {
                        const userDoc = await getDoc(doc(db, 'users', userId));
                        userData = userDoc.exists() ? userDoc.data() as Partial<User> & { twoFactorSetup?: { enabled?: boolean } } : undefined;
                    }

                    const pendingUser: User = {
                        id: userId,
                        name: userData?.name || userCredential.user.displayName || username,
                        username: userData?.username || (username.includes('@') ? username.split('@')[0] : username),
                        email: userData?.email || userCredential.user.email || (username.includes('@') ? username : undefined),
                        role: userData?.role || 'staff',
                        branchId: userData?.branchId,
                        branchIds: userData?.branchIds,
                        branchScopeType: userData?.branchScopeType
                    };

                    // Store session info in the app state for 2FA verification
                    // DO NOT set currentUser - let ERPWrapper handle user profile loading
                    set({ 
                        pending2FASession: sessionResult.data
                    });
                    
                    // Return a special value to indicate 2FA is required
                    return { requires2FA: true, user: pendingUser, sessionId: sessionResult.data.sessionId, success: true };
                }

                const claimRole = getClaimRole(claims as AuthClaims);
                const provisionalUser: User = {
                    id: userId,
                    name: userData?.name || userCredential.user.displayName || username,
                    username: userData?.username || (username.includes('@') ? username.split('@')[0] : username),
                    email: userData?.email || userCredential.user.email || (username.includes('@') ? username : undefined),
                    role: userData?.role || claimRole || 'staff',
                    branchId: userData?.branchId || (typeof claims.branchId === 'string' ? claims.branchId : undefined),
                    branchIds: userData?.branchIds || (Array.isArray(claims.branchIds) ? claims.branchIds.filter((value): value is string => typeof value === 'string') : undefined),
                    branchScopeType: userData?.branchScopeType || (claims.branchScopeType === 'global' || claims.branchScopeType === 'branch' ? claims.branchScopeType : undefined)
                };

                set({
                    currentUser: provisionalUser,
                    currentBranchId: getStartupBranchIdForUser(provisionalUser)
                });
            } catch (sessionError) {
                console.error('Error checking 2FA requirement during login:', sessionError);
                // If there's an error checking 2FA status, continue with normal login
            }
            
            // Let the auth listener own user hydration and ERP bootstrap so the login button
            // is not blocked on extra Firestore reads or product prefetch work.
            console.log('Firebase Auth successful, deferring profile hydration to auth bootstrap');
            return { success: true, user: get().currentUser ?? null };
        } catch (error: any) {
            console.error("Login failed", error);
            // Provide more specific error messages
            if (error.code === 'auth/invalid-credential') {
                console.error('Invalid credentials - check username/email and password');
            } else if (error.code === 'auth/user-not-found') {
                console.error('User not found in Firebase Authentication');
            } else if (error.code === 'auth/wrong-password') {
                console.error('Incorrect password');
            } else if (error.code === 'auth/too-many-requests') {
                console.error('Too many failed login attempts - account temporarily locked');
            }
            return { success: false, error: error.message || "Login failed" };
        }
    },
    
    // Function to complete 2FA verification
    complete2FALogin: async (sessionId: string, token: string) => {
        try {
            const verify2FAToken = await getCallableFunction('verify2FAToken');
            
            const result: any = await verify2FAToken({
                sessionId,
                token
            });
            
            if (result.data.success) {
                // Use the returned auth token to sign in
                // This token contains the proper claims for the user
                await auth.signInWithCustomToken(result.data.authToken);
                
                // Now get the user's info to set as current user
                const userId = auth.currentUser?.uid;
                if (userId) {
                    // Find the user in the local store
                    const user = get().users.find(u => u.id === userId);
                    
                    if (user) {
                        set({ currentUser: user });
                        
                        // Force refresh the authentication token to ensure latest claims are loaded
                        try {
                            await auth.currentUser?.getIdToken(true); // Force refresh token to get latest claims
                            console.log('Authentication token refreshed with latest claims after 2FA');
                        } catch (refreshError) {
                            console.error('Error refreshing auth token after 2FA:', refreshError);
                        }
                        
                        // Clear pending 2FA session
                        set({ pending2FASession: undefined });
                        
                        return { success: true };
                    } else {
                        // User exists in Firebase Auth but not in local store
                        // We'll fetch the user from Firestore directly
                        try {
                            const userDoc = await getDoc(doc(db, 'users', userId));
                            if (userDoc.exists) {
                                const userData = userDoc.data();
                                const fullUser = {
                                    id: userId,
                                    ...userData
                                } as User;
                                
                                // Update the store with this user and set as current user
                                const currentUsers = get().users;
                                set({ 
                                    users: [...currentUsers, fullUser],
                                    currentUser: fullUser 
                                });
                                
                                // Clear pending 2FA session
                                set({ pending2FASession: undefined });
                                
                                return { success: true };
                            }
                        } catch (fetchError) {
                            console.error('Error fetching user from Firestore after 2FA:', fetchError);
                        }
                    }
                }
            } else {
                return { success: false, error: result.data.error };
            }
            
            return { success: false, error: '2FA verification failed' };
        } catch (error: any) {
            console.error("2FA verification failed", error);
            return { success: false, error: error.message };
        }
    },

    logout: async () => {
        try {
            if (auth && typeof auth.signOut === 'function') {
                await auth.signOut();
            }
        } catch(e) {
            console.error("Firebase signout failed:", e);
        }
        set({ currentUser: null, cart: [], productsSyncStatus: 'idle', products: [] });
    },

    // --- Branch & Settings ---
    setCurrentBranch: (id) => set({ currentBranchId: id }),
    updateAppSettings: async (section, settings) => {
        const actions = await loadSettingsAdminActions();
        return actions.updateAppSettings({ set, get }, section, settings);
    },
// Load app settings from Firestore
    loadAppSettings: async () => {
        const actions = await loadSettingsAdminActions();
        return actions.loadAppSettings({ set, get });
    },
    subscribeToAppSettings: () => {
        if (!db) return () => {};

        const unsubscribe = onSnapshot(doc(db, 'settings', 'appSettings'), (snapshot) => {
            if (!snapshot.exists()) {
                return;
            }

            const data = snapshot.data();
            set((state) => ({
                appSettings: {
                    ...state.appSettings,
                    ...data
                }
            }));
        }, (error) => {
            console.error('Error subscribing to app settings:', error);
        });

        return unsubscribe;
    },
    updateVozzSettings: async (settings) => {
        const actions = await loadSettingsAdminActions();
        return actions.updateVozzSettings({ set, get }, settings);
    },
    // Load company info from Firestore
    loadCompanyInfo: async () => {
        const actions = await loadSettingsAdminActions();
        return actions.loadCompanyInfo({ set, get });
    },
    subscribeToCompanyInfo: () => {
        if (!db) return () => {};

        const unsubscribe = onSnapshot(doc(db, 'settings', 'company'), (snapshot) => {
            if (!snapshot.exists()) {
                return;
            }

            set({ companyInfo: snapshot.data() as CompanyInfo });
        }, (error) => {
            console.error('Error subscribing to company info:', error);
        });

        return unsubscribe;
    },
    // Subscribe to branches from Firestore
    subscribeToBranches: () => {
        if (!db) return () => {};
        
        const unsubscribe = onSnapshot(collection(db, 'branches'), (snapshot) => {
            const branchesList: Branch[] = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            })) as Branch[];
            
            // Check if MAIN branch exists in Firestore
            const mainBranch = branchesList.find(b => b.id === 'MAIN');
            
            if (mainBranch) {
                // Use MAIN from Firestore, filter it out from other branches
                const otherBranches = branchesList.filter(b => b.id !== 'MAIN');
                set({ branches: [mainBranch, ...otherBranches] });
            } else {
                // No MAIN in Firestore yet - use default (will be created by initializeMainBranch)
                const defaultBranch = { id: 'MAIN', name: 'Main Store', address: 'HQ', phone: '', email: '', isActive: true };
                set({ branches: [defaultBranch, ...branchesList] });
            }
            console.log('Branches loaded from Firestore:', branchesList.length);
        }, (error) => {
            console.error('Error loading branches:', error);
        });
        
        return unsubscribe;
    },
    // Initialize MAIN branch in Firestore if it doesn't exist
    initializeMainBranch: async () => {
        const actions = await loadSettingsAdminActions();
        return actions.initializeMainBranch();
    },

    // Update company info
    updateCompanyInfo: async (info) => {
        const actions = await loadSettingsAdminActions();
        return actions.updateCompanyInfo({ set, get }, info);
    },
    updateSocialLinks: async (links) => {
        const actions = await loadSettingsAdminActions();
        return actions.updateSocialLinks({ set, get }, links);
    },
    addBranch: async (branch) => {
        const actions = await loadSettingsAdminActions();
        return actions.addBranch({ set, get }, branch);
    },
    updateBranch: async (branch) => {
        const actions = await loadSettingsAdminActions();
        return actions.updateBranch({ set, get }, branch);
    },
    deleteBranch: async (id) => {
        const actions = await loadSettingsAdminActions();
        return actions.deleteBranch({ set, get }, id);
    },

     // --- Products ---
     addProduct: async (product) => {
        const tempId = `PROD-${Date.now()}${Math.floor(Math.random() * 1000)}`;

        try {
            console.log('Attempting to add product:', product);
            console.log('Firebase DB object:', db);
            console.log('DB type:', typeof db);
            
            // Ensure variants have proper quantities and initialize branch stock
            const storeState = get();
            const writeBranchId = resolveInventoryWriteBranchId(storeState.currentBranchId, storeState.branches);
            const productWithDefaults = {
                ...product,
                variants: product.variants?.map((variant) => normalizeVariantStock(variant, writeBranchId)) || []
            };
            
            if (!db) {
                console.error('Firebase DB is not initialized!');
                throw new Error('Firebase database not initialized');
            }

            await ensureCustomerIdsExist([productWithDefaults.customerId]);
            
            // Ensure the user's authentication token is fresh to have latest custom claims
            if (auth.currentUser) {
                try {
                    await auth.currentUser.getIdToken(true); // Force refresh token to get latest claims
                    console.log('Authentication token refreshed with latest claims before adding product');
                } catch (refreshError) {
                    console.error('Error refreshing auth token before adding product:', refreshError);
                }
                
                // Check if the user has the required staff permissions
                const tokenResult = await auth.currentUser.getIdTokenResult();
                const hasStaffPermissions = hasStaffAccessClaims(tokenResult.claims as AuthClaims);
                
                if (!hasStaffPermissions) {
                    throw new Error('Insufficient permissions to add products. User must have an internal staff role.');
                }
            } else {
                throw new Error('User not authenticated. Please log in first.');
            }
            
            // Clean the product data to remove undefined values before sending to Firestore
            const cleanedProduct = JSON.parse(JSON.stringify({
                ...productWithDefaults,  // Use the corrected product with proper defaults
                id: tempId,
                branchId: get().currentBranchId,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
                isNewlyAdded: true
            }));
            
            // Verify the user has the required fields before attempting to add to Firestore
            // If product doesn't have a main SKU, use the first variant's SKU or generate one
            if (!cleanedProduct.name || !cleanedProduct.category) {
                throw new Error('Product must have name and category fields');
            }
            
            // If no main SKU exists, try to use the first variant's SKU or generate one
            if (!cleanedProduct.sku && cleanedProduct.variants && cleanedProduct.variants.length > 0) {
                cleanedProduct.sku = cleanedProduct.variants[0].sku || '';
            }
            
            // If still no SKU, generate one from product data
            if (!cleanedProduct.sku) {
                const brand = cleanedProduct.brand || '';
                const model = cleanedProduct.model || '';
                const category = cleanedProduct.category || '';
                cleanedProduct.sku = `${(brand || '').substring(0, 3).toUpperCase()}-${(model || '').substring(0, 5).toUpperCase()}-${(category || '').substring(0, 3).toUpperCase()}`;
            }
            
            // Final validation
            if (!cleanedProduct.sku) {
                throw new Error('Product must have a SKU field');
            }
            
            // Create document reference and use write batch for atomic operation
            const docRef = doc(collection(db, 'products'));
            
            const normalizedProductForWrite = {
                ...cleanedProduct,
                variants: (cleanedProduct.variants || []).map((variant: ProductVariant) => ({
                    ...variant,
                    productId: docRef.id
                })),
                live: shouldForceProductOffline(cleanedProduct.variants || [])
                    ? false
                    : Boolean(cleanedProduct.live)
            };

            const batch = writeBatch(db);
            batch.set(docRef, normalizedProductForWrite);
            
            // Create initial inventory logs for new product variants
            const currentStoreState = get();
            const storeCurrentUser = currentStoreState.currentUser;
            const storeBranches = currentStoreState.branches;
            
            if (storeCurrentUser) {
                for (const variant of normalizedProductForWrite.variants) {
                    const initialLog = {
                        id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                        productId: docRef.id,
                        variantId: variant.id || '',
                        productName: normalizedProductForWrite.name,
                        variantName: variant.name,
                        branchId: currentStoreState.currentBranchId,
                        branchName: storeBranches.find(b => b.id === currentStoreState.currentBranchId)?.name || 'Main',
                        type: 'Initial Creation',
                        quantityChange: variant.quantity || 0,  // Use the actual variant quantity
                        notes: `Product created with initial stock of ${variant.quantity || 0}`,
                        date: serverTimestamp(),
                        user: storeCurrentUser.name
                    };
                    const logDocRef = doc(collection(db, 'inventoryLogs'));
                    batch.set(logDocRef, initialLog);
                }
            }
            
            await batch.commit();
            
            console.log('Product added successfully with ID:', docRef.id);

            // Only update local state after successful Firestore write
            // Check if product with this ID already exists to prevent duplicates
            set((state) => {
                const existingProductIndex = state.products.findIndex(p => p.id === docRef.id);
                let newProducts;
                
                if (existingProductIndex === -1) {
                    // Product doesn't exist, add it
                    newProducts = [...state.products, {
                        ...productWithDefaults,  // Use corrected product data
                        variants: productWithDefaults.variants?.map((variant) => ({
                            ...variant,
                            productId: docRef.id
                        })) || [],
                        live: normalizedProductForWrite.live,
                        id: docRef.id,
                        createdAt: new Date(),
                        updatedAt: new Date(),
                        isNewlyAdded: true
                    }];
                } else {
                    // Product already exists, update it instead of duplicating
                    newProducts = state.products.map(p => 
                        p.id === docRef.id ? {
                            ...p,
                            ...productWithDefaults,
                            variants: productWithDefaults.variants?.map((variant) => ({
                                ...variant,
                                productId: docRef.id
                            })) || [],
                            live: normalizedProductForWrite.live,
                            id: docRef.id,
                            isNewlyAdded: true
                        } : p
                    );
                }
                
                return { products: newProducts };
            });
        } catch (e) {
            console.error("Error adding product:", e);
            console.error("Full error details:", {
                message: e.message,
                code: e.code,
                name: e.name,
                stack: e.stack
            });
            throw e;
        }
    },
    
     // Single product update
     updateProduct: async (product) => {
        // Update in Firestore first
        try {
            if (db) {
                const docRef = doc(db, 'products', product.id);
                
                // Ensure variants have proper branch-specific stock values
                const storeState = get();
                const writeBranchId = resolveInventoryWriteBranchId(storeState.currentBranchId, storeState.branches);
                const productWithDefaults = {
                    ...product,
                    variants: product.variants?.map((variant) => ({
                        ...normalizeVariantStock(variant, writeBranchId),
                        productId: product.id
                    })) || []
                };

                if (shouldForceProductOffline(productWithDefaults.variants || [])) {
                    productWithDefaults.live = false;
                }
                
                const { id, ...data } = productWithDefaults;
                
                console.log('=== UPDATE PRODUCT DEBUG ===');
                console.log('Original product data:', product);
                console.log('Data to be cleaned:', data);
                console.log('Live property value:', product.live);
                console.log('Live property type:', typeof product.live);
                
                // Clean the product data to remove undefined values before sending to Firestore
                const cleanedData = JSON.parse(JSON.stringify(data));
                
                console.log('Cleaned data:', cleanedData);
                console.log('Cleaned live property:', cleanedData.live);
                console.log('Cleaned live property type:', typeof cleanedData.live);
                
                await updateDoc(docRef, cleanedData);

                // Only update local state after successful Firestore write
                // The sync to publicProducts will be handled by the Firebase function
                set((state) => ({
                    products: state.products.map(p =>
                        p.id === product.id ? { ...p, ...productWithDefaults } : p
                    )
                }));
                
                console.log('Product updated successfully in Firestore');
                console.log('=======================');
            }
        } catch (e) {
            console.error("Error updating product:", e);
            throw e;
        }
    },

    // Bulk update products
    updateProducts: async (ids, updates) => {
        // Optimistically update local state
        set((state) => ({
            products: state.products.map(p =>
                ids.includes(p.id) ? { ...p, ...updates } : p
            )
        }));

        // Update in Firestore
        if (db) {
            const batch = writeBatch(db);
            ids.forEach(id => {
                const docRef = doc(db, 'products', id);
                batch.update(docRef, updates);
            });
            await batch.commit();
        }
    },

    // Toggle product live status
    toggleProductLiveStatus: async (productId: string) => {
        try {
            // Get the current product
            const product = get().products.find(p => p.id === productId);
            if (!product) {
                console.error('Product not found for live status toggle:', productId);
                return;
            }
            
            // Toggle the live status
            const updatedProduct = { ...product, live: !product.live };
            
            console.log('=== TOGGLE PRODUCT LIVE STATUS DEBUG ===');
            console.log('Toggling live status for product:', productId);
            console.log('Previous live status:', product.live);
            console.log('New live status:', updatedProduct.live);
            console.log('=======================');
            
            // Update the product (this will trigger the sync to publicProducts)
            await get().updateProduct(updatedProduct);
        } catch (e) {
            console.error("Error toggling product live status:", e);
            throw e;
        }
    },
    
    // Function to manually sync all live products to public collection
    syncAllLiveProductsToPublic: async () => {
        try {
            console.log('=== MANUAL SYNC ALL LIVE PRODUCTS TO PUBLIC START ===');
            
            const products = get().products;
            console.log(`Found ${products.length} products in store to sync`);
            
            let syncedCount = 0;
            let removedCount = 0;
            
            for (const product of products) {
                console.log(`Processing product ${product.id}: name=${product.name}, live=${product.live}, liveType=${typeof product.live}`);
                
                if (product.live === true) {
                    // Add live product to public collection
                    if (db) {
                        const publicDocRef = doc(db, 'publicProducts', product.id);
                        // Create a copy without the id field since id comes from the document reference
                        const { id, ...productData } = product;
                        await setDoc(publicDocRef, productData);
                        syncedCount++;
                        console.log(`Synced live product to public: ${product.id}`);
                    }
                } else {
                    // Remove non-live product from public collection
                    if (db) {
                        const publicDocRef = doc(db, 'publicProducts', product.id);
                        await deleteDoc(publicDocRef);
                        removedCount++;
                        console.log(`Removed non-live product from public: ${product.id}`);
                    }
                }
            }
            
            console.log(`Manual sync completed: ${syncedCount} products added to public, ${removedCount} products removed from public`);
            console.log('=== MANUAL SYNC ALL LIVE PRODUCTS TO PUBLIC END ===');
            
            return { synced: syncedCount, removed: removedCount };
        } catch (e) {
            console.error("Error manually syncing live products to public:", e);
            throw e;
        }
    },

    // Function to force refresh public products subscription
    refreshPublicProducts: async () => {
        try {
            console.log('=== REFRESHING PUBLIC PRODUCTS ===');
            const store = get();
            const callback = (products: Product[]) => {
                // Update the store with fresh public products
                console.log(`Received ${products.length} public products from refresh`);
            };
            // Call the subscription function to get fresh data
            const unsubscribe = store.subscribeToPublicProducts(callback);
            console.log('Public products subscription refreshed');
            // Return the unsubscribe function in case caller wants to clean it up
            return unsubscribe;
        } catch (e) {
            console.error('Error refreshing public products:', e);
            throw e;
        }
    },

     // Delete products
     deleteProducts: async (ids) => {
        // Delete from Firestore first
        if (db) {
            try {
                const batch = writeBatch(db);
                ids.forEach(id => {
                    const docRef = doc(db, 'products', id);
                    batch.delete(docRef);
                });
                await batch.commit();

                // Only update local state after successful Firestore batch delete
                set((state) => ({
                    products: state.products.filter(p => !ids.includes(p.id))
                }));
            } catch (e) {
                console.error("Error deleting products:", e);
                throw e;
            }
        }
    },
    
    // Function to mark products as no longer newly added
    markProductAsConfigured: async (productId) => {        try {
            const productToUpdate = get().products.find(p => p.id === productId);
            if (!productToUpdate) return;
            
            const updatedProduct = { ...productToUpdate, isNewlyAdded: false };
            
            if (db) {
                const docRef = doc(db, 'products', productId);
                await updateDoc(docRef, { isNewlyAdded: false });
                set(state => ({ products: state.products.map(p => p.id === productId ? updatedProduct : p) }));
            }
        } catch (e) { 
            console.error("Error marking product as configured:", e); 
        }
    },
    importProducts: async (newProducts) => {
        const makeId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
        const stripUndefined = (value: any): any => {
            if (value === undefined) return undefined;
            if (value instanceof Date) return value;
            if (Array.isArray(value)) return value.map(stripUndefined);
            if (value && typeof value === 'object') {
                const out: any = {};
                Object.entries(value).forEach(([k, v]) => {
                    if (v === undefined) return;
                    out[k] = stripUndefined(v);
                });
                return out;
            }
            return value;
        };

        const storeState = get();
        const writeBranchId = resolveInventoryWriteBranchId(storeState.currentBranchId, storeState.branches);

        const normalizedProducts = (newProducts || []).map((p) => {
            const productId = p?.id || makeId('P');
            const variants = (p?.variants?.length ? p.variants : [{
                id: makeId('V'),
                productId,
                name: 'Default',
                costPrice: 0,
                salePrice: 0,
                wholesalePrice: 0,
                quantity: 0
            }]).map((v) => {
                const variantId = v?.id || makeId('V');
                return normalizeVariantStock({
                    ...v,
                    id: variantId,
                    productId,
                    costPrice: Number.isFinite(Number(v?.costPrice)) ? Number(v.costPrice) : 0,
                    salePrice: Number.isFinite(Number(v?.salePrice)) ? Number(v.salePrice) : 0,
                    wholesalePrice: Number.isFinite(Number(v?.wholesalePrice)) ? Number(v.wholesalePrice) : 0,
                    ecommercePrice: v?.ecommercePrice !== undefined && Number.isFinite(Number(v.ecommercePrice)) ? Number(v.ecommercePrice) : undefined
                }, writeBranchId);
            });

            const normalizedProduct = {
                ...p,
                id: productId,
                variants,
                salesType: getDefaultProductSalesType(variants, p?.salesType),
                images: Array.isArray(p?.images) ? p.images : [],
                createdAt: p?.createdAt ?? new Date(),
                updatedAt: new Date(),
                branchId: writeBranchId
            };

            ensureProductSku(normalizedProduct);
            return normalizedProduct;
        });

        await ensureCustomerIdsExist(normalizedProducts.map(p => p.customerId));

        const previousProducts = get().products;

        // Optimistically update local state, but prevent duplicates
        set((state) => {
            const next = [...state.products];
            normalizedProducts.forEach((product) => {
                const existingIndex = next.findIndex((existing) => existing.id === product.id);
                if (existingIndex === -1) {
                    next.push(product);
                } else {
                    const existingProduct = next[existingIndex];
                    next[existingIndex] = {
                        ...existingProduct,
                        ...product,
                        // Bulk spreadsheet updates should not wipe Cloudinary images when the images column is blank.
                        images: product.images.length > 0 ? product.images : existingProduct.images
                    };
                }
            });
            return { products: next };
        });

        // Save to Firestore (use product.id as the document id)
        try {
            if (db) {
                const chunkSize = 450;
                for (let i = 0; i < normalizedProducts.length; i += chunkSize) {
                    const batch = writeBatch(db);
                    normalizedProducts.slice(i, i + chunkSize).forEach((p) => {
                        const existingProduct = previousProducts.find((existing) => existing.id === p.id);
                        const cleaned = stripUndefined({
                            ...p,
                            images: p.images.length > 0 ? p.images : existingProduct?.images || p.images
                        });
                        const ref = doc(db, 'products', p.id);
                        batch.set(ref, cleaned, { merge: true });
                    });
                    await batch.commit();
                }
            }
        } catch (error: any) {
            // Keep local state aligned with Firestore when the write fails.
            set({ products: previousProducts });

            if (error?.code === 'permission-denied') {
                throw new Error('Import failed: your account does not have permission to create products in Firestore. Please ask an admin to verify your role/claims and the users record for this account.');
            }

            throw error;
        }
    },
    addProductCategory: (category) => set((state) => ({ productCategories: [...state.productCategories, category] })),
    deleteProductCategory: (category) => set((state) => ({ productCategories: state.productCategories.filter(c => c !== category) })),
    updateProductMarketingContent: async (productId, content) => {
        if (db) {
            const docRef = doc(db, 'products', productId);
            
            // Clean the content data to remove undefined values before sending to Firestore
            const cleanedContent = JSON.parse(JSON.stringify({ marketingContent: content }));
            
            await updateDoc(docRef, cleanedContent);
        }
    },

    // --- Inventory Logs ---
    addInventoryLog: async (log) => {
        if (db) {
            // Clean the log data to remove undefined values before sending to Firestore
            const cleanedLog = JSON.parse(JSON.stringify({
                ...log,
                date: Timestamp.fromDate(new Date())
            }));
            
            await addDoc(collection(db, 'inventoryLogs'), cleanedLog);
        }
    },
    
    // --- History Logs ---
    addHistoryLog: async (log) => {
        const state = get();
        const now = new Date();
        const currentUser = state.currentUser;
        const normalizedRoleMap: Record<string, 'Staff' | 'Business Owner' | 'Admin' | 'Super Admin'> = {
            staff: 'Staff',
            'business-owner': 'Business Owner',
            admin: 'Admin',
            'super-admin': 'Super Admin'
        };

        const optimisticLog: HistoryLog = {
            id: `HL-${Date.now()}${Math.floor(Math.random() * 1000)}`,
            branchId: log.branchId || state.currentBranchId,
            source: log.source || 'Manual',
            performedBy: log.performedBy || (currentUser ? {
                userId: currentUser.id,
                role: normalizedRoleMap[currentUser.role] || 'Staff'
            } : undefined),
            ...log,
            timestamp: now,
            date: now
        };

        set((storeState) => ({ historyLogs: [optimisticLog, ...storeState.historyLogs] }));

        if (!db) {
            return;
        }

        try {
            const payload = JSON.parse(JSON.stringify({
                ...optimisticLog,
                id: undefined,
                timestamp: Timestamp.fromDate(now),
                date: Timestamp.fromDate(now)
            }));

            await addDoc(collection(db, 'history'), payload);
        } catch (error) {
            console.error('Error persisting history log:', error);
            set((storeState) => ({
                historyLogs: storeState.historyLogs.filter((entry) => entry.id !== optimisticLog.id)
            }));
            throw error;
        }
    },

    // --- POS Cart ---
    addToCart: (variant: ProductVariant, productName: string) => set((state) => {
        const cartItemId = variant.id;
        const existing = state.cart.find(i => i.id === cartItemId);
        if (existing) {
            if (existing.selectedItemIds && existing.selectedItemIds.length > 0) {
                return state;
            }
            return { cart: state.cart.map(i => i.id === cartItemId ? { ...i, cartQuantity: i.cartQuantity + 1 } : i) };
        }
        return {
            cart: [
                ...state.cart,
                {
                    ...variant,
                    variantId: (variant as CartItem).variantId || variant.id,
                    cartQuantity: 1,
                    productName
                } as CartItem
            ]
        };
    }),
    removeFromCart: (itemId) => set((state) => ({ cart: state.cart.filter(i => i.id !== itemId) })),
    updateCartQuantity: (itemId, quantity) => set((state) => quantity <= 0 ? { cart: state.cart.filter(i => i.id !== itemId) } : { cart: state.cart.map(i => i.id === itemId ? { ...i, cartQuantity: quantity } : i) }),
    updateCartItemPrice: (itemId, price) => set((state) => ({ cart: state.cart.map(i => i.id === itemId ? { ...i, salePrice: price } : i) })),
    clearCart: () => set({ cart: [] }),
    setPosCustomer: (customerId) => set({ currentCustomerId: customerId }),

    // --- Sales Processing ---
    processSale: (cart, type, discount, paymentMethod, notes, customerId, staffId, channel, fulfillmentStatus, splitPayments, tip, originalSaleId) => {
        console.log('💰 processSale called with:', { 
            cartLength: cart.length, 
            type, 
            discount, 
            paymentMethod, 
            customerId, 
            staffId,
            channel,
            fulfillmentStatus
        });
        
        const signMultiplier = type === 'Return' ? -1 : 1;
        const rawSubtotal = Math.round(cart.reduce((sum, item) => sum + item.salePrice * item.cartQuantity, 0) * 100) / 100;
        const rawTotal = discount.type === 'percentage'
            ? Math.round(rawSubtotal * (1 - discount.value / 100) * 100) / 100
            : Math.round((rawSubtotal - discount.value) * 100) / 100;
        const subtotal = rawSubtotal * signMultiplier;
        const total = rawTotal * signMultiplier;
        const tax = 0;
        const totalCost = Math.round(cart.reduce((sum, item) => sum + (item.costPrice || 0) * item.cartQuantity, 0) * 100) / 100 * signMultiplier;
        const saleBranchId = resolveInventoryWriteBranchId(get().currentBranchId, get().branches);
        
        // Generate sale ID before async operation to avoid "pending" issue
        const saleId = generateSaleId();
        
        // Optimistic object for UI immediate return
        const newSaleObj: any = {
            id: saleId,
            date: new Date(),
            type,
            originalSaleId: originalSaleId || null,
            items: cart,
            totalAmount: total,
            subtotal,
            tax,
            discount,
            paymentMethod,
            splitPayments,
            tip,
            customerId: customerId || null,  // Ensure customerId is null when undefined
            customerName: customerId ? get().customers.find(c => c.id === customerId)?.name : null,
            customerEmail: customerId ? get().customers.find(c => c.id === customerId)?.email || null : null,
            staffId: staffId || '',
            staffName: get().users.find(u => u.id === staffId)?.name || 'Staff',
            branchId: saleBranchId,
            notes,
            channel: channel || 'POS',
            fulfillmentStatus: fulfillmentStatus || 'Delivered',
            totalCost,
            profit: Math.round((total - totalCost) * 100) / 100,
            // For credit sales, track debt amounts (use null instead of undefined for Firestore compatibility)
            debtAmount: type === 'Credit' ? total : null,
            debtPaidAmount: type === 'Credit' ? 0 : null
        };

        // Async write to DB
        (async () => {
            if (db) {
                try {
                    console.log('💾 Attempting to save sale to Firestore...');
                    const batch = writeBatch(db);
                    const currentBranchId = saleBranchId;
                    const allowNegativeStock = get().appSettings.inventory.enableNegativeStock;
                    const existingCustomer = customerId ? get().customers.find(customer => customer.id === customerId) : undefined;
                
                    // 1. Create Sale Record with pre-generated ID
                    const saleRef = doc(db, 'sales', saleId);

                    const movementType = type === 'Return' ? 'return' : 'sale';
                    const aggregatedCartItems = new Map<string, {
                        productId: string;
                        variantId: string;
                        quantity: number;
                        selectedItemIds?: string[];
                    }>();
                    const soldItemIdsByMapKey = new Map<string, string[]>();

                    cart.forEach((item) => {
                        const actualVariantId = item.variantId || item.id;
                        const selectedItemIds = item.selectedItemIds || [];
                        const mapKey = `${item.productId}::${actualVariantId}::${selectedItemIds.join(',')}`;
                        const existingItem = aggregatedCartItems.get(mapKey);
                        if (existingItem) {
                            existingItem.quantity += item.cartQuantity;
                        } else {
                            aggregatedCartItems.set(mapKey, {
                                productId: item.productId,
                                variantId: actualVariantId,
                                quantity: item.cartQuantity,
                                selectedItemIds: selectedItemIds.length > 0 ? selectedItemIds : undefined
                            });
                        }
                    });

                    const updatedProducts = new Map<string, Product>();
                    const resolvedProductIdsByVariantId = new Map<string, string>();

                    for (const aggregatedItem of aggregatedCartItems.values()) {
                        const mapKey = `${aggregatedItem.productId}::${aggregatedItem.variantId}::${(aggregatedItem.selectedItemIds || []).join(',')}`;
                        const resolvedProduct = await resolveProductForInventoryMutation(
                            get().products,
                            aggregatedItem.productId,
                            aggregatedItem.variantId,
                            currentBranchId
                        );

                        if (!resolvedProduct) {
                            throw new Error(`Product ${aggregatedItem.productId} not found while processing sale ${saleId}`);
                        }

                        const resolvedProductId = resolvedProduct.id;
                        resolvedProductIdsByVariantId.set(aggregatedItem.variantId, resolvedProductId);

                        let workingProduct = updatedProducts.get(resolvedProductId) || resolvedProduct;

                        const variants = [...(workingProduct.variants || [])];
                        const variantIndex = variants.findIndex((variant) => variant.id === aggregatedItem.variantId);
                        if (variantIndex === -1) {
                            throw new Error(`Variant ${aggregatedItem.variantId} not found for product ${resolvedProductId}`);
                        }

                        const movementResult = applyInventoryMovementToVariant(
                            {
                                ...variants[variantIndex],
                                productId: resolvedProductId
                            },
                            currentBranchId,
                            aggregatedItem.quantity,
                            movementType,
                            saleRef.id,
                            allowNegativeStock,
                            aggregatedItem.selectedItemIds
                        );
                        variants[variantIndex] = movementResult.variant;
                        if (movementResult.soldItemIds && movementResult.soldItemIds.length > 0) {
                            soldItemIdsByMapKey.set(mapKey, [...movementResult.soldItemIds]);
                        }

                        const nextProduct = {
                            ...workingProduct,
                            variants,
                            live: shouldForceProductOffline(variants) ? false : workingProduct.live
                        };

                        updatedProducts.set(resolvedProductId, nextProduct);
                        const cleanedVariants = JSON.parse(JSON.stringify(variants));
                        batch.update(doc(db, 'products', resolvedProductId), { variants: cleanedVariants });
                    }

                    const normalizedCart = cart.map((item) => {
                        const actualVariantId = item.variantId || item.id;
                        const mapKey = `${item.productId}::${actualVariantId}::${(item.selectedItemIds || []).join(',')}`;
                        const soldItemIds = soldItemIdsByMapKey.get(mapKey);
                        const quantity = item.cartQuantity || 0;
                        const resolvedSoldItems = soldItemIds && soldItemIds.length > 0
                            ? soldItemIds.splice(0, Math.max(1, quantity))
                            : item.selectedItemIds;
                        return ({
                            ...item,
                            id: item.variantId || item.id,
                            productId: resolvedProductIdsByVariantId.get(item.variantId || item.id) || item.productId,
                            selectedItemIds: resolvedSoldItems
                        });
                    });

                    // Clean the sale object to remove undefined values before sending to Firestore
                    const cleanedSaleObj = cleanFirestoreValue({
                        ...newSaleObj,
                        date: Timestamp.fromDate(newSaleObj.date),
                        items: normalizedCart,
                        splitPayments: splitPayments || [],
                        tip: tip || null
                    });

                    console.log('🧹 Cleaned sale object for Firestore:', cleanedSaleObj);

                    batch.set(saleRef, cleanedSaleObj);

                    // 2. Create inventory logs for audit history
                    normalizedCart.forEach(item => {
                        const logRef = doc(collection(db, 'inventoryLogs'));
                        const logType = type === 'Return' ? 'Return' : 'Sale';
                        const quantityChange = type === 'Return' ? item.cartQuantity : -item.cartQuantity;
                        const costImpact = (item.costPrice || 0) * item.cartQuantity;
                        
                        batch.set(logRef, {
                            productId: item.productId,
                            variantId: item.variantId || item.id,
                            branchId: currentBranchId,
                            type: logType,
                            quantityChange,
                            costImpact: type === 'Return' ? costImpact : -costImpact,
                            notes: `${type} ${saleRef.id}`,
                            date: Timestamp.now()
                        });
                    });

                    if (customerId && existingCustomer) {
                        const customerUpdatePayload: Record<string, any> = {};

                        if (type === 'Credit') {
                            customerUpdatePayload.creditBalance = (existingCustomer.creditBalance || 0) + Math.abs(total);
                        }

                        if (type !== 'Debt Payment' && type !== 'Internal Use' && type !== 'Damage') {
                            customerUpdatePayload.totalPurchases = Math.max(0, (existingCustomer.totalPurchases || 0) + total);
                            if (total > 0) {
                                customerUpdatePayload.lastPurchaseDate = Timestamp.fromDate(new Date());
                            }
                        }

                        if (Object.keys(customerUpdatePayload).length > 0) {
                            batch.update(doc(db, 'customers', customerId), customerUpdatePayload);
                        }
                    }

                    await batch.commit();
                    console.log('✅ Sale saved successfully to Firestore with ID:', saleRef.id);
                    
                    set((state) => ({
                        products: state.products.map(product => updatedProducts.get(product.id) || product),
                        customers: customerId
                            ? state.customers.map(customer => {
                                if (customer.id !== customerId) {
                                    return customer;
                                }

                                const nextCustomer = {
                                    ...customer,
                                    totalPurchases: type !== 'Debt Payment' && type !== 'Internal Use' && type !== 'Damage'
                                        ? Math.max(0, (customer.totalPurchases || 0) + total)
                                        : customer.totalPurchases
                                };

                                if (type === 'Credit') {
                                    nextCustomer.creditBalance = (customer.creditBalance || 0) + Math.abs(total);
                                }

                                if (total > 0 && type !== 'Debt Payment' && type !== 'Internal Use' && type !== 'Damage') {
                                    nextCustomer.lastPurchaseDate = new Date();
                                }

                                return nextCustomer;
                            })
                            : state.customers
                    }));

                    const newSaleWithId = { ...newSaleObj, id: saleRef.id };
                    get().setSales([
                        ...get().sales.filter(existingSale => existingSale.id !== saleRef.id),
                        newSaleWithId
                    ]);
                } catch (error) {
                    console.error('❌ Error saving sale to Firestore:', error);
                    logErrorToFirebase(error, { 
                        function: 'processSale',
                        cartLength: cart.length,
                        customerId,
                        branchId: get().currentBranchId
                    });
                }
            }
        })();

        return { ...newSaleObj, id: saleId };
    },

    updateSaleFulfillment: async (saleId, status, tracking, carrier) => {
        if (db) {
            const ref = doc(db, 'sales', saleId);
            
            // Clean the data to remove undefined values before sending to Firestore
            const updateData = JSON.parse(JSON.stringify({ fulfillmentStatus: status, trackingNumber: tracking, carrier }));
            
            await updateDoc(ref, updateData);
        }
    },

    // --- Customers ---
    addCustomer: async (customer) => {
        const newCustomer: Customer = {
            ...customer,
            id: `CUST-${Date.now()}${Math.floor(Math.random() * 1000)}`,
            status: 'approved',
            creditBalance: 0,
            notes: [],
            loyaltyPoints: 0,
            loyaltyTier: 'Bronze',
            totalPurchases: 0,
            createdAt: new Date()
        };

        // Optimistically update local state
        set((state) => ({
            customers: [...state.customers, newCustomer]
        }));

        // Ensure the user's authentication token is fresh to have latest custom claims
        if (auth.currentUser) {
            try {
                await auth.currentUser.getIdToken(true); // Force refresh token to get latest claims
                console.log('Authentication token refreshed with latest claims before adding customer');
            } catch (refreshError) {
                console.error('Error refreshing auth token before adding customer:', refreshError);
            }
            
            // Check if the user has the required staff permissions
            const tokenResult = await auth.currentUser.getIdTokenResult();
            const hasStaffPermissions = canAddCustomerClaims(
                tokenResult.claims as AuthClaims,
                get().currentUser?.role
            );
            
            if (!hasStaffPermissions) {
                throw new Error('Insufficient permissions to add customers. User must be a business owner, admin, or super admin.');
            }
        } else {
            throw new Error('User not authenticated. Please log in first.');
        }
        
        // Save to Firestore
        try {
            if (db) {
                const docRef = await addDoc(collection(db, 'customers'), {
                    ...customer,
                    id: newCustomer.id,
                    status: 'approved',
                    branchId: get().currentBranchId,
                    creditBalance: 0,
                    notes: [],
                    loyaltyPoints: 0,
                    loyaltyTier: 'Bronze',
                    totalPurchases: 0,
                    createdAt: serverTimestamp()
                });

                // Update local state with the Firestore-generated ID
                set((state) => ({
                    customers: state.customers.map(c =>
                        c.id === newCustomer.id ? { ...c, id: docRef.id } : c
                    )
                }));

                return { ...newCustomer, id: docRef.id };
            }
        } catch (e) {
            console.error("Error adding customer:", e);
            // Revert local state on error
            set((state) => ({
                customers: state.customers.filter(c => c.id !== newCustomer.id)
            }));
            throw e;
        }

        return newCustomer;
    },
    updateCustomer: async (customer) => {
        // Optimistically update local state
        set((state) => ({
            customers: state.customers.map(c =>
                c.id === customer.id ? { ...c, ...customer } : c
            )
        }));

        // Update in Firestore
        try {
            if (db) {
                const { id, ...data } = customer;
                        
                // Clean the customer data to remove undefined values before sending to Firestore
                const cleanedData = JSON.parse(JSON.stringify(data));
                        
                await updateDoc(doc(db, 'customers', id), cleanedData);
            }
        } catch (e) {
            console.error("Error updating customer:", e);
            // Revert local state on error - would need original state, simplified for now
            throw e;
        }
    },
    deleteCustomer: async (id) => {
        try {
            if (db) {
                await deleteDoc(doc(db, 'customers', id));
            }

            set((state) => ({
                customers: state.customers.filter(c => c.id !== id)
            }));
        } catch (e) {
            console.error("Error deleting customer:", e);
            throw e;
        }
    },
    addCustomerNote: async (customerId, text) => {
        if (!customerId || !text?.trim()) {
            return;
        }

        const note = {
            id: `NOTE-${Date.now()}`,
            text: text.trim(),
            date: new Date(),
            staffName: get().currentUser?.name || 'Staff'
        };

        set((state) => ({
            customers: state.customers.map(customer =>
                customer.id === customerId
                    ? { ...customer, notes: [...(customer.notes || []), note] }
                    : customer
            )
        }));

        try {
            if (db) {
                await updateDoc(doc(db, 'customers', customerId), {
                    notes: arrayUnion(JSON.parse(JSON.stringify(note))),
                    updatedAt: serverTimestamp()
                });
            }
        } catch (e) {
            console.error("Error adding customer note:", e);
            throw e;
        }
    },
    processDebtPayment: (customerId, amount, notes) => {
        const customer = get().customers.find(c => c.id === customerId);
        if (!customer || amount <= 0) {
            return;
        }

        const paymentDate = new Date();
        const normalizedAmount = Math.min(amount, customer.creditBalance || 0);
        const saleId = generateSaleId();

        const debtPaymentSale: SaleTransaction = {
            id: saleId,
            date: paymentDate,
            type: 'Debt Payment',
            items: [],
            totalAmount: normalizedAmount,
            subtotal: normalizedAmount,
            tax: 0,
            discount: { type: 'fixed', value: 0 },
            paymentMethod: 'Debt Payment',
            customerId,
            customerName: customer.name,
            staffId: get().currentUser?.id || '',
            staffName: get().currentUser?.name || 'Staff',
            branchId: get().currentBranchId,
            notes,
            channel: 'POS',
            fulfillmentStatus: 'Delivered',
            totalCost: 0,
            profit: normalizedAmount,
            debtAmount: 0,
            debtPaidAmount: normalizedAmount
        };

        set((state) => ({
            customers: state.customers.map(existingCustomer =>
                existingCustomer.id === customerId
                    ? { ...existingCustomer, creditBalance: Math.max(0, (existingCustomer.creditBalance || 0) - normalizedAmount) }
                    : existingCustomer
            ),
            sales: [...state.sales.filter(existingSale => existingSale.id !== saleId), debtPaymentSale]
        }));

        (async () => {
            if (!db) {
                return;
            }

            try {
                const batch = writeBatch(db);
                batch.set(doc(db, 'sales', saleId), cleanFirestoreValue({
                    ...debtPaymentSale,
                    date: Timestamp.fromDate(paymentDate)
                }));

                batch.update(doc(db, 'customers', customerId), {
                    creditBalance: Math.max(0, (customer.creditBalance || 0) - normalizedAmount)
                });

                await batch.commit();
            } catch (error) {
                console.error('❌ Error saving debt payment:', error);
                logErrorToFirebase(error, {
                    function: 'processDebtPayment',
                    customerId,
                    amount: normalizedAmount,
                    branchId: get().currentBranchId
                });
            }
        })();
    },

    // --- Expenses & Tasks ---
    addExpense: async (expense) => {
        const actions = await loadFinancialAdminActions();
        return actions.addExpense({ set, get, hasBusinessPrivilegesClaims }, expense);
    },
    updateExpense: async (id, updates) => {
        const actions = await loadFinancialAdminActions();
        return actions.updateExpense({ set, get, hasBusinessPrivilegesClaims }, id, updates);
    },
    deleteExpense: async (id) => {
        const actions = await loadFinancialAdminActions();
        return actions.deleteExpense({ set, get, hasBusinessPrivilegesClaims }, id);
    },
    addFixedAsset: async (asset) => {
        const actions = await loadFinancialAdminActions();
        return actions.addFixedAsset({ set, get, hasBusinessPrivilegesClaims }, asset);
    },
    updateFixedAsset: async (id, updates) => {
        const actions = await loadFinancialAdminActions();
        return actions.updateFixedAsset({ set, get, hasBusinessPrivilegesClaims }, id, updates);
    },
    deleteFixedAsset: async (id) => {
        const actions = await loadFinancialAdminActions();
        return actions.deleteFixedAsset({ set, get, hasBusinessPrivilegesClaims }, id);
    },
    upsertDepreciationEntry: async (entry) => {
        const actions = await loadFinancialAdminActions();
        return actions.upsertDepreciationEntry({ set, get, hasBusinessPrivilegesClaims }, entry);
    },
    deleteDepreciationEntry: async (id) => {
        const actions = await loadFinancialAdminActions();
        return actions.deleteDepreciationEntry({ set, get, hasBusinessPrivilegesClaims }, id);
    },
    addFinancialSnapshot: async (snapshot) => {
        const actions = await loadFinancialAdminActions();
        return actions.addFinancialSnapshot({ set, get, hasBusinessPrivilegesClaims }, snapshot);
    },
    updateFinancialSnapshot: async (id, updates) => {
        const actions = await loadFinancialAdminActions();
        return actions.updateFinancialSnapshot({ set, get, hasBusinessPrivilegesClaims }, id, updates);
    },
    deleteFinancialSnapshot: async (id) => {
        const actions = await loadFinancialAdminActions();
        return actions.deleteFinancialSnapshot({ set, get, hasBusinessPrivilegesClaims }, id);
    },
    submitExpenseForApproval: (id, userId) => set((state) => ({
        expenses: state.expenses.map(expense => 
            expense.id === id 
                ? { ...expense, status: 'pending', submittedBy: userId, submittedAt: new Date(), updatedAt: new Date() } 
                : expense
        )
    })),
    approveExpense: (id, approverId) => set((state) => ({
        expenses: state.expenses.map(expense => 
            expense.id === id 
                ? { ...expense, status: 'approved', approvedBy: approverId, approvedAt: new Date(), updatedAt: new Date() } 
                : expense
        )
    })),
    rejectExpense: (id, approverId, rejectionReason) => set((state) => ({
        expenses: state.expenses.map(expense => 
            expense.id === id 
                ? { ...expense, status: 'rejected', approvedBy: approverId, approvedAt: new Date(), rejectionReason, updatedAt: new Date() } 
                : expense
        )
    })),
    cancelExpense: (id) => set((state) => ({
        expenses: state.expenses.map(expense => 
            expense.id === id 
                ? { ...expense, status: 'cancelled', updatedAt: new Date() } 
                : expense
        )
    })),
    addExpenseCategory: (category) => set((state) => ({ expenseCategories: [...state.expenseCategories, category] })),
    deleteExpenseCategory: (category) => set((state) => ({ expenseCategories: state.expenseCategories.filter(c => c !== category) })),
    
    addTask: async (task) => {
        // Ensure the user's authentication token is fresh to have latest custom claims
        if (auth.currentUser) {
            try {
                await auth.currentUser.getIdToken(true); // Force refresh token to get latest claims
                console.log('Authentication token refreshed with latest claims before adding task');
            } catch (refreshError) {
                console.error('Error refreshing auth token before adding task:', refreshError);
            }
            
            // Check if the user has the required staff permissions
            const tokenResult = await auth.currentUser.getIdTokenResult();
            const hasStaffPermissions = hasStaffAccessClaims(tokenResult.claims as AuthClaims);
            
            if (!hasStaffPermissions) {
                throw new Error('Insufficient permissions to add tasks. User must have an internal staff role.');
            }
        } else {
            throw new Error('User not authenticated. Please log in first.');
        }
        
        if (db) {
            // Clean the task data to remove undefined values before sending to Firestore
            const cleanedTask = JSON.parse(JSON.stringify({
                ...task,
                branchId: get().currentBranchId,
                createdAt: serverTimestamp()
            }));
            
            await addDoc(collection(db, 'tasks'), cleanedTask);
        }
    },
    updateTask: async (taskId, updates) => {
        if (db) {
            
            // Clean the updates data to remove undefined values before sending to Firestore
            const cleanedUpdates = JSON.parse(JSON.stringify(updates));
            
            await updateDoc(doc(db, 'tasks', taskId), cleanedUpdates);
        }
    },
    deleteTask: async (taskId) => {
        try {
            if (db) {
                await deleteDoc(doc(db, 'tasks', taskId));
            }

            set((state) => ({
                tasks: state.tasks.filter(task => task.id !== taskId)
            }));
        } catch (error) {
            console.error("Error deleting task:", error);
            throw error;
        }
    },

    addUser: async (user) => {
        // Ensure all required fields are present with defaults
        const userWithDefaults = {
            name: '',
            username: '',
            role: 'staff', // Default role
            branchScopeType: 'branch' as const,
            branchIds: ['MAIN'],
            branchId: 'MAIN', // Default branch
            email: '', // Add email field which might be used for matching
            ...user
        };
        const normalizedUsername = sanitizeUserUsername(userWithDefaults.username);
        const normalizedEmail = buildUserEmail(userWithDefaults.email, normalizedUsername);

        if (!normalizedUsername) {
            throw new Error('Username is required.');
        }

        if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
            throw new Error('Please enter a valid email address. If email is blank, use a username without spaces or invalid characters.');
        }
            
        // Ensure the user token is refreshed to include latest claims before calling the function
        try {
            // Refresh the token to ensure latest claims are included
            if (auth.currentUser) {
                console.log('Refreshing authentication token to get latest claims...');
                
                // Force refresh the ID token to get latest custom claims
                const token = await auth.currentUser.getIdToken(true);
                console.log('Token refreshed, waiting for propagation...');
                
                // Wait a bit for the token to propagate (increased delay for reliability)
                await new Promise(resolve => setTimeout(resolve, 3000));
                
                // Verify that the token contains the required claims after the delay
                const decodedToken = await auth.currentUser.getIdTokenResult();
                console.log('Current user claims after refresh:', decodedToken.claims);
                
                const claims = decodedToken.claims as AuthClaims;
                const targetRole = userWithDefaults.role as UserRole;

                if (!canManageRoleWithClaims(claims, targetRole)) {
                    console.error('User does not have permission to create the requested role:', {
                        claims,
                        targetRole
                    });
                    throw new Error(`Insufficient permissions to create a ${targetRole} user.`);
                }
                
                console.log('User has proper role-management claims, proceeding with createUser call');
            }
        } catch (refreshError) {
            console.error('Error refreshing token before createUser:', refreshError);
            throw refreshError; // Re-throw so the UI can handle the error
        }
        
        // Call the Cloud Function to create the user in both Auth and Firestore
        try {
            const callable = await getCallableFunction('createUser');
            const result: any = await callable({
                email: normalizedEmail,
                password: user.password,
                name: userWithDefaults.name.trim(),
                role: userWithDefaults.role,
                branchScopeType: userWithDefaults.branchScopeType,
                branchIds: userWithDefaults.branchIds,
                branchId: userWithDefaults.branchId,
                username: normalizedUsername
            });
                
            // Add the user to local state with the UID from Firebase Auth
            set((state) => ({ 
                users: [...state.users, { 
                    ...userWithDefaults,
                    name: userWithDefaults.name.trim(),
                    username: normalizedUsername,
                    id: result.data.uid,
                    email: normalizedEmail, // Ensure email is set in the local state
                    password: undefined // Don't store password locally
                }]
            }));
            
            console.log('User created successfully:', result.data);
        } catch (error: any) {
            console.error("Error creating user via Cloud Function:", error);
            
            // Provide more specific error messages based on error type
            let errorMessage = "Failed to create user";
            if (error.details) {
                errorMessage = error.details;
            } else if (error.message) {
                errorMessage = error.message;
                
                // Specific error message mapping
                if (errorMessage.includes('unauthenticated') || errorMessage.includes('admin')) {
                    errorMessage = "You don't have permission to create users. Please ensure you're logged in as an admin and have refreshed your session.";
                } else if (errorMessage.includes('email-already-exists')) {
                    errorMessage = "A user with this email already exists. Please use a different email address.";
                } else if (errorMessage.includes('permission-denied')) {
                    errorMessage = "Permission denied. You may not have the required privileges to create users of this role.";
                }
            }
            
            console.error('Specific error message:', errorMessage);
            throw new Error(errorMessage); // Re-throw with more specific error message
        }
    },
    updateUser: async (user) => {
        const { id, password, email, ...data } = user; // Extract password and email for separate handling

        // Ensure all required fields are present with defaults
        const userWithDefaults = {
            name: '',
            username: '',
            email: '',
            role: 'staff', // Default role
            branchScopeType: 'branch' as const,
            branchIds: ['MAIN'],
            branchId: 'MAIN', // Default branch
            ...user
        };

        // Check if role or branchId changed BEFORE optimistic update
        const currentUser = get().users.find(u => u.id === id);
        const roleChanged = currentUser && currentUser.role !== user.role;
        const branchChanged = currentUser && currentUser.branchId !== user.branchId;
        const branchScopeChanged = currentUser &&
            (currentUser.branchScopeType !== user.branchScopeType ||
             JSON.stringify(currentUser.branchIds || []) !== JSON.stringify(user.branchIds || []));

        console.log(`Updating user ${id}: role changed: ${roleChanged}, branch changed: ${branchChanged}, branch scope changed: ${branchScopeChanged}`);
        console.log(`Current user role: ${currentUser?.role}, New role: ${user.role}`);

        // Optimistically update local state
        // Only update the fields that are being changed, preserving existing values for fields not in the update
        set(state => ({
            users: state.users.map(u => {
                if (u.id === user.id) {
                    // Merge the existing user data with the new data being updated
                    return { ...u, ...data, id: u.id }; // Preserve the id and only update specified fields
                }
                return u;
            })
        }));
        
        try {
            // Check if email, name, or password is being updated (requires Firebase Auth update)
            const hasAuthChanges = email || data.name || password;
            
            if (hasAuthChanges) {
                // Use the cloud function to update user profile in Firebase Auth
                const callable = await getCallableFunction('updateUserProfile');
                const result = await callable({
                    userId: id,
                    name: data.name || undefined,
                    email: email || undefined,
                    password: password || undefined
                });
                
                console.log('User profile updated successfully in both Auth and Firestore:', result.data);
            } else {
                // Update other fields in Firestore only
                if (db) {
                    
                    // Clean the data to remove undefined values before sending to Firestore
                    const updateData = JSON.parse(JSON.stringify({ ...data, updatedAt: serverTimestamp() }));
                    
                    console.log(`Updating Firestore user ${id} with data:`, updateData);
                    await updateDoc(doc(db, 'users', id), updateData);
                    console.log(`Successfully updated Firestore user ${id}`);
                }
            }

            // Update Firebase Auth custom claims if role or branch changed
            if (roleChanged || branchChanged || branchScopeChanged) {
                console.log(`Updating custom claims for user ${id}: role=${user.role}, branch=${user.branchId}, branchScopeType=${user.branchScopeType}`);
                // Call the Cloud Function to update custom claims
                try {
                    const updateClaims = await getCallableFunction('updateUserClaims');
                    const claimsResult = await updateClaims({
                        userId: id,
                        role: user.role,
                        branchScopeType: user.branchScopeType,
                        branchIds: user.branchIds,
                        branchId: user.branchId
                    });

                    console.log(`Custom claims updated for user ${id}:`, claimsResult.data);
                } catch (claimsError) {
                    console.error('Error updating user claims:', claimsError);
                    // Don't revert the user update, as the Firestore update was successful
                    // The claims sync function should eventually update the claims
                }
            }
        } catch (error: any) {
            console.error("Error updating user:", error);
            console.error("Error details:", error.message, error.code);
            
            // Revert optimistic update if there was an error - restore to original state before the update
            const originalUser = get().users.find(u => u.id === user.id);
            if (originalUser) {
                set(state => ({ 
                    users: state.users.map(u => 
                        u.id === user.id ? originalUser : u
                    )
                }));
            }
            
            // Provide more specific error messages based on error type
            let errorMessage = "Failed to update user";
            if (error.details) {
                errorMessage = error.details;
            } else if (error.message) {
                errorMessage = error.message;
                
                // Specific error message mapping
                if (errorMessage.includes('unauthenticated') || errorMessage.includes('admin')) {
                    errorMessage = "You don't have permission to update users. Please ensure you're logged in as an admin and have refreshed your session.";
                } else if (errorMessage.includes('permission-denied')) {
                    errorMessage = "Permission denied. You may not have the required privileges to update users.";
                }
            }
            
            console.error('Specific error message:', errorMessage);
            throw new Error(errorMessage); // Re-throw with more specific error message
        }
    },
    deleteUser: async (id) => {
        try {
            const callable = await getCallableFunction('deleteUser');
            const result = await callable({ userId: id });
            
            set(state => ({ users: state.users.filter(u => u.id !== id) }));
            console.log('User deleted successfully from both Auth and Firestore:', result.data);
        } catch (error: any) {
            console.error("Error deleting user via Cloud Function:", error);
            
            // Provide more specific error messages based on error type
            let errorMessage = "Failed to delete user";
            if (error.details) {
                errorMessage = error.details;
            } else if (error.message) {
                errorMessage = error.message;
                
                // Specific error message mapping
                if (errorMessage.includes('unauthenticated') || errorMessage.includes('admin')) {
                    errorMessage = "You don't have permission to delete users. Please ensure you're logged in as an admin and have refreshed your session.";
                } else if (errorMessage.includes('permission-denied')) {
                    errorMessage = "Permission denied. You may not have the required privileges to delete users.";
                } else if (errorMessage.includes('not-found')) {
                    errorMessage = "User not found. They may have already been deleted.";
                } else if (errorMessage.includes('Default super admin account')) {
                    errorMessage = "The default super admin account cannot be deleted.";
                } else if (errorMessage.includes('Cannot delete')) {
                    errorMessage = "You do not have permission to delete this user role.";
                }
            }
            
            console.error('Specific error message:', errorMessage);
            throw new Error(errorMessage);
        }
    },

    // --- Utils ---
    addToPrintQueue: (item) => set((state) => ({ printQueue: [...state.printQueue, { ...item, id: `pq${uuidv4()}` }] })),
    removeFromPrintQueue: (id) => set((state) => ({ printQueue: state.printQueue.filter(i => i.id !== id) })),
    clearPrintQueue: () => set({ printQueue: [] }),
    updateMarketingPrompts: (prompts) => set({ marketingPrompts: prompts }),
    
    // Marketplace Actions
    updateShopeeSettings: (settings) => set((state) => ({ shopeeSettings: { ...state.shopeeSettings, ...settings } })),
    syncShopeeOrders: async () => {
        const actions = await loadMarketplaceActions();
        return actions.syncShopeeOrders({ set, get });
    },
    shipShopeeOrder: (sn, tracking) => set((state) => ({ shopeeOrders: state.shopeeOrders.map(o => o.orderSn === sn ? { ...o, orderStatus: 'SHIPPED', trackingNumber: tracking } : o) })),
    
    updateLazadaSettings: (settings) => set((state) => ({ lazadaSettings: { ...state.lazadaSettings, ...settings } })),
    syncLazadaOrders: async () => {
        const actions = await loadMarketplaceActions();
        return actions.syncLazadaOrders({ set, get });
    },
    shipLazadaOrder: (id, tracking) => set((state) => ({ lazadaOrders: state.lazadaOrders.map(o => o.orderId === id ? { ...o, status: 'shipped' } : o) })),
    
    updateMetaSettings: (settings) => set((state) => ({ metaSettings: { ...state.metaSettings, ...settings } })),
    syncMetaCatalog: async () => {
        const actions = await loadMarketplaceActions();
        return actions.syncMetaCatalog({ set, get });
    },

    updateTikTokSettings: (settings) => set((state) => ({ tikTokSettings: { ...state.tikTokSettings, ...settings } })),
    syncTikTokOrders: async () => {
        const actions = await loadMarketplaceActions();
        return actions.syncTikTokOrders({ set, get });
    },
    shipTikTokOrder: (id, tracking) => set((state) => ({ tikTokOrders: state.tikTokOrders.map(o => o.orderId === id ? { ...o, orderStatus: 'DELIVERED', trackingNumber: tracking } : o) })),

    // Marketing Content Sync Functions
    syncProductMarketingToShopee: async (productId: string) => {
        const actions = await loadMarketplaceActions();
        return actions.syncProductMarketingToShopee({ set, get }, productId);
    },

    syncProductMarketingToLazada: async (productId: string) => {
        const actions = await loadMarketplaceActions();
        return actions.syncProductMarketingToLazada({ set, get }, productId);
    },

    syncProductMarketingToTikTok: async (productId: string) => {
        const actions = await loadMarketplaceActions();
        return actions.syncProductMarketingToTikTok({ set, get }, productId);
    },

    syncProductMarketingToMeta: async (productId: string) => {
        const actions = await loadMarketplaceActions();
        return actions.syncProductMarketingToMeta({ set, get }, productId);
    },

    addPlatform: (name) => set((state) => ({ platforms: [...state.platforms, name] })),
    updatePlatformName: (oldName, newName) => set((state) => ({ platforms: state.platforms.map(p => p === oldName ? newName : p) })),
    deletePlatform: (name) => set((state) => ({ platforms: state.platforms.filter(p => p !== name) })),
    updatePlatformPostStatus: (productId, platform, status) => set((state) => ({ platformPostStatus: { ...state.platformPostStatus, [productId]: { ...state.platformPostStatus[productId], [platform]: status } } })),
    
    // --- Purchase Orders ---
    addPurchaseOrder: (order) => set((state) => ({ purchaseOrders: [...state.purchaseOrders, { ...order, id: `PO-${Date.now()}${Math.floor(Math.random() * 1000)}`, createdAt: new Date(), updatedAt: new Date() }] })),
    updatePurchaseOrder: (id, updates) => set((state) => ({ purchaseOrders: state.purchaseOrders.map(order => order.id === id ? { ...order, ...updates, updatedAt: new Date() } : order) })),
    deletePurchaseOrder: (id) => set((state) => ({ purchaseOrders: state.purchaseOrders.filter(order => order.id !== id) })),
    
    // --- Warehouse Management ---
    addWarehouseLayout: (layout) => set((state) => ({
        warehouseLayouts: [...state.warehouseLayouts, { ...layout, id: `WH-${Date.now()}${Math.floor(Math.random() * 1000)}`, createdAt: new Date(), updatedAt: new Date() }]
    })),
    updateWarehouseLayout: (id, updates) => set((state) => ({
        warehouseLayouts: state.warehouseLayouts.map(layout => layout.id === id ? { ...layout, ...updates, updatedAt: new Date() } : layout)
    })),
    deleteWarehouseLayout: (id) => set((state) => ({
        warehouseLayouts: state.warehouseLayouts.filter(layout => layout.id !== id)
    })),
    addWarehouseZone: (layoutId, zone) => set((state) => ({
        warehouseLayouts: state.warehouseLayouts.map(layout =>
            layout.id === layoutId
                ? { ...layout, zones: [...layout.zones, { ...zone, id: `Z-${Date.now()}${Math.floor(Math.random() * 1000)}`, createdAt: new Date(), updatedAt: new Date() }], updatedAt: new Date() }
                : layout
        )
    })),
    updateWarehouseZone: (layoutId, zoneId, updates) => set((state) => ({
        warehouseLayouts: state.warehouseLayouts.map(layout =>
            layout.id === layoutId
                ? { ...layout, zones: layout.zones.map(z => z.id === zoneId ? { ...z, ...updates, updatedAt: new Date() } : z), updatedAt: new Date() }
                : layout
        )
    })),
    deleteWarehouseZone: (layoutId, zoneId) => set((state) => ({
        warehouseLayouts: state.warehouseLayouts.map(layout =>
            layout.id === layoutId
                ? { ...layout, zones: layout.zones.filter(z => z.id !== zoneId), updatedAt: new Date() }
                : layout
        )
    })),
    
    // --- Pick List Management ---
    createPickList: (pickList) => set((state) => ({
        pickLists: [...state.pickLists, { ...pickList, id: `PL-${Date.now()}${Math.floor(Math.random() * 1000)}`, createdAt: new Date() }]
    })),
    updatePickList: (id, updates) => set((state) => ({
        pickLists: state.pickLists.map(list => list.id === id ? { ...list, ...updates } : list)
    })),
    deletePickList: (id) => set((state) => ({
        pickLists: state.pickLists.filter(list => list.id !== id)
    })),
    completePickListItem: (pickListId, itemIndex, pickedQuantity) => set((state) => ({
        pickLists: state.pickLists.map(list =>
            list.id === pickListId
                ? { ...list, items: list.items.map((item, i) => i === itemIndex ? { ...item, pickedQuantity, picked: pickedQuantity === item.quantity } : item) }
                : list
        )
    })),
    
    // --- Quality Control ---
    addQualityCheckpoint: (productId, variantId, checkpoint) => set((state) => ({
        products: state.products.map(product => {
            if (product.id === productId) {
                return {
                    ...product,
                    variants: product.variants.map(variant => {
                        if (variant.id === variantId) {
                            const newCheckpoint = { 
                                ...checkpoint, 
                                id: `QC-${Date.now()}${Math.floor(Math.random() * 1000)}` 
                            };
                            return {
                                ...variant,
                                qualityCheckpoints: [...(variant.qualityCheckpoints || []), newCheckpoint]
                            };
                        }
                        return variant;
                    })
                };
            }
            return product;
        })
    })),
    updateQualityCheckpoint: (productId, variantId, checkpointId, updates) => set((state) => ({
        products: state.products.map(product => {
            if (product.id === productId) {
                return {
                    ...product,
                    variants: product.variants.map(variant => {
                        if (variant.id === variantId && variant.qualityCheckpoints) {
                            return {
                                ...variant,
                                qualityCheckpoints: variant.qualityCheckpoints.map(checkpoint => 
                                    checkpoint.id === checkpointId ? { ...checkpoint, ...updates } : checkpoint
                                )
                            };
                        }
                        return variant;
                    })
                };
            }
            return product;
        })
    })),
    removeQualityCheckpoint: (productId, variantId, checkpointId) => set((state) => ({
        products: state.products.map(product => {
            if (product.id === productId) {
                return {
                    ...product,
                    variants: product.variants.map(variant => {
                        if (variant.id === variantId && variant.qualityCheckpoints) {
                            return {
                                ...variant,
                                qualityCheckpoints: variant.qualityCheckpoints.filter(checkpoint => 
                                    checkpoint.id !== checkpointId
                                )
                            };
                        }
                        return variant;
                    })
                };
            }
            return product;
        })
    })),
    
    // --- Loyalty Program ---
    addLoyaltyPoints: (customerId, points, purchaseAmount = 0) => set((state) => ({
        customers: state.customers.map(customer => {
            if (customer.id === customerId) {
                const newPoints = Math.max(0, customer.loyaltyPoints + points);
                
                // Determine new tier based on points
                let newTier: 'Bronze' | 'Silver' | 'Gold' | 'Platinum' = 'Bronze';
                const thresholds = state.appSettings.loyalty.tierThresholds;
                
                if (newPoints >= thresholds.platinum) {
                    newTier = 'Platinum';
                } else if (newPoints >= thresholds.gold) {
                    newTier = 'Gold';
                } else if (newPoints >= thresholds.silver) {
                    newTier = 'Silver';
                }
                
                return {
                    ...customer,
                    loyaltyPoints: newPoints,
                    loyaltyTier: newTier,
                    totalPurchases: customer.totalPurchases,
                    lastPurchaseDate: customer.lastPurchaseDate,
                    loyaltyJoinDate: customer.loyaltyJoinDate || new Date()
                };
            }
            return customer;
        })
    })),
    redeemLoyaltyPoints: (customerId, points) => set((state) => ({
        customers: state.customers.map(customer => {
            if (customer.id === customerId) {
                const newPoints = Math.max(0, customer.loyaltyPoints - points);
                
                // Determine new tier based on points
                let newTier: 'Bronze' | 'Silver' | 'Gold' | 'Platinum' = 'Bronze';
                const thresholds = state.appSettings.loyalty.tierThresholds;
                
                if (newPoints >= thresholds.platinum) {
                    newTier = 'Platinum';
                } else if (newPoints >= thresholds.gold) {
                    newTier = 'Gold';
                } else if (newPoints >= thresholds.silver) {
                    newTier = 'Silver';
                }
                
                return {
                    ...customer,
                    loyaltyPoints: newPoints,
                    loyaltyTier: newTier
                };
            }
            return customer;
        })
    })),
    resetLoyaltyPoints: (customerId) => set((state) => ({
        customers: state.customers.map(customer => {
            if (customer.id === customerId) {
                return {
                    ...customer,
                    loyaltyPoints: 0,
                    loyaltyTier: 'Bronze'
                };
            }
            return customer;
        })
    })),
    
    // --- Quick Sale Templates ---
    addQuickSaleTemplate: (template) => set((state) => ({
        appSettings: {
            ...state.appSettings,
            pos: {
                ...state.appSettings.pos,
                quickSaleTemplates: [
                    ...state.appSettings.pos.quickSaleTemplates,
                    { ...template, id: `QST-${Date.now()}${Math.floor(Math.random() * 1000)}`, createdAt: new Date() }
                ]
            }
        }
    })),
    updateQuickSaleTemplate: (templateId, updates) => set((state) => ({
        appSettings: {
            ...state.appSettings,
            pos: {
                ...state.appSettings.pos,
                quickSaleTemplates: state.appSettings.pos.quickSaleTemplates.map(template => 
                    template.id === templateId ? { ...template, ...updates } : template
                )
            }
        }
    })),
    deleteQuickSaleTemplate: (templateId) => set((state) => ({
        appSettings: {
            ...state.appSettings,
            pos: {
                ...state.appSettings.pos,
                quickSaleTemplates: state.appSettings.pos.quickSaleTemplates.filter(template => 
                    template.id !== templateId
                )
            }
        }
    })),
    applyQuickSaleTemplate: (templateId) => set((state) => {
        const template = state.appSettings.pos.quickSaleTemplates.find(t => t.id === templateId);
        if (!template) return state;
        
        // Get all products to find the template items
        const allProducts = state.products;
        
        // Convert template items to cart items
        const newCartItems = template.items.map(templateItem => {
            const product = allProducts.find(p => p.id === templateItem.productId);
            if (!product) return null;
            
            const variant = product.variants.find(v => v.id === templateItem.variantId);
            if (!variant) return null;
            
            return {
                ...variant,
                productName: product.name,
                cartQuantity: templateItem.quantity
            };
        }).filter(Boolean) as any[]; // Filter out null items
        
        // Merge with existing cart (if any items already exist, increase quantity)
        const mergedCart = [...state.cart];
        newCartItems.forEach(newItem => {
            const existingIndex = mergedCart.findIndex(item => item.id === newItem.id);
            if (existingIndex >= 0) {
                mergedCart[existingIndex] = {
                    ...mergedCart[existingIndex],
                    cartQuantity: mergedCart[existingIndex].cartQuantity + newItem.cartQuantity
                };
            } else {
                mergedCart.push(newItem);
            }
        });
        
        return { cart: mergedCart };
    }),
    
    // --- Customer Display Screen ---
    updateCustomerDisplaySettings: (settings) => set((state) => ({
        appSettings: {
            ...state.appSettings,
            pos: {
                ...state.appSettings.pos,
                customerDisplay: {
                    ...state.appSettings.pos.customerDisplay,
                    ...settings
                }
            }
        }
    })),
    
    // --- Tip Processing ---
    updateTipProcessingSettings: (settings) => set((state) => ({
        appSettings: {
            ...state.appSettings,
            pos: {
                ...state.appSettings.pos,
                tipProcessing: {
                    ...state.appSettings.pos.tipProcessing,
                    ...settings
                }
            }
        }
    })),
    
    // --- Layaway Management ---
    createLayawayOrder: async (order) => {
        const actions = await loadCheckoutAdminActions();
        return actions.createLayawayOrder({ set, get }, order);
    },
    
    
    updateLayawayOrder: (orderId, updates) => set((state) => ({
        layawayOrders: state.layawayOrders.map(order => 
            order.id === orderId 
                ? { ...order, ...updates, updatedAt: new Date() } 
                : order
        )
    })),
    
    cancelLayawayOrder: (orderId, cancellationFee = 0) => set((state) => {
        const order = state.layawayOrders.find(o => o.id === orderId);
        if (!order) return state;
        
        // Calculate cancellation fee if applicable
        const feeAmount = cancellationFee > 0 
            ? (order.totalAmount * cancellationFee / 100) 
            : 0;
        
        return {
            layawayOrders: state.layawayOrders.map(o => 
                o.id === orderId 
                    ? { 
                        ...o, 
                        status: 'cancelled', 
                        cancellationFee: feeAmount,
                        updatedAt: new Date() 
                    } 
                    : o
            )
        };
    }),
    
    addLayawayPayment: (orderId, payment) => set((state) => {
        const order = state.layawayOrders.find(o => o.id === orderId);
        if (!order) return state;
        
        const newPayment = {
            ...payment,
            id: `LPAY-${Date.now()}${Math.floor(Math.random() * 1000)}`,
            date: new Date()
        };
        
        const updatedPayments = [...order.payments, newPayment];
        const totalPaid = updatedPayments.reduce((sum, p) => sum + p.amount, 0);
        const remainingBalance = order.totalAmount - totalPaid;
        
        // Check if order is now completed
        const isCompleted = remainingBalance <= 0;
        
        return {
            layawayOrders: state.layawayOrders.map(o => 
                o.id === orderId 
                    ? { 
                        ...o, 
                        payments: updatedPayments,
                        remainingBalance,
                        status: isCompleted ? 'completed' : o.status,
                        updatedAt: new Date() 
                    } 
                    : o
            )
        };
    }),
    
    completeLayawayOrder: (orderId) => set((state) => ({
        layawayOrders: state.layawayOrders.map(order => 
            order.id === orderId 
                ? { ...order, status: 'completed', updatedAt: new Date() } 
                : order
        )
    })),
    
    updateLayawaySettings: (settings) => set((state) => ({
        appSettings: {
            ...state.appSettings,
            layaway: {
                ...state.appSettings.layaway,
                ...settings
            }
        }
    })),
    
    // Offline Mode Actions
    addOfflineTransaction: (transaction) => set((state) => ({
        offlineTransactions: [...state.offlineTransactions, transaction]
    })),
    
    updateOfflineTransaction: (id, updates) => set((state) => ({
        offlineTransactions: state.offlineTransactions.map(transaction => 
            transaction.id === id ? { ...transaction, ...updates } : transaction
        )
    })),
    
    removeOfflineTransaction: (id) => set((state) => ({
        offlineTransactions: state.offlineTransactions.filter(transaction => transaction.id !== id)
    })),
    
    updateOfflineSettings: (settings) => set((state) => ({
        appSettings: {
            ...state.appSettings,
            offline: {
                ...state.appSettings.offline,
                ...settings
            }
        }
    })),
    
    // --- Return/Exchange Processing ---
    updateReturnProcessingSettings: (settings) => set((state) => ({
        appSettings: {
            ...state.appSettings,
            pos: {
                ...state.appSettings.pos,
                returnProcessing: {
                    ...state.appSettings.pos.returnProcessing,
                    ...settings
                }
            }
        }
    })),
    
    // --- Gift Card Processing ---
    updateGiftCardSettings: (settings) => set((state) => ({
        appSettings: {
            ...state.appSettings,
            pos: {
                ...state.appSettings.pos,
                giftCard: {
                    ...state.appSettings.pos.giftCard,
                    ...settings
                }
            }
        }
    })),
    
    // --- Purchase History Recommendations ---
    updatePurchaseHistorySettings: (settings) => set((state) => ({
        appSettings: {
            ...state.appSettings,
            pos: {
                ...state.appSettings.pos,
                purchaseHistory: {
                    ...state.appSettings.pos.purchaseHistory,
                    ...settings
                }
            }
        }
    })),
    
    // --- Cross-Selling & Upselling Recommendations ---
    updateCrossSellSettings: (settings) => set((state) => ({
        appSettings: {
            ...state.appSettings,
            pos: {
                ...state.appSettings.pos,
                crossSell: {
                    ...state.appSettings.pos.crossSell,
                    ...settings
                }
            }
        }
    })),
    
    // --- Sales Target Dashboard ---
    updateSalesTargetSettings: (settings) => set((state) => ({
        appSettings: {
            ...state.appSettings,
            pos: {
                ...state.appSettings.pos,
                salesTarget: {
                    ...state.appSettings.pos.salesTarget,
                    ...settings
                }
            }
        }
    })),
    
    // --- Mobile POS Capabilities ---
    updateMobileSettings: (settings) => set((state) => ({
        appSettings: {
            ...state.appSettings,
            pos: {
                ...state.appSettings.pos,
                mobile: {
                    ...state.appSettings.pos.mobile,
                    ...settings
                }
            }
        }
    })),

    
    // Issue a new gift card
    issueGiftCard: async (card) => {
        const actions = await loadCheckoutAdminActions();
        return actions.issueGiftCard({ set, get }, card);
    },
    
    
    // Redeem a gift card
    redeemGiftCard: (cardId, amount, saleId) => set((state) => {
        const card = state.giftCards.find(c => c.id === cardId);
        if (!card || card.balance < amount) return state;
        
        const redemptionTransaction: GiftCardTransaction = {
            id: `TXN-${Date.now()}${Math.floor(Math.random() * 1000)}`,
            date: new Date(),
            amount: amount,
            type: 'redeem',
            saleId: saleId,
            staffId: state.currentUser?.id || 'unknown'
        };
        
        const updatedCard: GiftCard = {
            ...card,
            balance: card.balance - amount,
            status: card.balance - amount <= 0 ? 'used' : card.status,
            transactions: [...card.transactions, redemptionTransaction]
        };
        
        return {
            giftCards: state.giftCards.map(c => c.id === cardId ? updatedCard : c)
        };
    }),
    
    // Add funds to a gift card
    addGiftCardFunds: (cardId, amount) => set((state) => {
        const card = state.giftCards.find(c => c.id === cardId);
        if (!card) return state;
        
        const adjustmentTransaction: GiftCardTransaction = {
            id: `TXN-${Date.now()}${Math.floor(Math.random() * 1000)}`,
            date: new Date(),
            amount: amount,
            type: 'adjustment',
            staffId: state.currentUser?.id || 'unknown'
        };
        
        const updatedCard: GiftCard = {
            ...card,
            balance: card.balance + amount,
            transactions: [...card.transactions, adjustmentTransaction]
        };
        
        return {
            giftCards: state.giftCards.map(c => c.id === cardId ? updatedCard : c)
        };
    }),
    
    // Appointment Scheduling Actions
    addAppointment: async (appointment) => {
        const actions = await loadHrAdminActions();
        return actions.addAppointment({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, appointment);
    },
    
    updateAppointment: async (appointmentId, updates) => {
        const actions = await loadHrAdminActions();
        return actions.updateAppointment({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, appointmentId, updates);
    },
    
    deleteAppointment: async (appointmentId) => {
        const actions = await loadHrAdminActions();
        return actions.deleteAppointment({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, appointmentId);
    },

    addBankAccount: async (account) => {
        const actions = await loadHrAdminActions();
        return actions.addBankAccount({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, account);
    },
    
    updateBankAccount: async (account) => {
        const actions = await loadHrAdminActions();
        return actions.updateBankAccount({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, account);
    },
    
    deleteBankAccount: async (id) => {
        const actions = await loadHrAdminActions();
        return actions.deleteBankAccount({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, id);
    },

    addBankReconciliation: async (reconciliation) => {
        const actions = await loadHrAdminActions();
        return actions.addBankReconciliation({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, reconciliation);
    },
    
    updateBankReconciliation: async (id, updates) => {
        const actions = await loadHrAdminActions();
        return actions.updateBankReconciliation({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, id, updates);
    },
    
    deleteBankReconciliation: async (id) => {
        const actions = await loadHrAdminActions();
        return actions.deleteBankReconciliation({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, id);
    },

    updateBankReconciliationSettings: (settings) => set((state) => ({
        appSettings: {
            ...state.appSettings,
            bankReconciliation: {
                ...state.appSettings.bankReconciliation,
                ...settings
            }
        }
    })),
    
    // Training Actions
    addTrainingCourse: async (course) => {
        const actions = await loadHrAdminActions();
        return actions.addTrainingCourse({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, course);
    },
    
    updateTrainingCourse: async (id, updates) => {
        const actions = await loadHrAdminActions();
        return actions.updateTrainingCourse({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, id, updates);
    },
    
    deleteTrainingCourse: async (id) => {
        const actions = await loadHrAdminActions();
        return actions.deleteTrainingCourse({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, id);
    },

    assignTraining: async (training) => {
        const actions = await loadHrAdminActions();
        return actions.assignTraining({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, training);
    },
    
    updateTrainingProgress: (id, updates) => set((state) => ({
        userTrainings: state.userTrainings.map(training => 
            training.id === id 
                ? { ...training, ...updates } 
                : training
        )
    })),
    
    completeTraining: (id, score) => set((state) => ({
        userTrainings: state.userTrainings.map(training => 
            training.id === id 
                ? { 
                    ...training, 
                    status: 'completed', 
                    completionDate: new Date(),
                    ...(score !== undefined && { score })
                } 
                : training
        )
    })),
    
    // Performance Evaluation Actions
    addPerformanceEvaluation: async (evaluation) => {
        const actions = await loadHrAdminActions();
        return actions.addPerformanceEvaluation({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, evaluation);
    },
    
    updatePerformanceEvaluation: async (id, updates) => {
        const actions = await loadHrAdminActions();
        return actions.updatePerformanceEvaluation({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, id, updates);
    },
    
    deletePerformanceEvaluation: async (id) => {
        const actions = await loadHrAdminActions();
        return actions.deletePerformanceEvaluation({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, id);
    },

    submitPerformanceEvaluation: (id) => set((state) => ({
        performanceEvaluations: state.performanceEvaluations.map(evaluation => 
            evaluation.id === id 
                ? { ...evaluation, status: 'submitted', updatedAt: new Date() } 
                : evaluation
        )
    })),
    
    approvePerformanceEvaluation: (id) => set((state) => ({
        performanceEvaluations: state.performanceEvaluations.map(evaluation => 
            evaluation.id === id 
                ? { ...evaluation, status: 'approved', updatedAt: new Date() } 
                : evaluation
        )
    })),
    
    // Time and Attendance Tracking Actions
    addTimeEntry: async (entry) => {
        const actions = await loadHrAdminActions();
        return actions.addTimeEntry({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, entry);
    },
    
    updateTimeEntry: async (id, updates) => {
        const actions = await loadHrAdminActions();
        return actions.updateTimeEntry({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, id, updates);
    },
    
    deleteTimeEntry: async (id) => {
        const actions = await loadHrAdminActions();
        return actions.deleteTimeEntry({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, id);
    },

    approveTimeEntry: (id) => set((state) => ({
        timeEntries: state.timeEntries.map(entry => 
            entry.id === id 
                ? { ...entry, status: 'approved', updatedAt: new Date() } 
                : entry
        )
    })),
    
    rejectTimeEntry: (id) => set((state) => ({
        timeEntries: state.timeEntries.map(entry => 
            entry.id === id 
                ? { ...entry, status: 'rejected', updatedAt: new Date() } 
                : entry
        )
    })),
    
    addLeaveRequest: async (request) => {
        const actions = await loadHrAdminActions();
        return actions.addLeaveRequest({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, request);
    },
    
    updateLeaveRequest: async (id, updates) => {
        const actions = await loadHrAdminActions();
        return actions.updateLeaveRequest({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, id, updates);
    },
    
    deleteLeaveRequest: async (id) => {
        const actions = await loadHrAdminActions();
        return actions.deleteLeaveRequest({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, id);
    },

    approveLeaveRequest: (id, approverId) => set((state) => ({
        leaveRequests: state.leaveRequests.map(request => 
            request.id === id 
                ? { ...request, status: 'approved', approvedBy: approverId, approvedAt: new Date(), updatedAt: new Date() } 
                : request
        )
    })),
    
    rejectLeaveRequest: (id, approverId) => set((state) => ({
        leaveRequests: state.leaveRequests.map(request => 
            request.id === id 
                ? { ...request, status: 'rejected', approvedBy: approverId, approvedAt: new Date(), updatedAt: new Date() } 
                : request
        )
    })),
    
    // Skill Assessment Actions
    addSkill: async (skill) => {
        const actions = await loadHrAdminActions();
        return actions.addSkill({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, skill);
    },
    
    updateSkill: (id, updates) => set((state) => ({
        skills: state.skills.map(skill => 
            skill.id === id 
                ? { ...skill, ...updates, updatedAt: new Date() } 
                : skill
        )
    })),
    
    deleteSkill: (id) => set((state) => ({
        skills: state.skills.filter(skill => skill.id !== id)
    })),
    
    addUserSkill: async (userSkill) => {
        const actions = await loadHrAdminActions();
        return actions.addUserSkill({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, userSkill);
    },
    
    updateUserSkill: (id, updates) => set((state) => ({
        userSkills: state.userSkills.map(userSkill => 
            userSkill.id === id 
                ? { ...userSkill, ...updates, updatedAt: new Date() } 
                : userSkill
        )
    })),
    
    deleteUserSkill: (id) => set((state) => ({
        userSkills: state.userSkills.filter(userSkill => userSkill.id !== id)
    })),
    
    addSkillAssessment: async (assessment) => {
        const actions = await loadHrAdminActions();
        return actions.addSkillAssessment({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, assessment);
    },
    
    updateSkillAssessment: (id, updates) => set((state) => ({
        skillAssessments: state.skillAssessments.map(assessment => 
            assessment.id === id 
                ? { ...assessment, ...updates, updatedAt: new Date() } 
                : assessment
        )
    })),
    
    deleteSkillAssessment: (id) => set((state) => ({
        skillAssessments: state.skillAssessments.filter(assessment => assessment.id !== id)
    })),
    
    verifySkillAssessment: (id, verifierId) => set((state) => ({
        skillAssessments: state.skillAssessments.map(assessment => 
            assessment.id === id 
                ? { ...assessment, status: 'verified', verifiedBy: verifierId, verifiedAt: new Date(), updatedAt: new Date() } 
                : assessment
        )
    })),
    
    // Order Processing Assignments
    assignOrderProcessor: (orderId, userId) => set((state) => ({
        processingAssignments: {
            ...state.processingAssignments,
            [orderId]: { userId, assignedAt: new Date() }
        }
    })),
    
    completeOrderProcessing: (orderId) => set((state) => ({
        processingAssignments: {
            ...state.processingAssignments,
            [orderId]: { 
                ...state.processingAssignments[orderId], 
                completedAt: new Date() 
            }
        }
    })),
    
    // Payroll Actions
    addPayroll: async (payroll) => {
        const actions = await loadHrAdminActions();
        return actions.addPayroll({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, payroll);
    },
    updatePayroll: async (id, updates) => {
        const actions = await loadHrAdminActions();
        return actions.updatePayroll({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, id, updates);
    },
    deletePayroll: async (id) => {
        const actions = await loadHrAdminActions();
        return actions.deletePayroll({ set, get, hasAdminAccessClaims, hasStaffAccessClaims }, id);
    },
    processPayroll: (id) => set((state) => ({
        payrolls: state.payrolls.map(payroll => 
            payroll.id === id 
                ? { ...payroll, status: 'processed', updatedAt: new Date() } 
                : payroll
        )
    })),
    markPayrollAsPaid: (id, paymentDate, paymentMethod) => set((state) => ({
        payrolls: state.payrolls.map(payroll => 
            payroll.id === id 
                ? { ...payroll, status: 'paid', paymentDate, paymentMethod, updatedAt: new Date() } 
                : payroll
        )
    })),
    
    // --- App Settings Quality Checkpoints ---
    updateQualityCheckpoints: (checkpoints) => set((state) => ({
        appSettings: {
            ...state.appSettings,
            qualityCheckpoints: checkpoints
        }
    })),
    addQualityCheckpointToSettings: (checkpoint) => set((state) => ({
        appSettings: {
            ...state.appSettings,
            qualityCheckpoints: [...state.appSettings.qualityCheckpoints, { ...checkpoint, id: `QC-${Date.now()}${Math.floor(Math.random() * 1000)}` }]
        }
    })),
    updateQualityCheckpointInSettings: (checkpointId, updates) => set((state) => ({
        appSettings: {
            ...state.appSettings,
            qualityCheckpoints: state.appSettings.qualityCheckpoints.map(qc => 
                qc.id === checkpointId ? { ...qc, ...updates } : qc
            )
        }
    })),
    removeQualityCheckpointFromSettings: (checkpointId) => set((state) => ({
        appSettings: {
            ...state.appSettings,
            qualityCheckpoints: state.appSettings.qualityCheckpoints.filter(qc => qc.id !== checkpointId)
        }
    })),
    
    // --- Notification System ---
    addNotification: (notification) => set((state) => {
        const newNotification: Notification = {
            ...notification,
            id: `NOTIF-${Date.now()}${Math.floor(Math.random() * 1000)}`,
            timestamp: new Date(),
            read: false
        };
        return { notifications: [newNotification, ...state.notifications] };
    }),
    markNotificationAsRead: (id) => set((state) => ({
        notifications: state.notifications.map(notification => 
            notification.id === id ? { ...notification, read: true } : notification
        )
    })),
    markAllNotificationsAsRead: () => set((state) => ({
        notifications: state.notifications.map(notification => 
            ({ ...notification, read: true })
        )
    })),
    removeNotification: (id) => set((state) => ({
        notifications: state.notifications.filter(notification => notification.id !== id)
    })),
    clearAllNotifications: () => set({ notifications: [] }),
    
    // --- Subscription Billing Actions ---
    addSubscription: (subscription) => set((state) => ({
        subscriptions: [...state.subscriptions, { 
            ...subscription, 
            id: `SUB-${Date.now()}${Math.floor(Math.random() * 1000)}`,
            createdAt: new Date(),
            updatedAt: new Date()
        }]
    })),
    updateSubscription: (id, updates) => set((state) => ({
        subscriptions: state.subscriptions.map(subscription => 
            subscription.id === id 
                ? { ...subscription, ...updates, updatedAt: new Date() } 
                : subscription
        )
    })),
    cancelSubscription: (id) => set((state) => ({
        subscriptions: state.subscriptions.map(subscription => 
            subscription.id === id 
                ? { ...subscription, status: 'cancelled', updatedAt: new Date() } 
                : subscription
        )
    })),
    processSubscriptionPayment: (payment) => set((state) => ({
        subscriptionPayments: [...state.subscriptionPayments, {
            ...payment,
            id: `SPAY-${Date.now()}${Math.floor(Math.random() * 1000)}`,
            date: new Date()
        }]
    })),
    
    // Pre-Order Actions
    createPreOrder: async (preOrder) => {
        const actions = await loadPreOrderActions();
        return actions.createPreOrder({ set, get, hasStaffAccessClaims }, preOrder);
    },
    
    updatePreOrder: async (id, updates) => {
        const actions = await loadPreOrderActions();
        return actions.updatePreOrder({ set, get, hasStaffAccessClaims }, id, updates);
    },
    
    deletePreOrder: async (id) => {
        const actions = await loadPreOrderActions();
        return actions.deletePreOrder({ set, get, hasStaffAccessClaims }, id);
    },

    addPreOrderPayment: async (preOrderId, payment) => {
        const actions = await loadPreOrderActions();
        return actions.addPreOrderPayment({ set, get, hasStaffAccessClaims }, preOrderId, payment);
    },
    
    fulfillPreOrder: async (preOrderId, fulfillmentStatus, trackingNumber) => {
        const actions = await loadPreOrderFulfillment();
        return actions.fulfillPreOrder({ set, get }, preOrderId, fulfillmentStatus, trackingNumber);
    },
    
    cancelPreOrder: async (preOrderId, reason, refundDeposit) => {
        const actions = await loadPreOrderActions();
        return actions.cancelPreOrder({ set, get, hasStaffAccessClaims }, preOrderId, reason, refundDeposit);
    },
    
    notifyPreOrderCustomer: async (preOrderId, subject, message) => {
        const actions = await loadPreOrderActions();
        return actions.notifyPreOrderCustomer({ set, get, hasStaffAccessClaims }, preOrderId, subject, message);
    },
    
    updateSubscriptionPayment: (id, updates) => set((state) => ({
        subscriptionPayments: state.subscriptionPayments.map(payment => 
            payment.id === id ? { ...payment, ...updates } : payment
        )
    })),
    
    // Subscribe to public products from the publicProducts collection
    subscribeToPublicProducts: (callback) => {
        return subscribeToPublicProductsService(
            (publicProducts) => {
                const filteredProducts = publicProducts.map(product => ({
                    id: product.id,
                    name: product.name,
                    brand: product.brand,
                    model: product.model,
                    category: product.category,
                    supplier: product.supplier,
                    description: product.description,
                    specs: product.specs,
                    remark: product.remark,
                    images: product.images,
                    variants: product.variants,
                    marketingContent: product.marketingContent,
                    salesType: product.salesType,
                    marketplaceTargets: product.marketplaceTargets,
                    condition: product.condition,
                    productStatus: product.productStatus,
                    history: product.history,
                    createdAt: product.createdAt,
                    isNewlyAdded: product.isNewlyAdded,
                    live: product.live
                }));

                callback(filteredProducts);
            },
            (error) => {
                console.error("Error listening to public products:", error);
            }
        );
    },
}));

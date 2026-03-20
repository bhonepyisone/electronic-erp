import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';
import { productCache, salesCache, customerCache, inventoryCache, settingsCache, apiCache, cleanupCaches } from '../utils/cacheUtils';
import { 
    signInWithEmailAndPassword, 
    signOut, 
    onAuthStateChanged 
} from "firebase/auth";
import { 
    collection, 
    addDoc, 
    updateDoc, 
    deleteDoc, 
    doc, 
    Timestamp, 
    serverTimestamp,
    writeBatch,
    getDocs,
    getDoc,
    setDoc,
    onSnapshot
} from "firebase/firestore";
import { httpsCallable, getFunctions } from "firebase/functions";
import { auth, db, githubConfig, cloudinaryConfig } from '../firebase';
import type { AppStore, CompanyInfo, Branch, User, AppSettings, Product, SaleTransaction, Customer, InventoryLog, Task, Expense, GiftCard, GiftCardTransaction, Appointment, BankAccount, BankReconciliation, Payroll, Notification, Subscription, SubscriptionPayment, CartItem, ProductVariant } from '../types';
import { hashPassword, generateSalt } from '../utils/authUtils';
import { subscribeToPublicProducts as importSubscribeToPublicProducts } from '../services/firestore/public.service';
import { logErrorToFirebase } from '../utils/errorTracking';
import { generateSaleId } from '../utils/idGenerator';

// Helper function to generate individual item tracking data
const generateIndividualItemsForVariant = (variant: any, quantity: number) => {
    if (!variant.barcode && !variant.sku) {
        // If no base identifier exists, return empty arrays
        return {
            individualItems: [],
            availableItems: [],
            soldItems: []
        };
    }
    
    const baseIdentifier = variant.barcode || variant.sku;
    const individualItems = [];
    const availableItems = [];
    
    for (let i = 0; i < quantity; i++) {
        const itemId = `${variant.id}-item-${i + 1}`;
        const itemBarcode = `${baseIdentifier}-${i + 1}`;
        
        individualItems.push({
            id: itemId,
            barcode: itemBarcode,
            serialNumber: variant.serialNumber,
            rfidTag: variant.rfidTag,
            batchNumber: variant.batchNumber,
            expiryDate: variant.expiryDate,
            sold: false,
            location: variant.location,
            condition: variant.condition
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
    const baseIdentifier = existingVariant.barcode || existingVariant.sku;
    if (!baseIdentifier) {
        // If no base identifier exists, return existing data
        return {
            individualItems: existingVariant.individualItems || [],
            availableItems: existingVariant.availableItems || [],
            soldItems: existingVariant.soldItems || []
        };
    }
    
    // Start with existing individual items
    const individualItems = [...(existingVariant.individualItems || [])];
    const availableItems = [...(existingVariant.availableItems || [])];
    const soldItems = [...(existingVariant.soldItems || [])];
    
    // Get highest current item number to continue from there
    let nextItemNumber = 1;
    if (individualItems.length > 0) {
        // Find the highest number in existing items
        const itemNumbers = individualItems.map(item => {
            const match = item.barcode.match(/-(\d+)$/);
            return match ? parseInt(match[1]) : 0;
        }).filter(num => num > 0);
        
        if (itemNumbers.length > 0) {
            nextItemNumber = Math.max(...itemNumbers) + 1;
        }
    }
    
    // Add new items if quantity increased
    for (let i = individualItems.length; i < newQuantity; i++) {
        const itemId = `${existingVariant.id}-item-${nextItemNumber}`;
        const itemBarcode = `${baseIdentifier}-${nextItemNumber}`;
        
        individualItems.push({
            id: itemId,
            barcode: itemBarcode,
            serialNumber: existingVariant.serialNumber,
            rfidTag: existingVariant.rfidTag,
            batchNumber: existingVariant.batchNumber,
            expiryDate: existingVariant.expiryDate,
            sold: false,
            location: existingVariant.location,
            condition: existingVariant.condition
        });
        
        availableItems.push(itemId);
        nextItemNumber++;
    }
    
    // Remove items if quantity decreased (only remove unsold items)
    if (newQuantity < individualItems.length) {
        // Count how many items to remove
        const itemsToRemove = individualItems.length - newQuantity;
        let removedCount = 0;
        
        // Filter from the end, removing only unsold items
        for (let i = individualItems.length - 1; i >= 0 && removedCount < itemsToRemove; i--) {
            if (!individualItems[i].sold) {
                const removedId = individualItems[i].id;
                // Remove from individualItems
                individualItems.splice(i, 1);
                
                // Remove from availableItems
                const availableIndex = availableItems.indexOf(removedId);
                if (availableIndex !== -1) {
                    availableItems.splice(availableIndex, 1);
                }
                
                removedCount++;
            }
        }
    }
    
    return {
        individualItems,
        availableItems,
        soldItems
    };
};

const buildIndividualItemData = (variant: any, quantity: number) => {
    if (variant.individualItems && Array.isArray(variant.individualItems) && variant.individualItems.length > 0) {
        return updateIndividualItemsForVariant(variant, quantity);
    }
    return generateIndividualItemsForVariant(variant, quantity);
};

// Helper function to sell specific individual items
const sellIndividualItems = (existingVariant: any, quantityToSell: number, saleId: string) => {
    // Copy the existing variant data
    const variantCopy = { ...existingVariant };
    
    // Initialize arrays if they don't exist
    variantCopy.individualItems = [...(existingVariant.individualItems || [])];
    variantCopy.availableItems = [...(existingVariant.availableItems || [])];
    variantCopy.soldItems = [...(existingVariant.soldItems || [])];
    
    // Sell specific individual items
    for (let i = 0; i < quantityToSell && variantCopy.availableItems.length > 0; i++) {
        // Take the first available item
        const itemIdToSell = variantCopy.availableItems.shift(); // Remove from available
        
        if (itemIdToSell) {
            // Find the item in individualItems and mark it as sold
            const itemIndex = variantCopy.individualItems.findIndex(item => item.id === itemIdToSell);
            if (itemIndex !== -1) {
                variantCopy.individualItems[itemIndex].sold = true;
                variantCopy.individualItems[itemIndex].soldDate = new Date();
                variantCopy.individualItems[itemIndex].saleId = saleId;
                
                // Add to sold items list
                variantCopy.soldItems.push(itemIdToSell);
            }
        }
    }
    
    // Update the quantity to reflect sold items
    variantCopy.quantity = Math.max(0, (variantCopy.quantity || 0) - quantityToSell);
    
    return variantCopy;
};

// Helper function to restock individual items
const restockIndividualItems = (existingVariant: any, quantityToRestock: number) => {
    // Copy the existing variant data
    const variantCopy = { ...existingVariant };
    
    // Initialize arrays if they don't exist
    variantCopy.individualItems = [...(existingVariant.individualItems || [])];
    variantCopy.availableItems = [...(existingVariant.availableItems || [])];
    variantCopy.soldItems = [...(existingVariant.soldItems || [])];
    
    // Move items from sold back to available if restocking
    for (let i = 0; i < quantityToRestock && variantCopy.soldItems.length > 0; i++) {
        // Take the last sold item (most recently sold)
        const itemIdToRestock = variantCopy.soldItems.pop(); // Remove from sold
        
        if (itemIdToRestock) {
            // Find the item in individualItems and mark it as not sold
            const itemIndex = variantCopy.individualItems.findIndex(item => item.id === itemIdToRestock);
            if (itemIndex !== -1) {
                variantCopy.individualItems[itemIndex].sold = false;
                variantCopy.individualItems[itemIndex].soldDate = undefined;
                variantCopy.individualItems[itemIndex].saleId = undefined;
                
                // Add back to available items
                variantCopy.availableItems.unshift(itemIdToRestock); // Add to beginning to maintain order
            }
        }
    }
    
    // Update the quantity to reflect restocked items
    variantCopy.quantity = (variantCopy.quantity || 0) + quantityToRestock;
    
    return variantCopy;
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
        enabledRoles: ['super-admin', 'admin', 'business-owner', 'staff'],
        rolePrompts: {
          'super-admin': 'You are Vozz, a professional ERP assistant. You have full admin access to JM505 ERP system including user management, all reports, financials, inventory, sales, and system settings. Provide accurate, actionable insights.',
          'admin': 'You are Vozz, a professional ERP assistant. You have admin access to inventory management, sales, customers, reports, and settings. Help users efficiently with day-to-day operations and provide accurate data.',
          'business-owner': 'You are Vozz, a professional ERP assistant. You focus on business insights - sales performance, revenue, inventory turnover, customer trends, and profitability. Provide concise business summaries.',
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
    setNotifications: (notifications: Notification[]) => void;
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
    productCategories: ['Laptop', 'Component', 'Accessory'],
    sales: [],
    customers: [],
    inventoryLogs: [],
    expenses: [],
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
        // Deduplicate products based on ID to prevent duplicates
        const uniqueProducts = products.filter((product, index, self) => 
            index === self.findIndex(p => p.id === product.id)
        );
        set({ products: uniqueProducts });
    },
    setSales: (sales) => set({ sales }),
    setCustomers: (customers) => set({ customers }),
    setUsers: (users) => set({ users }),
    setInventoryLogs: (inventoryLogs) => set({ inventoryLogs }),
    setTasks: (tasks) => set({ tasks }),
    setExpenses: (expenses) => set({ expenses }),
    setNotifications: (notifications) => set({ notifications }),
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
            
            const isAdmin = idTokenResult.claims.admin === true;
            const isManager = idTokenResult.claims.manager === true;
            const isStaff = idTokenResult.claims.staff === true;
            
            console.log('Current user claims:', {
                admin: isAdmin,
                manager: isManager,
                staff: isStaff,
                allClaims: idTokenResult.claims
            });
            
            // For most admin operations, at least admin claim is required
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
            
            // Check if 2FA is enabled for this user by calling the Cloud Function
            const functions = getFunctions();
            
            // Set the correct region for functions
            functions.region = 'us-central1';
            
            const create2FALoginSession = httpsCallable(functions, 'create2FALoginSession');
            
            try {
                const sessionResult: any = await create2FALoginSession({
                    userId: userId
                });
                
                // If 2FA is required, we need to handle the 2FA flow
                if (sessionResult.data.requiresTwoFA) {
                    // Store session info in the app state for 2FA verification
                    // DO NOT set currentUser - let ERPWrapper handle user profile loading
                    set({ 
                        pending2FASession: sessionResult.data
                    });
                    
                    // Return a special value to indicate 2FA is required
                    return { requires2FA: true, user: null, sessionId: sessionResult.data.sessionId, success: true };
                }
            } catch (sessionError) {
                console.error('Error checking 2FA status:', sessionError);
                // If there's an error checking 2FA status, continue with normal login
            }
            
            // Firebase Auth succeeded - resolve immediately
            // User profile loading is handled separately by onAuthStateChanged in ERPWrapper
            console.log('Firebase Auth successful, login resolved immediately');
            
            // Check if user is a customer
            try {
                const customerDoc = await getDoc(doc(db, 'customers', userId));
                if (customerDoc.exists()) {
                    const customerData = customerDoc.data();
                    
                    // Check if customer is approved
                    if (customerData.status === 'pending') {
                        await auth.signOut();
                        return { success: false, error: 'Your account is pending approval. Please wait for admin approval.' };
                    }
                    
                    if (customerData.status === 'blocked') {
                        await auth.signOut();
                        return { success: false, error: 'Your account has been blocked. Please contact support.' };
                    }
                    
                    // Create a minimal user object with customer role
                    const customerUser: User = {
                        id: userId,
                        name: customerData.name || 'Customer',
                        email: customerData.email || '',
                        username: customerData.email?.split('@')[0] || userId,
                        role: 'customer',
                        branchId: undefined
                    };
                    // Set as current user directly
                    set({ currentUser: customerUser });
                    return { success: true, user: customerUser, isCustomer: true };
                }
            } catch (customerCheckError) {
                console.error('Error checking customer status:', customerCheckError);
            }
            
            // Force refresh the authentication token to ensure latest claims are loaded
            try {
                await userCredential.user.getIdToken(true); // Force refresh token to get latest claims
                console.log('Authentication token refreshed with latest claims');
            } catch (refreshError) {
                console.error('Error refreshing auth token:', refreshError);
            }
            
            // Return success - user profile loading happens elsewhere
            return { success: true, user: null }; // User profile will be loaded by ERPWrapper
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
            const functions = getFunctions();
            functions.region = 'us-central1';
            
            const verify2FAToken = httpsCallable(functions, 'verify2FAToken');
            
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
                await signOut(auth);
            }
        } catch(e) {
            console.error("Firebase signout failed:", e);
        }
        set({ currentUser: null, cart: [] });
    },

    // --- Branch & Settings ---
    setCurrentBranch: (id) => set({ currentBranchId: id }),
    updateAppSettings: async (section, settings) => {
        // First update local state
        set((state) => ({ appSettings: { ...state.appSettings, [section]: { ...state.appSettings[section], ...settings } } }));
            
        // Then save to Firestore
        try {
            const currentState = get()
            const settingsRef = doc(db, 'settings', 'appSettings');
            await setDoc(settingsRef, {
                ...currentState.appSettings,
                updatedAt: serverTimestamp()
            }, { merge: true });
            console.log('Settings saved to Firestore:', section);
        } catch (error) {
            console.error('Error saving settings to Firestore:', error);
        }
    },
// Load app settings from Firestore
    loadAppSettings: async () => {
        try {
            const settingsDoc = await getDoc(doc(db, 'settings', 'appSettings'));
            if (settingsDoc.exists()) {
                const data = settingsDoc.data();
                set((state) => ({ 
                    appSettings: { ...state.appSettings, ...data }
                }));
                console.log('App settings loaded from Firestore');
            } else {
                console.log('No app settings found in Firestore, using defaults');
            }
        } catch (error) {
            console.error('Error loading app settings:', error);
        }
    },
    updateVozzSettings: async (settings) => {
        const currentState = get();
        const currentVozzSettings = currentState.appSettings.ai?.vozz || {};
        const newVozzSettings = { ...currentVozzSettings, ...settings };
        
        set((state) => ({ 
            appSettings: { 
                ...state.appSettings, 
                ai: { 
                    ...state.appSettings.ai, 
                    vozz: newVozzSettings 
                } 
            } 
        }));
        
        try {
            const settingsRef = doc(db, 'settings', 'appSettings');
            await setDoc(settingsRef, {
                ...currentState.appSettings,
                ai: {
                    ...currentState.appSettings.ai,
                    vozz: newVozzSettings
                },
                updatedAt: serverTimestamp()
            }, { merge: true });
            console.log('Vozz settings saved to Firestore');
        } catch (error) {
            console.error('Error saving Vozz settings to Firestore:', error);
        }
    },
    // Load company info from Firestore
    loadCompanyInfo: async () => {
        try {
            const companyDoc = await getDoc(doc(db, 'settings', 'company'));
            if (companyDoc.exists()) {
                const data = companyDoc.data() as CompanyInfo;
                set({ companyInfo: data });
                console.log('Company info loaded from Firestore');
            }
        } catch (error) {
            console.error('Error loading company info:', error);
        }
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
        if (!db) return;
        
        try {
            const mainBranchRef = doc(db, 'branches', 'MAIN');
            const mainBranchDoc = await getDoc(mainBranchRef);
            
            if (!mainBranchDoc.exists()) {
                // Create MAIN branch with default values
                const defaultMainBranch = {
                    id: 'MAIN',
                    name: 'Main Store',
                    address: 'HQ',
                    phone: '',
                    email: '',
                    isActive: true,
                    createdAt: serverTimestamp()
                };
                
                await setDoc(mainBranchRef, defaultMainBranch);
                console.log('MAIN branch created in Firestore');
                // Note: subscribeToBranches will automatically update local state
            }
            // If MAIN exists in Firestore, subscribeToBranches will handle local state
        } catch (error) {
            console.error('Error initializing MAIN branch:', error);
        }
    },

    // Update company info
    updateCompanyInfo: async (info) => {
        try {
            // Save to Firestore - use setDoc with merge to create if not exists
            const companyRef = doc(db, 'settings', 'company');
            await setDoc(companyRef, {
                ...info,
                updatedAt: serverTimestamp()
            }, { merge: true });
            // Update local state
            set({ companyInfo: info });
            console.log('Company info saved to Firestore');
        } catch (error) {
            console.error('Error saving company info:', error);
            // Still update local state
            set({ companyInfo: info });
        }
    },
    updateSocialLinks: async (links) => {
        try {
            const currentState = get();
            const updatedCompanyInfo = {
                ...currentState.companyInfo,
                socialLinks: links
            };
            
            const companyRef = doc(db, 'settings', 'company');
            await setDoc(companyRef, {
                ...updatedCompanyInfo,
                updatedAt: serverTimestamp()
            }, { merge: true });
            
            set({ companyInfo: updatedCompanyInfo });
            console.log('Social links saved to Firestore');
        } catch (error) {
            console.error('Error saving social links:', error);
            const currentState = get();
            set({ 
                companyInfo: { 
                    ...currentState.companyInfo, 
                    socialLinks: links 
                } 
            });
        }
    },
    addBranch: async (branch) => {
        try {
            // Generate a unique ID for the branch
            const branchId = `BR-${Date.now()}${Math.floor(Math.random() * 1000)}`;
            
            // Add to Firestore only - the onSnapshot listener will update local state
            if (db) {
                await addDoc(collection(db, 'branches'), {
                    ...branch,
                    id: branchId,
                    createdAt: serverTimestamp()
                });
            }
        } catch (error) {
            console.error("Error adding branch:", error);
            throw error;
        }
    },
    updateBranch: async (branch) => {
        try {
            // Update in Firestore - use setDoc with merge to create if not exists
            if (db) {
                const docRef = doc(db, 'branches', branch.id);
                const { id, ...data } = branch; 
                
                // Clean the branch data to remove undefined values before sending to Firestore
                const cleanedData = JSON.parse(JSON.stringify(data));
                
                await setDoc(docRef, cleanedData, { merge: true });
            }
            
            // Update local state
            set((state) => ({ branches: state.branches.map(b => b.id === branch.id ? branch : b) }));
        } catch (error) {
            console.error("Error updating branch:", error);
            throw error;
        }
    },
    deleteBranch: async (id) => {
        try {
            // Delete from Firestore
            if (db) {
                await deleteDoc(doc(db, 'branches', id));
            }
            
            // Update local state
            set((state) => ({ branches: state.branches.filter(b => b.id !== id) }));
        } catch (error) {
            console.error("Error deleting branch:", error);
            throw error;
        }
    },

     // --- Products ---
     addProduct: async (product) => {
        const tempId = `PROD-${Date.now()}${Math.floor(Math.random() * 1000)}`;

        try {
            console.log('Attempting to add product:', product);
            console.log('Firebase DB object:', db);
            console.log('DB type:', typeof db);
            
            // Ensure variants have proper quantities and initialize branch stock
            const currentBranchId = get().currentBranchId;
            const productWithDefaults = {
                ...product,
                variants: product.variants?.map(variant => {
                    // Initialize branchStock with current branch quantity - create a copy to avoid mutating original
                    const branchStock = {...(variant.branchStock || {})};
                    const safeQuantity = Math.max(0, variant.quantity ?? 0);
                                    
                    // Generate individual item tracking data
                    const individualItemData = buildIndividualItemData(variant, safeQuantity);
                                    
                    if (currentBranchId !== 'all' && !(currentBranchId in branchStock)) {
                        branchStock[currentBranchId] = safeQuantity;
                    }
                    
                    return {
                        ...variant,
                        quantity: safeQuantity,
                        branchStock,
                        // Add individual item tracking data
                        individualItems: individualItemData.individualItems,
                        availableItems: individualItemData.availableItems,
                        soldItems: individualItemData.soldItems
                    };
                }) || []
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
                const hasStaffPermissions = tokenResult.claims.staff === true || tokenResult.claims.admin === true || tokenResult.claims.manager === true;
                
                if (!hasStaffPermissions) {
                    throw new Error('Insufficient permissions to add products. User must have staff, manager, or admin role.');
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
            
            const batch = writeBatch(db);
            batch.set(docRef, cleanedProduct);
            
            // Create initial inventory logs for new product variants
            const currentStoreState = get();
            const storeCurrentUser = currentStoreState.currentUser;
            const storeBranches = currentStoreState.branches;
            
            if (storeCurrentUser) {
                for (const variant of cleanedProduct.variants) {
                    const initialLog = {
                        id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                        productId: docRef.id,
                        variantId: variant.id || '',
                        productName: cleanedProduct.name,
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
                        id: docRef.id,
                        createdAt: new Date(),
                        updatedAt: new Date(),
                        isNewlyAdded: true
                    }];
                } else {
                    // Product already exists, update it instead of duplicating
                    newProducts = state.products.map(p => 
                        p.id === docRef.id ? { ...p, ...productWithDefaults, id: docRef.id, isNewlyAdded: true } : p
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
                const currentBranchId = get().currentBranchId;
                const productWithDefaults = {
                    ...product,
                    variants: product.variants?.map(variant => {
                        // Initialize branchStock with current branch quantity - create a copy to avoid mutating original
                        const branchStock = {...(variant.branchStock || {})};
                        const safeQuantity = Math.max(0, variant.quantity ?? 0);
                                        
                        // Generate individual item tracking data
                        const individualItemData = buildIndividualItemData(variant, safeQuantity);
                                        
                        if (currentBranchId !== 'all' && !(currentBranchId in branchStock)) {
                            branchStock[currentBranchId] = safeQuantity;
                        }
                        
                        return {
                            ...variant,
                            quantity: safeQuantity,
                            branchStock,
                            // Add individual item tracking data
                            individualItems: individualItemData.individualItems,
                            availableItems: individualItemData.availableItems,
                            soldItems: individualItemData.soldItems
                        };
                    }) || []
                };
                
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

        const currentBranchId = get().currentBranchId;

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
                const quantity = Math.max(0, Number.isFinite(Number(v?.quantity)) ? Number(v.quantity) : 0);
                const branchStock = { ...(v?.branchStock || {}) };
                if (currentBranchId && currentBranchId !== 'all' && !(currentBranchId in branchStock)) {
                    branchStock[currentBranchId] = quantity;
                }

                return {
                    ...v,
                    id: variantId,
                    productId,
                    quantity,
                    costPrice: Number.isFinite(Number(v?.costPrice)) ? Number(v.costPrice) : 0,
                    salePrice: Number.isFinite(Number(v?.salePrice)) ? Number(v.salePrice) : 0,
                    wholesalePrice: Number.isFinite(Number(v?.wholesalePrice)) ? Number(v.wholesalePrice) : 0,
                    ecommercePrice: v?.ecommercePrice !== undefined && Number.isFinite(Number(v.ecommercePrice)) ? Number(v.ecommercePrice) : undefined,
                    branchStock: Object.keys(branchStock).length ? branchStock : undefined
                };
            });

            return {
                ...p,
                id: productId,
                variants,
                images: Array.isArray(p?.images) ? p.images : [],
                createdAt: p?.createdAt ?? new Date(),
                updatedAt: new Date(),
                branchId: currentBranchId
            };
        });

        await ensureCustomerIdsExist(normalizedProducts.map(p => p.customerId));

        // Optimistically update local state, but prevent duplicates
        set((state) => {
            const next = [...state.products];
            normalizedProducts.forEach((product) => {
                const existingIndex = next.findIndex((existing) => existing.id === product.id);
                if (existingIndex === -1) {
                    next.push(product);
                } else {
                    next[existingIndex] = { ...next[existingIndex], ...product };
                }
            });
            return { products: next };
        });

        // Save to Firestore (use product.id as the document id)
        if (db) {
            const chunkSize = 450;
            for (let i = 0; i < normalizedProducts.length; i += chunkSize) {
                const batch = writeBatch(db);
                normalizedProducts.slice(i, i + chunkSize).forEach((p) => {
                    const cleaned = stripUndefined(p);
                    const ref = doc(db, 'products', p.id);
                    batch.set(ref, cleaned, { merge: true });
                });
                await batch.commit();
            }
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
    addHistoryLog: (log) => {
        const newLog = { ...log, id: `HL-${Date.now()}${Math.floor(Math.random() * 1000)}`, date: new Date() };
        set(state => ({ historyLogs: [newLog, ...state.historyLogs] }));
    },

    // --- POS Cart ---
    addToCart: (variant: ProductVariant, productName: string) => set((state) => {
        const existing = state.cart.find(i => i.id === variant.id);
        if (existing) {
            return { cart: state.cart.map(i => i.id === variant.id ? { ...i, cartQuantity: i.cartQuantity + 1 } : i) };
        }
        return { cart: [...state.cart, { ...variant, cartQuantity: 1, productName } as CartItem] };
    }),
    removeFromCart: (itemId) => set((state) => ({ cart: state.cart.filter(i => i.id !== itemId) })),
    updateCartQuantity: (itemId, quantity) => set((state) => quantity <= 0 ? { cart: state.cart.filter(i => i.id !== itemId) } : { cart: state.cart.map(i => i.id === itemId ? { ...i, cartQuantity: quantity } : i) }),
    updateCartItemPrice: (itemId, price) => set((state) => ({ cart: state.cart.map(i => i.id === itemId ? { ...i, salePrice: price } : i) })),
    clearCart: () => set({ cart: [] }),
    setPosCustomer: (customerId) => set({ currentCustomerId: customerId }),

    // --- Sales Processing ---
    processSale: (cart, type, discount, paymentMethod, notes, customerId, staffId, channel, fulfillmentStatus, splitPayments, tip) => {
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
        
        const subtotal = Math.round(cart.reduce((sum, item) => sum + item.salePrice * item.cartQuantity, 0) * 100) / 100;
        const total = discount.type === 'percentage' ? Math.round(subtotal * (1 - discount.value / 100) * 100) / 100 : Math.round((subtotal - discount.value) * 100) / 100;
        const tax = 0;
        
        // Generate sale ID before async operation to avoid "pending" issue
        const saleId = generateSaleId();
        
        // Optimistic object for UI immediate return
        const newSaleObj: any = {
            id: saleId,
            date: new Date(),
            type,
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
            staffId: staffId || '',
            staffName: get().users.find(u => u.id === staffId)?.name || 'Staff',
            branchId: get().currentBranchId,
            notes,
            channel: channel || 'POS',
            fulfillmentStatus: fulfillmentStatus || 'Delivered',
            totalCost: Math.round(cart.reduce((sum, item) => sum + (item.costPrice || 0) * item.cartQuantity, 0) * 100) / 100,
            profit: Math.round((total - cart.reduce((sum, item) => sum + (item.costPrice || 0) * item.cartQuantity, 0)) * 100) / 100,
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
                
                // 1. Create Sale Record with pre-generated ID
                const saleRef = doc(db, 'sales', saleId);
                
                // Clean the sale object to remove undefined values before sending to Firestore
                const cleanedSaleObj = JSON.parse(JSON.stringify({
                    ...newSaleObj,
                    date: Timestamp.fromDate(newSaleObj.date),
                    items: cart, // Note: Nested objects work in Firestore
                    splitPayments: splitPayments || [],
                    tip: tip || null
                }));
                
                console.log('🧹 Cleaned sale object for Firestore:', cleanedSaleObj);
                
                batch.set(saleRef, cleanedSaleObj);

                // 2. Update Product Stock and Individual Items
                // We'll update individual items after the batch commit
                cart.forEach(item => {
                    // Create inventory log
                    const logRef = doc(collection(db, 'inventoryLogs'));
                    const logType = type === 'Return' ? 'Return' : 'Sale';
                    const quantityChange = type === 'Return' ? item.cartQuantity : -item.cartQuantity;
                    
                    // Calculate cost impact for financial tracking
                    const costImpact = (item.costPrice || 0) * item.cartQuantity;
                    
                    batch.set(logRef, {
                        productId: item.productId,
                        variantId: item.id,
                        branchId: get().currentBranchId,
                        type: logType,
                        quantityChange: quantityChange,
                        costImpact: type === 'Return' ? -costImpact : costImpact, // Negative for sales, positive for returns
                        notes: `${type} ${saleRef.id}`,
                        date: Timestamp.now()
                    });
                });
                
                // After batch commit, update individual item tracking
                batch.commit().then(async () => {
                    // Now update individual items for each item in the cart
                    for (const item of cart) {
                        try {
                            // Get the current product to access individual item tracking
                            const productRef = doc(db, 'products', item.productId);
                            const productSnap = await getDoc(productRef);
                            
                            if (productSnap.exists()) {
                                const productData = productSnap.data();
                                const variants = [...productData.variants]; // Create a copy
                                const variantIndex = variants.findIndex((v: any) => v.id === item.id);
                                
                                if (variantIndex !== -1) {
                                    // Get the current variant
                                    const currentVariant = variants[variantIndex];
                                    
                                    // Update individual items based on sale or return
                                    let updatedVariant;
                                    if (type === 'Return') {
                                        // For returns, restock items
                                        updatedVariant = restockIndividualItems(currentVariant, item.cartQuantity);
                                    } else {
                                        // For sales, sell items
                                        updatedVariant = sellIndividualItems(currentVariant, item.cartQuantity, saleRef.id);
                                    }
                                    
                                    // Update the variant in the product data
                                    variants[variantIndex] = updatedVariant;
                                    
                                    // Update the product in Firestore
                                    await updateDoc(productRef, {
                                        variants: variants
                                    });
                                    
                                    // Update local state
                                    set((state) => ({
                                        products: state.products.map(p => 
                                            p.id === item.productId 
                                                ? { ...p, variants: variants }
                                                : p
                                        )
                                    }));
                                }
                            }
                        } catch (error) {
                            console.error('Error updating individual items for sale:', error);
                        }
                    }
                }).catch(error => {
                    console.error('Error committing batch for individual item tracking:', error);
                });

                if (type === 'Credit' && customerId) {
                    const customerRef = doc(db, 'customers', customerId);
                    // Would use increment here in real implementation
                    // batch.update(customerRef, { creditBalance: increment(total) });
                }

                // Commit the initial batch (sale record and inventory logs)
                // Note: batch is already committed via .then() above at line ~1851
                // This is intentionally left as a marker - do NOT commit again
                console.log('✅ Sale saved successfully to Firestore with ID:', saleRef.id);
                
                // Update local state optimistically
                const newSaleWithId = { ...newSaleObj, id: saleRef.id };
                get().setSales([...get().sales, newSaleWithId]);
                
                // Force refresh to ensure listeners pick up the change
                setTimeout(() => {
                    console.log('🔄 Triggering manual sales refresh after save');
                    const currentSales = get().sales;
                    get().setSales([...currentSales]);
                }, 100);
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
            const hasStaffPermissions = tokenResult.claims.staff === true || tokenResult.claims.admin === true || tokenResult.claims.manager === true;
            
            if (!hasStaffPermissions) {
                throw new Error('Insufficient permissions to add customers. User must have staff, manager, or admin role.');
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
            }
        } catch (e) {
            console.error("Error adding customer:", e);
            // Revert local state on error
            set((state) => ({
                customers: state.customers.filter(c => c.id !== newCustomer.id)
            }));
            throw e;
        }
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
        // Store for potential rollback
        const customerToDelete = get().customers.find(c => c.id === id);

        // Optimistically update local state
        set((state) => ({
            customers: state.customers.filter(c => c.id !== id)
        }));

        // Delete from Firestore
        try {
            if (db) {
                await deleteDoc(doc(db, 'customers', id));
            }
        } catch (e) {
            console.error("Error deleting customer:", e);
            // Restore local state on error
            if (customerToDelete) {
                set((state) => ({ customers: [...state.customers, customerToDelete] }));
            }
            throw e;
        }
    },
    addCustomerNote: async (customerId, text) => {
        // Complex object update, simplified here. Real app would sub-collection or arrayUnion
    },
    processDebtPayment: (customerId, amount, notes) => {
        // This would be implemented in a real backend
    },

    // --- Expenses & Tasks ---
    addExpense: async (expense) => {
        // Ensure the user's authentication token is fresh to have latest custom claims
        if (auth.currentUser) {
            try {
                await auth.currentUser.getIdToken(true); // Force refresh token to get latest claims
                console.log('Authentication token refreshed with latest claims before adding expense');
            } catch (refreshError) {
                console.error('Error refreshing auth token before adding expense:', refreshError);
            }
            
            // Check if the user has the required manager permissions (according to rules, only managers can create expenses)
            const tokenResult = await auth.currentUser.getIdTokenResult();
            const hasManagerPermissions = tokenResult.claims.admin === true || tokenResult.claims.manager === true;
            
            if (!hasManagerPermissions) {
                throw new Error('Insufficient permissions to add expenses. User must have manager or admin role.');
            }
        } else {
            throw new Error('User not authenticated. Please log in first.');
        }
        
        if (db) {
            
            // Clean the expense data to remove undefined values before sending to Firestore
            const cleanedExpense = JSON.parse(JSON.stringify({
                ...expense,
                branchId: get().currentBranchId,
                date: Timestamp.fromDate(expense.date || new Date())
            }));
            
            await addDoc(collection(db, 'expenses'), cleanedExpense);
        }
    },
    updateExpense: async (id, updates) => {
        if (db) {
            const ref = doc(db, 'expenses', id);
            
            // Clean the updates data to remove undefined values before sending to Firestore
            const cleanedUpdates = JSON.parse(JSON.stringify(updates));
            
            await updateDoc(ref, cleanedUpdates);
        }
    },
    deleteExpense: async (id) => {
        if (db) {
            await deleteDoc(doc(db, 'expenses', id));
        }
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
            const hasStaffPermissions = tokenResult.claims.staff === true || tokenResult.claims.admin === true || tokenResult.claims.manager === true;
            
            if (!hasStaffPermissions) {
                throw new Error('Insufficient permissions to add tasks. User must have staff, manager, or admin role.');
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
        // Optimistically update local state
        set((state) => ({
            tasks: state.tasks.filter(task => task.id !== taskId)
        }));

        // Delete from Firestore
        if (db) {
            try {
                await deleteDoc(doc(db, 'tasks', taskId));
            } catch (error) {
                console.error("Error deleting task:", error);
                // Restore local state on error
                const taskToRestore = get().tasks.find(t => t.id === taskId);
                if (taskToRestore) {
                    set((state) => ({ tasks: [...state.tasks, taskToRestore] }));
                }
                throw error;
            }
        }
    },

    // --- Users ---
    addUser: async (user) => {
        // Ensure all required fields are present with defaults
        const userWithDefaults = {
            name: '',
            username: '',
            role: 'staff', // Default role
            branchId: 'MAIN', // Default branch
            email: '', // Add email field which might be used for matching
            ...user
        };
            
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
                
                // Check if user has admin privileges (multiple checks for reliability)
                const hasAdminClaim = decodedToken.claims.admin === true;
                const hasManagerClaim = decodedToken.claims.manager === true;
                
                // For creating users, admin and manager claims are typically required
                if (!hasAdminClaim) {
                    console.error('User does not have admin claims after refresh:', decodedToken.claims);
                    throw new Error('User does not have admin claims. Please log out and log back in to refresh your permissions.');
                }
                
                // Additional check for super admin creating other super admins
                const targetRole = userWithDefaults.role;
                if (targetRole === 'super-admin' && !(hasAdminClaim && hasManagerClaim)) {
                    console.error('Only super admins (admin + manager claims) can create other super admins');
                    throw new Error('Only super admins can create other super admins');
                }
                
                console.log('User has proper admin claims, proceeding with createUser call');
            }
        } catch (refreshError) {
            console.error('Error refreshing token before createUser:', refreshError);
            throw refreshError; // Re-throw so the UI can handle the error
        }
        
        // Call the Cloud Function to create the user in both Auth and Firestore
        try {
            let email = userWithDefaults.email;
            if (!email) {
                // Use the username to create an email with the proper domain
                email = `${userWithDefaults.username}@jm505.com`;
            }
            
            // Get functions instance with explicit region
            const functions = getFunctions();
            functions.region = 'us-central1'; // Ensure the correct region is used
            
            const callable = httpsCallable(functions, 'createUser');
            const result: any = await callable({
                email: email,
                password: user.password,
                name: userWithDefaults.name,
                role: userWithDefaults.role,
                branchId: userWithDefaults.branchId,
                username: userWithDefaults.username
            });
                
            // Add the user to local state with the UID from Firebase Auth
            set((state) => ({ 
                users: [...state.users, { 
                    ...userWithDefaults,
                    id: result.data.uid,
                    email: email, // Ensure email is set in the local state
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
            branchId: 'MAIN', // Default branch
            ...user
        };

        // Check if role or branchId changed BEFORE optimistic update
        const currentUser = get().users.find(u => u.id === id);
        const roleChanged = currentUser && currentUser.role !== user.role;
        const branchChanged = currentUser && currentUser.branchId !== user.branchId;

        console.log(`Updating user ${id}: role changed: ${roleChanged}, branch changed: ${branchChanged}`);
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
                const functions = getFunctions();
                functions.region = 'us-central1'; // Ensure the correct region is used
                
                const callable = httpsCallable(functions, 'updateUserProfile');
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
            if (roleChanged || branchChanged) {
                console.log(`Updating custom claims for user ${id}: role=${user.role}, branch=${user.branchId}`);
                // Call the Cloud Function to update custom claims
                try {
                    const functions = getFunctions();
                    const updateClaims = httpsCallable(functions, 'updateUserClaims');
                    const claimsResult = await updateClaims({
                        userId: id,
                        role: user.role,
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
        // Find the user before deletion to enable rollback if needed
        const userToDelete = get().users.find(u => u.id === id);
        
        // Optimistically update local state
        set(state => ({ users: state.users.filter(u => u.id !== id) }));
        
        try {
            // Get functions instance with explicit region
            const functions = getFunctions();
            functions.region = 'us-central1'; // Ensure the correct region is used
            
            const callable = httpsCallable(functions, 'deleteUser');
            const result = await callable({ userId: id });
            
            console.log('User deleted successfully from both Auth and Firestore:', result.data);
        } catch (error: any) {
            console.error("Error deleting user via Cloud Function:", error);
            
            // Revert optimistic update if there was an error
            if (userToDelete) {
                set(state => ({ users: [...state.users, userToDelete] }));
            }
            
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
                }
            }
            
            console.error('Specific error message:', errorMessage);
            throw new Error(errorMessage); // Re-throw with more specific error message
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
        try {
            const state = get();
            if (!state.shopeeSettings.isConnected) return;
            
            const ShopeeAPI = (await import('../utils/marketplace/shopeeAPI')).default;
            const shopeeAPI = new ShopeeAPI({
                partnerId: state.shopeeSettings.partnerId,
                secretKey: state.shopeeSettings.secretKey,
                shopId: state.shopeeSettings.shopId
            });
            
            const { orders } = await shopeeAPI.fetchOrders({ pageSize: 100 });
            
            set((s) => ({
                shopeeOrders: orders.map((o: any) => ({
                    orderSn: o.order_sn,
                    orderStatus: o.order_status,
                    createTime: o.create_time,
                    totalAmount: o.total_amount,
                    buyerUsername: o.buyer_username,
                    items: o.items || []
                }))
            }));
            
            // Add notification
            const newNotif = {
                id: `NOTIF-${Date.now()}`,
                type: 'success' as const,
                title: 'Shopee Sync',
                message: `Successfully synced ${orders.length} orders`,
                timestamp: new Date(),
                read: false
            };
            set((s) => ({ notifications: [newNotif, ...s.notifications] }));
        } catch (error: any) {
            console.error('Shopee sync error:', error);
            const newNotif = {
                id: `NOTIF-${Date.now()}`,
                type: 'error' as const,
                title: 'Shopee Sync Failed',
                message: error.message || 'Failed to sync Shopee orders',
                timestamp: new Date(),
                read: false
            };
            set((s) => ({ notifications: [newNotif, ...s.notifications] }));
        }
    },
    shipShopeeOrder: (sn, tracking) => set((state) => ({ shopeeOrders: state.shopeeOrders.map(o => o.orderSn === sn ? { ...o, orderStatus: 'SHIPPED', trackingNumber: tracking } : o) })),
    
    updateLazadaSettings: (settings) => set((state) => ({ lazadaSettings: { ...state.lazadaSettings, ...settings } })),
    syncLazadaOrders: async () => {
        try {
            const state = get();
            if (!state.lazadaSettings.isConnected) return;
            
            const LazadaAPI = (await import('../utils/marketplace/lazadaAPI')).default;
            const lazadaAPI = new LazadaAPI({
                appKey: state.lazadaSettings.appKey,
                appSecret: state.lazadaSettings.appSecret,
                accessToken: state.lazadaSettings.accessToken
            });
            
            const { orders, total } = await lazadaAPI.fetchOrders({ limit: 100 });
            
            set((s) => ({
                lazadaOrders: orders.map((o: any) => ({
                    orderId: o.order_id,
                    status: o.status,
                    price: o.price,
                    createdAt: o.created_at,
                    customerName: o.customer_name,
                    items: o.items || []
                }))
            }));
            
            const newNotif = {
                id: `NOTIF-${Date.now()}`,
                type: 'success' as const,
                title: 'Lazada Sync',
                message: `Successfully synced ${orders.length} orders`,
                timestamp: new Date(),
                read: false
            };
            set((s) => ({ notifications: [newNotif, ...s.notifications] }));
        } catch (error: any) {
            console.error('Lazada sync error:', error);
            const newNotif = {
                id: `NOTIF-${Date.now()}`,
                type: 'error' as const,
                title: 'Lazada Sync Failed',
                message: error.message || 'Failed to sync Lazada orders',
                timestamp: new Date(),
                read: false
            };
            set((s) => ({ notifications: [newNotif, ...s.notifications] }));
        }
    },
    shipLazadaOrder: (id, tracking) => set((state) => ({ lazadaOrders: state.lazadaOrders.map(o => o.orderId === id ? { ...o, status: 'shipped' } : o) })),
    
    updateMetaSettings: (settings) => set((state) => ({ metaSettings: { ...state.metaSettings, ...settings } })),
    syncMetaCatalog: async () => {
        try {
            const state = get();
            if (!state.metaSettings.isConnected) return;
            
            const MetaAPI = (await import('../utils/marketplace/metaAPI')).default;
            const metaAPI = new MetaAPI({
                accessToken: state.metaSettings.accessToken,
                catalogId: state.metaSettings.catalogId,
                pageId: state.metaSettings.pageId,
                businessId: state.metaSettings.businessId,
                pixelId: state.metaSettings.pixelId
            });
            
            const { products } = await metaAPI.fetchCatalogProducts({ limit: 100 });
            
            set((s) => ({
                products: s.products.map(p => ({
                    ...p,
                    // Update products with Meta catalog data if matching
                }))
            }));
            
            const newNotif = {
                id: `NOTIF-${Date.now()}`,
                type: 'success' as const,
                title: 'Meta Catalog Sync',
                message: `Successfully synced ${products.length} products`,
                timestamp: new Date(),
                read: false
            };
            set((s) => ({ notifications: [newNotif, ...s.notifications] }));
        } catch (error: any) {
            console.error('Meta sync error:', error);
            const newNotif = {
                id: `NOTIF-${Date.now()}`,
                type: 'error' as const,
                title: 'Meta Sync Failed',
                message: error.message || 'Failed to sync Meta catalog',
                timestamp: new Date(),
                read: false
            };
            set((s) => ({ notifications: [newNotif, ...s.notifications] }));
        }
    },

    updateTikTokSettings: (settings) => set((state) => ({ tikTokSettings: { ...state.tikTokSettings, ...settings } })),
    syncTikTokOrders: async () => {
        try {
            const state = get();
            if (!state.tikTokSettings.isConnected) return;
            
            const TikTokAPI = (await import('../utils/marketplace/tiktokAPI')).default;
            const tiktokAPI = new TikTokAPI({
                appKey: state.tikTokSettings.appKey,
                appSecret: state.tikTokSettings.appSecret,
                accessToken: state.tikTokSettings.accessToken,
                shopId: state.tikTokSettings.shopId
            });
            
            const { orders } = await tiktokAPI.fetchOrders({ pageSize: 100 });
            
            set((s) => ({
                tikTokOrders: orders.map((o: any) => ({
                    orderId: o.order_id,
                    orderStatus: o.order_status,
                    createTime: o.create_time,
                    totalAmount: o.total_amount,
                    buyerName: o.buyer_name,
                    lineItems: o.line_items || []
                }))
            }));
            
            const newNotif = {
                id: `NOTIF-${Date.now()}`,
                type: 'success' as const,
                title: 'TikTok Sync',
                message: `Successfully synced ${orders.length} orders`,
                timestamp: new Date(),
                read: false
            };
            set((s) => ({ notifications: [newNotif, ...s.notifications] }));
        } catch (error: any) {
            console.error('TikTok sync error:', error);
            const newNotif = {
                id: `NOTIF-${Date.now()}`,
                type: 'error' as const,
                title: 'TikTok Sync Failed',
                message: error.message || 'Failed to sync TikTok orders',
                timestamp: new Date(),
                read: false
            };
            set((s) => ({ notifications: [newNotif, ...s.notifications] }));
        }
    },
    shipTikTokOrder: (id, tracking) => set((state) => ({ tikTokOrders: state.tikTokOrders.map(o => o.orderId === id ? { ...o, orderStatus: 'DELIVERED', trackingNumber: tracking } : o) })),

    // Marketing Content Sync Functions
    syncProductMarketingToShopee: async (productId: string) => {
        try {
            const state = get();
            if (!state.shopeeSettings.isConnected) return;
            
            // Get the product
            const product = state.products.find(p => p.id === productId);
            if (!product) {
                throw new Error('Product not found');
            }
            
            const ShopeeAPI = (await import('../utils/marketplace/shopeeAPI')).default;
            const shopeeAPI = new ShopeeAPI({
                partnerId: state.shopeeSettings.partnerId,
                secretKey: state.shopeeSettings.secretKey,
                shopId: state.shopeeSettings.shopId
            });
            
            // Sync each variant's marketing content
            const results = [];
            for (const variant of product.variants) {
                const marketingData = {
                    name: variant.marketingTitle || product.marketingContent?.title || `${product.name} - ${variant.name}`,
                    description: variant.marketingDescription || product.marketingContent?.description || product.description,
                    tags: variant.marketingTags || (product.marketingContent?.title ? [product.marketingContent.title] : []) ||
                          [product.brand, product.category, product.model].filter(Boolean) as string[]
                };
                
                const result = await shopeeAPI.updateProductMarketing(variant.id, marketingData);
                results.push(result);
            }
            
            const successCount = results.filter(r => r).length;
            const newNotif = {
                id: `NOTIF-${Date.now()}`,
                type: 'success' as const,
                title: 'Shopee Marketing Sync',
                message: `Successfully synced marketing content for ${successCount} variants`,
                timestamp: new Date(),
                read: false
            };
            set((s) => ({ notifications: [newNotif, ...s.notifications] }));
        } catch (error: any) {
            console.error('Shopee marketing sync error:', error);
            const newNotif = {
                id: `NOTIF-${Date.now()}`,
                type: 'error' as const,
                title: 'Shopee Marketing Sync Failed',
                message: error.message || 'Failed to sync marketing content to Shopee',
                timestamp: new Date(),
                read: false
            };
            set((s) => ({ notifications: [newNotif, ...s.notifications] }));
        }
    },

    syncProductMarketingToLazada: async (productId: string) => {
        try {
            const state = get();
            if (!state.lazadaSettings.isConnected) return;
            
            // Get the product
            const product = state.products.find(p => p.id === productId);
            if (!product) {
                throw new Error('Product not found');
            }
            
            const LazadaAPI = (await import('../utils/marketplace/lazadaAPI')).default;
            const lazadaAPI = new LazadaAPI({
                appKey: state.lazadaSettings.appKey,
                appSecret: state.lazadaSettings.appSecret,
                accessToken: state.lazadaSettings.accessToken
            });
            
            // Sync each variant's marketing content
            const results = [];
            for (const variant of product.variants) {
                const marketingData = {
                    name: variant.marketingTitle || product.marketingContent?.title || `${product.name} - ${variant.name}`,
                    description: variant.marketingDescription || product.marketingContent?.description || product.description,
                    tags: variant.marketingTags || (product.marketingContent?.title ? [product.marketingContent.title] : []) ||
                          [product.brand, product.category, product.model].filter(Boolean) as string[]
                };
                
                const result = await lazadaAPI.updateProductMarketing(variant.id, marketingData);
                results.push(result);
            }
            
            const successCount = results.filter(r => r).length;
            const newNotif = {
                id: `NOTIF-${Date.now()}`,
                type: 'success' as const,
                title: 'Lazada Marketing Sync',
                message: `Successfully synced marketing content for ${successCount} variants`,
                timestamp: new Date(),
                read: false
            };
            set((s) => ({ notifications: [newNotif, ...s.notifications] }));
        } catch (error: any) {
            console.error('Lazada marketing sync error:', error);
            const newNotif = {
                id: `NOTIF-${Date.now()}`,
                type: 'error' as const,
                title: 'Lazada Marketing Sync Failed',
                message: error.message || 'Failed to sync marketing content to Lazada',
                timestamp: new Date(),
                read: false
            };
            set((s) => ({ notifications: [newNotif, ...s.notifications] }));
        }
    },

    syncProductMarketingToTikTok: async (productId: string) => {
        try {
            const state = get();
            if (!state.tikTokSettings.isConnected) return;
            
            // Get the product
            const product = state.products.find(p => p.id === productId);
            if (!product) {
                throw new Error('Product not found');
            }
            
            const TikTokAPI = (await import('../utils/marketplace/tiktokAPI')).default;
            const tiktokAPI = new TikTokAPI({
                appKey: state.tikTokSettings.appKey,
                appSecret: state.tikTokSettings.appSecret,
                accessToken: state.tikTokSettings.accessToken,
                shopId: state.tikTokSettings.shopId
            });
            
            // Sync each variant's marketing content
            const results = [];
            for (const variant of product.variants) {
                const marketingData = {
                    name: variant.marketingTitle || product.marketingContent?.title || `${product.name} - ${variant.name}`,
                    description: variant.marketingDescription || product.marketingContent?.description || product.description,
                    tags: variant.marketingTags || (product.marketingContent?.title ? [product.marketingContent.title] : []) ||
                          [product.brand, product.category, product.model].filter(Boolean) as string[]
                };
                
                const result = await tiktokAPI.updateProductMarketing(variant.id, marketingData);
                results.push(result);
            }
            
            const successCount = results.filter(r => r).length;
            const newNotif = {
                id: `NOTIF-${Date.now()}`,
                type: 'success' as const,
                title: 'TikTok Marketing Sync',
                message: `Successfully synced marketing content for ${successCount} variants`,
                timestamp: new Date(),
                read: false
            };
            set((s) => ({ notifications: [newNotif, ...s.notifications] }));
        } catch (error: any) {
            console.error('TikTok marketing sync error:', error);
            const newNotif = {
                id: `NOTIF-${Date.now()}`,
                type: 'error' as const,
                title: 'TikTok Marketing Sync Failed',
                message: error.message || 'Failed to sync marketing content to TikTok',
                timestamp: new Date(),
                read: false
            };
            set((s) => ({ notifications: [newNotif, ...s.notifications] }));
        }
    },

    syncProductMarketingToMeta: async (productId: string) => {
        try {
            const state = get();
            if (!state.metaSettings.isConnected) return;
            
            // Get the product
            const product = state.products.find(p => p.id === productId);
            if (!product) {
                throw new Error('Product not found');
            }
            
            const MetaAPI = (await import('../utils/marketplace/metaAPI')).default;
            const metaAPI = new MetaAPI({
                accessToken: state.metaSettings.accessToken,
                catalogId: state.metaSettings.catalogId,
                pageId: state.metaSettings.pageId,
                businessId: state.metaSettings.businessId,
                pixelId: state.metaSettings.pixelId
            });
            
            // Sync each variant's marketing content
            const results = [];
            for (const variant of product.variants) {
                const marketingData = {
                    name: variant.marketingTitle || product.marketingContent?.title || `${product.name} - ${variant.name}`,
                    description: variant.marketingDescription || product.marketingContent?.description || product.description,
                    tags: variant.marketingTags || (product.marketingContent?.title ? [product.marketingContent.title] : []) ||
                          [product.brand, product.category, product.model].filter(Boolean) as string[]
                };
                
                const result = await metaAPI.updateProductMarketing(variant.id, marketingData);
                results.push(result);
            }
            
            const successCount = results.filter(r => r).length;
            const newNotif = {
                id: `NOTIF-${Date.now()}`,
                type: 'success' as const,
                title: 'Meta Marketing Sync',
                message: `Successfully synced marketing content for ${successCount} variants`,
                timestamp: new Date(),
                read: false
            };
            set((s) => ({ notifications: [newNotif, ...s.notifications] }));
        } catch (error: any) {
            console.error('Meta marketing sync error:', error);
            const newNotif = {
                id: `NOTIF-${Date.now()}`,
                type: 'error' as const,
                title: 'Meta Marketing Sync Failed',
                message: error.message || 'Failed to sync marketing content to Meta',
                timestamp: new Date(),
                read: false
            };
            set((s) => ({ notifications: [newNotif, ...s.notifications] }));
        }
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
                const newPoints = customer.loyaltyPoints + points;
                const totalPurchases = purchaseAmount > 0 ? customer.totalPurchases + purchaseAmount : customer.totalPurchases;
                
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
                    totalPurchases: totalPurchases,
                    lastPurchaseDate: purchaseAmount > 0 ? new Date() : customer.lastPurchaseDate,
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
        const newOrder = {
            ...order,
            id: `LAY-${Date.now()}${Math.floor(Math.random() * 1000)}`,
            createdAt: new Date(),
            updatedAt: new Date()
        };
        
        // Optimistically update local state
        set((state) => ({
            layawayOrders: [...state.layawayOrders, newOrder]
        }));
        
        // Save to Firestore
        if (db) {
            try {
                // Clean the order data to remove undefined values before sending to Firestore
                const cleanedOrder = JSON.parse(JSON.stringify({
                    ...order,
                    branchId: get().currentBranchId,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp()
                }));
                
                const docRef = await addDoc(collection(db, 'layawayOrders'), cleanedOrder);
                
                // Update local state with the new ID from Firestore
                set((state) => ({
                    layawayOrders: state.layawayOrders.map(order => 
                        order.id === newOrder.id ? { ...order, id: docRef.id } : order
                    )
                }));
            } catch (error) {
                console.error("Error adding layaway order:", error);
            }
        }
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
        const newCard: GiftCard = {
            ...card,
            id: `GC-${Date.now()}${Math.floor(Math.random() * 1000)}`,
            issuedDate: new Date(),
            transactions: [
                {
                    id: `TXN-${Date.now()}${Math.floor(Math.random() * 1000)}`,
                    date: new Date(),
                    amount: card.initialBalance,
                    type: 'issue',
                    staffId: get().currentUser?.id || 'unknown'
                }
            ]
        };
        
        // Optimistically update local state
        set((state) => ({
            giftCards: [...state.giftCards, newCard]
        }));
        
        // Save to Firestore
        if (db) {
            try {
                // Clean the card data to remove undefined values before sending to Firestore
                const cleanedCard = JSON.parse(JSON.stringify({
                    ...card,
                    branchId: get().currentBranchId,
                    issuedDate: serverTimestamp(),
                    transactions: [{
                        id: `TXN-${Date.now()}${Math.floor(Math.random() * 1000)}`,
                        date: serverTimestamp(),
                        amount: card.initialBalance,
                        type: 'issue',
                        staffId: get().currentUser?.id || 'unknown'
                    }]
                }));
                
                const docRef = await addDoc(collection(db, 'giftCards'), cleanedCard);
                
                // Update local state with the new ID from Firestore
                set((state) => ({
                    giftCards: state.giftCards.map(card => 
                        card.id === newCard.id ? { ...card, id: docRef.id } : card
                    )
                }));
            } catch (error) {
                console.error("Error adding gift card:", error);
            }
        }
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
        const newAppointment: Appointment = {
            ...appointment,
            id: `APT-${Date.now()}${Math.floor(Math.random() * 1000)}`,
            createdAt: new Date(),
            updatedAt: new Date()
        };
        
        // Optimistically update local state
        set((state) => ({
            appointments: [...state.appointments, newAppointment]
        }));
        
        // Ensure the user's authentication token is fresh to have latest custom claims
        if (auth.currentUser) {
            try {
                await auth.currentUser.getIdToken(true); // Force refresh token to get latest claims
                console.log('Authentication token refreshed with latest claims before adding appointment');
            } catch (refreshError) {
                console.error('Error refreshing auth token before adding appointment:', refreshError);
            }
            
            // Check if the user has the required staff permissions
            const tokenResult = await auth.currentUser.getIdTokenResult();
            const hasStaffPermissions = tokenResult.claims.staff === true || tokenResult.claims.admin === true || tokenResult.claims.manager === true;
            
            if (!hasStaffPermissions) {
                throw new Error('Insufficient permissions to add appointments. User must have staff, manager, or admin role.');
            }
        } else {
            throw new Error('User not authenticated. Please log in first.');
        }
        
        // Save to Firestore
        if (db) {
            try {
                // Clean the appointment data to remove undefined values before sending to Firestore
                const cleanedAppointment = JSON.parse(JSON.stringify({
                    ...appointment,
                    branchId: get().currentBranchId,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp()
                }));
                
                const docRef = await addDoc(collection(db, 'appointments'), cleanedAppointment);
                
                // Update local state with the new ID from Firestore
                set((state) => ({
                    appointments: state.appointments.map(apt => 
                        apt.id === newAppointment.id ? { ...apt, id: docRef.id } : apt
                    )
                }));
            } catch (error) {
                console.error("Error adding appointment:", error);
            }
        }
    },
    
    updateAppointment: async (appointmentId, updates) => {
        // Optimistically update local state
        set((state) => ({
            appointments: state.appointments.map(appointment =>
                appointment.id === appointmentId
                    ? { ...appointment, ...updates, updatedAt: new Date() }
                    : appointment
            )
        }));

        // Update in Firestore
        if (db) {
            try {
                const docRef = doc(db, 'appointments', appointmentId);
                
                // Clean the updates data to remove undefined values before sending to Firestore
                const cleanedUpdates = JSON.parse(JSON.stringify({
                    ...updates,
                    updatedAt: serverTimestamp()
                }));
                
                await updateDoc(docRef, cleanedUpdates);
            } catch (error) {
                console.error("Error updating appointment:", error);
                // Revert local state on error - would need original state, simplified for now
                throw error;
            }
        }
    },
    
    deleteAppointment: async (appointmentId) => {
        // Store for potential rollback
        const appointmentToDelete = get().appointments.find(apt => apt.id === appointmentId);

        // Optimistically update local state
        set((state) => ({
            appointments: state.appointments.filter(appointment => appointment.id !== appointmentId)
        }));

        // Delete from Firestore
        if (db && typeof db.doc === 'function') {
            try {
                await deleteDoc(doc(db, 'appointments', appointmentId));
            } catch (error) {
                console.error("Error deleting appointment:", error);
                // Restore local state on error
                if (appointmentToDelete) {
                    set((state) => ({ appointments: [...state.appointments, appointmentToDelete] }));
                }
                throw error;
            }
        }
    },
    
    updateAppointmentSettings: (settings) => set((state) => ({
        appSettings: {
            ...state.appSettings,
            appointments: {
                ...state.appSettings.appointments,
                ...settings
            }
        }
    })),
    
    // Bank Reconciliation Actions
    addBankAccount: async (account) => {
        const newAccount: BankAccount = {
            ...account,
            id: `BA-${Date.now()}${Math.floor(Math.random() * 1000)}`,
            createdAt: new Date()
        };
        
        // Optimistically update local state
        set((state) => ({
            bankAccounts: [...state.bankAccounts, newAccount]
        }));
        
        // Ensure the user's authentication token is fresh to have latest custom claims
        if (auth.currentUser) {
            try {
                await auth.currentUser.getIdToken(true); // Force refresh token to get latest claims
                console.log('Authentication token refreshed with latest claims before adding bank account');
            } catch (refreshError) {
                console.error('Error refreshing auth token before adding bank account:', refreshError);
            }
            
            // Check if the user has the required admin permissions (according to rules, only admins can manage bank accounts)
            const tokenResult = await auth.currentUser.getIdTokenResult();
            const hasAdminPermissions = tokenResult.claims.admin === true;
            
            if (!hasAdminPermissions) {
                throw new Error('Insufficient permissions to add bank accounts. User must have admin role.');
            }
        } else {
            throw new Error('User not authenticated. Please log in first.');
        }
        
        // Save to Firestore
        if (db) {
            try {
                // Clean the account data to remove undefined values before sending to Firestore
                const cleanedAccount = JSON.parse(JSON.stringify({
                    ...account,
                    branchId: get().currentBranchId,
                    createdAt: serverTimestamp()
                }));
                
                const docRef = await addDoc(collection(db, 'bankAccounts'), cleanedAccount);
                
                // Update local state with the new ID from Firestore
                set((state) => ({
                    bankAccounts: state.bankAccounts.map(acc => 
                        acc.id === newAccount.id ? { ...acc, id: docRef.id } : acc
                    )
                }));
            } catch (error) {
                console.error("Error adding bank account:", error);
            }
        }
    },
    
    updateBankAccount: async (account) => {
        // Optimistically update local state
        set((state) => ({
            bankAccounts: state.bankAccounts.map(bankAccount =>
                bankAccount.id === account.id
                    ? { ...bankAccount, ...account }
                    : bankAccount
            )
        }));

        // Update in Firestore
        if (db) {
            try {
                const { id, ...data } = account;
                
                // Clean the account data to remove undefined values before sending to Firestore
                const cleanedData = JSON.parse(JSON.stringify(data));
                
                const docRef = doc(db, 'bankAccounts', id);
                await updateDoc(docRef, cleanedData);
            } catch (error) {
                console.error("Error updating bank account:", error);
                // Revert local state on error - would need original state, simplified for now
                throw error;
            }
        }
    },
    
    deleteBankAccount: async (id) => {
        // Store for potential rollback
        const accountToDelete = get().bankAccounts.find(acc => acc.id === id);

        // Optimistically update local state
        set((state) => ({
            bankAccounts: state.bankAccounts.filter(account => account.id !== id)
        }));

        // Delete from Firestore
        if (db) {
            try {
                await deleteDoc(doc(db, 'bankAccounts', id));
            } catch (error) {
                console.error("Error deleting bank account:", error);
                // Restore local state on error
                if (accountToDelete) {
                    set((state) => ({ bankAccounts: [...state.bankAccounts, accountToDelete] }));
                }
                throw error;
            }
        }
    },
    
    addBankReconciliation: async (reconciliation) => {
        const newReconciliation: BankReconciliation = {
            ...reconciliation,
            id: `BR-${Date.now()}${Math.floor(Math.random() * 1000)}`,
            createdAt: new Date()
        };
        
        // Optimistically update local state
        set((state) => ({
            bankReconciliations: [...state.bankReconciliations, newReconciliation]
        }));
        
        // Ensure the user's authentication token is fresh to have latest custom claims
        if (auth.currentUser) {
            try {
                await auth.currentUser.getIdToken(true); // Force refresh token to get latest claims
                console.log('Authentication token refreshed with latest claims before adding bank reconciliation');
            } catch (refreshError) {
                console.error('Error refreshing auth token before adding bank reconciliation:', refreshError);
            }
            
            // Check if the user has the required admin permissions (according to rules, only admins can manage bank reconciliations)
            const tokenResult = await auth.currentUser.getIdTokenResult();
            const hasAdminPermissions = tokenResult.claims.admin === true;
            
            if (!hasAdminPermissions) {
                throw new Error('Insufficient permissions to add bank reconciliations. User must have admin role.');
            }
        } else {
            throw new Error('User not authenticated. Please log in first.');
        }
        
        // Save to Firestore
        if (db) {
            try {
                // Clean the reconciliation data to remove undefined values before sending to Firestore
                const cleanedReconciliation = JSON.parse(JSON.stringify({
                    ...reconciliation,
                    branchId: get().currentBranchId,
                    createdAt: serverTimestamp()
                }));
                
                const docRef = await addDoc(collection(db, 'bankReconciliations'), cleanedReconciliation);
                
                // Update local state with the new ID from Firestore
                set((state) => ({
                    bankReconciliations: state.bankReconciliations.map(rec => 
                        rec.id === newReconciliation.id ? { ...rec, id: docRef.id } : rec
                    )
                }));
            } catch (error) {
                console.error("Error adding bank reconciliation:", error);
            }
        }
    },
    
    updateBankReconciliation: async (id, updates) => {
        // Optimistically update local state
        set((state) => ({
            bankReconciliations: state.bankReconciliations.map(reconciliation =>
                reconciliation.id === id
                    ? { ...reconciliation, ...updates }
                    : reconciliation
            )
        }));

        // Update in Firestore
        if (db) {
            try {
                const docRef = doc(db, 'bankReconciliations', id);
                
                // Clean the updates data to remove undefined values before sending to Firestore
                const cleanedUpdates = JSON.parse(JSON.stringify(updates));
                
                await updateDoc(docRef, cleanedUpdates);
            } catch (error) {
                console.error("Error updating bank reconciliation:", error);
                // Revert local state on error - would need original state, simplified for now
                throw error;
            }
        }
    },
    
    deleteBankReconciliation: async (id) => {
        // Store for potential rollback
        const reconciliationToDelete = get().bankReconciliations.find(rec => rec.id === id);

        // Optimistically update local state
        set((state) => ({
            bankReconciliations: state.bankReconciliations.filter(reconciliation => reconciliation.id !== id)
        }));

        // Delete from Firestore
        if (db && typeof db.doc === 'function') {
            try {
                await deleteDoc(doc(db, 'bankReconciliations', id));
            } catch (error) {
                console.error("Error deleting bank reconciliation:", error);
                // Restore local state on error
                if (reconciliationToDelete) {
                    set((state) => ({ bankReconciliations: [...state.bankReconciliations, reconciliationToDelete] }));
                }
                throw error;
            }
        }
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
        const newCourse = {
            ...course,
            id: `TC-${Date.now()}${Math.floor(Math.random() * 1000)}`,
            createdAt: new Date(),
            updatedAt: new Date()
        };
        
        // Optimistically update local state
        set((state) => ({
            trainingCourses: [...state.trainingCourses, newCourse]
        }));
        
        // Ensure the user's authentication token is fresh to have latest custom claims
        if (auth.currentUser) {
            try {
                await auth.currentUser.getIdToken(true); // Force refresh token to get latest claims
                console.log('Authentication token refreshed with latest claims before adding training course');
            } catch (refreshError) {
                console.error('Error refreshing auth token before adding training course:', refreshError);
            }
            
            // Check if the user has the required admin permissions (according to rules, only admins can manage training courses)
            const tokenResult = await auth.currentUser.getIdTokenResult();
            const hasAdminPermissions = tokenResult.claims.admin === true;
            
            if (!hasAdminPermissions) {
                throw new Error('Insufficient permissions to add training courses. User must have admin role.');
            }
        } else {
            throw new Error('User not authenticated. Please log in first.');
        }
        
        // Save to Firestore
        if (db) {
            try {
                // Clean the course data to remove undefined values before sending to Firestore
                const cleanedCourse = JSON.parse(JSON.stringify({
                    ...course,
                    branchId: get().currentBranchId,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp()
                }));
                
                const docRef = await addDoc(collection(db, 'trainingCourses'), cleanedCourse);
                
                // Update local state with the new ID from Firestore
                set((state) => ({
                    trainingCourses: state.trainingCourses.map(c => 
                        c.id === newCourse.id ? { ...c, id: docRef.id } : c
                    )
                }));
            } catch (error) {
                console.error("Error adding training course:", error);
            }
        }
    },
    
    updateTrainingCourse: async (id, updates) => {
        // Optimistically update local state
        set((state) => ({
            trainingCourses: state.trainingCourses.map(course =>
                course.id === id
                    ? { ...course, ...updates, updatedAt: new Date() }
                    : course
            )
        }));

        // Update in Firestore
        if (db) {
            try {
                const docRef = doc(db, 'trainingCourses', id);
                
                // Clean the updates data to remove undefined values before sending to Firestore
                const cleanedUpdates = JSON.parse(JSON.stringify({
                    ...updates,
                    updatedAt: serverTimestamp()
                }));
                
                await updateDoc(docRef, cleanedUpdates);
            } catch (error) {
                console.error("Error updating training course:", error);
                // Revert local state on error - would need original state, simplified for now
                throw error;
            }
        }
    },
    
    deleteTrainingCourse: async (id) => {
        // Store for potential rollback
        const courseToDelete = get().trainingCourses.find(c => c.id === id);

        // Optimistically update local state
        set((state) => ({
            trainingCourses: state.trainingCourses.filter(course => course.id !== id)
        }));

        // Delete from Firestore
        if (db && typeof db.doc === 'function') {
            try {
                await deleteDoc(doc(db, 'trainingCourses', id));
            } catch (error) {
                console.error("Error deleting training course:", error);
                // Restore local state on error
                if (courseToDelete) {
                    set((state) => ({ trainingCourses: [...state.trainingCourses, courseToDelete] }));
                }
                throw error;
            }
        }
    },
    
    assignTraining: async (training) => {
        const newTraining = {
            ...training,
            id: `UT-${Date.now()}${Math.floor(Math.random() * 1000)}`,
            assignedDate: new Date()
        };
        
        // Optimistically update local state
        set((state) => ({
            userTrainings: [...state.userTrainings, newTraining]
        }));
        
        // Ensure the user's authentication token is fresh to have latest custom claims
        if (auth.currentUser) {
            try {
                await auth.currentUser.getIdToken(true); // Force refresh token to get latest claims
                console.log('Authentication token refreshed with latest claims before assigning training');
            } catch (refreshError) {
                console.error('Error refreshing auth token before assigning training:', refreshError);
            }
            
            // Check if the user has the required admin permissions (according to rules, only admins can manage user trainings)
            const tokenResult = await auth.currentUser.getIdTokenResult();
            const hasAdminPermissions = tokenResult.claims.admin === true;
            
            if (!hasAdminPermissions) {
                throw new Error('Insufficient permissions to assign trainings. User must have admin role.');
            }
        } else {
            throw new Error('User not authenticated. Please log in first.');
        }
        
        // Save to Firestore
        if (db) {
            try {
                // Clean the training data to remove undefined values before sending to Firestore
                const cleanedTraining = JSON.parse(JSON.stringify({
                    ...training,
                    branchId: get().currentBranchId,
                    assignedDate: serverTimestamp()
                }));
                
                const docRef = await addDoc(collection(db, 'userTrainings'), cleanedTraining);
                
                // Update local state with the new ID from Firestore
                set((state) => ({
                    userTrainings: state.userTrainings.map(t => 
                        t.id === newTraining.id ? { ...t, id: docRef.id } : t
                    )
                }));
            } catch (error) {
                console.error("Error adding user training:", error);
            }
        }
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
        const newEvaluation = {
            ...evaluation,
            id: `PE-${Date.now()}${Math.floor(Math.random() * 1000)}`,
            createdAt: new Date(),
            updatedAt: new Date()
        };
        
        // Optimistically update local state
        set((state) => ({
            performanceEvaluations: [...state.performanceEvaluations, newEvaluation]
        }));
        
        // Ensure the user's authentication token is fresh to have latest custom claims
        if (auth.currentUser) {
            try {
                await auth.currentUser.getIdToken(true); // Force refresh token to get latest claims
                console.log('Authentication token refreshed with latest claims before adding performance evaluation');
            } catch (refreshError) {
                console.error('Error refreshing auth token before adding performance evaluation:', refreshError);
            }
            
            // Check if the user has the required admin permissions (according to rules, only admins can manage performance evaluations)
            const tokenResult = await auth.currentUser.getIdTokenResult();
            const hasAdminPermissions = tokenResult.claims.admin === true;
            
            if (!hasAdminPermissions) {
                throw new Error('Insufficient permissions to add performance evaluations. User must have admin role.');
            }
        } else {
            throw new Error('User not authenticated. Please log in first.');
        }
        
        // Save to Firestore
        if (db) {
            try {
                // Clean the evaluation data to remove undefined values before sending to Firestore
                const cleanedEvaluation = JSON.parse(JSON.stringify({
                    ...evaluation,
                    branchId: get().currentBranchId,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp()
                }));
                
                const docRef = await addDoc(collection(db, 'performanceEvaluations'), cleanedEvaluation);
                
                // Update local state with the new ID from Firestore
                set((state) => ({
                    performanceEvaluations: state.performanceEvaluations.map(e => 
                        e.id === newEvaluation.id ? { ...e, id: docRef.id } : e
                    )
                }));
            } catch (error) {
                console.error("Error adding performance evaluation:", error);
            }
        }
    },
    
    updatePerformanceEvaluation: async (id, updates) => {
        // Optimistically update local state
        set((state) => ({
            performanceEvaluations: state.performanceEvaluations.map(evaluation =>
                evaluation.id === id
                    ? { ...evaluation, ...updates, updatedAt: new Date() }
                    : evaluation
            )
        }));

        // Update in Firestore
        if (db && typeof db.doc === 'function') {
            try {
                const docRef = doc(db, 'performanceEvaluations', id);
                
                // Clean the updates data to remove undefined values before sending to Firestore
                const cleanedUpdates = JSON.parse(JSON.stringify({
                    ...updates,
                    updatedAt: serverTimestamp()
                }));
                
                await updateDoc(docRef, cleanedUpdates);
            } catch (error) {
                console.error("Error updating performance evaluation:", error);
                // Revert local state on error - would need original state, simplified for now
                throw error;
            }
        }
    },
    
    deletePerformanceEvaluation: async (id) => {
        // Store for potential rollback
        const evaluationToDelete = get().performanceEvaluations.find(e => e.id === id);

        // Optimistically update local state
        set((state) => ({
            performanceEvaluations: state.performanceEvaluations.filter(evaluation => evaluation.id !== id)
        }));

        // Delete from Firestore
        if (db && typeof db.doc === 'function') {
            try {
                await deleteDoc(doc(db, 'performanceEvaluations', id));
            } catch (error) {
                console.error("Error deleting performance evaluation:", error);
                // Restore local state on error
                if (evaluationToDelete) {
                    set((state) => ({ performanceEvaluations: [...state.performanceEvaluations, evaluationToDelete] }));
                }
                throw error;
            }
        }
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
        const newEntry = {
            ...entry,
            id: `TE-${Date.now()}${Math.floor(Math.random() * 1000)}`,
            createdAt: new Date(),
            updatedAt: new Date()
        };
        
        // Optimistically update local state
        set((state) => ({
            timeEntries: [...state.timeEntries, newEntry]
        }));
        
        // Ensure the user's authentication token is fresh to have latest custom claims
        if (auth.currentUser) {
            try {
                await auth.currentUser.getIdToken(true); // Force refresh token to get latest claims
                console.log('Authentication token refreshed with latest claims before adding time entry');
            } catch (refreshError) {
                console.error('Error refreshing auth token before adding time entry:', refreshError);
            }
            
            // Check if the user has the required staff permissions (according to rules, staff can create/update time entries)
            const tokenResult = await auth.currentUser.getIdTokenResult();
            const hasStaffPermissions = tokenResult.claims.staff === true || tokenResult.claims.admin === true || tokenResult.claims.manager === true;
            
            if (!hasStaffPermissions) {
                throw new Error('Insufficient permissions to add time entries. User must have staff, manager, or admin role.');
            }
        } else {
            throw new Error('User not authenticated. Please log in first.');
        }
        
        // Save to Firestore
        if (db) {
            try {
                // Clean the entry data to remove undefined values before sending to Firestore
                const cleanedEntry = JSON.parse(JSON.stringify({
                    ...entry,
                    branchId: get().currentBranchId,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp()
                }));
                
                const docRef = await addDoc(collection(db, 'timeEntries'), cleanedEntry);
                
                // Update local state with the new ID from Firestore
                set((state) => ({
                    timeEntries: state.timeEntries.map(e => 
                        e.id === newEntry.id ? { ...e, id: docRef.id } : e
                    )
                }));
            } catch (error) {
                console.error("Error adding time entry:", error);
            }
        }
    },
    
    updateTimeEntry: async (id, updates) => {
        // Optimistically update local state
        set((state) => ({
            timeEntries: state.timeEntries.map(entry =>
                entry.id === id
                    ? { ...entry, ...updates, updatedAt: new Date() }
                    : entry
            )
        }));

        // Update in Firestore
        if (db) {
            try {
                const docRef = doc(db, 'timeEntries', id);
                
                // Clean the updates data to remove undefined values before sending to Firestore
                const cleanedUpdates = JSON.parse(JSON.stringify({
                    ...updates,
                    updatedAt: serverTimestamp()
                }));
                
                await updateDoc(docRef, cleanedUpdates);
            } catch (error) {
                console.error("Error updating time entry:", error);
                // Revert local state on error - would need original state, simplified for now
                throw error;
            }
        }
    },
    
    deleteTimeEntry: async (id) => {
        // Store for potential rollback
        const entryToDelete = get().timeEntries.find(entry => entry.id === id);

        // Optimistically update local state
        set((state) => ({
            timeEntries: state.timeEntries.filter(entry => entry.id !== id)
        }));

        // Delete from Firestore
        if (db && typeof db.doc === 'function') {
            try {
                await deleteDoc(doc(db, 'timeEntries', id));
            } catch (error) {
                console.error("Error deleting time entry:", error);
                // Restore local state on error
                if (entryToDelete) {
                    set((state) => ({ timeEntries: [...state.timeEntries, entryToDelete] }));
                }
                throw error;
            }
        }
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
        const newRequest = {
            ...request,
            id: `LR-${Date.now()}${Math.floor(Math.random() * 1000)}`,
            createdAt: new Date(),
            updatedAt: new Date()
        };
        
        // Optimistically update local state
        set((state) => ({
            leaveRequests: [...state.leaveRequests, newRequest]
        }));
        
        // Ensure the user's authentication token is fresh to have latest custom claims
        if (auth.currentUser) {
            try {
                await auth.currentUser.getIdToken(true); // Force refresh token to get latest claims
                console.log('Authentication token refreshed with latest claims before adding leave request');
            } catch (refreshError) {
                console.error('Error refreshing auth token before adding leave request:', refreshError);
            }
            
            // Check if the user has the required staff permissions (according to rules, staff can create/update leave requests)
            const tokenResult = await auth.currentUser.getIdTokenResult();
            const hasStaffPermissions = tokenResult.claims.staff === true || tokenResult.claims.admin === true || tokenResult.claims.manager === true;
            
            if (!hasStaffPermissions) {
                throw new Error('Insufficient permissions to add leave requests. User must have staff, manager, or admin role.');
            }
        } else {
            throw new Error('User not authenticated. Please log in first.');
        }
        
        // Save to Firestore
        if (db) {
            try {
                // Clean the request data to remove undefined values before sending to Firestore
                const cleanedRequest = JSON.parse(JSON.stringify({
                    ...request,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp()
                }));
                
                const docRef = await addDoc(collection(db, 'leaveRequests'), cleanedRequest);
                
                // Update local state with the new ID from Firestore
                set((state) => ({
                    leaveRequests: state.leaveRequests.map(r => 
                        r.id === newRequest.id ? { ...r, id: docRef.id } : r
                    )
                }));
            } catch (error) {
                console.error("Error adding leave request:", error);
            }
        }
    },
    
    updateLeaveRequest: async (id, updates) => {
        // Optimistically update local state
        set((state) => ({
            leaveRequests: state.leaveRequests.map(request =>
                request.id === id
                    ? { ...request, ...updates, updatedAt: new Date() }
                    : request
            )
        }));

        // Update in Firestore
        if (db) {
            try {
                const docRef = doc(db, 'leaveRequests', id);
                
                // Clean the updates data to remove undefined values before sending to Firestore
                const cleanedUpdates = JSON.parse(JSON.stringify({
                    ...updates,
                    updatedAt: serverTimestamp()
                }));
                
                await updateDoc(docRef, cleanedUpdates);
            } catch (error) {
                console.error("Error updating leave request:", error);
                // Revert local state on error - would need original state, simplified for now
                throw error;
            }
        }
    },
    
    deleteLeaveRequest: async (id) => {
        // Store for potential rollback
        const requestToDelete = get().leaveRequests.find(r => r.id === id);

        // Optimistically update local state
        set((state) => ({
            leaveRequests: state.leaveRequests.filter(request => request.id !== id)
        }));

        // Delete from Firestore
        if (db && typeof db.doc === 'function') {
            try {
                await deleteDoc(doc(db, 'leaveRequests', id));
            } catch (error) {
                console.error("Error deleting leave request:", error);
                // Restore local state on error
                if (requestToDelete) {
                    set((state) => ({ leaveRequests: [...state.leaveRequests, requestToDelete] }));
                }
                throw error;
            }
        }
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
        const newSkill = {
            ...skill,
            id: `SK-${Date.now()}${Math.floor(Math.random() * 1000)}`,
            createdAt: new Date(),
            updatedAt: new Date()
        };
        
        // Optimistically update local state
        set((state) => ({
            skills: [...state.skills, newSkill]
        }));
        
        // Ensure the user's authentication token is fresh to have latest custom claims
        if (auth.currentUser) {
            try {
                await auth.currentUser.getIdToken(true); // Force refresh token to get latest claims
                console.log('Authentication token refreshed with latest claims before adding skill');
            } catch (refreshError) {
                console.error('Error refreshing auth token before adding skill:', refreshError);
            }
            
            // Check if the user has the required admin permissions (according to rules, only admins can manage skills)
            const tokenResult = await auth.currentUser.getIdTokenResult();
            const hasAdminPermissions = tokenResult.claims.admin === true;
            
            if (!hasAdminPermissions) {
                throw new Error('Insufficient permissions to add skills. User must have admin role.');
            }
        } else {
            throw new Error('User not authenticated. Please log in first.');
        }
        
        // Save to Firestore
        if (db && typeof db.collection === 'function') {
            try {
                // Clean the skill data to remove undefined values before sending to Firestore
                const cleanedSkill = JSON.parse(JSON.stringify({
                    ...skill,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp()
                }));
                
                const docRef = await addDoc(collection(db, 'skills'), cleanedSkill);
                
                // Update local state with the new ID from Firestore
                set((state) => ({
                    skills: state.skills.map(s => 
                        s.id === newSkill.id ? { ...s, id: docRef.id } : s
                    )
                }));
            } catch (error) {
                console.error("Error adding skill:", error);
            }
        }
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
        const newUserSkill = {
            ...userSkill,
            id: `US-${Date.now()}${Math.floor(Math.random() * 1000)}`,
            createdAt: new Date(),
            updatedAt: new Date()
        };
        
        // Optimistically update local state
        set((state) => ({
            userSkills: [...state.userSkills, newUserSkill]
        }));
        
        // Ensure the user's authentication token is fresh to have latest custom claims
        if (auth.currentUser) {
            try {
                await auth.currentUser.getIdToken(true); // Force refresh token to get latest claims
                console.log('Authentication token refreshed with latest claims before adding user skill');
            } catch (refreshError) {
                console.error('Error refreshing auth token before adding user skill:', refreshError);
            }
            
            // Check if the user has the required admin permissions (according to rules, only admins can manage user skills)
            const tokenResult = await auth.currentUser.getIdTokenResult();
            const hasAdminPermissions = tokenResult.claims.admin === true;
            
            if (!hasAdminPermissions) {
                throw new Error('Insufficient permissions to add user skills. User must have admin role.');
            }
        } else {
            throw new Error('User not authenticated. Please log in first.');
        }
        
        // Save to Firestore
        if (db && typeof db.collection === 'function') {
            try {
                // Clean the user skill data to remove undefined values before sending to Firestore
                const cleanedUserSkill = JSON.parse(JSON.stringify({
                    ...userSkill,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp()
                }));
                
                const docRef = await addDoc(collection(db, 'userSkills'), cleanedUserSkill);
                
                // Update local state with the new ID from Firestore
                set((state) => ({
                    userSkills: state.userSkills.map(us => 
                        us.id === newUserSkill.id ? { ...us, id: docRef.id } : us
                    )
                }));
            } catch (error) {
                console.error("Error adding user skill:", error);
            }
        }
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
        const newAssessment = {
            ...assessment,
            id: `SA-${Date.now()}${Math.floor(Math.random() * 1000)}`,
            createdAt: new Date(),
            updatedAt: new Date()
        };
        
        // Optimistically update local state
        set((state) => ({
            skillAssessments: [...state.skillAssessments, newAssessment]
        }));
        
        // Ensure the user's authentication token is fresh to have latest custom claims
        if (auth.currentUser) {
            try {
                await auth.currentUser.getIdToken(true); // Force refresh token to get latest claims
                console.log('Authentication token refreshed with latest claims before adding skill assessment');
            } catch (refreshError) {
                console.error('Error refreshing auth token before adding skill assessment:', refreshError);
            }
            
            // Check if the user has the required admin permissions (according to rules, only admins can manage skill assessments)
            const tokenResult = await auth.currentUser.getIdTokenResult();
            const hasAdminPermissions = tokenResult.claims.admin === true;
            
            if (!hasAdminPermissions) {
                throw new Error('Insufficient permissions to add skill assessments. User must have admin role.');
            }
        } else {
            throw new Error('User not authenticated. Please log in first.');
        }
        
        // Save to Firestore
        if (db && typeof db.collection === 'function') {
            try {
                // Clean the assessment data to remove undefined values before sending to Firestore
                const cleanedAssessment = JSON.parse(JSON.stringify({
                    ...assessment,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp()
                }));
                
                const docRef = await addDoc(collection(db, 'skillAssessments'), cleanedAssessment);
                
                // Update local state with the new ID from Firestore
                set((state) => ({
                    skillAssessments: state.skillAssessments.map(sa => 
                        sa.id === newAssessment.id ? { ...sa, id: docRef.id } : sa
                    )
                }));
            } catch (error) {
                console.error("Error adding skill assessment:", error);
            }
        }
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
        const id = `PAY-${Date.now()}${Math.floor(Math.random() * 1000)}`;
        const newPayroll: Payroll = {
            ...payroll,
            id,
            createdAt: new Date(),
            updatedAt: new Date()
        };

        // Optimistically update local state
        set((state) => ({ payrolls: [...state.payrolls, newPayroll] }));

        // Ensure the user's authentication token is fresh to have latest custom claims
        if (auth.currentUser) {
            try {
                await auth.currentUser.getIdToken(true); // Force refresh token to get latest claims
                console.log('Authentication token refreshed with latest claims before adding payroll');
            } catch (refreshError) {
                console.error('Error refreshing auth token before adding payroll:', refreshError);
            }
            
            // Check if the user has the required admin permissions (according to rules, only admins can manage payrolls)
            const tokenResult = await auth.currentUser.getIdTokenResult();
            const hasAdminPermissions = tokenResult.claims.admin === true;
            
            if (!hasAdminPermissions) {
                throw new Error('Insufficient permissions to add payrolls. User must have admin role.');
            }
        } else {
            throw new Error('User not authenticated. Please log in first.');
        }
        
        // Save to Firestore
        if (db && typeof db.collection === 'function') {
            try {
                // Clean the payroll data to remove undefined values before sending to Firestore
                const cleanedPayroll = JSON.parse(JSON.stringify({
                    ...payroll,
                    id,
                    branchId: get().currentBranchId,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp()
                }));
                
                await addDoc(collection(db, 'payrolls'), cleanedPayroll);
            } catch (error) {
                console.error("Error adding payroll:", error);
                // Revert local state on error
                set((state) => ({ payrolls: state.payrolls.filter(p => p.id !== id) }));
                throw error;
            }
        }
    },
    updatePayroll: async (id, updates) => {
        // Optimistically update local state
        set((state) => ({
            payrolls: state.payrolls.map(payroll =>
                payroll.id === id
                    ? { ...payroll, ...updates, updatedAt: new Date() }
                    : payroll
            )
        }));

        // Update in Firestore
        if (db && typeof db.doc === 'function') {
            try {
                const docRef = doc(db, 'payrolls', id);
                
                // Clean the updates data to remove undefined values before sending to Firestore
                const cleanedUpdates = JSON.parse(JSON.stringify({
                    ...updates,
                    updatedAt: serverTimestamp()
                }));
                
                await updateDoc(docRef, cleanedUpdates);
            } catch (error) {
                console.error("Error updating payroll:", error);
                // Revert local state on error - would need original state, simplified for now
                throw error;
            }
        }
    },
    deletePayroll: async (id) => {
        // Store for potential rollback
        const payrollToDelete = get().payrolls.find(p => p.id === id);

        // Optimistically update local state
        set((state) => ({
            payrolls: state.payrolls.filter(payroll => payroll.id !== id)
        }));

        // Delete from Firestore
        if (db && typeof db.doc === 'function') {
            try {
                await deleteDoc(doc(db, 'payrolls', id));
            } catch (error) {
                console.error("Error deleting payroll:", error);
                // Restore local state on error
                if (payrollToDelete) {
                    set((state) => ({ payrolls: [...state.payrolls, payrollToDelete] }));
                }
                throw error;
            }
        }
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
        const id = `PO-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const newPreOrder = {
            ...preOrder,
            id,
            createdAt: new Date(),
            updatedAt: new Date(),
            status: 'pending' as const,
            paymentHistory: []
        };

        // Optimistically update local state
        set((state) => ({ preOrders: [...state.preOrders, newPreOrder] }));

        // Ensure the user's authentication token is fresh to have latest custom claims
        if (auth.currentUser) {
            try {
                await auth.currentUser.getIdToken(true); // Force refresh token to get latest claims
                console.log('Authentication token refreshed with latest claims before creating pre-order');
            } catch (refreshError) {
                console.error('Error refreshing auth token before creating pre-order:', refreshError);
            }
            
            // Check if the user has the required staff permissions (according to rules, staff can create pre-orders)
            const tokenResult = await auth.currentUser.getIdTokenResult();
            const hasStaffPermissions = tokenResult.claims.staff === true || tokenResult.claims.admin === true || tokenResult.claims.manager === true;
            
            if (!hasStaffPermissions) {
                throw new Error('Insufficient permissions to create pre-orders. User must have staff, manager, or admin role.');
            }
        } else {
            throw new Error('User not authenticated. Please log in first.');
        }
        
        // Save to Firestore
        if (db && typeof db.collection === 'function') {
            try {
                // Clean the preOrder data to remove undefined values before sending to Firestore
                const cleanedPreOrder = JSON.parse(JSON.stringify({
                    ...preOrder,
                    id,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                    status: 'pending',
                    paymentHistory: []
                }));
                
                await addDoc(collection(db, 'preOrders'), cleanedPreOrder);
            } catch (error) {
                console.error("Error creating pre-order:", error);
                // Revert local state on error
                set((state) => ({ preOrders: state.preOrders.filter(po => po.id !== id) }));
                throw error;
            }
        }

        // Log for audit
        get().addHistoryLog({
            user: get().currentUser?.name || 'System',
            action: 'created',
            details: `Pre-order ${id} created for ${preOrder.customerName}`
        });
    },
    
    updatePreOrder: async (id, updates) => {
        // Optimistically update local state
        set((state) => ({
            preOrders: state.preOrders.map(po =>
                po.id === id ? { ...po, ...updates, updatedAt: new Date() } : po
            )
        }));

        // Update in Firestore
        if (db && typeof db.doc === 'function') {
            try {
                const docRef = doc(db, 'preOrders', id);
                
                // Clean the updates data to remove undefined values before sending to Firestore
                const cleanedUpdates = JSON.parse(JSON.stringify({
                    ...updates,
                    updatedAt: serverTimestamp()
                }));
                
                await updateDoc(docRef, cleanedUpdates);
            } catch (error) {
                console.error("Error updating pre-order:", error);
                // Revert local state on error - would need original state, simplified for now
                throw error;
            }
        }
    },
    
    deletePreOrder: async (id) => {
        // Store for potential rollback
        const preOrderToDelete = get().preOrders.find(po => po.id === id);

        // Optimistically update local state
        set((state) => ({
            preOrders: state.preOrders.filter(po => po.id !== id)
        }));

        // Delete from Firestore
        if (db && typeof db.doc === 'function') {
            try {
                await deleteDoc(doc(db, 'preOrders', id));
            } catch (error) {
                console.error("Error deleting pre-order:", error);
                // Restore local state on error
                if (preOrderToDelete) {
                    set((state) => ({ preOrders: [...state.preOrders, preOrderToDelete] }));
                }
                throw error;
            }
        }
    },
    
    addPreOrderPayment: async (preOrderId, payment) => {
        const newPayment = {
            ...payment,
            id: `PAY-${Date.now()}`,
            status: 'completed' as const
        };
        
        set((state) => ({
            preOrders: state.preOrders.map(po => {
                if (po.id === preOrderId) {
                    const depositPaid = po.depositPaid + newPayment.amount;
                    const remainingBalance = po.totalAmount - depositPaid;
                    const newStatus = depositPaid >= po.totalAmount ? 'paid' : 'partial_paid';
                    
                    return {
                        ...po,
                        depositPaid,
                        remainingBalance,
                        status: newStatus as any,
                        paymentHistory: [...po.paymentHistory, newPayment],
                        updatedAt: new Date()
                    };
                }
                return po;
            })
        }));
    },
    
    fulfillPreOrder: async (preOrderId, fulfillmentStatus, trackingNumber) => {
        set((state) => ({
            preOrders: state.preOrders.map(po =>
                po.id === preOrderId
                    ? {
                        ...po,
                        status: 'fulfilled',
                        fulfillmentStatus,
                        actualDeliveryDate: new Date(),
                        trackingNumber,
                        updatedAt: new Date()
                    }
                    : po
            )
        }));
        
        // Add notification
        get().addNotification({
            type: 'success',
            title: 'Pre-Order Fulfilled',
            message: `Pre-order ${preOrderId} has been fulfilled`,
            moduleId: 'preorder'
        });
    },
    
    cancelPreOrder: async (preOrderId, reason, refundDeposit) => {
        set((state) => ({
            preOrders: state.preOrders.map(po =>
                po.id === preOrderId
                    ? {
                        ...po,
                        status: 'cancelled',
                        cancelledAt: new Date(),
                        cancelReason: reason,
                        updatedAt: new Date()
                    }
                    : po
            )
        }));
        
        // Add notification
        get().addNotification({
            type: 'warning',
            title: 'Pre-Order Cancelled',
            message: `Pre-order ${preOrderId} has been cancelled`,
            moduleId: 'preorder'
        });
    },
    
    notifyPreOrderCustomer: async (preOrderId, subject, message) => {
        // In real implementation, send email via backend
        get().addNotification({
            type: 'info',
            title: subject,
            message: message,
            moduleId: 'preorder'
        });
    },
    
    updateSubscriptionPayment: (id, updates) => set((state) => ({
        subscriptionPayments: state.subscriptionPayments.map(payment => 
            payment.id === id ? { ...payment, ...updates } : payment
        )
    })),
    
    // Subscribe to public products from the publicProducts collection
    subscribeToPublicProducts: (callback) => {
        // Use the imported service function
        
        return importSubscribeToPublicProducts(
            (publicProducts) => {
                // Filter to only include public-facing fields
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

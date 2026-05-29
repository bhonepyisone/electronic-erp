
export type ViewType = 'dashboard' | 'inventory' | 'pos' | 'financials' | 'taxReporting' | 'crm' | 'dm' | 'task' | 'userManagement' | 'settings' | 'aftersales' | 'audit' | 'credit' | 'track' | 'public' | 'stockControl' | 'hrm' | 'chat' | 'invoices';

export type UserRole = 'super-admin' | 'admin' | 'business-owner' | 'manager' | 'staff' | 'customer';
export type BranchScopeType = 'global' | 'branch';

export type EntityType = 'product' | 'publicProduct' | 'user' | 'customer' | 'sale';

export interface User {
    id: string;
    name: string;
    username: string;
    email?: string; // Email field for authentication
    role: UserRole;
    branchScopeType?: BranchScopeType;
    branchIds?: string[];
    branchId?: string;
    password?: string;
    position?: string;
    department?: string;
    salary?: number;
    joinDate?: string;
    bankAccount?: string;
    status?: 'Active' | 'On Leave' | 'Terminated' | 'Deleted';
    personalPhone?: string;
    address?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    hrNotes?: string;
    salesTarget?: number; // Monthly sales target for the user
    
    // SSO fields
    googleId?: string;
    microsoftId?: string;
    ssoProvider?: 'google' | 'microsoft' | 'facebook' | null;
    ssoEnabled?: boolean;
    
    // Two-factor authentication fields
    twoFactorEnabled?: boolean;
    twoFactorSecret?: string;
    twoFactorBackupCodes?: string[];
    twoFactorMethod?: 'sms' | 'email' | 'authenticator' | null;
    
    // Password security fields
    salt?: string;
    passwordUpdatedAt?: Date;
}

export interface TrainingCourse {
    id: string;
    title: string;
    description: string;
    category: string;
    duration: number; // in minutes
    difficulty: 'beginner' | 'intermediate' | 'advanced';
    materials: string[]; // URLs to training materials
    createdAt: Date;
    updatedAt: Date;
}

export interface UserTraining {
    id: string;
    userId: string;
    courseId: string;
    assignedDate: Date;
    startDate?: Date;
    completionDate?: Date;
    status: 'assigned' | 'in-progress' | 'completed' | 'overdue';
    score?: number; // Percentage score
    certificateUrl?: string;
}

export interface PerformanceGoal {
    id: string;
    title: string;
    description: string;
    target: string; // e.g., "Increase sales by 10%"
    weight: number; // Percentage weight (0-100)
    achieved: string; // What was actually achieved
    rating: number; // 1-5 scale
    comments: string;
}

export interface CompetencyEvaluation {
    id: string;
    competency: string; // e.g., "Communication", "Leadership"
    description: string;
    expectedLevel: number; // 1-5 scale
    actualLevel: number; // 1-5 scale
    comments: string;
}

export interface PerformanceEvaluation {
    id: string;
    userId: string;
    evaluatorId: string;
    evaluationDate: Date;
    periodStart: Date;
    periodEnd: Date;
    overallRating: number; // 1-5 scale
    status: 'draft' | 'submitted' | 'reviewed' | 'approved';
    comments: string;
    goals: PerformanceGoal[];
    competencies: CompetencyEvaluation[];
    createdAt: Date;
    updatedAt: Date;
}

export interface TimeEntry {
    id: string;
    userId: string;
    date: Date;
    clockIn: Date;
    clockOut?: Date;
    breakStart?: Date;
    breakEnd?: Date;
    totalHours: number;
    status: 'pending' | 'approved' | 'rejected';
    notes?: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface LeaveRequest {
    id: string;
    userId: string;
    type: 'annual' | 'sick' | 'personal' | 'maternity' | 'paternity' | 'unpaid' | 'bereavement' | 'study' | 'compensatory';
    startDate: Date;
    endDate: Date;
    reason: string;
    status: 'pending' | 'approved' | 'rejected' | 'cancelled' | 'partially-approved';
    approvedBy?: string;
    approvedAt?: Date;
    rejectionReason?: string;
    attachmentUrls?: string[];
    emergencyContact?: string;
    handoverNotes?: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface Skill {
    id: string;
    name: string;
    category: string;
    description?: string;
    proficiencyLevels: string[]; // e.g., ['Beginner', 'Intermediate', 'Advanced', 'Expert']
}

export interface UserSkill {
    id: string;
    userId: string;
    skillId: string;
    currentLevel: number; // Index in proficiencyLevels array (0-based)
    targetLevel: number; // Index in proficiencyLevels array (0-based)
    yearsOfExperience: number;
    lastAssessed: Date;
    assessmentScore?: number; // 0-100
    certification?: string;
    certificationDate?: Date;
    createdAt: Date;
    updatedAt: Date;
}

export interface SkillAssessment {
    id: string;
    userId: string;
    assessorId: string;
    skillId: string;
    date: Date;
    score: number; // 0-100
    comments?: string;
    evidence?: string[]; // URLs to supporting documents
    status: 'pending' | 'completed' | 'verified';
    verifiedBy?: string;
    verifiedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

export interface Payroll {
    id: string;
    userId: string;
    period: string; // YYYY-MM
    baseSalary: number;
    overtimeHours: number;
    overtimeRate: number;
    bonus: number;
    commission: number;
    allowance: number;
    tax: number;
    pensionContribution: number;
    healthInsurance: number;
    otherDeductions: number;
    netPay: number;
    status: 'draft' | 'processed' | 'paid';
    paymentDate?: Date;
    paymentMethod?: string;
    bankAccount?: string;
    notes?: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface DashboardWidget {
    id: string;
    type: 'stat' | 'chart' | 'table' | 'progress' | 'summary';
    title: string;
    position: { x: number; y: number; w: number; h: number }; // Grid position
    data: any; // Widget-specific data
    visible: boolean;
    config?: Record<string, any>; // Widget-specific configuration
}

export interface DashboardLayout {
    id: string;
    name: string;
    userId: string;
    widgets: DashboardWidget[];
    createdAt: Date;
    updatedAt: Date;
}

export interface CompanyInfo {
    name: string;
    address: string;
    phone: string;
    email: string;
    website?: string;
    logo?: string;
    socials?: {
        facebook?: string;
        instagram?: string;
        tiktok?: string;
        whatsapp?: string;
        line?: string;
        wechat?: string;
        shopee?: string;
        lazada?: string;
        viber?: string;
        [key: string]: string | undefined;
    };
    socialLinks?: SocialLink[];
}

export interface SocialLink {
    id: string;
    name: string;
    url: string;
    iconName: string;
    color: string;
    order: number;
    visible: boolean;
}

export interface Branch {
    id: string;
    name: string;
    address: string;
    salesTarget?: number;
    socialLinks?: SocialLink[];
}

export interface QuickSaleTemplateItem {
    productId: string;
    variantId: string;
    quantity: number;
}

export interface QuickSaleTemplate {
    id: string;
    name: string;
    items: QuickSaleTemplateItem[];
    createdAt: Date;
}

export interface Budget {
    id: string;
    name: string;
    period: 'monthly' | 'quarterly' | 'yearly';
    startDate: Date;
    endDate: Date;
    revenueTarget: number;
    expenseTarget: number;
    profitTarget: number;
    createdAt: Date;
    updatedAt: Date;
}

export interface BudgetActual {
    budgetId: string;
    period: string; // e.g., "2023-01", "2023-Q1"
    actualRevenue: number;
    actualExpenses: number;
    actualProfit: number;
    varianceRevenue: number;
    varianceExpenses: number;
    varianceProfit: number;
    createdAt: Date;
    updatedAt: Date;
}

export interface FixedAsset {
    id: string;
    branchId?: string;
    name: string;
    description: string;
    category: string;
    purchaseDate: Date;
    purchasePrice: number;
    salvageValue: number;
    usefulLife: number; // in years
    depreciationMethod: 'straight-line' | 'declining-balance' | 'units-of-production';
    depreciationRate?: number; // for declining balance method
    estimatedUnits?: number; // for units of production method
    accumulatedDepreciation: number;
    netBookValue: number;
    location: string;
    assignedTo?: string;
    status: 'active' | 'disposed' | 'under-maintenance';
    maintenanceSchedule?: string;
    insurancePolicy?: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface DepreciationEntry {
    id: string;
    assetId: string;
    branchId?: string;
    period: string; // e.g., "2023-01"
    depreciationAmount: number;
    accumulatedDepreciation: number;
    netBookValue: number;
    method: string;
    notes?: string;
    createdAt: Date;
}

export interface FinancialSnapshot {
    id: string;
    branchId?: string;
    snapshotDate: Date;
    currentAssets: number;
    currentLiabilities: number;
    totalAssets: number;
    totalEquity: number;
    accountsReceivable: number;
    inventoryValue: number;
    totalDebt: number;
    interestExpense: number;
    notes?: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface AppSettings {
    appearance: {
        theme: 'dark' | 'system';
    };
    marketing: {
        defaultCTA: string;
        partsCTA: string;
        laptopsCTA: string;
        boryCTA: string;
        
        // Loyalty Program Settings
        loyalty: {
            enabled: boolean;
            pointsPerDollar: number;
            redemptionRate?: number;
            welcomeBonus?: number;
            tierThresholds: {
                bronze: number;
                silver: number;
                gold: number;
                platinum: number;
            };
            tierBenefits: {
                bronze: string[];
                silver: string[];
                gold: string[];
                platinum: string[];
            };
            expirationDays: number;
        };
        
        // Promotions Settings
        promotions: {
            enabled: boolean;
            minCartValue?: number;
            discountPercent?: number;
            stackWithLoyalty?: boolean;
        };
        
        // Email Marketing Settings
        email: {
            enabled: boolean;
            signupIncentive?: string;
            doubleOptIn?: boolean;
        };
    };
    
    // Platform Connections
    platformConnections: {
        [platformName: string]: {
            isEnabled: boolean;
            apiKey?: string;
            apiSecret?: string;
            accessToken?: string;
            refreshToken?: string;
            connectedAt?: Date;
            lastSync?: Date;
            shopId?: string;
            appKey?: string;
            appSecret?: string;
            sellerId?: string;
        };
    };
    
    // Default Quality Checkpoints
    qualityCheckpoints: QualityCheckpoint[];
    financials: {
        currencySymbol: string;
        taxRate: number;
        // Adding multi-currency support
        supportedCurrencies?: string[]; // List of supported currency codes (e.g., ['USD', 'EUR', 'THB'])
        currencyRates?: Record<string, number>; // Exchange rates relative to base currency (e.g., { 'EUR': 0.85, 'THB': 32.5 })
        baseCurrency?: string; // Base currency for conversions (e.g., 'USD')
        // NEW: Enhanced currency configuration
        currency?: {
            code: string;                   // "USD", "MMK", "THB", "EUR"
            symbol: string;                 // "$", "₭", "฿", "€"
            position: "prefix" | "suffix";  // Symbol placement
            decimalPlaces: number;          // 0, 2, 3, etc.
            thousandSeparator: string;      // ",", ".", " "
            decimalSeparator: string;       // ".", ","
        };
    };
    inventory: {
        lowStockThreshold: number;
        enableNegativeStock: boolean;
        barcode?: {
            autoGenerate: boolean;
            prefix: string;
            format: 'CODE128' | 'CODE39' | 'EAN13' | 'UPC' | 'QR';
        };
        supplier?: {
            required: boolean;
            autoCreate: boolean;
        };
        reorderPoint?: number;
        overstockThreshold?: number;
    };
    pos: {
        defaultTaxRate: number;
        receiptPaperSize: '80mm' | 'A4';
        invoiceHeaderText: string;
        invoiceFooterText: string;
        termsAndConditions: string;
        showLogo: boolean;
        showCustomerDetails: boolean;
        showStaffName: boolean;
        showBarcode: boolean;
        paymentMethods: string[];
        
        // Receipt Customization Options
        showDiscounts: boolean;
        showTaxBreakdown: boolean;
        showItemSKU: boolean;
        showItemWarranty: boolean;
        showItemDescription: boolean;
        receiptCompanyName: string;
        receiptHeaderMessage: string;
        receiptFooterMessage: string;
        receiptLogo: string;
        receiptFooterImage: string;
        showPromotionalMessage: boolean;
        promotionalMessage: string;
        
        // Receipt Printing Settings
        receipts: {
            autoPrint: boolean;
            includeCustomerDetails: boolean;
            footerMessage: string;
        };
        printCalibration?: {
            labels: {
                offsetTopMm: number;
                offsetLeftMm: number;
            };
            receipt: {
                offsetTopMm: number;
                offsetLeftMm: number;
            };
        };
        
        // Quick Sale Templates
        quickSaleTemplates: QuickSaleTemplate[];
        
        // Customer Display Screen
        customerDisplay: {
            enabled: boolean;
            showPromotions: boolean;
            showCompanyInfo: boolean;
            showRunningTotal: boolean;
            showItemDetails: boolean;
            customMessage: string;
        };
        
        // Tip Processing
        tipProcessing: {
            enabled: boolean;
            defaultMethods: string[];
            allowCustomMethod: boolean;
            showOnPOS: boolean;
        };
        
        // Return/Exchange Processing
        returnProcessing: {
            enabled: boolean;
            requireReason: boolean;
            allowExchange: boolean;
            refundMethods: string[];
            exchangeTimeLimitDays: number;
            restockingFeePercentage: number;
        };
        
        // Gift Card Processing
        giftCard: {
            enabled: boolean;
            allowIssue: boolean;
            allowRedeem: boolean;
            defaultExpiryDays: number;
            minimumIssueAmount: number;
            maximumIssueAmount: number;
            allowPartialRedemption: boolean;
        };
        
        // Purchase History Recommendations
        purchaseHistory: {
            enabled: boolean;
            maxRecommendations: number;
            showLastPurchasedDate: boolean;
            showTotalSpent: boolean;
        };
        
        // Cross-Selling & Upselling Recommendations
        crossSell: {
            enabled: boolean;
            maxRecommendations: number;
            showComplementaryItems: boolean;
            showHigherValueAlternatives: boolean;
            showFrequentlyBoughtTogether: boolean;
            minConfidenceThreshold: number; // Percentage threshold for recommendation confidence
        };
        
        // Sales Target Dashboard
        salesTarget: {
            enabled: boolean;
            monthlyTarget: number;
            quarterlyTarget: number;
            yearlyTarget: number;
            showTeamTargets: boolean;
            showIndividualTargets: boolean;
        };
        
        // Mobile POS Capabilities
        mobile: {
            enabled: boolean;
            enableTouchOptimizedUI: boolean;
            enableLargeButtons: boolean;
            enableQuickAddMode: boolean;
            enableSwipeActions: boolean;
            enableVoiceSearch: boolean;
            enableCameraScanner: boolean;
            defaultView: 'compact' | 'standard' | 'expanded';
            maxRecentCustomers: number;
            maxRecentProducts: number;
        };
    };
    // AI features have been removed
    ai: {
        enabled: boolean;
        dashboardInsightsModel: string;
        salesForecastModel: string;
        customerSummaryModel: string;
        financialsSummaryModel: string;
        productContentModel: string;
        // Add chat-specific AI settings
        chatModel?: string;
        tone?: string;
        systemPrompt?: string;
        apiKey?: string;
        // Vozz AI Chat Settings
        vozz: {
            enabled: boolean;
            provider: 'local' | 'google' | 'openai-compatible';
            apiKey: string;
            localEndpoint: string;
            remoteEndpoint: string;
            baseUrl?: string;
            localHost: string;
            model: string;
            temperature: number;
            maxTokens: number;
            systemPrompt: string;
            enabledRoles: string[];
            rolePrompts: {
                [role: string]: string;
            };
            context: {
                includeInventory: boolean;
                includeSales: boolean;
                includeCustomers: boolean;
                includeFinancials: boolean;
                includeUsers: boolean;
                includeSettings: boolean;
            };
            features: {
                enableQuickReplies: boolean;
                enableDataAnalysis: boolean;
                enableReportGeneration: boolean;
                enableProductSearch: boolean;
                enableActions: boolean;
            };
            display: {
                showInPublicStore: boolean;
                primaryColor: string;
                position: 'bottom-right' | 'bottom-left';
            };
        };
    };
    githubStorage: {
        enabled: boolean;
        owner: string;
        repo: string;
        branch: string;
        token: string;
        path: string;
    };
    cloudinaryStorage: {
        enabled: boolean;
        cloudName: string;
        apiKey: string;
        apiSecret: string;
        folder: string;
    };
    
    // Loyalty Program Settings
    loyalty: {
        enabled: boolean;
        pointsPerDollar: number;
        tierThresholds: {
            bronze: number;
            silver: number;
            gold: number;
            platinum: number;
        };
        tierBenefits: {
            bronze: string[];
            silver: string[];
            gold: string[];
            platinum: string[];
        };
        expirationDays: number;
    };
    
    // Appointment Scheduling Settings
    appointments: {
        enabled: boolean;
        defaultDuration: number; // in minutes
        startTime: string; // HH:mm format
        endTime: string; // HH:mm format
        interval: number; // in minutes
        services: string[]; // List of available services
        allowCustomerBooking: boolean;
        reminderEnabled: boolean;
        reminderTime: number; // Hours before appointment
    };
    
    // Mobile POS Capabilities
    mobile: {
        enabled: boolean;
        enableTouchOptimizedUI: boolean;
        enableLargeButtons: boolean;
        enableQuickAddMode: boolean;
        enableSwipeActions: boolean;
        enableVoiceSearch: boolean;
        enableCameraScanner: boolean;
        defaultView: 'compact' | 'standard' | 'expanded';
        maxRecentCustomers: number;
        maxRecentProducts: number;
    };

    
    // Layaway Settings
    layaway: {
        enabled: boolean;
        minimumDownPayment: number; // Minimum down payment percentage
        defaultTermDays: number; // Default layaway term in days
        allowPartialPickup: boolean; // Allow customers to pick up some items before full payment
        cancellationFee: number; // Cancellation fee percentage
        expirationDays: number; // Days after which layaway expires if no payment
    };
    
    // Offline Mode Settings
    offline: {
        enabled: boolean;
        autoSync: boolean;
        syncInterval: number; // in minutes
        maxRetryAttempts: number;
        showOfflineIndicator: boolean;
    };
    
    // API Settings
    api: {
        enabled: boolean;
        key?: string;
        rateLimit?: number;
    };
    
    // Bank Reconciliation Settings
    bankReconciliation: {
        enabled: boolean;
        autoMatchThreshold: number;
        requireApproval: boolean;
        defaultCurrency: string;
        showVarianceAlerts: boolean;
        varianceAlertThreshold: number;
    };
    
    // Pre-Order Settings
    preOrder: {
        enabled: boolean;
        requireDeposit: boolean;
        depositPercentage: number;
        maxPreOrderDays: number;
        minDepositAmount: number;
        allowPartialPayment: boolean;
        notifyCustomerDaysBeforeDelivery: number;
        autoFulfillWhenStockArrives: boolean;
        refundDepositOnCancel: boolean;
        depositRefundDays: number;
    };

}

export interface ProductVariant {
    id: string;
    productId: string;
    name: string;
    productStatus?: 'Service' | 'Ready';
    sku?: string;
    trackSerials?: boolean;
    // Per-variant condition (fallback when individualItem has no condition)
    condition?: 'New' | 'Used';
    // Per-variant battery condition (fallback when individualItem has no batteryCondition)
    batteryCondition?: string;

    // Device/Profile fields (laptop intake / QC)
    // @deprecated - Specs now stored per-device in individualItems. These remain for backward compatibility with existing products.
    processor?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    cores?: number;
    // @deprecated - Specs now stored per-device in individualItems.
    ramSlot1?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    ramSlot2?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    ramSlot3?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    ramSlot4?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    storage?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    storageUpgrade?: boolean;
    // @deprecated - Specs now stored per-device in individualItems.
    graphicsGpu?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    resolution?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    touchscreen?: boolean;
    // @deprecated - Specs now stored per-device in individualItems.
    webcam?: boolean;
    // @deprecated - Specs now stored per-device in individualItems.
    backlitKb?: boolean;
    // @deprecated - Specs now stored per-device in individualItems.
    fingerprint?: boolean;
    // @deprecated - Specs now stored per-device in individualItems.
    wifiStandard?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    portType?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    simNetwork?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    batteryHealth?: number;
    // @deprecated - Specs now stored per-device in individualItems.
    batteryCycles?: number;
    // @deprecated - Specs now stored per-device in individualItems.
    designCapacity?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    fullChargeCap?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    os?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    keyboardTest?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    displayTest?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    portsTest?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    speakerTest?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    micTest?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    cameraTest?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    bodyAPhoto?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    bodyBPhoto?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    bodyCPhoto?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    bodyDPhoto?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    warranty?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    notes?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    batchNumber?: string;
    // @deprecated - Specs now stored per-device in individualItems.
    expiryDate?: string;
    retailPrice?: number; // Retail price (same as salePrice, for UI/import compatibility)
    qty?: number; // convenience field (maps to quantity in UI/import)
    costPrice: number;
    salePrice: number;
    wholesalePrice: number;
    ecommercePrice?: number;
    quantity: number;
    warranty?: string;
    notes?: string;
    branchStock?: Record<string, number>;
    batchNumber?: string;
    expiryDate?: string;
    qualityCheckpoints?: QualityCheckpoint[];
    // JIT Inventory Fields
    reorderPoint?: number;
    safetyStock?: number;
    maxStock?: number;
    leadTimeInDays?: number;
    avgDailyUsage?: number;
    jitEnabled?: boolean;
    lastRestockDate?: Date;
    supplierLeadTime?: number;
    // Marketing Content Fields
    marketingTitle?: string;
    marketingDescription?: string;
    marketingTags?: string[];
    socialMediaCaption?: string;
    marketingCover?: string;          // Hero/cover image URL
    marketingPhotos?: string[];       // Up to 6 product photos
    
    // Individual Item Tracking
    individualItems?: Array<{
        id: string;  // Unique identifier for the individual item
        barcode: string;  // Specific barcode for this individual item
        productStatus?: 'Service' | 'Ready';
        processor?: string;
        cores?: number;
        ramSlot1?: string;
        ramSlot2?: string;
        ramSlot3?: string;
        ramSlot4?: string;
        storage?: string;
        storageUpgrade?: boolean;
        graphicsGpu?: string;
        resolution?: string;
        touchscreen?: boolean;
        webcam?: boolean;
        backlitKb?: boolean;
        fingerprint?: boolean;
        wifiStandard?: string;
        portType?: string;
        simNetwork?: string;
        batteryCondition?: string;
        batteryHealth?: number;
        batteryCycles?: number;
        designCapacity?: string;
        fullChargeCap?: string;
        os?: string;
        keyboardTest?: string;
        displayTest?: string;
        portsTest?: string;
        speakerTest?: string;
        micTest?: string;
        cameraTest?: string;
        bodyAPhoto?: string;
        bodyBPhoto?: string;
        bodyCPhoto?: string;
        bodyDPhoto?: string;
        warranty?: string;
        serialNumber?: string;
        rfidTag?: string;
        batchNumber?: string;
        expiryDate?: string;
        sold: boolean;  // Whether this individual item has been sold
        soldDate?: Date;  // When this individual item was sold
        saleId?: string;  // ID of the sale transaction that sold this item
        location?: string;  // Physical location of this individual item
        condition?: 'New' | 'Used';  // Condition of the item (for refurbished items)
        notes?: string;
    }>;
    availableItems?: string[];  // List of IDs for items currently available in stock
    soldItems?: string[];  // List of IDs for items that have been sold
}

export interface PurchaseOrderItem {
    productId: string;
    variantId: string;
    productName: string;
    variantName: string;
    sku?: string;
    quantity: number;
    unitCost: number;
    totalPrice: number;
}

export interface PurchaseOrder {
    id: string;
    supplier: string;
    orderDate: Date;
    expectedDeliveryDate?: Date;
    status: 'Draft' | 'Pending' | 'Confirmed' | 'Received' | 'Cancelled';
    items: PurchaseOrderItem[];
    totalAmount: number;
    notes?: string;
    createdBy: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface MarketingContent {
    title?: string;
    description?: string;
    socialMediaPost?: string;
    cta?: string;
    category?: 'Parts' | 'Laptops' | 'Bory';
}

export interface ProductHistoryEntry {
    id: string;
    user: string;
    field: string;
    oldValue: string;
    newValue: string;
    date: Date;
}

export interface Notification {
    id: string;
    type: 'info' | 'warning' | 'critical' | 'success' | 'error';
    title: string;
    message: string;
    entityType?: 'product' | 'sale' | 'inventory' | 'system' | string;
    entityId?: string | null;
    branchId?: string;
    targetRoles?: ('Staff' | 'Business Owner' | 'Admin' | 'Super Admin')[];
    targetUsers?: string[] | null;
    read: boolean;
    createdBy?: string; // 'system' or userId
    source?: 'POS' | 'Inventory' | 'Marketplace' | 'System' | 'Clawdbot' | string;
    timestamp: Date;
    userId?: string; // Optional: for user-specific notifications
    moduleId?: string; // Optional: to link to specific module (e.g., 'inventory', 'sales')
}
export interface Product {
    id: string;
    name: string;
    brand: string;
    model: string;
    category: string;
    supplier: string;
    description: string;
    specs?: string;
    remark?: string;
    images: string[];
    variants: ProductVariant[];
    marketingContent?: MarketingContent;
    salesType?: 'Retail' | 'Wholesale' | 'Both';
    marketplaceTargets?: string[];
    condition?: 'New' | 'Used';
    productStatus?: 'Service' | 'Ready'; // New field for product status
    history?: ProductHistoryEntry[];
    createdAt?: any;
    isNewlyAdded?: boolean; // Flag to indicate if the product is newly added to inventory
    live?: boolean; // Flag to indicate if the product is live in the public store
    marketplaceStatus?: Record<string, 'Not Posted' | 'Posted' | 'Need Update' | 'Updated'>; // Status of product posting to various marketplaces
    batteryCondition?: string; // Battery condition, typically recorded as a manual percentage like "85%"
    canUpgradeRAM?: boolean; // Whether RAM can be upgraded
    canUpgradeSSD?: boolean; // Whether SSD can be upgraded
    archived?: boolean; // Flag to indicate if product is archived

    // Intake fields
    date?: string; // YYYY-MM-DD
    customerId?: string; // must exist in customerIds/{customerId}
}
export interface CartItem extends ProductVariant {
    productName: string;
    cartQuantity: number;
    variantId?: string;
    selectedItemIds?: string[];
    // Individual items sold in this transaction
    individualItemsSold?: Array<{
        id: string;
        barcode: string;
        serialNumber?: string;
    }>;
}

export type SaleType = 'Sale' | 'Return' | 'Damage' | 'Internal Use' | 'Service' | 'Credit' | 'Debt Payment';
export type OrderChannel = 'POS' | 'Online Store' | 'Social Media' | 'Phone' | 'Shopee' | 'Lazada';
export type FulfillmentStatus = 'Pending' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled' | 'Returned';

export interface SplitPayment {
    method: string;
    amount: number;
}

export interface TipDetails {
    amount: number;
    method: string;
    includedInTotal: boolean; // Whether tip is included in the total amount or added on top
}

export interface LayawayPayment {
    id: string;
    amount: number;
    date: Date;
    paymentMethod: string;
    notes?: string;
}

export interface LayawayItem {
    productId: string;
    variantId: string;
    productName: string;
    variantName: string;
    sku?: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
}

export interface LayawayOrder {
    id: string;
    customerId: string;
    customerName: string;
    startDate: Date;
    targetDate: Date;
    status: 'active' | 'completed' | 'cancelled' | 'expired';
    items: LayawayItem[];
    totalAmount: number;
    downPayment: number;
    remainingBalance: number;
    payments: LayawayPayment[];
    notes?: string;
    staffId: string;
    branchId: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface SaleTransaction {
    id: string;
    date: Date;
    type: SaleType;
    originalSaleId?: string;
    items: CartItem[];
    totalAmount: number;
    subtotal: number;
    tax: number;
    discount: { type: 'fixed' | 'percentage'; value: number };
    paymentMethod: string;
    splitPayments?: SplitPayment[];
    tip?: TipDetails;
    customerId?: string;
    customerName?: string;
    staffId: string;
    staffName?: string;
    branchId: string;
    notes?: string;
    channel?: OrderChannel;
    fulfillmentStatus?: FulfillmentStatus;
    trackingNumber?: string;
    carrier?: string;
    totalCost: number;
    profit: number;
    
    // Debt tracking for credit sales
    debtAmount?: number; // Amount still owed for credit sales
    debtPaidAmount?: number; // Amount already paid toward credit sales
}

export interface CustomerNote {
    id: string;
    text: string;
    date: Date;
    staffName: string;
}

export interface CustomerActivity {
    id: string;
    customerId: string;
    action: 'created' | 'updated' | 'blocked' | 'unblocked' | 'approved' | 'payment_received' | 'note_added' | 'deleted';
    performedBy: string;
    staffName: string;
    details: string;
    timestamp: any;
}

export interface Customer {
    id: string;
    uid?: string;
    status?: CustomerStatus;
    customerId?: string;
    name: string;
    email: string;
    phone: string;
    address: string;
    type: 'retail' | 'wholesale';
    tags: string[];
    creditLimit: number;
    creditBalance: number;
    notes: CustomerNote[];
    createdAt?: any;
    branchId?: string;
    
    // Loyalty Program Fields
    loyaltyPoints: number;
    loyaltyTier: 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
    lastPurchaseDate?: Date;
    totalPurchases: number;
    loyaltyJoinDate?: Date;
    // Optional payment/banking fields (shared with portal)
    bankInfo?: BankInfo[];
    paymentMethods?: PaymentMethod[];
}

export type CustomerStatus = 'pending' | 'approved' | 'blocked';

export interface CustomerCartItem {
    productId: string;
    variantId?: string;
    quantity: number;
    price: number;
    name: string;
    image?: string;
}

export interface PaymentMethod {
    id: string;
    type: 'visa' | 'mastercard' | 'amex' | 'discover' | 'credit_card';
    maskedCardNumber: string; // e.g., **** **** **** 4444
    expiryMonth: string;
    expiryYear: string;
    cardBrand: string;
    paymentToken: string; // Token from payment gateway (Stripe, PayPal, etc.)
    isDefault: boolean;
    createdAt: any;
}

export interface BankInfo {
    id: string;
    bankName: string;
    accountNumber: string;
    accountHolder: string;
    isDefault: boolean;
}

export interface CustomerPortalUser {
    id: string;
    uid: string;
    customerId: string;
    email: string;
    name: string;
    phone: string;
    address: string;
    status: CustomerStatus;
    erpCustomerId?: string;
    type?: 'retail' | 'wholesale';
    tags?: string[];
    loyaltyTier: 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
    loyaltyPoints: number;
    totalPurchases: number;
    creditLimit: number;
    creditBalance: number;
    cart: CustomerCartItem[];
    bankInfo: BankInfo[];
    paymentMethods: PaymentMethod[];
    createdAt: any;
    updatedAt: any;
}

export interface InventoryLog {
    id: string;
    productId: string;
    variantId: string;
    branchId: string;
    type: 'Sale' | 'Return' | 'Shipment' | 'Adjustment' | 'Damage';
    quantityChange: number;
    costImpact?: number; // Cost impact for financial tracking (positive for returns, negative for sales)
    notes?: string;
    date: Date;
}

export type TaskStatus = 'To Do' | 'In Progress' | 'Done';

export interface TaskHistory {
    id: string;
    taskId: string;
    userId: string;
    action: 'created' | 'updated' | 'assigned' | 'status_changed' | 'commented';
    fieldName?: string;
    oldValue?: string;
    newValue?: string;
    comment?: string;
    timestamp: Date;
}

export interface Task {
    id: string;
    title: string;
    description: string;
    status: TaskStatus;
    assigneeId: string | null;
    creatorId: string;
    dueDate: Date | null;
    createdAt: Date;
    history?: TaskHistory[];
}

export type ExpenseCategory = string;

export interface TaxReport {
    id: string;
    period: string; // e.g., "2023-Q1", "2023-03"
    startDate: Date;
    endDate: Date;
    totalRevenue: number;
    taxableRevenue: number;
    taxRate: number;
    taxDue: number;
    totalExpenses: number;
    netProfit: number;
    filingStatus: 'pending' | 'filed' | 'paid';
    filedDate?: Date;
    createdAt: Date;
    updatedAt: Date;
}

export interface Expense {
    id: string;
    title: string;
    amount: number;
    category: ExpenseCategory;
    date: Date;
    // Approval workflow fields
    status?: 'pending' | 'approved' | 'rejected' | 'cancelled';
    submittedBy?: string;
    submittedAt?: Date;
    approvedBy?: string;
    approvedAt?: Date;
    rejectionReason?: string;
    notes?: string;
    receiptUrls?: string[];
    department?: string;
    costCenter?: string;
    priority?: 'low' | 'medium' | 'high' | 'urgent';
    expectedCompletionDate?: Date;
    actualCompletionDate?: Date;
    vendor?: string;
    paymentMethod?: string;
    createdAt?: Date;
    updatedAt?: Date;
}

export interface HistoryLog {
    id: string;
    entityType?: 'product' | 'sale' | 'inventory' | 'user' | 'customer' | 'payment' | string;
    entityId?: string;
    action?: 'create' | 'update' | 'delete' | 'stock_in' | 'stock_out' | 'price_change' | 'status_change' | string;
    changes?: {
        [field: string]: { from: any; to: any };
    };
    branchId?: string;
    performedBy?: {
        userId: string;
        role: 'Staff' | 'Business Owner' | 'Admin' | 'Super Admin';
    };
    source?: 'POS' | 'Inventory' | 'API' | 'Marketplace' | 'Clawdbot' | 'Manual' | string;
    timestamp?: Date;
    date?: Date;
    details?: string;
    user?: string;
}

export interface WarehouseZone {
    id: string;
    name: string;
    description?: string;
    zoneType: 'storage' | 'picking' | 'packing' | 'receiving' | 'shipping' | 'returns';
    capacity: number;
    currentLoad: number;
    location: string;
    assignedProducts: string[]; // Product IDs
    pickingOptimization?: 'by-aisle' | 'by-zone' | 'wave' | 'batch';
    createdAt?: Date;
    updatedAt?: Date;
}

export interface WarehouseLayout {
    id: string;
    name: string;
    dimensions: {
        length: number;
        width: number;
        height: number;
    };
    zones: WarehouseZone[];
    aisles?: number;
    rows?: number;
    bays?: number;
    locationFormat: string; // e.g., "A-01-01" for Aisle-Row-Bay
    createdAt?: Date;
    updatedAt?: Date;
}

export interface PickListItem {
    productId: string;
    variantId: string;
    productName: string;
    variantName: string;
    sku?: string;
    quantity: number;
    zone: string;
    location: string;
    pickedQuantity?: number;
    picked?: boolean;
}

export interface PickList {
    id: string;
    orderId: string;
    items: PickListItem[];
    zone?: string;
    priority: 'low' | 'medium' | 'high' | 'urgent';
    status: 'pending' | 'in-progress' | 'completed' | 'cancelled';
    pickedBy?: string;
    createdAt: Date;
    completedAt?: Date;
}

export interface PrintQueueItem {
    id: string;
    productName: string;
    variantName: string;
    barcode: string;
    sku?: string;
    specs: string;
    // Additional product details for label
    brand?: string;
    model?: string;
    ram?: string;
    storage?: string;
    cpu?: string;
    gpu?: string;
    resolution?: string;
    touchscreen?: string;
    condition?: string;
    price?: number;
}

export interface MarketingPromptConfig {
    mainInstruction: string;
    toneOfVoice: string;
    includeKeywords: string;
    targetAudience: string;
    negativeConstraints: string;
}

export interface MarketingPrompts {
    title: MarketingPromptConfig;
    description: MarketingPromptConfig;
    socialMediaPost: MarketingPromptConfig;
}

export interface MarketplacePriceRule {
    operation: 'increase' | 'decrease';
    type: 'percentage' | 'fixed';
    value: number;
}

export interface ShopeeSettings {
    isConnected: boolean;
    shopId: string;
    partnerId: string;
    secretKey: string;
    syncPrice: boolean;
    syncStock: boolean;
    autoSync: boolean;
    categoryMapping: Record<string, string>;
    priceRule: MarketplacePriceRule;
}

export interface ShopeeOrder {
    orderSn: string;
    orderStatus: 'UNPAID' | 'READY_TO_SHIP' | 'PROCESSED' | 'SHIPPED' | 'COMPLETED' | 'IN_CANCEL' | 'CANCELLED';
    createTime: number;
    totalAmount: number;
    buyerUsername: string;
    items: { itemId: string, itemName: string, modelName: string, quantity: number }[];
    trackingNumber?: string;
    shippingCarrier?: string;
}

export interface LazadaSettings {
    isConnected: boolean;
    appKey: string;
    appSecret: string;
    accessToken: string;
    syncPrice: boolean;
    syncStock: boolean;
    autoSync: boolean;
    categoryMapping: Record<string, string>;
    priceRule: MarketplacePriceRule;
}

export interface LazadaOrder {
    orderId: string;
    status: 'pending' | 'packed' | 'ready_to_ship' | 'shipped' | 'delivered' | 'canceled' | 'failed';
    price: number;
    createdAt: string;
    customerName: string;
    items: { orderItemId: string, name: string }[];
}

export interface MetaSettings {
    isConnected: boolean;
    appId: string;
    appSecret: string;
    accessToken: string;
    pageId: string;
    businessId: string;
    catalogId: string;
    pixelId: string;
    autoSync: boolean;
    syncStock: boolean;
}

export interface TikTokSettings {
    isConnected: boolean;
    appKey: string;
    appSecret: string;
    accessToken: string;
    shopId: string;
    shopCipher: string;
    syncPrice: boolean;
    syncStock: boolean;
    autoSync: boolean;
    categoryMapping: Record<string, string>;
    priceRule: MarketplacePriceRule;
}

export interface PreOrderPayment {
    id: string;
    amount: number;
    date: Date;
    paymentMethod: string;
    status: 'pending' | 'completed' | 'refunded';
    notes?: string;
}

export interface PreOrderItem {
    productId: string;
    variantId: string;
    productName: string;
    variantName: string;
    sku?: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
}

export interface PreOrder {
    id: string;
    customerId: string;
    customerName: string;
    customerEmail?: string;
    customerPhone?: string;
    items: PreOrderItem[];
    totalAmount: number;
    subtotal: number;
    tax: number;
    discount?: { type: 'fixed' | 'percentage'; value: number };
    
    // Deposit/Payment
    depositRequired: number;
    depositPaid: number;
    remainingBalance: number;
    paymentHistory: PreOrderPayment[];
    
    // Status tracking
    status: 'pending' | 'confirmed' | 'partial_paid' | 'paid' | 'stock_arrived' | 'fulfilled' | 'cancelled';
    expectedDeliveryDate?: Date;
    actualDeliveryDate?: Date;
    fulfillmentStatus?: FulfillmentStatus;
    
    // Metadata
    notes?: string;
    staffId: string;
    staffName?: string;
    branchId: string;
    orderChannel?: OrderChannel;
    
    createdAt: Date;
    updatedAt: Date;
    cancelledAt?: Date;
    cancelReason?: string;
}

export interface TikTokOrder {
    orderId: string;
    orderStatus: 'AWAITING_SHIPMENT' | 'AWAITING_COLLECTION' | 'IN_TRANSIT' | 'DELIVERED' | 'COMPLETED' | 'CANCELLED';
    createTime: number;
    totalAmount: number;
    buyerName: string;
    lineItems: { id: string, productName: string, quantity: number }[];
}

export interface CsvSaleRecord {
    [key: string]: string | number;
}

export interface QualityCheckpoint {
    id: string;
    name: string;
    description?: string;
    required: boolean;
    completed: boolean;
    completedBy?: string;
    completedDate?: Date;
    notes?: string;
}

export interface GiftCard {
    id: string;
    code: string;
    balance: number;
    initialBalance: number;
    issuedDate: Date;
    expiryDate?: Date;
    customerId?: string;
    customerName?: string;
    status: 'active' | 'used' | 'expired' | 'cancelled';
    notes?: string;
    transactions: GiftCardTransaction[];
}

export interface GiftCardTransaction {
    id: string;
    date: Date;
    amount: number;
    type: 'issue' | 'redeem' | 'refund' | 'adjustment';
    saleId?: string;
    notes?: string;
    staffId: string;
}

export interface Appointment {
    id: string;
    customerId: string;
    customerName: string;
    serviceType: string;
    date: Date;
    startTime: string; // HH:mm format
    endTime: string; // HH:mm format
    staffId: string;
    staffName: string;
    status: 'scheduled' | 'confirmed' | 'in-progress' | 'completed' | 'cancelled' | 'no-show';
    notes?: string;
    createdAt: Date;
    updatedAt: Date;
}

// Offline Mode Interfaces
export interface OfflineTransaction {
    id: string;
    type: 'sale' | 'return' | 'customer-update' | 'product-update';
    data: any;
    timestamp: Date;
    status: 'pending' | 'synced' | 'failed';
    retryCount: number;
    error?: string;
}

export interface OfflineSettings {
    enabled: boolean;
    autoSync: boolean;
    syncInterval: number; // in minutes
    maxRetryAttempts: number;
    showOfflineIndicator: boolean;
}

// Bank Reconciliation Interfaces
export interface BankStatementEntry {
    id: string;
    date: Date;
    description: string;
    amount: number;
    balance?: number;
    reference?: string;
    type: 'credit' | 'debit';
    // Added for automated matching
    matchedTransactionId?: string; // Reference to matched system transaction
    isAutoMatched?: boolean; // Whether this entry was auto-matched
}

export interface ReconciledTransaction {
    id: string;
    systemTransactionId?: string; // Reference to SaleTransaction or Expense
    statementEntryId?: string; // Reference to BankStatementEntry
    date: Date;
    description: string;
    amount: number;
    status: 'matched' | 'unmatched' | 'manual';
    variance?: number; // Difference between system and bank amounts
    // Added for enhanced tracking
    matchConfidence?: number; // Confidence score for auto-matching (0-100)
    matchedBy?: 'auto' | 'manual'; // How the match was made
}

export interface BankReconciliation {    id: string;
    accountId: string;
    accountName: string;
    statementDate: Date;
    openingBalance: number;
    closingBalance: number;
    statementClosingBalance: number;
    reconciledTransactions: ReconciledTransaction[];
    status: 'draft' | 'completed' | 'approved';
    createdAt: Date;
    completedAt?: Date;
    approvedAt?: Date;
    createdBy: string;
    completedBy?: string;
    approvedBy?: string;
}

export interface BankAccount {
    id: string;
    name: string;
    accountNumber: string;
    bankName: string;
    currency: string;
    isActive: boolean;
    createdAt: Date;
    lastReconciliationDate?: Date;
}

export interface Subscription {
    id: string;
    customerId: string;
    customerName: string;
    productName: string;
    productId?: string;
    variantId?: string;
    amount: number;
    currency: string;
    billingCycle: 'weekly' | 'monthly' | 'quarterly' | 'yearly';
    startDate: Date;
    endDate?: Date;
    nextBillingDate: Date;
    status: 'active' | 'paused' | 'cancelled' | 'expired';
    paymentMethod: string;
    notes?: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface SubscriptionPayment {
    id: string;
    subscriptionId: string;
    amount: number;
    date: Date;
    status: 'pending' | 'paid' | 'failed' | 'refunded';
    paymentMethod: string;
    transactionId?: string;
    notes?: string;
}

export interface MarketplaceConfig {
    baseUrl: string;
    authType: 'HMAC_SHA256' | 'OAuth2' | 'Bearer';
    endpoints: {
        updateStock: string;
        getOrders: string;
    };
    fieldMapping: {
        quantity: string;
        ecommercePrice: string;
        sku?: string;
    };
}

export interface MarketplaceCredentials {
    appKey?: string;
    appSecret?: string;
    accessToken?: string;
    tokenExpiresAt?: string; // ISO date string — when the access token expires
}

export interface Marketplace {
    key: string;
    label: string;
    platform: string;
    brand: string;
    enabled: boolean;
    color: string;
    config?: MarketplaceConfig;
    credentials?: MarketplaceCredentials;
}

export interface SystemLog {
    id: string;
    level: 'info' | 'warning' | 'error';
    service: 'firebase' | 'auth' | 'cloudinary' | 'marketplace' | 'api' | 'webhook' | string;
    message: string;
    branchId?: string | null;
    relatedEntityId?: string | null;
    payload?: Record<string, any> | null;
    timestamp: Date;
}

export interface AppStore {
    currentUser: User | null;
    users: User[];
    companyInfo: CompanyInfo;
    branches: Branch[];
    currentBranchId: string;
    products: Product[];
    productsSyncStatus: 'idle' | 'loading' | 'ready' | 'error';
    productCategories: string[];
    sales: SaleTransaction[];
    customers: Customer[];
    inventoryLogs: InventoryLog[];
    expenses: Expense[];
    fixedAssets: FixedAsset[];
    depreciationEntries: DepreciationEntry[];
    financialSnapshots: FinancialSnapshot[];
    expenseCategories: string[];
    tasks: Task[];
    historyLogs: HistoryLog[];
    printQueue: PrintQueueItem[];
    purchaseOrders: PurchaseOrder[];
    layawayOrders: LayawayOrder[];
    giftCards: GiftCard[];
    appointments: Appointment[];
    offlineTransactions: OfflineTransaction[];
    bankAccounts: BankAccount[];
    bankReconciliations: BankReconciliation[];
    notifications: Notification[];
    systemLogs: SystemLog[];
    warehouseLayouts: WarehouseLayout[];
    pickLists: PickList[];
    // Marketing prompts for AI features (removed)
    marketingPrompts: MarketingPrompts;
    appSettings: AppSettings;    
    // Marketplace State
    shopeeSettings: ShopeeSettings;
    shopeeOrders: ShopeeOrder[];
    lazadaSettings: LazadaSettings;
    lazadaOrders: LazadaOrder[];
    metaSettings: MetaSettings;
    tikTokSettings: TikTokSettings;
    tikTokOrders: TikTokOrder[];
    platformPostStatus: Record<string, Record<string, boolean>>;
    platforms: string[];
    marketplaces: Marketplace[];
    cart: CartItem[];
    currentCustomerId?: string;
    
    // Analytics and Reporting Data
    metaAnalyticsData?: any[];
    metaAudienceData?: any[];
    tikTokAnalyticsData?: any[];
    chatMessages?: any[];
    
    // Order Processing Assignments
    processingAssignments: Record<string, { userId: string; assignedAt: Date; completedAt?: Date }>;
    
    // Training
    trainingCourses: TrainingCourse[];
    userTrainings: UserTraining[];
    
    // Performance Evaluations
    performanceEvaluations: PerformanceEvaluation[];
    
    // Time and Attendance Tracking
    timeEntries: TimeEntry[];
    leaveRequests: LeaveRequest[];
    
    // Skill Assessment
    skills: Skill[];
    userSkills: UserSkill[];
    skillAssessments: SkillAssessment[];
    
    // Payroll
    payrolls: Payroll[];
    
    // Pre-Orders
    preOrders: PreOrder[];
    setCurrentUser: (userId: string) => void;
    login: (u: string, p: string) => Promise<{ success: boolean; user?: User | null; requires2FA?: boolean; sessionId?: any; error?: string; }>;
    complete2FALogin: (sessionId: string, token: string) => Promise<{ success: boolean; error?: string }>;
    logout: () => Promise<void>;
    addPurchaseOrder: (order: Omit<PurchaseOrder, 'id' | 'createdAt' | 'updatedAt'>) => void;
    updatePurchaseOrder: (id: string, updates: Partial<PurchaseOrder>) => void;
    deletePurchaseOrder: (id: string) => void;
    
    setCurrentBranch: (id: string) => void;
    updateAppSettings: (section: keyof AppSettings, settings: any) => Promise<void>;
    loadAppSettings: () => Promise<void>;
    loadCompanyInfo: () => Promise<void>;
    subscribeToAppSettings: () => () => void;
    subscribeToCompanyInfo: () => () => void;
    updateCompanyInfo: (info: CompanyInfo) => Promise<void>;
    addBranch: (branch: Omit<Branch, 'id'>) => Promise<void>;
    updateBranch: (branch: Branch) => Promise<void>;
    deleteBranch: (id: string) => Promise<void>;

    addProduct: (product: Omit<Product, 'id'|'createdAt'>) => Promise<void>;
    updateProduct: (product: Product) => Promise<void>;
    updateProducts: (ids: string[], updates: Partial<Product>) => Promise<void>;
    deleteProducts: (ids: string[]) => Promise<void>;
    setProductsSyncStatus: (status: 'idle' | 'loading' | 'ready' | 'error') => void;
    importProducts: (products: Product[]) => Promise<void>;
    addProductCategory: (cat: string) => void;
    deleteProductCategory: (cat: string) => void;
    updateProductMarketingContent: (id: string, content: MarketingContent) => Promise<void>;
    markProductAsConfigured: (id: string) => Promise<void>;
    addInventoryLog: (log: Omit<InventoryLog, 'id'|'date'>) => Promise<void>;
    addHistoryLog: (log: Omit<HistoryLog, 'id'|'date'|'timestamp'>) => Promise<void>;
    setHistoryLogs: (logs: HistoryLog[]) => void;
    setSystemLogs: (logs: SystemLog[]) => void;
    addToCart: (variant: ProductVariant, productName: string) => void;
    removeFromCart: (itemId: string) => void;
    updateCartQuantity: (itemId: string, quantity: number) => void;
    updateCartItemPrice: (itemId: string, price: number) => void;
    clearCart: () => void;
    setPosCustomer: (customerId?: string) => void;

    processSale: (
        cart: CartItem[], 
        type: SaleType, 
        discount: { type: 'fixed' | 'percentage'; value: number }, 
        paymentMethod: string, 
        notes: string, 
        customerId?: string, 
        staffId?: string,
        channel?: OrderChannel,
        fulfillmentStatus?: FulfillmentStatus,
        splitPayments?: SplitPayment[],
        tip?: TipDetails,
        originalSaleId?: string
    ) => SaleTransaction;
    
    updateSaleFulfillment: (saleId: string, status: FulfillmentStatus, tracking: string, carrier: string) => Promise<void>;

    addCustomer: (customer: Omit<Customer, 'id'|'creditBalance'|'notes'|'createdAt'>) => Promise<Customer>;
    updateCustomer: (customer: Customer) => Promise<void>;
    deleteCustomer: (id: string) => Promise<void>;
    addCustomerNote: (customerId: string, text: string) => Promise<void>;
    processDebtPayment: (customerId: string, amount: number, notes?: string) => void;

    addExpense: (expense: Omit<Expense, 'id'>) => Promise<void>;
    updateExpense: (id: string, updates: Partial<Expense>) => Promise<void>;
    deleteExpense: (id: string) => Promise<void>;
    addFixedAsset: (asset: Omit<FixedAsset, 'id' | 'branchId' | 'accumulatedDepreciation' | 'netBookValue' | 'createdAt' | 'updatedAt'>) => Promise<void>;
    updateFixedAsset: (id: string, updates: Partial<FixedAsset>) => Promise<void>;
    deleteFixedAsset: (id: string) => Promise<void>;
    upsertDepreciationEntry: (entry: Omit<DepreciationEntry, 'id'> & { id?: string }) => Promise<void>;
    deleteDepreciationEntry: (id: string) => Promise<void>;
    addFinancialSnapshot: (snapshot: Omit<FinancialSnapshot, 'id' | 'branchId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
    updateFinancialSnapshot: (id: string, updates: Partial<FinancialSnapshot>) => Promise<void>;
    deleteFinancialSnapshot: (id: string) => Promise<void>;
    submitExpenseForApproval: (id: string, userId: string) => void;
    approveExpense: (id: string, approverId: string) => void;
    rejectExpense: (id: string, approverId: string, rejectionReason?: string) => void;
    cancelExpense: (id: string) => void;
    addExpenseCategory: (cat: string) => void;
    deleteExpenseCategory: (cat: string) => void;
    
    // Warehouse Management
    addWarehouseLayout: (layout: Omit<WarehouseLayout, 'id' | 'createdAt' | 'updatedAt'>) => void;
    updateWarehouseLayout: (id: string, updates: Partial<WarehouseLayout>) => void;
    deleteWarehouseLayout: (id: string) => void;
    addWarehouseZone: (layoutId: string, zone: Omit<WarehouseZone, 'id' | 'createdAt' | 'updatedAt'>) => void;
    updateWarehouseZone: (layoutId: string, zoneId: string, updates: Partial<WarehouseZone>) => void;
    deleteWarehouseZone: (layoutId: string, zoneId: string) => void;
    
    // Pick List Management
    createPickList: (pickList: Omit<PickList, 'id' | 'createdAt'>) => void;
    updatePickList: (id: string, updates: Partial<PickList>) => void;
    deletePickList: (id: string) => void;
    completePickListItem: (pickListId: string, itemIndex: number, pickedQuantity: number) => void;

    addTask: (task: Omit<Task, 'id'|'createdAt'>) => Promise<void>;
    updateTask: (taskId: string, updates: Partial<Task>) => Promise<void>;

    addUser: (user: Omit<User, 'id'>) => Promise<void>;
    updateUser: (user: User) => Promise<void>;
    deleteUser: (id: string) => void;
    refreshUsers: () => Promise<User[]>;

    addToPrintQueue: (item: Omit<PrintQueueItem, 'id'>) => void;
    removeFromPrintQueue: (id: string) => void;
    clearPrintQueue: () => void;
    updateMarketingPrompts: (prompts: MarketingPrompts) => void;

    updateShopeeSettings: (s: Partial<ShopeeSettings>) => void;
    syncShopeeOrders: () => void;
    shipShopeeOrder: (sn: string, tracking: string) => void;

    updateLazadaSettings: (s: Partial<LazadaSettings>) => void;
    syncLazadaOrders: () => void;
    shipLazadaOrder: (id: string, tracking: string) => void;

    updateMetaSettings: (s: Partial<MetaSettings>) => void;
    syncMetaCatalog: () => void;

    updateTikTokSettings: (s: Partial<TikTokSettings>) => void;
    syncTikTokOrders: () => void;
    shipTikTokOrder: (id: string, tracking: string) => void;

    addPlatform: (name: string) => void;
    updatePlatformName: (oldName: string, newName: string) => void;
    deletePlatform: (name: string) => void;
    updatePlatformPostStatus: (productId: string, platform: string, status: boolean) => void;

    // Quality Control Actions
    addQualityCheckpoint: (productId: string, variantId: string, checkpoint: Omit<QualityCheckpoint, 'id'>) => void;
    updateQualityCheckpoint: (productId: string, variantId: string, checkpointId: string, updates: Partial<QualityCheckpoint>) => void;
    removeQualityCheckpoint: (productId: string, variantId: string, checkpointId: string) => void;
    
    // App Settings Quality Checkpoints Actions
    updateQualityCheckpoints: (checkpoints: QualityCheckpoint[]) => void;
    addQualityCheckpointToSettings: (checkpoint: Omit<QualityCheckpoint, 'id'>) => void;
    updateQualityCheckpointInSettings: (checkpointId: string, updates: Partial<QualityCheckpoint>) => void;
    removeQualityCheckpointFromSettings: (checkpointId: string) => void;
    
    // Loyalty Program Actions
    addLoyaltyPoints: (customerId: string, points: number, purchaseAmount?: number) => void;
    redeemLoyaltyPoints: (customerId: string, points: number) => void;
    resetLoyaltyPoints: (customerId: string) => void;
    
    // Layaway Actions
    createLayawayOrder: (order: Omit<LayawayOrder, 'id' | 'createdAt' | 'updatedAt'>) => void;
    updateLayawayOrder: (orderId: string, updates: Partial<LayawayOrder>) => void;
    cancelLayawayOrder: (orderId: string, cancellationFee?: number) => void;
    addLayawayPayment: (orderId: string, payment: Omit<LayawayPayment, 'id' | 'date'>) => void;
    completeLayawayOrder: (orderId: string) => void;
    updateLayawaySettings: (settings: Partial<AppSettings['layaway']>) => void;
    
    // Quick Sale Templates Actions
    addQuickSaleTemplate: (template: Omit<QuickSaleTemplate, 'id' | 'createdAt'>) => void;
    updateQuickSaleTemplate: (templateId: string, updates: Partial<QuickSaleTemplate>) => void;
    deleteQuickSaleTemplate: (templateId: string) => void;
    applyQuickSaleTemplate: (templateId: string) => void;
    
    // Customer Display Screen Actions
    updateCustomerDisplaySettings: (settings: Partial<AppSettings['pos']['customerDisplay']>) => void;
    
    // Tip Processing Actions
    updateTipProcessingSettings: (settings: Partial<AppSettings['pos']['tipProcessing']>) => void;
    
    // Gift Card Processing Actions
    updateGiftCardSettings: (settings: Partial<AppSettings['pos']['giftCard']>) => void;
    issueGiftCard: (card: Omit<GiftCard, 'id' | 'issuedDate' | 'transactions'>) => void;
    redeemGiftCard: (cardId: string, amount: number, saleId?: string) => void;
    addGiftCardFunds: (cardId: string, amount: number) => void;
    
    // Appointment Scheduling Actions
    addAppointment: (appointment: Omit<Appointment, 'id' | 'createdAt' | 'updatedAt'>) => void;
    updateAppointment: (appointmentId: string, updates: Partial<Appointment>) => void;
    deleteAppointment: (appointmentId: string) => void;
    updateAppointmentSettings: (settings: Partial<AppSettings['appointments']>) => void;
    
    // Bank Reconciliation Actions
    addBankAccount: (account: Omit<BankAccount, 'id' | 'createdAt'>) => void;
    updateBankAccount: (account: BankAccount) => void;
    deleteBankAccount: (id: string) => void;
    addBankReconciliation: (reconciliation: Omit<BankReconciliation, 'id' | 'createdAt'>) => void;
    updateBankReconciliation: (id: string, updates: Partial<BankReconciliation>) => void;
    deleteBankReconciliation: (id: string) => void;
    updateBankReconciliationSettings: (settings: Partial<AppSettings['bankReconciliation']>) => void;
    
    // Training Actions
    addTrainingCourse: (course: Omit<TrainingCourse, 'id' | 'createdAt' | 'updatedAt'>) => void;
    updateTrainingCourse: (id: string, updates: Partial<TrainingCourse>) => void;
    deleteTrainingCourse: (id: string) => void;
    assignTraining: (training: Omit<UserTraining, 'id'>) => void;
    updateTrainingProgress: (id: string, updates: Partial<UserTraining>) => void;
    completeTraining: (id: string, score?: number) => void;
    
    // Performance Evaluation Actions
    addPerformanceEvaluation: (evaluation: Omit<PerformanceEvaluation, 'id' | 'createdAt' | 'updatedAt'>) => void;
    updatePerformanceEvaluation: (id: string, updates: Partial<PerformanceEvaluation>) => void;
    deletePerformanceEvaluation: (id: string) => void;
    submitPerformanceEvaluation: (id: string) => void;
    approvePerformanceEvaluation: (id: string) => void;
    
    // Time and Attendance Tracking Actions
    addTimeEntry: (entry: Omit<TimeEntry, 'id' | 'createdAt' | 'updatedAt'>) => void;
    updateTimeEntry: (id: string, updates: Partial<TimeEntry>) => void;
    deleteTimeEntry: (id: string) => void;
    approveTimeEntry: (id: string) => void;
    rejectTimeEntry: (id: string) => void;
    
    addLeaveRequest: (request: Omit<LeaveRequest, 'id' | 'createdAt' | 'updatedAt'>) => void;
    updateLeaveRequest: (id: string, updates: Partial<LeaveRequest>) => void;
    deleteLeaveRequest: (id: string) => void;
    approveLeaveRequest: (id: string, approverId: string) => void;
    rejectLeaveRequest: (id: string, approverId: string) => void;
    
    // Skill Assessment Actions
    addSkill: (skill: Omit<Skill, 'id'>) => void;
    updateSkill: (id: string, updates: Partial<Skill>) => void;
    deleteSkill: (id: string) => void;
    
    addUserSkill: (userSkill: Omit<UserSkill, 'id' | 'createdAt' | 'updatedAt'>) => void;
    updateUserSkill: (id: string, updates: Partial<UserSkill>) => void;
    deleteUserSkill: (id: string) => void;
    
    addSkillAssessment: (assessment: Omit<SkillAssessment, 'id' | 'createdAt' | 'updatedAt'>) => void;
    updateSkillAssessment: (id: string, updates: Partial<SkillAssessment>) => void;
    deleteSkillAssessment: (id: string) => void;
    verifySkillAssessment: (id: string, verifierId: string) => void;
    
    // Order Processing Assignment Actions
    assignOrderProcessor: (orderId: string, userId: string) => void;
    completeOrderProcessing: (orderId: string) => void;
    
    // Payroll Actions
    addPayroll: (payroll: Omit<Payroll, 'id' | 'createdAt' | 'updatedAt'>) => void;
    updatePayroll: (id: string, updates: Partial<Payroll>) => void;
    deletePayroll: (id: string) => void;
    processPayroll: (id: string) => void;
    markPayrollAsPaid: (id: string, paymentDate: Date, paymentMethod: string) => void;
    
    // Notification Actions
    addNotification: (notification: Omit<Notification, 'id' | 'timestamp' | 'read'>) => void;
    markNotificationAsRead: (id: string) => void;
    markAllNotificationsAsRead: () => void;
    removeNotification: (id: string) => void;
    clearAllNotifications: () => void;

    // Subscription Billing Actions
    addSubscription: (subscription: Omit<Subscription, 'id' | 'createdAt' | 'updatedAt'>) => void;
    updateSubscription: (id: string, updates: Partial<Subscription>) => void;
    cancelSubscription: (id: string) => void;
    processSubscriptionPayment: (payment: Omit<SubscriptionPayment, 'id' | 'date'>) => void;
    updateSubscriptionPayment: (id: string, updates: Partial<SubscriptionPayment>) => void;
    
    // Pre-Order Actions
    createPreOrder: (preOrder: Omit<PreOrder, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
    updatePreOrder: (id: string, updates: Partial<PreOrder>) => Promise<void>;
    deletePreOrder: (id: string) => Promise<void>;
    addPreOrderPayment: (preOrderId: string, payment: Omit<PreOrderPayment, 'id'>) => Promise<void>;
    fulfillPreOrder: (preOrderId: string, fulfillmentStatus: FulfillmentStatus, trackingNumber?: string) => Promise<void>;
    cancelPreOrder: (preOrderId: string, reason?: string, refundDeposit?: boolean) => Promise<void>;
    notifyPreOrderCustomer: (preOrderId: string, subject: string, message: string) => Promise<void>;
    
    // Function to manually sync all live products to public collection
    syncAllLiveProductsToPublic: () => Promise<{ synced: number; removed: number }>;
    
    // Function to force refresh public products subscription
    refreshPublicProducts: () => Promise<any>;
    
    // Analytics and Reporting Data Setters
    setMetaAnalyticsData: (data: any[]) => void;
    setMetaAudienceData: (data: any[]) => void;
    setTikTokAnalyticsData: (data: any[]) => void;
    setChatMessages: (messages: any[]) => void;
    
}

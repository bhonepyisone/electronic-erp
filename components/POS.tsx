
import React, { useState, useMemo, useEffect, useRef, useCallback, useDeferredValue } from 'react';
import type { AppStore, Product, SaleTransaction, Customer, SaleType, ProductVariant, OrderChannel, GiftCard } from '../types';
import Invoice from './Invoice';
import { useModal as useEntityModal } from './modals/ModalContext';
import { Icon } from './icons';
import { ConfigProvider, theme } from 'antd';
import { formatCurrency, getCurrencyConfigFromSettings } from '../utils/currencyFormatter';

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

const POS: React.FC<{ store: AppStore }> = ({ store }) => {
  const { openModal: openEntityModal } = useEntityModal();
  // Destructure with default for cart to prevent crash if store is initializing or malformed
  const { products, processSale, processDebtPayment, addCustomer, customers, companyInfo, currentUser, users, appSettings, addToCart: addToGlobalCart, cart = [], currentCustomerId, setPosCustomer, updateCartQuantity, updateCartItemPrice, clearCart, currentBranchId, branches, addLoyaltyPoints, giftCards, redeemGiftCard, sales, offlineTransactions } = store;
  const [productSearch, setProductSearch] = useState('');
  const deferredProductSearch = useDeferredValue(productSearch);
  const [visibleProductCount, setVisibleProductCount] = useState(24);
  const loadMoreProductsRef = useRef<HTMLDivElement | null>(null);
  const [categoryFilter, setCategoryFilter] = useState('All Categories');
  const [sortOption, setSortOption] = useState('name'); // name, price-asc, price-desc, stock-high, stock-low
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedStaffId, setSelectedStaffId] = useState<string>(currentUser?.id || '');
  const [invoice, setInvoice] = useState<SaleTransaction | null>(null);
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [saleType, setSaleType] = useState<SaleType>('Sale');
  const [discount, setDiscount] = useState({ type: 'fixed' as 'fixed' | 'percentage', value: 0 });
  const [notes, setNotes] = useState('');
  const [selectedReturnSaleId, setSelectedReturnSaleId] = useState<string>('');
  const [variantSelector, setVariantSelector] = useState<{ product: Product, variants: ProductVariant[] } | null>(null);
  const [channel, setChannel] = useState<OrderChannel>('POS');
  const [paymentMethod, setPaymentMethod] = useState<string>(appSettings.pos.paymentMethods?.[0] || 'Cash');
  const [useSplitPayment, setUseSplitPayment] = useState(false);
  const [splitPayments, setSplitPayments] = useState<{ method: string; amount: number }[]>([{ method: appSettings.pos.paymentMethods?.[0] || 'Cash', amount: 0 }]);
  
  // Tip Processing State
  const [showTipSection, setShowTipSection] = useState(false);
  const [tipAmount, setTipAmount] = useState(0);
  const [tipMethod, setTipMethod] = useState<string>(appSettings.pos.tipProcessing?.defaultMethods?.[0] || 'Cash');
  const [tipIncludedInTotal, setTipIncludedInTotal] = useState(false);
  
  // Layaway Management State
  const [showLayawaySection, setShowLayawaySection] = useState(false);
  const [layawayDownPayment, setLayawayDownPayment] = useState(0);
  const [layawayTargetDate, setLayawayTargetDate] = useState<Date>(() => {
    const date = new Date();
    date.setDate(date.getDate() + appSettings.layaway.defaultTermDays);
    return date;
  });
  const [layawayNotes, setLayawayNotes] = useState('');
  
  // Gift Card State
  const [showGiftCardSection, setShowGiftCardSection] = useState(false);
  const [giftCardCode, setGiftCardCode] = useState('');
  const [giftCardAmount, setGiftCardAmount] = useState(0);
  const [selectedGiftCard, setSelectedGiftCard] = useState<GiftCard | null>(null);

  // Appointment Scheduling State
  const [showAppointmentSection, setShowAppointmentSection] = useState(false);
  const [appointmentDate, setAppointmentDate] = useState<Date>(new Date());
  const [appointmentTime, setAppointmentTime] = useState<string>('');
  const [appointmentService, setAppointmentService] = useState<string>('');
  const [appointmentNotes, setAppointmentNotes] = useState<string>('');
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  
  // Pre-Order State
  const [showPreOrderSection, setShowPreOrderSection] = useState(false);
  const [preOrderExpectedDelivery, setPreOrderExpectedDelivery] = useState<Date>(() => {
    const date = new Date();
    date.setDate(date.getDate() + 14); // Default 14 days
    return date;
  });
  const [preOrderNotes, setPreOrderNotes] = useState('');
  const [isPreOrder, setIsPreOrder] = useState(false);
  
  // Mobile POS State
  const [mobileView, setMobileView] = useState<'catalog' | 'cart'>('catalog');
  const [showQuickActions, setShowQuickActions] = useState(false);
  const [recentProducts, setRecentProducts] = useState<string[]>([]);
  const [recentCustomers, setRecentCustomers] = useState<string[]>([]);
  const currentBranchName = currentBranchId === 'all' ? 'All Branches (Global)' : branches.find(b => b.id === currentBranchId)?.name || 'Unknown';
  const currencyConfig = useMemo(() => getCurrencyConfigFromSettings(appSettings), [appSettings]);
  const formatMoney = useCallback((amount: number) => formatCurrency(amount, currencyConfig), [currencyConfig]);
  // Helper to get stock for current branch context
  const getStock = (v: ProductVariant) => {
      if (currentBranchId === 'all') {
          if (v.availableItems && Array.isArray(v.availableItems)) {
              return v.availableItems.length;
          }
          return Math.max(0, Number(v.quantity) || 0);
      }

      const branchQuantity = v.branchStock?.[currentBranchId];
      if (typeof branchQuantity === 'number') {
          return Math.max(0, branchQuantity);
      }

      // Support older products that still store stock only on quantity.
      if (!v.branchStock || Object.keys(v.branchStock).length === 0) {
          if (v.availableItems && Array.isArray(v.availableItems)) {
              return v.availableItems.length;
          }
          return Math.max(0, Number(v.quantity) || 0);
      }

      return 0;
  };

  // Ensure selectedStaffId defaults to current user if not set
  useEffect(() => {
      if (!selectedStaffId && currentUser) {
          setSelectedStaffId(currentUser.id);
      }
      // Update split payments when payment method changes
      if (!useSplitPayment) {
          setSplitPayments([{ method: paymentMethod, amount: 0 }]);
      }
  }, [currentUser, selectedStaffId, paymentMethod, useSplitPayment]);

  // Generate available time slots based on appointment settings
  useEffect(() => {
    if (appSettings.appointments.enabled) {
      const slots: string[] = [];
      const start = appSettings.appointments.startTime;
      const end = appSettings.appointments.endTime;
      const interval = appSettings.appointments.interval;
      
      // Parse start and end times
      const [startHours, startMinutes] = start.split(':').map(Number);
      const [endHours, endMinutes] = end.split(':').map(Number);
      
      let currentHours = startHours;
      let currentMinutes = startMinutes;
      
      while (currentHours < endHours || (currentHours === endHours && currentMinutes < endMinutes)) {
        // Format time as HH:mm
        const timeString = `${currentHours.toString().padStart(2, '0')}:${currentMinutes.toString().padStart(2, '0')}`;
        slots.push(timeString);
        
        // Increment by interval
        currentMinutes += interval;
        if (currentMinutes >= 60) {
          currentHours += Math.floor(currentMinutes / 60);
          currentMinutes = currentMinutes % 60;
        }
      }
      
      setAvailableSlots(slots);
      
      // Set default time to first available slot
      if (slots.length > 0 && !appointmentTime) {
        setAppointmentTime(slots[0]);
      }
    }
  }, [appSettings.appointments, appointmentTime]);

  // Sync local customer search with global state on mount/change
  useEffect(() => {
      const currentCustomer = customers.find(c => c.id === currentCustomerId);
      if (currentCustomer) {
          setCustomerSearch(currentCustomer.name);
      } else {
          setCustomerSearch('');
      }
  }, [currentCustomerId, customers]);

  useEffect(() => {
    if (!invoice || !appSettings.pos.receipts?.autoPrint) return;
    const timer = window.setTimeout(() => {
      window.print();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [invoice, appSettings.pos.receipts?.autoPrint]);

  // Get offline transactions that need syncing
  const pendingTransactions = useMemo(() => 
    offlineTransactions.filter(tx => tx.status === 'pending'), 
  [offlineTransactions]);

  const failedTransactions = useMemo(() => 
    offlineTransactions.filter(tx => tx.status === 'failed'), 
  [offlineTransactions]);

  const posVisibleProducts = useMemo(
    () =>
      products.filter(
        (p) =>
          p.archived !== true &&
          p.productStatus !== 'Service'
      ),
    [products]
  );

  const posScannableProducts = useMemo(
    () =>
      products.filter(
        (p) =>
          p.archived !== true &&
          p.productStatus !== 'Service'
      ),
    [products]
  );

  const searchInputRef = useRef<HTMLInputElement>(null);
  const [cartScannerValue, setCartScannerValue] = useState('');
  const [isCartScannerActive, setIsCartScannerActive] = useState(false);
  const cartBarcodeBuffer = useRef('');
  const cartLastKeyTime = useRef(0);
  const cartScanFinalizeTimeout = useRef<number | null>(null);

  const focusCartScanner = useCallback(() => {
    window.requestAnimationFrame(() => {
      setIsCartScannerActive(true);
    });
  }, []);

  useEffect(() => {
    if (saleType === 'Sale') {
      setCartScannerValue('');
      return;
    }

    setCartScannerValue('');
    setIsCartScannerActive(false);
    if (cartScanFinalizeTimeout.current) {
      window.clearTimeout(cartScanFinalizeTimeout.current);
      cartScanFinalizeTimeout.current = null;
    }
  }, [saleType]);

  const handleBarcodeScan = useCallback((code: string) => {
    const normalizedCode = code.trim();
    if (!normalizedCode) return;

    // First, check for exact barcode/SKU match
    let product = posScannableProducts.find(p => 
        p.variants.some(v => 
            (v.barcode && v.barcode.toLowerCase() === normalizedCode.toLowerCase()) || 
            (v.sku && v.sku.toLowerCase() === normalizedCode.toLowerCase())
        )
    );

    // If not found, check for individual item barcode match
    if (!product) {
        // Look for individual item with matching barcode
        for (const prod of posScannableProducts) {
            for (const variant of prod.variants) {
                if (variant.individualItems && Array.isArray(variant.individualItems)) {
                    const matchingIndividualItem = variant.individualItems.find(ii => 
                        ii.barcode && ii.barcode.toLowerCase() === normalizedCode.toLowerCase() && !ii.sold
                    );
                    
                    if (matchingIndividualItem) {
                        const alreadyInCart = cart.some(item =>
                          item.selectedItemIds?.includes(matchingIndividualItem.id)
                        );
                        if (alreadyInCart) {
                          alert(`Device ${matchingIndividualItem.barcode} is already in the cart.`);
                          focusCartScanner();
                          return;
                        }

                        // Found a specific individual item, add just this one
                        product = prod;
                        // Modify the variant to include only this specific individual item
                        const modifiedVariant = {
                            ...variant,
                            id: `${variant.id}::${matchingIndividualItem.id}`,
                            variantId: variant.id,
                            quantity: 1, // Only one item being sold
                            selectedItemIds: [matchingIndividualItem.id],
                            individualItems: [matchingIndividualItem],
                            individualItemsSold: [{
                              id: matchingIndividualItem.id,
                              barcode: matchingIndividualItem.barcode,
                              serialNumber: matchingIndividualItem.serialNumber
                            }],
                            availableItems: [matchingIndividualItem.id]
                        } as ProductVariant & {
                          variantId: string;
                          selectedItemIds: string[];
                          individualItemsSold: Array<{ id: string; barcode: string; serialNumber?: string }>;
                        };
                        
                        // Check if this specific individual item is available
                        if (!matchingIndividualItem.sold) {
                            addToGlobalCart(modifiedVariant, prod.name);
                            setCartScannerValue('');
                            focusCartScanner();
                            const audio = new Audio('data:audio/wav;base64,UklGRl9vT19XQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YU');
                            audio.play().catch(() => {});
                        } else {
                            alert(`Item with barcode ${normalizedCode} has already been sold.`);
                            focusCartScanner();
                        }
                        return; // Exit after handling individual item
                    }
                }
            }
        }
    }
    
    if (product) {
        const variant = product.variants.find(v => 
            (v.barcode && v.barcode.toLowerCase() === normalizedCode.toLowerCase()) || 
            (v.sku && v.sku.toLowerCase() === normalizedCode.toLowerCase())
        );
        
        if (variant) {
            // Check branch stock before adding
            const stock = getStock(variant);
            if (stock > 0 || appSettings.inventory.enableNegativeStock) {
                addToGlobalCart(variant, product.name);
                setCartScannerValue('');
                focusCartScanner();
                const audio = new Audio('data:audio/wav;base64,UklGRl9vT19XQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YU');
                audio.play().catch(() => {});
            } else {
                alert(`Item ${variant.name} is out of stock at ${currentBranchName}.`);
                focusCartScanner();
            }
        }
        return;
    }

    alert(`No product found for barcode ${normalizedCode}.`);
    focusCartScanner();
  }, [addToGlobalCart, appSettings.inventory.enableNegativeStock, cart, currentBranchName, focusCartScanner, posScannableProducts]);

  const finalizeCartScan = useCallback(() => {
    const code = cartBarcodeBuffer.current.trim();
    if (!code) {
      return;
    }

    setCartScannerValue(code);
    cartBarcodeBuffer.current = '';
    if (cartScanFinalizeTimeout.current) {
      window.clearTimeout(cartScanFinalizeTimeout.current);
      cartScanFinalizeTimeout.current = null;
    }
    handleBarcodeScan(code);
  }, [handleBarcodeScan]);

  useEffect(() => {
    if (!isCartScannerActive || saleType !== 'Sale') {
      cartBarcodeBuffer.current = '';
      if (cartScanFinalizeTimeout.current) {
        window.clearTimeout(cartScanFinalizeTimeout.current);
        cartScanFinalizeTimeout.current = null;
      }
      return;
    }

    const handleCartScannerKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Shift' || event.key === 'Control' || event.key === 'Alt' || event.key === 'Meta') {
        return;
      }

      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName;
      const isTypingTarget = tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT' || target?.isContentEditable;
      const isAllowedScannerTarget = target === document.body || target === document.documentElement;

      if (isTypingTarget && !isAllowedScannerTarget) {
        return;
      }

      const currentTime = Date.now();
      if (currentTime - cartLastKeyTime.current > 100) {
        cartBarcodeBuffer.current = '';
      }
      cartLastKeyTime.current = currentTime;

      if (event.key === 'Enter') {
        event.preventDefault();
        finalizeCartScan();
        return;
      }

      if (event.key.length === 1) {
        cartBarcodeBuffer.current += event.key;
        setCartScannerValue(cartBarcodeBuffer.current);
        if (cartScanFinalizeTimeout.current) {
          window.clearTimeout(cartScanFinalizeTimeout.current);
        }
        cartScanFinalizeTimeout.current = window.setTimeout(() => {
          finalizeCartScan();
        }, 120);
      }
    };

    window.addEventListener('keydown', handleCartScannerKeyDown);
    return () => {
      window.removeEventListener('keydown', handleCartScannerKeyDown);
      if (cartScanFinalizeTimeout.current) {
        window.clearTimeout(cartScanFinalizeTimeout.current);
        cartScanFinalizeTimeout.current = null;
      }
    };
  }, [finalizeCartScan, isCartScannerActive, saleType]);

  const categories = useMemo(
    () => ['All Categories', ...new Set(posVisibleProducts.map(p => p.category))],
    [posVisibleProducts]
  );

  const normalizedProductSearch = deferredProductSearch.toLowerCase().trim();

  const filteredProducts = useMemo(() =>
      posVisibleProducts.filter(p =>
        // Only show products that have at least one variant with stock in current branch (unless neg stock allowed)
        p.variants.some(v => appSettings.inventory.enableNegativeStock || getStock(v) > 0) &&
        (categoryFilter === 'All Categories' || p.category === categoryFilter) &&
        (
         p.name.toLowerCase().includes(normalizedProductSearch) ||
          p.variants.some(v =>
           v.sku?.toLowerCase().includes(normalizedProductSearch) ||
           v.barcode?.toLowerCase().includes(normalizedProductSearch)
          )
        )
      ).sort((a, b) => {
        if (sortOption === 'name') return a.name.localeCompare(b.name);
        if (sortOption === 'price-asc') return (a.variants[0]?.salePrice || 0) - (b.variants[0]?.salePrice || 0);
        if (sortOption === 'price-desc') return (b.variants[0]?.salePrice || 0) - (a.variants[0]?.salePrice || 0);
        if (sortOption === 'stock-high') {
            const stockA = a.variants.reduce((acc, v) => acc + getStock(v), 0);
            const stockB = b.variants.reduce((acc, v) => acc + getStock(v), 0);
            return stockB - stockA;
        }
        if (sortOption === 'stock-low') {
            const stockA = a.variants.reduce((acc, v) => acc + getStock(v), 0);
            const stockB = b.variants.reduce((acc, v) => acc + getStock(v), 0);
            return stockA - stockB;
        }
          return 0;
          // eslint-disable-next-line react-hooks/exhaustive-deps
    }), [appSettings.inventory.enableNegativeStock, categoryFilter, currentBranchId, normalizedProductSearch, posVisibleProducts, sortOption]);

  useEffect(() => {
    setVisibleProductCount(24);
  }, [filteredProducts.length, normalizedProductSearch, categoryFilter, sortOption]);

  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, visibleProductCount),
    [filteredProducts, visibleProductCount]
  );

  useEffect(() => {
    const sentinel = loadMoreProductsRef.current;
    if (!sentinel || visibleProductCount >= filteredProducts.length) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) {
          return;
        }

        setVisibleProductCount((currentCount) =>
          Math.min(currentCount + 24, filteredProducts.length)
        );
      },
      {
        rootMargin: '240px 0px',
      }
    );

    observer.observe(sentinel);
    return () => {
      observer.disconnect();
    };
  }, [filteredProducts.length, visibleProductCount]);

  const filteredCustomers = useMemo(() => {
    if (!customerSearch.trim()) return [];
    
    const searchTerm = customerSearch.toLowerCase().trim();
    
    return customers.filter(c => {
      if (c.status === 'blocked' || c.status === 'pending') {
        return false;
      }

      return (
        c.name.toLowerCase().includes(searchTerm) ||
        c.phone.includes(searchTerm) ||
        c.email.toLowerCase().includes(searchTerm)
      );
    });
  }, [customers, customerSearch]);
  
  const selectCustomer = (customer: Customer) => {
    setPosCustomer(customer.id);
    setCustomerSearch(customer.name);
  }

  const clearCustomer = () => {
    setPosCustomer(undefined);
    setCustomerSearch('');
  }
  
  const selectedCustomerData = useMemo(() => 
      customers.find(c => c.id === currentCustomerId), 
  [customers, currentCustomerId]);

  // Get customer purchase history
  const customerPurchaseHistory = useMemo(() => {
    if (!currentCustomerId || !sales.length) return [];
    
    // Filter sales for the current customer and sort by date (most recent first)
    const customerSales = sales
      .filter(sale =>
        sale.customerId === currentCustomerId &&
        sale.type !== 'Return' &&
        sale.type !== 'Debt Payment' &&
        sale.type !== 'Internal Use' &&
        sale.type !== 'Damage'
      )
      .sort((a, b) => (parseSaleDate(b.date)?.getTime() ?? 0) - (parseSaleDate(a.date)?.getTime() ?? 0));
    
    // Extract unique products from customer's purchase history
    const purchasedProducts = new Map<string, { product: Product; variant: ProductVariant; lastPurchased: Date; totalQuantity: number; totalSpent: number }>();
    
    customerSales.forEach(sale => {
      sale.items.forEach(item => {
        const key = `${item.productId}-${item.id}`;
        const saleDate = parseSaleDate(sale.date) ?? new Date(0);
        
        if (purchasedProducts.has(key)) {
          // Update existing entry
          const existing = purchasedProducts.get(key)!;
          existing.totalQuantity += item.cartQuantity;
          existing.totalSpent += item.salePrice * item.cartQuantity;
          // Update last purchased date if this is more recent
          if (saleDate > existing.lastPurchased) {
            existing.lastPurchased = saleDate;
          }
        } else {
          // Add new entry
          const product = products.find(p => p.id === item.productId);
          const variant = product?.variants.find(v => v.id === item.id);
          
          if (product && variant) {
            purchasedProducts.set(key, {
              product,
              variant,
              lastPurchased: saleDate,
              totalQuantity: item.cartQuantity,
              totalSpent: item.salePrice * item.cartQuantity
            });
          }
        }
      });
    });
    
    // Convert map values to array and sort by last purchased date (most recent first)
    return Array.from(purchasedProducts.values())
      .sort((a, b) => b.lastPurchased.getTime() - a.lastPurchased.getTime())
      .slice(0, 10); // Limit to top 10 most recently purchased items
  }, [currentCustomerId, sales, products]);

  const eligibleReturnSales = useMemo(() => {
    if (!currentCustomerId) return [];

    return sales
      .filter(sale =>
        sale.customerId === currentCustomerId &&
        sale.type !== 'Return' &&
        sale.type !== 'Debt Payment' &&
        sale.type !== 'Internal Use' &&
        sale.type !== 'Damage'
      )
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [currentCustomerId, sales]);
  
  // Get cross-selling recommendations
  const crossSellRecommendations = useMemo(() => {
    if (!appSettings.pos.crossSell.enabled || !currentCustomerId || !sales.length || !products.length) return [];
    
    // Get all sales for frequency analysis
    const allSales = sales.filter(sale =>
      sale.type !== 'Return' &&
      sale.type !== 'Debt Payment' &&
      sale.type !== 'Internal Use' &&
      sale.type !== 'Damage'
    );
    
    // Get customer's purchased products
    const customerSales = allSales.filter(sale => sale.customerId === currentCustomerId);
    const customerPurchasedProductIds = new Set(
      customerSales.flatMap(sale => 
        sale.items.map(item => `${item.productId}-${item.id}`)
      )
    );
    
    // Track product pairs that are frequently bought together
    const productPairs = new Map<string, { productId: string; variantId: string; frequency: number; confidence: number }>();
    
    // Analyze all sales to find frequently bought together items
    allSales.forEach(sale => {
      const itemsInSale = sale.items.map(item => `${item.productId}-${item.id}`);
      
      // For each item in the sale, check what other items were bought with it
      sale.items.forEach((item, index) => {
        const currentItemKey = `${item.productId}-${item.id}`;
        
        // Skip if customer already bought this item
        if (customerPurchasedProductIds.has(currentItemKey)) return;
        
        // Count how many times other items were bought with this item
        itemsInSale.forEach(otherItemKey => {
          if (otherItemKey !== currentItemKey) {
            const pairKey = `${currentItemKey}|${otherItemKey}`;
            
            if (productPairs.has(pairKey)) {
              const existing = productPairs.get(pairKey)!;
              productPairs.set(pairKey, {
                ...existing,
                frequency: existing.frequency + 1
              });
            } else {
              // Extract product and variant IDs from the key
              const [productId, variantId] = currentItemKey.split('-');
              productPairs.set(pairKey, {
                productId,
                variantId,
                frequency: 1,
                confidence: 0 // Will calculate later
              });
            }
          }
        });
      });
    });
    
    // Calculate confidence scores
    const totalTransactions = allSales.length;
    const updatedProductPairs = new Map(productPairs);
    
    productPairs.forEach((value, key) => {
      const [, relatedItemKey] = key.split('|');
      
      // Count how many transactions included the related item
      const relatedItemTransactions = allSales.filter(sale => 
        sale.items.some(item => `${item.productId}-${item.id}` === relatedItemKey)
      ).length;
      
      if (relatedItemTransactions > 0) {
        const confidence = (value.frequency / relatedItemTransactions) * 100;
        updatedProductPairs.set(key, {
          ...value,
          confidence
        });
      }
    });
    
    // Filter by confidence threshold
    const filteredPairs = Array.from(updatedProductPairs.values()).filter(
      pair => pair.confidence >= appSettings.pos.crossSell.minConfidenceThreshold
    );
    
    // Get unique recommended products with highest confidence
    const recommendedProducts = new Map<string, typeof filteredPairs[0]>();
    
    filteredPairs.forEach(pair => {
      const key = `${pair.productId}-${pair.variantId}`;
      
      if (recommendedProducts.has(key)) {
        const existing = recommendedProducts.get(key)!;
        // Keep the higher confidence score
        if (pair.confidence > existing.confidence) {
          recommendedProducts.set(key, pair);
        }
      } else {
        recommendedProducts.set(key, pair);
      }
    });
    
    // Convert to array and add product/variant details
    const recommendationsWithDetails = Array.from(recommendedProducts.values())
      .map(pair => {
        const product = products.find(p => p.id === pair.productId);
        const variant = product?.variants.find(v => v.id === pair.variantId);
        
        if (product && variant) {
          return {
            product,
            variant,
            frequency: pair.frequency,
            confidence: pair.confidence
          };
        }
        return null;
      })
      .filter(Boolean) as { product: Product; variant: ProductVariant; frequency: number; confidence: number }[];
    
    // Sort by confidence (highest first) and limit to max recommendations
    return recommendationsWithDetails
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, appSettings.pos.crossSell.maxRecommendations);
  }, [currentCustomerId, sales, products, appSettings.pos.crossSell]);

  useEffect(() => {
    if (saleType !== 'Return' || !currentCustomerId) {
      setSelectedReturnSaleId('');
      return;
    }

    const hasSelectedSale = eligibleReturnSales.some(sale => sale.id === selectedReturnSaleId);
    if (!hasSelectedSale) {
      setSelectedReturnSaleId(eligibleReturnSales[0]?.id || '');
    }
  }, [saleType, currentCustomerId, eligibleReturnSales, selectedReturnSaleId]);

  const handleProductClick = (product: Product) => {
    // Pre-filter variants available in branch
    const availableVariants = product.variants.filter(v => appSettings.inventory.enableNegativeStock || getStock(v) > 0);

    if (availableVariants.length === 1) {
      addToGlobalCart(availableVariants[0], product.name);
    } else {
      setVariantSelector({ product, variants: product.variants }); // Show all variants in selector, let user see 0 stock ones disabled
    }
  }

  const subtotal = useMemo(() => Math.round(cart?.reduce((total, item) => total + item.salePrice * item.cartQuantity, 0) * 100) / 100 || 0, [cart]);
  const total = useMemo(() => {
    let totalValue = subtotal;
    if (discount.type === 'percentage') totalValue *= (1 - discount.value / 100);
    else totalValue -= discount.value;
    return Math.round(Math.max(0, totalValue) * 100) / 100;
  }, [subtotal, discount]);
  
  // Split payment management functions
  const addSplitPayment = () => {
    setSplitPayments([...splitPayments, { method: appSettings.pos.paymentMethods[0] || 'Cash', amount: 0 }]);
  };
  
  const updateSplitPayment = (index: number, field: 'method' | 'amount', value: string | number) => {
    const updated = [...splitPayments];
    updated[index] = { ...updated[index], [field]: value };
    setSplitPayments(updated);
  };
  
  const removeSplitPayment = (index: number) => {
    if (splitPayments.length > 1) {
      const updated = [...splitPayments];
      updated.splice(index, 1);
      setSplitPayments(updated);
    }
  };
  
  const distributeSplitPaymentsEvenly = () => {
    const evenAmount = total / splitPayments.length;
    const updated = splitPayments.map(payment => ({
      ...payment,
      amount: Number(evenAmount.toFixed(2))
    }));
    
    // Adjust last payment to account for rounding differences
    const currentTotal = updated.reduce((sum, payment) => sum + payment.amount, 0);
    const difference = Number((total - currentTotal).toFixed(2));
    
    if (updated.length > 0) {
      updated[updated.length - 1].amount = Number((updated[updated.length - 1].amount + difference).toFixed(2));
    }
    
    setSplitPayments(updated);
  };
  
  // Update split payments when total changes
  useEffect(() => {
    if (useSplitPayment && splitPayments.length > 0) {
      // If there's only one payment, update its amount to match total
      if (splitPayments.length === 1) {
        setSplitPayments(prev => prev.length === 1 ? [{ ...prev[0], amount: total }] : prev);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total, useSplitPayment]);

  const handleProcessSale = async () => {
    console.log('🛒 Starting sale processing...');
    console.log('Cart items:', cart.length);
    console.log('Sale type:', saleType);
    console.log('Current customer ID:', currentCustomerId);
    console.log('Current branch ID:', currentBranchId);
    
    if(cart.length === 0 && saleType !== 'Service') {
      console.log('❌ Cart is empty and not a service sale, returning early');
      return;
    }
    
    if (saleType === 'Credit' && !currentCustomerId) {
        alert("Please select a customer for credit sales.");
        console.log('❌ Credit sale blocked - no customer selected');
        return;
    }

    if (currentBranchId === 'all') {
        alert("Action Blocked: You are currently viewing 'All Branches'. Please select a specific branch from the sidebar to process sales and ensure stock is deducted correctly.");
        console.log('❌ Sale blocked - viewing all branches');
        return;
    }
    
    console.log('✅ Validation passed, proceeding with sale processing...');

    // Validate split payments if enabled
    if (useSplitPayment) {
        const totalSplitAmount = splitPayments.reduce((sum, payment) => sum + payment.amount, 0);
        if (Math.abs(totalSplitAmount - total) > 0.01) {
            alert(`Split payment amounts must equal the total amount. Current total: ${formatCurrency(total, getCurrencyConfigFromSettings(appSettings))}, Split total: ${formatCurrency(totalSplitAmount, getCurrencyConfigFromSettings(appSettings))}`);
            return;
        }
    }

    // Validate gift card redemption if enabled
    if (showGiftCardSection && selectedGiftCard && giftCardAmount > 0) {
        if (!selectedGiftCard || selectedGiftCard.balance < giftCardAmount) {
            alert("Invalid gift card or insufficient balance.");
            return;
        }
        
        // Check if partial redemption is allowed
        if (!appSettings.pos.giftCard.allowPartialRedemption && giftCardAmount !== total) {
            alert(`Full gift card redemption required. Amount must be exactly ${formatCurrency(selectedGiftCard.balance, getCurrencyConfigFromSettings(appSettings))}.`);
            return;
        }
        
        // Check if amount exceeds transaction total
        if (giftCardAmount > total) {
            alert(`Gift card amount cannot exceed transaction total of ${formatCurrency(total, getCurrencyConfigFromSettings(appSettings))}.`);
            return;
        }
    }

    const status = channel === 'POS' ? 'Delivered' : 'Processing';

    // Handle pre-order creation
    if (isPreOrder && appSettings.preOrder.enabled) {
        if (!selectedCustomerData) {
            alert('Please select a customer for pre-order');
            return;
        }

        // Create pre-order instead of regular sale
        const depositRequired = total * (appSettings.preOrder.depositPercentage / 100);
        const newPreOrder: Omit<import('../types').PreOrder, 'id' | 'createdAt' | 'updatedAt'> = {
            customerId: selectedCustomerData.id || `CUST-${Date.now()}`,
            customerName: selectedCustomerData.name,
            customerEmail: selectedCustomerData.email,
            customerPhone: selectedCustomerData.phone,
            items: cart.map(item => ({
                productId: item.productId,
                variantId: item.variantId || item.id || '',
                productName: item.productName,
                variantName: item.name || item.productName,
                sku: item.sku,
                quantity: item.quantity,
                unitPrice: item.salePrice,
                totalPrice: item.salePrice * item.quantity
            })),
            totalAmount: total,
            subtotal: total,
            tax: 0,
            depositRequired,
            depositPaid: 0,
            remainingBalance: total,
            paymentHistory: [],
            status: 'pending',
            expectedDeliveryDate: preOrderExpectedDelivery,
            notes: preOrderNotes,
            staffId: selectedStaffId,
            staffName: currentUser?.name,
            branchId: currentBranchId,
            orderChannel: 'POS'
        };

        await store.createPreOrder(newPreOrder);

        // Add notification
        store.addNotification({
            type: 'success',
            title: 'Pre-Order Created',
            message: `Pre-order created for ${selectedCustomerData.name}. Deposit due: ${formatCurrency(depositRequired, getCurrencyConfigFromSettings(appSettings))}`,
            moduleId: 'preorder'
        });

        // Reset form
        clearCart();
        clearCustomer();
        setIsPreOrder(false);
        setShowPreOrderSection(false);
        setPreOrderNotes('');
        setPreOrderExpectedDelivery(() => {
            const date = new Date();
            date.setDate(date.getDate() + 14);
            return date;
        });
        setDiscount({ type: 'fixed', value: 0 });
        setNotes('');
        setSaleType('Sale');
        return;
    }

    // Prepare tip details if tip section is shown
    const tipDetails = showTipSection ? {
        amount: tipAmount,
        method: tipMethod,
        includedInTotal: tipIncludedInTotal
    } : undefined;
    
    console.log('📦 Calling processSale with parameters:', {
        cartLength: cart.length,
        saleType,
        discount,
        paymentMethod,
        notes,
        currentCustomerId,
        selectedStaffId,
        channel,
        status,
        useSplitPayment,
        tipDetails,
        selectedReturnSaleId
    });
    
    const newSale = useSplitPayment 
        ? processSale(cart, saleType, discount, paymentMethod, notes, currentCustomerId, selectedStaffId, channel, status, splitPayments, tipDetails, saleType === 'Return' ? selectedReturnSaleId : undefined)
        : processSale(cart, saleType, discount, paymentMethod, notes, currentCustomerId, selectedStaffId, channel, status, undefined, tipDetails, saleType === 'Return' ? selectedReturnSaleId : undefined);
    
    console.log('✅ Sale processed successfully, result:', newSale);
    
    // Process gift card redemption if applicable
    if (showGiftCardSection && selectedGiftCard && giftCardAmount > 0) {
        redeemGiftCard(selectedGiftCard.id, giftCardAmount, newSale.id);
    }
    
    // Add loyalty points if customer is selected and loyalty program is enabled
    if (currentCustomerId && appSettings.loyalty.enabled) {
        const loyaltyDirection = saleType === 'Return' ? -1 : 1;
        const pointsToAdd = Math.floor(total * appSettings.loyalty.pointsPerDollar) * loyaltyDirection;
        addLoyaltyPoints(currentCustomerId, pointsToAdd, total * loyaltyDirection);
    }
    
    clearCart();
    clearCustomer();
    setInvoice(newSale);
    setDiscount({ type: 'fixed', value: 0 });
    setNotes('');
    setSelectedReturnSaleId('');
    setSaleType('Sale');
    setChannel('POS');
    setUseSplitPayment(false);
    setSplitPayments([{ method: appSettings.pos.paymentMethods[0] || 'Cash', amount: 0 }]);
    
    // Reset gift card state
    setShowGiftCardSection(false);
    setGiftCardCode('');
    setGiftCardAmount(0);
    setSelectedGiftCard(null);
  };
  
  // Function to process debt payments for credit sales
  const handleProcessDebtPayment = (customerId: string, amount: number, notes?: string) => {
    if (amount <= 0) {
        alert("Please enter a valid payment amount.");
        return;
    }
    
    // Get customer to check credit balance
    const customer = customers.find(c => c.id === customerId);
    if (!customer) {
        alert("Customer not found.");
        return;
    }
    
    // Check if payment amount exceeds outstanding debt
    if (amount > customer.creditBalance) {
        if (!window.confirm(`Payment amount exceeds outstanding debt (${formatCurrency(customer.creditBalance, getCurrencyConfigFromSettings(appSettings))}). Do you want to proceed?`)) {
            return;
        }
    }
    
    // Process the debt payment
    processDebtPayment(customerId, amount, notes);
    
    alert(`Debt payment of ${formatCurrency(amount, getCurrencyConfigFromSettings(appSettings))} recorded successfully.`);
  };  
  const handleCreateLayawayOrder = () => {
    if (cart.length === 0) {
      alert("Please add items to the cart before creating a layaway order.");
      return;
    }
    
    if (!currentCustomerId) {
      alert("Please select a customer for layaway orders.");
      return;
    }
    
    if (layawayDownPayment <= 0) {
      alert("Please enter a valid down payment amount.");
      return;
    }
    
    // Calculate minimum down payment based on settings
    const minimumDownPaymentAmount = total * (appSettings.layaway.minimumDownPayment / 100);
    if (layawayDownPayment < minimumDownPaymentAmount) {
      alert(`Minimum down payment is ${appSettings.layaway.minimumDownPayment}% (${formatCurrency(minimumDownPaymentAmount, getCurrencyConfigFromSettings(appSettings))})`);
      return;
    }
    
    // Get customer data
    const customer = customers.find(c => c.id === currentCustomerId);
    if (!customer) {
      alert("Selected customer not found.");
      return;
    }
    
    // Create layaway items from cart
    const layawayItems = cart.map(item => ({
      productId: item.productId,
      variantId: item.variantId || item.id,
      productName: item.productName,
      variantName: item.name,
      sku: item.sku,
      quantity: item.cartQuantity,
      unitPrice: item.salePrice,
      totalPrice: item.salePrice * item.cartQuantity
    }));
    
    // Create layaway order
    const layawayOrder = {
      customerId: customer.id,
      customerName: customer.name,
      startDate: new Date(),
      targetDate: layawayTargetDate,
      status: 'active' as const,
      items: layawayItems,
      totalAmount: total,
      downPayment: layawayDownPayment,
      remainingBalance: total - layawayDownPayment,
      payments: [{
        amount: layawayDownPayment,
        paymentMethod: paymentMethod,
        notes: 'Initial down payment'
      }],
      notes: layawayNotes,
      staffId: selectedStaffId,
      branchId: currentBranchId
    };
    
    // Call store action to create layaway order
    store.createLayawayOrder(layawayOrder);
    
    // Clear cart and reset layaway form
    clearCart();
    setLayawayDownPayment(0);
    setLayawayNotes('');
    setShowLayawaySection(false);
    
    alert("Layaway order created successfully!");
  };

  const handleCreateAppointment = () => {
    if (!currentCustomerId) {
      alert("Please select a customer for appointment scheduling.");
      return;
    }
    
    if (!appointmentService) {
      alert("Please select a service type.");
      return;
    }
    
    if (!appointmentDate) {
      alert("Please select an appointment date.");
      return;
    }
    
    if (!appointmentTime) {
      alert("Please select an appointment time.");
      return;
    }
    
    // Get customer data
    const customer = customers.find(c => c.id === currentCustomerId);
    if (!customer) {
      alert("Selected customer not found.");
      return;
    }
    
    // Get staff data
    const staff = users.find(u => u.id === selectedStaffId);
    if (!staff) {
      alert("Selected staff member not found.");
      return;
    }
    
    // Create appointment
    const appointmentData = {
      customerId: customer.id,
      customerName: customer.name,
      serviceType: appointmentService,
      date: appointmentDate,
      startTime: appointmentTime,
      endTime: appointmentTime, // We'll use the same time for now, could be extended
      staffId: staff.id,
      staffName: staff.name,
      status: 'scheduled' as const,
      notes: appointmentNotes
    };
    
    // Call store action to create appointment
    store.addAppointment(appointmentData);
    
    // Reset appointment form
    setAppointmentService('');
    setAppointmentNotes('');
    setShowAppointmentSection(false);
    
    alert("Appointment scheduled successfully!");
  };
  const actionTextMap: Record<SaleType, string> = {
    'Sale': 'Complete Sale', 'Return': 'Process Return', 'Damage': 'Record Damage',
    'Internal Use': 'Record Use', 'Service': 'Complete Service', 'Credit': 'Confirm Credit Sale', 'Debt Payment': 'Record Payment'
  };
  
  const orderChannels: OrderChannel[] = ['POS', 'Online Store', 'Social Media', 'Phone', 'Shopee', 'Lazada'];
  // Track recently added products for mobile quick access
  useEffect(() => {
    if (cart.length > 0) {
      const lastItem = cart[cart.length - 1];
      const productId = lastItem.productId;
      
      // Add to recent products if not already there
      setRecentProducts(prev => {
        const newRecent = prev.filter(id => id !== productId);
        newRecent.unshift(productId);
        return newRecent.slice(0, appSettings.pos.mobile.maxRecentProducts || 10);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart]);
  
  // Track recently selected customers for mobile quick access
  useEffect(() => {
    if (currentCustomerId) {
      setRecentCustomers(prev => {
        const newRecent = prev.filter(id => id !== currentCustomerId);
        newRecent.unshift(currentCustomerId);
        return newRecent.slice(0, appSettings.pos.mobile.maxRecentCustomers || 5);
      });
       
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentCustomerId]);
  
  // Get recent product objects
  const recentProductObjects = useMemo(() => {
    return recentProducts
      .map(id => products.find(p => p.id === id))
      .filter(Boolean) as Product[];
  }, [recentProducts, products]);
  
  // Get recent customer objects
  const recentCustomerObjects = useMemo(() => {
    return recentCustomers
      .map(id => customers.find(c => c.id === id))
      .filter(Boolean) as Customer[];
  }, [recentCustomers, customers]);
  
  // Quick add product function for mobile
  const quickAddProduct = (product: Product) => {
    const availableVariants = product.variants.filter(v => appSettings.inventory.enableNegativeStock || getStock(v) > 0);
    if (availableVariants.length === 1) {
      addToGlobalCart(availableVariants[0], product.name);
    } else {
      setVariantSelector({ product, variants: product.variants });
    }
  };
  
  // Quick select customer function for mobile
  const quickSelectCustomer = (customer: Customer) => {
    setPosCustomer(customer.id);
    setCustomerSearch(customer.name);
  };
  
  return (
    <ConfigProvider
      theme={{
        token: {
          borderRadius: 8,
          colorPrimary: '#4f46e5', // indigo-600 equivalent
        },
        components: {
          Button: {
            controlHeightLG: 40,
            fontSizeLG: 16,
          },
          Card: {
            borderRadiusLG: 12,
          }
        }
      }}
    >
    <div className="flex flex-col lg:flex-row gap-6">      
      {/* MOBILE QUICK ACTIONS BAR */}
      {appSettings.pos.mobile.enabled && (
        <div className="lg:hidden bg-white dark:bg-slate-800 p-3 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 mb-2">
          {/* Offline Mode Indicator for Mobile */}
          {appSettings.offline.enabled && appSettings.offline.showOfflineIndicator && (
            <div className="mb-3 rounded-lg p-2 text-xs flex justify-between items-center">
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${
                  pendingTransactions.length > 0 || failedTransactions.length > 0 
                    ? 'bg-amber-500 animate-pulse' 
                    : 'bg-green-500'
                }`}></div>
                <span className="font-medium">
                  {pendingTransactions.length > 0 || failedTransactions.length > 0 
                    ? 'Offline Mode' 
                    : 'Online Mode'}
                </span>
              </div>
              <div className="text-[10px]">
                {pendingTransactions.length > 0 && (
                  <span className="text-amber-700 dark:text-amber-300">
                    {pendingTransactions.length} pending
                  </span>
                )}
                {pendingTransactions.length > 0 && failedTransactions.length > 0 && (
                  <span className="mx-0.5">•</span>
                )}
                {failedTransactions.length > 0 && (
                  <span className="text-red-700 dark:text-red-300">
                    {failedTransactions.length} failed
                  </span>
                )}
              </div>
            </div>
          )}
          
          <div className="flex justify-between items-center">
            <div className="flex gap-2">
              <button 
                onClick={() => setMobileView('catalog')}
                className={`px-2 py-1.5 rounded-lg text-sm font-medium transition-colors ${mobileView === 'catalog' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300'}`}
              >
                Catalog
              </button>
              <button 
                onClick={() => setMobileView('cart')}
                className={`px-2 py-1.5 rounded-lg text-sm font-medium transition-colors ${mobileView === 'cart' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300'}`}
              >
                Cart ({cart.length})
              </button>
            </div>
            
            <div className="flex gap-2">
              <button 
                onClick={() => setShowQuickActions(!showQuickActions)}
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
              >
                <Icon name="more-horizontal" size={20} />
              </button>
            </div>
          </div>
          
          {/* Quick Actions Panel */}
          {showQuickActions && (
            <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700">
              <div className="mb-3">
                <h3 className="text-xs font-bold text-slate-500 uppercase mb-2">Recent Products</h3>
                <div className="flex gap-2 overflow-x-auto pb-2">
                  {recentProductObjects.slice(0, 5).map(product => (
                    <button 
                      key={product.id}
                      onClick={() => quickAddProduct(product)}
                      className="flex-shrink-0 flex flex-col items-center p-2 bg-slate-50 dark:bg-slate-700 rounded-lg min-w-[70px] hover:bg-slate-100 dark:hover:bg-slate-600 transition-colors"
                    >
                      <div className="w-8 h-8 bg-slate-200 dark:bg-slate-600 rounded flex items-center justify-center mb-1">
                        <span className="text-xs font-bold">{product.name.charAt(0)}</span>
                      </div>
                      <span className="text-xs text-slate-700 dark:text-slate-300 truncate w-full">{product.name}</span>
                    </button>
                  ))}
                  {recentProductObjects.length === 0 && (
                    <p className="text-xs text-slate-500">No recent products</p>
                  )}
                </div>
              </div>
              
              <div>
                <h3 className="text-xs font-bold text-slate-500 uppercase mb-2">Recent Customers</h3>
                <div className="flex gap-2 overflow-x-auto pb-2">
                  {recentCustomerObjects.slice(0, 3).map(customer => (
                    <button 
                      key={customer.id}
                      onClick={() => quickSelectCustomer(customer)}
                      className="flex-shrink-0 flex flex-col items-center p-2 bg-slate-50 dark:bg-slate-700 rounded-lg min-w-[70px] hover:bg-slate-100 dark:hover:bg-slate-600 transition-colors"
                    >
                      <div className="w-8 h-8 bg-indigo-100 dark:bg-indigo-900 rounded-full flex items-center justify-center mb-1">
                        <span className="text-xs font-bold text-indigo-600 dark:text-indigo-300">{customer.name.charAt(0)}</span>
                      </div>
                      <span className="text-xs text-slate-700 dark:text-slate-300 truncate w-full">{customer.name}</span>
                    </button>
                  ))}
                  {recentCustomerObjects.length === 0 && (
                    <p className="text-xs text-slate-500">No recent customers</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      
      {/* LEFT PANEL: PRODUCT CATALOG */}
      <div className={`lg:w-2/3 flex flex-col gap-4 order-2 lg:order-1 ${appSettings.pos.mobile.enabled && mobileView !== 'catalog' ? 'hidden lg:flex' : ''}`}>
        {/* Header Bar */}
        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col lg:flex-row gap-4 items-center">
          {/* Search */}
          <div className="relative w-full lg:flex-1">
                <input
                    type="text"
                    placeholder="Search products..."
                    value={productSearch}
                    onChange={e => setProductSearch(e.target.value)}
                    onFocus={() => setIsCartScannerActive(false)}
                    className="input-field w-full pl-4 pr-10 text-sm"
                    ref={searchInputRef}
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <SearchIcon className="h-4 w-4 text-slate-400" />
                </div>
           </div>
           {/* Filters */}
           <div className="flex flex-col sm:flex-row gap-2 w-full lg:w-auto shrink-0">
               <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="input-field w-full sm:w-auto md:w-40 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600">
                    {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
               </select>
               <select value={sortOption} onChange={e => setSortOption(e.target.value)} className="input-field w-full sm:w-auto md:w-40 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600">
                    <option value="name">Name (A-Z)</option>
                    <option value="price-asc">Price (Low-High)</option>
                    <option value="price-desc">Price (High-Low)</option>
                    <option value="stock-high">Stock (High-Low)</option>
                    <option value="stock-low">Stock (Low-High)</option>
               </select>
           </div>
        </div>

        {/* Branch Indicator */}
        <div className="px-2 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Catalog Source: {currentBranchName}</span>
            {currentBranchId === 'all' && <span className="text-xs text-red-600 font-bold bg-red-50 px-2 py-0.5 rounded">Checkout Disabled (Select a Branch)</span>}
        </div>

        {/* Product Grid */}
        <div className="flex-1 bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
                {visibleProducts.map(product => {
                    const totalStock = product.variants.reduce((sum, v) => sum + getStock(v), 0);
                    const displayPrice = product.variants[0]?.salePrice || 0;
                    return (
                          <div
                              key={product.id}
                              className="relative group h-full"
                              style={{ contentVisibility: 'auto', containIntrinsicSize: '280px' }}
                          >
                            <button 
                                onClick={() => handleProductClick(product)} 
                                className="w-full h-full flex flex-col border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden hover:shadow-md hover:border-indigo-500 dark:hover:border-indigo-500 transition-all bg-white dark:bg-slate-800"
                            >
                                {/* Image Area */}
                                <div className="w-full aspect-square bg-slate-100 dark:bg-slate-900 relative">
                                     {product.images && product.images.length > 0 ? (
                                         <img src={product.images[0]} alt={product.name} className="w-full h-full object-cover" loading="lazy" decoding="async" />
                                     ) : (
                                         <div className="w-full h-full flex items-center justify-center text-slate-300 dark:text-slate-600">
                                             <CubeIcon className="h-12 w-12 opacity-20" />
                                         </div>
                                     )}
                                     <div className="absolute top-2 left-2">
                                         <span className="text-[10px] uppercase tracking-wide text-white bg-black/50 backdrop-blur-sm px-2 py-0.5 rounded font-bold shadow-sm">{product.category}</span>
                                     </div>
                                     <div className="absolute bottom-2 right-2">
                                         <span className={`text-xs font-bold px-1.5 py-0.5 rounded shadow-sm ${totalStock > 0 ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'}`}>
                                            {totalStock}
                                         </span>
                                     </div>
                                </div>
                                
                                {/* Content Area */}
                                <div className="p-3 flex flex-col flex-1 w-full text-left">
                                    <p className="font-semibold text-sm text-slate-900 dark:text-white leading-tight mb-auto line-clamp-2" title={product.name}>{product.name}</p>
                                    <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                                        <p className="text-lg font-bold text-indigo-600 dark:text-indigo-400">
                                            {formatMoney(displayPrice)}
                                            {product.variants.length > 1 && <span className="text-xs align-top ml-0.5 text-slate-400">+</span>}
                                        </p>
                                    </div>
                                </div>
                            </button>
                            {/* Info Button */}
                            <button 
                                onClick={(e) => { e.stopPropagation(); openEntityModal('product', product.id); }}
                                className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm shadow-sm text-slate-500 hover:text-indigo-600 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10"
                                title="View Product Info"
                            >
                                <span className="font-serif font-bold text-xs italic">i</span>
                            </button>
                        </div>
                    )
                })}
                {filteredProducts.length === 0 && (
                      <div className="col-span-full flex flex-col items-center justify-center py-12 text-slate-400">
                          <p>No products found.</p>
                      </div>
                  )}
                {filteredProducts.length > visibleProducts.length && (
                    <div
                        ref={loadMoreProductsRef}
                        className="col-span-full py-4 text-center text-sm text-slate-500 dark:text-slate-400"
                    >
                        Scroll to load more products...
                    </div>
                )}
               </div>
          </div>
        </div>

      {/* RIGHT PANEL: TRANSACTION & CART */}
      <div className="lg:w-1/3 flex flex-col bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 relative order-1 lg:order-2 transition-colors">
          
          {/* 1. Top Section: Context & Settings */}
          <div className="flex flex-col z-20">
              {/* Header with Logo and Online Indicator */}
              <div className="px-2 py-1.5 bg-slate-50 dark:bg-slate-700/30 border-b border-slate-200 dark:border-slate-700">
                  <div className="flex justify-between items-center">
                      <div className="flex items-center gap-3">
                          <h1 className="text-lg font-bold tracking-tight bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">{companyInfo.name || 'My Store'}</h1>
                      </div>
                      {/* Offline Mode Indicator */}
                      {appSettings.offline.enabled && appSettings.offline.showOfflineIndicator && (
                        <div className="flex items-center gap-1.5">
                          <div className={`w-2 h-2 rounded-full ${
                            pendingTransactions.length > 0 || failedTransactions.length > 0 
                              ? 'bg-amber-500 animate-pulse' 
                              : 'bg-green-500'
                          }`}></div>
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                            {pendingTransactions.length > 0 || failedTransactions.length > 0 
                              ? 'Not Sync' 
                              : 'Synced'}
                          </span>
                        </div>
                      )}
                  </div>
              </div>
              




              {/* Customer Information Section */}
              <div className="px-4 pt-3 pb-3 border-b border-slate-200 dark:border-slate-700">
                   <div className="grid grid-cols-2 gap-3">
                       <div>
                           <div className="relative">
                                <input 
                                    type="text" 
                                    placeholder="Customers" 
                                    value={customerSearch} 
                                    onChange={e => setCustomerSearch(e.target.value)}
                                    onFocus={() => setIsCartScannerActive(false)}
                                    className="input-field w-full"
                                />
                           </div>
                           
                           {/* Customer Dropdown */}
                           {customerSearch && (
                               <ul className="absolute z-50 w-full bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-md mt-1 max-h-60 overflow-y-auto shadow-xl text-slate-900 dark:text-slate-200">
                                   {filteredCustomers.length > 0 ? (
                                       filteredCustomers.map(customer => {
                                           // Determine which field matched the search
                                           const searchTerm = customerSearch.toLowerCase().trim();
                                           const nameMatch = customer.name.toLowerCase().includes(searchTerm);
                                           const phoneMatch = customer.phone.includes(searchTerm);
                                           const emailMatch = customer.email.toLowerCase().includes(searchTerm);
                                                                      
                                           return (
                                               <li key={customer.id} onClick={() => {
                                                   selectCustomer(customer);
                                                   setCustomerSearch('');
                                               }} className="px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-600 cursor-pointer text-sm flex flex-col">
                                                   <div className="flex justify-between items-center">
                                                       <span className="font-medium">{customer.name}</span>
                                                       {customer.creditBalance > 0 && <span className="text-red-500 text-xs font-bold">Due: {formatCurrency(customer.creditBalance, getCurrencyConfigFromSettings(appSettings))}</span>}
                                                   </div>
                                                   <div className="flex flex-wrap gap-2 mt-1 text-xs text-slate-500 dark:text-slate-400">
                                                       {customer.phone && (
                                                           <span className={phoneMatch ? "text-indigo-600 dark:text-indigo-400 font-medium" : ""}>
                                                               PH: {customer.phone}
                                                           </span>
                                                       )}
                                                       {customer.email && (
                                                           <span className={emailMatch ? "text-indigo-600 dark:text-indigo-400 font-medium" : ""}>
                                                               EMAIL: {customer.email}
                                                           </span>
                                                       )}
                                                   </div>
                                                   {(nameMatch || phoneMatch || emailMatch) && (
                                                       <div className="mt-1 text-xs">
                                                           <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/30 text-indigo-800 dark:text-indigo-200">
                                                               Matched by: {nameMatch && ' Name'}{phoneMatch && ' Phone'}{emailMatch && ' Email'}
                                                           </span>
                                                       </div>
                                                   )}
                                               </li>
                                           );
                                       })
                                   ) : (
                                       <li className="px-2 py-1.5 text-sm text-slate-500 dark:text-slate-400 flex items-center justify-between">
                                           <span>No customers found</span>
                                           <button 
                                               onClick={async () => {
                                                   if (!customerSearch.trim()) {
                                                       return;
                                                   }

                                                   try {
                                                       const createdCustomer = await addCustomer({
                                                           name: customerSearch.trim(),
                                                           phone: '',
                                                           email: '',
                                                           address: '',
                                                           type: 'retail',
                                                           tags: [],
                                                           creditLimit: 0,
                                                           loyaltyPoints: 0,
                                                           loyaltyTier: 'Bronze',
                                                           totalPurchases: 0
                                                       });

                                                       selectCustomer(createdCustomer);
                                                       setCustomerSearch('');
                                                   } catch (error) {
                                                       console.error('Error creating customer from POS:', error);
                                                       alert('Unable to add customer. Please check your permissions and try again.');
                                                   }
                                               }}
                                               className="text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300 flex items-center gap-1"
                                           >
                                               <Icon name="plus" size={16} />
                                               <span>Add Customer</span>
                                           </button>
                                       </li>
                                   )}
                               </ul>
                           )}
                       </div>
                       <div>
                           <select 
                               value={saleType} 
                               onChange={(e) => setSaleType(e.target.value as SaleType)} 
                               className="input-field w-full text-sm bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600"
                           >
                               <option value="Sale">Sale</option>
                               <option value="Credit">Credit</option>
                               <option value="Return">Return</option>
                               <option value="Damage">Damage</option>
                           </select>
                       </div>
                   </div>
                   
                   {/* Loyalty Program Display */}
                   {selectedCustomerData && appSettings.loyalty.enabled && (
                       <div className="bg-gradient-to-r from-purple-50 to-indigo-50 dark:from-purple-900/20 dark:to-indigo-900/20 border border-purple-200 dark:border-purple-800 rounded-lg p-2 mb-2">
                           <div className="flex justify-between items-center">
                               <div>
                                   <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold mb-0.5">Loyalty Program</p>
                                   <p className="font-bold text-slate-900 dark:text-white text-sm">
                                       <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200">
                                           {selectedCustomerData.loyaltyTier}
                                       </span>
                                   </p>
                               </div>
                               <div className="text-right">
                                   <p className="text-[10px] text-slate-500 dark:text-slate-400">Points</p>
                                    <p className="font-bold text-slate-900 dark:text-white">{(selectedCustomerData.loyaltyPoints ?? 0).toLocaleString()}</p>
                               </div>
                           </div>
                           <div className="mt-1 pt-1 border-t border-purple-100 dark:border-purple-900/30 flex justify-between text-[10px]">
                               <span className="text-slate-500 dark:text-slate-400">Total: {formatCurrency(selectedCustomerData.totalPurchases, getCurrencyConfigFromSettings(appSettings))}</span>
                               {selectedCustomerData.lastPurchaseDate && (
                                   <span className="text-slate-500 dark:text-slate-400">
                                       Last: {new Date(selectedCustomerData.lastPurchaseDate).toLocaleDateString()}
                                   </span>
                               )}
                           </div>
                       </div>
                   )}

                   {saleType === 'Return' && selectedCustomerData && (
                       <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-2 mb-2">
                           <p className="text-[10px] text-amber-700 dark:text-amber-300 uppercase font-bold mb-1">Original Sale</p>
                           <select
                               value={selectedReturnSaleId}
                               onChange={(e) => setSelectedReturnSaleId(e.target.value)}
                               className="input-field w-full text-sm bg-white dark:bg-slate-700 border border-amber-300 dark:border-amber-700"
                           >
                               <option value="">Unlinked return</option>
                               {eligibleReturnSales.map((sale) => (
                                   <option key={sale.id} value={sale.id}>
                                       {sale.id} | {parseSaleDate(sale.date)?.toLocaleDateString() || 'N/A'} | {formatCurrency(sale.totalAmount, getCurrencyConfigFromSettings(appSettings))}
                                   </option>
                               ))}
                           </select>
                           <p className="mt-1 text-[10px] text-amber-700/80 dark:text-amber-300/80">
                               Link the return to the original sale for clearer audit history.
                           </p>
                       </div>
                   )}
              </div>
              
              {/* Transaction Details Section */}
              <div className="px-4 pt-3 pb-3 border-b border-slate-200 dark:border-slate-700">
                   {/* Row: Channel & Register */}
                   <div className="grid grid-cols-2 gap-3 mb-2">
                        <div>
                            <select 
                                value={channel} 
                                onChange={(e) => setChannel(e.target.value as OrderChannel)} 
                                className="input-field w-full text-sm bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600"
                            >
                                {orderChannels.map(c => <option key={c} value={c}>{c === 'POS' ? 'Walk-in' : c}</option>)}
                            </select>
                        </div>
                        <div>
                            <select 
                                value={selectedStaffId} 
                                onChange={(e) => setSelectedStaffId(e.target.value)}
                                className="input-field w-full text-sm bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600"
                            >
                                {(users?.length > 0 ? users : [{ id: '', name: 'No Staff' }]).map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                            </select>
                        </div>
                   </div>
                   
                   {/* Quick Sale Templates */}
                   {appSettings.pos.quickSaleTemplates.length > 0 && (
                       <div className="mt-1">
                           <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold mb-1">Quick Sale Templates</p>
                           <div className="flex flex-wrap gap-1.5">
                               {appSettings.pos.quickSaleTemplates.slice(0, 3).map(template => (
                                   <button 
                                       key={template.id}
                                       onClick={() => store.applyQuickSaleTemplate(template.id)}
                                       className="px-2 py-1 bg-slate-100 dark:bg-slate-700 hover:bg-indigo-100 dark:hover:bg-indigo-900/30 text-slate-700 dark:text-slate-300 text-[10px] rounded-lg border border-slate-200 dark:border-slate-600 transition-colors"
                                       title={template.name}
                                   >
                                       {template.name}
                                   </button>
                               ))}
                               {appSettings.pos.quickSaleTemplates.length > 3 && (
                                   <button 
                                       className="px-2 py-1 bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 text-[10px] rounded-lg border border-slate-200 dark:border-slate-600"
                                       title="More templates available"
                                   >
                                       +{appSettings.pos.quickSaleTemplates.length - 3} more
                                   </button>
                               )}
                           </div>
                       </div>
                   )}
              </div>
          </div>

          {/* 2. Cart List (Cards) */}
          <div
              className="flex-grow p-2 bg-slate-50 dark:bg-slate-800/30 overflow-y-auto max-h-[320px] cursor-text"
              onClick={() => {
                if (saleType === 'Sale') {
                  focusCartScanner();
                }
              }}
          >
               {saleType === 'Sale' && (
                   <div className={`mb-2 rounded-lg border px-3 py-2 text-[11px] transition-colors ${
                     isCartScannerActive
                       ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-300'
                       : 'border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300'
                   }`}>
                       {isCartScannerActive ? `Scanner ready. ${cartScannerValue ? `Reading: ${cartScannerValue}` : 'Scan exact device label now.'}` : 'Click this cart area, then scan the exact device label.'}
                   </div>
               )}
               {cart && cart.length > 0 ? (
                   <div className="space-y-1">
                       {cart.map((item) => (
                           <div key={item.id} className="bg-white dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-lg py-1.5 px-2 flex justify-between items-center group relative hover:border-indigo-500 dark:hover:border-indigo-500/50 transition-colors">
                               <div className="flex-1 min-w-0 mr-2">
                                   <p className="text-slate-800 dark:text-white font-medium text-xs leading-tight">{item.productName}</p>
                                    <div className="flex items-center text-[10px] text-slate-500 dark:text-slate-400 gap-1">
                                        <span className="truncate max-w-[60px]">{item.name}</span>
                                        {editingPriceId === item.id ? (
                                             <input 
                                                type="number" 
                                                value={item.salePrice}
                                                onChange={e => {
                                                    const val = parseFloat(e.target.value);
                                                    if (!isNaN(val) && val >= 0) {
                                                        updateCartItemPrice(item.id, val);
                                                    }
                                                }}
                                                onBlur={() => setEditingPriceId(null)}
                                                onKeyDown={e => {
                                                    if (e.key === 'Enter') {
                                                        setEditingPriceId(null);
                                                    } else if (e.key === 'Escape') {
                                                        setEditingPriceId(null);
                                                    }
                                                }}
                                                className="w-12 p-0 bg-transparent border-b border-indigo-500 text-slate-900 dark:text-white outline-none text-[10px]"
                                                autoFocus
                                                onFocus={e => e.target.select()}
                                             />
                                        ) : (
                                             <span 
                                                onClick={() => setEditingPriceId(item.id)} 
                                                className="cursor-pointer hover:text-indigo-600 dark:hover:text-white border-b border-dotted border-slate-400 dark:border-slate-500"
                                             >
                                                @{formatCurrency(item.salePrice, getCurrencyConfigFromSettings(appSettings))}
                                             </span>
                                        )}
                                    </div>
                                   {((item.individualItemsSold && item.individualItemsSold.length > 0) || (item.selectedItemIds && item.selectedItemIds.length > 0 && item.individualItems && item.individualItems.length > 0)) && (
                                       <div className="text-[9px] text-slate-500 dark:text-slate-400 mt-0.5">
                                           {(item.individualItemsSold && item.individualItemsSold.length > 0 ? item.individualItemsSold : item.individualItems || []).map((indItem, idx) => (
                                               <div key={idx}>{indItem.barcode}</div>
                                           ))}
                                       </div>
                                   )}
                               </div>
                               
                                {item.selectedItemIds && item.selectedItemIds.length > 0 ? (
                                    <div className="mx-1 min-w-[32px] text-center">
                                        <span className="inline-flex items-center rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                                            1
                                        </span>
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-1 mx-1">
                                        <button 
                                            onClick={() => updateCartQuantity(item.id, item.cartQuantity - 1)} 
                                            className="w-5 h-5 flex items-center justify-center rounded bg-slate-100 dark:bg-slate-600 text-slate-600 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-500 text-xs"
                                        >-</button>
                                        <span className="text-xs font-bold text-slate-900 dark:text-white min-w-[16px] text-center">{item.cartQuantity}</span>
                                        <button 
                                            onClick={() => {
                                                const variantId = item.variantId || item.id;
                                                const variant = products.flatMap(p => p.variants).find(v => v.id === variantId);
                                                const currentStock = variant ? getStock(variant) : 999;
                                                const currentInCart = cart
                                                  .filter(c => (c.variantId || c.id) === variantId)
                                                  .reduce((sum, cartItem) => sum + cartItem.cartQuantity, 0);
                                                if (currentInCart >= currentStock && !appSettings.inventory.enableNegativeStock) {
                                                    alert(`Cannot add more. Only ${currentStock} available in stock.`);
                                                    return;
                                                }
                                                updateCartQuantity(item.id, item.cartQuantity + 1);
                                            }} 
                                            className="w-5 h-5 flex items-center justify-center rounded bg-slate-100 dark:bg-slate-600 text-slate-600 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-500 text-xs"
                                        >+</button>
                                    </div>
                                )}
                                <div className="text-xs font-bold text-slate-900 dark:text-white min-w-[50px] text-right">
                                   {formatCurrency(item.salePrice * item.cartQuantity, getCurrencyConfigFromSettings(appSettings))}
                               </div>
                               {/* Hover Delete */}
                               <button 
                                    onClick={() => updateCartQuantity(item.id, 0)}
                                    className="ml-1 opacity-0 group-hover:opacity-100 transition-opacity text-red-500 hover:text-red-700 dark:hover:text-red-400 text-xs font-bold"
                               >
                                   ×
                               </button>
                           </div>
                       ))}
                   </div>
               ) : (
                   <div className="h-full flex flex-col items-center justify-center text-slate-400 py-8">
                       <Icon name="shopping-cart" size={32} className="opacity-30 mb-2" />
                       <p className="text-xs">Cart is empty</p>
                       {saleType === 'Sale' && <p className="mt-1 text-[11px]">Click here and scan a device label</p>}
                   </div>
               )}
          </div>

          {/* 3. Footer (Totals & Action) - RESTRUCTURED FOR BETTER ORGANIZATION */}
          <div className="p-4 bg-white dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 z-20 flex-shrink-0">
               {/* Main Payment Section */}
               <div className="space-y-3 mb-4">
                    {/* Payment Method Selector - IMPROVED VISIBILITY */}
                    <div>
                        <div className="grid grid-cols-2 gap-3 mb-2">
                            <div>
                                <select 
                                    value={paymentMethod} 
                                    onChange={(e) => setPaymentMethod(e.target.value)}
                                    className="input-field w-full text-sm bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600"
                                >
                                    {(appSettings.pos.paymentMethods?.length > 0 ? appSettings.pos.paymentMethods : ['Cash']).map(method => (
                                        <option key={method} value={method}>{method}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="flex items-end">
                                <button 
                                    onClick={() => setUseSplitPayment(!useSplitPayment)}
                                    className={`w-full py-2 rounded-lg text-sm font-medium transition-colors ${
                                        useSplitPayment 
                                        ? 'bg-green-600 text-white shadow-sm' 
                                        : 'bg-slate-100 border border-slate-300 text-slate-700 dark:bg-slate-700 dark:border-slate-600 dark:text-slate-300'
                                    }`}
                                >
                                    {useSplitPayment ? 'Split Payment ON' : 'Split Payment'}
                                </button>
                            </div>
                        </div>
                    </div>
                              
                    {/* Split Payment Controls */}
                    {useSplitPayment && (
                        <div className="space-y-3 p-3 bg-slate-50 dark:bg-slate-700/30 rounded-lg border border-slate-200 dark:border-slate-600">
                            <div className="flex justify-between items-center">
                                <h4 className="font-medium text-slate-900 dark:text-white text-sm">Split Payments</h4>
                                <button 
                                     onClick={addSplitPayment}
                                     className="text-xs bg-indigo-600 text-white px-2 py-1 rounded"
                                >
                                    Add Payment
                                </button>
                            </div>
                                      
                            {splitPayments.map((payment, index) => (
                                <div key={index} className="flex gap-2 items-center">
                                    <select 
                                         value={payment.method}
                                         onChange={(e) => updateSplitPayment(index, 'method', e.target.value)}
                                         className="flex-1 input-field text-sm bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600"
                                    >
                                        {(appSettings.pos.paymentMethods?.length > 0 ? appSettings.pos.paymentMethods : ['Cash']).map(method => (
                                            <option key={method} value={method}>{method}</option>
                                        ))}
                                    </select>
                                    <input 
                                         type="number" 
                                         value={payment.amount}
                                         onChange={(e) => updateSplitPayment(index, 'amount', parseFloat(e.target.value) || 0)}
                                         className="w-20 input-field text-sm text-right"
                                         step="0.01"
                                         min="0"
                                    />
                                    {splitPayments.length > 1 && (
                                        <button 
                                             onClick={() => removeSplitPayment(index)}
                                             className="text-red-500 hover:text-red-700 text-lg"
                                        >
                                            ×
                                        </button>
                                    )}
                                </div>
                            ))}
                                      
                            <div className="flex justify-between text-sm pt-1 border-t border-slate-200 dark:border-slate-600">
                                <span className="text-slate-600 dark:text-slate-300">Split Total:</span>
                                <span className="font-medium">{formatCurrency(splitPayments.reduce((sum, payment) => sum + payment.amount, 0), getCurrencyConfigFromSettings(appSettings))}</span>
                            </div>
                                      
                            <div className="flex justify-between text-sm">
                                <span className="text-slate-600 dark:text-slate-300">Transaction Total:</span>
                                <span className="font-medium">{formatCurrency(total, getCurrencyConfigFromSettings(appSettings))}</span>
                            </div>
                                      
                            <button 
                                 onClick={distributeSplitPaymentsEvenly}
                                 className="text-xs bg-slate-200 dark:bg-slate-600 text-slate-700 dark:text-slate-200 px-2 py-1 rounded w-full mt-1"
                            >
                                Distribute Evenly
                            </button>
                        </div>
                    )}
          
                                             
                   {/* Discount Application */}
                   <div className="flex justify-between items-center bg-slate-50 dark:bg-slate-700/20 rounded-lg p-2">
                        <span className="flex items-center gap-1 text-slate-700 dark:text-slate-300 text-sm">
                            <TagIcon className="h-4 w-4"/> 
                            <span className="font-medium">Discount</span>
                        </span>
                        <div className="flex items-center gap-1">
                            <input 
                                type="number" 
                                value={discount.value} 
                                onChange={e => setDiscount(d => ({...d, value: parseFloat(e.target.value) || 0}))} 
                                className="w-14 text-right bg-transparent border-b border-slate-300 dark:border-slate-500 outline-none text-slate-900 dark:text-white text-sm" 
                            />
                            <select 
                                value={discount.type} 
                                onChange={e => setDiscount(d => ({...d, type: e.target.value as any}))} 
                                className="bg-transparent border-none text-xs text-slate-500 dark:text-slate-400 outline-none"
                            >
                                <option value="fixed">{currencyConfig.symbol}</option>
                                <option value="percentage">%</option>
                            </select>
                        </div>
                   </div>
                             
                   {/* Notes Application */}
                   <div className="bg-slate-50 dark:bg-slate-700/20 rounded-lg p-2">
                        <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Notes/Remarks</label>
                        <textarea 
                            value={notes} 
                            onChange={e => setNotes(e.target.value)} 
                            className="w-full input-field text-sm" 
                            rows={2}
                            placeholder="Add notes or remarks for this transaction..."
                        />
                   </div>
              </div>
                                        
              {/* Additional Services - COLLAPSIBLE SECTIONS */}
              <div className="space-y-2 mb-4">
                   {/* Tip Processing */}
                   {appSettings.pos.tipProcessing.enabled && appSettings.pos.tipProcessing.showOnPOS && (
                       <div className="border border-slate-200 dark:border-slate-600 rounded-lg">
                           <button 
                               onClick={() => setShowTipSection(!showTipSection)}
                               className="w-full flex justify-between items-center p-2 text-left text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/30 rounded-lg"
                           >
                               <span className="flex items-center gap-2">
                                   <Icon name="currency-dollar" size={16} />
                                   Add Tip
                               </span>
                               <Icon name="chevron-down" size={16} className={`transform transition-transform ${showTipSection ? 'rotate-180' : ''}`} />
                           </button>
                                                     
                           {showTipSection && (
                               <div className="p-3 bg-slate-50 dark:bg-slate-700/20 border-t border-slate-200 dark:border-slate-600 space-y-3">
                                   <div className="flex justify-between items-center">
                                       <span className="text-slate-700 dark:text-slate-300">Tip Amount</span>
                                       <div className="flex items-center gap-1">
                                           <input 
                                               type="number" 
                                               value={tipAmount} 
                                               onChange={e => setTipAmount(parseFloat(e.target.value) || 0)} 
                                               className="w-20 text-right bg-transparent border-b border-slate-300 dark:border-slate-500 outline-none text-slate-900 dark:text-white text-sm" 
                                               step="0.01"
                                               min="0"
                                           />
                                           <span className="text-slate-500 dark:text-slate-400 text-sm">{getCurrencyConfigFromSettings(appSettings).symbol}</span>
                                       </div>
                                   </div>
                                                             
                                   <div>
                                       <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Payment Method</label>
                                       <select 
                                           value={tipMethod} 
                                            onChange={e => setTipMethod(e.target.value)} 
                                            className="input-field text-sm w-full bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600"
                                        >
                                            {(appSettings.pos.tipProcessing?.defaultMethods?.length > 0 ? appSettings.pos.tipProcessing.defaultMethods : ['Cash']).map(method => (
                                                <option key={method} value={method}>{method}</option>
                                            ))}
                                            {appSettings.pos.tipProcessing?.allowCustomMethod && (
                                                <option value="custom">Custom Method</option>
                                            )}
                                        </select>
                                   </div>
                                                             
                                   <div className="flex items-center gap-2">
                                       <input 
                                           type="checkbox" 
                                           id="tipIncludedInTotal" 
                                           checked={tipIncludedInTotal} 
                                           onChange={e => setTipIncludedInTotal(e.target.checked)} 
                                           className="form-checkbox h-4 w-4 text-indigo-600"
                                       />
                                       <label htmlFor="tipIncludedInTotal" className="text-xs text-slate-600 dark:text-slate-300">
                                           Included in total amount
                                       </label>
                                   </div>
                               </div>
                           )}
                       </div>
                   )}
                              
                    {/* Gift Card Processing */}
                    {appSettings.pos.giftCard.enabled && (
                        <div className="border border-slate-200 dark:border-slate-600 rounded-lg">
                            <button 
                                onClick={() => setShowGiftCardSection(!showGiftCardSection)}
                                className="w-full flex justify-between items-center p-2 text-left text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/30 rounded-lg"
                            >
                                <span className="flex items-center gap-2">
                                    <Icon name="currency-dollar" size={16} />
                                    Apply Gift Card
                                </span>
                                <Icon name="chevron-down" size={16} className={`transform transition-transform ${showGiftCardSection ? 'rotate-180' : ''}`} />
                            </button>
                                      
                            {showGiftCardSection && (
                                <div className="p-3 bg-slate-50 dark:bg-slate-700/20 border-t border-slate-200 dark:border-slate-600 space-y-3">
                                    <div>
                                        <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Gift Card Code</label>
                                        <div className="flex gap-2">
                                            <input 
                                                type="text" 
                                                value={giftCardCode} 
                                                onChange={e => setGiftCardCode(e.target.value)} 
                                                className="flex-1 input-field text-sm"
                                                placeholder="Enter gift card code"
                                            />
                                            <button 
                                                onClick={() => {
                                                    const card = giftCards.find(c => c.code === giftCardCode && c.status === 'active');
                                                    if (card) {
                                                        setSelectedGiftCard(card);
                                                    } else {
                                                        alert('Invalid or inactive gift card code.');
                                                    }
                                                }}
                                                className="btn btn-primary text-xs px-3 py-1"
                                                disabled={!giftCardCode.trim()}
                                            >
                                                Apply
                                            </button>
                                        </div>
                                    </div>
                                              
                                    {selectedGiftCard && (
                                        <div className="space-y-3">
                                            <div className="grid grid-cols-2 gap-2 text-sm">
                                                <div>
                                                    <span className="text-xs text-slate-500 dark:text-slate-400">Balance</span>
                                                    <div className="font-bold text-slate-900 dark:text-white">{formatMoney(selectedGiftCard.balance)}</div>
                                                </div>
                                                <div>
                                                    <span className="text-xs text-slate-500 dark:text-slate-400">Status</span>
                                                    <div className="font-bold text-slate-900 dark:text-white capitalize">
                                                        {selectedGiftCard.status}
                                                    </div>
                                                </div>
                                            </div>
                                                      
                                            <div>
                                                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                                                    Amount to Redeem
                                                </label>
                                                <div className="flex items-center gap-1">
                                                    <input 
                                                        type="number" 
                                                        value={giftCardAmount} 
                                                        onChange={e => setGiftCardAmount(parseFloat(e.target.value) || 0)} 
                                                        className="w-20 text-right bg-transparent border-b border-slate-300 dark:border-slate-500 outline-none text-slate-900 dark:text-white text-sm" 
                                                        step="0.01"
                                                        min="0"
                                                        max={Math.min(selectedGiftCard.balance, total)}
                                                    />
                                                    <span className="text-slate-500 dark:text-slate-400 text-sm">{currencyConfig.symbol}</span>
                                                    <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">
                                                        (Max: {formatMoney(Math.min(selectedGiftCard.balance, total))})
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                              
                    {/* Layaway Management */}
                    {appSettings.layaway.enabled && (
                        <div className="border border-slate-200 dark:border-slate-600 rounded-lg">
                            <button 
                                onClick={() => setShowLayawaySection(!showLayawaySection)}
                                className="w-full flex justify-between items-center p-2 text-left text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/30 rounded-lg"
                            >
                                <span className="flex items-center gap-2">
                                    <Icon name="calendar" size={16} />
                                    Create Layaway Order
                                </span>
                                <Icon name="chevron-down" size={16} className={`transform transition-transform ${showLayawaySection ? 'rotate-180' : ''}`} />
                            </button>
                                      
                            {showLayawaySection && (
                                <div className="p-3 bg-slate-50 dark:bg-slate-700/20 border-t border-slate-200 dark:border-slate-600 space-y-3">
                                    <div>
                                        <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Customer</label>
                                        <div className="text-sm font-medium">
                                            {selectedCustomerData ? (
                                                <span className="text-slate-900 dark:text-white">{selectedCustomerData.name}</span>
                                            ) : (
                                                <span className="text-red-500">Please select a customer above</span>
                                            )}
                                        </div>
                                    </div>
                                              
                                    <div>
                                        <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                                            Down Payment (Min {appSettings.layaway.minimumDownPayment}%)
                                        </label>
                                        <div className="flex items-center gap-1">
                                            <input 
                                                type="number" 
                                                value={layawayDownPayment} 
                                                onChange={e => setLayawayDownPayment(parseFloat(e.target.value) || 0)} 
                                                className="w-20 text-right bg-transparent border-b border-slate-300 dark:border-slate-500 outline-none text-slate-900 dark:text-white text-sm" 
                                                step="0.01"
                                                min="0"
                                            />
                                            <span className="text-slate-500 dark:text-slate-400 text-sm">{currencyConfig.symbol}</span>
                                            <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">
                                                ({((layawayDownPayment / total) * 100).toFixed(1)}%)
                                            </span>
                                        </div>
                                    </div>
                                              
                                    <div>
                                        <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                                            Target Completion Date
                                        </label>
                                        <input 
                                            type="date" 
                                            value={layawayTargetDate.toISOString().split('T')[0]} 
                                            onChange={e => setLayawayTargetDate(new Date(e.target.value))} 
                                            className="input-field text-sm w-full"
                                            min={new Date().toISOString().split('T')[0]}
                                        />
                                    </div>
                                              
                                    <div>
                                        <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Notes</label>
                                        <textarea 
                                            value={layawayNotes} 
                                            onChange={e => setLayawayNotes(e.target.value)} 
                                            className="input-field text-sm w-full"
                                            rows={2}
                                            placeholder="Special instructions..."
                                        />
                                    </div>
                                              
                                    <div className="pt-2 border-t border-slate-200 dark:border-slate-600">
                                        <div className="flex justify-between text-sm">
                                            <span className="text-slate-600 dark:text-slate-300">Total Amount:</span>
                                            <span className="font-medium">{formatMoney(total)}</span>
                                        </div>
                                        <div className="flex justify-between text-sm">
                                            <span className="text-slate-600 dark:text-slate-300">Down Payment:</span>
                                            <span className="font-medium text-green-600">-{formatMoney(layawayDownPayment)}</span>
                                        </div>
                                        <div className="flex justify-between text-sm font-bold">
                                            <span className="text-slate-900 dark:text-white">Remaining Balance:</span>
                                            <span className="text-slate-900 dark:text-white">{formatMoney(total - layawayDownPayment)}</span>
                                        </div>
                                    </div>
                                              
                                    <button 
                                        onClick={handleCreateLayawayOrder}
                                        className="btn btn-primary w-full py-2 text-sm"
                                        disabled={!selectedCustomerData || layawayDownPayment <= 0}
                                    >
                                        Create Layaway Order
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                              
                    {/* Pre-Order Management */}
                    {appSettings.preOrder.enabled && (
                        <div className="border border-slate-200 dark:border-slate-600 rounded-lg">
                            <button 
                                onClick={() => setShowPreOrderSection(!showPreOrderSection)}
                                className="w-full flex justify-between items-center p-2 text-left text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/30 rounded-lg"
                            >
                                <span className="flex items-center gap-2">
                                    <Icon name="clock" size={16} />
                                    Create Pre-Order
                                </span>
                                <Icon name="chevron-down" size={16} className={`transform transition-transform ${showPreOrderSection ? 'rotate-180' : ''}`} />
                            </button>
                                      
                            {showPreOrderSection && (
                                <div className="p-3 bg-slate-50 dark:bg-slate-700/20 border-t border-slate-200 dark:border-slate-600 space-y-3">
                                    <div>
                                        <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Customer</label>
                                        <div className="text-sm font-medium">
                                            {selectedCustomerData ? (
                                                <span className="text-slate-900 dark:text-white">{selectedCustomerData.name}</span>
                                            ) : (
                                                <span className="text-red-500">Please select a customer above</span>
                                            )}
                                        </div>
                                    </div>
                                              
                                    <div>
                                        <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                                            Expected Delivery Date
                                        </label>
                                        <input 
                                            type="date" 
                                            value={preOrderExpectedDelivery.toISOString().split('T')[0]} 
                                            onChange={e => setPreOrderExpectedDelivery(new Date(e.target.value))} 
                                            className="input-field text-sm w-full"
                                            min={new Date().toISOString().split('T')[0]}
                                        />
                                    </div>
                                              
                                    <div>
                                        <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Notes</label>
                                        <textarea 
                                            value={preOrderNotes} 
                                            onChange={e => setPreOrderNotes(e.target.value)} 
                                            className="input-field text-sm w-full"
                                            rows={2}
                                            placeholder="Special instructions or product specifications..."
                                        />
                                    </div>
                                              
                                    <div className="pt-2 border-t border-slate-200 dark:border-slate-600">
                                        <div className="flex justify-between text-sm">
                                            <span className="text-slate-600 dark:text-slate-300">Total Amount:</span>
                                            <span className="font-medium">{formatMoney(total)}</span>
                                        </div>
                                        <div className="flex justify-between text-sm">
                                            <span className="text-slate-600 dark:text-slate-300">Deposit Required ({appSettings.preOrder.depositPercentage}%):</span>
                                            <span className="font-medium text-orange-600">{formatMoney(total * appSettings.preOrder.depositPercentage / 100)}</span>
                                        </div>
                                        <div className="flex justify-between text-sm font-bold">
                                            <span className="text-slate-900 dark:text-white">Balance Due at Delivery:</span>
                                            <span className="text-slate-900 dark:text-white">{formatMoney(total * (100 - appSettings.preOrder.depositPercentage) / 100)}</span>
                                        </div>
                                    </div>
                                              
                                    <button 
                                        onClick={() => setIsPreOrder(!isPreOrder)}
                                        className={`w-full py-2 text-sm font-medium rounded-lg transition ${
                                            isPreOrder 
                                                ? 'bg-blue-500 text-white' 
                                                : 'bg-slate-200 dark:bg-slate-600 text-slate-900 dark:text-white'
                                        }`}
                                    >
                                        {isPreOrder ? '✓ Mark as Pre-Order' : 'Mark as Pre-Order'}
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
               </div>
                         
                {/* Pricing Summary - IMPROVED VISUAL HIERARCHY */}
                <div className="mb-4 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-4">
                    <div className="space-y-2.5">
                        <div className="flex justify-between text-sm">
                            <span className="text-slate-600 dark:text-slate-300">Subtotal</span>
                            <span className="font-medium">{formatMoney(subtotal)}</span>
                        </div>
                        {discount.value > 0 && (
                            <div className="flex justify-between text-sm">
                                <span className="text-slate-600 dark:text-slate-300">Discount</span>
                                <span className="font-medium text-red-500">-{formatMoney(subtotal - total)}</span>
                            </div>
                        )}
                        {showTipSection && tipAmount > 0 && !tipIncludedInTotal && (
                            <div className="flex justify-between text-sm">
                                <span className="text-slate-600 dark:text-slate-300">Tip</span>
                                <span className="font-medium text-green-600">+{formatMoney(tipAmount)}</span>
                            </div>
                        )}
                        <div className="flex justify-between text-lg font-bold text-slate-900 dark:text-white pt-2 border-t border-slate-200 dark:border-slate-600">
                            <span>Total</span>
                            <span>{formatMoney(total + (showTipSection && !tipIncludedInTotal ? tipAmount : 0))}</span>
                        </div>
                    </div>
               </div>
                         
               {/* Action Button - IMPROVED VISIBILITY AND FEEDBACK */}
               <button 
                    onClick={handleProcessSale} 
                    disabled={cart.length === 0 || currentBranchId === 'all'} 
                    className={`w-full py-4 text-white font-bold shadow-lg transition-all active:scale-[0.98] flex justify-center items-center gap-2 rounded-xl ${
                        cart.length === 0 || currentBranchId === 'all'
                        ? 'opacity-50 cursor-not-allowed shadow-none bg-slate-400' 
                        : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 shadow-indigo-500/30'
                    }`}
                    title={currentBranchId === 'all' ? 'Select a specific branch to process sale' : ''}
               >
                    <span className="text-lg">{actionTextMap[saleType]}</span>
                    {cart.length > 0 && <span className="text-lg">&bull; {formatMoney(total)}</span>}
               </button>
          </div>

      </div>
      {/* Invoice Modal */}
      {invoice && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex justify-center items-center z-50 p-0 sm:p-4 print:p-0">
            <div className={`bg-white dark:bg-slate-800 sm:rounded-lg shadow-xl w-full h-full sm:h-auto ${store.appSettings.pos.receiptPaperSize === 'A4' ? 'max-w-4xl' : 'max-w-md'} sm:max-h-[95vh] flex flex-col print:shadow-none print:h-full print:w-full print:max-w-none print:max-h-none print:rounded-none`}>
                <div className="flex justify-between items-center p-4 border-b dark:border-slate-700 print:hidden">
                    <h3 className="font-bold text-lg text-slate-900 dark:text-white">Transaction Complete</h3>
                    <button onClick={() => setInvoice(null)} className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white text-2xl leading-none">&times;</button>
                </div>
                <div className={`p-4 sm:p-8 overflow-y-auto flex-1 print:overflow-visible print:p-0 print:m-0 bg-white dark:bg-white ${store.appSettings.pos.receiptPaperSize === 'A4' ? '' : 'flex justify-center'}`}>
                    <Invoice transaction={invoice} companyInfo={companyInfo} store={store}/>
                </div>
                <div className="p-4 bg-slate-50 dark:bg-slate-700/50 flex justify-end space-x-3 print:hidden border-t dark:border-slate-700 shrink-0">
                    <button onClick={() => window.print()} className="btn btn-secondary flex items-center gap-2">
                        <Icon name="printer" size={20} />
                        Print
                    </button>
                    <button onClick={() => setInvoice(null)} className="btn btn-secondary">
                        Close
                    </button>
                </div>
            </div>
        </div>
      )}
      
      {variantSelector && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex justify-center items-center z-50 p-4">
              <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-md p-6 border border-slate-200 dark:border-slate-700">
                  <h3 className="text-xl font-bold mb-4 text-slate-900 dark:text-white">Select Variant</h3>
                  <p className="text-sm text-slate-500 mb-4">For {variantSelector.product.name}</p>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                      {variantSelector.variants.map(v => {
                          const stock = getStock(v);
                          const isDisabled = stock <= 0 && !appSettings.inventory.enableNegativeStock;
                          return (
                            <button 
                                key={v.id} 
                                onClick={() => addToGlobalCart(v, variantSelector.product.name)} 
                                disabled={isDisabled} 
                                className="w-full flex justify-between items-center p-3 rounded-lg border border-slate-200 dark:border-slate-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 disabled:opacity-50 disabled:cursor-not-allowed group transition-colors"
                            >
                                <div className="text-left">
                                    <span className="block font-medium text-slate-800 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">{v.name}</span>
                                    <span className="text-xs text-slate-500">{v.sku || 'No SKU'}</span>
                                </div>
                                <div className="text-right">
                                    <span className="block font-bold text-indigo-600 dark:text-indigo-400">{formatMoney(v.salePrice)}</span>
                                    <span className={`text-xs ${isDisabled ? 'text-red-500 font-bold' : 'text-slate-500'}`}>
                                        {stock} left {isDisabled && '(Out)'}
                                    </span>
                                </div>
                            </button>
                          )
                      })}
                  </div>
                  <button onClick={() => setVariantSelector(null)} className="btn btn-secondary w-full mt-6">Cancel</button>
              </div>
          </div>
      )}
    </div>
    </ConfigProvider>
  );
};

const SearchIcon = ({className}: {className?: string}) => <Icon name="search" className={className} />;
const UserIcon = ({className}: {className?: string}) => <Icon name="user" className={className} />;
const TagIcon = ({className}: {className?: string}) => <Icon name="tag" className={className} />;
const CubeIcon = ({className}: {className?: string}) => <Icon name="cube" className={className} />;

export default POS;

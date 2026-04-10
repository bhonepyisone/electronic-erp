import React, { useState, useMemo, useEffect, useRef } from 'react';
import type { AppStore, Product, ProductVariant, SaleTransaction, Customer, CartItem, SaleType } from '../types';
import { useBarcodeScanner } from '../hooks/useBarcodeScanner';
import { Icon } from './icons';
import { formatCurrency, getCurrencyConfigFromSettings } from '../utils/currencyFormatter';
import toast from 'react-hot-toast';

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

/**
 * Return Sale Component
 * 
 * Handles barcode-based product returns with validation against original sales.
 * 
 * Features:
 * - Scan product barcode to return
 * - Validate against original sale items
 * - Prevent returning more than sold
 * - Auto-increment quantity for multiple scans
 * - Branch-aware stock adjustment
 * - History logging
 */
const ReturnSale: React.FC<{ store: AppStore }> = ({ store }) => {
  const { 
    products, 
    processSale, 
    sales, 
    customers, 
    appSettings, 
    currentBranchId, 
    branches,
    currentUser
  } = store;

  const [saleSearch, setSaleSearch] = useState('');
  const [selectedSale, setSelectedSale] = useState<SaleTransaction | null>(null);
  const [returnCart, setReturnCart] = useState<Array<CartItem & { originalQuantity: number; maxReturnable: number }>>([]);
  const [notes, setNotes] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showScanner, setShowScanner] = useState(true);

  // Get current branch name
  const currentBranchName = useMemo(() => 
    branches.find(b => b.id === currentBranchId)?.name || 'Unknown Branch', 
    [branches, currentBranchId]
  );

  // Filter sales by search term
  const filteredSales = useMemo(() => {
    if (!saleSearch.trim()) return [];
    
    const term = saleSearch.toLowerCase().trim();
    return sales.filter(sale => 
      sale.id.toLowerCase().includes(term) ||
      (sale.customerId && customers.find(c => c.id === sale.customerId)?.name?.toLowerCase()?.includes(term)) ||
      sale.items.some(item => 
        item.productName.toLowerCase().includes(term) ||
        item.name.toLowerCase().includes(term)
      )
    ).slice(0, 10); // Limit to 10 results
  }, [saleSearch, sales, customers]);

  // Calculate max returnable quantity for each item in selected sale
  const saleItemsWithMaxReturn = useMemo(() => {
    if (!selectedSale) return [];
    
    return selectedSale.items.map(item => {
      // Check if this item has already been returned in other return transactions
      const returnedQuantity = sales
        .filter(s => s.type === 'Return' && s.originalSaleId === selectedSale.id)
        .flatMap(s => s.items)
        .filter(returnedItem => returnedItem.id === item.id)
        .reduce((sum, returnedItem) => sum + returnedItem.cartQuantity, 0);
      
      const maxReturnable = item.cartQuantity - returnedQuantity;
      
      return {
        ...item,
        originalQuantity: item.cartQuantity,
        returnedQuantity,
        maxReturnable,
        canReturn: maxReturnable > 0
      };
    });
  }, [selectedSale, sales]);

  // Barcode scanner hook
  const { 
    isScanning, 
    lastScan, 
    handleKeyDown,
    inputRef,
    clearLastScan
  } = useBarcodeScanner({
    onScan: (result) => {
      if (!selectedSale) {
        toast.error('Please select a sale first');
        return;
      }

      // Check if this product was in the original sale
      const originalItem = selectedSale.items.find(item => item.id === result.variantId);
      if (!originalItem) {
        toast.error(`Item "${result.name} - ${result.variantName}" was not in the original sale`);
        return;
      }

      // Check if we can return more of this item
      const existingInCart = returnCart.find(item => item.id === result.variantId);
      const alreadyReturned = sales
        .filter(s => s.type === 'Return' && s.originalSaleId === selectedSale.id)
        .flatMap(s => s.items)
        .filter(item => item.id === result.variantId)
        .reduce((sum, item) => sum + item.cartQuantity, 0);
      
      const maxReturnable = originalItem.cartQuantity - alreadyReturned;
      const currentInCart = existingInCart?.cartQuantity || 0;
      
      if (currentInCart >= maxReturnable) {
        toast.error(`Cannot return more than ${maxReturnable} of this item`);
        return;
      }

      // Add to return cart
      if (existingInCart) {
        // Increment quantity
        setReturnCart(prev => 
          prev.map(item => 
            item.id === result.variantId 
              ? { ...item, cartQuantity: item.cartQuantity + 1 }
              : item
          )
        );
      } else {
        // Add new item
        const newItem: CartItem & { originalQuantity: number; maxReturnable: number } = {
          ...result.variant,
          cartQuantity: 1,
          productName: result.name,
          originalQuantity: originalItem.cartQuantity,
          maxReturnable
        };
        setReturnCart(prev => [...prev, newItem]);
      }

      toast.success(`Added to return: ${result.name} - ${result.variantName}`);
      clearLastScan();
    },
    onError: (error) => {
      console.error('Barcode scan error:', error);
    },
    autoFocus: true
  });

  // Attach keyboard listener
  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  // Select a sale
  const selectSale = (sale: SaleTransaction) => {
    setSelectedSale(sale);
    setSaleSearch(sale.id);
    setReturnCart([]);
    toast.success(`Selected sale: ${sale.id}`);
  };

  // Remove item from return cart
  const removeFromCart = (itemId: string) => {
    setReturnCart(prev => prev.filter(item => item.id !== itemId));
  };

  // Update return quantity
  const updateReturnQuantity = (itemId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(itemId);
      return;
    }

    const item = returnCart.find(i => i.id === itemId);
    if (!item) return;

    if (quantity > item.maxReturnable) {
      toast.error(`Cannot return more than ${item.maxReturnable} of this item`);
      return;
    }

    setReturnCart(prev => 
      prev.map(i => 
        i.id === itemId ? { ...i, cartQuantity: quantity } : i
      )
    );
  };

  // Process return
  const handleProcessReturn = async () => {
    if (returnCart.length === 0) {
      toast.error('Please add items to return');
      return;
    }

    if (!selectedSale) {
      toast.error('Please select a sale to return items from');
      return;
    }

    if (currentBranchId === 'all') {
      toast.error('Please select a specific branch to process returns');
      return;
    }

    setIsProcessing(true);

    try {
      // Process return as a sale with type 'Return'
      const returnTransaction = processSale(
        returnCart,
        'Return', // SaleType
        { type: 'fixed', value: 0 }, // No discount on returns
        'Cash', // Default payment method for returns
        notes,
        selectedSale.customerId,
        currentUser?.id || '',
        'POS', // Channel
        'Completed',
        undefined, // No split payments
        undefined, // No tip
        selectedSale.id // Link to original sale
      );

      toast.success('Return processed successfully');
      
      // Reset form
      setSelectedSale(null);
      setSaleSearch('');
      setReturnCart([]);
      setNotes('');
      setShowScanner(true);
    } catch (error) {
      console.error('Error processing return:', error);
      toast.error('Failed to process return');
    } finally {
      setIsProcessing(false);
    }
  };

  // Calculate total refund amount
  const totalRefund = useMemo(() => 
    returnCart.reduce((sum, item) => sum + (item.salePrice * item.cartQuantity), 0),
    [returnCart]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Process Return</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">
            Scan items or search for a sale to return
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowScanner(!showScanner)}
            className={`btn ${showScanner ? 'btn-primary' : 'btn-secondary'}`}
          >
            <Icon name="scan" size={16} />
            {showScanner ? 'Hide Scanner' : 'Show Scanner'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Panel: Sale Selection */}
        <div className="lg:col-span-1 space-y-6">
          {/* Sale Search */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Select Sale to Return</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Search Sale ID or Customer</label>
                <input
                  type="text"
                  value={saleSearch}
                  onChange={(e) => setSaleSearch(e.target.value)}
                  placeholder="Enter sale ID or customer name..."
                  className="input-field w-full"
                  ref={inputRef}
                />
              </div>

              {filteredSales.length > 0 && (
                <div className="border border-slate-200 dark:border-slate-700 rounded-lg max-h-60 overflow-y-auto">
                  {filteredSales.map(sale => (
                    <button
                      key={sale.id}
                      onClick={() => selectSale(sale)}
                      className={`w-full text-left p-3 hover:bg-slate-50 dark:hover:bg-slate-700/50 border-b border-slate-100 dark:border-slate-700 last:border-b-0 ${
                        selectedSale?.id === sale.id ? 'bg-indigo-50 dark:bg-indigo-900/20' : ''
                      }`}
                    >
                      <div className="font-medium text-slate-900 dark:text-white">{sale.id}</div>
                      <div className="text-sm text-slate-500 dark:text-slate-400">
                        {sale.customerId 
                          ? customers.find(c => c.id === sale.customerId)?.name 
                          : 'Walk-in Customer'}
                      </div>
                      <div className="text-xs text-slate-400 dark:text-slate-500">
                        {parseSaleDate(sale.date)?.toLocaleDateString() || 'N/A'} • {sale.items.length} items
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {selectedSale && (
                <div className="p-4 bg-indigo-50 dark:bg-indigo-900/20 rounded-lg border border-indigo-200 dark:border-indigo-800">
                  <div className="font-medium text-indigo-800 dark:text-indigo-200">Selected Sale</div>
                  <div className="text-sm text-indigo-600 dark:text-indigo-300">{selectedSale.id}</div>
                  <div className="text-xs text-indigo-500 dark:text-indigo-400 mt-1">
                    {selectedSale.items.length} items • {formatCurrency(selectedSale.totalAmount, getCurrencyConfigFromSettings(appSettings))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Returnable Items */}
          {selectedSale && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Returnable Items</h2>
              
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {saleItemsWithMaxReturn.map(item => (
                  <div 
                    key={item.id}
                    className={`p-3 rounded-lg border ${
                      item.canReturn 
                        ? 'border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-900/10' 
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-700/20'
                    }`}
                  >
                    <div className="font-medium text-slate-900 dark:text-white">{item.productName}</div>
                    <div className="text-sm text-slate-500 dark:text-slate-400">{item.name}</div>
                    <div className="flex justify-between items-center mt-2">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Original: {item.originalQuantity} • Returned: {item.returnedQuantity}
                      </div>
                      <div className={`text-sm font-medium ${item.canReturn ? 'text-green-600 dark:text-green-400' : 'text-slate-400 dark:text-slate-500'}`}>
                        Max: {item.maxReturnable}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Panel: Return Cart & Processing */}
        <div className="lg:col-span-2 space-y-6">
          {/* Barcode Scanner */}
          {showScanner && selectedSale && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Scan Items to Return</h2>
              
              <div className="text-center py-8">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-indigo-100 dark:bg-indigo-900/30 mb-4">
                  <Icon name="scan" size={32} className="text-indigo-600 dark:text-indigo-400" />
                </div>
                <p className="text-slate-600 dark:text-slate-400">
                  {isScanning ? 'Scanning...' : 'Ready to scan'}
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
                  Scan barcode of items from sale {selectedSale.id}
                </p>
              </div>
            </div>
          )}

          {/* Return Cart */}
          {returnCart.length > 0 && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">
                Return Cart ({returnCart.length} items)
              </h2>
              
              <div className="space-y-3">
                {returnCart.map(item => (
                  <div key={item.id} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700/20 rounded-lg">
                    <div className="flex-1">
                      <div className="font-medium text-slate-900 dark:text-white">{item.productName}</div>
                      <div className="text-sm text-slate-500 dark:text-slate-400">{item.name}</div>
                      <div className="text-xs text-slate-400 dark:text-slate-500">
                        Price: {formatCurrency(item.salePrice, getCurrencyConfigFromSettings(appSettings))}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center border border-slate-200 dark:border-slate-600 rounded-lg">
                        <button
                          onClick={() => updateReturnQuantity(item.id, item.cartQuantity - 1)}
                          className="w-8 h-8 flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-600 rounded-l-lg"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min="1"
                          max={item.maxReturnable}
                          value={item.cartQuantity}
                          onChange={(e) => updateReturnQuantity(item.id, parseInt(e.target.value) || 1)}
                          className="w-12 text-center bg-transparent outline-none"
                        />
                        <button
                          onClick={() => updateReturnQuantity(item.id, item.cartQuantity + 1)}
                          disabled={item.cartQuantity >= item.maxReturnable}
                          className="w-8 h-8 flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-600 rounded-r-lg disabled:opacity-50"
                        >
                          +
                        </button>
                      </div>
                      <div className="w-20 text-right font-medium text-slate-900 dark:text-white">
                        {formatCurrency(item.salePrice * item.cartQuantity, getCurrencyConfigFromSettings(appSettings))}
                      </div>
                      <button
                        onClick={() => removeFromCart(item.id)}
                        className="w-8 h-8 flex items-center justify-center text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-full"
                      >
                        <Icon name="x" size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Total */}
              <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
                <div className="flex justify-between text-lg font-bold text-slate-900 dark:text-white">
                  <span>Total Refund</span>
                  <span>{formatCurrency(totalRefund, getCurrencyConfigFromSettings(appSettings))}</span>
                </div>
              </div>
            </div>
          )}

          {/* Notes & Process */}
          {returnCart.length > 0 && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Return Details</h2>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Notes (Optional)</label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Reason for return, condition of items, etc..."
                    className="input-field w-full"
                    rows={3}
                  />
                </div>

                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                  <div className="text-sm text-blue-800 dark:text-blue-200">
                    <p className="font-medium mb-1">Return Summary</p>
                    <ul className="list-disc list-inside space-y-1 text-xs">
                      <li>Items will be returned to {currentBranchName} inventory</li>
                      <li>Customer will receive a refund of {formatCurrency(totalRefund, getCurrencyConfigFromSettings(appSettings))}</li>
                      <li>This return will be linked to original sale {selectedSale?.id}</li>
                    </ul>
                  </div>
                </div>

                <button
                  onClick={handleProcessReturn}
                  disabled={isProcessing || currentBranchId === 'all'}
                  className={`w-full py-3 px-4 rounded-lg font-bold text-white transition-colors ${
                    isProcessing || currentBranchId === 'all'
                      ? 'bg-slate-400 cursor-not-allowed'
                      : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  {isProcessing ? 'Processing Return...' : `Process Return (${formatCurrency(totalRefund, getCurrencyConfigFromSettings(appSettings))})`}
                </button>
              </div>
            </div>
          )}

          {/* Empty State */}
          {!selectedSale && (
            <div className="bg-white dark:bg-slate-800 p-12 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-700 mb-4">
                <Icon name="corner-up-left" size={32} className="text-slate-400" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">Select a Sale to Return</h3>
              <p className="text-slate-500 dark:text-slate-400">
                Search for a sale ID or customer name to begin processing a return
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ReturnSale;
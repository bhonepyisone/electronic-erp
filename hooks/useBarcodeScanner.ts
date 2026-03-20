import { useState, useEffect, useRef, useCallback } from 'react';
import { BarcodeService, type BarcodeScanResult, type BarcodeServiceConfig } from '../services/barcode.service';
import { useAppStore } from '../hooks/useAppStore';
import toast from 'react-hot-toast';

/**
 * Universal Barcode Scanner Hook
 * 
 * Handles keyboard-based barcode scanning across all components.
 * 
 * Usage:
 * ```tsx
 * const { isScanning, lastScan, handleKeyDown } = useBarcodeScanner({
 *   onScan: (result) => console.log('Scanned:', result),
 *   onError: (error) => console.error('Scan error:', error)
 * });
 * 
 * // In your component's useEffect or directly in render:
 * useEffect(() => {
 *   window.addEventListener('keydown', handleKeyDown);
 *   return () => window.removeEventListener('keydown', handleKeyDown);
 * }, [handleKeyDown]);
 * ```
 */

interface UseBarcodeScannerProps {
  /** Callback when a valid barcode is scanned */
  onScan: (result: BarcodeScanResult) => void;
  /** Callback when an error occurs (e.g. not found, out of stock) */
  onError?: (error: BarcodeError) => void;
  /** Whether to auto-focus input fields (default: true) */
  autoFocus?: boolean;
  /** Debounce time in ms (default: 300) */
  debounceMs?: number;
}

interface BarcodeError {
  type: 'not_found' | 'out_of_stock' | 'not_active' | 'no_permission' | 'branch_mismatch';
  message: string;
  code: string;
}

export const useBarcodeScanner = ({
  onScan,
  onError,
  autoFocus = true,
  debounceMs = 300
}: UseBarcodeScannerProps) => {
  const store = useAppStore();
  const [isScanning, setIsScanning] = useState(false);
  const [lastScan, setLastScan] = useState<BarcodeScanResult | null>(null);
  const barcodeBuffer = useRef<string>('');
  const lastKeyTime = useRef<number>(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-focus input if enabled
  useEffect(() => {
    if (autoFocus && inputRef.current) {
      inputRef.current.focus();
    }
  }, [autoFocus]);

  // Clear buffer periodically to prevent stale data
  useEffect(() => {
    const interval = setInterval(() => {
      barcodeBuffer.current = '';
    }, 5000); // Clear every 5 seconds
    return () => clearInterval(interval);
  }, []);

  const handleScan = useCallback((code: string) => {
    setIsScanning(true);
    
    try {
      // Prepare config for barcode service
      const config: BarcodeServiceConfig = {
        enableNegativeStock: store.appSettings.inventory.enableNegativeStock,
        currentBranchId: store.currentBranchId,
        branches: store.branches,
        products: store.products,
        appSettings: store.appSettings
      };

      // Lookup product
      const result = BarcodeService.lookupProduct(code, config);
      
      if (!result) {
        const error: BarcodeError = {
          type: 'not_found',
          message: `Product with barcode/SKU "${code}" not found`,
          code
        };
        onError?.(error);
        toast.error(`Not found: ${code}`);
        return;
      }

      // Check if product can be sold/used
      const canUse = BarcodeService.canSellProduct(result, config);
      
      if (!canUse) {
        if (result.product.live === false || result.product.productStatus === 'Service') {
          const error: BarcodeError = {
            type: 'not_active',
            message: `Product "${result.name}" is not active or is a service item`,
            code
          };
          onError?.(error);
          toast.error(`Inactive: ${result.name}`);
          return;
        }
        
        if (result.quantity <= 0 && !config.enableNegativeStock) {
          const error: BarcodeError = {
            type: 'out_of_stock',
            message: `Product "${result.name}" is out of stock in ${result.branchName}`,
            code
          };
          onError?.(error);
          toast.error(`Out of stock: ${result.name}`);
          return;
        }
      }

      // Success
      setLastScan(result);
      onScan(result);
      toast.success(`Scanned: ${result.name} - ${result.variantName}`);
      
      // Play scan sound
      try {
        const audio = new Audio('data:audio/wav;base64,UklGRl9vT19XQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YU');
        audio.volume = 0.3;
        audio.play().catch(() => {});
      } catch (e) {
        // Ignore audio errors
      }
    } catch (err) {
      console.error('Barcode scan error:', err);
      const error: BarcodeError = {
        type: 'no_permission',
        message: 'An error occurred while processing the scan',
        code
      };
      onError?.(error);
      toast.error('Scan error');
    } finally {
      setIsScanning(false);
      barcodeBuffer.current = '';
    }
  }, [store, onScan, onError]);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // Ignore if typing in input/textarea
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
      return;
    }

    const currentTime = Date.now();
    
    // Reset buffer if too much time has passed
    if (currentTime - lastKeyTime.current > debounceMs) {
      barcodeBuffer.current = '';
    }
    lastKeyTime.current = currentTime;

    // Handle Enter key - complete scan
    if (e.key === 'Enter') {
      if (barcodeBuffer.current.length > 0) {
        handleScan(barcodeBuffer.current);
        barcodeBuffer.current = '';
      }
    } 
    // Handle regular character keys
    else if (e.key.length === 1) {
      barcodeBuffer.current += e.key;
    }
     
  }, [handleScan, debounceMs]);

  // Manual scan function (e.g., for button clicks)
  const scanCode = useCallback((code: string) => {
    handleScan(code);
  }, [handleScan]);

  // Clear last scan
  const clearLastScan = useCallback(() => {
    setLastScan(null);
  }, []);

  return {
    /** Whether a scan is currently in progress */
    isScanning,
    /** Last successful scan result */
    lastScan,
    /** Reference to input field for auto-focus */
    inputRef,
    /** Keyboard event handler - attach to window or component */
    handleKeyDown,
    /** Manually trigger a scan */
    scanCode,
    /** Clear the last scan result */
    clearLastScan,
    /** Current barcode buffer (for debugging) */
    buffer: barcodeBuffer.current
  };
};
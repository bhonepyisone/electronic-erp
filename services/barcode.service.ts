import type { Product, ProductVariant } from '../types';

/**
 * Universal Barcode Scanning Service
 * 
 * Handles all barcode-related operations across the system:
 * - Product lookup by barcode/SKU
 * - Stock validation
 * - Branch-aware filtering
 * - Standardized return format
 */

export interface BarcodeScanResult {
  productId: string;
  name: string;
  sku: string;
  barcode: string;
  variantId: string;
  variantName: string;
  price: number;
  costPrice: number;
  stockByBranch: Record<string, number>;
  quantity: number;
  branchId: string;
  branchName: string;
  product: Product;
  variant: ProductVariant;
  /** Product categories/types - from settings if enabled */
  enableProductTypeField: boolean;  // Determines which field controls availability: 'Product.type' or 'Category types (Type A, Type B, Type C)'
  enableProductConditionField: boolean;  // Determines which field controls availability: 'Product.condition' or 'Category conditions (New, Used, Refurbished)'
  enableProductSalesTypeField: boolean;  // Determines which field controls availability: 'Product.salesType' or 'Category sales types (Retail, Wholesale, Both)'
  enableProductMarketplaceTargetsField: boolean;  // Determines which field controls availability: 'Product.marketplaceTargets' or 'Category marketplace targets'
}

export interface BarcodeServiceConfig {
  enableNegativeStock: boolean;
  currentBranchId: string;
  branches: Array<{ id: string; name: string }>;
  products: Product[];
  appSettings: any;
}

/**
 * Main barcode service class
 */
export class BarcodeService {
  private static cache: Map<string, BarcodeScanResult> = new Map();
  private static lastScanTime: number = 0;
  private static readonly SCAN_DEBOUNCE_MS = 300;

  /**
   * Lookup product by barcode or SKU
   * @param code - Barcode or SKU to search for
   * @param config - Configuration object with system state
   * @returns BarcodeScanResult or null if not found
   */
  static lookupProduct(code: string, config: BarcodeServiceConfig): BarcodeScanResult | null {
    // Debounce rapid scans
    const now = Date.now();
    if (now - this.lastScanTime < this.SCAN_DEBOUNCE_MS) {
      return null;
    }
    this.lastScanTime = now;

    // Normalize input
    const normalizedCode = code.trim().toLowerCase();
    if (!normalizedCode) return null;

    // Check cache first
    const cached = this.cache.get(normalizedCode);
    if (cached) {
      return cached;
    }

    // Search all products and variants
    for (const product of config.products) {
      for (const variant of product.variants) {
        const matches = 
          (variant.barcode && variant.barcode.toLowerCase() === normalizedCode) ||
          (variant.sku && variant.sku.toLowerCase() === normalizedCode);

        if (matches) {
          const branchStock = variant.branchStock || {};
          const currentBranchStock = branchStock[config.currentBranchId] ?? 0;
          
          // Validate stock (unless negative stock is enabled)
          if (!config.enableNegativeStock && currentBranchStock <= 0) {
            // Product exists but no stock in current branch
            const result = {
              productId: product.id,
              name: product.name,
              sku: variant.sku || '',
              barcode: variant.barcode || '',
              variantId: variant.id,
              variantName: variant.name,
              price: variant.salePrice,
              costPrice: variant.costPrice,
              stockByBranch: branchStock,
              quantity: currentBranchStock,
              branchId: config.currentBranchId,
              branchName: config.branches.find(b => b.id === config.currentBranchId)?.name || 'Unknown',
              product,
              variant,
              enableProductTypeField: config.appSettings?.productTypeField?.enabled || false,
              enableProductConditionField: config.appSettings?.productConditionField?.enabled || false,
              enableProductSalesTypeField: config.appSettings?.productSalesTypeField?.enabled || false,
              enableProductMarketplaceTargetsField: config.appSettings?.productMarketplaceTargetsField?.enabled || false,
              outOfStock: true
            };
            
            this.cache.set(normalizedCode, result);
            return result;
          }

          // Product found with valid stock
          const result: BarcodeScanResult = {
            productId: product.id,
            name: product.name,
            sku: variant.sku || '',
            barcode: variant.barcode || '',
            variantId: variant.id,
            variantName: variant.name,
            price: variant.salePrice,
            costPrice: variant.costPrice,
            stockByBranch: branchStock,
            quantity: currentBranchStock,
            branchId: config.currentBranchId,
            branchName: config.branches.find(b => b.id === config.currentBranchId)?.name || 'Unknown',
            product,
            variant,
            enableProductTypeField: config.appSettings?.productTypeField?.enabled || false,
            enableProductConditionField: config.appSettings?.productConditionField?.enabled || false,
            enableProductSalesTypeField: config.appSettings?.productSalesTypeField?.enabled || false,
            enableProductMarketplaceTargetsField: config.appSettings?.productMarketplaceTargetsField?.enabled || false
          };

          this.cache.set(normalizedCode, result);
          return result;
        }
      }
    }

    // Not found
    return null;
  }

  /**
   * Check if a product can be sold in current branch
   * @param result - Barcode scan result
   * @param config - Configuration object
   * @returns boolean indicating if product is available for sale
   */
  static canSellProduct(result: BarcodeScanResult, config: BarcodeServiceConfig): boolean {
    // Product must be active
    if (result.product.live === false) return false;
    if (result.product.productStatus === 'Service') return false;
    
    // Must have stock (unless negative stock is enabled)
    if (!config.enableNegativeStock && result.quantity <= 0) return false;

    return true;
  }

  /**
   * Get all variants with matching barcode/SKU (for conflict detection)
   * @param code - Barcode or SKU to search for
   * @param products - Product list
   * @returns Array of matching variants
   */
  static findMatchingVariants(code: string, products: Product[]): Array<{ product: Product; variant: ProductVariant }> {
    const normalizedCode = code.trim().toLowerCase();
    const matches: Array<{ product: Product; variant: ProductVariant }> = [];

    for (const product of products) {
      for (const variant of product.variants) {
        const matchesBarcode = variant.barcode && variant.barcode.toLowerCase() === normalizedCode;
        const matchesSku = variant.sku && variant.sku.toLowerCase() === normalizedCode;
        
        if (matchesBarcode || matchesSku) {
          matches.push({ product, variant });
        }
      }
    }

    return matches;
  }

  /**
   * Clear cache
   */
  static clearCache(): void {
    this.cache.clear();
  }

  /**
   * Check if a barcode/SKU is already used
   * @param code - Barcode or SKU to check
   * @param products - Product list
   * @param excludeVariantId - Optional variant ID to exclude from check (for updates)
   * @returns boolean indicating if code is already in use
   */
  static isCodeUsed(code: string, products: Product[], excludeVariantId?: string): boolean {
    const normalizedCode = code.trim().toLowerCase();
    
    for (const product of products) {
      for (const variant of product.variants) {
        if (variant.id === excludeVariantId) continue;
        
        const matchesBarcode = variant.barcode && variant.barcode.toLowerCase() === normalizedCode;
        const matchesSku = variant.sku && variant.sku.toLowerCase() === normalizedCode;
        
        if (matchesBarcode || matchesSku) {
          return true;
        }
      }
    }
    
    return false;
  }
}

/**
 * Hook version for React components
 */
export const useBarcodeService = () => {
  return {
    lookupProduct: BarcodeService.lookupProduct,
    canSellProduct: BarcodeService.canSellProduct,
    findMatchingVariants: BarcodeService.findMatchingVariants,
    isCodeUsed: BarcodeService.isCodeUsed,
    clearCache: BarcodeService.clearCache
  };
};
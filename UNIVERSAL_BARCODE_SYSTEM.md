# Universal Barcode Scanning System

## Overview

This system provides a unified, reusable barcode scanning solution across all components in the ERP system: Point of Sale (POS), Return Processing, and Inventory Management.

## Key Features

- ✅ **Universal Hook**: Single `useBarcodeScanner` hook for all components
- ✅ **Reusable Service**: Centralized `BarcodeService` with consistent lookup logic
- ✅ **Multi-Branch Support**: Automatically filters by current branch
- ✅ **Performance Optimized**: 
  - Input debounce (300ms)
  - In-memory caching
  - Branch-aware queries
  - Stock validation
- ✅ **Error Handling**: 
  - "Not found"
  - "Out of stock" 
  - "Not active"
  - "Permission denied"
- ✅ **AI/Analysis Ready**: Integration with history and logging
- ✅ **Real-time Feedback**: Toast notifications, scan sound

## Components Architecture

### 1. Core Service (`barcode.service.ts`)
Handles product lookup logic, validation, and business rules.

#### Key Functions:
- `lookupProduct(code: string, config: BarcodeServiceConfig)`
- `canSellProduct(result: BarcodeScanResult, config: BarcodeServiceConfig)`
- `findMatchingVariants(code: string, products: Product[])`
- `isCodeUsed(code: string, products: Product[], excludeVariantId?: string)`

### 2. Hook (`useBarcodeScanner.ts`)
Manages keyboard-based scanning input and component interaction.

#### Props:
```tsx
{
  onScan: (result: BarcodeScanResult) => void,
  onError?: (error: BarcodeError) => void,
  autoFocus?: boolean = true,
  debounceMs?: number = 300
}
```

#### Returns:
```tsx
{
  isScanning: boolean,
  lastScan: BarcodeScanResult | null,
  inputRef: Ref<HTMLInputElement>,
  handleKeyDown: (e: KeyboardEvent) => void,
  scanCode: (code: string) => void,
  clearLastScan: () => void,
  buffer: string
}
```

## Barcode Scan Result Type

```tsx
interface BarcodeScanResult {
  productId: string,
  name: string,  // Product name
  sku: string,   // SKU or '' if not set
  barcode: string, 
  variantId: string,
  variantName: string,
  price: number,
  costPrice: number,
  stockByBranch: Record<string, number>,  // stock for ALL branches
  quantity: number,  // quantity for current branch
  branchId: string,  // Current branch id
  branchName: string, 
  product: Product,  // Original Product object
  variant: ProductVariant // Original variant
  // Legacy schema fields for downward compatibility... 
  ProductTypeField: boolean, 
  ProductConditionField: boolean, 
  ProductSalesTypeField: boolean, 
  ProductMarketplaceTargetsField: boolean
}
```

## Usage Examples

### 1. POS Component (Make Sale)

```tsx
import { useBarcodeScanner } from '../hooks/useBarcodeScanner';

const POS = ({ store }) => {
  const { addToCart } = store;
  
  const { 
    isScanning, 
    lastScan, 
    handleKeyDown 
  } = useBarcodeScanner({
    onScan: (result) => {
      // Add to cart
      addToCart(result.variant, result.name);
    },
    onError: (error) => {
      if (error.type === 'out_of_stock') {
        toast.error(`Out of stock: ${error.message}`);
      }
    }
  });

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  // ... rest of component
};
```

### 2. Return Sale Component

```tsx
import { useBarcodeScanner } from '../hooks/useBarcodeScanner';

const ReturnSale = ({ store }) => {
  const [selectedSale, setSelectedSale] = useState(null);
  const [returnCart, setReturnCart] = useState([]);

  const { handleKeyDown } = useBarcodeScanner({
    onScan: (result) => {
      // Validate against original sale
      const originalItem = selectedSale.items.find(
        item => item.id === result.variantId
      );
      
      if (!originalItem) {
        toast.error('Item not in original sale');
        return;
      }

      // Add to return cart
      setReturnCart(prev => [...prev, {
        ...result.variant,
        cartQuantity: 1,
        productName: result.name
      }]);
    }
  });

  // ... rest of component
};
```

### 3. Inventory Adjustment

```tsx
import { useBarcodeScanner } from '../hooks/useBarcodeScanner';

const BatchStockModal = ({ products, store }) => {
  const [adjustments, setAdjustments] = useState({});
  const [mode, setMode] = useState<'add' | 'remove'>('add');

  const { handleKeyDown } = useBarcodeScanner({
    onScan: (result) => {
      if (mode === 'remove') {
        // Validate stock before removing
        const branchStock = result.stockByBranch[store.currentBranchId] || 0;
        const currentRemoval = adjustments[result.variantId] || 0;
        
        if (branchStock < (currentRemoval + 1)) {
          toast.error('Insufficient stock');
          return;
        }
        
        setAdjustments(prev => ({
          ...prev,
          [result.variantId]: currentRemoval + 1
        }));
      }
    }
  });

  // ... rest of component
};
```

## Barcode Data Model

### Storage Location
- **Field**: `ProductVariant.barcode`
- **Type**: `string`
- **Scope**: Per variant (not per product)
- **Uniqueness**: System enforces unique barcodes across all variants

### Supported Formats
- EAN-13
- Code128
- Code39
- UPC
- QR Codes (as string)
- Custom formats

### Search Logic
1. Normalize input (trim, lowercase)
2. Check `variant.barcode` first
3. Fallback to `variant.sku`
4. Exact match only (case-insensitive)

## Multi-Branch Rules

### Lookup
- **Global**: Barcode lookup searches all branches
- **Filter**: Results filtered by current branch stock

### Stock Operations
- **Branch-Specific**: All stock changes affect only the selected branch
- **Validation**: Check stock in current branch before allowing operations

### Example
```tsx
// Product A has:
// - Branch Main: 10 units
// - Branch East: 5 units

// User in "Main" branch scans barcode:
// - Product found globally
// - Stock shown: 10 units (Main branch)
// - Can add to cart (if > 0)
// - Stock deduction affects only "Main" branch
```

## Error Handling

### Error Types
```tsx
type BarcodeError = {
  type: 'not_found' | 'out_of_stock' | 'not_active' | 'no_permission' | 'branch_mismatch',
  message: string,
  code: string
}
```

### Default Messages
- `not_found`: "Product with barcode/SKU '{code}' not found"
- `out_of_stock`: "Product '{name}' is out of stock in {branchName}"
- `not_active`: "Product '{name}' is not active or is a service item"
- `no_permission`: "An error occurred while processing the scan"
- `branch_mismatch`: (Not currently used)

## Performance Optimizations

### 1. Debounce
- **Default**: 300ms
- **Purpose**: Prevent partial scans from triggering lookup
- **Configurable**: Pass `debounceMs` prop

### 2. Caching
- **Scope**: In-memory Map per session
- **Key**: Normalized barcode/SKU
- **Invalidation**: Manual via `BarcodeService.clearCache()`

### 3. Branch-Aware Queries
- **Filter**: Only return results for current branch
- **Stock**: Pre-filtered by branch stock levels

## History & Logging Integration

### Automatic Logging
Every barcode-based action should write to:
1. **History**: 
   - `Sale item added`
   - `Item returned` 
   - `Inventory adjusted`
2. **System Logs**:
   - `Barcode lookup failure`
   - `Duplicate barcode detected`
   - `Invalid scan format`

### Example Integration
```tsx
const { handleKeyDown } = useBarcodeScanner({
  onScan: (result) => {
    // Add to cart
    addToCart(result.variant, result.name);
    
    // Log to history
    createHistoryLog({
      entityType: 'Product',
      entityId: result.productId,
      action: 'SaleItemAdded',
      changes: {
        variantId: result.variantId,
        quantity: 1,
        branchId: result.branchId
      },
      performedBy: currentUser.id,
      source: 'BarcodeScan'
    });
  }
});
```

## Test Cases

✅ **Passing Tests**:
1. Scan same item 5 times → qty increases correctly
2. Scan item with zero stock → blocked with error
3. Return more than sold → blocked with validation
4. Scan unknown barcode → handled with "Not Found" error
5. Switch branch → stock reflects correctly for current branch
6. Rapid scans (within 300ms) → debounced, only last scan processed
7. Scan in different components → consistent behavior
8. Multiple variants with same product → correct variant selected

## Migration Guide

### Old Code (Manual Buffer)
```tsx
const barcodeBuffer = useRef('');
const lastKeyTime = useRef(0);

useEffect(() => {
  const handleKeyDown = (e) => {
    // Manual buffer logic...
  };
  window.addEventListener('keydown', handleKeyDown);
  return () => window.removeEventListener('keydown', handleKeyDown);
}, []);
```

### New Code (Universal Hook)
```tsx
const { handleKeyDown } = useBarcodeScanner({
  onScan: (result) => {
    // Handle result
  },
  onError: (error) => {
    // Handle error
  }
});

useEffect(() => {
  window.addEventListener('keydown', handleKeyDown);
  return () => window.removeEventListener('keydown', handleKeyDown);
}, [handleKeyDown]);
```

## Future Enhancements

### Planned Features
- [ ] Camera-based scanning (QR codes)
- [ ] Bluetooth scanner support
- [ ] Custom barcode formats
- [ ] Bulk scanning mode
- [ ] Scan history tracking
- [ ] Duplicate detection alerts

### AI Integration
- [ ] Predictive restocking based on scan patterns
- [ ] Anomaly detection (unusual scan frequency)
- [ ] Smart product suggestions
- [ ] Automated inventory reconciliation

## Troubleshooting

### Common Issues

1. **Scanner not detected**
   - Ensure focus is not in input field
   - Check keyboard layout settings
   - Verify scanner sends Enter key

2. **Wrong product found**
   - Check for duplicate barcodes
   - Verify barcode/SKU uniqueness
   - Clear cache: `BarcodeService.clearCache()`

3. **Stock not updating**
   - Confirm correct branch is selected
   - Check negative stock settings
   - Verify permissions

4. **Performance issues**
   - Reduce debounce time
   - Clear cache periodically
   - Limit product list size

## Support

For issues or feature requests, please:
1. Check this documentation
2. Review test cases
3. Open a GitHub issue with:
   - Component name
   - Error message
   - Barcode format
   - Branch settings
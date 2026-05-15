type ImportColumnSection =
  | 'Product Identity'
  | 'Product Marketing'
  | 'Product Flags'
  | 'Variant Identity'
  | 'Item Tracking'
  | 'Device Profile'
  | 'QC & Inventory'
  | 'Pricing'
  | 'Variant Marketing';

export type ProductImportTemplateColumn = {
  key: string;
  label: string;
  section: ImportColumnSection;
  required?: boolean;
  width?: number;
  hint: string;
  example?: string;
  validation?: {
    type: 'list';
    values: string[];
    allowBlank?: boolean;
  };
};

const yesNo = ['yes', 'no'];
const productStatuses = ['Ready', 'Service'];
const conditions = ['New', 'Used'];
const salesTypes = ['Retail', 'Wholesale', 'Both'];
const testStatuses = ['pending', 'pass', 'fail'];

export const PRODUCT_IMPORT_TEMPLATE_COLUMNS: ProductImportTemplateColumn[] = [
  { key: 'productId', label: 'Product ID', section: 'Product Identity', width: 18, hint: 'Optional stable ID. Leave blank for auto-generated IDs.', example: 'P-LEN-T14-G5' },
  { key: 'productName', label: 'Product Name', section: 'Product Identity', required: true, width: 24, hint: 'Main product name shown in inventory.', example: 'Lenovo ThinkPad T14 Gen 5' },
  { key: 'brand', label: 'Brand', section: 'Product Identity', width: 16, hint: 'Brand or manufacturer.', example: 'Lenovo' },
  { key: 'model', label: 'Model', section: 'Product Identity', width: 18, hint: 'Model code or family.', example: 'T14 Gen 5' },
  { key: 'category', label: 'Category', section: 'Product Identity', width: 16, hint: 'Inventory category such as Laptop, Component, Accessory, System, or AOC.', example: 'System' },
  { key: 'supplier', label: 'Supplier', section: 'Product Identity', width: 18, hint: 'Supplier or source.', example: 'Main Warehouse' },
  { key: 'date', label: 'Intake Date', section: 'Product Identity', width: 14, hint: 'Use YYYY-MM-DD format.', example: '2026-03-25' },
  { key: 'customerId', label: 'Customer ID', section: 'Product Identity', width: 16, hint: 'Optional source customer reference for intake jobs.', example: 'CUS-1001' },
  { key: 'description', label: 'Description', section: 'Product Identity', width: 32, hint: 'Longer product description.', example: '14-inch business laptop with Intel Ultra processor.' },
  { key: 'specs', label: 'Specs', section: 'Product Identity', width: 28, hint: 'Compact summarized specs.', example: 'Intel Ultra 7, 16GB RAM, 512GB SSD' },
  { key: 'remark', label: 'Remark', section: 'Product Identity', width: 24, hint: 'Internal product remark.', example: 'Priority listing candidate' },
  { key: 'images', label: 'Images', section: 'Product Identity', width: 28, hint: 'Separate multiple image URLs with semicolons.', example: 'https://img1.example.com;https://img2.example.com' },

  { key: 'salesType', label: 'Sales Type', section: 'Product Marketing', width: 16, hint: 'Retail / Wholesale / Both.', example: 'Both', validation: { type: 'list', values: salesTypes } },
  { key: 'condition', label: 'Condition', section: 'Product Marketing', width: 14, hint: 'Overall product condition.', example: 'Used', validation: { type: 'list', values: conditions } },
  { key: 'marketplaceTargets', label: 'Marketplace Targets', section: 'Product Marketing', width: 24, hint: 'Separate multiple channels with semicolons or commas.', example: 'Shopee;Lazada;Facebook' },
  { key: 'marketingTitle', label: 'Marketing Title', section: 'Product Marketing', width: 24, hint: 'Public-facing title for product marketing.', example: 'Reliable ThinkPad for Office & School' },
  { key: 'marketingDescription', label: 'Marketing Description', section: 'Product Marketing', width: 36, hint: 'Product-level marketing description.', example: 'Strong daily-use laptop with premium keyboard and long battery life.' },
  { key: 'marketingTags', label: 'Marketing Tags', section: 'Product Marketing', width: 26, hint: 'Separate tags with semicolons.', example: 'business laptop;ultrabook;office' },
  { key: 'socialMediaCaption', label: 'Social Caption', section: 'Product Marketing', width: 32, hint: 'Optional product-level social caption.', example: 'Fresh stock just arrived. DM for best price.' },

  { key: 'productStatus', label: 'Product Status', section: 'Product Flags', width: 14, hint: 'Ready or Service.', example: 'Ready', validation: { type: 'list', values: productStatuses } },
  { key: 'live', label: 'Live', section: 'Product Flags', width: 10, hint: 'Use yes/no to control public store status.', example: 'no', validation: { type: 'list', values: yesNo } },
  { key: 'archived', label: 'Archived', section: 'Product Flags', width: 10, hint: 'Use yes/no for archived products.', example: 'no', validation: { type: 'list', values: yesNo } },
  { key: 'batteryCondition', label: 'Battery Condition', section: 'Product Flags', width: 18, hint: 'Product-level battery note if needed.', example: '85%' },
  { key: 'canUpgradeRAM', label: 'RAM Upgradeable', section: 'Product Flags', width: 16, hint: 'Use yes/no.', example: 'yes', validation: { type: 'list', values: yesNo } },
  { key: 'canUpgradeSSD', label: 'SSD Upgradeable', section: 'Product Flags', width: 16, hint: 'Use yes/no.', example: 'yes', validation: { type: 'list', values: yesNo } },

  { key: 'variantId', label: 'Variant ID', section: 'Variant Identity', required: true, width: 18, hint: 'Required row key for grouping variant rows.', example: 'V-LEN-T14-G5-16-512' },
  { key: 'variantName', label: 'Variant Name', section: 'Variant Identity', width: 20, hint: 'Variant label shown in inventory.', example: '16GB / 512GB' },
  { key: 'sku', label: 'SKU', section: 'Variant Identity', width: 18, hint: 'Optional SKU code.', example: 'LEN-T14G5-16-512' },
  { key: 'batchNumber', label: 'Batch Number', section: 'Variant Identity', width: 18, hint: 'Optional batch reference.', example: 'BATCH-202603' },
  { key: 'expiryDate', label: 'Expiry Date', section: 'Variant Identity', width: 14, hint: 'Optional expiry date text.', example: '2027-03-25' },
  { key: 'warranty', label: 'Warranty', section: 'Variant Identity', width: 16, hint: 'Warranty text shown on product.', example: '30 Days' },
  { key: 'notes', label: 'Variant Notes', section: 'Variant Identity', width: 28, hint: 'Internal notes for the variant.', example: 'Minor lid wear, fully tested' },

  { key: 'barcode', label: 'Barcode', section: 'Item Tracking', width: 18, hint: 'Scannable barcode for this individual item. Unique per unit.', example: '8851204500012' },
  { key: 'serialNumber', label: 'Serial Number', section: 'Item Tracking', width: 18, hint: 'If provided, import treats the row as a single tracked unit.', example: 'PF-ABC12345' },
  { key: 'rfidTag', label: 'RFID Tag', section: 'Item Tracking', width: 18, hint: 'Optional RFID identifier for this individual item.', example: 'RFID-000234' },

  { key: 'processor', label: 'Processor', section: 'Device Profile', width: 22, hint: 'CPU model.', example: 'Intel Core Ultra 7 155U' },
  { key: 'cores', label: 'CPU Cores', section: 'Device Profile', width: 12, hint: 'Numeric core count.', example: '12' },
  { key: 'ramSlot1', label: 'RAM Slot 1', section: 'Device Profile', width: 14, hint: 'Installed RAM in slot 1.', example: '8GB DDR5' },
  { key: 'ramSlot2', label: 'RAM Slot 2', section: 'Device Profile', width: 14, hint: 'Installed RAM in slot 2.', example: '8GB DDR5' },
  { key: 'ramSlot3', label: 'RAM Slot 3', section: 'Device Profile', width: 14, hint: 'Installed RAM in slot 3 if any.', example: '' },
  { key: 'ramSlot4', label: 'RAM Slot 4', section: 'Device Profile', width: 14, hint: 'Installed RAM in slot 4 if any.', example: '' },
  { key: 'storage', label: 'Storage', section: 'Device Profile', width: 18, hint: 'Primary storage config.', example: '512GB NVMe SSD' },
  { key: 'storageUpgrade', label: 'Storage Upgradeable', section: 'Device Profile', width: 18, hint: 'Use yes/no.', example: 'yes', validation: { type: 'list', values: yesNo } },
  { key: 'graphicsGpu', label: 'Graphics / GPU', section: 'Device Profile', width: 20, hint: 'GPU or graphics model.', example: 'Intel Graphics' },
  { key: 'resolution', label: 'Resolution', section: 'Device Profile', width: 16, hint: 'Display resolution.', example: '1920x1200' },
  { key: 'touchscreen', label: 'Touchscreen', section: 'Device Profile', width: 12, hint: 'Use yes/no.', example: 'no', validation: { type: 'list', values: yesNo } },
  { key: 'webcam', label: 'Webcam', section: 'Device Profile', width: 12, hint: 'Use yes/no.', example: 'yes', validation: { type: 'list', values: yesNo } },
  { key: 'backlitKb', label: 'Backlit Keyboard', section: 'Device Profile', width: 16, hint: 'Use yes/no.', example: 'yes', validation: { type: 'list', values: yesNo } },
  { key: 'fingerprint', label: 'Fingerprint', section: 'Device Profile', width: 12, hint: 'Use yes/no.', example: 'yes', validation: { type: 'list', values: yesNo } },
  { key: 'wifiStandard', label: 'Wi-Fi Standard', section: 'Device Profile', width: 16, hint: 'Wireless standard.', example: 'Wi-Fi 6E' },
  { key: 'portType', label: 'Port Types', section: 'Device Profile', width: 22, hint: 'Major port configuration.', example: 'USB-C, USB-A, HDMI' },
  { key: 'simNetwork', label: 'SIM / Network', section: 'Device Profile', width: 18, hint: 'Optional cellular/network detail.', example: '4G LTE' },
  { key: 'batteryHealth', label: 'Battery Health', section: 'Device Profile', width: 14, hint: 'Numeric percentage only.', example: '91' },
  { key: 'batteryCycles', label: 'Battery Cycles', section: 'Device Profile', width: 14, hint: 'Numeric cycle count.', example: '145' },
  { key: 'designCapacity', label: 'Design Capacity', section: 'Device Profile', width: 16, hint: 'Battery design capacity text.', example: '52Wh' },
  { key: 'fullChargeCap', label: 'Full Charge Cap', section: 'Device Profile', width: 16, hint: 'Current full charge capacity.', example: '47Wh' },
  { key: 'os', label: 'Operating System', section: 'Device Profile', width: 18, hint: 'Installed OS.', example: 'Windows 11 Pro' },
  { key: 'bodyAPhoto', label: 'Body A Photo', section: 'Device Profile', width: 22, hint: 'Optional photo URL.', example: 'https://img.example.com/body-a.jpg' },
  { key: 'bodyBPhoto', label: 'Body B Photo', section: 'Device Profile', width: 22, hint: 'Optional photo URL.', example: 'https://img.example.com/body-b.jpg' },
  { key: 'bodyCPhoto', label: 'Body C Photo', section: 'Device Profile', width: 22, hint: 'Optional photo URL.', example: 'https://img.example.com/body-c.jpg' },
  { key: 'bodyDPhoto', label: 'Body D Photo', section: 'Device Profile', width: 22, hint: 'Optional photo URL.', example: 'https://img.example.com/body-d.jpg' },

  { key: 'keyboardTest', label: 'Keyboard Test', section: 'QC & Inventory', width: 14, hint: 'QC result.', example: 'pass', validation: { type: 'list', values: testStatuses } },
  { key: 'displayTest', label: 'Display Test', section: 'QC & Inventory', width: 14, hint: 'QC result.', example: 'pass', validation: { type: 'list', values: testStatuses } },
  { key: 'portsTest', label: 'Ports Test', section: 'QC & Inventory', width: 14, hint: 'QC result.', example: 'pass', validation: { type: 'list', values: testStatuses } },
  { key: 'speakerTest', label: 'Speaker Test', section: 'QC & Inventory', width: 14, hint: 'QC result.', example: 'pass', validation: { type: 'list', values: testStatuses } },
  { key: 'micTest', label: 'Mic Test', section: 'QC & Inventory', width: 14, hint: 'QC result.', example: 'pass', validation: { type: 'list', values: testStatuses } },
  { key: 'cameraTest', label: 'Camera Test', section: 'QC & Inventory', width: 14, hint: 'QC result.', example: 'pass', validation: { type: 'list', values: testStatuses } },
  { key: 'branchId', label: 'Branch ID', section: 'QC & Inventory', width: 18, hint: 'Optional branch ID for this stock row. If used with Quantity, stock is assigned to that branch.', example: 'MAIN' },
  { key: 'branchStock', label: 'Branch Stock JSON', section: 'QC & Inventory', width: 26, hint: 'JSON object mapping branch IDs to quantities.', example: '{"branch-main":2,"branch-2":1}' },
  { key: 'qualityCheckpoints', label: 'Quality Checkpoints JSON', section: 'QC & Inventory', width: 34, hint: 'Optional JSON array of checkpoint objects.', example: '[{"id":"qc1","name":"Keyboard","required":true,"completed":true}]' },
  { key: 'reorderPoint', label: 'Reorder Point', section: 'QC & Inventory', width: 14, hint: 'Numeric reorder threshold.', example: '3' },
  { key: 'safetyStock', label: 'Safety Stock', section: 'QC & Inventory', width: 14, hint: 'Numeric safety stock.', example: '2' },
  { key: 'maxStock', label: 'Max Stock', section: 'QC & Inventory', width: 14, hint: 'Numeric maximum stock.', example: '10' },
  { key: 'leadTimeInDays', label: 'Lead Time (Days)', section: 'QC & Inventory', width: 16, hint: 'Numeric supplier lead time.', example: '7' },
  { key: 'avgDailyUsage', label: 'Avg Daily Usage', section: 'QC & Inventory', width: 16, hint: 'Numeric average daily usage.', example: '1.2' },
  { key: 'jitEnabled', label: 'JIT Enabled', section: 'QC & Inventory', width: 12, hint: 'Use yes/no.', example: 'no', validation: { type: 'list', values: yesNo } },
  { key: 'lastRestockDate', label: 'Last Restock Date', section: 'QC & Inventory', width: 16, hint: 'Use YYYY-MM-DD format.', example: '2026-03-10' },
  { key: 'supplierLeadTime', label: 'Supplier Lead Time', section: 'QC & Inventory', width: 18, hint: 'Numeric supplier lead time field.', example: '5' },

  { key: 'costPrice', label: 'Cost Price', section: 'Pricing', required: true, width: 12, hint: 'Numeric cost price.', example: '540' },
  { key: 'salePrice', label: 'Sale Price', section: 'Pricing', required: true, width: 12, hint: 'Numeric retail price.', example: '699' },
  { key: 'wholesalePrice', label: 'Wholesale Price', section: 'Pricing', width: 14, hint: 'Numeric wholesale price.', example: '650' },
  { key: 'ecommercePrice', label: 'Ecommerce Price', section: 'Pricing', width: 14, hint: 'Optional marketplace price.', example: '719' },
  { key: 'quantity', label: 'Quantity', section: 'Pricing', required: true, width: 10, hint: 'Numeric stock quantity. Forced to 1 when serialNumber is present.', example: '3' },

  { key: 'variantMarketingTitle', label: 'Variant Marketing Title', section: 'Variant Marketing', width: 24, hint: 'Variant-specific marketing title.', example: 'ThinkPad T14 16GB / 512GB' },
  { key: 'variantMarketingDescription', label: 'Variant Marketing Description', section: 'Variant Marketing', width: 36, hint: 'Variant-specific marketing description.', example: 'Smooth multitasking setup with balanced storage and RAM.' },
  { key: 'variantMarketingTags', label: 'Variant Marketing Tags', section: 'Variant Marketing', width: 26, hint: 'Separate tags with semicolons.', example: '16gb ram;512gb ssd;ready stock' },
  { key: 'variantSocialMediaCaption', label: 'Variant Social Caption', section: 'Variant Marketing', width: 32, hint: 'Variant-specific social caption.', example: 'Fast-moving spec. Reserve before it sells out.' },
  { key: 'marketingCover', label: 'Marketing Cover', section: 'Variant Marketing', width: 28, hint: 'Hero/cover image URL for this variant.', example: 'https://img.example.com/cover.jpg' },
  { key: 'marketingPhotos', label: 'Marketing Photos', section: 'Variant Marketing', width: 32, hint: 'Separate multiple image URLs with semicolons (max 6).', example: 'https://img.example.com/photo1.jpg;https://img.example.com/photo2.jpg' }
];

export const PRODUCT_IMPORT_TEMPLATE_HEADERS = PRODUCT_IMPORT_TEMPLATE_COLUMNS.map((column) => column.key);

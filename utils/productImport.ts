import type { Product, ProductVariant, QualityCheckpoint } from '../types';
import { parseCsv } from './csv';
import { PRODUCT_IMPORT_TEMPLATE_COLUMNS } from './productImportTemplate';

export type ProductImportMode = 'products' | 'services';

type ParseOptions = {
  mode?: ProductImportMode;
  defaultCategory?: string;
  validBranchIds?: string[];
  requireExplicitBranchAssignment?: boolean;
};

type ParseResult = {
  products: Product[];
  warnings: string[];
};

const toBool = (value: string | undefined): boolean | undefined => {
  if (value === undefined) return undefined;
  const v = value.trim().toLowerCase();
  if (v === '') return undefined;
  if (v === 'true' || v === '1' || v === 'yes' || v === 'y') return true;
  if (v === 'false' || v === '0' || v === 'no' || v === 'n') return false;
  return undefined;
};

const toNumber = (value: string | undefined): number | undefined => {
  if (value === undefined) return undefined;
  const v = value.trim();
  if (v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

const toDate = (value: string | undefined): Date | undefined => {
  if (!value) return undefined;
  const v = value.trim();
  if (!v) return undefined;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d;
};

const splitList = (value: string | undefined): string[] => {
  if (!value) return [];
  return value
    .split(/[;,]/g)
    .map((s) => s.trim())
    .filter(Boolean);
};

const safeJsonParse = <T>(value: string | undefined): { ok: true; value: T } | { ok: false; error: string } => {
  if (!value) return { ok: false, error: 'empty' };
  const trimmed = value.trim();
  if (!trimmed) return { ok: false, error: 'empty' };
  try {
    return { ok: true, value: JSON.parse(trimmed) as T };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
};

const makeId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

const OFFICIAL_TEMPLATE_LABEL_TO_KEY = new Map(
  PRODUCT_IMPORT_TEMPLATE_COLUMNS.flatMap((column) => [
    [column.key.trim().toLowerCase(), column.key],
    [column.label.trim().toLowerCase(), column.key]
  ])
);

const canonicalizeHeader = (header: string) => {
  const normalized = header.replace(/^\uFEFF/, '').trim();
  return OFFICIAL_TEMPLATE_LABEL_TO_KEY.get(normalized.toLowerCase()) || normalized;
};

const isEnhancedTemplate = (headers: string[]) =>
  headers.includes('productName') && headers.includes('variantId');

const isLegacyTemplate = (headers: string[]) =>
  headers.includes('Name') && headers.includes('SKU');

const normalizeHeader = (h: string) => canonicalizeHeader(h);

const normalizeKeyPart = (value: string | number | undefined | null) => {
  if (value === undefined || value === null) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? value.toFixed(2) : '';
  return value.toString().trim().toLowerCase();
};

const buildProductGroupKey = (product: Product) =>
  [
    product.name,
    product.brand,
    product.model,
    product.category,
    product.specs,
    product.condition,
    product.salesType,
    product.description
  ]
    .map(normalizeKeyPart)
    .join('|');

const buildVariantGroupKey = (variant: ProductVariant) =>
  [
    variant.name,
    variant.costPrice,
    variant.salePrice,
    variant.wholesalePrice,
    variant.ecommercePrice,
    variant.warranty
  ]
    .map(normalizeKeyPart)
    .join('|');

const normalizeImportedSalesType = (value: unknown): Product['salesType'] | undefined => {
  if (value === 'Retail' || value === 'Wholesale' || value === 'Both') {
    return value;
  }

  return undefined;
};

const getDefaultSalesTypeForQuantity = (
  totalQuantity: number,
  currentSalesType?: Product['salesType']
): Product['salesType'] => {
  if (currentSalesType) {
    return currentSalesType;
  }

  return totalQuantity >= 5 ? 'Wholesale' : 'Both';
};

const getProductTotalQuantity = (product: Product) =>
  (product.variants || []).reduce((sum, variant) => sum + (Number(variant.quantity) || 0), 0);

const makeIndividualItem = (
  variantId: string,
  data: {
    barcode?: string;
    serialNumber?: string;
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
    rfidTag?: string;
    batchNumber?: string;
    expiryDate?: string;
    condition?: string;
    notes?: string;
  }
) => {
  const trimmedSerial = data.serialNumber?.trim();
  const trimmedBarcode = data.barcode?.trim();
  const fallbackBarcode = trimmedSerial || variantId;
  const rawBarcode = trimmedBarcode || fallbackBarcode;
  return {
    id: makeId('ITEM'),
    barcode: rawBarcode.trim(),
    serialNumber: trimmedSerial || undefined,
    processor: data.processor || undefined,
    cores: data.cores,
    ramSlot1: data.ramSlot1 || undefined,
    ramSlot2: data.ramSlot2 || undefined,
    ramSlot3: data.ramSlot3 || undefined,
    ramSlot4: data.ramSlot4 || undefined,
    storage: data.storage || undefined,
    storageUpgrade: data.storageUpgrade,
    graphicsGpu: data.graphicsGpu || undefined,
    resolution: data.resolution || undefined,
    touchscreen: data.touchscreen,
    webcam: data.webcam,
    backlitKb: data.backlitKb,
    fingerprint: data.fingerprint,
    wifiStandard: data.wifiStandard || undefined,
    portType: data.portType || undefined,
    simNetwork: data.simNetwork || undefined,
    batteryCondition: data.batteryCondition || undefined,
    batteryHealth: data.batteryHealth,
    batteryCycles: data.batteryCycles,
    designCapacity: data.designCapacity || undefined,
    fullChargeCap: data.fullChargeCap || undefined,
    os: data.os || undefined,
    keyboardTest: data.keyboardTest || undefined,
    displayTest: data.displayTest || undefined,
    portsTest: data.portsTest || undefined,
    speakerTest: data.speakerTest || undefined,
    micTest: data.micTest || undefined,
    cameraTest: data.cameraTest || undefined,
    bodyAPhoto: data.bodyAPhoto || undefined,
    bodyBPhoto: data.bodyBPhoto || undefined,
    bodyCPhoto: data.bodyCPhoto || undefined,
    bodyDPhoto: data.bodyDPhoto || undefined,
    warranty: data.warranty || undefined,
    rfidTag: data.rfidTag || undefined,
    batchNumber: data.batchNumber || undefined,
    expiryDate: data.expiryDate || undefined,
    condition: data.condition || undefined,
    notes: data.notes || undefined,
    sold: false
  };
};

const mergeIndividualItems = (
  existing: ProductVariant,
  incoming: ProductVariant,
  warnings: string[],
  context: string
) => {
  if (!incoming.individualItems || incoming.individualItems.length === 0) return;

  existing.trackSerials = true;
  const existingItems = existing.individualItems ? [...existing.individualItems] : [];
  const seen = new Set(existingItems.map((item) => item.barcode || item.id));

  for (const item of incoming.individualItems) {
    const key = item.barcode || item.id;
    if (seen.has(key)) {
      warnings.push(`${context}: duplicate item barcode "${key}" ignored.`);
      continue;
    }
    existingItems.push(item);
    seen.add(key);
  }

  existing.individualItems = existingItems;
  existing.availableItems = existingItems.filter((i) => !i.sold).map((i) => i.id);
  existing.soldItems = existingItems.filter((i) => i.sold).map((i) => i.id);
};

const mergeBranchStock = (
  target: Record<string, number> | undefined,
  incoming: Record<string, number> | undefined
) => {
  if (!target && !incoming) return undefined;
  const merged: Record<string, number> = { ...(target || {}) };
  if (incoming) {
    Object.entries(incoming).forEach(([branch, qty]) => {
      const safeQty = Number.isFinite(qty) ? qty : 0;
      merged[branch] = (merged[branch] ?? 0) + safeQty;
    });
  }
  return merged;
};

const mergeSkuBarcodeSerial = (
  existing: ProductVariant,
  incoming: ProductVariant,
  warnings: string[],
  context: string
) => {
  if (incoming.serialNumber) {
    existing.trackSerials = true;
  }
  if (existing.sku && incoming.sku && existing.sku !== incoming.sku) {
    warnings.push(`${context}: conflicting SKU "${existing.sku}" vs "${incoming.sku}" (kept first).`);
  }
  if (!existing.sku && incoming.sku) existing.sku = incoming.sku;

  if (existing.barcode && incoming.barcode && existing.barcode !== incoming.barcode) {
    warnings.push(`${context}: conflicting barcode "${existing.barcode}" vs "${incoming.barcode}" (kept first).`);
  }
  if (!existing.barcode && incoming.barcode) existing.barcode = incoming.barcode;

  if (incoming.serialNumber) {
    if (existing.serialNumber && existing.serialNumber !== incoming.serialNumber) {
      warnings.push(`${context}: conflicting serial "${existing.serialNumber}" vs "${incoming.serialNumber}" (stored per item).`);
    }
    existing.serialNumber = existing.serialNumber || undefined;
  } else {
    if (existing.serialNumber && incoming.serialNumber && existing.serialNumber !== incoming.serialNumber) {
      warnings.push(`${context}: conflicting serial "${existing.serialNumber}" vs "${incoming.serialNumber}" (kept first).`);
    }
    if (!existing.serialNumber && incoming.serialNumber) existing.serialNumber = incoming.serialNumber;
  }
};

const groupBulkImportedProducts = (products: Product[], warnings: string[]) => {
  const grouped = new Map<string, Product>();
  const variantKeyMaps = new Map<string, Map<string, number>>();

  products.forEach((product) => {
    const productKey = buildProductGroupKey(product);
    let target = grouped.get(productKey);
    if (!target) {
      target = { ...product, variants: [] };
      grouped.set(productKey, target);
      variantKeyMaps.set(productKey, new Map());
    } else {
      if (!target.specs && product.specs) target.specs = product.specs;
      if (!target.description && product.description) target.description = product.description;
      if ((target.images?.length ?? 0) === 0 && (product.images?.length ?? 0) > 0) {
        target.images = product.images;
      }
    }

    const variantKeyMap = variantKeyMaps.get(productKey)!;
    product.variants.forEach((variant) => {
      const variantKey = buildVariantGroupKey(variant);
      const existingIndex = variantKeyMap.get(variantKey);
      if (existingIndex === undefined) {
        target!.variants.push({ ...variant });
        variantKeyMap.set(variantKey, target!.variants.length - 1);
        return;
      }

      const existing = target!.variants[existingIndex];
      existing.quantity = (existing.quantity || 0) + (variant.quantity || 0);
      existing.qty = (existing.qty || 0) + (variant.qty || 0);
      existing.branchStock = mergeBranchStock(existing.branchStock, variant.branchStock);
      mergeSkuBarcodeSerial(
        existing,
        variant,
        warnings,
        `Grouping "${target!.name}" / "${existing.name}"`
      );
      mergeIndividualItems(
        existing,
        variant,
        warnings,
        `Grouping "${target!.name}" / "${existing.name}"`
      );
      if (existing.trackSerials && existing.individualItems?.length) {
        if (existing.quantity < existing.individualItems.length) {
          existing.quantity = existing.individualItems.length;
        } else if (existing.quantity > existing.individualItems.length) {
          warnings.push(`Grouping "${target!.name}" / "${existing.name}": quantity exceeds serial count (${existing.quantity} vs ${existing.individualItems.length}).`);
        }
        if ((existing.qty ?? 0) < existing.individualItems.length) {
          existing.qty = existing.individualItems.length;
        }
      }
    });
  });

  return Array.from(grouped.values());
};

const mapRowToRecord = (headers: string[], row: string[]) => {
  const record: Record<string, string> = {};
  headers.forEach((h, idx) => {
    record[h] = (row[idx] ?? '').trim();
  });
  return record;
};

const findHeaderRowIndex = (table: string[][]) =>
  table.findIndex((row) => {
    const headers = row.map(normalizeHeader);
    return isEnhancedTemplate(headers) || isLegacyTemplate(headers);
  });

export function parseProductsFromImportTable(
  table: string[][],
  options: ParseOptions = {}
): ParseResult {
  const warnings: string[] = [];
  if (table.length < 2) {
    return { products: [], warnings: ['Import file is empty (no data rows).'] };
  }

  const headerRowIndex = findHeaderRowIndex(table);
  if (headerRowIndex === -1) {
    return {
      products: [],
      warnings: [
        'Unrecognized import headers. Expected either the official product template (productName/variantId) or the legacy service template (Name/SKU).'
      ]
    };
  }

  const normalizedTable = table
    .slice(headerRowIndex)
    .map((row) => row.map((cell) => cell ?? ''))
    .filter((row, index) => index === 0 || row.some((cell) => cell.trim() !== ''));

  const headers = normalizedTable[0].map(normalizeHeader);
  const mode = options.mode ?? 'products';
  const validBranchIds = new Set((options.validBranchIds || []).map((branchId) => branchId.trim()).filter(Boolean));
  const requireExplicitBranchAssignment = options.requireExplicitBranchAssignment === true;

  if (isEnhancedTemplate(headers)) {
    const productsById = new Map<string, Product>();

    for (let rowIndex = 1; rowIndex < normalizedTable.length; rowIndex++) {
      const row = normalizedTable[rowIndex];
      if (!row || row.every((c) => !c || c.trim() === '')) continue;
      const data = mapRowToRecord(headers, row);

      const productId = data.productId?.trim() || makeId('P');
      const productName = data.productName?.trim();
      if (!productName) {
        warnings.push(`Row ${rowIndex + 1}: missing productName; skipped.`);
        continue;
      }

      let product = productsById.get(productId);
      if (!product) {
        const marketingTags = splitList(data.marketingTags);
        const marketingContent =
          data.marketingTitle || data.marketingDescription || marketingTags.length || data.socialMediaCaption
            ? {
                title: data.marketingTitle || undefined,
                description: data.marketingDescription || undefined,
                tags: marketingTags.length ? marketingTags : undefined,
                socialMediaPost: data.socialMediaCaption || undefined
              }
            : undefined;

        product = {
          id: productId,
          name: productName,
          brand: data.brand || '',
          model: data.model || '',
          category: data.category || options.defaultCategory || 'General',
          supplier: data.supplier || '',
          date: data.date || undefined,
          customerId: data.customerId || undefined,
          description: data.description || '',
          specs: data.specs || undefined,
          remark: data.remark || undefined,
          images: splitList(data.images),
          variants: [],
          marketingContent,
          salesType: normalizeImportedSalesType(data.salesType),
          marketplaceTargets: splitList(data.marketplaceTargets),
          condition: (data.condition as any) || 'Used',
          productStatus: (data.productStatus as any) || (mode === 'services' ? 'Service' : 'Ready'),
          live: toBool(data.live),
          archived: toBool(data.archived),
          batteryCondition: (data.batteryCondition as any) || undefined,
          canUpgradeRAM: toBool(data.canUpgradeRAM),
          canUpgradeSSD: toBool(data.canUpgradeSSD),
          createdAt: new Date()
        };

        if (mode === 'services') {
          product.productStatus = 'Service';
        }

        productsById.set(productId, product);
      }

      const variantId = data.variantId?.trim() || makeId('V');
      const existingVariantIndex = product.variants.findIndex((v) => v.id === variantId);

      const branchStockParsed = safeJsonParse<Record<string, number>>(data.branchStock);
      let branchStock = branchStockParsed.ok ? branchStockParsed.value : undefined;
      if (!branchStockParsed.ok && data.branchStock?.trim()) {
        warnings.push(`Row ${rowIndex + 1}: invalid branchStock JSON; ignored. (${branchStockParsed.error})`);
      }

      const qcParsed = safeJsonParse<QualityCheckpoint[]>(data.qualityCheckpoints);
      const qualityCheckpoints = qcParsed.ok ? qcParsed.value : undefined;
      if (!qcParsed.ok && data.qualityCheckpoints?.trim()) {
        warnings.push(`Row ${rowIndex + 1}: invalid qualityCheckpoints JSON; ignored. (${qcParsed.error})`);
      }

      const variantMarketingTags = splitList(data.variantMarketingTags);
      const price = toNumber(data.price);
      const qty = toNumber(data.qty);
      const rowHasSerial = !!data.serialNumber?.trim();
      const explicitQuantity = rowHasSerial ? 1 : (toNumber(data.quantity) ?? qty ?? 0);
      const branchId = data.branchId?.trim();

      if (branchId) {
        if (validBranchIds.size > 0 && !validBranchIds.has(branchId)) {
          warnings.push(`Row ${rowIndex + 1}: unknown branchId "${branchId}"; row skipped.`);
          continue;
        }

        if (branchStock && Object.keys(branchStock).length > 0) {
          warnings.push(`Row ${rowIndex + 1}: both branchId and branchStock provided; branchStock JSON takes priority.`);
        } else {
          branchStock = { [branchId]: explicitQuantity };
        }
      }

      if (requireExplicitBranchAssignment && mode === 'products' && !branchId && (!branchStock || Object.keys(branchStock).length === 0)) {
        warnings.push(`Row ${rowIndex + 1}: branch assignment required while importing from All Branches; fill Branch ID or Branch Stock JSON.`);
        continue;
      }

      const variant: ProductVariant = {
        id: variantId,
        productId: product.id,
        name: data.variantName || 'Default',
        sku: data.sku || undefined,
        barcode: data.barcode || undefined,
        rfidTag: data.rfidTag || undefined,
        serialNumber: rowHasSerial ? undefined : data.serialNumber || undefined,
        trackSerials: rowHasSerial || undefined,
        processor: data.processor || undefined,
        cores: toNumber(data.cores),
        ramSlot1: data.ramSlot1 || undefined,
        ramSlot2: data.ramSlot2 || undefined,
        ramSlot3: data.ramSlot3 || undefined,
        ramSlot4: data.ramSlot4 || undefined,
        storage: data.storage || undefined,
        storageUpgrade: toBool(data.storageUpgrade),
        graphicsGpu: data.graphicsGpu || undefined,
        resolution: data.resolution || undefined,
        touchscreen: toBool(data.touchscreen),
        webcam: toBool(data.webcam),
        backlitKb: toBool(data.backlitKb),
        fingerprint: toBool(data.fingerprint),
        wifiStandard: data.wifiStandard || undefined,
        portType: data.portType || undefined,
        simNetwork: data.simNetwork || undefined,
        batteryHealth: toNumber(data.batteryHealth),
        batteryCycles: toNumber(data.batteryCycles),
        designCapacity: data.designCapacity || undefined,
        fullChargeCap: data.fullChargeCap || undefined,
        os: data.os || undefined,
        keyboardTest: data.keyboardTest || undefined,
        displayTest: data.displayTest || undefined,
        portsTest: data.portsTest || undefined,
        speakerTest: data.speakerTest || undefined,
        micTest: data.micTest || undefined,
        cameraTest: data.cameraTest || undefined,
        bodyAPhoto: data.bodyAPhoto || undefined,
        bodyBPhoto: data.bodyBPhoto || undefined,
        bodyCPhoto: data.bodyCPhoto || undefined,
        bodyDPhoto: data.bodyDPhoto || undefined,
        warranty: data.warranty || undefined,
        notes: data.notes || undefined,
        batchNumber: data.batchNumber || undefined,
        expiryDate: data.expiryDate || undefined,
        reorderPoint: toNumber(data.reorderPoint),
        safetyStock: toNumber(data.safetyStock),
        maxStock: toNumber(data.maxStock),
        leadTimeInDays: toNumber(data.leadTimeInDays),
        avgDailyUsage: toNumber(data.avgDailyUsage),
        jitEnabled: toBool(data.jitEnabled),
        lastRestockDate: toDate(data.lastRestockDate),
        supplierLeadTime: toNumber(data.supplierLeadTime),
        costPrice: toNumber(data.costPrice) ?? 0,
        salePrice: toNumber(data.salePrice) ?? price ?? 0,
        wholesalePrice: toNumber(data.wholesalePrice) ?? 0,
        ecommercePrice: toNumber(data.ecommercePrice),
        price,
        quantity: explicitQuantity,
        qty,
        branchStock,
        qualityCheckpoints,
        marketingTitle: data.variantMarketingTitle || undefined,
        marketingDescription: data.variantMarketingDescription || undefined,
        marketingTags: variantMarketingTags.length ? variantMarketingTags : undefined,
        socialMediaCaption: data.variantSocialMediaCaption || undefined
      };
      if (rowHasSerial) {
        const providedQty = toNumber(data.quantity) ?? qty;
        if (providedQty && providedQty > 1) {
          warnings.push(`Row ${rowIndex + 1}: serialNumber provided with quantity ${providedQty}; forcing quantity to 1.`);
        }
        variant.individualItems = [makeIndividualItem(variantId, {
          barcode: data.barcode,
          serialNumber: data.serialNumber,
          processor: data.processor || undefined,
          cores: toNumber(data.cores),
          ramSlot1: data.ramSlot1 || undefined,
          ramSlot2: data.ramSlot2 || undefined,
          ramSlot3: data.ramSlot3 || undefined,
          ramSlot4: data.ramSlot4 || undefined,
          storage: data.storage || undefined,
          storageUpgrade: toBool(data.storageUpgrade),
          graphicsGpu: data.graphicsGpu || undefined,
          resolution: data.resolution || undefined,
          touchscreen: toBool(data.touchscreen),
          webcam: toBool(data.webcam),
          backlitKb: toBool(data.backlitKb),
          fingerprint: toBool(data.fingerprint),
          wifiStandard: data.wifiStandard || undefined,
          portType: data.portType || undefined,
          simNetwork: data.simNetwork || undefined,
          batteryCondition: data.batteryCondition || undefined,
          batteryHealth: toNumber(data.batteryHealth),
          batteryCycles: toNumber(data.batteryCycles),
          designCapacity: data.designCapacity || undefined,
          fullChargeCap: data.fullChargeCap || undefined,
          os: data.os || undefined,
          keyboardTest: data.keyboardTest || undefined,
          displayTest: data.displayTest || undefined,
          portsTest: data.portsTest || undefined,
          speakerTest: data.speakerTest || undefined,
          micTest: data.micTest || undefined,
          cameraTest: data.cameraTest || undefined,
          bodyAPhoto: data.bodyAPhoto || undefined,
          bodyBPhoto: data.bodyBPhoto || undefined,
          bodyCPhoto: data.bodyCPhoto || undefined,
          bodyDPhoto: data.bodyDPhoto || undefined,
          warranty: data.warranty || undefined,
          rfidTag: data.rfidTag || undefined,
          batchNumber: data.batchNumber || undefined,
          expiryDate: data.expiryDate || undefined,
          condition: data.condition || undefined,
          notes: data.notes || undefined
        })];
        variant.availableItems = variant.individualItems.map((item) => item.id);
        variant.soldItems = [];
      }

      if (existingVariantIndex === -1) {
        product.variants.push(variant);
      } else {
        const existing = product.variants[existingVariantIndex];
        const context = `Row ${rowIndex + 1}: variantId "${variantId}"`;
        existing.quantity = (existing.quantity || 0) + (variant.quantity || 0);
        existing.qty = (existing.qty || 0) + (variant.qty || 0);
        existing.branchStock = mergeBranchStock(existing.branchStock, variant.branchStock);
        mergeSkuBarcodeSerial(existing, variant, warnings, context);
        mergeIndividualItems(existing, variant, warnings, context);
        if (existing.trackSerials && existing.individualItems?.length) {
          if (existing.quantity < existing.individualItems.length) {
            existing.quantity = existing.individualItems.length;
          }
          if ((existing.qty ?? 0) < existing.individualItems.length) {
            existing.qty = existing.individualItems.length;
          }
        }
      }
    }

    const groupedProducts = groupBulkImportedProducts(Array.from(productsById.values()), warnings).map((product) => ({
      ...product,
      salesType: getDefaultSalesTypeForQuantity(getProductTotalQuantity(product), product.salesType)
    }));
    return { products: groupedProducts, warnings };
  }

  // Legacy "service products" export format
  if (isLegacyTemplate(headers)) {
    const products: Product[] = [];

    for (let rowIndex = 1; rowIndex < normalizedTable.length; rowIndex++) {
      const row = normalizedTable[rowIndex];
      if (!row || row.every((c) => !c || c.trim() === '')) continue;
      const data = mapRowToRecord(headers, row);

      const productName = data.Name?.trim();
      if (!productName) {
        warnings.push(`Row ${rowIndex + 1}: missing Name; skipped.`);
        continue;
      }

      const id = makeId('P');
      const variantId = makeId('V');

      const product: Product = {
        id,
        name: productName,
        brand: data.Brand || '',
        model: data.Model || '',
        category: data.Category || options.defaultCategory || 'General',
        supplier: data.Supplier || '',
        description: data.Description || '',
        images: [],
        variants: [
          {
            id: variantId,
            productId: id,
            name: 'Default',
            sku: data.SKU || undefined,
            barcode: data.Barcode || undefined,
            costPrice: toNumber(data['Cost Price']) ?? 0,
            salePrice: toNumber(data['Sale Price']) ?? 0,
            wholesalePrice: toNumber(data['Wholesale Price']) ?? 0,
            quantity: toNumber(data.Quantity) ?? 0,
            warranty: data.Warranty || undefined,
            notes: data.Notes || undefined
          }
        ],
        salesType: getDefaultSalesTypeForQuantity(toNumber(data.Quantity) ?? 0),
        condition: 'Used',
        productStatus: mode === 'services' ? 'Service' : 'Service',
        createdAt: new Date()
      };

      products.push(product);
    }

    return { products, warnings };
  }

  return {
    products: [],
    warnings: [
      'Unrecognized import headers. Expected either the official product template (productName/variantId) or the legacy service template (Name/SKU).'
    ]
  };
}

export function parseProductsFromImportCsv(
  csvText: string,
  options: ParseOptions = {}
): ParseResult {
  const table = parseCsv(csvText);
  return parseProductsFromImportTable(table, options);
}

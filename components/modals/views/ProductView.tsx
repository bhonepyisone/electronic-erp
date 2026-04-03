import React, { useEffect, useMemo, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../../firebase';
import type { Product, ProductVariant } from '../../../types';
import { useAppStore } from '../../../hooks/useAppStore';
import { getCurrencyConfigFromSettings, formatCurrency } from '../../../utils/currencyFormatter';
import { Icon } from '../../icons';
import UniversalLoader from '../../UniversalLoader';

interface ProductViewProps {
  productId: string;
}

const getVariantStock = (variant: ProductVariant, currentBranchId: string) => {
  if (currentBranchId === 'all') {
    if (variant.availableItems && Array.isArray(variant.availableItems)) {
      return variant.availableItems.length;
    }
    return Math.max(0, Number(variant.quantity) || 0);
  }

  const branchQuantity = variant.branchStock?.[currentBranchId];
  if (typeof branchQuantity === 'number') {
    return Math.max(0, branchQuantity);
  }

  if (!variant.branchStock || Object.keys(variant.branchStock).length === 0) {
    if (variant.availableItems && Array.isArray(variant.availableItems)) {
      return variant.availableItems.length;
    }
    return Math.max(0, Number(variant.quantity) || 0);
  }

  return 0;
};

const getProductStock = (product: Product, currentBranchId: string) =>
  product.variants.reduce((sum, variant) => sum + getVariantStock(variant, currentBranchId), 0);

const formatBooleanLabel = (value?: boolean) => {
  if (value === undefined) return 'N/A';
  return value ? 'Yes' : 'No';
};

const formatDateLabel = (value: unknown) => {
  if (!value) return 'N/A';
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toLocaleDateString();
  if (typeof value === 'object' && value !== null && 'toDate' in (value as Record<string, unknown>)) {
    const converted = (value as { toDate: () => Date }).toDate();
    return converted.toLocaleString();
  }
  return String(value);
};

const renderValue = (value: unknown) => {
  if (value === null || value === undefined || value === '') return 'N/A';
  return String(value);
};

const DetailItem: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800/70">
    <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</div>
    <div className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">{value}</div>
  </div>
);

export const ProductView: React.FC<ProductViewProps> = ({ productId }) => {
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const appSettings = useAppStore((state) => state.appSettings);
  const currentBranchId = useAppStore((state) => state.currentBranchId);
  const branches = useAppStore((state) => state.branches);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        setLoading(true);
        setError(null);

        const productDoc = await getDoc(doc(db, 'products', productId));

        if (productDoc.exists()) {
          setProduct({ id: productDoc.id, ...productDoc.data() } as Product);
        } else {
          setError('Product not found');
        }
      } catch (err) {
        console.error('Error fetching product:', err);
        setError('Failed to load product details');
      } finally {
        setLoading(false);
      }
    };

    if (productId) {
      fetchProduct();
    }
  }, [productId]);

  const currencyConfig = useMemo(
    () => getCurrencyConfigFromSettings(appSettings),
    [appSettings]
  );

  const branchLabel = useMemo(() => {
    if (currentBranchId === 'all') return 'All Branches';
    return branches.find((branch) => branch.id === currentBranchId)?.name || currentBranchId;
  }, [branches, currentBranchId]);

  const trackedDeviceItems = useMemo(
    () => (product?.variants || []).flatMap((variant) =>
      (variant.individualItems || []).map((item) => ({ variant, item }))
    ),
    [product]
  );

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <UniversalLoader size="md" label={null} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-12 text-center">
        <Icon name="alert-triangle" size={48} className="mx-auto mb-4 text-red-500" />
        <p className="text-red-600 dark:text-red-400">{error}</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="py-12 text-center">
        <Icon name="file-x" size={48} className="mx-auto mb-4 text-slate-400" />
        <p className="text-slate-500 dark:text-slate-400">No product data available</p>
      </div>
    );
  }

  const totalStock = getProductStock(product, currentBranchId);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.3fr_1fr]">
        <section className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900/40">
            {product.images?.length ? (
              <img
                src={product.images[0]}
                alt={product.name}
                className="h-[340px] w-full object-cover"
                loading="lazy"
              />
            ) : (
              <div className="flex h-[340px] items-center justify-center text-slate-300 dark:text-slate-600">
                <Icon name="image" size={56} />
              </div>
            )}
          </div>

          {product.images?.length > 1 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {product.images.map((image, index) => (
                <div key={`${image}-${index}`} className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900/40">
                  <img
                    src={image}
                    alt={`${product.name} ${index + 1}`}
                    className="h-28 w-full object-cover"
                    loading="lazy"
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800/70">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-400">{product.brand || 'Product'}</p>
                <h3 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">{product.name}</h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {product.model || 'No model'} · {product.category || 'Uncategorized'}
                </p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${totalStock > 0 ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'}`}>
                {totalStock > 0 ? `${totalStock} in stock` : 'Out of stock'}
              </span>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <DetailItem label="Sales Type" value={renderValue(product.salesType || 'Both')} />
              <DetailItem label="Condition" value={renderValue(product.condition)} />
              <DetailItem label="Product Status" value={renderValue(product.productStatus)} />
              <DetailItem label="Supplier" value={renderValue(product.supplier)} />
              <DetailItem label="Customer ID" value={renderValue(product.customerId)} />
              <DetailItem label="Date" value={renderValue(product.date)} />
              <DetailItem label="Upgrade RAM" value={formatBooleanLabel(product.canUpgradeRAM)} />
              <DetailItem label="Upgrade SSD" value={formatBooleanLabel(product.canUpgradeSSD)} />
              <DetailItem label="Battery Condition" value={renderValue(product.batteryCondition)} />
              <DetailItem label="Branch View" value={branchLabel} />
            </div>
          </div>

          {(product.description || product.specs || product.remark) && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800/70">
              {product.description && (
                <div>
                  <h4 className="text-sm font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Description</h4>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700 dark:text-slate-300">{product.description}</p>
                </div>
              )}
              {product.specs && (
                <div className={product.description ? 'mt-5' : ''}>
                  <h4 className="text-sm font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Specs</h4>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700 dark:text-slate-300">{product.specs}</p>
                </div>
              )}
              {product.remark && (
                <div className={product.description || product.specs ? 'mt-5' : ''}>
                  <h4 className="text-sm font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Internal Remark</h4>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700 dark:text-slate-300">{product.remark}</p>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Variants</h3>
          <span className="text-sm text-slate-500 dark:text-slate-400">{product.variants.length} variant(s)</span>
        </div>
        <div className="space-y-4">
          {product.variants.map((variant, index) => {
            const variantStock = getVariantStock(variant, currentBranchId);
            const activeImages = [variant.bodyAPhoto, variant.bodyBPhoto, variant.bodyCPhoto, variant.bodyDPhoto].filter(Boolean) as string[];
            const trackedCount = variant.individualItems?.length || 0;

            return (
              <div key={variant.id || `${product.id}-${index}`} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800/70">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h4 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{variant.name || `Variant ${index + 1}`}</h4>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      SKU: {renderValue(variant.sku)} · Barcode: {renderValue(variant.barcode)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                      {variantStock} stock
                    </span>
                    {variant.productStatus && (
                      <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
                        {variant.productStatus}
                      </span>
                    )}
                    {variant.trackSerials && (
                      <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                        {trackedCount} device IDs
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                  <DetailItem label="Cost Price" value={formatCurrency(variant.costPrice || 0, currencyConfig)} />
                  <DetailItem label="Sale Price" value={formatCurrency(variant.salePrice || 0, currencyConfig)} />
                  <DetailItem label="Wholesale Price" value={formatCurrency(variant.wholesalePrice || 0, currencyConfig)} />
                  <DetailItem label="Ecommerce Price" value={variant.ecommercePrice != null ? formatCurrency(variant.ecommercePrice, currencyConfig) : 'N/A'} />
                  <DetailItem label="Warranty" value={renderValue(variant.warranty)} />
                  <DetailItem label="Serial Number" value={renderValue(variant.serialNumber)} />
                  <DetailItem label="RFID Tag" value={renderValue(variant.rfidTag)} />
                  <DetailItem label="Batch Number" value={renderValue(variant.batchNumber)} />
                  <DetailItem label="Expiry Date" value={renderValue(variant.expiryDate)} />
                  <DetailItem label="Processor" value={renderValue(variant.processor)} />
                  <DetailItem label="Storage" value={renderValue(variant.storage)} />
                  <DetailItem label="GPU" value={renderValue(variant.graphicsGpu)} />
                  <DetailItem label="OS" value={renderValue(variant.os)} />
                  <DetailItem label="Battery Health" value={variant.batteryHealth != null ? `${variant.batteryHealth}%` : 'N/A'} />
                  <DetailItem label="Battery Cycles" value={renderValue(variant.batteryCycles)} />
                  <DetailItem label="Resolution" value={renderValue(variant.resolution)} />
                </div>

                {(variant.notes || activeImages.length > 0) && (
                  <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[1.1fr_0.9fr]">
                    {variant.notes && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900/40">
                        <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Variant Notes</div>
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700 dark:text-slate-300">{variant.notes}</p>
                      </div>
                    )}
                    {activeImages.length > 0 && (
                      <div className="grid grid-cols-2 gap-3">
                        {activeImages.map((image, imageIndex) => (
                          <div key={`${variant.id || index}-detail-${imageIndex}`} className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900/40">
                            <img src={image} alt={`${variant.name || `Variant ${index + 1}`} detail ${imageIndex + 1}`} className="h-32 w-full object-cover" loading="lazy" />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {trackedDeviceItems.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Tracked Devices</h3>
            <span className="text-sm text-slate-500 dark:text-slate-400">{trackedDeviceItems.length} device record(s)</span>
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {trackedDeviceItems.map(({ variant, item }) => (
              <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800/70">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">{item.id}</h4>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      {variant.name || 'Variant'} · {item.serialNumber || item.barcode || 'No identity set'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${item.sold ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' : 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'}`}>
                      {item.sold ? 'Sold' : 'Available'}
                    </span>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                      {renderValue(item.condition)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                  <DetailItem label="Barcode" value={renderValue(item.barcode)} />
                  <DetailItem label="Serial Number" value={renderValue(item.serialNumber)} />
                  <DetailItem label="RFID Tag" value={renderValue(item.rfidTag)} />
                  <DetailItem label="Location" value={renderValue(item.location)} />
                  <DetailItem label="Status" value={renderValue(item.productStatus)} />
                  <DetailItem label="Battery Condition" value={renderValue(item.batteryCondition)} />
                  <DetailItem label="Battery Health" value={item.batteryHealth != null ? `${item.batteryHealth}%` : 'N/A'} />
                  <DetailItem label="Sold Date" value={formatDateLabel(item.soldDate)} />
                </div>

                {item.notes && (
                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900/40">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Device Notes</div>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700 dark:text-slate-300">{item.notes}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <DetailItem label="Product ID" value={product.id} />
        <DetailItem label="Created At" value={formatDateLabel(product.createdAt)} />
        <DetailItem label="Marketplace Targets" value={product.marketplaceTargets?.length ? product.marketplaceTargets.join(', ') : 'N/A'} />
        <DetailItem label="Archived" value={product.archived ? 'Yes' : 'No'} />
      </section>
    </div>
  );
};

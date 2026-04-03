import React, { useMemo, useState } from 'react';
import { Icon } from '../icons';
import { formatCurrency as formatCurrencyNew, getCurrencyConfigFromSettings } from '../../utils/currencyFormatter';
import type { AppStore, Product, PurchaseOrder, PurchaseOrderItem } from '../../types';

const PurchaseOrderModal: React.FC<{
  products: Product[];
  onClose: () => void;
  store: AppStore;
  onCreate: (order: Omit<PurchaseOrder, 'id' | 'createdAt' | 'updatedAt'>) => void;
}> = ({ products, onClose, store, onCreate }) => {
  const [supplier, setSupplier] = useState('');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedProducts, setSelectedProducts] = useState<Record<string, { quantity: number; unitCost: number } | undefined>>({});

  const uniqueSuppliers = useMemo(() => {
    const supplierSet = new Set(products.map((product) => product.supplier).filter(Boolean));
    return Array.from(supplierSet);
  }, [products]);

  const supplierProducts = useMemo(() => {
    return products.filter((product) => product.supplier === supplier);
  }, [products, supplier]);

  const handleProductSelect = (productId: string, variantId: string) => {
    const key = `${productId}-${variantId}`;
    setSelectedProducts((prev) => ({
      ...prev,
      [key]: prev[key] ? undefined : { quantity: 1, unitCost: 0 }
    }));
  };

  const handleQuantityChange = (productId: string, variantId: string, quantity: number) => {
    const key = `${productId}-${variantId}`;
    setSelectedProducts((prev) => ({
      ...prev,
      [key]: prev[key] ? { ...prev[key], quantity } : prev[key]
    }));
  };

  const handleUnitCostChange = (productId: string, variantId: string, unitCost: number) => {
    const key = `${productId}-${variantId}`;
    setSelectedProducts((prev) => ({
      ...prev,
      [key]: prev[key] ? { ...prev[key], unitCost } : prev[key]
    }));
  };

  const totalAmount = useMemo(() => {
    return Object.values(selectedProducts).reduce((sum, item) => {
      if (!item) {
        return sum;
      }

      return sum + (item.quantity * item.unitCost);
    }, 0);
  }, [selectedProducts]);

  const handleCreateOrder = () => {
    if (!supplier) {
      alert('Please select a supplier');
      return;
    }

    if (Object.keys(selectedProducts).length === 0) {
      alert('Please select at least one product');
      return;
    }

    const hasInvalidItems = Object.values(selectedProducts).some((item) => {
      if (!item) {
        return false;
      }

      return item.quantity <= 0 || item.unitCost <= 0;
    });

    if (hasInvalidItems) {
      alert('Please enter valid quantities and unit costs for all selected items');
      return;
    }

    const orderItems: PurchaseOrderItem[] = Object.entries(selectedProducts)
      .filter((entry): entry is [string, { quantity: number; unitCost: number }] => Boolean(entry[1]))
      .map(([key, item]) => {
        const [productId, variantId] = key.split('-');
        const product = products.find((candidate) => candidate.id === productId);
        const variant = product?.variants.find((candidate) => candidate.id === variantId);

        if (!product || !variant) {
          throw new Error('Product or variant not found');
        }

        return {
          productId,
          variantId,
          productName: product.name,
          variantName: variant.name,
          sku: variant.sku,
          quantity: item.quantity,
          unitCost: item.unitCost,
          totalPrice: item.quantity * item.unitCost
        };
      });

    onCreate({
      supplier,
      orderDate: new Date(),
      expectedDeliveryDate: expectedDeliveryDate ? new Date(expectedDeliveryDate) : undefined,
      status: 'Pending',
      items: orderItems,
      totalAmount,
      notes,
      createdBy: store.currentUser?.name || 'Unknown'
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4 animate-fade-in">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl dark:bg-slate-800">
        <div className="flex items-center justify-between border-b border-slate-200 p-6 dark:border-slate-700">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Create Purchase Order</h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-500 dark:text-slate-400 dark:hover:text-slate-300"
          >
            <Icon name="x" size={24} />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Supplier *</label>
              <select
                value={supplier}
                onChange={(event) => setSupplier(event.target.value)}
                className="input-field w-full"
              >
                <option value="">Select a supplier</option>
                {uniqueSuppliers.map((value) => (
                  <option key={value} value={value}>{value}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Expected Delivery Date</label>
              <input
                type="date"
                value={expectedDeliveryDate}
                onChange={(event) => setExpectedDeliveryDate(event.target.value)}
                className="input-field w-full"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Notes</label>
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className="input-field w-full"
              rows={3}
              placeholder="Additional notes for this purchase order..."
            />
          </div>

          {supplier && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Select Products</h3>

              <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-600 dark:bg-slate-700">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                      <tr>
                        <th className="px-4 py-3"></th>
                        <th className="px-4 py-3 font-semibold">Product</th>
                        <th className="px-4 py-3 font-semibold">Variant</th>
                        <th className="px-4 py-3 text-right font-semibold">Current Stock</th>
                        <th className="px-4 py-3 font-semibold">Quantity</th>
                        <th className="px-4 py-3 font-semibold">Unit Cost</th>
                        <th className="px-4 py-3 text-right font-semibold">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {supplierProducts.flatMap((product) =>
                        product.variants.map((variant) => {
                          const key = `${product.id}-${variant.id}`;
                          const isSelected = Boolean(selectedProducts[key]);
                          const item = selectedProducts[key];

                          return (
                            <tr key={key} className={isSelected ? 'bg-indigo-50 dark:bg-indigo-500/10' : 'hover:bg-slate-50 dark:hover:bg-slate-700/50'}>
                              <td className="px-4 py-3">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => handleProductSelect(product.id, variant.id)}
                                  className="form-checkbox rounded text-indigo-600"
                                />
                              </td>
                              <td className="px-4 py-3">
                                <div className="font-medium text-slate-900 dark:text-white">{product.name}</div>
                                <div className="text-xs text-slate-500 dark:text-slate-400">{product.id}</div>
                              </td>
                              <td className="px-4 py-3">
                                <div>{variant.name}</div>
                                {variant.sku && <div className="text-xs text-slate-500 dark:text-slate-400">SKU: {variant.sku}</div>}
                              </td>
                              <td className="px-4 py-3 text-right text-slate-900 dark:text-white">{variant.quantity}</td>
                              <td className="px-4 py-3">
                                {isSelected ? (
                                  <input
                                    type="number"
                                    min="1"
                                    value={item?.quantity || 1}
                                    onChange={(event) => handleQuantityChange(product.id, variant.id, parseInt(event.target.value, 10) || 1)}
                                    className="input-field w-full"
                                  />
                                ) : <span className="text-slate-400">-</span>}
                              </td>
                              <td className="px-4 py-3">
                                {isSelected ? (
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={item?.unitCost || 0}
                                    onChange={(event) => handleUnitCostChange(product.id, variant.id, parseFloat(event.target.value) || 0)}
                                    className="input-field w-full"
                                  />
                                ) : <span className="text-slate-400">-</span>}
                              </td>
                              <td className="px-4 py-3 text-right font-medium text-slate-900 dark:text-white">
                                {isSelected
                                  ? formatCurrencyNew((item?.quantity || 0) * (item?.unitCost || 0), getCurrencyConfigFromSettings(store.appSettings))
                                  : <span className="text-slate-400">-</span>}
                              </td>
                            </tr>
                          );
                        })
                      )}
                      {supplierProducts.length === 0 && (
                        <tr>
                          <td colSpan={7} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                            No products found for this supplier.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-600 dark:bg-slate-700/50">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium text-slate-900 dark:text-white">Order Summary</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {Object.keys(selectedProducts).filter((key) => selectedProducts[key]).length} items selected
                </p>
              </div>
              <div className="text-right">
                <div className="text-sm text-slate-500 dark:text-slate-400">Total Amount</div>
                <div className="text-xl font-bold text-slate-900 dark:text-white">
                  {formatCurrencyNew(totalAmount, getCurrencyConfigFromSettings(store.appSettings))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-200 p-6 dark:border-slate-700">
          <button onClick={onClose} className="btn btn-secondary">
            Cancel
          </button>
          <button
            onClick={handleCreateOrder}
            className="btn btn-primary"
            disabled={!supplier || Object.keys(selectedProducts).length === 0}
          >
            Create Purchase Order
          </button>
        </div>
      </div>
    </div>
  );
};

export default PurchaseOrderModal;

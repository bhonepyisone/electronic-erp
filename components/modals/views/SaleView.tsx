import React, { useEffect, useState } from 'react';
import { db } from '../../../firebase';
import { doc, getDoc } from 'firebase/firestore';
import type { SaleTransaction } from '../../../types';
import { Icon } from '../../icons';
import UniversalLoader from '../../UniversalLoader';

interface SaleViewProps {
  saleId: string;
}

export const SaleView: React.FC<SaleViewProps> = ({ saleId }) => {
  const [sale, setSale] = useState<SaleTransaction | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchSale = async () => {
      try {
        setLoading(true);
        setError(null);
        
        const saleDoc = await getDoc(doc(db, 'sales', saleId));
        
        if (saleDoc.exists()) {
          setSale({ id: saleDoc.id, ...saleDoc.data() } as SaleTransaction);
        } else {
          setError('Sale not found');
        }
      } catch (err) {
        console.error('Error fetching sale:', err);
        setError('Failed to load sale details');
      } finally {
        setLoading(false);
      }
    };

    if (saleId) {
      fetchSale();
    }
  }, [saleId]);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <UniversalLoader size="md" label={null} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <Icon name="alert-triangle" size={48} className="mx-auto text-red-500 mb-4" />
        <p className="text-red-600 dark:text-red-400">{error}</p>
      </div>
    );
  }

  if (!sale) {
    return (
      <div className="text-center py-12">
        <Icon name="file-x" size={48} className="mx-auto text-slate-400 mb-4" />
        <p className="text-slate-500 dark:text-slate-400">No sale data available</p>
      </div>
    );
  }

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

  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'Delivered': return 'text-green-600';
      case 'Shipped': return 'text-indigo-600';
      case 'Cancelled': return 'text-red-600';
      case 'Returned': return 'text-orange-600';
      case 'Processing': return 'text-blue-600';
      default: return 'text-yellow-600';
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">Sale Information</h3>
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Sale ID</label>
              <p className="text-slate-900 dark:text-slate-100 font-mono">{sale.id}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Date</label>
              <p className="text-slate-900 dark:text-slate-100">
                {sale.date ? parseSaleDate(sale.date)?.toLocaleString() : 'N/A'}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Type</label>
              <p className="text-slate-900 dark:text-slate-100 capitalize">
                {sale.type || 'Sale'}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Fulfillment Status</label>
              <p className={`text-slate-900 dark:text-slate-100 font-medium capitalize ${getStatusColor(sale.fulfillmentStatus)}`}>
                {sale.fulfillmentStatus || 'Pending'}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Customer</label>
              <p className="text-slate-900 dark:text-slate-100">
                {sale.customerName || 'Walk-in Customer'}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Payment Method</label>
              <p className="text-slate-900 dark:text-slate-100">
                {sale.paymentMethod || 'N/A'}
              </p>
            </div>
            {sale.channel && (
              <div>
                <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Channel</label>
                <p className="text-slate-900 dark:text-slate-100">{sale.channel}</p>
              </div>
            )}
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">Financial Summary</h3>
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Total Amount</label>
              <p className="text-slate-900 dark:text-slate-100 text-2xl font-bold text-green-600">
                ₱{(sale.totalAmount || 0).toFixed(2)}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Subtotal</label>
              <p className="text-slate-900 dark:text-slate-100">
                ₱{(sale.subtotal || 0).toFixed(2)}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Tax</label>
              <p className="text-slate-900 dark:text-slate-100">
                ₱{(sale.tax || 0).toFixed(2)}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Discount</label>
              <p className="text-slate-900 dark:text-slate-100">
                {sale.discount?.type === 'percentage' 
                  ? `${sale.discount.value}%` 
                  : `₱${sale.discount?.value?.toFixed(2) || '0.00'}`}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Items Sold</label>
              <p className="text-slate-900 dark:text-slate-100">{sale.items?.length || 0} items</p>
            </div>
            {sale.notes && (
              <div>
                <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Notes</label>
                <p className="text-slate-900 dark:text-slate-100">{sale.notes}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {sale.items && sale.items.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">Items</h3>
          <div className="bg-slate-50 dark:bg-slate-700 p-4 rounded-lg">
            <ul className="space-y-2">
              {sale.items.map((item, index) => (
                <li key={index} className="flex justify-between py-2 border-b border-slate-200 dark:border-slate-600 last:border-b-0">
                  <div>
                    <span className="text-slate-700 dark:text-slate-300">{item.productName || item.name}</span>
                    {item.sku && <span className="text-xs text-slate-500 ml-2">SKU: {item.sku}</span>}
                  </div>
                  <span className="text-slate-900 dark:text-slate-100">
                    {item.cartQuantity || item.quantity || 1} × ₱{(item.salePrice || item.price || 0).toFixed(2)} = ₱{((item.cartQuantity || item.quantity || 1) * (item.salePrice || item.price || 0)).toFixed(2)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
        <div className="text-sm text-slate-500 dark:text-slate-400">
          Processed by: {sale.staffName || sale.staffId || 'Unknown'}
        </div>
      </div>
    </div>
  );
};

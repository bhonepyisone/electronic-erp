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
                {sale.timestamp ? new Date(sale.timestamp).toLocaleString() : 'N/A'}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Status</label>
              <p className={`text-slate-900 dark:text-slate-100 font-medium capitalize ${
                sale.status === 'completed' ? 'text-green-600' : 'text-yellow-600'
              }`}>
                {sale.status || 'pending'}
              </p>
            </div>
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
              <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Items Sold</label>
              <p className="text-slate-900 dark:text-slate-100">{sale.items?.length || 0} items</p>
            </div>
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
                  <span className="text-slate-700 dark:text-slate-300">{item.name}</span>
                  <span className="text-slate-900 dark:text-slate-100">
                    {item.quantity} × ₱{item.price?.toFixed(2) || '0.00'} = ₱{((item.quantity || 0) * (item.price || 0)).toFixed(2)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
        <div className="text-sm text-slate-500 dark:text-slate-400">
          Processed by: {sale.userId || 'Unknown'}
        </div>
      </div>
    </div>
  );
};

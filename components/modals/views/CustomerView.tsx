import React, { useEffect, useState } from 'react';
import { db } from '../../../firebase';
import { doc, getDoc } from 'firebase/firestore';
import type { Customer } from '../../../types';
import { Icon } from '../../icons';

interface CustomerViewProps {
  customerId: string;
}

export const CustomerView: React.FC<CustomerViewProps> = ({ customerId }) => {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchCustomer = async () => {
      try {
        setLoading(true);
        setError(null);
        
        const customerDoc = await getDoc(doc(db, 'customers', customerId));
        
        if (customerDoc.exists()) {
          setCustomer({ id: customerDoc.id, ...customerDoc.data() } as Customer);
        } else {
          setError('Customer not found');
        }
      } catch (err) {
        console.error('Error fetching customer:', err);
        setError('Failed to load customer details');
      } finally {
        setLoading(false);
      }
    };

    if (customerId) {
      fetchCustomer();
    }
  }, [customerId]);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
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

  if (!customer) {
    return (
      <div className="text-center py-12">
        <Icon name="user-x" size={48} className="mx-auto text-slate-400 mb-4" />
        <p className="text-slate-500 dark:text-slate-400">No customer data available</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">Customer Information</h3>
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Name</label>
            <p className="text-slate-900 dark:text-slate-100">{customer.name}</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Email</label>
            <p className="text-slate-900 dark:text-slate-100">{customer.email || 'N/A'}</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Phone</label>
            <p className="text-slate-900 dark:text-slate-100">{customer.phone || 'N/A'}</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Address</label>
            <p className="text-slate-900 dark:text-slate-100">{customer.address || 'N/A'}</p>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
        <div className="text-sm text-slate-500 dark:text-slate-400">
          ID: {customer.id}
        </div>
      </div>
    </div>
  );
};
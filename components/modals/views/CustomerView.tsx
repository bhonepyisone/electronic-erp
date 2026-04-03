import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../../../firebase';
import { doc, getDoc } from 'firebase/firestore';
import type { Customer, SaleTransaction } from '../../../types';
import { useModal } from '../ModalContext';
import { useAppStore } from '../../../hooks/useAppStore';
import CustomerProfile from '../../CustomerProfile';
import { Icon } from '../../icons';
import UniversalLoader from '../../UniversalLoader';

interface CustomerViewProps {
  customerId: string;
}

export const CustomerView: React.FC<CustomerViewProps> = ({ customerId }) => {
  const navigate = useNavigate();
  const { closeModal } = useModal();
  const store = useAppStore();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const canViewProfile = ['super-admin', 'admin', 'business-owner'].includes(store.currentUser?.role ?? '');

  useEffect(() => {
    if (!canViewProfile) {
      setLoading(false);
      setError('You do not have permission to view this customer profile.');
      return;
    }

    const fetchCustomer = async () => {
      try {
        setLoading(true);
        setError(null);

        const cachedCustomer = store.customers.find((c) => c.id === customerId);
        if (cachedCustomer) {
          setCustomer(cachedCustomer);
          setLoading(false);
          return;
        }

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
  }, [customerId, store.customers]);

  useEffect(() => {
    const cachedCustomer = store.customers.find((c) => c.id === customerId);
    if (cachedCustomer) {
      setCustomer(cachedCustomer);
      setError(null);
      setLoading(false);
    }
  }, [customerId, store.customers]);

  const customerSales = useMemo<SaleTransaction[]>(() => {
    if (!customerId) return [];
    const customerEmail = customer?.email?.toLowerCase() ?? '';
    return store.sales.filter((sale) => (
      sale.customerId === customerId ||
      (customerEmail && sale.customerEmail?.toLowerCase() === customerEmail)
    ));
  }, [customerId, customer?.email, store.sales]);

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

  if (!customer) {
    return (
      <div className="text-center py-12">
        <Icon name="user-x" size={48} className="mx-auto text-slate-400 mb-4" />
        <p className="text-slate-500 dark:text-slate-400">No customer data available</p>
      </div>
    );
  }

  return (
    <CustomerProfile
      customer={{
        ...customer,
        tags: customer.tags ?? [],
        type: customer.type ?? 'retail',
        notes: customer.notes ?? [],
        loyaltyPoints: customer.loyaltyPoints ?? 0,
        loyaltyTier: customer.loyaltyTier ?? 'Bronze',
        totalPurchases: customer.totalPurchases ?? 0,
        creditLimit: customer.creditLimit ?? 0,
        creditBalance: customer.creditBalance ?? 0
      }}
      sales={customerSales}
      store={store}
      onBack={closeModal}
      onAddNote={(text) => store.addCustomerNote(customer.id, text)}
      updateCustomer={(nextCustomer) => store.updateCustomer(nextCustomer)}
      onCreateSale={() => {
        store.setPosCustomer(customer.id);
        closeModal();
        navigate('/erp/pos');
      }}
      onProcessPayment={(id, amount, notes) => store.processDebtPayment(id, amount, notes)}
    />
  );
};

import { useState, useEffect } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import type { SaleTransaction } from '../types';

interface UseCustomerOrdersResult {
  orders: SaleTransaction[];
  loading: boolean;
  error: string | null;
}

export const useCustomerOrders = (
  customerId: string | undefined,
  customerEmail: string | undefined
): UseCustomerOrdersResult => {
  const [orders, setOrders] = useState<SaleTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let disposed = false;

    if (!customerId && !customerEmail) {
      setLoading(false);
      return;
    }

    const fetchOrders = async () => {
      try {
        setLoading(true);
        setError(null);

        const allOrders: any[] = [];

        // Fetch by customerId (for portal users, id = uid)
        if (customerId) {
          const idQuery = query(
            collection(db, 'sales'),
            where('customerId', '==', customerId)
          );
          const idSnapshot = await getDocs(idQuery);
          allOrders.push(...idSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        }

        // Also fetch by email (for POS sales where customerId may not match)
        if (customerEmail) {
          const emailQuery = query(
            collection(db, 'sales'),
            where('customerEmail', '==', customerEmail)
          );
          const emailSnapshot = await getDocs(emailQuery);
          allOrders.push(...emailSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        }

        // Deduplicate by id
        const uniqueOrders = allOrders.filter((order, index, self) =>
          index === self.findIndex((o) => o.id === order.id)
        );

        // Sort by date descending
        const sortedOrders = [...uniqueOrders].sort(
          (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
        );

        if (!disposed) {
          setOrders(sortedOrders as SaleTransaction[]);
        }
      } catch (err) {
        console.error('Error fetching orders:', err);
        if (!disposed) {
          setError('Failed to load orders');
        }
      } finally {
        if (!disposed) {
          setLoading(false);
        }
      }
    };

    fetchOrders();

    return () => {
      disposed = true;
    };
  }, [customerId, customerEmail]);

  return { orders, loading, error };
};

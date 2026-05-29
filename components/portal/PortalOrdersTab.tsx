import React from 'react';
import type { SaleTransaction } from '../../types';
import { formatFirebaseDate } from '../../utils/dateUtils';

interface PortalOrdersTabProps {
    orders: SaleTransaction[];
    formatMoney: (amount: number) => string;
}

const PortalOrdersTab: React.FC<PortalOrdersTabProps> = ({ orders, formatMoney }) => {
    if (orders.length === 0) {
        return (
            <p className="text-center text-slate-500 dark:text-slate-400 py-8">No orders found</p>
        );
    }

    return (
        <div className="space-y-4">
            {orders.map(order => (
                <div key={order.id} className="border border-slate-200 dark:border-slate-700 rounded-xl p-4">
                    <div className="flex justify-between items-start">
                        <div>
                            <p className="font-medium dark:text-slate-100">Order #{order.id.slice(0, 8)}</p>
                            <p className="text-sm text-slate-500 dark:text-slate-400">{formatFirebaseDate(order.date)}</p>
                        </div>
                        <div className="text-right">
                            <p className="font-semibold dark:text-slate-100">{formatMoney(order.totalAmount)}</p>
                            <span className={`text-xs px-2 py-1 rounded-full ${
                                order.paymentStatus === 'paid' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' :
                                order.paymentStatus === 'pending' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400' :
                                'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                            }`}>
                                {order.paymentStatus}
                            </span>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
};

export default PortalOrdersTab;

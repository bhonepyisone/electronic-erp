import React from 'react';
import type { CustomerPortalUser, SaleTransaction } from '../../types';
import { formatFirebaseDate } from '../../utils/dateUtils';

interface PortalFinancialsTabProps {
    customer: CustomerPortalUser;
    formatMoney: (amount: number) => string;
    totalSpent: number;
    totalOrders: number;
    paidOrders: SaleTransaction[];
}

const PortalFinancialsTab: React.FC<PortalFinancialsTabProps> = ({
    customer,
    formatMoney,
    totalSpent,
    totalOrders,
    paidOrders,
}) => {
    return (
        <div className="space-y-6">
            {/* Credit Section */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                <h2 className="text-lg font-semibold mb-4">Credit Account</h2>
                <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-slate-100 dark:bg-slate-700/50 rounded-xl">
                        <p className="text-sm text-slate-600 dark:text-slate-400">Credit Limit</p>
                        <p className="text-2xl font-bold text-indigo-600">{formatMoney(customer.creditLimit || 0)}</p>
                    </div>
                    <div className="p-4 bg-slate-100 dark:bg-slate-700/50 rounded-xl">
                        <p className="text-sm text-slate-600 dark:text-slate-400">Available Credit</p>
                        <p className="text-2xl font-bold text-green-600">{formatMoney(customer.creditLimit - customer.creditBalance)}</p>
                    </div>
                </div>
                <div className="mt-4 p-4 bg-slate-100 dark:bg-slate-700/50 rounded-xl">
                    <p className="text-sm text-slate-600 dark:text-slate-400">Current Balance</p>
                    <p className="text-xl font-bold text-orange-600">{formatMoney(customer.creditBalance || 0)}</p>
                </div>
            </div>

            {/* Spending Summary */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                <h2 className="text-lg font-semibold mb-4">Spending Summary</h2>
                <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-slate-100 dark:bg-slate-700/50 rounded-xl">
                        <p className="text-sm text-slate-600 dark:text-slate-400">Total Spent</p>
                        <p className="text-2xl font-bold">{formatMoney(totalSpent)}</p>
                    </div>
                    <div className="p-4 bg-slate-100 dark:bg-slate-700/50 rounded-xl">
                        <p className="text-sm text-slate-600 dark:text-slate-400">Average Order</p>
                        <p className="text-2xl font-bold">
                            {formatMoney(totalOrders > 0 ? (totalSpent / totalOrders) : 0)}
                        </p>
                    </div>
                </div>
            </div>

            {/* Payment History */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                <h2 className="text-lg font-semibold mb-4">Payment History</h2>
                {paidOrders.length === 0 ? (
                    <p className="text-center text-slate-500 dark:text-slate-400 py-8">No payment history</p>
                ) : (
                    <div className="space-y-3">
                        {paidOrders.map(order => (
                            <div key={order.id} className="flex justify-between items-center py-3 border-b border-slate-200 dark:border-slate-700 last:border-0">
                                <div>
                                    <p className="font-medium dark:text-slate-100">Order #{order.id.slice(0, 8)}</p>
                                    <p className="text-sm text-slate-500 dark:text-slate-400">{formatFirebaseDate(order.date)}</p>
                                </div>
                                <p className="font-semibold dark:text-slate-100">{formatMoney(order.totalAmount)}</p>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default PortalFinancialsTab;

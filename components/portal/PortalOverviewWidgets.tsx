import React from 'react';
import type { CustomerPortalUser, BankInfo } from '../../types';

interface PortalOverviewWidgetsProps {
    customer: CustomerPortalUser;
    formatMoney: (amount: number) => string;
    totalSpent: number;
    totalOrders: number;
    lastOrderDate: string;
    bankInfoEntries: BankInfo[];
    paymentMethodCount: number;
    onViewOrders: () => void;
    onManagePayment: () => void;
}

const PortalOverviewWidgets: React.FC<PortalOverviewWidgetsProps> = ({
    customer,
    formatMoney,
    totalSpent,
    totalOrders,
    lastOrderDate,
    bankInfoEntries,
    paymentMethodCount,
    onViewOrders,
    onManagePayment,
}) => {
    return (
        <>
            {/* Financial Snapshot + Buying History Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                    <h2 className="text-lg font-semibold mb-4">Financial Snapshot</h2>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                            <p className="text-slate-500 dark:text-slate-400">Credit Limit</p>
                            <p className="font-semibold dark:text-slate-100">{formatMoney(customer.creditLimit || 0)}</p>
                        </div>
                        <div>
                            <p className="text-slate-500 dark:text-slate-400">Current Balance</p>
                            <p className="font-semibold dark:text-slate-100">{formatMoney(customer.creditBalance || 0)}</p>
                        </div>
                        <div>
                            <p className="text-slate-500 dark:text-slate-400">Current Points</p>
                            <p className="font-semibold dark:text-slate-100">{customer.loyaltyPoints ?? 0}</p>
                        </div>
                        <div>
                            <p className="text-slate-500 dark:text-slate-400">Current Tier</p>
                            <p className="font-semibold dark:text-slate-100">{customer.loyaltyTier || 'Bronze'}</p>
                        </div>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                    <h2 className="text-lg font-semibold mb-4">Buying History</h2>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                            <p className="text-slate-500 dark:text-slate-400">Total Orders</p>
                            <p className="font-semibold dark:text-slate-100">{totalOrders}</p>
                        </div>
                        <div>
                            <p className="text-slate-500 dark:text-slate-400">Total Spent</p>
                            <p className="font-semibold dark:text-slate-100">{formatMoney(totalSpent)}</p>
                        </div>
                        <div className="col-span-2">
                            <p className="text-slate-500 dark:text-slate-400">Last Order</p>
                            <p className="font-semibold dark:text-slate-100">{lastOrderDate}</p>
                        </div>
                    </div>
                    <div className="mt-4">
                        <button
                            onClick={onViewOrders}
                            className="text-sm text-indigo-600 hover:text-indigo-700"
                        >
                            View all orders
                        </button>
                    </div>
                </div>
            </div>

            {/* Banking Info */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                <h2 className="text-lg font-semibold mb-4">Banking Info</h2>
                {bankInfoEntries.length === 0 && paymentMethodCount === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400">No banking info saved yet.</p>
                ) : (
                    <div className="space-y-3 text-sm">
                        {bankInfoEntries.length > 0 && (
                            <div>
                                <p className="text-slate-500 dark:text-slate-400 mb-2">Bank Accounts</p>
                                <div className="space-y-2">
                                    {bankInfoEntries.map((bank) => (
                                        <div key={bank.id} className="flex justify-between items-center p-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg">
                                            <div>
                                                <p className="font-medium dark:text-slate-100">{bank.bankName}</p>
                                                <p className="text-slate-500 dark:text-slate-400">{bank.accountHolder}</p>
                                            </div>
                                            <p className="font-semibold dark:text-slate-100">{bank.accountNumber}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                        {paymentMethodCount > 0 && (
                            <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg">
                                <div>
                                    <p className="font-medium dark:text-slate-100">Payment Methods</p>
                                    <p className="text-slate-500 dark:text-slate-400">{paymentMethodCount} saved</p>
                                </div>
                                <button
                                    onClick={onManagePayment}
                                    className="text-xs text-indigo-600 hover:text-indigo-700"
                                >
                                    Manage
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Loyalty Program */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                <h2 className="text-lg font-semibold mb-4">Loyalty Program</h2>
                <div className="grid grid-cols-3 gap-4">
                    <div className="text-center p-4 bg-slate-100 dark:bg-slate-700/50 rounded-xl">
                        <p className="text-2xl font-bold text-indigo-600">{customer.loyaltyTier}</p>
                        <p className="text-sm text-slate-600 dark:text-slate-400">Current Tier</p>
                    </div>
                    <div className="text-center p-4 bg-slate-100 dark:bg-slate-700/50 rounded-xl">
                        <p className="text-2xl font-bold text-indigo-600">{customer.loyaltyPoints}</p>
                        <p className="text-sm text-slate-600 dark:text-slate-400">Points</p>
                    </div>
                    <div className="text-center p-4 bg-slate-100 dark:bg-slate-700/50 rounded-xl">
                        <p className="text-2xl font-bold text-indigo-600">{customer.totalPurchases}</p>
                        <p className="text-sm text-slate-600 dark:text-slate-400">Total Orders</p>
                    </div>
                </div>
            </div>
        </>
    );
};

export default PortalOverviewWidgets;

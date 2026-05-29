import React from 'react';
import { Link } from 'react-router-dom';
import type { CustomerPortalUser } from '../../types';
import { Icon } from '../icons';

interface PortalCartTabProps {
    customer: CustomerPortalUser;
    formatMoney: (amount: number) => string;
    onRemoveFromCart: (productId: string) => void;
    getTotalCartAmount: () => number;
}

const PortalCartTab: React.FC<PortalCartTabProps> = ({
    customer,
    formatMoney,
    onRemoveFromCart,
    getTotalCartAmount,
}) => {
    return (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <div className="p-6 border-b border-slate-200 dark:border-slate-700">
                <h2 className="text-lg font-semibold">Shopping Cart</h2>
            </div>
            <div className="p-6">
                {customer.cart.length === 0 ? (
                    <div className="text-center py-8">
                        <p className="text-slate-500 dark:text-slate-400 mb-4">Your cart is empty</p>
                        <Link
                            to="/"
                            className="text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
                        >
                            Continue Shopping
                        </Link>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {customer.cart.map((item) => (
                            <div
                                key={item.productId}
                                className="flex justify-between items-center py-4 border-b border-slate-200 dark:border-slate-700"
                            >
                                <div className="flex items-center gap-4">
                                    {item.image && (
                                        <img
                                            src={item.image}
                                            alt={item.name}
                                            className="w-16 h-16 object-cover rounded"
                                        />
                                    )}
                                    <div>
                                        <p className="font-medium dark:text-slate-100">{item.name}</p>
                                        <p className="text-sm text-slate-500 dark:text-slate-400">
                                            Qty: {item.quantity}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-4">
                                    <p className="font-semibold dark:text-slate-100">
                                        {formatMoney(item.price * item.quantity)}
                                    </p>
                                    <button
                                        onClick={() => onRemoveFromCart(item.productId)}
                                        className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
                                    >
                                        <Icon name="delete" size={20} />
                                    </button>
                                </div>
                            </div>
                        ))}

                        <div className="pt-4 flex justify-between items-center">
                            <div className="text-xl font-bold">
                                Total: {formatMoney(getTotalCartAmount())}
                            </div>
                            <button className="px-6 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700">
                                Proceed to Checkout
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default PortalCartTab;

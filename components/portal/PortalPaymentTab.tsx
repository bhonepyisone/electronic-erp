import React from 'react';
import { Icon } from '../icons';
import type { CustomerPortalUser } from '../../types';

interface PortalPaymentTabProps {
    customer: CustomerPortalUser;
    showAddPayment: boolean;
    paymentForm: {
        cardNumber: string;
        expiryMonth: string;
        expiryYear: string;
        cvv: string;
        cardholderName: string;
        isDefault: boolean;
    };
    formatMoney: (amount: number) => string;
    onShowAddPayment: () => void;
    onHideAddPayment: () => void;
    onAddPayment: () => void;
    onRemovePayment: (methodId: string) => void;
    onPaymentFormChange: (field: string, value: string) => void;
}

const PortalPaymentTab: React.FC<PortalPaymentTabProps> = ({
    customer,
    showAddPayment,
    paymentForm,
    onShowAddPayment,
    onHideAddPayment,
    onAddPayment,
    onRemovePayment,
    onPaymentFormChange,
}) => {
    return (
        <>
            {/* Payment Methods Tab */}
            <div className="space-y-6">
                <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="text-lg font-semibold">Payment Methods</h2>
                        <button
                            onClick={onShowAddPayment}
                            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm"
                        >
                            + Add Card
                        </button>
                    </div>

                    {(!customer.paymentMethods || customer.paymentMethods.length === 0) ? (
                        <div className="text-center py-8">
                            <p className="text-slate-500 dark:text-slate-400 mb-4">No payment methods saved</p>
                            <p className="text-sm text-slate-400 dark:text-slate-500">
                                Add a credit/debit card for faster checkout. Cards are securely tokenized.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {customer.paymentMethods.map((method) => (
                                <div key={method.id} className="flex justify-between items-center p-4 bg-slate-50 dark:bg-slate-700/50 rounded-xl">
                                    <div className="flex items-center gap-4">
                                        <div className="w-12 h-8 bg-white dark:bg-slate-600 rounded flex items-center justify-center">
                                            {method.cardBrand === 'visa' && (
                                                <span className="text-blue-600 font-bold text-sm">VISA</span>
                                            )}
                                            {method.cardBrand === 'mastercard' && (
                                                <span className="text-red-600 font-bold text-sm">MC</span>
                                            )}
                                            {method.cardBrand === 'amex' && (
                                                <span className="text-blue-800 font-bold text-xs">AMEX</span>
                                            )}
                                            {method.cardBrand === 'discover' && (
                                                <span className="text-orange-600 font-bold text-xs">DISC</span>
                                            )}
                                        </div>
                                        <div>
                                            <p className="font-medium dark:text-slate-100">{method.maskedCardNumber}</p>
                                            <p className="text-sm text-slate-500 dark:text-slate-400">
                                                Expires {method.expiryMonth}/{method.expiryYear}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        {method.isDefault && (
                                            <span className="text-xs px-2 py-1 bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 rounded-full">
                                                Default
                                            </span>
                                        )}
                                        <button
                                            onClick={() => onRemovePayment(method.id)}
                                            className="text-red-600 hover:text-red-700 dark:text-red-400"
                                        >
                                            <Icon name="delete" size={20} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-4">
                    <div className="flex items-start gap-3">
                        <Icon name="lock" size={20} className="text-blue-600 dark:text-blue-400 mt-0.5" />
                        <div>
                            <p className="font-medium text-blue-800 dark:text-blue-300">Secure Payment</p>
                            <p className="text-sm text-blue-600 dark:text-blue-400">
                                Your card information is encrypted and tokenized. We never store your full card number.
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Add Payment Modal */}
            {showAddPayment && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white dark:bg-slate-800 rounded-xl p-6 w-full max-w-md">
                        <h3 className="text-lg font-semibold mb-4">Add Payment Method</h3>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    Cardholder Name
                                </label>
                                <input
                                    type="text"
                                    value={paymentForm.cardholderName}
                                    onChange={(e) => onPaymentFormChange('cardholderName', e.target.value)}
                                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100"
                                    placeholder="John Doe"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    Card Number
                                </label>
                                <input
                                    type="text"
                                    value={paymentForm.cardNumber}
                                    onChange={(e) => {
                                        const value = e.target.value.replace(/\D/g, '').slice(0, 16);
                                        onPaymentFormChange('cardNumber', value);
                                    }}
                                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100"
                                    placeholder="4242 4242 4242 4242"
                                />
                            </div>
                            <div className="grid grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        Month
                                    </label>
                                    <input
                                        type="text"
                                        value={paymentForm.expiryMonth}
                                        onChange={(e) => {
                                            const value = e.target.value.replace(/\D/g, '').slice(0, 2);
                                            onPaymentFormChange('expiryMonth', value);
                                        }}
                                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100"
                                        placeholder="MM"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        Year
                                    </label>
                                    <input
                                        type="text"
                                        value={paymentForm.expiryYear}
                                        onChange={(e) => {
                                            const value = e.target.value.replace(/\D/g, '').slice(0, 2);
                                            onPaymentFormChange('expiryYear', value);
                                        }}
                                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100"
                                        placeholder="YY"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        CVV
                                    </label>
                                    <input
                                        type="password"
                                        value={paymentForm.cvv}
                                        onChange={(e) => {
                                            const value = e.target.value.replace(/\D/g, '').slice(0, 4);
                                            onPaymentFormChange('cvv', value);
                                        }}
                                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100"
                                        placeholder="123"
                                    />
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    id="defaultCard"
                                    checked={paymentForm.isDefault}
                                    onChange={(e) => onPaymentFormChange('isDefault', String(e.target.checked))}
                                    className="rounded border-slate-300"
                                />
                                <label htmlFor="defaultCard" className="text-sm text-slate-700 dark:text-slate-300">
                                    Set as default payment method
                                </label>
                            </div>
                        </div>
                        <div className="flex gap-3 mt-6">
                            <button
                                onClick={onHideAddPayment}
                                className="flex-1 px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={onAddPayment}
                                className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                            >
                                Add Card
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default PortalPaymentTab;

import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { auth, db } from '../firebase';
import { signOut, onAuthStateChanged, sendPasswordResetEmail } from 'firebase/auth';
import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { Icon } from './icons';
import CompactTabs from './CompactTabs';
import { useAppStore } from '../hooks/useAppStore';
import { useCustomerOrders } from '../hooks/useCustomerOrders';
import type { CustomerPortalUser } from '../types';
import { formatCurrency, getCurrencyConfigFromSettings } from '../utils/currencyFormatter';
import UniversalLoader from './UniversalLoader';
import PortalProfileCard from './portal/PortalProfileCard';
import PortalOverviewWidgets from './portal/PortalOverviewWidgets';
import PortalOrdersTab from './portal/PortalOrdersTab';
import PortalFinancialsTab from './portal/PortalFinancialsTab';
import PortalPaymentTab from './portal/PortalPaymentTab';
import PortalCartTab from './portal/PortalCartTab';

interface CustomerPortalProps {
    onLogout: () => void;
}

const CustomerPortal: React.FC<CustomerPortalProps> = ({ onLogout }) => {
    const navigate = useNavigate();
    const store = useAppStore();
    const { companyInfo } = store;
    const [customer, setCustomer] = useState<CustomerPortalUser | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'overview' | 'orders' | 'financials' | 'payment' | 'cart'>('overview');
    const [isEditing, setIsEditing] = useState(false);
    const [showAddPayment, setShowAddPayment] = useState(false);
    const [paymentForm, setPaymentForm] = useState({
        cardNumber: '',
        expiryMonth: '',
        expiryYear: '',
        cvv: '',
        cardholderName: '',
        isDefault: false
    });
    const [editForm, setEditForm] = useState({
        name: '',
        phone: '',
        address: ''
    });
    const { orders, loading: ordersLoading, error: ordersError } = useCustomerOrders(
        customer?.id || customer?.customerId || customer?.uid,
        customer?.email
    );
    const currencyConfig = getCurrencyConfigFromSettings(store.appSettings);
    const formatMoney = (amount: number) => formatCurrency(amount, currencyConfig);
    const totalSpent = orders.reduce((sum, order) => sum + order.totalAmount, 0);
    const totalOrders = orders.length;
    const lastOrderDate = totalOrders > 0 ? new Date(orders[0].date).toLocaleDateString() : 'No orders yet';
    const formattedTags = (customer?.tags && customer.tags.length > 0) ? customer.tags.join(', ') : 'None';
    const customerTypeLabel = customer?.type === 'wholesale' ? 'Wholesale' : 'Retail';
    const bankInfoEntries = customer?.bankInfo ?? [];
    const paymentMethodCount = customer?.paymentMethods?.length ?? 0;

    // Auto-sync company info from Firestore on mount
    useEffect(() => {
        store.loadCompanyInfo();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (!user) {
                navigate('/login');
                return;
            }

            try {
                const customerDoc = await getDoc(doc(db, 'customers', user.uid));
                
                if (!customerDoc.exists()) {
                    await signOut(auth);
                    navigate('/login');
                    return;
                }

                const customerData = { id: customerDoc.id, ...customerDoc.data() } as CustomerPortalUser & { id: string };
                
                if (customerData.status === 'blocked') {
                    await signOut(auth);
                    alert('Your account has been blocked. Please contact support.');
                    navigate('/login');
                    return;
                }

                if (customerData.status === 'pending') {
                    alert('Your account is pending approval. Please wait for admin approval.');
                }

                setCustomer(customerData);
                setEditForm({
                    name: customerData.name,
                    phone: customerData.phone,
                    address: customerData.address
                });

            } catch (error) {
                console.error('Error loading customer:', error);
            } finally {
                setLoading(false);
            }
        });

        return () => unsubscribe();
    }, [navigate]);

    const handleLogout = async () => {
        await signOut(auth);
        onLogout();
        navigate('/login');
    };

    const handlePasswordReset = async () => {
        if (!customer?.email) return;
        try {
            await sendPasswordResetEmail(auth, customer.email);
            alert('Password reset email sent. Please check your inbox.');
        } catch (error) {
            console.error('Error sending password reset:', error);
            alert('Failed to send password reset email.');
        }
    };

    const handleSaveProfile = async () => {
        if (!customer) return;

        try {
            await updateDoc(doc(db, 'customers', customer.id), {
                name: editForm.name,
                phone: editForm.phone,
                address: editForm.address,
                updatedAt: serverTimestamp()
            });

            setCustomer(prev => prev ? {
                ...prev,
                name: editForm.name,
                phone: editForm.phone,
                address: editForm.address
            } : null);
            setIsEditing(false);
        } catch (error) {
            console.error('Error updating profile:', error);
            alert('Failed to update profile');
        }
    };

    const removeFromCart = async (productId: string) => {
        if (!customer) return;

        try {
            const newCart = customer.cart.filter(item => item.productId !== productId);
            await updateDoc(doc(db, 'customers', customer.id), {
                cart: newCart,
                updatedAt: serverTimestamp()
            });
            setCustomer(prev => prev ? { ...prev, cart: newCart } : null);
        } catch (error) {
            console.error('Error removing from cart:', error);
        }
    };

    const handleAddPaymentMethod = async () => {
        if (!customer || !paymentForm.cardNumber || !paymentForm.expiryMonth || !paymentForm.expiryYear || !paymentForm.cvv) {
            alert('Please fill in all card details');
            return;
        }

        try {
            // In production, this would call a payment gateway to tokenize the card
            // For demo, we simulate tokenization
            const last4 = paymentForm.cardNumber.slice(-4);
            const maskedCard = `**** **** **** ${last4}`;
            
            // Determine card brand
            const firstDigit = paymentForm.cardNumber[0];
            let cardBrand = 'credit_card';
            if (firstDigit === '4') cardBrand = 'visa';
            else if (firstDigit === '5') cardBrand = 'mastercard';
            else if (firstDigit === '3') cardBrand = 'amex';
            else if (firstDigit === '6') cardBrand = 'discover';

            // Simulate payment token (in production, this comes from Stripe/PayPal)
            const paymentToken = `tok_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

            const newPaymentMethod = {
                id: `pm_${Date.now()}`,
                type: cardBrand as 'visa' | 'mastercard' | 'amex' | 'discover' | 'credit_card',
                maskedCardNumber: maskedCard,
                expiryMonth: paymentForm.expiryMonth,
                expiryYear: paymentForm.expiryYear,
                cardBrand,
                paymentToken,
                isDefault: paymentForm.isDefault || !(customer.paymentMethods?.length),
                createdAt: serverTimestamp()
            };

            let updatedPaymentMethods = [...(customer.paymentMethods || [])];
            
            // If setting as default, unset others
            if (newPaymentMethod.isDefault) {
                updatedPaymentMethods = updatedPaymentMethods.map(pm => ({ ...pm, isDefault: false }));
            }
            
            updatedPaymentMethods.push(newPaymentMethod);

            await updateDoc(doc(db, 'customers', customer.id), {
                paymentMethods: updatedPaymentMethods,
                updatedAt: serverTimestamp()
            });

            setCustomer(prev => prev ? { ...prev, paymentMethods: updatedPaymentMethods } : null);
            setShowAddPayment(false);
            setPaymentForm({ cardNumber: '', expiryMonth: '', expiryYear: '', cvv: '', cardholderName: '', isDefault: false });
            alert('Payment method added successfully!');
        } catch (error) {
            console.error('Error adding payment method:', error);
            alert('Failed to add payment method');
        }
    };

    const removePaymentMethod = async (methodId: string) => {
        if (!customer) return;
        
        if (!confirm('Are you sure you want to remove this payment method?')) return;

        try {
            const updatedPaymentMethods = customer.paymentMethods.filter(pm => pm.id !== methodId);
            
            await updateDoc(doc(db, 'customers', customer.id), {
                paymentMethods: updatedPaymentMethods,
                updatedAt: serverTimestamp()
            });

            setCustomer(prev => prev ? { ...prev, paymentMethods: updatedPaymentMethods } : null);
        } catch (error) {
            console.error('Error removing payment method:', error);
            alert('Failed to remove payment method');
        }
    };

    const getTotalCartAmount = () => {
        if (!customer) return 0;
        return customer.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
                <UniversalLoader size="lg" label="Loading..." />
            </div>
        );
    }

    if (!customer) {
        return null;
    }

    const tabs = [
        { id: 'overview', label: 'Overview' },
        { id: 'orders', label: 'My Orders' },
        { id: 'financials', label: 'Financials' },
        { id: 'payment', label: 'Payment Methods' },
        { id: 'cart', label: `Cart (${customer.cart.length})` }
    ];

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-50">
            {/* Header */}
            <header className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 shadow-sm">
                <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
                    <div className="flex items-center gap-4">
                        <Link to="/" className="text-xl font-bold text-indigo-600">{companyInfo.name || 'Customer Portal'}</Link>
                        <span className="text-sm text-slate-500 dark:text-slate-400">Customer Portal</span>
                    </div>
                    <div className="flex items-center gap-4">
                        <span className="text-sm text-slate-600 dark:text-slate-300">Welcome, {customer.name}</span>
                        <button
                            onClick={handleLogout}
                            className="text-sm text-red-600 hover:text-red-700"
                        >
                            Logout
                        </button>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main className="max-w-7xl mx-auto px-4 py-8">
                {/* Tabs */}
                <CompactTabs
                    tabs={tabs}
                    activeTab={activeTab}
                    onTabChange={(id) => setActiveTab(id as any)}
                    className="mb-6"
                />

                {/* Overview Tab */}
                {activeTab === 'overview' && (
                    <div className="space-y-6">
                        <PortalProfileCard
                            customer={customer}
                            isEditing={isEditing}
                            editForm={editForm}
                            onToggleEdit={() => setIsEditing(true)}
                            onSaveProfile={handleSaveProfile}
                            onCancelEdit={() => {
                                setIsEditing(false);
                                setEditForm({ name: customer.name, phone: customer.phone, address: customer.address });
                            }}
                            onEditFormChange={(field, value) => setEditForm(prev => ({ ...prev, [field]: value }))}
                            onPasswordReset={handlePasswordReset}
                            customerTypeLabel={customerTypeLabel}
                            formattedTags={formattedTags}
                            formatMoney={formatMoney}
                        />
                        <PortalOverviewWidgets
                            customer={customer}
                            formatMoney={formatMoney}
                            totalSpent={totalSpent}
                            totalOrders={totalOrders}
                            lastOrderDate={lastOrderDate}
                            bankInfoEntries={bankInfoEntries}
                            paymentMethodCount={paymentMethodCount}
                            onViewOrders={() => setActiveTab('orders')}
                            onManagePayment={() => setActiveTab('payment')}
                        />
                    </div>
                )}

                {/* Orders Tab */}
                {activeTab === 'orders' && (
                    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="p-6 border-b border-slate-200 dark:border-slate-700">
                            <h2 className="text-lg font-semibold">Order History</h2>
                        </div>
                        <div className="p-6">
                            <PortalOrdersTab orders={orders} formatMoney={formatMoney} />
                        </div>
                    </div>
                )}

                {/* Financials Tab */}
                {activeTab === 'financials' && (
                    <PortalFinancialsTab
                        customer={customer}
                        formatMoney={formatMoney}
                        totalSpent={totalSpent}
                        totalOrders={totalOrders}
                        paidOrders={orders.filter(o => o.paymentStatus === 'paid')}
                    />
                )}

                {/* Payment Methods Tab */}
                {activeTab === 'payment' && (
                    <PortalPaymentTab
                        customer={customer}
                        showAddPayment={showAddPayment}
                        paymentForm={paymentForm}
                        formatMoney={formatMoney}
                        onShowAddPayment={() => setShowAddPayment(true)}
                        onHideAddPayment={() => {
                            setShowAddPayment(false);
                            setPaymentForm({ cardNumber: '', expiryMonth: '', expiryYear: '', cvv: '', cardholderName: '', isDefault: false });
                        }}
                        onAddPayment={handleAddPaymentMethod}
                        onRemovePayment={removePaymentMethod}
                        onPaymentFormChange={(field, value) => setPaymentForm(prev => ({
                            ...prev,
                            [field]: field === 'isDefault' ? value === 'true' : value
                        }))}
                    />
                )}

                {/* Cart Tab */}
                {activeTab === 'cart' && (
                    <PortalCartTab
                        customer={customer}
                        formatMoney={formatMoney}
                        onRemoveFromCart={removeFromCart}
                        getTotalCartAmount={getTotalCartAmount}
                    />
                )}
            </main>
        </div>
    );
};

export default CustomerPortal;

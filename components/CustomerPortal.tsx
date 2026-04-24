import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { auth, db } from '../firebase';
import { signOut, onAuthStateChanged, sendPasswordResetEmail } from 'firebase/auth';
import { doc, getDoc, updateDoc, collection, query, where, getDocs, serverTimestamp } from 'firebase/firestore';
import { Icon } from './icons';
import CompactTabs from './CompactTabs';
import { useAppStore } from '../hooks/useAppStore';
import type { CustomerPortalUser, SaleTransaction } from '../types';
import { formatCurrency, getCurrencyConfigFromSettings } from '../utils/currencyFormatter';
import { formatFirebaseDate } from '../utils/dateUtils';
import UniversalLoader from './UniversalLoader';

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
    const [orders, setOrders] = useState<SaleTransaction[]>([]);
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

                // Fetch orders by customerId or email
                const customerIdForQuery = customerData.id || customerData.customerId || customerData.uid;
                const ordersQuery = query(
                    collection(db, 'sales'),
                    where('customerId', '==', customerIdForQuery)
                );
                const ordersSnapshot = await getDocs(ordersQuery);
                
                // Also fetch orders by email (for POS sales)
                const emailQuery = query(
                    collection(db, 'sales'),
                    where('customerEmail', '==', customerData.email)
                );
                const emailSnapshot = await getDocs(emailQuery);
                
                // Combine and deduplicate orders
                const ordersById = ordersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                const ordersByEmail = emailSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                const allOrders = [...ordersById, ...ordersByEmail];
                const uniqueOrders = allOrders.filter((order, index, self) => 
                    index === self.findIndex((o) => o.id === order.id)
                );

                const sortedOrders = [...uniqueOrders].sort(
                    (a, b) => new Date((b as SaleTransaction).date).getTime() - new Date((a as SaleTransaction).date).getTime()
                );

                setOrders(sortedOrders as SaleTransaction[]);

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
                        {/* Profile Card */}
                        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                            <div className="flex justify-between items-center mb-4">
                                <h2 className="text-lg font-semibold">My Profile</h2>
                                {!isEditing && (
                                    <button
                                        onClick={() => setIsEditing(true)}
                                        className="text-sm text-indigo-600 hover:text-indigo-700"
                                    >
                                        Edit Profile
                                    </button>
                                )}
                            </div>
                            
                            {isEditing ? (
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Name</label>
                                        <input
                                            type="text"
                                            value={editForm.name}
                                            onChange={(e) => setEditForm(prev => ({ ...prev, name: e.target.value }))}
                                            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-700 dark:text-slate-100"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Phone</label>
                                        <input
                                            type="tel"
                                            value={editForm.phone}
                                            onChange={(e) => setEditForm(prev => ({ ...prev, phone: e.target.value }))}
                                            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-700 dark:text-slate-100"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Address</label>
                                        <textarea
                                            value={editForm.address}
                                            onChange={(e) => setEditForm(prev => ({ ...prev, address: e.target.value }))}
                                            rows={2}
                                            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-700 dark:text-slate-100"
                                        />
                                    </div>
                                    <div className="flex gap-2">
                                        <button
                                            onClick={handleSaveProfile}
                                            className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700"
                                        >
                                            Save
                                        </button>
                                        <button
                                            onClick={() => {
                                                setIsEditing(false);
                                                setEditForm({
                                                    name: customer.name,
                                                    phone: customer.phone,
                                                    address: customer.address
                                                });
                                            }}
                                            className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-md hover:bg-slate-50 dark:hover:bg-slate-600 dark:text-slate-100"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div>
                                        <p className="text-slate-500 dark:text-slate-400">Full Name</p>
                                        <p className="font-medium dark:text-slate-100">{customer.name}</p>
                                    </div>
                                    <div>
                                        <p className="text-slate-500 dark:text-slate-400">Customer Type</p>
                                        <p className="font-medium dark:text-slate-100">{customerTypeLabel}</p>
                                    </div>
                                    <div>
                                        <p className="text-slate-500 dark:text-slate-400">Tags</p>
                                        <p className="font-medium dark:text-slate-100">{formattedTags}</p>
                                    </div>
                                    <div>
                                        <p className="text-slate-500 dark:text-slate-400">System ID</p>
                                        <p className="font-medium dark:text-slate-100">{customer.customerId || customer.id}</p>
                                    </div>
                                    <div>
                                        <p className="text-slate-500 dark:text-slate-400">Email</p>
                                        <p className="font-medium dark:text-slate-100">{customer.email}</p>
                                    </div>
                                    <div>
                                        <p className="text-slate-500 dark:text-slate-400">Password</p>
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium dark:text-slate-100">••••••••</span>
                                            <button
                                                onClick={handlePasswordReset}
                                                className="text-xs text-indigo-600 hover:text-indigo-700"
                                            >
                                                Reset
                                            </button>
                                        </div>
                                    </div>
                                    <div>
                                        <p className="text-slate-500 dark:text-slate-400">Phone</p>
                                        <p className="font-medium dark:text-slate-100">{customer.phone}</p>
                                    </div>
                                    <div className="col-span-2">
                                        <p className="text-slate-500 dark:text-slate-400">Address</p>
                                        <p className="font-medium dark:text-slate-100">{customer.address || 'Not provided'}</p>
                                    </div>
                                    <div>
                                        <p className="text-slate-500 dark:text-slate-400">Status</p>
                                        <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                                            customer.status === 'approved' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' :
                                            customer.status === 'pending' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400' :
                                            'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                                        }`}>
                                            {customer.status}
                                        </span>
                                    </div>
                                </div>
                            )}
                        </div>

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
                                        onClick={() => setActiveTab('orders')}
                                        className="text-sm text-indigo-600 hover:text-indigo-700"
                                    >
                                        View all orders
                                    </button>
                                </div>
                            </div>
                        </div>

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
                                                onClick={() => setActiveTab('payment')}
                                                className="text-xs text-indigo-600 hover:text-indigo-700"
                                            >
                                                Manage
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Loyalty Card */}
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
                    </div>
                )}

                {/* Orders Tab */}
                {activeTab === 'orders' && (
                    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="p-6 border-b border-slate-200 dark:border-slate-700">
                            <h2 className="text-lg font-semibold">Order History</h2>
                        </div>
                        <div className="p-6">
                            {orders.length === 0 ? (
                                <p className="text-center text-slate-500 dark:text-slate-400 py-8">No orders found</p>
                            ) : (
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
                            )}
                        </div>
                    </div>
                )}

                {/* Financials Tab */}
                {activeTab === 'financials' && (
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

                        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                            <h2 className="text-lg font-semibold mb-4">Payment History</h2>
                            {orders.filter(o => o.paymentStatus === 'paid').length === 0 ? (
                                <p className="text-center text-slate-500 dark:text-slate-400 py-8">No payment history</p>
                            ) : (
                                <div className="space-y-3">
                                    {orders.filter(o => o.paymentStatus === 'paid').map(order => (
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
                )}

                {/* Payment Methods Tab */}
                {activeTab === 'payment' && (
                    <div className="space-y-6">
                        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                            <div className="flex justify-between items-center mb-4">
                                <h2 className="text-lg font-semibold">Payment Methods</h2>
                                <button
                                    onClick={() => setShowAddPayment(true)}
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
                                                    onClick={() => removePaymentMethod(method.id)}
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
                )}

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
                                        onChange={(e) => setPaymentForm(prev => ({ ...prev, cardholderName: e.target.value }))}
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
                                            setPaymentForm(prev => ({ ...prev, cardNumber: value }));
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
                                                setPaymentForm(prev => ({ ...prev, expiryMonth: value }));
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
                                                setPaymentForm(prev => ({ ...prev, expiryYear: value }));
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
                                                setPaymentForm(prev => ({ ...prev, cvv: value }));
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
                                        onChange={(e) => setPaymentForm(prev => ({ ...prev, isDefault: e.target.checked }))}
                                        className="rounded border-slate-300"
                                    />
                                    <label htmlFor="defaultCard" className="text-sm text-slate-700 dark:text-slate-300">
                                        Set as default payment method
                                    </label>
                                </div>
                            </div>
                            <div className="flex gap-3 mt-6">
                                <button
                                    onClick={() => {
                                        setShowAddPayment(false);
                                        setPaymentForm({ cardNumber: '', expiryMonth: '', expiryYear: '', cvv: '', cardholderName: '', isDefault: false });
                                    }}
                                    className="flex-1 px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleAddPaymentMethod}
                                    className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                                >
                                    Add Card
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Cart Tab */}
                {activeTab === 'cart' && (
                    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="p-6 border-b border-slate-200 dark:border-slate-700">
                            <h2 className="text-lg font-semibold">Shopping Cart</h2>
                        </div>
                        <div className="p-6">
                            {customer.cart.length === 0 ? (
                                <div className="text-center py-8">
                                    <p className="text-slate-500 dark:text-slate-400 mb-4">Your cart is empty</p>
                                    <Link to="/" className="text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300">
                                        Continue Shopping
                                    </Link>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {customer.cart.map((item, index) => (
                                        <div key={index} className="flex justify-between items-center py-4 border-b border-slate-200 dark:border-slate-700">
                                            <div className="flex items-center gap-4">
                                                {item.image && (
                                                    <img src={item.image} alt={item.name} className="w-16 h-16 object-cover rounded" />
                                                )}
                                                <div>
                                                    <p className="font-medium dark:text-slate-100">{item.name}</p>
                                                    <p className="text-sm text-slate-500 dark:text-slate-400">Qty: {item.quantity}</p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-4">
                                                <p className="font-semibold dark:text-slate-100">{formatMoney(item.price * item.quantity)}</p>
                                                <button
                                                    onClick={() => removeFromCart(item.productId)}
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
                )}
            </main>
        </div>
    );
};

export default CustomerPortal;

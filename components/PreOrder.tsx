import React, { useState, useEffect } from 'react';
import { useAppStore } from '../hooks/useAppStore';
import type { PreOrder as PreOrderType, PreOrderItem, Product, Customer } from '../types';
import { preorderValidation, preorderCalculations, preorderStatusChecks, preorderFormatting } from '../utils/preorderUtils';
import { parseFirebaseDate, formatFirebaseDate } from '../utils/dateUtils';
import { ChevronDown, Plus, Trash2, DollarSign, Clock, CheckCircle, XCircle } from 'lucide-react';
import CompactFilterBar, { CompactFilterField, CompactFilterInput, CompactFilterSelect } from './CompactFilterBar';

interface PreOrderFormState {
    customerId: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    items: PreOrderItem[];
    expectedDeliveryDate: string;
    notes: string;
}

export default function PreOrder() {
    const store = useAppStore();
    const [activeTab, setActiveTab] = useState<'create' | 'list' | 'detail'>('list');
    const [selectedPreOrder, setSelectedPreOrder] = useState<PreOrderType | null>(null);
    const [formState, setFormState] = useState<PreOrderFormState>({
        customerId: '',
        customerName: '',
        customerEmail: '',
        customerPhone: '',
        items: [],
        expectedDeliveryDate: '',
        notes: ''
    });
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState<string>('all');
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [paymentAmount, setPaymentAmount] = useState(0);
    const [paymentMethod, setPaymentMethod] = useState('Cash');
    const [addProductModalOpen, setAddProductModalOpen] = useState(false);
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
    const [selectedVariant, setSelectedVariant] = useState<any>(null);
    const [itemQuantity, setItemQuantity] = useState(1);
    const [itemPrice, setItemPrice] = useState(0);
    const [showCancelModal, setShowCancelModal] = useState(false);
    const [cancelReason, setCancelReason] = useState('');

    const settings = store.appSettings.preOrder;

    // Filtered pre-orders
    const filteredPreOrders = store.preOrders.filter(po => {
        const matchesSearch = 
            po.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
            po.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (po.customerEmail?.toLowerCase().includes(searchTerm.toLowerCase())) ||
            (po.customerPhone?.includes(searchTerm));
        
        const matchesStatus = filterStatus === 'all' || po.status === filterStatus;
        return matchesSearch && matchesStatus;
    });
    const clearFilters = () => {
        setSearchTerm('');
        setFilterStatus('all');
    };
    const activeFilterCount =
        (searchTerm.trim() ? 1 : 0) +
        (filterStatus !== 'all' ? 1 : 0);

    // Calculate pre-order totals
    const calculatePreOrderTotal = (items: PreOrderItem[]) => {
        const subtotal = items.reduce((sum, item) => sum + item.totalPrice, 0);
        const tax = (subtotal * 0) / 100; // 0% tax for now
        return { subtotal, tax, total: subtotal + tax };
    };

    // Add product to pre-order
    const handleAddProduct = () => {
        if (!selectedProduct || !selectedVariant || itemQuantity <= 0 || itemPrice <= 0) {
            alert('Please select product and enter valid quantity and price');
            return;
        }

        const newItem: PreOrderItem = {
            productId: selectedProduct.id,
            variantId: selectedVariant.id,
            productName: selectedProduct.name,
            variantName: selectedVariant.name,
            sku: selectedVariant.sku,
            quantity: itemQuantity,
            unitPrice: itemPrice,
            totalPrice: itemQuantity * itemPrice
        };

        setFormState(prev => ({
            ...prev,
            items: [...prev.items, newItem]
        }));

        // Reset modal
        setSelectedProduct(null);
        setSelectedVariant(null);
        setItemQuantity(1);
        setItemPrice(0);
        setAddProductModalOpen(false);
    };

    // Remove item from pre-order
    const handleRemoveItem = (index: number) => {
        setFormState(prev => ({
            ...prev,
            items: prev.items.filter((_, i) => i !== index)
        }));
    };

    // Create pre-order
    const handleCreatePreOrder = async () => {
        // Validation
        if (!formState.customerId.trim() || !formState.customerName.trim()) {
            alert('Customer name is required');
            return;
        }

        if (formState.items.length === 0) {
            alert('At least one item is required');
            return;
        }

        const { total } = calculatePreOrderTotal(formState.items);
        const depositRequired = preorderCalculations.calculateDeposit(
            total,
            settings.depositPercentage,
            settings.minDepositAmount
        );

        const newPreOrder: Omit<PreOrderType, 'id' | 'createdAt' | 'updatedAt'> = {
            customerId: formState.customerId,
            customerName: formState.customerName,
            customerEmail: formState.customerEmail,
            customerPhone: formState.customerPhone,
            items: formState.items,
            totalAmount: total,
            subtotal: calculatePreOrderTotal(formState.items).subtotal,
            tax: calculatePreOrderTotal(formState.items).tax,
            depositRequired,
            depositPaid: 0,
            remainingBalance: total,
            paymentHistory: [],
            status: 'pending',
            expectedDeliveryDate: formState.expectedDeliveryDate ? new Date(formState.expectedDeliveryDate) : undefined,
            notes: formState.notes,
            staffId: store.currentUser?.id || 'system',
            staffName: store.currentUser?.name,
            branchId: store.currentBranchId,
            orderChannel: 'POS'
        };

        await store.createPreOrder(newPreOrder);
        alert('Pre-order created successfully!');

        // Reset form
        setFormState({
            customerId: '',
            customerName: '',
            customerEmail: '',
            customerPhone: '',
            items: [],
            expectedDeliveryDate: '',
            notes: ''
        });
        setActiveTab('list');
    };

    // Add payment
    const handleAddPayment = async () => {
        if (!selectedPreOrder || paymentAmount <= 0) {
            alert('Enter valid payment amount');
            return;
        }

        const { canAdd } = preorderStatusChecks.canAddPayment(selectedPreOrder);
        if (!canAdd) {
            alert('Cannot add payment to this order');
            return;
        }

        const payment = {
            amount: paymentAmount,
            date: new Date(),
            paymentMethod: paymentMethod,
            status: 'completed' as const
        };

        await store.addPreOrderPayment(selectedPreOrder.id, payment);
        setPaymentAmount(0);
        setPaymentMethod('Cash');
        setShowPaymentModal(false);
        setSelectedPreOrder({ ...selectedPreOrder, depositPaid: selectedPreOrder.depositPaid + paymentAmount });
    };

    // Fulfill pre-order
    const handleFulfillPreOrder = async () => {
        if (!selectedPreOrder) return;

        await store.fulfillPreOrder(selectedPreOrder.id, 'Delivered');
        setSelectedPreOrder({ ...selectedPreOrder, status: 'fulfilled' });
    };

    // Cancel pre-order
    const handleCancelPreOrder = async () => {
        if (!selectedPreOrder) return;

        const { canCancel } = preorderStatusChecks.canBeCancelled(selectedPreOrder);
        if (!canCancel) {
            alert('This pre-order cannot be cancelled');
            return;
        }

        await store.cancelPreOrder(selectedPreOrder.id, cancelReason);
        setSelectedPreOrder({ ...selectedPreOrder, status: 'cancelled' });
        setShowCancelModal(false);
        setCancelReason('');
    };

    const totalAmountToCalculate = calculatePreOrderTotal(formState.items).total;
    const depositRequired = preorderCalculations.calculateDeposit(
        totalAmountToCalculate,
        settings.depositPercentage,
        settings.minDepositAmount
    );

    return (
        <div className="space-y-4">
            {/* Header */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
                <h2 className="text-xl font-bold text-slate-800">Pre-Orders</h2>
                <p className="text-sm text-slate-600 mt-1">Manage customer pre-orders and deposits</p>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 border-b border-slate-200 bg-white rounded-lg p-2">
                <button
                    onClick={() => setActiveTab('list')}
                    className={`px-4 py-2 rounded ${activeTab === 'list' ? 'bg-blue-100 text-blue-700 font-semibold' : 'text-slate-600'}`}
                >
                    All Pre-Orders
                </button>
                <button
                    onClick={() => setActiveTab('create')}
                    className={`px-4 py-2 rounded ${activeTab === 'create' ? 'bg-blue-100 text-blue-700 font-semibold' : 'text-slate-600'}`}
                >
                    Create New
                </button>
            </div>

            {/* List Tab */}
            {activeTab === 'list' && (
                <div className="space-y-4">
                    {/* Search & Filter */}
                    <CompactFilterBar
                        title="Pre-Order Filters"
                        subtitle="Use the shared compact pattern for searching and narrowing pre-order status."
                        onReset={clearFilters}
                        resetLabel="Reset Filters"
                        activeFilterCount={activeFilterCount}
                        summary={(
                            <div className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-900/70 dark:text-slate-300">
                                {filteredPreOrders.length} results
                            </div>
                        )}
                    >
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                            <CompactFilterField label="Search" className="md:col-span-2">
                                <CompactFilterInput
                                    type="text"
                                    placeholder="Search by ID, customer name, email, phone..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </CompactFilterField>
                            <CompactFilterField label="Status">
                                <CompactFilterSelect
                                    value={filterStatus}
                                    onChange={(e) => setFilterStatus(e.target.value)}
                                >
                                    <option value="all">All Status</option>
                                    <option value="pending">Pending</option>
                                    <option value="confirmed">Confirmed</option>
                                    <option value="partial_paid">Partially Paid</option>
                                    <option value="paid">Paid</option>
                                    <option value="stock_arrived">Stock Arrived</option>
                                    <option value="fulfilled">Fulfilled</option>
                                    <option value="cancelled">Cancelled</option>
                                </CompactFilterSelect>
                            </CompactFilterField>
                        </div>
                    </CompactFilterBar>

                    {/* Pre-Orders List */}
                    <div className="space-y-2">
                        {filteredPreOrders.length === 0 ? (
                            <div className="text-center py-8 bg-white rounded-lg border border-slate-200">
                                <p className="text-slate-500">No pre-orders found</p>
                            </div>
                        ) : (
                            filteredPreOrders.map(po => (
                                <div
                                    key={po.id}
                                    onClick={() => {
                                        setSelectedPreOrder(po);
                                        setActiveTab('detail');
                                    }}
                                    className="bg-white border border-slate-200 rounded-lg p-4 cursor-pointer hover:shadow-md transition"
                                >
                                    <div className="flex justify-between items-start">
                                        <div>
                                            <h3 className="font-semibold text-slate-800">{po.id}</h3>
                                            <p className="text-sm text-slate-600">{po.customerName}</p>
                                            <p className="text-xs text-slate-500 mt-1">{po.customerEmail || po.customerPhone}</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-lg font-bold text-slate-800">${po.totalAmount.toFixed(2)}</p>
                                            <span className={`text-xs px-2 py-1 rounded inline-block mt-1 ${
                                                po.status === 'fulfilled' ? 'bg-green-100 text-green-800' :
                                                po.status === 'cancelled' ? 'bg-red-100 text-red-800' :
                                                po.status === 'paid' ? 'bg-blue-100 text-blue-800' :
                                                'bg-yellow-100 text-yellow-800'
                                            }`}>
                                                {preorderFormatting.formatStatus(po.status)}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="mt-3 flex gap-4 text-sm">
                                        <span className="text-slate-600">Items: {po.items.length}</span>
                                        <span className="text-slate-600">Deposit: ${po.depositPaid.toFixed(2)} / ${po.depositRequired.toFixed(2)}</span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}

            {/* Create Tab */}
            {activeTab === 'create' && (
                <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                    <h2 className="text-xl font-bold">Create New Pre-Order</h2>

                    {/* Customer Info */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-semibold mb-1">Customer Name *</label>
                            <input
                                type="text"
                                value={formState.customerName}
                                onChange={(e) => setFormState(prev => ({ ...prev, customerName: e.target.value }))}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                                placeholder="Enter customer name"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-semibold mb-1">Customer ID</label>
                            <input
                                type="text"
                                value={formState.customerId}
                                onChange={(e) => setFormState(prev => ({ ...prev, customerId: e.target.value }))}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                                placeholder="Customer ID"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-semibold mb-1">Email</label>
                            <input
                                type="email"
                                value={formState.customerEmail}
                                onChange={(e) => setFormState(prev => ({ ...prev, customerEmail: e.target.value }))}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                                placeholder="Email"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-semibold mb-1">Phone</label>
                            <input
                                type="tel"
                                value={formState.customerPhone}
                                onChange={(e) => setFormState(prev => ({ ...prev, customerPhone: e.target.value }))}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                                placeholder="Phone"
                            />
                        </div>
                    </div>

                    {/* Expected Delivery Date */}
                    <div>
                        <label className="block text-sm font-semibold mb-1">Expected Delivery Date</label>
                        <input
                            type="date"
                            value={formState.expectedDeliveryDate}
                            onChange={(e) => setFormState(prev => ({ ...prev, expectedDeliveryDate: e.target.value }))}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                        />
                    </div>

                    {/* Items Section */}
                    <div>
                        <div className="flex justify-between items-center mb-2">
                            <h3 className="font-semibold text-slate-800">Pre-Order Items</h3>
                            <button
                                onClick={() => setAddProductModalOpen(true)}
                                className="flex items-center gap-1 px-3 py-1 bg-blue-500 text-white rounded text-sm hover:bg-blue-600"
                            >
                                <Plus size={16} /> Add Item
                            </button>
                        </div>

                        {formState.items.length === 0 ? (
                            <p className="text-sm text-slate-500 py-4">No items added yet</p>
                        ) : (
                            <div className="space-y-2">
                                {formState.items.map((item, idx) => (
                                    <div key={idx} className="bg-slate-50 p-3 rounded-lg flex justify-between items-center">
                                        <div className="flex-1">
                                            <p className="font-semibold text-sm text-slate-800">{item.productName}</p>
                                            <p className="text-xs text-slate-600">{item.variantName} | SKU: {item.sku}</p>
                                            <p className="text-sm text-slate-700 mt-1">
                                                {item.quantity} x ${item.unitPrice.toFixed(2)} = ${item.totalPrice.toFixed(2)}
                                            </p>
                                        </div>
                                        <button
                                            onClick={() => handleRemoveItem(idx)}
                                            className="p-1 text-red-500 hover:bg-red-100 rounded"
                                        >
                                            <Trash2 size={18} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Notes */}
                    <div>
                        <label className="block text-sm font-semibold mb-1">Notes</label>
                        <textarea
                            value={formState.notes}
                            onChange={(e) => setFormState(prev => ({ ...prev, notes: e.target.value }))}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                            rows={3}
                            placeholder="Additional notes"
                        />
                    </div>

                    {/* Summary */}
                    {formState.items.length > 0 && (
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-2">
                            <div className="flex justify-between text-sm">
                                <span className="text-slate-600">Subtotal:</span>
                                <span className="font-semibold">${calculatePreOrderTotal(formState.items).subtotal.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-sm border-b pb-2">
                                <span className="text-slate-600">Tax:</span>
                                <span className="font-semibold">${calculatePreOrderTotal(formState.items).tax.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-lg font-bold">
                                <span>Total:</span>
                                <span className="text-blue-600">${totalAmountToCalculate.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-sm border-t pt-2">
                                <span className="text-slate-600">Required Deposit ({settings.depositPercentage}%):</span>
                                <span className="font-semibold text-orange-600">${depositRequired.toFixed(2)}</span>
                            </div>
                        </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex gap-2 pt-4">
                        <button
                            onClick={handleCreatePreOrder}
                            className="flex-1 px-4 py-2 bg-green-500 text-white rounded-lg font-semibold hover:bg-green-600"
                        >
                            Create Pre-Order
                        </button>
                        <button
                            onClick={() => {
                                setFormState({
                                    customerId: '',
                                    customerName: '',
                                    customerEmail: '',
                                    customerPhone: '',
                                    items: [],
                                    expectedDeliveryDate: '',
                                    notes: ''
                                });
                            }}
                            className="px-4 py-2 bg-slate-200 text-slate-800 rounded-lg font-semibold hover:bg-slate-300"
                        >
                            Clear
                        </button>
                    </div>
                </div>
            )}

            {/* Detail Tab */}
            {activeTab === 'detail' && selectedPreOrder && (
                <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                    <div className="flex justify-between items-start">
                        <div>
                            <h2 className="text-2xl font-bold">{selectedPreOrder.id}</h2>
                            <p className="text-slate-600">{selectedPreOrder.customerName}</p>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                            selectedPreOrder.status === 'fulfilled' ? 'bg-green-100 text-green-800' :
                            selectedPreOrder.status === 'cancelled' ? 'bg-red-100 text-red-800' :
                            selectedPreOrder.status === 'paid' ? 'bg-blue-100 text-blue-800' :
                            'bg-yellow-100 text-yellow-800'
                        }`}>
                            {preorderFormatting.formatStatus(selectedPreOrder.status)}
                        </span>
                    </div>

                    {/* Customer Details */}
                    <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg">
                        <div>
                            <p className="text-xs text-slate-600">Email</p>
                            <p className="font-semibold">{selectedPreOrder.customerEmail || 'N/A'}</p>
                        </div>
                        <div>
                            <p className="text-xs text-slate-600">Phone</p>
                            <p className="font-semibold">{selectedPreOrder.customerPhone || 'N/A'}</p>
                        </div>
                        <div>
                            <p className="text-xs text-slate-600">Branch</p>
                            <p className="font-semibold">{selectedPreOrder.branchId}</p>
                        </div>
                        <div>
                            <p className="text-xs text-slate-600">Created By</p>
                            <p className="font-semibold">{selectedPreOrder.staffName || 'System'}</p>
                        </div>
                    </div>

                    {/* Items */}
                    <div>
                        <h3 className="font-bold text-slate-800 mb-2">Items</h3>
                        <div className="space-y-2">
                            {selectedPreOrder.items.map((item, idx) => (
                                <div key={idx} className="bg-slate-50 p-3 rounded-lg">
                                    <p className="font-semibold text-sm">{item.productName}</p>
                                    <p className="text-xs text-slate-600">{item.variantName} | SKU: {item.sku}</p>
                                    <p className="text-sm mt-1">{item.quantity} x ${item.unitPrice.toFixed(2)} = ${item.totalPrice.toFixed(2)}</p>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Financial Summary */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                            <p className="text-xs text-slate-600">Total Amount</p>
                            <p className="text-2xl font-bold text-blue-600">${selectedPreOrder.totalAmount.toFixed(2)}</p>
                        </div>
                        <div className="bg-orange-50 p-4 rounded-lg border border-orange-200">
                            <p className="text-xs text-slate-600">Deposit Required</p>
                            <p className="text-2xl font-bold text-orange-600">${selectedPreOrder.depositRequired.toFixed(2)}</p>
                        </div>
                        <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                            <p className="text-xs text-slate-600">Deposit Paid</p>
                            <p className="text-2xl font-bold text-green-600">${selectedPreOrder.depositPaid.toFixed(2)}</p>
                        </div>
                        <div className="bg-red-50 p-4 rounded-lg border border-red-200">
                            <p className="text-xs text-slate-600">Remaining Balance</p>
                            <p className="text-2xl font-bold text-red-600">${selectedPreOrder.remainingBalance.toFixed(2)}</p>
                        </div>
                    </div>

                    {/* Payment History */}
                    {selectedPreOrder.paymentHistory.length > 0 && (
                        <div>
                            <h3 className="font-bold text-slate-800 mb-2">Payment History</h3>
                            <div className="space-y-2">
                                {[...selectedPreOrder.paymentHistory]
                                    .sort((a, b) => parseFirebaseDate(b.date).getTime() - parseFirebaseDate(a.date).getTime())
                                    .map((payment, idx) => (
                                    <div key={idx} className="bg-slate-50 p-3 rounded-lg flex justify-between items-center">
                                        <div>
                                            <p className="font-semibold text-sm">${payment.amount.toFixed(2)}</p>
                                            <p className="text-xs text-slate-600">{payment.paymentMethod} - {formatFirebaseDate(payment.date)}</p>
                                        </div>
                                        <span className="text-xs px-2 py-1 bg-green-100 text-green-800 rounded">
                                            {preorderFormatting.formatPaymentStatus(payment.status)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Dates */}
                    {selectedPreOrder.expectedDeliveryDate && (
                        <div className="flex gap-4 text-sm">
                            <div>
                                <p className="text-slate-600">Expected Delivery</p>
                                <p className="font-semibold">{new Date(selectedPreOrder.expectedDeliveryDate).toLocaleDateString()}</p>
                            </div>
                            {selectedPreOrder.actualDeliveryDate && (
                                <div>
                                    <p className="text-slate-600">Actual Delivery</p>
                                    <p className="font-semibold">{new Date(selectedPreOrder.actualDeliveryDate).toLocaleDateString()}</p>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Notes */}
                    {selectedPreOrder.notes && (
                        <div className="bg-blue-50 p-3 rounded-lg">
                            <p className="text-xs text-slate-600">Notes</p>
                            <p className="text-sm">{selectedPreOrder.notes}</p>
                        </div>
                    )}

                    {/* Actions */}
                    <div className="flex gap-2 pt-4 border-t">
                        {selectedPreOrder.status !== 'fulfilled' && selectedPreOrder.status !== 'cancelled' && (
                            <>
                                <button
                                    onClick={() => setShowPaymentModal(true)}
                                    className="flex items-center gap-1 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600"
                                >
                                    <DollarSign size={18} /> Add Payment
                                </button>
                                {preorderStatusChecks.isEligibleForFulfillment(selectedPreOrder, settings).eligible && (
                                    <button
                                        onClick={handleFulfillPreOrder}
                                        className="flex items-center gap-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
                                    >
                                        <CheckCircle size={18} /> Fulfill
                                    </button>
                                )}
                            </>
                        )}
                        {selectedPreOrder.status !== 'fulfilled' && selectedPreOrder.status !== 'cancelled' && (
                            <button
                                onClick={() => setShowCancelModal(true)}
                                className="flex items-center gap-1 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600"
                            >
                                <XCircle size={18} /> Cancel
                            </button>
                        )}
                        <button
                            onClick={() => setActiveTab('list')}
                            className="px-4 py-2 bg-slate-200 text-slate-800 rounded-lg hover:bg-slate-300"
                        >
                            Back
                        </button>
                    </div>
                </div>
            )}

            {/* Add Product Modal */}
            {addProductModalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 max-w-md w-full space-y-4">
                        <h3 className="text-xl font-bold">Add Product to Pre-Order</h3>

                        <div>
                            <label className="block text-sm font-semibold mb-1">Select Product</label>
                            <select
                                onChange={(e) => {
                                    const product = store.products.find(p => p.id === e.target.value);
                                    setSelectedProduct(product || null);
                                    setSelectedVariant(null);
                                }}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                            >
                                <option value="">Choose product...</option>
                                {store.products.map(p => (
                                    <option key={p.id} value={p.id}>{p.name}</option>
                                ))}
                            </select>
                        </div>

                        {selectedProduct && (
                            <div>
                                <label className="block text-sm font-semibold mb-1">Select Variant</label>
                                <select
                                    onChange={(e) => {
                                        const variant = selectedProduct.variants?.find(v => v.id === e.target.value);
                                        setSelectedVariant(variant || null);
                                        if (variant) setItemPrice(variant.salePrice);
                                    }}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                                >
                                    <option value="">Choose variant...</option>
                                    {selectedProduct.variants?.map(v => (
                                        <option key={v.id} value={v.id}>{v.name}</option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <label className="block text-sm font-semibold mb-1">Quantity</label>
                                <input
                                    type="number"
                                    min="1"
                                    value={itemQuantity}
                                    onChange={(e) => setItemQuantity(parseInt(e.target.value) || 1)}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold mb-1">Unit Price</label>
                                <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={itemPrice}
                                    onChange={(e) => setItemPrice(parseFloat(e.target.value) || 0)}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                                />
                            </div>
                        </div>

                        <div className="flex gap-2">
                            <button
                                onClick={handleAddProduct}
                                className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 font-semibold"
                            >
                                Add Item
                            </button>
                            <button
                                onClick={() => {
                                    setAddProductModalOpen(false);
                                    setSelectedProduct(null);
                                    setSelectedVariant(null);
                                    setItemQuantity(1);
                                    setItemPrice(0);
                                }}
                                className="flex-1 px-4 py-2 bg-slate-200 text-slate-800 rounded-lg hover:bg-slate-300"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Payment Modal */}
            {showPaymentModal && selectedPreOrder && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 max-w-md w-full space-y-4">
                        <h3 className="text-xl font-bold">Add Payment</h3>

                        <div className="bg-blue-50 p-3 rounded-lg text-sm">
                            <p className="text-slate-600">Remaining Balance:</p>
                            <p className="text-xl font-bold text-blue-600">${selectedPreOrder.remainingBalance.toFixed(2)}</p>
                        </div>

                        <div>
                            <label className="block text-sm font-semibold mb-1">Amount</label>
                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                max={selectedPreOrder.remainingBalance}
                                value={paymentAmount}
                                onChange={(e) => setPaymentAmount(parseFloat(e.target.value) || 0)}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-semibold mb-1">Payment Method</label>
                            <select
                                value={paymentMethod}
                                onChange={(e) => setPaymentMethod(e.target.value)}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                            >
                                <option>Cash</option>
                                <option>Card</option>
                                <option>QR</option>
                                <option>Bank Transfer</option>
                            </select>
                        </div>

                        <div className="flex gap-2">
                            <button
                                onClick={handleAddPayment}
                                className="flex-1 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 font-semibold"
                            >
                                Process Payment
                            </button>
                            <button
                                onClick={() => {
                                    setShowPaymentModal(false);
                                    setPaymentAmount(0);
                                    setPaymentMethod('Cash');
                                }}
                                className="flex-1 px-4 py-2 bg-slate-200 text-slate-800 rounded-lg hover:bg-slate-300"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Cancel Modal */}
            {showCancelModal && selectedPreOrder && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 max-w-md w-full space-y-4">
                        <h3 className="text-xl font-bold">Cancel Pre-Order</h3>

                        <p className="text-sm text-slate-600">
                            Are you sure you want to cancel this pre-order? This action cannot be undone.
                        </p>

                        <div>
                            <label className="block text-sm font-semibold mb-1">Reason for Cancellation</label>
                            <textarea
                                value={cancelReason}
                                onChange={(e) => setCancelReason(e.target.value)}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                                rows={3}
                                placeholder="Enter reason..."
                            />
                        </div>

                        <div className="flex gap-2">
                            <button
                                onClick={handleCancelPreOrder}
                                className="flex-1 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 font-semibold"
                            >
                                Cancel Pre-Order
                            </button>
                            <button
                                onClick={() => {
                                    setShowCancelModal(false);
                                    setCancelReason('');
                                }}
                                className="flex-1 px-4 py-2 bg-slate-200 text-slate-800 rounded-lg hover:bg-slate-300"
                            >
                                Keep
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

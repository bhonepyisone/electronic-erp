
import React, { useState, useMemo, useEffect } from 'react';
import type { AppStore, Customer, BankInfo, SaleTransaction } from '../types';
import { Table, Button, Tag as AntdTag } from 'antd';
import CompactTabs from './CompactTabs';
import CompactFilterBar, { CompactFilterField, CompactFilterInput, CompactFilterSelect } from './CompactFilterBar';
import { useModal as useEntityModal } from './modals/ModalContext';
import { formatCurrency, getCurrencyConfigFromSettings } from '../utils/currencyFormatter';
import { auth } from '../firebase';
import { sendPasswordResetEmail } from 'firebase/auth';

const parseSaleDate = (value: unknown): Date | null => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (value && typeof value === 'object' && 'toDate' in (value as Record<string, unknown>)) {
    const converter = (value as { toDate?: () => Date }).toDate;
    if (typeof converter === 'function') {
      const converted = converter();
      return Number.isNaN(converted.getTime()) ? null : converted;
    }
  }

  const parsed = new Date(String(value ?? ''));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const CRM: React.FC<{ store: AppStore }> = ({ store }) => {
  const { customers, sales, addCustomer, updateCustomer, deleteCustomer, currentUser } = store;
  const currencyConfig = getCurrencyConfigFromSettings(store.appSettings);
  const formatMoney = (amount: number) => formatCurrency(amount, currencyConfig);
  
  // Debug sales data
  useEffect(() => {
      console.log('👥 CRM - Sales data:', {
          totalSales: sales.length,
          sampleSales: sales.slice(0, 2).map(s => ({
              id: s.id,
              date: s.date,
              customerName: s.customerName,
              totalAmount: s.totalAmount,
              customerId: s.customerId
          }))
      });
  }, [sales]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [tagFilter, setTagFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [minDebt, setMinDebt] = useState('');
  const [maxDebt, setMaxDebt] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' }>({ key: 'name', direction: 'asc' });
  
  // Entity modal hook
  const { openModal: openEntityModal } = useEntityModal();
  
  const userRole = currentUser?.role;
  const canEdit = userRole === 'super-admin' || userRole === 'admin' || userRole === 'business-owner';
  const canViewProfile = canEdit;

  const allTags = useMemo(
    () => ['all', ...Array.from(new Set(customers.flatMap(c => c.tags ?? [])))],
    [customers]
  );

  const filteredCustomers = useMemo(() => 
    customers.filter(c => {
      const customerTags = c.tags ?? [];
      const customerType = c.type ?? 'retail';
      return (
        (c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.email.toLowerCase().includes(searchTerm.toLowerCase())) &&
        (tagFilter === 'all' || customerTags.includes(tagFilter)) &&
        (typeFilter === 'all' || customerType === typeFilter) &&
        (minDebt === '' || c.creditBalance >= parseFloat(minDebt)) &&
        (maxDebt === '' || c.creditBalance <= parseFloat(maxDebt))
      );
    }).sort((a, b) => {
        if (sortConfig.key === 'debt') {
            return sortConfig.direction === 'asc' ? a.creditBalance - b.creditBalance : b.creditBalance - a.creditBalance;
        }
        if (sortConfig.key === 'joined') {
            // Using ID as proxy for joined date since ID is timestamp based in this implementation
            return sortConfig.direction === 'asc' ? a.id.localeCompare(b.id) : b.id.localeCompare(a.id);
        }
        // Name sort
        const nameA = a.name.toLowerCase();
        const nameB = b.name.toLowerCase();
        if (nameA < nameB) return sortConfig.direction === 'asc' ? -1 : 1;
        if (nameA > nameB) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
    })
  , [customers, searchTerm, tagFilter, typeFilter, minDebt, maxDebt, sortConfig]);

  const openAddModal = () => {
    setEditingCustomer(null);
    setIsModalOpen(true);
  };

  const openEditModal = (customer: Customer) => {
    setEditingCustomer(customer);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingCustomer(null);
  };

  const clearFilters = () => {
      setSearchTerm('');
      setTagFilter('all');
      setTypeFilter('all');
      setMinDebt('');
      setMaxDebt('');
      setSortConfig({ key: 'name', direction: 'asc' });
  }
  const activeFilterCount =
    (searchTerm.trim() ? 1 : 0) +
    (tagFilter !== 'all' ? 1 : 0) +
    (typeFilter !== 'all' ? 1 : 0) +
    (minDebt !== '' ? 1 : 0) +
    (maxDebt !== '' ? 1 : 0) +
    (sortConfig.key !== 'name' || sortConfig.direction !== 'asc' ? 1 : 0);

  // Rest of the component continues here
  // The customer view modal is now handled by the global entity modal system
  
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        {canEdit && <Button type="primary" onClick={openAddModal}>Add Customer</Button>}
      </div>

      <CompactFilterBar
        title="Filter Customers"
        subtitle="Keep the customer list dense while still covering search, segment, debt, and sort."
        onReset={clearFilters}
        resetLabel="Reset Filters"
        activeFilterCount={activeFilterCount}
        summary={(
          <div className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-900/70 dark:text-slate-300">
            {filteredCustomers.length} of {customers.length}
          </div>
        )}
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <CompactFilterField label="Search" className="lg:col-span-2">
            <CompactFilterInput
              type="text"
              placeholder="Search by name, email or phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </CompactFilterField>
          <CompactFilterField label="Type">
            <CompactFilterSelect value={typeFilter} onChange={e => setTypeFilter(e.target.value)}>
              <option value="all">All Types</option>
              <option value="retail">Retail</option>
              <option value="wholesale">Wholesale</option>
            </CompactFilterSelect>
          </CompactFilterField>
          <CompactFilterField label="Tag">
            <CompactFilterSelect value={tagFilter} onChange={e => setTagFilter(e.target.value)}>
              {allTags.map(tag => <option key={tag} value={tag} className="capitalize">{tag === 'all' ? 'All Tags' : tag}</option>)}
            </CompactFilterSelect>
          </CompactFilterField>
          <CompactFilterField label="Sort By">
            <CompactFilterSelect value={`${sortConfig.key}-${sortConfig.direction}`} onChange={e => { const [key, direction] = e.target.value.split('-'); setSortConfig({ key, direction: direction as 'asc'|'desc' })}}>
              <option value="name-asc">Name (A-Z)</option>
              <option value="name-desc">Name (Z-A)</option>
              <option value="joined-desc">Newest First</option>
              <option value="joined-asc">Oldest First</option>
              <option value="debt-desc">Highest Debt</option>
            </CompactFilterSelect>
          </CompactFilterField>
          <CompactFilterField label="Min Debt">
            <CompactFilterInput type="number" placeholder="0" value={minDebt} onChange={e => setMinDebt(e.target.value)} />
          </CompactFilterField>
          <CompactFilterField label="Max Debt">
            <CompactFilterInput type="number" placeholder="Max Debt" value={maxDebt} onChange={e => setMaxDebt(e.target.value)} />
          </CompactFilterField>
        </div>
      </CompactFilterBar>

      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-x-auto">
        <Table 
          size="small"
          dataSource={filteredCustomers}
          columns={[{
            title: 'ID',
            dataIndex: 'id',
            key: 'id',
            render: (id: string) => (
              <span className="font-mono text-xs text-slate-500">{id}</span>
            ),
          }, {
            title: 'Name',
            dataIndex: 'name',
            key: 'name',
            render: (name: string, record: Customer) => (
              canViewProfile ? (
                <Button 
                  type="link"
                  onClick={() => openEntityModal('customer', record.id)}
                  className="text-indigo-600 p-0 h-auto"
                >
                  {name}
                </Button>
              ) : (
                <span className="text-slate-600 dark:text-slate-300">{name}</span>
              )
            ),
          }, {
            title: 'Contact',
            key: 'contact',
            render: (_, record: Customer) => (
              <div className="text-slate-500 dark:text-slate-400 text-sm">
                <div>{record.email}</div>
                <div>{record.phone}</div>
              </div>
            ),
          }, {
            title: 'Type',
            dataIndex: 'type',
            key: 'type',
            render: (type: string) => (
              <AntdTag 
                color={type === 'wholesale' ? 'purple' : 'green'}
                className="text-xs font-semibold"
              >
                {type}
              </AntdTag>
            ),
          }, {
            title: 'Credit Balance',
            dataIndex: 'creditBalance',
            key: 'creditBalance',
            render: (balance: number) => (
              <span className={`font-bold ${balance > 0 ? 'text-red-500' : 'text-slate-700 dark:text-slate-300'}`}>
                {balance > 0 ? '-' : ''}{formatMoney(balance)}
              </span>
            ),
          }, {
            title: 'Tags',
            key: 'tags',
            render: (_, record: Customer) => (
              <div className="flex flex-wrap gap-1">
                {(record.tags ?? []).map(tag => (
                  <AntdTag key={tag} color="blue" className="text-xs">
                    {tag}
                  </AntdTag>
                ))}
              </div>
            ),
          }, {
            title: 'Actions',
            key: 'actions',
            render: (_, record: Customer) => (
              <div className="flex space-x-2">
                {canEdit && (
                  <>
                    <Button onClick={() => openEditModal(record)} size="small">Edit</Button>
                    <Button onClick={() => deleteCustomer(record.id)} size="small" danger>Delete</Button>
                  </>
                )}
              </div>
            ),
          }]}
          rowKey="id"
          pagination={{ pageSize: 10, showSizeChanger: true }}
        />
      </div>

      {isModalOpen && canEdit && <CustomerFormModal customer={editingCustomer} onClose={closeModal} onSave={(data) => {
          if (editingCustomer) updateCustomer({ ...editingCustomer, ...data });
          else addCustomer(data);
          closeModal();
      }} store={store} />}
    </div>
  );
};

const CustomerFormModal: React.FC<{
  customer: Customer | null;
  onClose: () => void;
  onSave: (data: unknown) => void;
  store: AppStore;
}> = ({ customer, onClose, onSave, store }) => {
  const currencyConfig = getCurrencyConfigFromSettings(store.appSettings);
  const formatMoney = (amount: number) => formatCurrency(amount, currencyConfig);
  const [activeTab, setActiveTab] = useState<'general' | 'contact' | 'financials' | 'loyalty' | 'banking' | 'history' | 'security'>('general');
  const [resettingPassword, setResettingPassword] = useState(false);
  const [formData, setFormData] = useState({
    name: customer?.name || '', 
    email: customer?.email || '', 
    phone: customer?.phone || '',
    address: customer?.address || '', 
    type: customer?.type || 'retail' as 'retail'|'wholesale',
    tags: customer?.tags.join(', ') || '',
    creditLimit: customer?.creditLimit || 0,
    status: customer?.status || 'approved',
    bankInfo: customer?.bankInfo ?? [],
    // Loyalty Program Fields
    loyaltyPoints: customer?.loyaltyPoints || 0,
    loyaltyTier: customer?.loyaltyTier || 'Bronze' as 'Bronze' | 'Silver' | 'Gold' | 'Platinum'
  });

  const customerSales = useMemo(() => {
    if (!customer) return [] as SaleTransaction[];
    const email = customer.email || formData.email;
    const matches = store.sales.filter((sale) => {
      const matchesId = sale.customerId && (sale.customerId === customer.id || sale.customerId === customer.customerId);
      const matchesEmail = email && sale.customerEmail === email;
      return matchesId || matchesEmail;
    }) as SaleTransaction[];
    return matches.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [store.sales, customer, formData.email]);

  const totalSpent = customerSales.reduce((sum, sale) => sum + sale.totalAmount, 0);
  const lastOrderDate = customerSales.length > 0 ? new Date(customerSales[0].date).toLocaleDateString() : 'No orders yet';

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const value = e.target.type === 'number' ? parseFloat(e.target.value) : e.target.value;
    setFormData(prev => ({ ...prev, [e.target.name]: value }));
  };

  const handlePasswordReset = async () => {
    if (!formData.email) return;
    try {
      setResettingPassword(true);
      await sendPasswordResetEmail(auth, formData.email);
      alert('Password reset email sent.');
    } catch (error) {
      console.error('Error sending password reset:', error);
      alert('Failed to send password reset email.');
    } finally {
      setResettingPassword(false);
    }
  };

  const updateBankInfo = (index: number, field: keyof BankInfo, value: string | boolean) => {
    setFormData(prev => {
      const nextBankInfo = [...prev.bankInfo];
      const updated = { ...nextBankInfo[index], [field]: value };
      if (field === 'isDefault' && value === true) {
        for (let i = 0; i < nextBankInfo.length; i += 1) {
          nextBankInfo[i] = { ...nextBankInfo[i], isDefault: i === index };
        }
      } else {
        nextBankInfo[index] = updated;
      }
      return { ...prev, bankInfo: nextBankInfo };
    });
  };

  const addBankInfo = () => {
    setFormData(prev => ({
      ...prev,
      bankInfo: [
        ...prev.bankInfo,
        {
          id: `bank_${Date.now()}`,
          bankName: '',
          accountNumber: '',
          accountHolder: '',
          isDefault: prev.bankInfo.length === 0
        }
      ]
    }));
  };

  const removeBankInfo = (index: number) => {
    setFormData(prev => {
      const nextBankInfo = prev.bankInfo.filter((_, i) => i !== index);
      if (nextBankInfo.length > 0 && !nextBankInfo.some(item => item.isDefault)) {
        nextBankInfo[0] = { ...nextBankInfo[0], isDefault: true };
      }
      return { ...prev, bankInfo: nextBankInfo };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalData = { 
        ...formData, 
        tags: typeof formData.tags === 'string' ? formData.tags.split(',').map(t => t.trim()).filter(Boolean) : formData.tags,
        loyaltyPoints: parseInt(formData.loyaltyPoints.toString()) || 0,
        loyaltyTier: formData.loyaltyTier
    };
    onSave(finalData);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-0 sm:p-4">
      <div className="bg-white dark:bg-slate-800 sm:rounded-lg shadow-xl w-full h-full sm:h-[90vh] md:max-w-5xl flex flex-col overflow-hidden relative">
        
        {/* Header */}
        <div className="p-4 sm:p-6 border-b dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-900/50 shrink-0">
            <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">{customer ? 'Edit Customer Profile' : 'New Customer Profile'}</h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Manage customer details, contacts, and credit settings.</p>
            </div>
            <Button className="text-slate-400 hover:text-slate-600 text-3xl leading-none px-2 h-auto p-0" type="text" onClick={onClose}>&times;</Button>
        </div>

        {/* Tabs */}
        <div className="w-full overflow-hidden">
          <CompactTabs 
            tabs={[
              { id: 'general', label: 'General' },
              { id: 'contact', label: 'Contact' },
              { id: 'financials', label: 'Financials' },
              { id: 'loyalty', label: 'Loyalty' },
              { id: 'banking', label: 'Banking' },
              { id: 'history', label: 'History' },
              { id: 'security', label: 'Security' }
            ]}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            className="bg-white dark:bg-slate-800 px-2 sm:px-6 w-full"
          />
        </div>
        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50 dark:bg-slate-900/30">
            <form id="customer-form" onSubmit={handleSubmit} className="space-y-6">
                
                {activeTab === 'general' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="md:col-span-2">
                            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Full Name</label>
                            <input type="text" name="name" value={formData.name} onChange={handleChange} placeholder="e.g. John Doe" required className="input-field w-full" />
                        </div>
                        
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Customer Type</label>
                            <select name="type" value={formData.type} onChange={handleChange} className="input-field w-full">
                                <option value="retail">Retail Customer</option>
                                <option value="wholesale">Wholesale / Business</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Tags</label>
                            <input type="text" name="tags" value={formData.tags} onChange={handleChange} placeholder="VIP, Local, etc. (comma separated)" className="input-field w-full" />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Status</label>
                            <select name="status" value={formData.status} onChange={handleChange} className="input-field w-full">
                                <option value="approved">Approved</option>
                                <option value="pending">Pending</option>
                                <option value="blocked">Blocked</option>
                            </select>
                        </div>
                        {customer && (
                            <div className="md:col-span-2">
                                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">System ID</label>
                                <input type="text" value={customer.customerId || customer.id} readOnly className="input-field w-full bg-slate-100 dark:bg-slate-700 text-slate-500 cursor-not-allowed font-mono text-xs" />
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'contact' && (
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Email Address</label>
                                <input type="email" name="email" value={formData.email} onChange={handleChange} placeholder="john@example.com" className="input-field w-full" />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Phone Number</label>
                                <input type="tel" name="phone" value={formData.phone} onChange={handleChange} placeholder="+1 234 567 890" className="input-field w-full" />
                            </div>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Billing / Shipping Address</label>
                            <textarea name="address" value={formData.address} onChange={handleChange} placeholder="Full address..." rows={4} className="input-field w-full"></textarea>
                        </div>
                    </div>
                )}

                {activeTab === 'financials' && (
                    <div className="space-y-6">
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
                            <h3 className="font-bold text-slate-900 dark:text-white mb-4 border-b pb-2 dark:border-slate-700">Credit Settings</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Credit Limit ({currencyConfig.symbol})</label>
                                    <input type="number" name="creditLimit" value={formData.creditLimit} onChange={handleChange} className="input-field w-full font-bold text-lg" />
                                    <p className="text-xs text-slate-500 mt-1">Maximum allowed debt for this customer. Set to 0 for no limit.</p>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Current Balance</label>
                                    <div className={`input-field w-full bg-slate-100 dark:bg-slate-700 flex items-center font-mono font-bold text-lg ${customer && customer.creditBalance > 0 ? 'text-red-600' : 'text-slate-600 dark:text-slate-300'}`}>
                                        {formatMoney(customer?.creditBalance || 0)}
                                    </div>
                                    <p className="text-xs text-slate-500 mt-1">Calculated automatically from sales and payments.</p>
                                </div>
                            </div>
                        </div>
                        
                        <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-100 dark:border-blue-800">
                            <div className="flex items-start gap-3">
                                <div className="p-2 bg-blue-100 dark:bg-blue-800 rounded-full text-blue-600 dark:text-blue-200">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                </div>
                                <div>
                                    <h4 className="font-bold text-sm text-blue-900 dark:text-blue-100">Financial Policy</h4>
                                    <p className="text-xs text-blue-800 dark:text-blue-300 mt-1">
                                        Customers over their credit limit will be flagged during POS checkout. Ensure credit limits are reviewed periodically based on payment history.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'loyalty' && (
                    <div className="space-y-6">
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
                            <h3 className="font-bold text-slate-900 dark:text-white mb-4 border-b pb-2 dark:border-slate-700">Loyalty Program Settings</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Current Points</label>
                                    <input 
                                        type="number" 
                                        name="loyaltyPoints" 
                                        value={formData.loyaltyPoints} 
                                        onChange={handleChange} 
                                        className="input-field w-full font-bold text-lg" 
                                        min="0"
                                    />
                                    <p className="text-xs text-slate-500 mt-1">Total loyalty points accumulated by this customer.</p>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Current Tier</label>
                                    <select 
                                        name="loyaltyTier" 
                                        value={formData.loyaltyTier} 
                                        onChange={handleChange} 
                                        className="input-field w-full font-bold text-lg"
                                    >
                                        <option value="Bronze">Bronze</option>
                                        <option value="Silver">Silver</option>
                                        <option value="Gold">Gold</option>
                                        <option value="Platinum">Platinum</option>
                                    </select>
                                    <p className="text-xs text-slate-500 mt-1">Current loyalty tier based on points.</p>
                                </div>
                            </div>
                        </div>
                        
                        <div className="p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-100 dark:border-purple-800">
                            <div className="flex items-start gap-3">
                                <div className="p-2 bg-purple-100 dark:bg-purple-800 rounded-full text-purple-600 dark:text-purple-200">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>
                                </div>
                                <div>
                                    <h4 className="font-bold text-sm text-purple-900 dark:text-purple-100">Loyalty Program Information</h4>
                                    <p className="text-xs text-purple-800 dark:text-purple-300 mt-1">
                                        Adjust loyalty points and tiers manually for this customer. Points are typically earned automatically through purchases.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'banking' && (
                    <div className="space-y-6">
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="font-bold text-slate-900 dark:text-white">Banking Info</h3>
                                <Button onClick={addBankInfo} size="small">Add Bank</Button>
                            </div>
                            {formData.bankInfo.length === 0 ? (
                                <p className="text-sm text-slate-500">No banking info saved yet.</p>
                            ) : (
                                <div className="space-y-4">
                                    {formData.bankInfo.map((bank, index) => (
                                        <div key={bank.id} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Bank Name</label>
                                                <input
                                                    type="text"
                                                    value={bank.bankName}
                                                    onChange={(e) => updateBankInfo(index, 'bankName', e.target.value)}
                                                    className="input-field w-full"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Account Number</label>
                                                <input
                                                    type="text"
                                                    value={bank.accountNumber}
                                                    onChange={(e) => updateBankInfo(index, 'accountNumber', e.target.value)}
                                                    className="input-field w-full"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Account Holder</label>
                                                <input
                                                    type="text"
                                                    value={bank.accountHolder}
                                                    onChange={(e) => updateBankInfo(index, 'accountHolder', e.target.value)}
                                                    className="input-field w-full"
                                                />
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <input
                                                    type="checkbox"
                                                    checked={bank.isDefault}
                                                    onChange={(e) => updateBankInfo(index, 'isDefault', e.target.checked)}
                                                />
                                                <span className="text-xs text-slate-600">Default</span>
                                                <Button onClick={() => removeBankInfo(index)} size="small" danger>
                                                    Remove
                                                </Button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="bg-white dark:bg-slate-800 p-6 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
                            <h3 className="font-bold text-slate-900 dark:text-white mb-4">Payment Methods</h3>
                            {customer?.paymentMethods && customer.paymentMethods.length > 0 ? (
                                <div className="space-y-3">
                                    {customer.paymentMethods.map(method => (
                                        <div key={method.id} className="flex justify-between items-center p-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg text-sm">
                                            <div>
                                                <p className="font-semibold">{method.maskedCardNumber}</p>
                                                <p className="text-xs text-slate-500">Expires {method.expiryMonth}/{method.expiryYear}</p>
                                            </div>
                                            {method.isDefault && (
                                                <span className="text-xs px-2 py-1 bg-green-100 text-green-800 rounded-full">Default</span>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-sm text-slate-500">No saved payment methods.</p>
                            )}
                        </div>
                    </div>
                )}

                {activeTab === 'history' && (
                    <div className="space-y-6">
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
                            <h3 className="font-bold text-slate-900 dark:text-white mb-4">Buying History</h3>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="p-4 bg-slate-100 dark:bg-slate-700/50 rounded-lg">
                                    <p className="text-xs uppercase text-slate-500">Total Orders</p>
                                    <p className="text-xl font-bold">{customerSales.length}</p>
                                </div>
                                <div className="p-4 bg-slate-100 dark:bg-slate-700/50 rounded-lg">
                                    <p className="text-xs uppercase text-slate-500">Total Spent</p>
                                    <p className="text-xl font-bold">{formatMoney(totalSpent)}</p>
                                </div>
                                <div className="p-4 bg-slate-100 dark:bg-slate-700/50 rounded-lg">
                                    <p className="text-xs uppercase text-slate-500">Last Order</p>
                                    <p className="text-xl font-bold">{lastOrderDate}</p>
                                </div>
                            </div>
                            {customerSales.length === 0 ? (
                                <p className="text-sm text-slate-500 mt-4">No orders found for this customer.</p>
                            ) : (
                                <div className="mt-4 space-y-2">
                                    {customerSales.slice(0, 5).map(sale => (
                                        <div key={sale.id} className="flex justify-between items-center text-sm border-b border-slate-200 dark:border-slate-700 pb-2">
                                            <div>
                                                <p className="font-semibold">Sale #{sale.id.slice(0, 8)}</p>
                                                <p className="text-xs text-slate-500">{parseSaleDate(sale.date)?.toLocaleDateString() || 'N/A'}</p>
                                            </div>
                                            <p className="font-semibold">{formatMoney(sale.totalAmount)}</p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {activeTab === 'security' && (
                    <div className="space-y-6">
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
                            <h3 className="font-bold text-slate-900 dark:text-white mb-2">Password</h3>
                            <p className="text-sm text-slate-500 mb-4">
                                Passwords are managed through the customer account. You can send a reset email to the customer.
                            </p>
                            <div className="flex items-center gap-3">
                                <span className="text-lg tracking-widest">••••••••</span>
                                <Button
                                    onClick={handlePasswordReset}
                                    disabled={!formData.email || resettingPassword || !customer}
                                >
                                    {resettingPassword ? 'Sending...' : 'Send Reset Email'}
                                </Button>
                            </div>
                            {!customer && (
                                <p className="text-xs text-slate-500 mt-3">
                                    Save the customer first, then send the password reset email.
                                </p>
                            )}
                        </div>
                    </div>
                )}
            </form>
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-6 border-t dark:border-slate-700 bg-white dark:bg-slate-800 flex justify-between items-center shrink-0">
            <div className="text-sm text-slate-500 italic hidden sm:block">
                {activeTab === 'general' ? 'Start with basic information.' :
                 activeTab === 'contact' ? 'Ensure contact info is accurate.' :
                 activeTab === 'financials' ? 'Manage credit limits responsibly.' :
                 activeTab === 'loyalty' ? 'Manage loyalty program settings.' :
                 activeTab === 'banking' ? 'Capture banking details for payments.' :
                 activeTab === 'history' ? 'Review buying history and spend.' :
                 'Manage account security.'}
            </div>
            <div className="flex gap-4 w-full sm:w-auto justify-end">
                <button type="button" onClick={onClose} className="btn btn-secondary flex-1 sm:flex-none">Cancel</button>
                <button type="submit" form="customer-form" className="btn btn-primary px-8 flex-1 sm:flex-none">Save Profile</button>
            </div>
        </div>
      </div>
    </div>
  );
};

export default CRM;

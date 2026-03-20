
import React, { useState, useMemo, useEffect } from 'react';
import type { AppStore, Customer } from '../types';
import { Table, Button, Tag as AntdTag } from 'antd';
import CompactTabs from './CompactTabs';
import { useModal as useEntityModal } from './modals/ModalContext';
const CRM: React.FC<{ store: AppStore }> = ({ store }) => {
  const { customers, sales, addCustomer, updateCustomer, deleteCustomer, currentUser } = store;
  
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

  const allTags = useMemo(() => ['all', ...Array.from(new Set(customers.flatMap(c => c.tags)))], [customers]);

  const filteredCustomers = useMemo(() => 
    customers.filter(c => 
      (c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.email.toLowerCase().includes(searchTerm.toLowerCase())) &&
      (tagFilter === 'all' || c.tags.includes(tagFilter)) &&
      (typeFilter === 'all' || c.type === typeFilter) &&
      (minDebt === '' || c.creditBalance >= parseFloat(minDebt)) &&
      (maxDebt === '' || c.creditBalance <= parseFloat(maxDebt))
    ).sort((a, b) => {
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

  // Rest of the component continues here
  // The customer view modal is now handled by the global entity modal system
  
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        {canEdit && <Button type="primary" onClick={openAddModal}>Add Customer</Button>}
      </div>

      <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
        <div className="flex justify-between items-center mb-4 border-b border-slate-100 dark:border-slate-700 pb-2">
            <h2 className="text-sm font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Filter Customers</h2>
            <Button type="link" size="small" className="text-xs text-indigo-600 hover:underline h-auto p-0" onClick={clearFilters}>Reset Filters</Button>
        </div>

        <div className="flex flex-col gap-4">
            {/* Search Row */}
            <div className="w-full">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Search</label>
                <input type="text" placeholder="Search by name, email or phone..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="input-field w-full" />
            </div>

            {/* Filters Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Type</label>
                    <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="input-field w-full">
                        <option value="all">All Types</option>
                        <option value="retail">Retail</option>
                        <option value="wholesale">Wholesale</option>
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Tag</label>
                    <select value={tagFilter} onChange={e => setTagFilter(e.target.value)} className="input-field w-full">
                        {allTags.map(tag => <option key={tag} value={tag} className="capitalize">{tag === 'all' ? 'All Tags' : tag}</option>)}
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Min Debt</label>
                    <input type="number" placeholder="0" value={minDebt} onChange={e => setMinDebt(e.target.value)} className="input-field w-full" />
                </div>
                <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Max Debt</label>
                    <input type="number" placeholder="Max Debt" value={maxDebt} onChange={e => setMaxDebt(e.target.value)} className="input-field w-full" />
                </div>
                <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Sort By</label>
                    <select value={`${sortConfig.key}-${sortConfig.direction}`} onChange={e => { const [key, direction] = e.target.value.split('-'); setSortConfig({ key, direction: direction as 'asc'|'desc' })}} className="input-field w-full">
                        <option value="name-asc">Name (A-Z)</option>
                        <option value="name-desc">Name (Z-A)</option>
                        <option value="joined-desc">Newest First</option>
                        <option value="joined-asc">Oldest First</option>
                        <option value="debt-desc">Highest Debt</option>
                    </select>
                </div>
            </div>
        </div>
      </div>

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
              <Button 
                type="link"
                onClick={() => openEntityModal('customer', record.id)}
                className="text-indigo-600 p-0 h-auto"
              >
                {name}
              </Button>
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
                {balance > 0 ? '-' : ''}{store.appSettings.financials.currencySymbol}{balance.toFixed(2)}
              </span>
            ),
          }, {
            title: 'Tags',
            key: 'tags',
            render: (_, record: Customer) => (
              <div className="flex flex-wrap gap-1">
                {record.tags.map(tag => (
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
  const [activeTab, setActiveTab] = useState<'general' | 'contact' | 'financials' | 'loyalty'>('general');
  const [formData, setFormData] = useState({
    name: customer?.name || '', 
    email: customer?.email || '', 
    phone: customer?.phone || '',
    address: customer?.address || '', 
    type: customer?.type || 'retail' as 'retail'|'wholesale',
    tags: customer?.tags.join(', ') || '',
    creditLimit: customer?.creditLimit || 0,
    // Loyalty Program Fields
    loyaltyPoints: customer?.loyaltyPoints || 0,
    loyaltyTier: customer?.loyaltyTier || 'Bronze' as 'Bronze' | 'Silver' | 'Gold' | 'Platinum'
  });
  
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const value = e.target.type === 'number' ? parseFloat(e.target.value) : e.target.value;
    setFormData(prev => ({ ...prev, [e.target.name]: value }));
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
              { id: 'loyalty', label: 'Loyalty' }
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
                        {customer && (
                            <div className="md:col-span-2">
                                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">System ID</label>
                                <input type="text" value={customer.id} readOnly className="input-field w-full bg-slate-100 dark:bg-slate-700 text-slate-500 cursor-not-allowed font-mono text-xs" />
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
                                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Credit Limit ({store.appSettings.financials.currencySymbol})</label>
                                    <input type="number" name="creditLimit" value={formData.creditLimit} onChange={handleChange} className="input-field w-full font-bold text-lg" />
                                    <p className="text-xs text-slate-500 mt-1">Maximum allowed debt for this customer. Set to 0 for no limit.</p>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Current Balance</label>
                                    <div className={`input-field w-full bg-slate-100 dark:bg-slate-700 flex items-center font-mono font-bold text-lg ${customer && customer.creditBalance > 0 ? 'text-red-600' : 'text-slate-600 dark:text-slate-300'}`}>
                                        {store.appSettings.financials.currencySymbol}{customer?.creditBalance.toFixed(2) || '0.00'}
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
            </form>
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-6 border-t dark:border-slate-700 bg-white dark:bg-slate-800 flex justify-between items-center shrink-0">
            <div className="text-sm text-slate-500 italic hidden sm:block">
                {activeTab === 'general' ? 'Start with basic information.' : activeTab === 'contact' ? 'Ensure contact info is accurate.' : activeTab === 'financials' ? 'Manage credit limits responsibly.' : 'Manage loyalty program settings.'}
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

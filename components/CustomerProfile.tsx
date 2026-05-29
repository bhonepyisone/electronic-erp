
import React, { useState } from 'react';
import type { Customer, SaleTransaction, CustomerNote, CustomerActivity, AppStore } from '../types';
import { Table, Button, Tag, message } from 'antd';
import CompactTabs from './CompactTabs';
import { Icon } from './icons';
import { formatCurrency, getCurrencyConfigFromSettings } from '../utils/currencyFormatter';
import { parseFirebaseDate, formatFirebaseDate } from '../utils/dateUtils';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { logActivity, getCustomerActivity } from '../services/activityLog.service';
import ActivityTimeline from './ActivityTimeline';

const CustomerProfile: React.FC<{  customer: Customer;
  sales: SaleTransaction[];
  onBack: () => void;
  onAddNote: (text: string) => void;
  updateCustomer: (customer: Customer) => void;
  store: AppStore;
  onCreateSale: () => void;
  onProcessPayment: (customerId: string, amount: number, notes?: string) => void;
}> = ({ customer, sales, onBack, onAddNote, updateCustomer, store, onCreateSale, onProcessPayment }) => {
  const { appSettings } = store;
  const [activeTab, setActiveTab] = useState<'overview' | 'orders' | 'financials' | 'notes' | 'activity'>('overview');
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);

  const BLOCKED_TAG = 'Blocked';

  // --- Metrics & Data Prep ---
  const totalSpent = sales.reduce((sum, sale) => sum + sale.totalAmount, 0);
  const avgSpent = sales.length > 0 ? totalSpent / sales.length : 0;
  const lastPurchaseDate = sales.length > 0 ? new Date(Math.max(...sales.map(s => parseFirebaseDate(s.date).getTime()))) : null;
  
  // Credit Metrics
  const creditUsage = customer.creditLimit > 0 ? (customer.creditBalance / customer.creditLimit) * 100 : 0;
  const isOverLimit = customer.creditBalance > customer.creditLimit;
  
  // Spending Chart Data — group sales by month
  const spendingByMonth = React.useMemo(() => {
    const monthMap: Record<string, number> = {};
    const now = new Date();
    // Init last 12 months
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthMap[key] = 0;
    }
    sales.forEach(sale => {
      const d = parseFirebaseDate(sale.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (monthMap[key] !== undefined) {
        monthMap[key] += sale.totalAmount;
      }
    });
    return Object.entries(monthMap).map(([month, amount]) => ({
      month,
      amount: Math.round(amount * 100) / 100,
    }));
  }, [sales]);
  
  const handleSendEmail = () => {
      window.location.href = `mailto:${customer.email}`;
  };

  const handleBlockCustomer = async () => {
      if(confirm("Are you sure you want to mark this customer as Blocked?")) {
          const currentTags = customer.tags || [];
          const newTags = currentTags.includes(BLOCKED_TAG) 
              ? currentTags 
              : [...currentTags, BLOCKED_TAG];
          try {
              await updateCustomer({ 
                  ...customer, 
                  tags: newTags,
                  status: 'blocked',
                  updatedAt: new Date()
              });
              logActivity(customer.id, 'blocked', store.currentUser?.id || '', store.currentUser?.name || 'Unknown', 'Customer blocked via profile');
          } catch (error) {
              console.error('Error blocking customer:', error);
              message.error('Failed to block customer');
          }
      }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Navigation Bar */}
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="flex items-center text-slate-500 hover:text-indigo-600 transition-colors gap-2 group">
            <div className="p-2 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 group-hover:border-indigo-300">
                <ArrowLeftIcon className="h-4 w-4" />
            </div>
            <span className="font-medium">Back to List</span>
        </button>
      </div>

      {/* Profile Header Card */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="h-32 bg-gradient-to-r from-indigo-500 to-purple-600 relative">
              <div className="absolute -bottom-10 left-8">
                  <div className="h-24 w-24 rounded-2xl bg-white dark:bg-slate-800 p-1 shadow-lg">
                      <div className="h-full w-full bg-slate-100 dark:bg-slate-700 rounded-xl flex items-center justify-center text-3xl font-bold text-slate-400">
                          {customer.name.charAt(0).toUpperCase()}
                      </div>
                  </div>
              </div>
          </div>
          <div className="pt-12 pb-6 px-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-3">
                      {customer.name}
                      {customer.type === 'wholesale' && <span className="px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300 text-xs font-bold uppercase tracking-wide">Wholesale</span>}
                  </h1>
                  <div className="flex flex-wrap gap-4 mt-2 text-sm text-slate-500 dark:text-slate-400">
                      <span className="flex items-center gap-1.5"><MailIcon className="h-4 w-4"/> {customer.email}</span>
                      <span className="flex items-center gap-1.5"><PhoneIcon className="h-4 w-4"/> {customer.phone}</span>
                      <span className="flex items-center gap-1.5"><MapPinIcon className="h-4 w-4"/> {customer.address || 'No Address'}</span>
                  </div>
              </div>
              <div className="flex flex-col items-end gap-2">
                  <div className="flex gap-2">
                      {customer.tags.map(tag => (
                          <span key={tag} className={`px-3 py-1 rounded-full text-xs font-medium border border-slate-200 dark:border-slate-600 ${tag === 'Blocked' ? 'bg-red-100 text-red-700' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>
                              {tag}
                          </span>
                      ))}
                  </div>
                  <p className="text-xs text-slate-400">Customer ID: <span className="font-mono">{customer.id}</span></p>
              </div>
          </div>
          
          {/* Tabs Navigation */}
          <div className="px-8 pb-6 border-b border-slate-100 dark:border-slate-700/50 w-full overflow-hidden">
              <CompactTabs 
                tabs={[
                  { id: 'overview', label: 'Overview' },
                  { id: 'orders', label: 'Orders' },
                  { id: 'financials', label: 'Financials' },
                  { id: 'notes', label: 'Notes' },
                  { id: 'activity', label: 'Activity' }
                ]}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                className="bg-slate-100 dark:bg-slate-700/50 rounded-xl w-full"
              />
          </div>
      </div>      {/* Content Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* LEFT COLUMN (Main Content) */}
          <div className="lg:col-span-2 space-y-6">
              
              {/* TAB: OVERVIEW */}
              {activeTab === 'overview' && (
                  <div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <StatCard 
                              title="Lifetime Spend" 
                              value={`${formatCurrency(totalSpent, getCurrencyConfigFromSettings(appSettings))}`}
                              icon={<CurrencyDollarIcon />} 
                              color="text-green-600" 
                              bg="bg-green-50 dark:bg-green-900/20"
                          />
                          <StatCard 
                              title="Avg Order Value" 
                              value={`${formatCurrency(avgSpent, getCurrencyConfigFromSettings(appSettings))}`}
                              icon={<ChartBarIcon />} 
                              color="text-blue-600" 
                              bg="bg-blue-50 dark:bg-blue-900/20"
                          />
                          <StatCard 
                              title="Last Purchase" 
                              value={lastPurchaseDate ? lastPurchaseDate.toLocaleDateString() : 'Never'} 
                              icon={<ClockIcon />} 
                              color="text-orange-600" 
                              bg="bg-orange-50 dark:bg-orange-900/20"
                          />
                      </div>
                      
                      {/* Spending Chart */}
                      {sales.length > 0 && spendingByMonth.some(d => d.amount > 0) && (
                          <div className="mt-6 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                              <h3 className="font-bold text-slate-900 dark:text-white mb-4">Spending Trend (12 Months)</h3>
                              <ResponsiveContainer width="100%" height={200}>
                                  <BarChart data={spendingByMonth}>
                                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                                      <XAxis 
                                          dataKey="month" 
                                          tick={{ fontSize: 11 }}
                                          tickFormatter={(val) => {
                                              const parts = val.split('-');
                                              const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
                                              return months[parseInt(parts[1]) - 1];
                                          }}
                                      />
                                      <YAxis tick={{ fontSize: 11 }} tickFormatter={(val) => val >= 1000 ? `${(val/1000).toFixed(0)}k` : val} />
                                      <Tooltip formatter={(value: number) => [formatCurrency(value, getCurrencyConfigFromSettings(appSettings)), 'Spent']} />
                                      <Bar dataKey="amount" fill="#6366f1" radius={[4, 4, 0, 0]} />
                                  </BarChart>
                              </ResponsiveContainer>
                          </div>
                      )}

                      {/* Loyalty Program Card */}
                      {appSettings.loyalty.enabled && (
                          <div className="mt-6 bg-gradient-to-r from-purple-50 to-indigo-50 dark:from-purple-900/30 dark:to-indigo-900/30 rounded-2xl shadow-sm border border-purple-200 dark:border-purple-800 p-6">
                              <div className="flex justify-between items-start mb-4">
                                  <div>
                                      <h3 className="font-bold text-lg text-slate-900 dark:text-white">Loyalty Program</h3>
                                      <p className="text-sm text-slate-500">Customer rewards and benefits</p>
                                  </div>
                                  <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200">
                                      {customer.loyaltyTier}
                                  </span>
                              </div>
                              
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                                  <div className="bg-white dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                                      <p className="text-xs text-slate-500 uppercase font-bold mb-1">Points Balance</p>
                                      <p className="text-2xl font-bold text-slate-900 dark:text-white">{(customer.loyaltyPoints || 0).toLocaleString()}</p>
                                  </div>
                                  <div className="bg-white dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                                      <p className="text-xs text-slate-500 uppercase font-bold mb-1">Total Spent</p>
                                      <p className="text-2xl font-bold text-slate-900 dark:text-white">{formatCurrency(customer.totalPurchases || 0, getCurrencyConfigFromSettings(appSettings))}</p>
                                  </div>
                                  <div className="bg-white dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                                      <p className="text-xs text-slate-500 uppercase font-bold mb-1">Member Since</p>
                                      <p className="text-lg font-bold text-slate-900 dark:text-white">
                                          {customer.loyaltyJoinDate ? new Date(customer.loyaltyJoinDate).toLocaleDateString() : 'N/A'}
                                      </p>
                                  </div>
                              </div>
                              
                              <div className="pt-4 border-t border-purple-100 dark:border-purple-900/50">
                                  <p className="text-xs text-slate-500 uppercase font-bold mb-2">Tier Benefits</p>
                                  <div className="flex flex-wrap gap-2">
                                      {appSettings.loyalty.tierBenefits[customer.loyaltyTier.toLowerCase() as keyof typeof appSettings.loyalty.tierBenefits]?.map((benefit, index) => (
                                          <span key={index} className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-200">
                                              {benefit}
                                          </span>
                                      )) || <span className="text-slate-500 text-sm">No benefits available</span>}
                                  </div>
                              </div>
                          </div>
                      )}
                  </div>
              )}

              {/* TAB: ORDERS */}
              {activeTab === 'orders' && (
                  <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <div className="p-4 border-b dark:border-slate-700 bg-slate-50 dark:bg-slate-700/30">
                          <h3 className="font-bold">Purchase History ({sales.length})</h3>
                      </div>
                      <Table 
                          size="small"
                          dataSource={sales}
                          columns={[{
                              title: 'Invoice',
                              dataIndex: 'id',
                              key: 'id',
                              render: (id: string) => (
                                  <span className="font-mono text-xs text-indigo-600">{id}</span>
                              ),
                          }, {
                              title: 'Date',
                              dataIndex: 'date',
                              key: 'date',
                              render: (date: Date) => (
                                  <span className="text-slate-500">{new Date(date).toLocaleDateString()}</span>
                              ),
                          }, {
                              title: 'Items',
                              key: 'items',
                              render: (_, record) => (
                                  <span className="max-w-xs truncate" title={record.items.map(i => i.productName).join(', ')}>
                                      {record.items.length} items <span className="text-slate-400 text-xs">({record.items[0]?.productName}...)</span>
                                  </span>
                              ),
                          }, {
                              title: 'Amount',
                              dataIndex: 'totalAmount',
                              key: 'amount',
                              align: 'right',
                              render: (amount: number) => (
                                  <span className="font-medium">{formatCurrency(amount, getCurrencyConfigFromSettings(appSettings))}</span>
                              ),
                          }, {
                              title: 'Status',
                              key: 'status',
                              align: 'center',
                              render: () => (
                                  <Tag color="green" className="text-xs font-bold">
                                      Paid
                                  </Tag>
                              ),
                          }]}
                          rowKey="id"
                          pagination={{ pageSize: 10, showSizeChanger: true }}
                          locale={{
                              emptyText: (
                                  <div className="p-8 text-center text-slate-500">
                                      No orders found.
                                  </div>
                              )
                          }}
                      />
                  </div>
              )}

              {/* TAB: FINANCIALS */}
              {activeTab === 'financials' && (
                  <div className="space-y-6">
                      {/* Credit Status Card */}
                      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                          <div className="flex justify-between items-start mb-6">
                              <div>
                                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Credit Status</h3>
                                  <p className="text-sm text-slate-500">Current debt and credit limit usage.</p>
                              </div>
                              <div className={`px-3 py-1 rounded-full text-sm font-bold ${isOverLimit ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                                  {isOverLimit ? 'OVER LIMIT' : 'GOOD STANDING'}
                              </div>
                          </div>

                          <div className="mb-6">
                              <div className="flex justify-between text-sm mb-2 font-medium">
                                  <span className="text-slate-600 dark:text-slate-300">Used: {formatCurrency(customer.creditBalance, getCurrencyConfigFromSettings(appSettings))}</span>
                                  <span className="text-slate-400">Limit: {formatCurrency(customer.creditLimit, getCurrencyConfigFromSettings(appSettings))}</span>
                              </div>
                              <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-4 overflow-hidden">
                                  <div 
                                      className={`h-full transition-all duration-500 rounded-full ${isOverLimit ? 'bg-red-500' : creditUsage > 80 ? 'bg-amber-500' : 'bg-indigo-500'}`} 
                                      style={{ width: `${Math.min(creditUsage, 100)}%` }}
                                  ></div>
                              </div>
                              <div className="flex justify-end mt-1">
                                  <span className={`text-xs font-bold ${isOverLimit ? 'text-red-500' : 'text-indigo-500'}`}>{creditUsage.toFixed(1)}%</span>
                              </div>
                          </div>

                          <div className="grid grid-cols-2 gap-4 pt-6 border-t dark:border-slate-700">
                              <div>
                                  <span className="block text-xs text-slate-500 uppercase font-bold">Outstanding Debt</span>
                                  <span className="text-2xl font-bold text-slate-800 dark:text-white">{formatCurrency(customer.creditBalance, getCurrencyConfigFromSettings(appSettings))}</span>
                              </div>
                              <div>
                                  <span className="block text-xs text-slate-500 uppercase font-bold">Available Credit</span>
                                  <span className="text-2xl font-bold text-slate-400">{formatCurrency(Math.max(0, customer.creditLimit - customer.creditBalance), getCurrencyConfigFromSettings(appSettings))}</span>
                              </div>
                          </div>
                      </div>

                      {/* Financial Transactions */}
                      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                          <div className="p-4 border-b dark:border-slate-700">
                              <h3 className="font-bold">Credit History</h3>
                          </div>
                          <Table 
                              size="small"
                              dataSource={sales.filter(s => s.type === 'Credit' || s.type === 'Debt Payment')}
                              columns={[{
                                  title: 'Date',
                                  dataIndex: 'date',
                                  key: 'date',
                                  render: (date: Date) => (
                                      <span className="text-slate-500">{new Date(date).toLocaleDateString()}</span>
                                  ),
                              }, {
                                  title: 'Type',
                                  dataIndex: 'type',
                                  key: 'type',
                                  render: (type: string) => (
                                      <Tag 
                                          color={type === 'Debt Payment' ? 'green' : 'orange'}
                                          className="text-xs font-bold"
                                      >
                                          {type}
                                      </Tag>
                                  ),
                              }, {
                                  title: 'Ref',
                                  dataIndex: 'id',
                                  key: 'ref',
                                  render: (id: string) => (
                                      <span className="font-mono text-xs">{id}</span>
                                  ),
                              }, {
                                  title: 'Amount',
                                  dataIndex: 'totalAmount',
                                  key: 'amount',
                                  align: 'right',
                                  render: (amount: number, record: SaleTransaction) => (
                                      <span className={`font-bold ${record.type === 'Debt Payment' ? 'text-green-600' : 'text-red-500'}`}>
                                          {record.type === 'Debt Payment' ? '-' : '+'}{formatCurrency(amount, getCurrencyConfigFromSettings(appSettings))}
                                      </span>
                                  ),
                              }]}
                              rowKey="id"
                              pagination={{ pageSize: 10, showSizeChanger: true }}
                              locale={{
                                  emptyText: (
                                      <div className="p-8 text-center text-slate-500">
                                          No credit transactions recorded.
                                      </div>
                                  )
                              }}
                          />
                      </div>

                      {/* Banking Info */}
                      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                          <div className="flex justify-between items-start mb-4">
                              <div>
                                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Banking Info</h3>
                                  <p className="text-sm text-slate-500">Saved payment methods and bank accounts.</p>
                              </div>
                          </div>
                          <div className="space-y-4">
                              <div>
                                  <p className="text-xs font-semibold uppercase text-slate-500 mb-2">Payment Methods</p>
                                  {(customer.paymentMethods && customer.paymentMethods.length > 0) ? (
                                      <div className="space-y-2">
                                          {customer.paymentMethods.map((method) => (
                                              <div key={method.id} className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm">
                                                  <div className="flex items-center gap-2">
                                                      <span className="font-semibold capitalize">{method.cardBrand || method.type}</span>
                                                      <span className="text-slate-500">{method.maskedCardNumber}</span>
                                                      <span className="text-slate-400">exp {method.expiryMonth}/{method.expiryYear}</span>
                                                  </div>
                                                  {method.isDefault && (
                                                      <span className="text-xs font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded-full">Default</span>
                                                  )}
                                              </div>
                                          ))}
                                      </div>
                                  ) : (
                                      <p className="text-sm text-slate-500">No payment methods on file.</p>
                                  )}
                              </div>
                              <div>
                                  <p className="text-xs font-semibold uppercase text-slate-500 mb-2">Bank Accounts</p>
                                  {(customer.bankInfo && customer.bankInfo.length > 0) ? (
                                      <div className="space-y-2">
                                          {customer.bankInfo.map((account) => (
                                              <div key={account.id} className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm">
                                                  <div className="flex items-center gap-2">
                                                      <span className="font-semibold">{account.bankName}</span>
                                                      <span className="text-slate-500">•••• {account.accountNumber.slice(-4)}</span>
                                                      <span className="text-slate-400">{account.accountHolder}</span>
                                                  </div>
                                                  {account.isDefault && (
                                                      <span className="text-xs font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded-full">Default</span>
                                                  )}
                                              </div>
                                          ))}
                                      </div>
                                  ) : (
                                      <p className="text-sm text-slate-500">No bank accounts on file.</p>
                                  )}
                              </div>
                          </div>
                      </div>
                  </div>
              )}

              {/* TAB: NOTES */}
              {activeTab === 'notes' && (
                  <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                      <h3 className="font-bold mb-4">Customer Notes</h3>
                      <NotesSection notes={customer.notes} onAddNote={onAddNote} />
                  </div>
              )}

              {/* TAB: ACTIVITY */}
              {activeTab === 'activity' && (
                  <ActivityTimeline customerId={customer.id} />
              )}

          </div>

          {/* RIGHT COLUMN (Side Widget) */}
          <div className="lg:col-span-1 space-y-6">
              <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                  <h3 className="font-bold text-slate-900 dark:text-white mb-4">Quick Actions</h3>
                  <div className="space-y-2">
                      <Button type="primary" onClick={onCreateSale} className="w-full">Create New Sale</Button>
                      <Button type="default" onClick={handleSendEmail} className="w-full">Send Email</Button>
                      <Button type="default" danger onClick={handleBlockCustomer} className="w-full">Block Customer</Button>
                  </div>
              </div>

              <div className="bg-indigo-900 rounded-xl p-6 text-white relative overflow-hidden">
                  <div className="relative z-10">
                      <h3 className="font-bold text-lg mb-1">Total Debt</h3>
                      <p className="text-3xl font-bold mb-4">{formatCurrency(customer.creditBalance, getCurrencyConfigFromSettings(appSettings))}</p>
                      <p className="text-xs text-indigo-200 mb-4">
                          Credit Limit: {formatCurrency(customer.creditLimit, getCurrencyConfigFromSettings(appSettings))}
                      </p>
                      {customer.creditBalance > 0 && (
                          <button onClick={() => setIsPaymentModalOpen(true)} className="w-full py-2 bg-white text-indigo-900 font-bold rounded-lg hover:bg-indigo-50 transition-colors">
                              Record Payment
                          </button>
                      )}
                  </div>
                  <div className="absolute right-0 bottom-0 opacity-10 transform translate-x-1/4 translate-y-1/4">
                      <CurrencyDollarIcon className="h-40 w-40" />
                  </div>
              </div>
          </div>
      </div>

      {isPaymentModalOpen && (
          <PaymentModal
              customer={customer}
              onClose={() => setIsPaymentModalOpen(false)}
              onPayment={(amount, notes) => {
                  onProcessPayment(customer.id, amount, notes);
                  setIsPaymentModalOpen(false);
              }}
              formatMoney={(amount) => formatCurrency(amount, getCurrencyConfigFromSettings(appSettings))}
          />
      )}
    </div>
  );
};

const PaymentModal: React.FC<{
    customer: Customer;
    onClose: () => void;
    onPayment: (amount: number, notes: string) => void;
    formatMoney: (amount: number) => string;
}> = ({ customer, onClose, onPayment, formatMoney }) => {
    const [amount, setAmount] = useState('');
    const [notes, setNotes] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const numAmount = parseFloat(amount);
        if (numAmount > 0) {
            onPayment(numAmount, notes);
        }
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-4">
            <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl p-8 w-full max-w-md">
                <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">Record Payment</h2>
                <p className="text-slate-600 dark:text-slate-400 mb-6">
                    Customer: <strong>{customer.name}</strong><br/>
                    Outstanding: <span className="text-red-600 font-bold">{formatMoney(customer.creditBalance)}</span>
                </p>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium mb-1">Amount</label>
                        <input type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} className="input-field w-full text-lg font-bold" placeholder="0.00" required autoFocus />
                    </div>
                    <div>
                        <label className="block text-sm font-medium mb-1">Notes</label>
                        <input type="text" value={notes} onChange={e => setNotes(e.target.value)} className="input-field w-full" placeholder="Ref #" />
                    </div>
                    <div className="flex justify-end gap-3 mt-6">
                        <Button type="default" onClick={onClose}>Cancel</Button>
                        <Button type="primary" htmlType="submit">Confirm Payment</Button>
                    </div>
                </form>
            </div>
        </div>
    );
};

// --- Sub-components ---

const NotesSection: React.FC<{notes: CustomerNote[], onAddNote: (text: string) => void}> = ({notes, onAddNote}) => {
    const [newNote, setNewNote] = useState('');
    const handleAddNote = () => {
        if(newNote.trim()) {
            onAddNote(newNote.trim());
            setNewNote('');
        }
    };
    return (
        <div>
            <div className="flex gap-2 mb-6">
                <textarea value={newNote} onChange={e => setNewNote(e.target.value)} placeholder="Add a new note..." rows={3} className="input-field flex-grow resize-none text-sm"></textarea>
                <Button type="primary" onClick={handleAddNote} className="self-start h-full">Post</Button>
            </div>
            <div className="space-y-4 max-h-96 overflow-y-auto pr-2">
                {notes.length > 0 ? notes.map(note => (
                    <div key={note.id} className="flex gap-3">
                        <div className="flex-shrink-0 mt-1">
                            <div className="h-8 w-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-xs font-bold text-slate-500">
                                {note.staffName.charAt(0)}
                            </div>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-700/50 p-3 rounded-lg rounded-tl-none flex-grow text-sm">
                            <div className="flex justify-between items-center mb-1">
                                <span className="font-bold text-slate-700 dark:text-slate-200">{note.staffName}</span>
                                <span className="text-xs text-slate-400">{formatFirebaseDate(note.date)}</span>
                            </div>
                            <p className="text-slate-600 dark:text-slate-300">{note.text}</p>
                        </div>
                    </div>
                )) : <p className="text-slate-400 text-sm text-center italic">No notes yet.</p>}
            </div>
        </div>
    );
};

const StatCard: React.FC<{ title: string; value: string | number; icon: React.ReactNode; color: string; bg: string }> = ({ title, value, icon, color, bg }) => (
    <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex items-center gap-4">
        <div className={`p-3 rounded-full ${bg} ${color}`}>
            {icon}
        </div>
        <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 uppercase font-bold">{title}</p>
            <p className="text-xl font-bold text-slate-900 dark:text-white">{value}</p>
        </div>
    </div>
);

// Icons
const ArrowLeftIcon = ({className}: {className?: string}) => <Icon name="arrow-left" className={className} />;
const MailIcon = ({className}: {className?: string}) => <Icon name="mail" className={className} />;
const PhoneIcon = ({className}: {className?: string}) => <Icon name="phone" className={className} />;
const MapPinIcon = ({className}: {className?: string}) => <Icon name="map-pin" className={className} />;
const CurrencyDollarIcon = ({className}: {className?: string}) => <Icon name="currency-dollar" className={className} />;
const ChartBarIcon = ({className}: {className?: string}) => <Icon name="chart-bar" className={className} />;
const ClockIcon = ({className}: {className?: string}) => <Icon name="clock" className={className} />;


export default CustomerProfile;

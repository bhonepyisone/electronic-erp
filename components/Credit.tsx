
import React, { useState, useMemo, useEffect } from 'react';
import type { AppStore, Customer } from '../types';
import { Table, Button, Tag } from 'antd';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import CompactTabs from './CompactTabs';
import { formatCurrency, getCurrencyConfigFromSettings } from '../utils/currencyFormatter';

type CreditTab = 'overview' | 'debtors' | 'history';

const Credit: React.FC<{ store: AppStore }> = ({ store }) => {
    const { customers, sales, appSettings, processDebtPayment } = store;
    
    // Debug sales data
    useEffect(() => {
        console.log('💳 Credit - Sales data:', {
            totalSales: sales.length,
            creditSales: sales.filter(s => s.type === 'Credit').length,
            sampleSales: sales.slice(0, 2).map(s => ({
                id: s.id,
                date: s.date,
                customerName: s.customerName,
                totalAmount: s.totalAmount,
                type: s.type,
                debtAmount: s.debtAmount,
                debtPaidAmount: s.debtPaidAmount
            }))
        });
    }, [sales]);
    const [activeTab, setActiveTab] = useState<CreditTab>('overview');
    const [searchTerm, setSearchTerm] = useState('');
    const [paymentModalOpen, setPaymentModalOpen] = useState(false);
    const [selectedCustomerForPayment, setSelectedCustomerForPayment] = useState<Customer | null>(null);
    const [paymentAmount, setPaymentAmount] = useState('');
    const [paymentNote, setPaymentNote] = useState('');

    const debtors = useMemo(() => 
        customers.filter(c => c.creditBalance > 0).sort((a, b) => b.creditBalance - a.creditBalance),
    [customers]);

    const totalDebt = debtors.reduce((sum, c) => sum + c.creditBalance, 0);
    const totalCreditLimit = customers.reduce((sum, c) => sum + c.creditLimit, 0);

    const filteredDebtors = useMemo(() => 
        debtors.filter(c => c.name.toLowerCase().includes(searchTerm.toLowerCase()) || c.phone.includes(searchTerm))
    , [debtors, searchTerm]);

    const creditHistory = useMemo(() => 
        sales
            .filter(s => s.type === 'Credit' || s.type === 'Debt Payment')
            .sort((a, b) => b.date.getTime() - a.date.getTime())
    , [sales]);

    const openPaymentModal = (customer: Customer) => {
        setSelectedCustomerForPayment(customer);
        setPaymentAmount('');
        setPaymentNote('');
        setPaymentModalOpen(true);
    };

    const handlePaymentSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (selectedCustomerForPayment && Number(paymentAmount) > 0) {
            processDebtPayment(selectedCustomerForPayment.id, Number(paymentAmount), paymentNote);
            setPaymentModalOpen(false);
            setSelectedCustomerForPayment(null);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 w-full">
                <div className="w-full sm:w-auto">
                    <CompactTabs 
                        tabs={([
                            { id: 'overview', label: 'Overview' },
                            { id: 'debtors', label: 'Debtors' },
                            { id: 'history', label: 'History' }
                        ])}
                        activeTab={activeTab}
                        onTabChange={setActiveTab}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 max-w-full"
                    />
                </div>
            </div>

            <div className="animate-fade-in">
                {activeTab === 'overview' && (
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                                <h3 className="text-sm font-medium text-slate-500">Total Outstanding Debt</h3>
                                <p className="text-3xl font-bold text-red-500 mt-2">{formatCurrency(totalDebt, getCurrencyConfigFromSettings(appSettings))}</p>
                            </div>
                            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                                <h3 className="text-sm font-medium text-slate-500">Active Debtors</h3>
                                <p className="text-3xl font-bold text-slate-900 dark:text-white mt-2">{debtors.length}</p>
                            </div>
                            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                                <h3 className="text-sm font-medium text-slate-500">Total Credit Limit Extended</h3>
                                <p className="text-3xl font-bold text-indigo-500 mt-2">{formatCurrency(totalCreditLimit, getCurrencyConfigFromSettings(appSettings))}</p>
                            </div>
                        </div>

                        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <h3 className="text-lg font-bold mb-6 text-slate-900 dark:text-white">Top 10 Debtors</h3>
                            <div className="h-80">
                                <ResponsiveContainer width="100%" height={320}>
                                    <BarChart data={debtors.slice(0, 10).map(c => ({ name: c.name, debt: c.creditBalance }))}>
                                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                                        <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(val) => `${getCurrencyConfigFromSettings(appSettings).symbol}${val}`} />
                                        <Tooltip 
                                            cursor={{fill: 'transparent'}}
                                            contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#fff' }}
                                            formatter={(val: number) => [`${getCurrencyConfigFromSettings(appSettings).symbol}${val.toFixed(2)}`, 'Debt']}
                                        />
                                        <Bar dataKey="debt" radius={[4, 4, 0, 0]} barSize={40}>
                                            {debtors.slice(0, 10).map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={index < 3 ? '#ef4444' : '#6366f1'} />
                                            ))}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'debtors' && (
                    <div className="space-y-6">
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <input 
                                type="text" 
                                placeholder="Search debtors by name or phone..." 
                                className="input-field"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                        <Table 
                            size="small"
                            dataSource={filteredDebtors}
                            columns={[{
                                title: 'Customer',
                                dataIndex: 'name',
                                key: 'name',
                                render: (name: string) => (
                                    <span className="font-medium text-slate-900 dark:text-white">{name}</span>
                                ),
                            }, {
                                title: 'Contact',
                                key: 'contact',
                                render: (_, record) => (
                                    <div className="text-slate-500 dark:text-slate-400">
                                        <div>{record.phone}</div>
                                        <div className="text-xs">{record.email}</div>
                                    </div>
                                ),
                            }, {
                                title: 'Credit Limit',
                                dataIndex: 'creditLimit',
                                key: 'creditLimit',
                                align: 'right',
                                render: (limit: number) => (
                                    <span className="text-slate-600 dark:text-slate-400">
                                        {appSettings.financials.currencySymbol}{limit.toLocaleString()}
                                    </span>
                                ),
                            }, {
                                title: 'Outstanding Debt',
                                dataIndex: 'creditBalance',
                                key: 'outstandingDebt',
                                align: 'right',
                                render: (balance: number) => (
                                    <span className="font-bold text-red-500">
                                        {appSettings.financials.currencySymbol}{balance.toFixed(2)}
                                    </span>
                                ),
                            }, {
                                title: 'Status',
                                key: 'status',
                                align: 'center',
                                render: (_, record) => {
                                    const isOverLimit = record.creditBalance > record.creditLimit;
                                    return (
                                        <Tag 
                                            color={isOverLimit ? 'red' : 'orange'}
                                            className="text-xs font-bold"
                                        >
                                            {isOverLimit ? 'Over Limit' : 'Owing'}
                                        </Tag>
                                    );
                                },
                            }, {
                                title: 'Actions',
                                key: 'actions',
                                align: 'right',
                                render: (_, record) => (
                                    <Button 
                                        onClick={() => openPaymentModal(record)}
                                        size="small"
                                        type="primary"
                                    >
                                        Record Payment
                                    </Button>
                                ),
                            }]}
                            rowKey="id"
                            pagination={{ pageSize: 10, showSizeChanger: true }}
                            locale={{
                                emptyText: (
                                    <div className="p-8 text-center text-slate-500">
                                        No debtors found.
                                    </div>
                                )
                            }}
                        />
                    </div>
                )}

                {activeTab === 'history' && (
                    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                                <tr>
                                    <th className="p-4">Date</th>
                                    <th className="p-4">Transaction ID</th>
                                    <th className="p-4">Customer</th>
                                    <th className="p-4">Type</th>
                                    <th className="p-4 text-right">Amount</th>
                                    <th className="p-4 text-right">Paid / Total</th>
                                    <th className="p-4">Notes</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                                {creditHistory.map(txn => (
                                    <tr key={txn.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                                        <td className="p-4 text-slate-500">{new Date(txn.date).toLocaleDateString()} {new Date(txn.date).toLocaleTimeString()}</td>
                                        <td className="p-4 font-mono text-xs text-slate-400">{txn.id}</td>
                                        <td className="p-4 font-medium text-slate-800 dark:text-slate-200">{txn.customerName}</td>
                                        <td className="p-4">
                                            <span className={`px-2 py-1 rounded-full text-xs font-bold ${txn.type === 'Debt Payment' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                                {txn.type}
                                            </span>
                                        </td>
                                        <td className={`p-4 text-right font-bold ${txn.type === 'Debt Payment' ? 'text-green-600' : 'text-red-500'}`}>
                                            {txn.type === 'Debt Payment' ? '-' : '+'}{appSettings.financials.currencySymbol}{txn.totalAmount.toFixed(2)}
                                        </td>
                                        <td className="p-4 text-right text-slate-500 dark:text-slate-400">
                                            {txn.type === 'Credit' ? (
                                                // For credit sales, show paid amount / total amount
                                                <div>
                                                    <div>{appSettings.financials.currencySymbol}{(txn.debtPaidAmount || 0).toFixed(2)} / {appSettings.financials.currencySymbol}{txn.totalAmount.toFixed(2)}</div>
                                                    <div className="text-xs">{txn.debtAmount ? ((txn.debtAmount / txn.totalAmount) * 100).toFixed(1) : 0}% remaining</div>
                                                </div>
                                            ) : (
                                                // For debt payments, show N/A
                                                <span className="text-xs">N/A</span>
                                            )}
                                        </td>
                                        <td className="p-4 text-slate-500 dark:text-slate-400 text-xs">{txn.notes}</td>
                                    </tr>
                                ))}
                                {creditHistory.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-slate-500">No credit history found.</td></tr>}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {paymentModalOpen && selectedCustomerForPayment && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-4">
                    <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl p-6 w-full max-w-md border border-slate-200 dark:border-slate-700">
                        <h3 className="text-xl font-bold mb-4 text-slate-900 dark:text-white">Record Debt Payment</h3>
                        <p className="mb-4 text-slate-600 dark:text-slate-400">
                            For: <strong>{selectedCustomerForPayment.name}</strong><br/>
                            Outstanding: <span className="text-red-600">{formatCurrency(selectedCustomerForPayment.creditBalance, getCurrencyConfigFromSettings(appSettings))}</span>
                        </p>
                        <form onSubmit={handlePaymentSubmit} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium mb-1">Payment Amount</label>
                                <input 
                                    type="number" 
                                    value={paymentAmount} 
                                    onChange={e => setPaymentAmount(e.target.value)}
                                    className="input-field text-lg font-bold"
                                    placeholder="0.00"
                                    required
                                    autoFocus
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Notes / Reference</label>
                                <input 
                                    type="text" 
                                    value={paymentNote} 
                                    onChange={e => setPaymentNote(e.target.value)}
                                    className="input-field"
                                    placeholder="Bank Transfer Ref, Cash, etc."
                                />
                            </div>
                            <div className="flex justify-end gap-3 mt-6">
                                <Button type="default" onClick={() => setPaymentModalOpen(false)}>Cancel</Button>
                                <Button type="primary" htmlType="submit">Confirm Payment</Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Credit;

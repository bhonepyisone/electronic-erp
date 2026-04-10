
import React, { useState, useMemo, Suspense } from 'react';
import type { AppStore, SaleTransaction, CartItem } from '../types';
import { Table, Tag, Button } from 'antd';
import { Icon } from './icons';
import { formatCurrency, getCurrencyConfigFromSettings } from '../utils/currencyFormatter';
import CompactFilterBar, { CompactFilterField, CompactFilterInput, CompactFilterSelect } from './CompactFilterBar';
import UniversalLoader from './UniversalLoader';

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

const toFiniteNumber = (value: unknown): number => {
    const numericValue = Number(value);
    return Number.isFinite(numericValue) ? numericValue : 0;
};

const InvoiceRecords: React.FC<{ store: AppStore }> = ({ store }) => {
    const { sales, appSettings, companyInfo } = store;
    const currencyConfig = useMemo(() => getCurrencyConfigFromSettings(appSettings), [appSettings]);

    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState<string>('All');
    const [filterStatus, setFilterStatus] = useState<string>('All');
    const [dateRange, setDateRange] = useState<[Date | null, Date | null]>([null, null]);
    const [viewingInvoice, setViewingInvoice] = useState<SaleTransaction | null>(null);

    const filteredSales = useMemo(() => {
        return sales.filter(sale => {
            const saleDate = parseSaleDate(sale.date);
            if (!saleDate) return false;

            const matchesSearch = 
                sale.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
                (sale.customerName && sale.customerName.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (sale.staffName && sale.staffName.toLowerCase().includes(searchTerm.toLowerCase()));

            const matchesType = filterType === 'All' || sale.type === filterType;
            const matchesStatus = filterStatus === 'All' || sale.fulfillmentStatus === filterStatus;

            let matchesDate = true;
            if (dateRange[0]) {
                matchesDate = matchesDate && saleDate >= dateRange[0];
            }
            if (dateRange[1]) {
                const endDate = new Date(dateRange[1]);
                endDate.setHours(23, 59, 59, 999);
                matchesDate = matchesDate && saleDate <= endDate;
            }

            return matchesSearch && matchesType && matchesDate && matchesStatus;
        }).sort((a, b) => {
            const dateA = parseSaleDate(a.date)?.getTime() ?? 0;
            const dateB = parseSaleDate(b.date)?.getTime() ?? 0;
            return dateB - dateA;
        });
    }, [sales, searchTerm, filterType, filterStatus, dateRange, sortConfig]);

    const clearFilters = () => {
        setSearchTerm('');
        setFilterType('All');
        setFilterStatus('All');
        setDateRange([null, null]);
    };

    const activeFilterCount = 
        (searchTerm.trim() ? 1 : 0) +
        (filterType !== 'All' ? 1 : 0) +
        (filterStatus !== 'All' ? 1 : 0) +
        (dateRange[0] || dateRange[1] ? 1 : 0);

    const handleViewInvoice = (sale: SaleTransaction) => {
        setViewingInvoice(sale);
    };

    const getStatusColor = (status?: string) => {
        switch (status) {
            case 'Delivered': return 'green';
            case 'Shipped': return 'blue';
            case 'Processing': return 'processing';
            case 'Pending': return 'warning';
            case 'Cancelled': return 'red';
            case 'Returned': return 'orange';
            default: return 'default';
        }
    };

    const columns = [
        {
            title: 'Invoice ID',
            dataIndex: 'id',
            key: 'id',
            render: (id: string) => (
                <span className="font-mono text-sm">{id.substring(0, 12)}...</span>
            ),
        },
        {
            title: 'Date',
            dataIndex: 'date',
            key: 'date',
            sorter: true,
            render: (date: Date) => {
                const parsedDate = parseSaleDate(date);
                return parsedDate ? parsedDate.toLocaleDateString() : 'Invalid date';
            },
        },
        {
            title: 'Customer',
            dataIndex: 'customerName',
            key: 'customerName',
            render: (name: string) => name || 'Walk-in Customer',
        },
        {
            title: 'Type',
            dataIndex: 'type',
            key: 'type',
            render: (type: string) => (
                <Tag color={type === 'Return' ? 'orange' : type === 'Credit' ? 'gold' : 'green'}>
                    {type}
                </Tag>
            ),
        },
        {
            title: 'Status',
            dataIndex: 'fulfillmentStatus',
            key: 'fulfillmentStatus',
            render: (status: string) => (
                <Tag color={getStatusColor(status)}>{status || 'Pending'}</Tag>
            ),
        },
        {
            title: 'Channel',
            dataIndex: 'channel',
            key: 'channel',
            render: (channel: string) => channel || 'POS',
        },
        {
            title: 'Items',
            dataIndex: 'items',
            key: 'items',
            render: (items: CartItem[]) => items?.length || 0,
        },
        {
            title: 'Total Amount',
            dataIndex: 'totalAmount',
            key: 'totalAmount',
            sorter: true,
            render: (amount: number) => (
                <span className="font-semibold">{formatCurrency(amount, currencyConfig)}</span>
            ),
        },
        {
            title: 'Staff',
            dataIndex: 'staffName',
            key: 'staffName',
            render: (staffName: string) => staffName || 'Unknown',
        },
        {
            title: 'Actions',
            key: 'actions',
            render: (_: unknown, record: SaleTransaction) => (
                <div className="flex gap-2">
                    <Button 
                        type="primary" 
                        size="small"
                        onClick={() => handleViewInvoice(record)}
                    >
                        View Invoice
                    </Button>
                </div>
            ),
        },
    ];

    const summaryStats = useMemo(() => {
        const totalAmount = filteredSales.reduce((sum, s) => sum + toFiniteNumber(s.totalAmount), 0);
        const totalItems = filteredSales.reduce((sum, s) => sum + (s.items?.length || 0), 0);
        const returns = filteredSales.filter(s => s.type === 'Return').length;
        return { totalAmount, totalItems, returns, count: filteredSales.length };
    }, [filteredSales]);

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap justify-between items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Invoice Records</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        View and manage all sale invoices and receipts
                    </p>
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-500">
                    <Icon name="info" size={16} />
                    <span>Total: {summaryStats.count} invoices</span>
                </div>
            </div>

            <CompactFilterBar
                title="Filter Invoices"
                subtitle="Search and filter sale invoices by various criteria"
                onReset={clearFilters}
                resetLabel="Reset Filters"
                activeFilterCount={activeFilterCount}
                summary={
                    <div className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-900/70 dark:text-slate-300">
                        {filteredSales.length} results
                    </div>
                }
            >
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
                    <CompactFilterField label="Search" className="lg:col-span-2">
                        <CompactFilterInput
                            type="text"
                            placeholder="Invoice ID, Customer, or Staff..."
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                        />
                    </CompactFilterField>
                    <CompactFilterField label="Transaction Type">
                        <CompactFilterSelect value={filterType} onChange={e => setFilterType(e.target.value)}>
                            <option value="All">All Types</option>
                            <option value="Sale">Sale</option>
                            <option value="Return">Return</option>
                            <option value="Credit">Credit Sale</option>
                            <option value="Debt Payment">Debt Payment</option>
                        </CompactFilterSelect>
                    </CompactFilterField>
                    <CompactFilterField label="Fulfillment Status">
                        <CompactFilterSelect value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
                            <option value="All">All Statuses</option>
                            <option value="Pending">Pending</option>
                            <option value="Processing">Processing</option>
                            <option value="Shipped">Shipped</option>
                            <option value="Delivered">Delivered</option>
                            <option value="Cancelled">Cancelled</option>
                            <option value="Returned">Returned</option>
                        </CompactFilterSelect>
                    </CompactFilterField>
                </div>
            </CompactFilterBar>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-500 dark:text-slate-400">Total Revenue</p>
                    <p className="text-2xl font-bold text-green-600">{formatCurrency(summaryStats.totalAmount, currencyConfig)}</p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-500 dark:text-slate-400">Total Invoices</p>
                    <p className="text-2xl font-bold text-indigo-600">{summaryStats.count}</p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-500 dark:text-slate-400">Total Items Sold</p>
                    <p className="text-2xl font-bold text-blue-600">{summaryStats.totalItems}</p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-500 dark:text-slate-400">Returns</p>
                    <p className="text-2xl font-bold text-orange-600">{summaryStats.returns}</p>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <Table
                    size="middle"
                    dataSource={filteredSales}
                    columns={columns}
                    rowKey="id"
                    pagination={{ pageSize: 20, showSizeChanger: true, showTotal: (total) => `Total ${total} invoices`}}
                    locale={{
                        emptyText: (
                            <div className="p-8 text-center text-slate-500 dark:text-slate-400">
                                <Icon name="file-x" size={48} className="mx-auto mb-4 opacity-50" />
                                <p>No invoices found matching your filters.</p>
                                <Button type="link" onClick={clearFilters}>Clear filters</Button>
                            </div>
                        )
                    }}
                />
            </div>

            {viewingInvoice && (
                <div className="fixed inset-0 bg-black bg-opacity-60 flex justify-center items-center z-50 p-4">
                    <div className={`bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full flex flex-col ${appSettings.pos.receiptPaperSize === 'A4' ? 'max-w-5xl h-[95vh]' : 'max-w-2xl h-[90vh]'}`}>
                        <div className="flex justify-between items-center p-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-700/50">
                            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                                Invoice #{viewingInvoice.id.substring(0, 12)}...
                            </h3>
                            <button 
                                onClick={() => setViewingInvoice(null)}
                                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                            >
                                <Icon name="x" size={20} />
                            </button>
                        </div>
                        <div id="invoice-content" className="flex-1 overflow-y-auto p-4 sm:p-8 bg-white dark:bg-white">
                            <Suspense fallback={<div className="flex justify-center items-center h-64"><UniversalLoader size="md" label="Loading invoice..." /></div>}>
                                <Invoice transaction={viewingInvoice} companyInfo={companyInfo} store={store} />
                            </Suspense>
                        </div>
                        <div className="p-4 bg-slate-50 dark:bg-slate-700/50 flex justify-end space-x-2 print:hidden border-t dark:border-slate-700 shrink-0">
                            <Button onClick={() => window.print()} type="primary">
                                <Icon name="printer" size={16} className="mr-2" />
                                Print
                            </Button>
                            <Button onClick={() => setViewingInvoice(null)}>
                                Close
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default InvoiceRecords;

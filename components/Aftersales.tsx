
import React, { useState, useMemo, useEffect } from 'react';
import type { AppStore, CartItem } from '../types';
import { Table, Tag } from 'antd';

interface SoldItem extends CartItem {
    transactionId: string;
    saleDate: Date;
    customerName?: string;
    customerId?: string;
    warrantyExpiry?: Date;
    warrantyStatus: 'Active' | 'Expired' | 'None';
    daysRemaining?: number;
    category: string;
}

const Aftersales: React.FC<{ store: AppStore }> = ({ store }) => {
    const { sales, products } = store;
    
    // Debug sales data
    useEffect(() => {
        console.log('🔧 Aftersales - Sales data:', {
            totalSales: sales.length,
            sampleSales: sales.slice(0, 2).map(s => ({
                id: s.id,
                date: s.date,
                customerName: s.customerName,
                totalAmount: s.totalAmount,
                branchId: s.branchId
            }))
        });
    }, [sales]);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState<'All' | 'Active' | 'Expired'>('All');

    const calculateExpiry = (saleDate: Date, warrantyStr?: string): Date | undefined => {
        if (!warrantyStr) return undefined;
        const date = new Date(saleDate);
        const lowerStr = warrantyStr.toLowerCase();
        
        if (lowerStr.includes('lifetime')) {
            return new Date(date.getFullYear() + 100, date.getMonth(), date.getDate()); // Effectively forever
        }

        const num = parseInt(lowerStr.replace(/[^0-9]/g, ''), 10);
        if (isNaN(num)) return undefined;

        if (lowerStr.includes('year')) {
            date.setFullYear(date.getFullYear() + num);
        } else if (lowerStr.includes('month')) {
            date.setMonth(date.getMonth() + num);
        } else if (lowerStr.includes('day')) {
            date.setDate(date.getDate() + num);
        } else if (lowerStr.includes('week')) {
             date.setDate(date.getDate() + (num * 7));
        }

        return date;
    };

    const soldItems: SoldItem[] = useMemo(() => {
        const items: SoldItem[] = [];
        sales.forEach(sale => {
            if (sale.type === 'Sale' && sale.fulfillmentStatus === 'Delivered') { // Only track actual sales that are delivered
                sale.items.forEach(item => {
                    const expiry = calculateExpiry(new Date(sale.date), item.warranty);
                    let status: SoldItem['warrantyStatus'] = 'None';
                    let daysRemaining: number | undefined = undefined;
                    
                    if (expiry) {
                        const now = new Date();
                        status = now <= expiry ? 'Active' : 'Expired';
                        const diffTime = expiry.getTime() - now.getTime();
                        daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
                    }
                    
                    const product = products.find(p => p.id === item.productId);

                    items.push({
                        ...item,
                        transactionId: sale.id,
                        saleDate: new Date(sale.date),
                        customerName: sale.customerName,
                        customerId: sale.customerId,
                        warrantyExpiry: expiry,
                        warrantyStatus: status,
                        daysRemaining,
                        category: product?.category || 'Unknown',
                        individualItemsSold: item.individualItemsSold || []
                    });
                });
            }
        });
        return items.sort((a, b) => b.saleDate.getTime() - a.saleDate.getTime());
    }, [sales, products]);

    const filteredItems = useMemo(() => {
        return soldItems.filter(item => {
            const matchesSearch = 
                (item.productName.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (item.sku?.toLowerCase().includes(searchTerm.toLowerCase()) || '') ||
                (item.transactionId.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (item.customerName?.toLowerCase().includes(searchTerm.toLowerCase()) || '');
            
            const matchesFilter = filterStatus === 'All' || item.warrantyStatus === filterStatus;

            return matchesSearch && matchesFilter;
        });
    }, [soldItems, searchTerm, filterStatus]);

    const clearFilters = () => {
        setSearchTerm('');
        setFilterStatus('All');
    };

    return (
        <div className="space-y-6">
             <div className="flex flex-wrap justify-between items-center gap-4">
            </div>

            <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="flex justify-between items-center mb-4 border-b border-slate-100 dark:border-slate-700 pb-2">
                    <h2 className="text-sm font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Lookup & Filters</h2>
                    <button onClick={clearFilters} className="text-xs text-indigo-600 hover:underline">Reset Filters</button>
                </div>
                
                <div className="flex flex-col gap-4">
                    <div className="w-full">
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Search</label>
                        <input 
                            type="text" 
                            placeholder="Search by Product, SKU, Customer, or Invoice ID..." 
                            value={searchTerm} 
                            onChange={(e) => setSearchTerm(e.target.value)} 
                            className="input-field w-full" 
                        />
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Warranty Status</label>
                            <select 
                                value={filterStatus} 
                                onChange={(e) => setFilterStatus(e.target.value as 'All' | 'Active' | 'Expired')} 
                                className="input-field w-full"
                            >
                                <option value="All">All Warranties</option>
                                <option value="Active">Active Warranty</option>
                                <option value="Expired">Expired Warranty</option>
                            </select>
                        </div>
                    </div>
                </div>
            </div>

            <Table 
                size="small"
                dataSource={filteredItems}
                columns={[{
                    title: 'Sale Info',
                    key: 'saleInfo',
                    render: (_, record) => (
                        <div>
                            <div className="font-medium">{new Date(record.saleDate).toLocaleDateString()}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">Invoice: #{record.transactionId}</div>
                            <div className="text-xs text-indigo-600 dark:text-indigo-400">{record.customerName || 'Walk-in'}</div>
                        </div>
                    ),
                }, {
                    title: 'Product Details',
                    key: 'productDetails',
                    render: (_, record) => (
                        <div>
                            <div className="font-medium">{record.productName}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">{record.name}</div>
                            <div className="text-xs font-mono mt-1">SKU: {record.sku || 'N/A'}</div>
                            {record.individualItemsSold && record.individualItemsSold.length > 0 && (
                                <div className="mt-1">
                                    <div className="text-xs font-bold text-slate-600 dark:text-slate-300">Individual Items:</div>
                                    <div className="text-xs text-slate-500 dark:text-slate-400">
                                        {record.individualItemsSold.map((indItem, idx) => (
                                            <div key={idx}>
                                                {indItem.barcode} {indItem.serialNumber ? `(SN: ${indItem.serialNumber})` : ''}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    ),
                }, {
                    title: 'Category',
                    dataIndex: 'category',
                    key: 'category',
                    render: (category: string) => (
                        <span className="text-slate-600 dark:text-slate-400">{category}</span>
                    ),
                }, {
                    title: 'Warranty Period',
                    dataIndex: 'warranty',
                    key: 'warranty',
                    render: (warranty: string) => (
                        <span>
                            {warranty || <span className="text-slate-400 italic">None</span>}
                        </span>
                    ),
                }, {
                    title: 'Expiry Date',
                    key: 'expiryDate',
                    render: (_, record) => (
                        <span>
                            {record.warrantyExpiry ? (
                                <div>
                                    <div className="font-medium text-slate-800 dark:text-slate-200">{record.warrantyExpiry.toLocaleDateString()}</div>
                                    {record.warrantyStatus === 'Active' && record.daysRemaining !== undefined && (
                                        <div className={`text-xs mt-0.5 ${record.daysRemaining <= 30 ? 'text-amber-600 font-bold' : 'text-slate-500 dark:text-slate-400'}`}>
                                            {record.daysRemaining} days left
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <span className="text-slate-400">-</span>
                            )}
                        </span>
                    ),
                }, {
                    title: 'Status',
                    dataIndex: 'warrantyStatus',
                    key: 'status',
                    align: 'center',
                    render: (status: string) => (
                        <Tag 
                            color={
                                status === 'Active' ? 'green' : 
                                status === 'Expired' ? 'red' : 
                                'default'
                            }
                            className="text-xs font-semibold"
                        >
                            {status}
                        </Tag>
                    ),
                }]}
                rowKey={(record) => `${record.transactionId}-${record.id}`}
                pagination={{ pageSize: 10, showSizeChanger: true }}
                locale={{
                    emptyText: (
                        <div className="p-8 text-center text-slate-500 dark:text-slate-400">
                            No sold items found matching your search.
                        </div>
                    )
                }}
            />
        </div>
    );
};

export default Aftersales;

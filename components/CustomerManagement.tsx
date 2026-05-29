import React, { useMemo, useState } from 'react';
import type { AppStore, Customer } from '../types';
import { Table, Button, Input, message } from 'antd';
import type { TableProps } from 'antd';
import { doc, updateDoc } from 'firebase/firestore';
import { httpsCallable, getFunctions } from 'firebase/functions';
import { db } from '../firebase';
import { Icon } from './icons';

const { Search } = Input;

interface CustomerManagementProps {
    store: AppStore;
}

type CustomerWithPortalMeta = Customer & {
    portalStatus?: Customer['status'];
};

const CustomerManagement: React.FC<CustomerManagementProps> = ({ store }) => {
    const { currentUser, customers: crmCustomers } = store;
    const [searchTerm, setSearchTerm] = useState('');

    const canManage = currentUser?.role === 'super-admin' || currentUser?.role === 'admin';

    if (!canManage) {
        return (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h2 className="text-lg font-bold mb-2">Customer Portal Management</h2>
                <p className="text-sm text-slate-500">
                    Customer approval, blocking, and portal account moderation are limited to admin and super-admin accounts.
                </p>
            </div>
        );
    }

    const handleApprove = async (customer: CustomerWithPortalMeta) => {
        try {
            await updateDoc(doc(db, 'customers', customer.id), {
                status: 'approved',
                updatedAt: new Date()
            });

            message.success('Customer approved successfully');
        } catch (error) {
            console.error('Error approving customer:', error);
            message.error('Failed to approve customer');
        }
    };

    const handleBlock = async (customer: CustomerWithPortalMeta) => {
        if (!confirm(`Are you sure you want to block ${customer.name}?`)) return;
        
        try {
            const currentTags = customer.tags || [];
            const BLOCKED_TAG = 'Blocked';
            const newTags = currentTags.includes(BLOCKED_TAG)
                ? currentTags
                : [...currentTags, BLOCKED_TAG];

            await updateDoc(doc(db, 'customers', customer.id), {
                status: 'blocked',
                tags: newTags,
                updatedAt: new Date()
            });

            if (customer.uid) {
                try {
                    const functions = getFunctions();
                    functions.region = 'us-central1';
                    const disableUser = httpsCallable(functions, 'disableCustomerAuth');
                    await disableUser({ uid: customer.uid });
                } catch (authError) {
                    console.error('Error disabling Firebase user:', authError);
                }
            }

            message.success('Customer blocked successfully');
        } catch (error) {
            console.error('Error blocking customer:', error);
            message.error('Failed to block customer');
        }
    };

    const handleUnblock = async (customer: CustomerWithPortalMeta) => {
        try {
            const BLOCKED_TAG = 'Blocked';
            const newTags = (customer.tags || []).filter(t => t !== BLOCKED_TAG);

            await updateDoc(doc(db, 'customers', customer.id), {
                status: 'approved',
                tags: newTags,
                updatedAt: new Date()
            });

            if (customer.uid) {
                try {
                    const functions = getFunctions();
                    functions.region = 'us-central1';
                    const enableUser = httpsCallable(functions, 'enableCustomerAuth');
                    await enableUser({ uid: customer.uid });
                } catch (authError) {
                    console.error('Error enabling Firebase user:', authError);
                }
            }

            message.success('Customer unblocked successfully');
        } catch (error) {
            console.error('Error unblocking customer:', error);
            message.error('Failed to unblock customer');
        }
    };

    const mergedCustomers: CustomerWithPortalMeta[] = useMemo(
        () => crmCustomers.map((customer) => ({
            ...customer,
            portalStatus: customer.status
        })),
        [crmCustomers]
    );

    const filteredCustomers = mergedCustomers.filter(c =>
        (c.name?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
        (c.email?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
        (c.id?.toLowerCase() || '').includes(searchTerm.toLowerCase())
    );

    const columns: TableProps<CustomerWithPortalMeta>['columns'] = [
        {
            title: 'Customer ID',
            dataIndex: 'id',
            key: 'id',
            width: 140,
            render: (id) => <span className="font-mono text-xs">{id}</span>
        },
        {
            title: 'Name',
            dataIndex: 'name',
            key: 'name',
        },
        {
            title: 'Email',
            dataIndex: 'email',
            key: 'email',
        },
        {
            title: 'Phone',
            dataIndex: 'phone',
            key: 'phone',
        },
        {
            title: 'Loyalty Tier',
            dataIndex: 'loyaltyTier',
            key: 'loyaltyTier',
            render: (tier) => {
                const colors: Record<string, string> = {
                    'Bronze': 'bg-amber-100 text-amber-800',
                    'Silver': 'bg-gray-200 text-gray-800',
                    'Gold': 'bg-yellow-100 text-yellow-800',
                    'Platinum': 'bg-purple-100 text-purple-800'
                };
                return (
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${colors[tier] || 'bg-gray-100'}`}>
                        {tier}
                    </span>
                );
            }
        },
        {
            title: 'Points',
            dataIndex: 'loyaltyPoints',
            key: 'loyaltyPoints',
            render: (points) => points?.toLocaleString() || '0'
        },
        {
            title: 'Total Orders',
            dataIndex: 'totalPurchases',
            key: 'totalPurchases',
        },
        {
            title: 'Status',
            dataIndex: 'portalStatus',
            key: 'portalStatus',
            render: (status) => {
                const colors: Record<string, string> = {
                    'pending': 'bg-yellow-100 text-yellow-800',
                    'approved': 'bg-green-100 text-green-800',
                    'blocked': 'bg-red-100 text-red-800',
                    'no-portal': 'bg-slate-100 text-slate-600'
                };
                const normalizedStatus = status || 'no-portal';
                return (
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${colors[normalizedStatus] || 'bg-gray-100'}`}>
                        {normalizedStatus === 'no-portal' ? 'No Portal' : normalizedStatus}
                    </span>
                );
            }
        },
        {
            title: 'Actions',
            key: 'actions',
            width: 200,
            render: (_, record) => (
                <div className="flex gap-2">
                    {record.portalStatus === 'pending' && (
                        <Button
                            type="primary"
                            size="small"
                            onClick={() => handleApprove(record)}
                        >
                            Approve
                        </Button>
                    )}
                    {record.portalStatus === 'approved' && (
                        <Button
                            danger
                            size="small"
                            onClick={() => handleBlock(record)}
                        >
                            Block
                        </Button>
                    )}
                    {record.portalStatus === 'blocked' && (
                        <Button
                            size="small"
                            onClick={() => handleUnblock(record)}
                        >
                            Unblock
                        </Button>
                    )}
                </div>
            )
        }
    ];

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center">
                <Search
                    placeholder="Search by name, email, or customer ID"
                    onChange={(e) => setSearchTerm(e.target.value)}
                    style={{ width: 300 }}
                    allowClear
                />
                <Button onClick={() => message.success('Customer list refreshed')} icon={<Icon name="refresh-cw" size={16} />}>
                    Refresh
                </Button>
            </div>

            <Table
                columns={columns}
                dataSource={filteredCustomers}
                rowKey="id"
                pagination={{
                    pageSize: 10,
                    showSizeChanger: true,
                    showTotal: (total) => `Total ${total} customers`
                }}
            />
        </div>
    );
};

export default CustomerManagement;

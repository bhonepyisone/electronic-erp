import React, { useState, useEffect } from 'react';
import type { AppStore, CustomerPortalUser, Customer } from '../types';
import { Table, Button, Input, message } from 'antd';
import type { TableProps } from 'antd';
import { db } from '../firebase';
import { collection, getDocs, doc, updateDoc, setDoc } from 'firebase/firestore';
import { httpsCallable, getFunctions } from 'firebase/functions';
import { Icon } from './icons';

const { Search } = Input;

interface CustomerManagementProps {
    store: AppStore;
}

const CustomerManagement: React.FC<CustomerManagementProps> = ({ store }) => {
    const { currentUser } = store;
    const [customers, setCustomers] = useState<CustomerPortalUser[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    const canManage = currentUser?.role === 'super-admin' || currentUser?.role === 'admin' || currentUser?.role === 'business-owner';

    useEffect(() => {
        fetchCustomers();
    }, []);

    const fetchCustomers = async () => {
        setLoading(true);
        try {
            const customersQuery = collection(db, 'customers');
            const snapshot = await getDocs(customersQuery);
            const customerData = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            })) as CustomerPortalUser[];
            setCustomers(customerData);
        } catch (error) {
            console.error('Error fetching customers:', error);
            message.error('Failed to fetch customers');
        } finally {
            setLoading(false);
        }
    };

    const handleApprove = async (customer: CustomerPortalUser) => {
        try {
            // Update portal customer status
            await updateDoc(doc(db, 'customers', customer.id), {
                status: 'approved',
                updatedAt: new Date()
            });

            // Sync to ERP customers collection
            const erpCustomerData: Omit<Customer, 'id'> = {
                name: customer.name,
                email: customer.email,
                phone: customer.phone,
                address: customer.address,
                type: 'retail',
                tags: ['portal-customer'],
                creditLimit: customer.creditLimit || 0,
                creditBalance: customer.creditBalance || 0,
                notes: [],
                loyaltyPoints: customer.loyaltyPoints || 0,
                loyaltyTier: customer.loyaltyTier || 'Bronze',
                totalPurchases: customer.totalPurchases || 0,
                createdAt: customer.createdAt
            };

            // Use the same customerId as the portal customer
            await setDoc(doc(db, 'customers', customer.customerId), {
                ...erpCustomerData,
                id: customer.customerId,
                portalUid: customer.id, // Link back to portal customer
                syncedAt: new Date()
            });

            // Update portal customer with erpCustomerId reference
            await updateDoc(doc(db, 'customers', customer.id), {
                erpCustomerId: customer.customerId
            });

            message.success('Customer approved and synced to ERP successfully');
            fetchCustomers();
        } catch (error) {
            console.error('Error approving customer:', error);
            message.error('Failed to approve customer');
        }
    };

    const handleBlock = async (customer: CustomerPortalUser) => {
        if (!confirm(`Are you sure you want to block ${customer.name}?`)) return;
        
        try {
            // Update portal customer status
            await updateDoc(doc(db, 'customers', customer.id), {
                status: 'blocked',
                updatedAt: new Date()
            });

            // Disable Firebase Auth user
            try {
                const functions = getFunctions();
                functions.region = 'us-central1';
                const disableUser = httpsCallable(functions, 'disableCustomerAuth');
                await disableUser({ uid: customer.id });
            } catch (authError) {
                console.error('Error disabling Firebase user:', authError);
            }

            // Update ERP customer if exists
            if (customer.erpCustomerId) {
                await updateDoc(doc(db, 'customers', customer.erpCustomerId), {
                    status: 'blocked',
                    updatedAt: new Date()
                });
            }

            message.success('Customer blocked successfully');
            fetchCustomers();
        } catch (error) {
            console.error('Error blocking customer:', error);
            message.error('Failed to block customer');
        }
    };

    const handleUnblock = async (customer: CustomerPortalUser) => {
        try {
            // Update portal customer status
            await updateDoc(doc(db, 'customers', customer.id), {
                status: 'approved',
                updatedAt: new Date()
            });

            // Re-enable Firebase Auth user
            try {
                const functions = getFunctions();
                functions.region = 'us-central1';
                const enableUser = httpsCallable(functions, 'enableCustomerAuth');
                await enableUser({ uid: customer.id });
            } catch (authError) {
                console.error('Error enabling Firebase user:', authError);
            }

            // Update ERP customer if exists
            if (customer.erpCustomerId) {
                await updateDoc(doc(db, 'customers', customer.erpCustomerId), {
                    status: 'approved',
                    updatedAt: new Date()
                });
            }

            message.success('Customer unblocked successfully');
            fetchCustomers();
        } catch (error) {
            console.error('Error unblocking customer:', error);
            message.error('Failed to unblock customer');
        }
    };

    const filteredCustomers = customers.filter(c =>
        (c.name?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
        (c.email?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
        (c.customerId?.toLowerCase() || '').includes(searchTerm.toLowerCase())
    );

    const columns: TableProps<CustomerPortalUser>['columns'] = [
        {
            title: 'Customer ID',
            dataIndex: 'customerId',
            key: 'customerId',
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
            dataIndex: 'status',
            key: 'status',
            render: (status) => {
                const colors: Record<string, string> = {
                    'pending': 'bg-yellow-100 text-yellow-800',
                    'approved': 'bg-green-100 text-green-800',
                    'blocked': 'bg-red-100 text-red-800'
                };
                return (
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${colors[status] || 'bg-gray-100'}`}>
                        {status}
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
                    {record.status === 'pending' && canManage && (
                        <Button
                            type="primary"
                            size="small"
                            onClick={() => handleApprove(record)}
                        >
                            Approve
                        </Button>
                    )}
                    {record.status === 'approved' && canManage && (
                        <Button
                            danger
                            size="small"
                            onClick={() => handleBlock(record)}
                        >
                            Block
                        </Button>
                    )}
                    {record.status === 'blocked' && canManage && (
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
                <Button onClick={fetchCustomers} icon={<Icon name="refresh-cw" size={16} />}>
                    Refresh
                </Button>
            </div>

            <Table
                columns={columns}
                dataSource={filteredCustomers}
                rowKey="id"
                loading={loading}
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

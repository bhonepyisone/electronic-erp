import React, { useState, useMemo } from 'react';
import type { AppStore, User, UserRole } from '../types';
import { Table, Button, Tag } from 'antd';
import type { TableProps } from 'antd';
import UserFormModal from './UserFormModal';
import RBACMatrix from './RBACMatrix';
import UserActivityMonitoring from './UserActivityMonitoring';
import TrainingManagement from './TrainingManagement';
import PerformanceEvaluation from './PerformanceEvaluation';
import TimeAttendanceTracking from './TimeAttendanceTracking';
import LeaveManagement from './LeaveManagement';
import SkillAssessment from './SkillAssessment';
import OrganizationalChart from './OrganizationalChart';
import EmployeeSelfService from './EmployeeSelfService';
import CompactTabs from './CompactTabs';
import CustomerManagement from './CustomerManagement';
const UserManagement: React.FC<{ store: AppStore }> = ({ store }) => {
  const { users, addUser, updateUser, deleteUser, currentUser, branches } = store;
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [isReadOnlyMode, setIsReadOnlyMode] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Use a single state for active tab
  const [activeTab, setActiveTab] = useState<'user-list' | 'rbac' | 'activity' | 'training' | 'performance' | 'time-attendance' | 'leave-management' | 'skill-assessment' | 'org-chart' | 'self-service' | 'customers'>('user-list');
  const canManage = (targetRole: UserRole): boolean => {
    if (currentUser?.role === 'super-admin') return true;
    if (currentUser?.role === 'admin') return true;
    if (currentUser?.role === 'business-owner' && targetRole === 'staff') return true;
    return false;
  }

  const canAddUsers = currentUser?.role === 'super-admin' || currentUser?.role === 'admin' || currentUser?.role === 'business-owner';

  // Auto-sync admin claims if user list is empty (likely due to claim mismatch)
  React.useEffect(() => {
    const syncAdminClaimsIfNeeded = async () => {
      // Only attempt sync if current user is admin and users list is empty or very small
      if (currentUser && (currentUser.role === 'super-admin' || currentUser.role === 'admin') && users.length <= 1) {
        try {
          const { getFunctions, httpsCallable } = await import('firebase/functions');
          const { auth } = await import('../firebase');

          if (!auth.currentUser) return;

          // Refresh token to ensure latest claims
          await auth.currentUser.getIdToken(true);

          const functions = getFunctions();
          functions.region = 'us-central1';

          const syncAllUserClaims = httpsCallable(functions, 'syncAllUserClaims');
          await syncAllUserClaims();

          console.log('Auto-synced admin claims due to empty user list');
        } catch (error) {
          console.error('Failed to auto-sync admin claims:', error);
        }
      }
    };

    syncAdminClaimsIfNeeded();
  }, [currentUser, users.length]);

  const filteredUsers = useMemo(() =>
    users.filter(u =>
      (u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.role.toLowerCase().includes(searchTerm.toLowerCase())) &&
      (u.status || 'Active') !== 'Deleted' // Filter out deleted users
    ), [users, searchTerm]);

  const openAddModal = () => {
    setEditingUser(null);
    setIsReadOnlyMode(false);
    setIsModalOpen(true);
  };

  const openProfile = (user: User) => {
    setEditingUser(user);
    setIsReadOnlyMode(true);
    setIsModalOpen(true);
  };

  const openEditModal = (user: User) => {
    setEditingUser(user);
    setIsReadOnlyMode(false);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingUser(null);
  };

  const handleDelete = (userId: string) => {
    if (window.confirm('Are you sure you want to delete this user?')) {
      deleteUser(userId);
    }
  };

  // Handle tab changes
  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId as any);
  };

  // Define tabs
  const tabs = [
    { id: 'user-list', label: 'Users' },
    { id: 'customers', label: 'Customers' },
    { id: 'rbac', label: 'Access' },
    { id: 'activity', label: 'Activity' },
    { id: 'training', label: 'Training' },
    { id: 'performance', label: 'Performance' },
    { id: 'time-attendance', label: 'Time' },
    { id: 'leave-management', label: 'Leave' },
    { id: 'skill-assessment', label: 'Skills' },
    { id: 'org-chart', label: 'Org' },
    { id: 'self-service', label: 'Self' }
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex gap-2">
          {activeTab === 'user-list' && canAddUsers && (
            <button onClick={openAddModal} className="btn btn-primary">
              Add User
            </button>
          )}
          {activeTab === 'user-list' && currentUser?.role === 'super-admin' && (
            <button 
              onClick={async () => {
                try {
                  await store.refreshUsers();
                  alert('User list refreshed successfully!');
                } catch (error) {
                  console.error('Error refreshing users:', error);
                  alert('Error refreshing users. Check console for details.');
                }
              }} 
              className="btn btn-secondary"
            >
              Refresh Users
            </button>
          )}
        </div>
      </div>
      
      <CompactTabs 
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        className="rounded-lg border border-slate-200 dark:border-slate-700"
      />

      {activeTab === 'user-list' && (
        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
          <input
            type="text"
            placeholder="Search by name or role..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input-field w-full"
          />
        </div>
      )}

      {activeTab === 'customers' && (
        <CustomerManagement store={store} />
      )}

      {activeTab === 'rbac' ? (
        <RBACMatrix embedded={true} />
      ) : activeTab === 'activity' ? (
        <UserActivityMonitoring store={store} embedded={true} />
      ) : activeTab === 'training' ? (
        <TrainingManagement store={store} embedded={true} />
      ) : activeTab === 'performance' ? (
        <PerformanceEvaluation store={store} embedded={true} />
      ) : activeTab === 'time-attendance' ? (
        <TimeAttendanceTracking store={store} embedded={true} />
      ) : activeTab === 'leave-management' ? (
        <LeaveManagement store={store} embedded={true} />
      ) : activeTab === 'skill-assessment' ? (
        <SkillAssessment store={store} embedded={true} />
      ) : activeTab === 'org-chart' ? (
        <OrganizationalChart store={store} embedded={true} />
      ) : activeTab === 'self-service' ? (
        <EmployeeSelfService store={store} embedded={true} />
      ) : (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-x-auto">
          <Table 
            size="small"
            dataSource={filteredUsers}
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
              render: (name: string, record: User) => (
                <Button 
                  type="link"
                  onClick={() => openProfile(record)}
                  className="text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300 p-0 h-auto"
                >
                  {name}
                </Button>
              ),
            }, {
              title: 'Username',
              dataIndex: 'username',
              key: 'username',
              render: (username: string) => (
                <span className="text-slate-500 dark:text-slate-400 text-sm">{username}</span>
              ),
            }, {
              title: 'Role',
              dataIndex: 'role',
              key: 'role',
              render: (role: string) => (
                <span className="text-slate-500 dark:text-slate-400 capitalize">{role.replace('-', ' ')}</span>
              ),
            }, {
              title: 'Branch',
              key: 'branch',
              render: (_, record: User) => (
                <span className="text-slate-500 dark:text-slate-400">
                  {record.branchId ? branches.find(b => b.id === record.branchId)?.name : <span className="text-xs italic text-slate-400">All Branches</span>}
                </span>
              ),
            }, {
              title: 'Actions',
              key: 'actions',
              render: (_, record: User) => (
                <div className="flex space-x-2">
                  {(canManage(record.role) || record.id === currentUser?.id) && (
                    <Button onClick={() => openEditModal(record)} size="small">Edit</Button>
                  )}
                  {canManage(record.role) && record.id !== currentUser?.id && record.id !== 'u1' && (record.status || 'Active') !== 'Deleted' && (
                      <Button onClick={() => handleDelete(record.id)} size="small" danger>Delete</Button>
                  )}
                  {!(canManage(record.role) || record.id === currentUser?.id) && <span className="text-xs text-slate-400">Read-only</span>}
                </div>
              ),
            }]}
            rowKey="id"
            pagination={{ pageSize: 10, showSizeChanger: true }}
          />
        </div>
      )}

      {isModalOpen && (
        <UserFormModal
          user={editingUser}
          onClose={closeModal}
          onSave={(data) => {
              if (editingUser) updateUser({ ...editingUser, ...data });
              else addUser(data);
              closeModal();
          }}
          currentUser={currentUser}
          initialReadOnly={isReadOnlyMode}
          branches={branches}
        />
      )}
    </div>
  );
};

export default UserManagement;
import React, { useState, useEffect, useMemo } from 'react';
import { useAppStore } from '../hooks/useAppStore';
import { subscribeToHistoryLogs } from '../services/firestore';

interface HistoryFilter {
  entityType?: string;
  action?: string;
  branchId?: string;
  dateRange?: { start: Date | null; end: Date | null };
}

const AuditLog: React.FC = () => {
  const { currentUser, branches, historyLogs } = useAppStore();
  const [filters, setFilters] = useState<HistoryFilter>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribe = () => {};

    if (currentUser) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoading(true);
      unsubscribe = subscribeToHistoryLogs(
        () => {
          setLoading(false);
        },
        (error) => {
          console.error('Error loading history logs:', error);
          setLoading(false);
        },
        // Apply branch filter based on user role
        currentUser.role === 'staff' || currentUser.role === 'business-owner' 
          ? currentUser.branchId 
          : filters.branchId
      );
    }

    return () => {
      unsubscribe();
    };
  }, [currentUser, filters.branchId]);

  const handleFilterChange = (field: keyof HistoryFilter, value: any) => {
    setFilters(prev => ({ ...prev, [field]: value }));
  };

  // Filter logs based on UI filters
  const filteredLogs = useMemo(() => {
    return historyLogs.filter(log => {
      if (filters.entityType && log.entityType !== filters.entityType) return false;
      if (filters.action && log.action !== filters.action) return false;
      if (filters.branchId && log.branchId !== filters.branchId) return false;
      
      if (filters.dateRange?.start && new Date(log.timestamp) < filters.dateRange.start) return false;
      if (filters.dateRange?.end && new Date(log.timestamp) > filters.dateRange.end) return false;
      
      return true;
    });
  }, [historyLogs, filters]);

  const getRoleColor = (role: string) => {
    switch (role.toLowerCase()) {
      case 'staff': return 'bg-blue-100 text-blue-800';
      case 'business owner': return 'bg-purple-100 text-purple-800';
      case 'admin': return 'bg-yellow-100 text-yellow-800';
      case 'super admin': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getActionColor = (action: string) => {
    switch (action.toLowerCase()) {
      case 'create': return 'text-green-600 bg-green-50';
      case 'update': return 'text-blue-600 bg-blue-50';
      case 'delete': return 'text-red-600 bg-red-50';
      case 'stock_in': return 'text-green-600 bg-green-50';
      case 'stock_out': return 'text-orange-600 bg-orange-50';
      case 'price_change': return 'text-purple-600 bg-purple-50';
      case 'status_change': return 'text-yellow-600 bg-yellow-50';
      default: return 'text-gray-600 bg-gray-50';
    }
  };

  const getEntityTypeColor = (type: string) => {
    switch (type.toLowerCase()) {
      case 'product': return 'bg-indigo-100 text-indigo-800';
      case 'sale': return 'bg-green-100 text-green-800';
      case 'inventory': return 'bg-orange-100 text-orange-800';
      case 'user': return 'bg-pink-100 text-pink-800';
      case 'customer': return 'bg-teal-100 text-teal-800';
      case 'payment': return 'bg-amber-100 text-amber-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleString();
  };

  return (
    <div className="p-6 bg-white rounded-lg shadow">
      <h2 className="text-2xl font-bold mb-6">Audit Trail</h2>
      
      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Entity Type</label>
          <select
            value={filters.entityType || ''}
            onChange={(e) => handleFilterChange('entityType', e.target.value || undefined)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
          >
            <option value="">All Types</option>
            <option value="product">Product</option>
            <option value="sale">Sale</option>
            <option value="inventory">Inventory</option>
            <option value="user">User</option>
            <option value="customer">Customer</option>
            <option value="payment">Payment</option>
          </select>
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Action</label>
          <select
            value={filters.action || ''}
            onChange={(e) => handleFilterChange('action', e.target.value || undefined)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
          >
            <option value="">All Actions</option>
            <option value="create">Create</option>
            <option value="update">Update</option>
            <option value="delete">Delete</option>
            <option value="stock_in">Stock In</option>
            <option value="stock_out">Stock Out</option>
            <option value="price_change">Price Change</option>
            <option value="status_change">Status Change</option>
          </select>
        </div>
        
        {(currentUser?.role === 'admin' || currentUser?.role === 'super-admin') && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Branch</label>
            <select
              value={filters.branchId || ''}
              onChange={(e) => handleFilterChange('branchId', e.target.value || undefined)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
            >
              <option value="">All Branches</option>
              {branches.map(branch => (
                <option key={branch.id} value={branch.id}>{branch.name}</option>
              ))}
            </select>
          </div>
        )}
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Source</label>
          <select
            value={filters.dateRange ? 'recent' : ''}
            onChange={(e) => {
              if (e.target.value === 'today') {
                const today = new Date();
                handleFilterChange('dateRange', {
                  start: new Date(today.getFullYear(), today.getMonth(), today.getDate()),
                  end: new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)
                });
              } else if (e.target.value === 'week') {
                const weekAgo = new Date();
                weekAgo.setDate(weekAgo.getDate() - 7);
                handleFilterChange('dateRange', {
                  start: weekAgo,
                  end: new Date()
                });
              } else if (e.target.value === 'month') {
                const monthAgo = new Date();
                monthAgo.setMonth(monthAgo.getMonth() - 1);
                handleFilterChange('dateRange', {
                  start: monthAgo,
                  end: new Date()
                });
              } else {
                handleFilterChange('dateRange', undefined);
              }
            }}
            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
          >
            <option value="">All Time</option>
            <option value="today">Today</option>
            <option value="week">Last Week</option>
            <option value="month">Last Month</option>
          </select>
        </div>
      </div>
      
      {/* Clear Filters Button */}
      <div className="mb-4">
        <button
          onClick={() => setFilters({})}
          className="text-sm text-blue-600 hover:text-blue-800"
        >
          Clear Filters
        </button>
      </div>
      
      {/* Loading State */}
      {loading && (
        <div className="flex justify-center items-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          <span className="ml-2">Loading audit logs...</span>
        </div>
      )}
      
      {/* Results Count */}
      {!loading && (
        <div className="mb-4 text-sm text-gray-600">
          Showing {filteredLogs.length} of {historyLogs.length} records
        </div>
      )}
      
      {/* History Logs Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Entity
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Action
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Changes
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Performed By
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Source
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Timestamp
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Branch
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredLogs.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-4 text-center text-sm text-gray-500">
                  {loading ? 'Loading...' : 'No audit logs found'}
                </td>
              </tr>
            ) : (
              filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className={`px-2 py-1 text-xs font-medium rounded-full ${getEntityTypeColor(log.entityType)}`}>
                        {log.entityType}
                      </div>
                      <div className="ml-2 text-sm text-gray-900">{log.entityId}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className={`px-2 py-1 text-xs font-medium rounded-full ${getActionColor(log.action)}`}>
                      {log.action}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm text-gray-900 max-w-xs truncate">
                      {log.changes ? Object.entries(log.changes).map(([field, change]) => 
                        `${field}: ${(change as any).from} → ${(change as any).to}`
                      ).join(', ') : '-'}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{log.performedBy.userId}</div>
                    <div className={`text-xs px-2 py-1 inline-block rounded-full ${getRoleColor(log.performedBy.role)}`}>
                      {log.performedBy.role}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {log.source}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {formatDate(log.timestamp)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {log.branchId}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AuditLog;
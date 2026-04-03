import React, { useState, useEffect, useMemo } from 'react';
import { useAppStore } from '../hooks/useAppStore';
import { subscribeToHistoryLogs } from '../services/firestore/history.service';
import CompactFilterBar, { CompactFilterField, CompactFilterSelect } from './CompactFilterBar';
import UniversalLoader from './UniversalLoader';

interface HistoryFilter {
  entityType?: string;
  action?: string;
  branchId?: string;
  dateRange?: { start: Date | null; end: Date | null };
}

const AuditLog: React.FC = () => {
  const { currentUser, branches, historyLogs, setHistoryLogs } = useAppStore();
  const [filters, setFilters] = useState<HistoryFilter>({});
  const [loading, setLoading] = useState(true);
  const getSafeDate = (value: unknown): Date => {
    if (value instanceof Date) return value;
    if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
      return (value as { toDate: () => Date }).toDate();
    }
    const parsed = new Date(value as string | number | Date);
    return Number.isNaN(parsed.getTime()) ? new Date(0) : parsed;
  };

  useEffect(() => {
    let unsubscribe = () => {};

    if (currentUser) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoading(true);
      unsubscribe = subscribeToHistoryLogs(
        (logs) => {
          const normalizedLogs = logs.map((log) => ({
            ...log,
            timestamp: (log.timestamp as any)?.toDate ? (log.timestamp as any).toDate() : log.timestamp,
            date: (log.date as any)?.toDate ? (log.date as any).toDate() : log.date
          }));
          setHistoryLogs(normalizedLogs);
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
  }, [currentUser, filters.branchId, setHistoryLogs]);

  const handleFilterChange = (field: keyof HistoryFilter, value: any) => {
    setFilters(prev => ({ ...prev, [field]: value }));
  };

  // Filter logs based on UI filters
  const filteredLogs = useMemo(() => {
    return historyLogs.filter(log => {
      if (filters.entityType && log.entityType !== filters.entityType) return false;
      if (filters.action && log.action !== filters.action) return false;
      if (filters.branchId && log.branchId !== filters.branchId) return false;
      
      if (filters.dateRange?.start && getSafeDate(log.timestamp) < filters.dateRange.start) return false;
      if (filters.dateRange?.end && getSafeDate(log.timestamp) > filters.dateRange.end) return false;
      
      return true;
    }).sort((a, b) => getSafeDate(b.timestamp).getTime() - getSafeDate(a.timestamp).getTime());
  }, [historyLogs, filters]);

  const getRoleColor = (role: string) => {
    switch ((role || '').toLowerCase()) {
      case 'staff': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300';
      case 'business owner': return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300';
      case 'manager': return 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-300';
      case 'admin': return 'bg-yellow-100 text-yellow-800 dark:bg-amber-900/30 dark:text-amber-300';
      case 'super admin': return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
      default: return 'bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-200';
    }
  };

  const getActionColor = (action: string) => {
    switch (action.toLowerCase()) {
      case 'create': return 'bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-300';
      case 'update': return 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300';
      case 'delete': return 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300';
      case 'stock_in': return 'bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-300';
      case 'stock_out': return 'bg-orange-50 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300';
      case 'price_change': return 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300';
      case 'status_change': return 'bg-yellow-50 text-yellow-700 dark:bg-amber-900/30 dark:text-amber-300';
      default: return 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200';
    }
  };

  const getEntityTypeColor = (type: string) => {
    switch (type.toLowerCase()) {
      case 'product': return 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300';
      case 'sale': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
      case 'inventory': return 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300';
      case 'user': return 'bg-pink-100 text-pink-800 dark:bg-pink-900/30 dark:text-pink-300';
      case 'customer': return 'bg-teal-100 text-teal-800 dark:bg-teal-900/30 dark:text-teal-300';
      case 'payment': return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300';
      default: return 'bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-200';
    }
  };

  const formatDate = (date: Date) => {
    return getSafeDate(date).toLocaleString();
  };
  const activeFilterCount =
    (filters.entityType ? 1 : 0) +
    (filters.action ? 1 : 0) +
    (filters.branchId ? 1 : 0) +
    (filters.dateRange ? 1 : 0);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800/95">
      <h2 className="mb-6 text-2xl font-bold text-slate-900 dark:text-slate-100">Audit Trail</h2>
      
      <CompactFilterBar
        title="Audit Filters"
        subtitle="Standardized log filtering for entity, action, branch, and time range."
        onReset={() => setFilters({})}
        resetLabel="Clear Filters"
        activeFilterCount={activeFilterCount}
        summary={(
          <div className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
            {filteredLogs.length} of {historyLogs.length}
          </div>
        )}
        className="mb-4"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <CompactFilterField label="Entity Type">
            <CompactFilterSelect
              value={filters.entityType || ''}
              onChange={(e) => handleFilterChange('entityType', e.target.value || undefined)}
            >
              <option value="">All Types</option>
              <option value="product">Product</option>
              <option value="sale">Sale</option>
              <option value="inventory">Inventory</option>
              <option value="user">User</option>
              <option value="customer">Customer</option>
              <option value="payment">Payment</option>
            </CompactFilterSelect>
          </CompactFilterField>
          <CompactFilterField label="Action">
            <CompactFilterSelect
              value={filters.action || ''}
              onChange={(e) => handleFilterChange('action', e.target.value || undefined)}
            >
              <option value="">All Actions</option>
              <option value="create">Create</option>
              <option value="update">Update</option>
              <option value="delete">Delete</option>
              <option value="stock_in">Stock In</option>
              <option value="stock_out">Stock Out</option>
              <option value="price_change">Price Change</option>
              <option value="status_change">Status Change</option>
            </CompactFilterSelect>
          </CompactFilterField>
          {(currentUser?.role === 'admin' || currentUser?.role === 'super-admin') && (
            <CompactFilterField label="Branch">
              <CompactFilterSelect
                value={filters.branchId || ''}
                onChange={(e) => handleFilterChange('branchId', e.target.value || undefined)}
              >
                <option value="">All Branches</option>
                {branches.map(branch => (
                  <option key={branch.id} value={branch.id}>{branch.name}</option>
                ))}
              </CompactFilterSelect>
            </CompactFilterField>
          )}
          <CompactFilterField label="Time Range">
            <CompactFilterSelect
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
            >
              <option value="">All Time</option>
              <option value="today">Today</option>
              <option value="week">Last Week</option>
              <option value="month">Last Month</option>
            </CompactFilterSelect>
          </CompactFilterField>
        </div>
      </CompactFilterBar>
      
      {/* Loading State */}
      {loading && (
        <div className="flex items-center justify-center py-8 text-slate-600 dark:text-slate-300">
          <UniversalLoader size="md" label="Loading audit logs..." />
        </div>
      )}
      
      {/* Results Count */}
      {!loading && (
        <div className="mb-4 text-sm text-slate-600 dark:text-slate-400">
          Showing {filteredLogs.length} of {historyLogs.length} records
        </div>
      )}
      
      {/* History Logs Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
        <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-700">
          <thead className="bg-slate-50 dark:bg-slate-900/40">
            <tr>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Entity
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Action
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Changes
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Performed By
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Source
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Timestamp
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Branch
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-700 dark:bg-slate-800">
            {filteredLogs.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-4 text-center text-sm text-slate-500 dark:text-slate-400">
                  {loading ? 'Loading...' : 'No audit logs found'}
                </td>
              </tr>
            ) : (
              filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/40">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className={`px-2 py-1 text-xs font-medium rounded-full ${getEntityTypeColor(log.entityType)}`}>
                        {log.entityType}
                      </div>
                      <div className="ml-2 text-sm text-slate-900 dark:text-slate-100">{log.entityId}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className={`px-2 py-1 text-xs font-medium rounded-full ${getActionColor(log.action)}`}>
                      {log.action}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="max-w-xs truncate text-sm text-slate-900 dark:text-slate-100">
                        {log.changes ? Object.entries(log.changes).map(([field, change]) => 
                        `${field}: ${(change as any)?.from ?? '-'} → ${(change as any)?.to ?? '-'}`
                      ).join(', ') : '-'}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-slate-900 dark:text-slate-100">{log.performedBy?.userId || 'System'}</div>
                    <div className={`text-xs px-2 py-1 inline-block rounded-full ${getRoleColor(log.performedBy?.role || 'system')}`}>
                      {log.performedBy?.role || 'system'}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500 dark:text-slate-400">
                    {log.source || '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500 dark:text-slate-400">
                    {formatDate(log.timestamp)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500 dark:text-slate-400">
                    {log.branchId || '-'}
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

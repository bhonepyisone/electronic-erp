import React, { useState, useEffect, useMemo } from 'react';
import { useAppStore } from '../hooks/useAppStore';
import { SystemLog } from '../types';
import { subscribeToSystemLogs } from '../services/firestore/system-log.service';
import CompactFilterBar, { CompactFilterField, CompactFilterSelect } from './CompactFilterBar';
import UniversalLoader from './UniversalLoader';

interface SystemLogFilter {
  level?: string;
  service?: string;
  branchId?: string;
  dateRange?: { start: Date | null; end: Date | null };
}

const SystemLogs: React.FC = () => {
  const { currentUser, branches, systemLogs, setSystemLogs } = useAppStore();
  const [filters, setFilters] = useState<SystemLogFilter>({});
  const [loading, setLoading] = useState(true);
  const isLoadingRef = React.useRef(loading);

  useEffect(() => {
    let unsubscribe = () => {};

    if (currentUser && (currentUser.role === 'admin' || currentUser.role === 'super-admin')) {
      // Only set loading to true if we're not currently loading
      if (!isLoadingRef.current) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setLoading(true);
        isLoadingRef.current = true;
      }
      
      unsubscribe = subscribeToSystemLogs(
        (logs) => {
          const normalizedLogs = logs.map((log) => ({
            ...log,
            timestamp: (log.timestamp as any)?.toDate ? (log.timestamp as any).toDate() : log.timestamp
          }));
          setSystemLogs(normalizedLogs);
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setLoading(false);
          isLoadingRef.current = false;
        },
        (error) => {
          console.error('Error loading system logs:', error);
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setLoading(false);
          isLoadingRef.current = false;
        },
        // Apply branch filter based on user role
        currentUser.role === 'admin' || currentUser.role === 'super-admin' 
          ? filters.branchId 
          : undefined
      );
    } else {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoading(false); // Non-admin users can't view system logs
      isLoadingRef.current = false;
    }

    return () => {
      unsubscribe();
    };
  }, [currentUser, filters.branchId, setSystemLogs]);

  // Filter logs based on UI filters
  const filteredLogs = useMemo(() => {
    return systemLogs.filter(log => {
      if (filters.level && log.level !== filters.level) return false;
      if (filters.service && log.service !== filters.service) return false;
      if (filters.branchId && log.branchId !== filters.branchId) return false;
      
      if (filters.dateRange?.start && new Date(log.timestamp) < filters.dateRange.start) return false;
      if (filters.dateRange?.end && new Date(log.timestamp) > filters.dateRange.end) return false;
      
      return true;
    }).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [systemLogs, filters]);

  const handleFilterChange = (field: keyof SystemLogFilter, value: any) => {
    setFilters(prev => ({ ...prev, [field]: value }));
  };

  const getLevelColor = (level: string) => {
    switch (level.toLowerCase()) {
      case 'info': return 'bg-blue-100 text-blue-800';
      case 'warning': return 'bg-yellow-100 text-yellow-800';
      case 'error': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getServiceColor = (service: string) => {
    switch (service.toLowerCase()) {
      case 'firebase': return 'bg-purple-100 text-purple-800';
      case 'auth': return 'bg-pink-100 text-pink-800';
      case 'cloudinary': return 'bg-indigo-100 text-indigo-800';
      case 'marketplace': return 'bg-green-100 text-green-800';
      case 'api': return 'bg-blue-100 text-blue-800';
      case 'webhook': return 'bg-orange-100 text-orange-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleString();
  };
  const activeFilterCount =
    (filters.level ? 1 : 0) +
    (filters.service ? 1 : 0) +
    (filters.branchId ? 1 : 0) +
    (filters.dateRange ? 1 : 0);

  // Only allow admin and super admin to view system logs
  if (currentUser?.role !== 'admin' && currentUser?.role !== 'super-admin') {
    return (
      <div className="p-6 bg-white rounded-lg shadow">
        <h2 className="text-2xl font-bold mb-6">System Logs</h2>
        <div className="text-center py-8 text-gray-500">
          Access denied. System logs are only available to Admin and Super Admin users.
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 bg-white rounded-lg shadow">
      <h2 className="text-2xl font-bold mb-6">System Logs</h2>
      
      <CompactFilterBar
        title="System Log Filters"
        subtitle="Same compact filter surface for severity, service, branch, and recent-time views."
        onReset={() => setFilters({})}
        resetLabel="Clear Filters"
        activeFilterCount={activeFilterCount}
        summary={(
          <div className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
            {filteredLogs.length} of {systemLogs.length}
          </div>
        )}
        className="mb-4"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <CompactFilterField label="Level">
            <CompactFilterSelect
              value={filters.level || ''}
              onChange={(e) => handleFilterChange('level', e.target.value || undefined)}
            >
              <option value="">All Levels</option>
              <option value="info">Info</option>
              <option value="warning">Warning</option>
              <option value="error">Error</option>
            </CompactFilterSelect>
          </CompactFilterField>
          <CompactFilterField label="Service">
            <CompactFilterSelect
              value={filters.service || ''}
              onChange={(e) => handleFilterChange('service', e.target.value || undefined)}
            >
              <option value="">All Services</option>
              <option value="firebase">Firebase</option>
              <option value="auth">Authentication</option>
              <option value="cloudinary">Cloudinary</option>
              <option value="marketplace">Marketplace</option>
              <option value="api">API</option>
              <option value="webhook">Webhook</option>
            </CompactFilterSelect>
          </CompactFilterField>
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
                } else if (e.target.value === '24h') {
                  const dayAgo = new Date();
                  dayAgo.setHours(dayAgo.getHours() - 24);
                  handleFilterChange('dateRange', {
                    start: dayAgo,
                    end: new Date()
                  });
                } else {
                  handleFilterChange('dateRange', undefined);
                }
              }}
            >
              <option value="">All Time</option>
              <option value="24h">Last 24 Hours</option>
              <option value="today">Today</option>
              <option value="week">Last Week</option>
            </CompactFilterSelect>
          </CompactFilterField>
        </div>
      </CompactFilterBar>
      
      {/* Loading State */}
      {loading && (
        <div className="flex justify-center items-center py-8">
          <UniversalLoader size="md" label="Loading system logs..." />
        </div>
      )}
      
      {/* Results Count */}
      {!loading && (
        <div className="mb-4 text-sm text-gray-600">
          Showing {filteredLogs.length} of {systemLogs.length} records
        </div>
      )}
      
      {/* System Logs Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Level
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Service
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Message
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Branch
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Related Entity
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Timestamp
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredLogs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-4 text-center text-sm text-gray-500">
                  {loading ? 'Loading...' : 'No system logs found'}
                </td>
              </tr>
            ) : (
              filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className={`px-2 py-1 text-xs font-medium rounded-full ${getLevelColor(log.level)}`}>
                      {log.level.toUpperCase()}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className={`px-2 py-1 text-xs font-medium rounded-full ${getServiceColor(log.service)}`}>
                      {log.service}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm text-gray-900 max-w-md truncate">
                      {log.message}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {log.branchId || 'N/A'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {log.relatedEntityId || 'N/A'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {formatDate(log.timestamp)}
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

export default SystemLogs;

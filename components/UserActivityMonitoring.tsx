import React, { useState, useMemo } from 'react';
import type { AppStore, HistoryLog, User } from '../types';
import { Table, Button, Tag, Input, Select, DatePicker } from 'antd';
import type { TableProps } from 'antd';

interface UserActivityMonitoringProps {
  store: AppStore;
  embedded?: boolean;
}

const UserActivityMonitoring: React.FC<UserActivityMonitoringProps> = ({ store, embedded }) => {
  const { historyLogs, users } = store;
  const [searchTerm, setSearchTerm] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedUser, setSelectedUser] = useState('All');
  const [selectedAction, setSelectedAction] = useState('All');

  // Extract unique users from logs for the filter dropdown
  const uniqueUsers = useMemo(() => {
    const userSet = new Set(historyLogs.map(log => log.user));
    return Array.from(userSet).sort();
  }, [historyLogs]);

  // Extract unique actions from logs for the filter dropdown
  const uniqueActions = useMemo(() => {
    const actionSet = new Set(historyLogs.map(log => log.action));
    return Array.from(actionSet).sort();
  }, [historyLogs]);

  const filteredLogs = useMemo(() => {
    return historyLogs.filter(log => {
      const matchesSearch = 
        log.user.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.details?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.id.toLowerCase().includes(searchTerm.toLowerCase());
      
      let matchesDate = true;
      if (startDate) {
        matchesDate = matchesDate && new Date(log.date) >= new Date(startDate);
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        matchesDate = matchesDate && new Date(log.date) <= end;
      }

      const matchesUser = selectedUser === 'All' || log.user === selectedUser;
      const matchesAction = selectedAction === 'All' || log.action === selectedAction;

      return matchesSearch && matchesDate && matchesUser && matchesAction;
    }).sort((a, b) => b.date.getTime() - a.date.getTime()); // Sort by date descending
  }, [historyLogs, searchTerm, startDate, endDate, selectedUser, selectedAction]);

  const handleExportCSV = () => {
    if (filteredLogs.length === 0) {
      alert("No logs to export.");
      return;
    }
    
    const escapeCsvCell = (cell: any) => {
      if (cell === null || cell === undefined) return '';
      const str = String(cell);
      // Escape quotes by doubling them, then wrap in quotes if needed
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };
    
    const headers = ['Log ID', 'Date', 'Time', 'User', 'Action', 'Details'];
    const rows = filteredLogs.map(log => [
      log.id,
      log.date.toLocaleDateString(),
      log.date.toLocaleTimeString(),
      log.user,
      log.action,
      log.details || ''
    ].map(escapeCsvCell));
    
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `user_activity_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  const setDateRange = (days: number) => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - days);
    
    setEndDate(end.toISOString().split('T')[0]);
    setStartDate(start.toISOString().split('T')[0]);
  };

  const clearFilters = () => {
    setSearchTerm('');
    setStartDate('');
    setEndDate('');
    setSelectedUser('All');
    setSelectedAction('All');
  };

  // Group logs by user for summary statistics
  const userActivityStats = useMemo(() => {
    const stats: Record<string, { count: number, lastActivity: Date }> = {};
    
    historyLogs.forEach(log => {
      if (!stats[log.user]) {
        stats[log.user] = { count: 0, lastActivity: new Date(0) };
      }
      stats[log.user].count++;
      if (log.date > stats[log.user].lastActivity) {
        stats[log.user].lastActivity = log.date;
      }
    });
    
    return Object.entries(stats)
      .map(([user, data]) => ({ user, ...data }))
      .sort((a, b) => b.count - a.count);
  }, [historyLogs]);

  return (
    <div className="space-y-6">
      {!embedded && (
        <div className="flex justify-between items-center">
          <div></div>
          <button onClick={handleExportCSV} className="btn btn-secondary flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Export CSV
          </button>
        </div>
      )}

      {/* Summary Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
          <div className="flex items-center">
            <div className="p-3 bg-indigo-100 dark:bg-indigo-900/30 rounded-lg">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-indigo-600 dark:text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div className="ml-4">
              <h3 className="text-sm font-medium text-slate-500 dark:text-slate-400">Total Activities</h3>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{historyLogs.length}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
          <div className="flex items-center">
            <div className="p-3 bg-green-100 dark:bg-green-900/30 rounded-lg">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-green-600 dark:text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <div className="ml-4">
              <h3 className="text-sm font-medium text-slate-500 dark:text-slate-400">Active Users</h3>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{uniqueUsers.length}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
          <div className="flex items-center">
            <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-blue-600 dark:text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="ml-4">
              <h3 className="text-sm font-medium text-slate-500 dark:text-slate-400">Today's Activities</h3>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">
                {historyLogs.filter(log => {
                  const today = new Date();
                  const logDate = new Date(log.date);
                  return logDate.toDateString() === today.toDateString();
                }).length}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* User Activity Summary */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
        <div className="p-5 border-b border-slate-200 dark:border-slate-700">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">User Activity Summary</h2>
        </div>
        <div className="overflow-x-auto">
          <Table 
            size="small"
            dataSource={userActivityStats}
            columns={[{
              title: 'User',
              dataIndex: 'user',
              key: 'user',
              render: (user: string) => (
                <span className="font-medium text-slate-900 dark:text-white">{user}</span>
              ),
            }, {
              title: 'Activities',
              dataIndex: 'count',
              key: 'count',
              render: (count: number, record) => {
                const maxCount = Math.max(...userActivityStats.map(s => s.count));
                return (
                  <div className="flex items-center">
                    <span className="text-slate-900 dark:text-white font-medium">{count}</span>
                    <div className="ml-2 w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
                      <div 
                        className="bg-indigo-600 h-2 rounded-full" 
                        style={{ width: `${Math.min(100, (count / maxCount) * 100)}%` }}
                      ></div>
                    </div>
                  </div>
                );
              },
            }, {
              title: 'Last Activity',
              dataIndex: 'lastActivity',
              key: 'lastActivity',
              render: (lastActivity: Date) => (
                <span className="text-slate-600 dark:text-slate-400">
                  {lastActivity.toLocaleDateString()} {lastActivity.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              ),
            }]}
            rowKey="user"
            pagination={false}
          />
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-700 pb-2 mb-2">
          <h3 className="font-bold text-slate-700 dark:text-slate-300 text-sm uppercase tracking-wider">Filters & Search</h3>
          <button onClick={clearFilters} className="text-xs text-indigo-600 hover:underline">Reset Filters</button>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Search */}
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Search</label>
            <div className="relative">
              <input 
                type="text" 
                placeholder="Search by user, action, or details..." 
                value={searchTerm} 
                onChange={e => setSearchTerm(e.target.value)} 
                className="input-field w-full pl-9" 
              />
              <svg xmlns="http://www.w3.org/2000/svg" className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>
          
          {/* User Filter */}
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">User</label>
            <select 
              value={selectedUser} 
              onChange={e => setSelectedUser(e.target.value)} 
              className="input-field w-full"
            >
              <option value="All">All Users</option>
              {uniqueUsers.map(user => (
                <option key={user} value={user}>{user}</option>
              ))}
            </select>
          </div>
          
          {/* Action Filter */}
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Action</label>
            <select 
              value={selectedAction} 
              onChange={e => setSelectedAction(e.target.value)} 
              className="input-field w-full"
            >
              <option value="All">All Actions</option>
              {uniqueActions.map(action => (
                <option key={action} value={action}>{action}</option>
              ))}
            </select>
          </div>
          
          {/* Date Range */}
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Date Range</label>
            <div className="flex gap-2">
              <input 
                type="date" 
                value={startDate} 
                onChange={e => setStartDate(e.target.value)} 
                className="input-field flex-1 text-sm" 
              />
              <span className="self-center text-slate-400">to</span>
              <input 
                type="date" 
                value={endDate} 
                onChange={e => setEndDate(e.target.value)} 
                className="input-field flex-1 text-sm" 
              />
            </div>
            <div className="flex gap-1 mt-2">
              <button 
                onClick={() => setDateRange(7)} 
                className="text-xs px-2 py-1 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 rounded"
              >
                7d
              </button>
              <button 
                onClick={() => setDateRange(30)} 
                className="text-xs px-2 py-1 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 rounded"
              >
                30d
              </button>
              <button 
                onClick={() => setDateRange(90)} 
                className="text-xs px-2 py-1 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 rounded"
              >
                90d
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Activity Logs Table */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/30 flex justify-between items-center">
          <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
            Showing {filteredLogs.length} activities
          </span>
        </div>
        <div className="overflow-x-auto max-h-[65vh]">
          <Table 
            size="small"
            dataSource={filteredLogs}
            columns={[{
              title: 'Log ID',
              dataIndex: 'id',
              key: 'id',
              render: (id: string) => (
                <span className="font-mono text-xs text-slate-400">{id}</span>
              ),
            }, {
              title: 'Date & Time',
              dataIndex: 'date',
              key: 'date',
              render: (date: Date) => (
                <div className="whitespace-nowrap text-slate-600 dark:text-slate-400">
                  <div className="font-medium text-slate-900 dark:text-slate-200">{new Date(date).toLocaleDateString()}</div>
                  <div className="text-xs">{new Date(date).toLocaleTimeString()}</div>
                </div>
              ),
            }, {
              title: 'User',
              dataIndex: 'user',
              key: 'user',
              render: (user: string) => (
                <span className="font-medium text-slate-900 dark:text-white">{user}</span>
              ),
            }, {
              title: 'Action',
              dataIndex: 'action',
              key: 'action',
              render: (action: string) => (
                <Tag className="text-xs font-semibold bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
                  {action}
                </Tag>
              ),
            }, {
              title: 'Details',
              dataIndex: 'details',
              key: 'details',
              render: (details: string) => (
                <span className="max-w-md break-words text-slate-700 dark:text-slate-300">{details || '-'}</span>
              ),
            }]}
            rowKey="id"
            pagination={{ pageSize: 10, showSizeChanger: true }}
            locale={{
              emptyText: (
                <div className="flex flex-col items-center">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 opacity-20 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p>No activity records found matching your filters.</p>
                  <Button onClick={clearFilters} type="link" className="text-indigo-500 hover:text-indigo-600 text-sm mt-2 font-medium">
                    Clear all filters
                  </Button>
                </div>
              )
            }}
          />
        </div>
      </div>
    </div>
  );
};

export default UserActivityMonitoring;
import React, { useState, useEffect, useMemo } from 'react';
import { useAppStore } from '../hooks/useAppStore';
import { Notification } from '../types';
import { subscribeToNotifications, markNotificationAsRead, markAllNotificationsAsRead } from '../services/firestore';

interface NotificationFilter {
  type?: string;
  readStatus?: boolean;
  branchId?: string;
  dateRange?: { start: Date | null; end: Date | null };
}

const NotificationsPanel: React.FC = () => {
  const { currentUser, branches, notifications, setNotifications } = useAppStore();
  const [filters, setFilters] = useState<NotificationFilter>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribe = () => {};

    if (currentUser) {
      setLoading(true);
      unsubscribe = subscribeToNotifications(
        (notifs) => {
          setNotifications(notifs);
          setLoading(false);
        },
        (error) => {
          console.error('Error loading notifications:', error);
          setLoading(false);
        },
        // Apply user and branch filter based on user role
        currentUser.id,
        currentUser.role === 'staff' || currentUser.role === 'business-owner' 
          ? currentUser.branchId 
          : filters.branchId
      );
    }

    return () => {
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser, filters.branchId]);

  // Filter notifications based on UI filters
  const filteredNotifications = useMemo(() => {
    return notifications.filter(notification => {
      if (filters.type && notification.type !== filters.type) return false;
      if (filters.readStatus !== undefined && notification.read !== filters.readStatus) return false;
      if (filters.branchId && notification.branchId !== filters.branchId) return false;
      
      if (filters.dateRange?.start && new Date(notification.timestamp) < filters.dateRange.start) return false;
      if (filters.dateRange?.end && new Date(notification.timestamp) > filters.dateRange.end) return false;
      
      return true;
    });
  }, [notifications, filters]);

  const handleFilterChange = (field: keyof NotificationFilter, value: any) => {
    setFilters(prev => ({ ...prev, [field]: value }));
  };

  const handleMarkAsRead = async (id: string) => {
    try {
      await markNotificationAsRead(id);
      // The store will be updated automatically by the subscription
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await markAllNotificationsAsRead(currentUser?.id || '');
      // The store will be updated automatically by the subscription
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  };

  const getTypeColor = (type: string) => {
    switch (type.toLowerCase()) {
      case 'info': return 'bg-blue-100 text-blue-800';
      case 'warning': return 'bg-yellow-100 text-yellow-800';
      case 'critical': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleString();
  };

  const getEntityTypeColor = (type: string) => {
    switch (type?.toLowerCase()) {
      case 'product': return 'bg-indigo-100 text-indigo-800';
      case 'sale': return 'bg-green-100 text-green-800';
      case 'inventory': return 'bg-orange-100 text-orange-800';
      case 'system': return 'bg-purple-100 text-purple-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="p-6 bg-white rounded-lg shadow">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold">Notifications</h2>
        <button
          onClick={handleMarkAllAsRead}
          disabled={notifications.filter(n => !n.read).length === 0}
          className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Mark All as Read
        </button>
      </div>
      
      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
          <select
            value={filters.type || ''}
            onChange={(e) => handleFilterChange('type', e.target.value || undefined)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
          >
            <option value="">All Types</option>
            <option value="info">Info</option>
            <option value="warning">Warning</option>
            <option value="critical">Critical</option>
          </select>
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
          <select
            value={filters.readStatus === undefined ? '' : filters.readStatus.toString()}
            onChange={(e) => {
              if (e.target.value === '') {
                handleFilterChange('readStatus', undefined);
              } else {
                handleFilterChange('readStatus', e.target.value === 'true');
              }
            }}
            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
          >
            <option value="">All Status</option>
            <option value="false">Unread</option>
            <option value="true">Read</option>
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
          <label className="block text-sm font-medium text-gray-700 mb-1">Time Range</label>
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
            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
          >
            <option value="">All Time</option>
            <option value="24h">Last 24 Hours</option>
            <option value="today">Today</option>
            <option value="week">Last Week</option>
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
          <span className="ml-2">Loading notifications...</span>
        </div>
      )}
      
      {/* Results Count */}
      {!loading && (
        <div className="mb-4 text-sm text-gray-600">
          Showing {filteredNotifications.length} of {notifications.length} notifications
          {notifications.filter(n => !n.read).length > 0 && (
            <span className="ml-2 text-red-600">({notifications.filter(n => !n.read).length} unread)</span>
          )}
        </div>
      )}
      
      {/* Notifications List */}
      <div className="space-y-4">
        {filteredNotifications.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            {loading ? 'Loading...' : 'No notifications found'}
          </div>
        ) : (
          filteredNotifications.map((notification) => (
            <div 
              key={notification.id} 
              className={`p-4 rounded-lg border ${
                notification.read 
                  ? 'bg-white border-gray-200' 
                  : 'bg-blue-50 border-blue-200'
              }`}
            >
              <div className="flex justify-between">
                <div className="flex items-start space-x-3">
                  <div className={`px-2 py-1 text-xs font-medium rounded-full ${getTypeColor(notification.type)}`}>
                    {notification.type.toUpperCase()}
                  </div>
                  
                  <div>
                    <h3 className="font-medium text-gray-900">{notification.title}</h3>
                    <p className="mt-1 text-sm text-gray-600">{notification.message}</p>
                    
                    <div className="mt-2 flex flex-wrap gap-2">
                      {notification.entityType && (
                        <div className={`px-2 py-1 text-xs rounded-full ${getEntityTypeColor(notification.entityType)}`}>
                          {notification.entityType}
                        </div>
                      )}
                      
                      {notification.entityId && (
                        <div className="px-2 py-1 text-xs bg-gray-100 text-gray-800 rounded-full">
                          ID: {notification.entityId}
                        </div>
                      )}
                      
                      <div className="px-2 py-1 text-xs bg-gray-100 text-gray-800 rounded-full">
                        {notification.branchId}
                      </div>
                      
                      <div className="px-2 py-1 text-xs bg-gray-100 text-gray-800 rounded-full">
                        {notification.source}
                      </div>
                    </div>
                  </div>
                </div>
                
                <div className="flex flex-col items-end space-y-2">
                  <span className="text-xs text-gray-500">{formatDate(notification.timestamp)}</span>
                  
                  {!notification.read && (
                    <button
                      onClick={() => handleMarkAsRead(notification.id)}
                      className="text-xs text-blue-600 hover:text-blue-800"
                    >
                      Mark as Read
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default NotificationsPanel;
import React, { useState } from 'react';
import type { ViewType, AppStore } from '../types';
import { Icon } from './icons';

interface SidebarProps {
  currentView: ViewType;
  setCurrentView: (view: ViewType) => void;
  store: AppStore;
  isCollapsed: boolean;
  setIsCollapsed: (isCollapsed: boolean) => void;
  isMobileOpen: boolean;
  closeMobile: () => void;
}

const NavItem: React.FC<{
  viewName: ViewType;
  label: string;
  icon: React.ReactNode;
  currentView: ViewType;
  setCurrentView: (view: ViewType) => void;
  isCollapsed: boolean;
  colorClass?: string;
}> = ({ viewName, label, icon, currentView, setCurrentView, isCollapsed, colorClass }) => {
  const isActive = currentView === viewName;
  return (
    <button
      onClick={() => setCurrentView(viewName)}
      className={`flex items-center w-full px-3 py-2.5 text-sm font-medium rounded-lg transition-colors duration-200 group relative ${
        isCollapsed ? 'justify-center' : ''
      } ${
        isActive
          ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400'
          : 'text-slate-700 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
      }`}
    >
      <div className={isActive ? '' : colorClass}>{icon}</div>
      <span className={`ml-3 whitespace-nowrap ${isCollapsed ? 'lg:hidden' : 'block'}`}>{label}</span>
       {!isCollapsed && !isActive && <div className="absolute left-0 w-1 h-6 bg-indigo-600 dark:bg-indigo-500 rounded-r-full transition-transform transform scale-y-0 group-hover:scale-y-100 origin-center duration-200"></div>}
       {isActive && <div className="absolute left-0 w-1 h-6 bg-indigo-600 dark:bg-indigo-500 rounded-r-full"></div>}
    </button>
  );
};

// Helper function to format time ago
const formatTimeAgo = (date: Date) => {
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  
  if (diffInSeconds < 60) {
    return `${diffInSeconds} seconds ago`;
  } else if (diffInSeconds < 3600) {
    const minutes = Math.floor(diffInSeconds / 60);
    return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
  } else if (diffInSeconds < 86400) {
    const hours = Math.floor(diffInSeconds / 3600);
    return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  } else {
    const days = Math.floor(diffInSeconds / 86400);
    return `${days} day${days > 1 ? 's' : ''} ago`;
  }
};

// Notification Item Component
const NotificationItem: React.FC<{ notification: import('../types').Notification }> = ({ notification }) => {
  const { type, title, message, timestamp } = notification;
  
  // Format time
  const time = formatTimeAgo(timestamp);
  const getTypeStyles = () => {
    switch (type) {
      case 'warning':
        return 'bg-amber-50 dark:bg-amber-900/20 border-l-4 border-amber-500 text-amber-800 dark:text-amber-200';
      case 'success':
        return 'bg-green-50 dark:bg-green-900/20 border-l-4 border-green-500 text-green-800 dark:text-green-200';
      case 'error':
        return 'bg-red-50 dark:bg-red-900/20 border-l-4 border-red-500 text-red-800 dark:text-red-200';
      default: // info
        return 'bg-blue-50 dark:bg-blue-900/20 border-l-4 border-blue-500 text-blue-800 dark:text-blue-200';
    }
  };

  return (
    <div className={`p-4 ${getTypeStyles()}`}>
      <div className="flex justify-between">
        <div>
          <h3 className="text-sm font-bold">{title}</h3>
          <p className="text-sm">{message}</p>
        </div>
        <span className="text-xs opacity-70 whitespace-nowrap ml-2">{time}</span>
      </div>
    </div>
  );
};

const Sidebar: React.FC<SidebarProps> = ({ currentView, setCurrentView, store, isCollapsed, setIsCollapsed, isMobileOpen, closeMobile }) => {
  const { currentUser, appSettings, updateAppSettings, branches, currentBranchId, setCurrentBranch, logout, companyInfo } = store;
  const userRole = currentUser?.role;
  
  // State for notification modal
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);

  const canSwitchBranch = userRole === 'super-admin' || userRole === 'admin' || userRole === 'business-owner';
  const currentBranchName = currentBranchId === 'all' ? 'All Branches' : branches.find(b => b.id === currentBranchId)?.name || 'Unknown Branch';

  // Mobile: fixed absolute, Desktop: static relative
  const mobileClasses = isMobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full';
  const desktopClasses = isCollapsed ? 'lg:w-[72px]' : 'lg:w-64';

  return (
    <>
    <aside className={`fixed inset-y-0 left-0 z-30 flex flex-col bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 p-2 transition-all duration-300 lg:translate-x-0 lg:static h-full w-64 ${mobileClasses} ${desktopClasses}`}>
      <div className={`flex items-center mb-3 h-12 ${isCollapsed ? 'lg:justify-center' : 'px-2 justify-between lg:justify-start'}`}>
        <div className="flex items-center gap-2">
            {companyInfo.logo ? (
                <img src={companyInfo.logo} alt="Logo" className="h-10 w-10 object-contain rounded" />
            ) : (
                <Icon name="layout-dashboard" size={40} className="text-indigo-600 shrink-0" />
            )}
            <h1 className={`text-lg font-bold text-slate-800 dark:text-white truncate max-w-[130px] ${isCollapsed ? 'lg:hidden' : 'block'}`}>
                {companyInfo.name}
            </h1>
        </div>
        {/* Mobile Close Button */}
        <button onClick={closeMobile} className="lg:hidden text-slate-500 hover:text-slate-700">
            <Icon name="x" size={24} />
        </button>
      </div>

      {/* Branch Switcher and User Profile */}
      <div className={`mb-2 px-1 ${isCollapsed ? 'hidden' : 'block'}`}>
        <div className="flex items-center gap-1.5">
          {/* Branch Selector */}
          <div className="flex-1">
            {canSwitchBranch ? (
                <div className="relative group">
                    <select 
                      value={currentBranchId} 
                      onChange={(e) => setCurrentBranch(e.target.value)}
                      className="w-full bg-slate-100 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 text-xs rounded-lg py-1.5 pr-7 focus:ring-indigo-500 focus:border-indigo-500 block cursor-pointer"
                    >
                        <option value="all">All Branches</option>
                        {branches.map(b => (
                            <option key={b.id} value={b.id}>{b.name}</option>
                        ))}
                    </select>
                </div>
            ) : (
                <div className="bg-indigo-50 dark:bg-indigo-900/20 text-indigo-800 dark:text-indigo-300 text-xs font-bold px-2 py-1 rounded-lg flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-indigo-500"></div>
                    {currentBranchName}
                </div>
            )}
          </div>
          
          {/* User Profile Icon with Tooltip */}
          <div className="group relative p-0.5 rounded-lg bg-slate-100 dark:bg-slate-700 flex-shrink-0">
            <div className="flex items-center justify-center w-7 h-7 rounded-full bg-indigo-500 text-white font-bold text-xs">
              {currentUser?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            {/* Tooltip */}
            <div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 bg-slate-800 text-white text-xs font-medium px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
              <div className="relative">
                {currentUser?.name || 'Unknown User'}
                <div className="absolute left-0 top-1/2 -translate-x-1 -translate-y-1/2 w-0 h-0 border-t-4 border-t-transparent border-b-4 border-b-transparent border-r-4 border-r-slate-800"></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto sidebar-scroll">
        <NavItem viewName="dashboard" label="Dashboard" icon={<Icon name="dashboard" size={20} />} currentView={currentView} setCurrentView={setCurrentView} isCollapsed={isCollapsed} />
        
        <NavItem viewName="inventory" label="Inventory" icon={<Icon name="inventory" size={20} />} currentView={currentView} setCurrentView={setCurrentView} isCollapsed={isCollapsed} />
        <NavItem viewName="pos" label="Point of Sale" icon={<Icon name="pos" size={20} />} currentView={currentView} setCurrentView={setCurrentView} isCollapsed={isCollapsed} />
        <NavItem viewName="credit" label="Credit / Debt" icon={<Icon name="credit" size={20} />} currentView={currentView} setCurrentView={setCurrentView} isCollapsed={isCollapsed} />
        <NavItem viewName="track" label="Track" icon={<Icon name="track" size={20} />} currentView={currentView} setCurrentView={setCurrentView} isCollapsed={isCollapsed} />
        <NavItem viewName="aftersales" label="Aftersales" icon={<Icon name="aftersales" size={20} />} currentView={currentView} setCurrentView={setCurrentView} isCollapsed={isCollapsed} />
        
        {(userRole === 'super-admin' || userRole === 'admin' || userRole === 'business-owner') && (
         <NavItem viewName="crm" label="CRM" icon={<Icon name="crm" size={20} />} currentView={currentView} setCurrentView={setCurrentView} isCollapsed={isCollapsed} />
        )}
        
        {(userRole === 'super-admin' || userRole === 'admin') && (
        <NavItem viewName="dm" label="DM" icon={<Icon name="dm" size={20} />} currentView={currentView} setCurrentView={setCurrentView} isCollapsed={isCollapsed} />
        )}
        
        {(userRole === 'super-admin' || userRole === 'admin') && (
        <NavItem viewName="chat" label="Unified Chat" icon={<Icon name="message-circle" size={20} />} currentView={currentView} setCurrentView={setCurrentView} isCollapsed={isCollapsed} />
        )}

        {(userRole === 'super-admin' || userRole === 'admin') && (
        <NavItem viewName="stockControl" label="Stock Control" icon={<Icon name="stockControl" size={20} />} currentView={currentView} setCurrentView={setCurrentView} isCollapsed={isCollapsed} />
        )}
        
        {(userRole === 'super-admin' || userRole === 'admin' || userRole === 'business-owner') && (
          <NavItem viewName="financials" label="Financials" icon={<Icon name="financials" size={20} />} currentView={currentView} setCurrentView={setCurrentView} isCollapsed={isCollapsed} />
        )}
        {(userRole === 'super-admin' || userRole === 'admin') && (
          <NavItem viewName="taxReporting" label="Tax Reporting" icon={<Icon name="financials" size={20} />} currentView={currentView} setCurrentView={setCurrentView} isCollapsed={isCollapsed} />
        )}
        {(userRole === 'super-admin' || userRole === 'admin' || userRole === 'business-owner') && (
          <NavItem viewName="hrm" label="HRM" icon={<Icon name="hrm" size={20} />} currentView={currentView} setCurrentView={setCurrentView} isCollapsed={isCollapsed} />
        )}
        <NavItem viewName="task" label="Tasks" icon={<Icon name="task" size={20} />} currentView={currentView} setCurrentView={setCurrentView} isCollapsed={isCollapsed} />
         {(userRole === 'super-admin' || userRole === 'admin' || userRole === 'business-owner') && (
            <NavItem viewName="audit" label="Audit Log" icon={<Icon name="audit" size={20} />} currentView={currentView} setCurrentView={setCurrentView} isCollapsed={isCollapsed} />
        )}
        {(userRole === 'super-admin' || userRole === 'admin' || userRole === 'business-owner') && (
            <NavItem viewName="userManagement" label="User Management" icon={<Icon name="userManagement" size={20} />} currentView={currentView} setCurrentView={setCurrentView} isCollapsed={isCollapsed} />
        )}
         {(userRole === 'super-admin' || userRole === 'admin' || userRole === 'business-owner') && (
            <NavItem viewName="settings" label="Settings" icon={<Icon name="settings" size={20} />} currentView={currentView} setCurrentView={setCurrentView} isCollapsed={isCollapsed} />
        )}
      </nav>

      <div className="mt-auto pt-2 border-t border-slate-200 dark:border-slate-700">
        {/* Icon Row - Notification, Logout */}
        <div className={`mb-1.5 ${isCollapsed ? 'lg:hidden' : 'block'}`}>
            <div className="flex gap-2">
              {/* Notification Icon Button */}
              <button 
                onClick={() => setIsNotificationModalOpen(true)}
                className="flex-1 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
                aria-label="Notifications"
              >
                <Icon name="notification" size={16} className="text-slate-600 dark:text-slate-300" />
              </button>
              
              {/* Logout Icon Only */}
              <button 
                onClick={logout}
                className="flex-1 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors text-red-600"
                aria-label="Sign out"
              >
                <Icon name="logout" size={16} />
              </button>
            </div>
        </div>
        
        {/* Collapse Button - Always visible */}
        <button 
          onClick={() => setIsCollapsed(!isCollapsed)} 
          className="w-full flex items-center justify-center py-1 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? <Icon name="chevron-right" size={14} /> : <Icon name="chevron-left" size={14} />}
        </button>

        {/* Powered by Text */}
        <div className={`text-center mt-1.5 ${isCollapsed ? 'lg:hidden' : 'block'}`}>
          <p className="text-[10px] text-slate-500">Powered by <span className="text-indigo-500 font-bold">Vozz ERP</span></p>
        </div>
      </div>
    </aside>
    
    {/* Notification Modal */}
    {isNotificationModalOpen && (
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex justify-center items-center p-4">
        <div className="bg-white dark:bg-slate-800 w-full max-w-md rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="p-5 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-900/50">
            <div className="flex items-center">
              <Icon name="notification" size={20} className="mr-2 text-indigo-500" />
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Notifications
              </h2>
            </div>
            <button 
              onClick={() => setIsNotificationModalOpen(false)} 
              className="text-slate-400 hover:text-slate-600 text-3xl leading-none"
              aria-label="Close"
            >
              &times;
            </button>
          </div>
          
          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6 bg-slate-50 dark:bg-slate-900/30">
            {store.notifications.length > 0 ? (
              <div className="space-y-4">
                {store.notifications.map((notification) => (
                  <NotificationItem 
                    key={notification.id}
                    notification={notification}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-slate-500 dark:text-slate-400">
                <p>No notifications</p>
              </div>
            )}
          </div>          
          {/* Footer */}
          <div className="p-5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex justify-end gap-3">
            <button 
              onClick={() => setIsNotificationModalOpen(false)} 
              className="btn btn-secondary"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    )}
  </>
);
};

export default Sidebar;
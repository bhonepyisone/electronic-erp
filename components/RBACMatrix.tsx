import React from 'react';
import type { UserRole } from '../types';
import { Icon } from './icons';

interface RBACMatrixProps {
  embedded?: boolean;
}

const RBACMatrix: React.FC<RBACMatrixProps> = ({ embedded }) => {
  // Define all roles
  const roles: UserRole[] = ['super-admin', 'admin', 'business-owner', 'staff', 'customer'];
  
  // Define role labels
  const roleLabels: Record<UserRole, string> = {
    'super-admin': 'Super Admin',
    'admin': 'Administrator',
    'business-owner': 'Business Owner',
    'staff': 'Staff',
    'customer': 'Customer'
  };
  
  // Define all modules and their permissions
  const rbacStructure = [
    {
      module: 'System Core',
      permissions: [
        'Full System Configuration',
        'Manage API Keys & Integrations',
        'Audit Logs Access',
        'Database Management',
        'View Settings',
        'No API Access',
        'No Danger Zone'
      ]
    },
    {
      module: 'User Management',
      permissions: [
        'Create/Edit/Delete All Roles',
        'Reset Passwords',
        'Assign Branches',
        'Manage Staff Accounts',
        'View Activity',
        'Manage Staff Schedules',
        'Create Staff Accounts'
      ]
    },
    {
      module: 'Financials',
      permissions: [
        'Full P&L Access',
        'Manage Expenses',
        'Tax Settings',
        'Revenue Analytics',
        'View Dashboard',
        'View Sales Reports',
        'View Expenses',
        'Export Data',
        'Manage Budgets',
        'View Profit/Loss',
        'View Own Sales',
        'View Commission Reports'
      ]
    },
    {
      module: 'Inventory',
      permissions: [
        'Create/Delete Products',
        'Cost Price Visibility',
        'Stock Reports',
        'Supplier Management',
        'Add/Edit Products',
        'Batch Updates',
        'Print Labels',
        'View Cost Price',
        'View Stock Levels',
        'Search Catalog',
        'No Cost Price View',
        'Manage Categories'
      ]
    },
    {
      module: 'Marketplaces',
      permissions: [
        'Connect/Disconnect Stores',
        'Price Rules Config',
        'Manual Sync Override',
        'Content Generation',
        'Manage Social Links'
      ]
    },
    {
      module: 'Operations',
      permissions: [
        'Manage All Orders',
        'Process Returns',
        'Override Prices',
        'Full Register Access',
        'Apply Discounts',
        'Process Transactions',
        'View Own History',
        'Standard Discounts'
      ]
    },
    {
      module: 'CRM',
      permissions: [
        'Full Customer Access',
        'Credit Limit Approval',
        'View Customers',
        'Add Notes',
        'Create Profiles'
      ]
    },
    {
      module: 'Aftersales',
      permissions: [
        'Check Warranty',
        'Log Issues'
      ]
    },
    {
      module: 'Digital Marketing',
      permissions: [
        'Content Generation',
        'Manage Social Links'
      ]
    },
    {
      module: 'POS',
      permissions: [
        'Full Register Access',
        'Apply Discounts'
      ]
    }
  ];
  
  // Define role capabilities (matching the existing structure)
  const roleCapabilities: Record<UserRole, { module: string; permissions: string[]; variant: 'full' | 'restricted' | 'read-only' }[]> = {
    'super-admin': [
      { module: 'System Core', permissions: ['Full System Configuration', 'Manage API Keys & Integrations', 'Audit Logs Access', 'Database Management'], variant: 'full' },
      { module: 'User Management', permissions: ['Create/Edit/Delete All Roles', 'Reset Passwords', 'Assign Branches'], variant: 'full' },
      { module: 'Financials', permissions: ['Full P&L Access', 'Manage Expenses', 'Tax Settings', 'Revenue Analytics'], variant: 'full' },
      { module: 'Inventory', permissions: ['Create/Delete Products', 'Cost Price Visibility', 'Stock Reports', 'Supplier Management'], variant: 'full' },
      { module: 'Marketplaces', permissions: ['Connect/Disconnect Stores', 'Price Rules Config', 'Manual Sync Override'], variant: 'full' }
    ],
    'business-owner': [
      { module: 'Financials', permissions: ['View Dashboard', 'View Sales Reports', 'View Expenses', 'Export Data', 'Manage Budgets', 'View Profit/Loss'], variant: 'full' },
      { module: 'Inventory', permissions: ['View Cost Prices', 'Stock Reports', 'Manage Categories'], variant: 'full' },
      { module: 'User Management', permissions: ['Manage Staff Accounts', 'View Activity'], variant: 'restricted' },
      { module: 'System Core', permissions: ['View Settings', 'No API Access', 'No Danger Zone'], variant: 'restricted' },
      { module: 'CRM', permissions: ['Full Customer Access', 'Credit Limit Approval'], variant: 'full' }
    ],
    'admin': [
      { module: 'Operations', permissions: ['Manage All Orders', 'Process Returns', 'Override Prices'], variant: 'full' },
      { module: 'Inventory', permissions: ['Add/Edit Products', 'Batch Updates', 'Print Labels', 'View Cost Price'], variant: 'full' },
      { module: 'User Management', permissions: ['Manage Staff Schedules', 'Create Staff Accounts'], variant: 'restricted' },
      { module: 'Digital Marketing', permissions: ['Content Generation', 'Manage Social Links'], variant: 'full' },
      { module: 'POS', permissions: ['Full Register Access', 'Apply Discounts'], variant: 'full' }
    ],
    'staff': [
       { module: 'Operations', permissions: ['Manage All Orders', 'Process Returns', 'Override Prices', 'Full Register Access', 'Apply Discounts', 'Process Transactions'], variant: 'full' },
       { module: 'Inventory', permissions: ['Create/Delete Products', 'Add/Edit Products', 'Batch Updates', 'View Stock Levels', 'Search Catalog'], variant: 'full' },
       { module: 'CRM', permissions: ['View Customers', 'Add Notes', 'Create Profiles'], variant: 'restricted' },
       { module: 'Aftersales', permissions: ['Check Warranty', 'Log Issues'], variant: 'restricted' },
       { module: 'Financials', permissions: ['View Own Sales', 'View Commission Reports'], variant: 'read-only' }
     ],
     'customer': [
       { module: 'Portal', permissions: ['View Own Profile', 'View Own Orders', 'View Own Loyalty', 'Manage Cart'], variant: 'full' }
     ]
  };
  
  // Helper function to check if a role has a specific permission
  const hasPermission = (role: UserRole, module: string, permission: string): boolean => {
    const capabilities = roleCapabilities[role] || [];
    const moduleCapability = capabilities.find(cap => cap.module === module);
    if (!moduleCapability) return false;
    return moduleCapability.permissions.includes(permission);
  };
  
  // Helper function to get permission variant
  const getPermissionVariant = (role: UserRole, module: string): 'full' | 'restricted' | 'read-only' | null => {
    const capabilities = roleCapabilities[role] || [];
    const moduleCapability = capabilities.find(cap => cap.module === module);
    return moduleCapability ? moduleCapability.variant : null;
  };

  return (
    <div className="space-y-6">
      {!embedded && (
        <div className="flex justify-between items-center">
          <div></div>
        </div>
      )}
      
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
              <tr>
                <th className="p-4 font-semibold sticky left-0 bg-slate-50 dark:bg-slate-700/50 z-10">Module / Permission</th>
                {roles.map(role => (
                  <th key={role} className="p-4 font-semibold min-w-[150px] text-center">
                    <div className="flex flex-col items-center">
                      <span className="font-bold">{roleLabels[role]}</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {roleCapabilities[role]?.length || 0} modules
                      </span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {rbacStructure.map(({ module, permissions }) => (
                <React.Fragment key={module}>
                  {/* Module header row */}
                  <tr className="bg-slate-50 dark:bg-slate-800">
                    <td className="p-3 font-bold sticky left-0 bg-slate-50 dark:bg-slate-800 z-10 border-r border-slate-200 dark:border-slate-700">
                      {module}
                    </td>
                    {roles.map(role => {
                      const variant = getPermissionVariant(role, module);
                      let bgColor = 'bg-slate-100 dark:bg-slate-700/30';
                      let textColor = 'text-slate-500 dark:text-slate-400';
                      
                      if (variant === 'full') {
                        bgColor = 'bg-green-100 dark:bg-green-900/30';
                        textColor = 'text-green-700 dark:text-green-300';
                      } else if (variant === 'restricted') {
                        bgColor = 'bg-blue-100 dark:bg-blue-900/30';
                        textColor = 'text-blue-700 dark:text-blue-300';
                      } else if (variant === 'read-only') {
                        bgColor = 'bg-yellow-100 dark:bg-yellow-900/30';
                        textColor = 'text-yellow-700 dark:text-yellow-300';
                      }
                      
                      return (
                        <td key={`${role}-${module}`} className={`p-3 text-center ${bgColor}`}>
                          <span className={`text-xs font-bold px-2 py-1 rounded-full ${textColor}`}>
                            {variant ? variant.charAt(0).toUpperCase() + variant.slice(1) : 'None'}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                  
                  {/* Permission rows */}
                  {permissions.map(permission => (
                    <tr key={`${module}-${permission}`} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                      <td className="p-3 pl-6 sticky left-0 bg-white dark:bg-slate-800 z-10 border-r border-slate-200 dark:border-slate-700">
                        <span className="text-slate-600 dark:text-slate-300">{permission}</span>
                      </td>
                      {roles.map(role => {
                        const hasPerm = hasPermission(role, module, permission);
                        return (
                          <td key={`${role}-${module}-${permission}`} className="p-3 text-center">
                            {hasPerm ? (
                              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-green-100 dark:bg-green-900/30">
                                <Icon name="check" size={16} className="text-green-600 dark:text-green-400" />
                              </span>
                            ) : (
                              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-700/30">
                                <Icon name="x" size={16} className="text-slate-400" />
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      
      {/* Legend */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
        <h3 className="font-bold text-lg mb-4 text-slate-900 dark:text-white">Legend</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-green-100 dark:bg-green-900/30">
              <Icon name="check" size={16} className="text-green-600 dark:text-green-400" />
            </span>
            <span className="text-slate-600 dark:text-slate-300">Permission Granted</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-700/30">
              <Icon name="x" size={16} className="text-slate-400" />
            </span>
            <span className="text-slate-600 dark:text-slate-300">Permission Not Granted</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold px-2 py-1 rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300">
              Full
            </span>
            <span className="text-slate-600 dark:text-slate-300">Full Access</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold px-2 py-1 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300">
              Restricted
            </span>
            <span className="text-slate-600 dark:text-slate-300">Restricted Access</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold px-2 py-1 rounded-full bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300">
              Read-only
            </span>
            <span className="text-slate-600 dark:text-slate-300">Read-only Access</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold px-2 py-1 rounded-full bg-slate-100 dark:bg-slate-700/30 text-slate-500 dark:text-slate-400">
              None
            </span>
            <span className="text-slate-600 dark:text-slate-300">No Access</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RBACMatrix;
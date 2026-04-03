import React from 'react';
import type { UserRole } from '../types';
import { Icon } from './icons';

interface RBACMatrixProps {
  embedded?: boolean;
}

type AccessVariant = 'full' | 'restricted' | 'read-only' | 'none';

type ModuleDefinition = {
  id: string;
  label: string;
  summary: string;
};

type ModuleAccess = {
  variant: AccessVariant;
  permissions: string[];
};

const roles: UserRole[] = ['super-admin', 'admin', 'business-owner', 'manager', 'staff', 'customer'];

const roleLabels: Record<UserRole, string> = {
  'super-admin': 'Super Admin',
  'admin': 'Administrator',
  'business-owner': 'Business Owner',
  manager: 'Manager',
  staff: 'Staff',
  customer: 'Customer',
};

const modules: ModuleDefinition[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    summary: 'Company overview, KPIs, and daily operating insight.',
  },
  {
    id: 'inventory',
    label: 'Inventory',
    summary: 'Products, stock movement, labels, catalog control, and stock visibility.',
  },
  {
    id: 'pos-sales',
    label: 'POS & Sales',
    summary: 'Selling, checkout, quick sale flows, and in-store sales handling.',
  },
  {
    id: 'credit-track',
    label: 'Credit, Track & Aftersales',
    summary: 'Debt payments, fulfillment updates, tracking, warranty, and aftersales follow-up.',
  },
  {
    id: 'crm',
    label: 'CRM',
    summary: 'Customer records, notes, segmentation, and relationship handling.',
  },
  {
    id: 'financials',
    label: 'Financials',
    summary: 'Expenses, reporting, P&L visibility, snapshots, and finance operations.',
  },
  {
    id: 'hrm-task',
    label: 'HRM & Tasks',
    summary: 'HR management, workforce tools, and task coordination.',
  },
  {
    id: 'user-management',
    label: 'User Management',
    summary: 'Users, access matrix, activity, training, performance, and customer accounts.',
  },
  {
    id: 'audit',
    label: 'Audit Log',
    summary: 'Operational traceability, activity review, and history visibility.',
  },
  {
    id: 'admin-tools',
    label: 'Admin Tools',
    summary: 'Settings, tax reporting, DM, chat, stock control, and platform-level controls.',
  },
  {
    id: 'customer-portal',
    label: 'Customer Portal',
    summary: 'Profile, orders, loyalty, and storefront/customer self-service.',
  },
];

const roleCapabilities: Record<UserRole, Record<string, ModuleAccess>> = {
  'super-admin': {
    dashboard: {
      variant: 'full',
      permissions: ['Full cross-branch dashboard access', 'All analytics and operational summaries'],
    },
    inventory: {
      variant: 'full',
      permissions: ['Create, edit, archive, and delete products', 'See cost prices and stock controls', 'Manage suppliers, labels, and stock adjustments'],
    },
    'pos-sales': {
      variant: 'full',
      permissions: ['Run all sales flows', 'Override pricing and discounts', 'Process advanced sales operations'],
    },
    'credit-track': {
      variant: 'full',
      permissions: ['Manage debt payments', 'Update fulfillment and tracking', 'Handle warranty and aftersales cases'],
    },
    crm: {
      variant: 'full',
      permissions: ['Full customer access', 'Edit customer records and credit decisions'],
    },
    financials: {
      variant: 'full',
      permissions: ['Full P&L and expense access', 'Budgets, tax, finance reporting, and exports'],
    },
    'hrm-task': {
      variant: 'full',
      permissions: ['Full HRM access', 'Manage tasks and workforce data'],
    },
    'user-management': {
      variant: 'full',
      permissions: ['Create and manage all roles', 'Reset passwords and assign branches', 'Access all user-management sections'],
    },
    audit: {
      variant: 'full',
      permissions: ['View audit history across the platform'],
    },
    'admin-tools': {
      variant: 'full',
      permissions: ['Settings and danger-zone access', 'Tax reporting, DM, unified chat, and stock control'],
    },
    'customer-portal': {
      variant: 'restricted',
      permissions: ['Can support customer-facing flows when needed'],
    },
  },
  admin: {
    dashboard: {
      variant: 'full',
      permissions: ['Full operational dashboard access'],
    },
    inventory: {
      variant: 'full',
      permissions: ['Add and edit products', 'Batch updates, labels, and cost-price visibility'],
    },
    'pos-sales': {
      variant: 'full',
      permissions: ['Full register access', 'Apply discounts and manage sales operations'],
    },
    'credit-track': {
      variant: 'full',
      permissions: ['Process debt and fulfillment workflows', 'Handle returns and aftersales operations'],
    },
    crm: {
      variant: 'full',
      permissions: ['Manage customers and customer records'],
    },
    financials: {
      variant: 'full',
      permissions: ['Revenue, expense, and reporting access'],
    },
    'hrm-task': {
      variant: 'full',
      permissions: ['HRM access and workforce operations', 'Task oversight'],
    },
    'user-management': {
      variant: 'full',
      permissions: ['Create admin, business-owner, manager, staff, and customer users', 'Manage user-management sections and staff workflows'],
    },
    audit: {
      variant: 'full',
      permissions: ['View audit and user activity data'],
    },
    'admin-tools': {
      variant: 'full',
      permissions: ['Settings, tax reporting, DM, chat, and stock control'],
    },
    'customer-portal': {
      variant: 'restricted',
      permissions: ['Can support customer-facing flows when needed'],
    },
  },
  'business-owner': {
    dashboard: {
      variant: 'full',
      permissions: ['Business overview and company-level KPIs'],
    },
    inventory: {
      variant: 'full',
      permissions: ['See stock, categories, and cost-sensitive inventory insight'],
    },
    'pos-sales': {
      variant: 'full',
      permissions: ['Run sales and monitor store operations'],
    },
    'credit-track': {
      variant: 'full',
      permissions: ['Review debt, fulfillment, and aftersales workflows'],
    },
    crm: {
      variant: 'full',
      permissions: ['Full customer access and credit-limit oversight'],
    },
    financials: {
      variant: 'full',
      permissions: ['View dashboard, sales reports, expenses, budgets, exports, and profit/loss'],
    },
    'hrm-task': {
      variant: 'full',
      permissions: ['Use HRM tools and oversee team tasks'],
    },
    'user-management': {
      variant: 'restricted',
      permissions: ['Can manage staff accounts only', 'Can review access/activity but not platform-level user administration'],
    },
    audit: {
      variant: 'full',
      permissions: ['Can review operational history and audit activity'],
    },
    'admin-tools': {
      variant: 'none',
      permissions: [],
    },
    'customer-portal': {
      variant: 'restricted',
      permissions: ['Can support customer-facing flows when needed'],
    },
  },
  manager: {
    dashboard: {
      variant: 'full',
      permissions: ['Branch-level dashboard and operational visibility'],
    },
    inventory: {
      variant: 'restricted',
      permissions: ['View stock levels', 'Coordinate branch inventory actions', 'No full product administration'],
    },
    'pos-sales': {
      variant: 'full',
      permissions: ['Process transactions', 'Handle branch exceptions', 'Review branch sales history'],
    },
    'credit-track': {
      variant: 'restricted',
      permissions: ['Monitor branch fulfillment and operational follow-up'],
    },
    crm: {
      variant: 'restricted',
      permissions: ['View customers', 'Update branch-relevant customer records', 'Follow up on branch cases'],
    },
    financials: {
      variant: 'read-only',
      permissions: ['Visibility into finance screens without full finance administration'],
    },
    'hrm-task': {
      variant: 'restricted',
      permissions: ['Monitor staff activity', 'Coordinate daily workflows and tasks'],
    },
    'user-management': {
      variant: 'read-only',
      permissions: ['Can open access and oversight screens', 'Cannot create or manage platform users'],
    },
    audit: {
      variant: 'restricted',
      permissions: ['Can review branch-level operational activity'],
    },
    'admin-tools': {
      variant: 'none',
      permissions: [],
    },
    'customer-portal': {
      variant: 'none',
      permissions: [],
    },
  },
  staff: {
    dashboard: {
      variant: 'restricted',
      permissions: ['Basic daily operating visibility'],
    },
    inventory: {
      variant: 'read-only',
      permissions: ['View stock levels and search catalog', 'No cost-price visibility'],
    },
    'pos-sales': {
      variant: 'full',
      permissions: ['Process transactions', 'View own history', 'Use standard discounts'],
    },
    'credit-track': {
      variant: 'restricted',
      permissions: ['Handle normal debt, tracking, and aftersales workflows'],
    },
    crm: {
      variant: 'restricted',
      permissions: ['View customers', 'Add notes', 'Create profiles'],
    },
    financials: {
      variant: 'read-only',
      permissions: ['View own sales and commission reports only'],
    },
    'hrm-task': {
      variant: 'restricted',
      permissions: ['Use task workflows', 'No HRM admin access'],
    },
    'user-management': {
      variant: 'none',
      permissions: [],
    },
    audit: {
      variant: 'none',
      permissions: [],
    },
    'admin-tools': {
      variant: 'none',
      permissions: [],
    },
    'customer-portal': {
      variant: 'none',
      permissions: [],
    },
  },
  customer: {
    dashboard: {
      variant: 'none',
      permissions: [],
    },
    inventory: {
      variant: 'none',
      permissions: [],
    },
    'pos-sales': {
      variant: 'none',
      permissions: [],
    },
    'credit-track': {
      variant: 'none',
      permissions: [],
    },
    crm: {
      variant: 'none',
      permissions: [],
    },
    financials: {
      variant: 'none',
      permissions: [],
    },
    'hrm-task': {
      variant: 'none',
      permissions: [],
    },
    'user-management': {
      variant: 'none',
      permissions: [],
    },
    audit: {
      variant: 'none',
      permissions: [],
    },
    'admin-tools': {
      variant: 'none',
      permissions: [],
    },
    'customer-portal': {
      variant: 'full',
      permissions: ['View own profile and orders', 'See loyalty info', 'Use cart and self-service flows'],
    },
  },
};

const variantStyles: Record<Exclude<AccessVariant, 'none'>, { badge: string; cell: string; label: string }> = {
  full: {
    badge: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
    cell: 'bg-green-50/70 dark:bg-green-950/20',
    label: 'Full',
  },
  restricted: {
    badge: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
    cell: 'bg-blue-50/70 dark:bg-blue-950/20',
    label: 'Restricted',
  },
  'read-only': {
    badge: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
    cell: 'bg-amber-50/70 dark:bg-amber-950/20',
    label: 'Read-only',
  },
};

const noneStyle = {
  badge: 'bg-slate-100 text-slate-500 dark:bg-slate-700/40 dark:text-slate-400',
  cell: 'bg-transparent',
  label: 'None',
};

const getModuleAccess = (role: UserRole, moduleId: string): ModuleAccess => {
  return roleCapabilities[role]?.[moduleId] ?? { variant: 'none', permissions: [] };
};

const RBACMatrix: React.FC<RBACMatrixProps> = ({ embedded }) => {
  return (
    <div className="space-y-6">
      {!embedded && <div className="flex justify-between items-center" />}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {roles.map((role) => {
          const accessibleModules = modules.filter((module) => getModuleAccess(role, module.id).variant !== 'none').length;
          return (
            <div
              key={role}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{roleLabels[role]}</h3>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{accessibleModules} active module groups</p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                  {role}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-700">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Current Access Matrix</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            This matrix reflects the latest ERP module layout, current roles, and the actual access pattern used in today&apos;s app.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1200px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-600 dark:bg-slate-900/40 dark:text-slate-300">
              <tr>
                <th className="sticky left-0 z-20 min-w-[320px] border-r border-slate-200 bg-slate-50 p-4 font-semibold dark:border-slate-700 dark:bg-slate-900/40">
                  Module
                </th>
                {roles.map((role) => (
                  <th key={role} className="min-w-[150px] p-4 text-center font-semibold">
                    {roleLabels[role]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {modules.map((module) => (
                <tr key={module.id} className="align-top">
                  <td className="sticky left-0 z-10 border-r border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
                    <div className="font-semibold text-slate-900 dark:text-white">{module.label}</div>
                    <div className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{module.summary}</div>
                  </td>
                  {roles.map((role) => {
                    const access = getModuleAccess(role, module.id);
                    const styles = access.variant === 'none' ? noneStyle : variantStyles[access.variant];

                    return (
                      <td key={`${role}-${module.id}`} className={`p-4 ${styles.cell}`}>
                        <div className="flex flex-col items-center text-center">
                          <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${styles.badge}`}>
                            {styles.label}
                          </span>
                          {access.permissions.length > 0 ? (
                            <ul className="mt-3 space-y-2 text-xs leading-5 text-slate-600 dark:text-slate-300">
                              {access.permissions.map((permission) => (
                                <li key={permission} className="flex items-start gap-2 text-left">
                                  <Icon name="check" size={14} className="mt-0.5 shrink-0 text-green-500" />
                                  <span>{permission}</span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <div className="mt-3 text-xs text-slate-400 dark:text-slate-500">No access</div>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">Legend</h3>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {(['full', 'restricted', 'read-only'] as const).map((variant) => (
            <div key={variant} className="flex items-center gap-3">
              <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${variantStyles[variant].badge}`}>
                {variantStyles[variant].label}
              </span>
              <span className="text-sm text-slate-600 dark:text-slate-300">
                {variant === 'full'
                  ? 'Can actively operate the module'
                  : variant === 'restricted'
                    ? 'Can use part of the module with limits'
                    : 'Can view or use a narrow subset only'}
              </span>
            </div>
          ))}
          <div className="flex items-center gap-3">
            <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${noneStyle.badge}`}>None</span>
            <span className="text-sm text-slate-600 dark:text-slate-300">Module is not available for that role</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RBACMatrix;

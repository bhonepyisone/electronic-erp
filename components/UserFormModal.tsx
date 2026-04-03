
import React, { useState } from 'react';
import type { User, UserRole, Branch } from '../types';
import { validatePassword, calculatePasswordStrength, DEFAULT_PASSWORD_POLICY } from '../utils/passwordUtils';
import CompactTabs from './CompactTabs';
import Icon from './icons/Icon';
interface UserFormModalProps {
  user: User | null;
  onClose: () => void;
  onSave: (data: Omit<User, 'id'>) => void | Promise<void>;
  currentUser: User | null;
  initialReadOnly?: boolean;
  branches: Branch[];
}

const normalizeBranchScopeForRole = (
  role: UserRole,
  branchId: string | undefined,
  branches: Branch[]
): Pick<User, 'branchId' | 'branchIds' | 'branchScopeType'> => {
  if (role === 'customer') {
    return {
      branchId: undefined,
      branchIds: [],
      branchScopeType: undefined
    };
  }

  if (role === 'business-owner' || role === 'admin' || role === 'super-admin') {
    return {
      branchId: undefined,
      branchIds: [],
      branchScopeType: 'global'
    };
  }

  const effectiveBranchId = branchId && branchId !== 'all'
    ? branchId
    : branches[0]?.id;

  return {
    branchId: effectiveBranchId,
    branchIds: effectiveBranchId ? [effectiveBranchId] : [],
    branchScopeType: effectiveBranchId ? 'branch' : undefined
  };
};

const sanitizeEmail = (value: string | undefined): string => (value || '').trim().toLowerCase();
const sanitizeUsername = (value: string | undefined): string => (value || '').trim();

const UserFormModal: React.FC<UserFormModalProps> = ({ user, onClose, onSave, currentUser, initialReadOnly = false, branches }) => {
  const [isEditing, setIsEditing] = useState(!initialReadOnly || !user);
  const [activeTab, setActiveTab] = useState<'profile' | 'personal' | 'employment' | 'access' | 'activity'>('profile');
  const [showPassword, setShowPassword] = useState(false);
  
  const [formData, setFormData] = useState<Omit<User, 'id'>>({
    name: user?.name || '',
    username: user?.username || '',
    email: user?.email || '', // Add email field
    password: '', // Always start with empty password for security, especially for new users
    role: user?.role || 'staff',
    ...normalizeBranchScopeForRole(user?.role || 'staff', user?.branchId, branches),
    position: user?.position || '',
    department: user?.department || '',
    salary: user?.salary || 0,
    joinDate: user?.joinDate || '',
    bankAccount: user?.bankAccount || '',
    status: user?.status || 'Active',
    personalPhone: user?.personalPhone || '',
    address: user?.address || '',
    emergencyContactName: user?.emergencyContactName || '',
    emergencyContactPhone: user?.emergencyContactPhone || '',
    hrNotes: user?.hrNotes || '',
    googleId: user?.googleId || '',
    microsoftId: user?.microsoftId || '',
    ssoProvider: user?.ssoProvider || null,
    ssoEnabled: user?.ssoEnabled || false,
    twoFactorEnabled: user?.twoFactorEnabled || false,
    twoFactorSecret: user?.twoFactorSecret || '',
    twoFactorBackupCodes: user?.twoFactorBackupCodes || [],
    twoFactorMethod: user?.twoFactorMethod || null
  });
  
  // Password validation state
  const [passwordErrors, setPasswordErrors] = useState<string[]>([]);
  const [passwordStrength, setPasswordStrength] = useState<{ score: number; level: 'weak' | 'fair' | 'good' | 'strong' }>({ score: 0, level: 'weak' });
  
  // Reset form when user prop changes (e.g., from editing existing user to creating new user)
  React.useEffect(() => {
    setFormData({
      name: user?.name || '',
      username: user?.username || '',
      email: user?.email || '',
      password: '', // Always empty for security
      role: user?.role || 'staff',
      ...normalizeBranchScopeForRole(user?.role || 'staff', user?.branchId, branches),
      position: user?.position || '',
      department: user?.department || '',
      salary: user?.salary || 0,
      joinDate: user?.joinDate || '',
      bankAccount: user?.bankAccount || '',
      status: user?.status || 'Active',
      personalPhone: user?.personalPhone || '',
      address: user?.address || '',
      emergencyContactName: user?.emergencyContactName || '',
      emergencyContactPhone: user?.emergencyContactPhone || '',
      hrNotes: user?.hrNotes || '',
      googleId: user?.googleId || '',
      microsoftId: user?.microsoftId || '',
      ssoProvider: user?.ssoProvider || null,
      ssoEnabled: user?.ssoEnabled || false,
      twoFactorEnabled: user?.twoFactorEnabled || false,
      twoFactorSecret: user?.twoFactorSecret || '',
      twoFactorBackupCodes: user?.twoFactorBackupCodes || [],
      twoFactorMethod: user?.twoFactorMethod || null
    });
    
    // Reset other states as well
    setPasswordErrors([]);
    setPasswordStrength({ score: 0, level: 'weak' });
    setShowPassword(false);
    setIsEditing(!initialReadOnly || !user);
  }, [user, branches, initialReadOnly]);
  
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => {
        if (name === 'role') {
            const nextRole = value as UserRole;
            return {
                ...prev,
                role: nextRole,
                ...normalizeBranchScopeForRole(nextRole, prev.branchId, branches)
            };
        }

        if (name === 'branchId') {
            const nextBranchId = value === 'all' ? undefined : value;
            return {
                ...prev,
                ...normalizeBranchScopeForRole(prev.role, nextBranchId, branches)
            };
        }

        return {
            ...prev,
            [name]: name === 'salary' ? parseFloat(value) || 0 : value
        };
    });
    
    // Validate password in real-time
    if (name === 'password' && value) {
      const validation = validatePassword(value);
      setPasswordErrors(validation.errors);
      setPasswordStrength(calculatePasswordStrength(value));
    } else if (name === 'password' && !value) {
      setPasswordErrors([]);
      setPasswordStrength({ score: 0, level: 'weak' });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const sanitizedUsername = sanitizeUsername(formData.username);
    const sanitizedEmail = sanitizeEmail(formData.email);

    if (!sanitizedUsername) {
      alert('Username is required.');
      return;
    }

    if (!user && !sanitizedEmail) {
      alert('Email is required.');
      return;
    }
    
    // Validate password on submit if it's a new user or password is being changed
    if ((!user || formData.password) && formData.password) {
      const validation = validatePassword(formData.password);
      if (!validation.isValid) {
        setPasswordErrors(validation.errors);
        alert('Please fix the password errors before saving.');
        return;
      }
    }
    
    const finalData = {
        ...formData,
        username: sanitizedUsername,
        email: sanitizedEmail,
        ...normalizeBranchScopeForRole(formData.role, formData.branchId, branches)
    };
    onSave(finalData);
  };

  const handleResetPassword = () => {
      setFormData(prev => ({ ...prev, password: '' }));
      alert("Please enter the new password in the field below and save.");
  }

  const getAvailableRoles = (): UserRole[] => {
      if (!currentUser) return [];

      if (currentUser.role === 'super-admin') {
          return ['super-admin', 'admin', 'business-owner', 'manager', 'staff', 'customer'];
      }
      if (currentUser.role === 'admin') {
          return ['admin', 'business-owner', 'manager', 'staff', 'customer'];
      }
      if (currentUser.role === 'business-owner') {
          return ['staff'];
      }
      return [];
  };

  const availableRoles = getAvailableRoles();

  // Include the current user's role if editing existing user and it's not already in available roles
  if (user && !availableRoles.includes(user.role)) {
      availableRoles.push(user.role);
  }

  // Granular Permission Structure
  const roleCapabilities: Record<UserRole, { module: string; permissions: string[]; variant: 'full' | 'restricted' | 'read-only' }[]> = {
      'super-admin': [
          { module: 'System Core', permissions: ['Full System Configuration', 'Manage API Keys & Integrations', 'Audit Logs Access', 'Database Management'], variant: 'full' },
          { module: 'User Management', permissions: ['Create/Edit/Delete All Roles', 'Reset Passwords', 'Assign Branches'], variant: 'full' },
          { module: 'Financials', permissions: ['Full P&L Access', 'Manage Expenses', 'Tax Settings', 'Revenue Analytics'], variant: 'full' },
          { module: 'Inventory', permissions: ['Create/Delete Products', 'Cost Price Visibility', 'Stock Adjustments', 'Supplier Management'], variant: 'full' },
          { module: 'Marketplaces', permissions: ['Connect/Disconnect Stores', 'Price Rules Config', 'Manual Sync Override'], variant: 'full' }
      ],
      'business-owner': [
          { module: 'Financials', permissions: ['View Dashboard', 'View Sales Reports', 'View Expenses', 'Export Data', 'Manage Budgets', 'View Profit/Loss'], variant: 'full' },
          { module: 'Inventory', permissions: ['View Cost Prices', 'Stock Reports', 'Manage Categories'], variant: 'full' },
          { module: 'User Management', permissions: ['Manage Staff Accounts', 'View Activity'], variant: 'restricted' },
          { module: 'System Core', permissions: ['View Settings', 'No API Access', 'No Danger Zone'], variant: 'restricted' },
          { module: 'CRM', permissions: ['Full Customer Access', 'Credit Limit Approval'], variant: 'full' }
      ],
      'manager': [
          { module: 'Operations', permissions: ['Manage Branch Tasks', 'Review Branch Activity', 'Approve Operational Changes'], variant: 'full' },
          { module: 'POS & Sales', permissions: ['Process Transactions', 'Handle Branch Exceptions', 'Review Sales History'], variant: 'full' },
          { module: 'Inventory', permissions: ['View Stock Levels', 'Coordinate Transfers', 'Delete Branch Operational Records'], variant: 'restricted' },
          { module: 'CRM', permissions: ['View Customers', 'Update Customer Records', 'Follow Up On Branch Cases'], variant: 'restricted' },
          { module: 'Team Oversight', permissions: ['Monitor Staff Activity', 'Coordinate Daily Workflows'], variant: 'restricted' }
      ],
      'admin': [
          { module: 'Operations', permissions: ['Manage All Orders', 'Process Returns', 'Override Prices'], variant: 'full' },
          { module: 'Inventory', permissions: ['Add/Edit Products', 'Batch Updates', 'Print Labels', 'View Cost Price'], variant: 'full' },
          { module: 'User Management', permissions: ['Manage Staff Schedules', 'Create Staff Accounts'], variant: 'restricted' },
          { module: 'Digital Marketing', permissions: ['Content Generation', 'Manage Social Links'], variant: 'full' },
          { module: 'POS', permissions: ['Full Register Access', 'Apply Discounts'], variant: 'full' }
      ],
      'staff': [
          { module: 'POS & Sales', permissions: ['Process Transactions', 'View Own History', 'Standard Discounts'], variant: 'full' },
          { module: 'Inventory', permissions: ['View Stock Levels', 'Search Catalog', 'No Cost Price View'], variant: 'read-only' },
          { module: 'CRM', permissions: ['View Customers', 'Add Notes', 'Create Profiles'], variant: 'restricted' },
          { module: 'Aftersales', permissions: ['Check Warranty', 'Log Issues'], variant: 'restricted' },
          { module: 'Financials', permissions: ['View Own Sales', 'View Commission Reports'], variant: 'read-only' }
      ],
      'customer': [
          { module: 'Portal', permissions: ['View Own Profile', 'View Own Orders', 'View Own Loyalty', 'Manage Cart'], variant: 'full' }
      ]
  };

  const currentCapabilities = roleCapabilities[formData.role] || [];

  const canManage = (targetRole: UserRole): boolean => {
    if (currentUser?.role === 'super-admin') return true;
    if (currentUser?.role === 'admin') return true;
    if (currentUser?.role === 'business-owner' && targetRole === 'staff') return true;
    return false;
  }

  const canEditUser = !user || (canManage(user.role) || user.id === currentUser?.id);
  const isDefaultSuperAdmin = user?.id === 'u1';

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-0 sm:p-4">
      <div className="bg-white dark:bg-slate-800 sm:rounded-lg shadow-xl w-full h-full sm:h-[90vh] md:max-w-4xl flex flex-col overflow-hidden relative">
        
        {/* Header */}
        <div className="p-4 sm:p-6 border-b dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-900/50 shrink-0">
            <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                    {user ? (isEditing ? 'Edit User Profile' : 'User Profile') : 'New User Profile'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    {isEditing ? 'Manage system access and credentials.' : 'View user details.'}
                </p>
            </div>
            <div className="flex items-center gap-3">
                {!isEditing && canEditUser && (
                    <button onClick={() => setIsEditing(true)} className="btn btn-secondary btn-sm">
                        Edit Profile
                    </button>
                )}
                <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-3xl leading-none px-2">&times;</button>
            </div>
        </div>

        {/* Tabs */}
        <CompactTabs 
          tabs={[
            { id: 'profile', label: 'Profile' },
            { id: 'personal', label: 'Personal' },
            { id: 'employment', label: 'Employment' },
            { id: 'access', label: 'Access' },
            { id: 'activity', label: 'Activity' }
          ]}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          className="px-4 pt-4 pb-0 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700"
        />
        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50 dark:bg-slate-900/30">
            <form id="user-form" onSubmit={handleSubmit} className="space-y-6">
                {activeTab === 'profile' && (
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="md:col-span-2">
                                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Full Name</label>
                                <input 
                                    type="text" 
                                    name="name" 
                                    value={formData.name} 
                                    onChange={handleChange} 
                                    placeholder="e.g. Alice Smith" 
                                    required 
                                    disabled={!isEditing}
                                    className={`input-field w-full ${!isEditing ? 'bg-slate-100 dark:bg-slate-700 cursor-not-allowed' : ''}`} 
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
                                    Username
                                </label>
                                <input 
                                    type="text" 
                                    name="username"
                                    value={formData.username} 
                                    onChange={handleChange}
                                    placeholder="e.g. username123" 
                                    required
                                    disabled={!isEditing || (!!user && user.id !== currentUser?.id && currentUser?.role !== 'super-admin')}
                                    className={`input-field w-full ${(!isEditing || (!!user && user.id !== currentUser?.id && currentUser?.role !== 'super-admin')) ? 'bg-slate-100 dark:bg-slate-700 cursor-not-allowed' : ''}`} 
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
                                    Email
                                </label>
                                <input 
                                    type="email" 
                                    name="email"
                                    value={formData.email || ''} 
                                    onChange={handleChange}
                                    placeholder="e.g. user@example.com" 
                                    required={!user}
                                    disabled={!isEditing}
                                    className={`input-field w-full ${!isEditing ? 'bg-slate-100 dark:bg-slate-700 cursor-not-allowed' : ''}`} 
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
                                    Password
                                </label>
                                <div className="relative">
                                    <input 
                                        type={showPassword ? "text" : "password"}
                                        name="password"
                                        value={formData.password} 
                                        onChange={handleChange} 
                                        placeholder={user ? "(Unchanged)" : "e.g. password123"} 
                                        required={!user}
                                        disabled={!isEditing}
                                    />
                                    {formData.password && (
                                      <div className="mt-2">
                                        {/* Password strength indicator */}
                                        <div className="flex items-center justify-between mb-1">
                                          <span className="text-xs text-slate-500">Password strength:</span>
                                          <span className={`text-xs font-medium ${passwordStrength.level === 'strong' ? 'text-green-600' : passwordStrength.level === 'good' ? 'text-blue-600' : passwordStrength.level === 'fair' ? 'text-yellow-600' : 'text-red-600'}`}>
                                            {passwordStrength.level.charAt(0).toUpperCase() + passwordStrength.level.slice(1)}
                                          </span>
                                        </div>
                                        <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-1.5">
                                          <div 
                                            className={`h-1.5 rounded-full ${passwordStrength.level === 'strong' ? 'bg-green-500' : passwordStrength.level === 'good' ? 'bg-blue-500' : passwordStrength.level === 'fair' ? 'bg-yellow-500' : 'bg-red-500'}`}
                                            style={{ width: `${passwordStrength.score}%` }}
                                          ></div>
                                        </div>
                                        
                                        {/* Password requirements */}
                                        <div className="mt-2 text-xs">
                                          <div className="font-medium text-slate-700 dark:text-slate-300 mb-1">Requirements:</div>
                                          <ul className="space-y-1">
                                            <li className={`flex items-center ${formData.password.length >= DEFAULT_PASSWORD_POLICY.minLength ? 'text-green-600 dark:text-green-400' : 'text-slate-500 dark:text-slate-400'}`}>
                                              <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                              </svg>
                                              At least {DEFAULT_PASSWORD_POLICY.minLength} characters
                                            </li>
                                            <li className={`flex items-center ${/[A-Z]/.test(formData.password) ? 'text-green-600 dark:text-green-400' : 'text-slate-500 dark:text-slate-400'}`}>
                                              <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                              </svg>
                                              One uppercase letter
                                            </li>
                                            <li className={`flex items-center ${/[a-z]/.test(formData.password) ? 'text-green-600 dark:text-green-400' : 'text-slate-500 dark:text-slate-400'}`}>
                                              <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                              </svg>
                                              One lowercase letter
                                            </li>
                                            <li className={`flex items-center ${/\d/.test(formData.password) ? 'text-green-600 dark:text-green-400' : 'text-slate-500 dark:text-slate-400'}`}>
                                              <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                              </svg>
                                              One number
                                            </li>
                                            <li className={`flex items-center ${new RegExp(`[${DEFAULT_PASSWORD_POLICY.specialChars.replace(/[.*+?^${}()|[\\\]]/g, '\\\$&')}]`).test(formData.password) ? 'text-green-600 dark:text-green-400' : 'text-slate-500 dark:text-slate-400'}`}>
                                              <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                              </svg>
                                              One special character
                                            </li>
                                          </ul>
                                        </div>
                                        
                                        {/* Password errors */}
                                        {passwordErrors.length > 0 && (
                                          <div className="mt-2">
                                            <div className="text-xs text-red-600 dark:text-red-400 font-medium mb-1">Please fix the following issues:</div>
                                            <ul className="text-xs text-red-600 dark:text-red-400 space-y-1">
                                              {passwordErrors.map((error, index) => (
                                                <li key={index} className="flex items-start">
                                                  <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 mr-1 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                  </svg>
                                                  {error}
                                                </li>
                                              ))}
                                            </ul>
                                          </div>
                                        )}
                                      </div>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute inset-y-0 right-0 px-4 flex items-center text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
                                    >
                                        <Icon name={showPassword ? 'eye-off' : 'eye'} size={20} />
                                    </button>
                                </div>
                            </div>
                            {user && (
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">User ID</label>
                                    <input type="text" value={user.id} readOnly className="input-field w-full bg-slate-100 dark:bg-slate-700 text-slate-500 cursor-not-allowed font-mono text-xs" />
                                </div>
                            )}
                        </div>

                        {isEditing && user && !isDefaultSuperAdmin && (
                            <div className="p-6 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                                <h3 className="font-bold text-slate-900 dark:text-white mb-4 border-b pb-2 dark:border-slate-700">Security</h3>
                                <div className="flex items-center gap-4">
                                    <button type="button" onClick={handleResetPassword} className="btn btn-secondary btn-sm">Change Password</button>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'personal' && (
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Personal Phone</label>
                                <input 
                                    type="text" 
                                    name="personalPhone" 
                                    value={formData.personalPhone} 
                                    onChange={handleChange} 
                                    placeholder="+1 234..." 
                                    disabled={!isEditing}
                                    className={`input-field w-full ${!isEditing ? 'bg-slate-100 dark:bg-slate-700' : ''}`} 
                                />
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Home Address</label>
                                <textarea 
                                    name="address" 
                                    value={formData.address} 
                                    onChange={handleChange} 
                                    placeholder="Full residential address..." 
                                    rows={3}
                                    disabled={!isEditing}
                                    className={`input-field w-full ${!isEditing ? 'bg-slate-100 dark:bg-slate-700' : ''}`} 
                                />
                            </div>
                            
                            <div className="md:col-span-2 border-t pt-4 dark:border-slate-700 mt-2">
                                <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-4">Emergency Contact</h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Name</label>
                                        <input 
                                            type="text" 
                                            name="emergencyContactName" 
                                            value={formData.emergencyContactName} 
                                            onChange={handleChange} 
                                            placeholder="Contact Person Name" 
                                            disabled={!isEditing}
                                            className={`input-field w-full ${!isEditing ? 'bg-slate-100 dark:bg-slate-700' : ''}`} 
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Phone</label>
                                        <input 
                                            type="text" 
                                            name="emergencyContactPhone" 
                                            value={formData.emergencyContactPhone} 
                                            onChange={handleChange} 
                                            placeholder="Contact Phone Number" 
                                            disabled={!isEditing}
                                            className={`input-field w-full ${!isEditing ? 'bg-slate-100 dark:bg-slate-700' : ''}`} 
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'employment' && (
                    <div className="space-y-6">
                        <div className="p-6 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
                            <h3 className="font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                                HR & Payroll
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Position / Job Title</label>
                                    <input 
                                        type="text" 
                                        name="position" 
                                        value={formData.position} 
                                        onChange={handleChange} 
                                        placeholder="e.g. Sales Associate" 
                                        disabled={!isEditing}
                                        className={`input-field w-full ${!isEditing ? 'bg-slate-100 dark:bg-slate-700' : ''}`} 
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Department</label>
                                    <input 
                                        type="text" 
                                        name="department" 
                                        value={formData.department} 
                                        onChange={handleChange} 
                                        placeholder="e.g. Sales, Repair" 
                                        disabled={!isEditing}
                                        className={`input-field w-full ${!isEditing ? 'bg-slate-100 dark:bg-slate-700' : ''}`} 
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Base Salary (Monthly)</label>
                                    <div className="relative">
                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-bold">$</span>
                                        <input 
                                            type="number" 
                                            name="salary" 
                                            value={formData.salary} 
                                            onChange={handleChange} 
                                            placeholder="0.00" 
                                            disabled={!isEditing}
                                            className={`input-field w-full pl-7 font-mono ${!isEditing ? 'bg-slate-100 dark:bg-slate-700' : ''}`} 
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Employment Status</label>
                                    <select 
                                        name="status" 
                                        value={formData.status} 
                                        onChange={handleChange} 
                                        disabled={!isEditing}
                                        className={`input-field w-full ${!isEditing ? 'bg-slate-100 dark:bg-slate-700' : ''}`}
                                    >
                                        <option value="Active">Active</option>
                                        <option value="On Leave">On Leave</option>
                                        <option value="Terminated">Terminated</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Join Date</label>
                                    <input 
                                        type="date" 
                                        name="joinDate" 
                                        value={formData.joinDate} 
                                        onChange={handleChange} 
                                        disabled={!isEditing}
                                        className={`input-field w-full ${!isEditing ? 'bg-slate-100 dark:bg-slate-700' : ''}`} 
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Bank Account</label>
                                    <input 
                                        type="text" 
                                        name="bankAccount" 
                                        value={formData.bankAccount} 
                                        onChange={handleChange} 
                                        placeholder="Bank Name - Account Number" 
                                        disabled={!isEditing}
                                        className={`input-field w-full ${!isEditing ? 'bg-slate-100 dark:bg-slate-700' : ''}`} 
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">HR Notes (Private)</label>
                                    <textarea 
                                        name="hrNotes" 
                                        value={formData.hrNotes} 
                                        onChange={handleChange} 
                                        placeholder="Internal notes, performance reviews summary..." 
                                        rows={4}
                                        disabled={!isEditing}
                                        className={`input-field w-full ${!isEditing ? 'bg-slate-100 dark:bg-slate-700' : ''}`} 
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'access' && (
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
                                    System Role {isDefaultSuperAdmin && <span className="text-amber-600 text-[10px] ml-2">(Fixed)</span>}
                                </label>
                                <select 
                                    name="role" 
                                    value={formData.role} 
                                    onChange={handleChange} 
                                    disabled={!isEditing || !availableRoles.includes(formData.role) || isDefaultSuperAdmin} 
                                    className={`input-field w-full ${(!isEditing || isDefaultSuperAdmin) ? 'bg-slate-100 dark:bg-slate-700 cursor-not-allowed' : ''}`}
                                >
                                    {availableRoles.length > 0 ? availableRoles.map(role => (
                                        <option key={role} value={role} className="capitalize">{role.replace('-', ' ')}</option>
                                    )) : (
                                        <option value={formData.role}>{formData.role.replace('-', ' ')}</option>
                                    )}
                                </select>
                                {isEditing && <p className="text-xs text-slate-500 mt-1">Role determines specific feature access.</p>}
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Assigned Branch</label>
                                <select 
                                    name="branchId" 
                                    value={formData.role === 'staff' ? (formData.branchId || '') : 'all'} 
                                    onChange={handleChange} 
                                    disabled={!isEditing || formData.role !== 'staff'}
                                    className={`input-field w-full ${(!isEditing || formData.role !== 'staff') ? 'bg-slate-100 dark:bg-slate-700 cursor-not-allowed' : ''}`}
                                >
                                    {formData.role !== 'staff' ? (
                                        <option value="all">All Branches</option>
                                    ) : (
                                        <>
                                            <option value="" disabled>Select a branch</option>
                                            {branches.map(b => (
                                                <option key={b.id} value={b.id}>{b.name}</option>
                                            ))}
                                        </>
                                    )}
                                </select>
                                {isEditing && <p className="text-xs text-slate-500 mt-1">Staff and manager accounts are branch-scoped. Business-owner, admin, and super-admin are always global.</p>}
                            </div>
                        </div>
                        
                        {/* SSO Configuration */}
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
                            <h4 className="font-bold text-sm mb-4 text-slate-700 dark:text-slate-300 flex items-center gap-2">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                                </svg>
                                Single Sign-On (SSO) Configuration
                            </h4>
                            
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Enable SSO</label>
                                        <p className="text-xs text-slate-500 mt-1">Allow this user to sign in with corporate accounts</p>
                                    </div>
                                    <div className="relative inline-block w-10 mr-2 align-middle select-none">
                                        <input 
                                            type="checkbox" 
                                            name="ssoEnabled" 
                                            checked={!!(formData as any).ssoEnabled} 
                                            onChange={(e) => setFormData(prev => ({ ...prev, ssoEnabled: e.target.checked }))} 
                                            disabled={!isEditing}
                                            className={`toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 appearance-none cursor-pointer ${
                                                !(formData as any).ssoEnabled ? 'border-slate-300 dark:border-slate-600' : 'border-indigo-500'
                                            } ${!isEditing ? 'cursor-not-allowed' : ''}`}
                                        />
                                        <label 
                                            htmlFor="ssoEnabled" 
                                            className={`toggle-label block overflow-hidden h-6 rounded-full cursor-pointer ${
                                                !(formData as any).ssoEnabled ? 'bg-slate-200 dark:bg-slate-700' : 'bg-indigo-500'
                                            } ${!isEditing ? 'cursor-not-allowed' : ''}`}
                                        ></label>
                                    </div>
                                </div>
                                
                                {(formData as any).ssoEnabled && (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">SSO Provider</label>
                                            <select 
                                                name="ssoProvider" 
                                                value={(formData as any).ssoProvider || ''} 
                                                onChange={(e) => setFormData(prev => ({ ...prev, ssoProvider: e.target.value || null }))} 
                                                disabled={!isEditing}
                                                className={`input-field w-full ${!isEditing ? 'bg-slate-100 dark:bg-slate-700 cursor-not-allowed' : ''}`}
                                            >
                                                <option value="">Select Provider</option>
                                                <option value="google">Google Workspace</option>
                                                <option value="microsoft">Microsoft 365</option>
                                                <option value="facebook">Facebook Work</option>
                                            </select>
                                        </div>
                                        
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Corporate Email</label>
                                            <input 
                                                type="email" 
                                                name="corporateEmail" 
                                                value={(formData as any).username} 
                                                onChange={(e) => setFormData(prev => ({ ...prev, username: e.target.value }))} 
                                                placeholder="user@company.com" 
                                                disabled={!isEditing}
                                                className={`input-field w-full ${!isEditing ? 'bg-slate-100 dark:bg-slate-700' : ''}`} 
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Two-Factor Authentication Configuration */}
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
                            <h4 className="font-bold text-sm mb-4 text-slate-700 dark:text-slate-300 flex items-center gap-2">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                </svg>
                                Two-Factor Authentication Configuration
                            </h4>
                            
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Enable 2FA</label>
                                        <p className="text-xs text-slate-500 mt-1">Require additional verification for this user</p>
                                    </div>
                                    <div className="relative inline-block w-10 mr-2 align-middle select-none">
                                        <input 
                                            type="checkbox" 
                                            name="twoFactorEnabled" 
                                            checked={!!(formData as any).twoFactorEnabled} 
                                            onChange={(e) => setFormData(prev => ({ ...prev, twoFactorEnabled: e.target.checked }))} 
                                            disabled={!isEditing}
                                            className={`toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 appearance-none cursor-pointer ${
                                                !(formData as any).twoFactorEnabled ? 'border-slate-300 dark:border-slate-600' : 'border-indigo-500'
                                            } ${!isEditing ? 'cursor-not-allowed' : ''}`}
                                        />
                                        <label 
                                            htmlFor="twoFactorEnabled" 
                                            className={`toggle-label block overflow-hidden h-6 rounded-full cursor-pointer ${
                                                !(formData as any).twoFactorEnabled ? 'bg-slate-200 dark:bg-slate-700' : 'bg-indigo-500'
                                            } ${!isEditing ? 'cursor-not-allowed' : ''}`}
                                        ></label>
                                    </div>
                                </div>
                                
                                {(formData as any).twoFactorEnabled && (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">2FA Method</label>
                                            <select 
                                                name="twoFactorMethod" 
                                                value={(formData as any).twoFactorMethod || ''} 
                                                onChange={(e) => setFormData(prev => ({ ...prev, twoFactorMethod: e.target.value || null }))} 
                                                disabled={!isEditing}
                                                className={`input-field w-full ${!isEditing ? 'bg-slate-100 dark:bg-slate-700 cursor-not-allowed' : ''}`}
                                            >
                                                <option value="">Select Method</option>
                                                <option value="sms">SMS</option>
                                                <option value="email">Email</option>
                                                <option value="authenticator">Authenticator App</option>
                                            </select>
                                        </div>
                                        
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Backup Codes</label>
                                            <input 
                                                type="text" 
                                                name="backupCodes" 
                                                value={(formData as any).twoFactorBackupCodes?.join(', ') || ''} 
                                                onChange={(e) => setFormData(prev => ({ ...prev, twoFactorBackupCodes: e.target.value.split(',').map(code => code.trim()).filter(code => code) }))} 
                                                placeholder="Comma-separated backup codes" 
                                                disabled={!isEditing}
                                                className={`input-field w-full ${!isEditing ? 'bg-slate-100 dark:bg-slate-700' : ''}`} 
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Granular Permissions Visualization */}
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
                            <h4 className="font-bold text-sm mb-4 text-slate-700 dark:text-slate-300 flex items-center gap-2">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>
                                {formData.role.replace('-', ' ')} Capabilities
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {currentCapabilities.map((cap, idx) => (
                                    <div key={idx} className={`p-3 rounded-lg border text-sm ${
                                        cap.variant === 'full' ? 'bg-green-50 border-green-200 dark:bg-green-900/10 dark:border-green-800' : 
                                        cap.variant === 'restricted' ? 'bg-blue-50 border-blue-200 dark:bg-blue-900/10 dark:border-blue-800' :
                                        'bg-slate-50 border-slate-200 dark:bg-slate-800 dark:border-slate-700'
                                    }`}>
                                        <div className="flex justify-between items-center mb-2">
                                            <span className="font-bold text-slate-800 dark:text-slate-200">{cap.module}</span>
                                            <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                                                cap.variant === 'full' ? 'bg-green-100 text-green-700 dark:bg-green-800 dark:text-green-300' : 
                                                cap.variant === 'restricted' ? 'bg-blue-100 text-blue-700 dark:bg-blue-800 dark:text-blue-300' :
                                                'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-400'
                                            }`}>{cap.variant}</span>
                                        </div>
                                        <ul className="space-y-1">
                                            {cap.permissions.map((perm, pIdx) => (
                                                <li key={pIdx} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
                                                    <span className={`mt-1 w-1 h-1 rounded-full ${
                                                        cap.variant === 'full' ? 'bg-green-500' : 
                                                        cap.variant === 'restricted' ? 'bg-blue-500' :
                                                        'bg-slate-400'
                                                    }`}></span>
                                                    {perm}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'activity' && (
                    <div className="flex flex-col items-center justify-center py-12 text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 rounded-lg border border-dashed border-slate-300 dark:border-slate-700">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mb-3 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                        <p className="text-sm">No recent activity logs found for this user.</p>
                    </div>
                )}
            </form>
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-6 border-t dark:border-slate-700 bg-white dark:bg-slate-800 flex justify-between items-center shrink-0">
            <div className="text-sm text-slate-500 italic hidden sm:block">
                {!isEditing ? 'Viewing Mode' : activeTab === 'access' ? 'Grant least privilege necessary.' : 'Review details before saving.'}
            </div>
            <div className="flex gap-4 w-full sm:w-auto justify-end">
                <button type="button" onClick={onClose} className="btn btn-secondary flex-1 sm:flex-none">Close</button>
                {isEditing && <button type="submit" form="user-form" className="btn btn-primary px-8 flex-1 sm:flex-none">Save Profile</button>}
            </div>
        </div>
      </div>
    </div>
  );
};

export default UserFormModal;

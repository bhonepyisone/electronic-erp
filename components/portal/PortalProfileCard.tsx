import React from 'react';
import type { CustomerPortalUser } from '../../types';

interface PortalProfileCardProps {
    customer: CustomerPortalUser;
    isEditing: boolean;
    editForm: { name: string; phone: string; address: string };
    onToggleEdit: () => void;
    onSaveProfile: () => void;
    onCancelEdit: () => void;
    onEditFormChange: (field: string, value: string) => void;
    onPasswordReset: () => void;
    customerTypeLabel: string;
    formattedTags: string;
    formatMoney: (amount: number) => string;
}

const PortalProfileCard: React.FC<PortalProfileCardProps> = ({
    customer,
    isEditing,
    editForm,
    onToggleEdit,
    onSaveProfile,
    onCancelEdit,
    onEditFormChange,
    onPasswordReset,
    customerTypeLabel,
    formattedTags,
}) => {
    return (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-semibold">My Profile</h2>
                {!isEditing && (
                    <button
                        onClick={onToggleEdit}
                        className="text-sm text-indigo-600 hover:text-indigo-700"
                    >
                        Edit Profile
                    </button>
                )}
            </div>

            {isEditing ? (
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Name</label>
                        <input
                            type="text"
                            value={editForm.name}
                            onChange={(e) => onEditFormChange('name', e.target.value)}
                            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-700 dark:text-slate-100"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Phone</label>
                        <input
                            type="tel"
                            value={editForm.phone}
                            onChange={(e) => onEditFormChange('phone', e.target.value)}
                            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-700 dark:text-slate-100"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Address</label>
                        <textarea
                            value={editForm.address}
                            onChange={(e) => onEditFormChange('address', e.target.value)}
                            rows={2}
                            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-700 dark:text-slate-100"
                        />
                    </div>
                    <div className="flex gap-2">
                        <button
                            onClick={onSaveProfile}
                            className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700"
                        >
                            Save
                        </button>
                        <button
                            onClick={onCancelEdit}
                            className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-md hover:bg-slate-50 dark:hover:bg-slate-600 dark:text-slate-100"
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                        <p className="text-slate-500 dark:text-slate-400">Full Name</p>
                        <p className="font-medium dark:text-slate-100">{customer.name}</p>
                    </div>
                    <div>
                        <p className="text-slate-500 dark:text-slate-400">Customer Type</p>
                        <p className="font-medium dark:text-slate-100">{customerTypeLabel}</p>
                    </div>
                    <div>
                        <p className="text-slate-500 dark:text-slate-400">Tags</p>
                        <p className="font-medium dark:text-slate-100">{formattedTags}</p>
                    </div>
                    <div>
                        <p className="text-slate-500 dark:text-slate-400">System ID</p>
                        <p className="font-medium dark:text-slate-100">{customer.customerId || customer.id}</p>
                    </div>
                    <div>
                        <p className="text-slate-500 dark:text-slate-400">Email</p>
                        <p className="font-medium dark:text-slate-100">{customer.email}</p>
                    </div>
                    <div>
                        <p className="text-slate-500 dark:text-slate-400">Password</p>
                        <div className="flex items-center gap-2">
                            <span className="font-medium dark:text-slate-100">••••••••</span>
                            <button
                                onClick={onPasswordReset}
                                className="text-xs text-indigo-600 hover:text-indigo-700"
                            >
                                Reset
                            </button>
                        </div>
                    </div>
                    <div>
                        <p className="text-slate-500 dark:text-slate-400">Phone</p>
                        <p className="font-medium dark:text-slate-100">{customer.phone}</p>
                    </div>
                    <div className="col-span-2">
                        <p className="text-slate-500 dark:text-slate-400">Address</p>
                        <p className="font-medium dark:text-slate-100">{customer.address || 'Not provided'}</p>
                    </div>
                    <div>
                        <p className="text-slate-500 dark:text-slate-400">Status</p>
                        <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                            customer.status === 'approved' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' :
                            customer.status === 'pending' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400' :
                            'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                        }`}>
                            {customer.status}
                        </span>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PortalProfileCard;

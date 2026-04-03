import React, { useState, useMemo } from 'react';
import type { AppStore, Payroll, User } from '../types';
import CompactTabs from './CompactTabs';

interface PayrollManagementProps {
  store: AppStore;
}

const PayrollManagement: React.FC<PayrollManagementProps> = ({ store }) => {
  const { payrolls, users, addPayroll, updatePayroll, deletePayroll, processPayroll, markPayrollAsPaid } = store;
  const [activeTab, setActiveTab] = useState<'list' | 'create' | 'reports'>('list');
  const [selectedPayroll, setSelectedPayroll] = useState<Payroll | null>(null);
  const [deletingPayrollId, setDeletingPayrollId] = useState<string | null>(null);
  const [editingPayroll, setEditingPayroll] = useState<Omit<Payroll, 'id' | 'createdAt' | 'updatedAt'> & { userId: string }>({
    userId: '',
    period: new Date().toISOString().slice(0, 7), // YYYY-MM
    baseSalary: 0,
    overtimeHours: 0,
    overtimeRate: 0,
    bonus: 0,
    commission: 0,
    allowance: 0,
    tax: 0,
    pensionContribution: 0,
    healthInsurance: 0,
    otherDeductions: 0,
    netPay: 0,
    status: 'draft',
    paymentDate: undefined,
    paymentMethod: undefined,
    bankAccount: undefined,
    notes: ''
  });

  // Get user name by ID
  const getUserName = (userId: string) => {
    const user = users.find(u => u.id === userId);
    return user ? user.name : 'Unknown User';
  };

  // Calculate net pay based on current values
  const calculateNetPay = () => {
    const gross = editingPayroll.baseSalary + 
                  (editingPayroll.overtimeHours * editingPayroll.overtimeRate) + 
                  editingPayroll.bonus + 
                  editingPayroll.commission + 
                  editingPayroll.allowance;
    
    const deductions = editingPayroll.tax + 
                       editingPayroll.pensionContribution + 
                       editingPayroll.healthInsurance + 
                       editingPayroll.otherDeductions;
    
    return Math.max(0, gross - deductions);
  };

  // Handle form input changes
  const handleInputChange = (field: keyof typeof editingPayroll, value: any) => {
    setEditingPayroll(prev => ({
      ...prev,
      [field]: value,
      netPay: field === 'netPay' ? value : calculateNetPay()
    }));
  };

  // Handle form submission
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (selectedPayroll) {
      // Update existing payroll
      updatePayroll(selectedPayroll.id, {
        ...editingPayroll,
        netPay: calculateNetPay()
      });
    } else {
      // Create new payroll
      addPayroll({
        ...editingPayroll,
        netPay: calculateNetPay()
      });
    }
    
    // Reset form
    setEditingPayroll({
      userId: '',
      period: new Date().toISOString().slice(0, 7),
      baseSalary: 0,
      overtimeHours: 0,
      overtimeRate: 0,
      bonus: 0,
      commission: 0,
      allowance: 0,
      tax: 0,
      pensionContribution: 0,
      healthInsurance: 0,
      otherDeductions: 0,
      netPay: 0,
      status: 'draft',
      paymentDate: undefined,
      paymentMethod: undefined,
      bankAccount: undefined,
      notes: ''
    });
    setSelectedPayroll(null);
    setActiveTab('list');
  };

  // Handle edit payroll
  const handleEdit = (payroll: Payroll) => {
    setSelectedPayroll(payroll);
    setEditingPayroll({
      userId: payroll.userId,
      period: payroll.period,
      baseSalary: payroll.baseSalary,
      overtimeHours: payroll.overtimeHours,
      overtimeRate: payroll.overtimeRate,
      bonus: payroll.bonus,
      commission: payroll.commission,
      allowance: payroll.allowance,
      tax: payroll.tax,
      pensionContribution: payroll.pensionContribution,
      healthInsurance: payroll.healthInsurance,
      otherDeductions: payroll.otherDeductions,
      netPay: payroll.netPay,
      status: payroll.status,
      paymentDate: payroll.paymentDate,
      paymentMethod: payroll.paymentMethod,
      bankAccount: payroll.bankAccount,
      notes: payroll.notes || ''
    });
    setActiveTab('create');
  };

  // Handle delete payroll
  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this payroll record?')) {
      return;
    }

    setDeletingPayrollId(id);
    try {
      await deletePayroll(id);
    } catch (error) {
      console.error('Error deleting payroll:', error);
      alert(error instanceof Error ? error.message : 'Failed to delete payroll');
    } finally {
      setDeletingPayrollId(null);
    }
  };

  // Handle process payroll
  const handleProcess = (id: string) => {
    if (window.confirm('Are you sure you want to process this payroll?')) {
      processPayroll(id);
    }
  };

  // Handle mark as paid
  const handleMarkAsPaid = (id: string) => {
    const paymentMethod = prompt('Enter payment method:');
    if (paymentMethod) {
      markPayrollAsPaid(id, new Date(), paymentMethod);
    }
  };

  // Payroll statistics
  const payrollStats = useMemo(() => {
    const totalProcessed = payrolls.filter(p => p.status === 'processed').length;
    const totalPaid = payrolls.filter(p => p.status === 'paid').length;
    const totalDraft = payrolls.filter(p => p.status === 'draft').length;
    const totalAmount = payrolls.reduce((sum, p) => sum + p.netPay, 0);
    
    return {
      totalProcessed,
      totalPaid,
      totalDraft,
      totalAmount
    };
  }, [payrolls]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">

        <CompactTabs 
          tabs={[{ id: 'list', label: 'List' }, { id: 'create', label: 'Create' }, { id: 'reports', label: 'Reports' }]}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          className="rounded-lg border border-slate-200 dark:border-slate-700"
        />
      </div>

      <div className="animate-fade-in">
        {activeTab === 'list' && (
          <div className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <StatCard title="Total Records" value={payrolls.length} icon={<DocumentTextIcon />} color="bg-blue-50 dark:bg-blue-900/20" />
              <StatCard title="Processed" value={payrollStats.totalProcessed} icon={<CheckCircleIcon />} color="bg-green-50 dark:bg-green-900/20" />
              <StatCard title="Paid" value={payrollStats.totalPaid} icon={<CurrencyDollarIcon />} color="bg-indigo-50 dark:bg-indigo-900/20" />
              <StatCard title="Draft" value={payrollStats.totalDraft} icon={<PencilIcon />} color="bg-amber-50 dark:bg-amber-900/20" />
            </div>

            {/* Payroll Table */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="p-4">Employee</th>
                      <th className="p-4">Period</th>
                      <th className="p-4">Gross Pay</th>
                      <th className="p-4">Deductions</th>
                      <th className="p-4">Net Pay</th>
                      <th className="p-4">Status</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                    {payrolls.map(payroll => {
                      const grossPay = payroll.baseSalary + 
                                      (payroll.overtimeHours * payroll.overtimeRate) + 
                                      payroll.bonus + 
                                      payroll.commission + 
                                      payroll.allowance;
                      
                      const deductions = payroll.tax + 
                                         payroll.pensionContribution + 
                                         payroll.healthInsurance + 
                                         payroll.otherDeductions;
                      
                      return (
                        <tr key={payroll.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                          <td className="p-4">
                            <div className="font-bold text-slate-900 dark:text-white">{getUserName(payroll.userId)}</div>
                            <div className="text-xs text-slate-500">{payroll.userId}</div>
                          </td>
                          <td className="p-4 text-slate-600 dark:text-slate-300">{payroll.period}</td>
                          <td className="p-4 font-mono">{grossPay.toFixed(2)}</td>
                          <td className="p-4 font-mono text-red-500">-{deductions.toFixed(2)}</td>
                          <td className="p-4 font-bold font-mono text-slate-900 dark:text-white">{payroll.netPay.toFixed(2)}</td>
                          <td className="p-4">
                            <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                              payroll.status === 'paid' ? 'bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-400' :
                              payroll.status === 'processed' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400' :
                              'bg-amber-100 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400'
                            }`}>
                              {payroll.status.charAt(0).toUpperCase() + payroll.status.slice(1)}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <div className="flex justify-end gap-2">
                              {payroll.status === 'draft' && (
                                <>
                                  <button 
                                    onClick={() => handleEdit(payroll)}
                                    className="text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300 text-xs font-medium"
                                  >
                                    Edit
                                  </button>
                                  <button 
                                    onClick={() => handleProcess(payroll.id)}
                                    className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 text-xs font-medium"
                                  >
                                    Process
                                  </button>
                                </>
                              )}
                              {payroll.status === 'processed' && (
                                <button 
                                  onClick={() => handleMarkAsPaid(payroll.id)}
                                  className="text-green-600 hover:text-green-800 dark:text-green-400 dark:hover:text-green-300 text-xs font-medium"
                                >
                                  Mark Paid
                                </button>
                              )}
                              <button 
                                onClick={() => handleDelete(payroll.id)}
                                className="text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 text-xs font-medium"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'create' && (
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h2 className="text-xl font-bold mb-6 text-slate-900 dark:text-white">
              {selectedPayroll ? 'Edit Payroll Record' : 'Create New Payroll Record'}
            </h2>
            
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Employee Selection */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Employee *
                  </label>
                  <select
                    value={editingPayroll.userId}
                    onChange={(e) => handleInputChange('userId', e.target.value)}
                    className="w-full input-field"
                    required
                  >
                    <option value="">Select an employee</option>
                    {users.map(user => (
                      <option key={user.id} value={user.id}>
                        {user.name} ({user.position || user.role})
                      </option>
                    ))}
                  </select>
                </div>
                
                {/* Period */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Pay Period *
                  </label>
                  <input
                    type="month"
                    value={editingPayroll.period}
                    onChange={(e) => handleInputChange('period', e.target.value)}
                    className="w-full input-field"
                    required
                  />
                </div>
                
                {/* Base Salary */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Base Salary
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingPayroll.baseSalary}
                    onChange={(e) => handleInputChange('baseSalary', parseFloat(e.target.value) || 0)}
                    className="w-full input-field"
                  />
                </div>
                
                {/* Overtime Hours */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Overtime Hours
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingPayroll.overtimeHours}
                    onChange={(e) => handleInputChange('overtimeHours', parseFloat(e.target.value) || 0)}
                    className="w-full input-field"
                  />
                </div>
                
                {/* Overtime Rate */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Overtime Rate
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingPayroll.overtimeRate}
                    onChange={(e) => handleInputChange('overtimeRate', parseFloat(e.target.value) || 0)}
                    className="w-full input-field"
                  />
                </div>
                
                {/* Bonus */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Bonus
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingPayroll.bonus}
                    onChange={(e) => handleInputChange('bonus', parseFloat(e.target.value) || 0)}
                    className="w-full input-field"
                  />
                </div>
                
                {/* Commission */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Commission
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingPayroll.commission}
                    onChange={(e) => handleInputChange('commission', parseFloat(e.target.value) || 0)}
                    className="w-full input-field"
                  />
                </div>
                
                {/* Allowance */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Allowance
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingPayroll.allowance}
                    onChange={(e) => handleInputChange('allowance', parseFloat(e.target.value) || 0)}
                    className="w-full input-field"
                  />
                </div>
                
                {/* Tax */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Tax
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingPayroll.tax}
                    onChange={(e) => handleInputChange('tax', parseFloat(e.target.value) || 0)}
                    className="w-full input-field"
                  />
                </div>
                
                {/* Pension Contribution */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Pension Contribution
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingPayroll.pensionContribution}
                    onChange={(e) => handleInputChange('pensionContribution', parseFloat(e.target.value) || 0)}
                    className="w-full input-field"
                  />
                </div>
                
                {/* Health Insurance */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Health Insurance
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingPayroll.healthInsurance}
                    onChange={(e) => handleInputChange('healthInsurance', parseFloat(e.target.value) || 0)}
                    className="w-full input-field"
                  />
                </div>
                
                {/* Other Deductions */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Other Deductions
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingPayroll.otherDeductions}
                    onChange={(e) => handleInputChange('otherDeductions', parseFloat(e.target.value) || 0)}
                    className="w-full input-field"
                  />
                </div>
                
                {/* Net Pay (Calculated) */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Net Pay (Calculated)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={calculateNetPay()}
                    readOnly
                    className="w-full input-field bg-slate-100 dark:bg-slate-700"
                  />
                </div>
                
                {/* Status */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Status
                  </label>
                  <select
                    value={editingPayroll.status}
                    onChange={(e) => handleInputChange('status', e.target.value as any)}
                    className="w-full input-field"
                  >
                    <option value="draft">Draft</option>
                    <option value="processed">Processed</option>
                    <option value="paid">Paid</option>
                  </select>
                </div>
                
                {/* Notes */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Notes
                  </label>
                  <textarea
                    value={editingPayroll.notes}
                    onChange={(e) => handleInputChange('notes', e.target.value)}
                    className="w-full input-field"
                    rows={3}
                  />
                </div>
              </div>
              
              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('list');
                    setSelectedPayroll(null);
                  }}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                >
                  {selectedPayroll ? 'Update Payroll' : 'Create Payroll'}
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === 'reports' && (
          <div className="space-y-6">
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <h2 className="text-xl font-bold mb-6 text-slate-900 dark:text-white">Payroll Reports</h2>
              <div className="text-center py-12 text-slate-500 dark:text-slate-400">
                <DocumentReportIcon className="mx-auto h-12 w-12 text-slate-400" />
                <h3 className="mt-2 text-sm font-medium text-slate-900 dark:text-white">Reports Coming Soon</h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Detailed payroll reports and analytics will be available in a future update.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// Stat Card Component
const StatCard: React.FC<{ title: string, value: string | number, icon: React.ReactNode, color: string }> = ({ title, value, icon, color }) => (
  <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex items-center gap-4 transition-transform hover:scale-[1.02]">
    <div className={`p-3 rounded-full ${color}`}>
      <div className="w-6 h-6 flex items-center justify-center">
        {icon}
      </div>
    </div>
    <div>
      <p className="text-slate-500 text-xs font-bold uppercase tracking-wider">{title}</p>
      <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{value}</p>
    </div>
  </div>
);

// Icons
const DocumentTextIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
    <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
  </svg>
);

const CheckCircleIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
  </svg>
);

const CurrencyDollarIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
    <path d="M8.433 7.418c.155-.103.346-.196.567-.267v1.698a2.305 2.305 0 01-.567-.267C8.07 8.34 8 8.114 8 8c0-.114.07-.34.433-.582zM11 12.849v-1.698c.22.071.412.164.567.267.364.243.433.468.433.582 0 .114-.07.34-.433.582a2.305 2.305 0 01-.567.267z" />
    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-13a1 1 0 10-2 0v.092a4.535 4.535 0 00-1.676.662C6.602 6.234 6 7.009 6 8c0 .99.602 1.765 1.324 2.246.48.32 1.054.545 1.676.662v1.941c-.391-.127-.68-.312-.843-.504a1 1 0 10-1.51 1.31c.562.649 1.413 1.076 2.353 1.253V15a1 1 0 102 0v-.092a4.535 4.535 0 001.676-.662C13.398 13.766 14 12.991 14 12c0-.99-.602-1.765-1.324-2.246-.48-.32-1.054-.545-1.676-.662V7.152c.391.127.68.312.843.504a1 1 0 101.511-1.31c-.563-.649-1.413-1.076-2.354-1.253V5z" clipRule="evenodd" />
  </svg>
);

const PencilIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
    <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
  </svg>
);

const DocumentReportIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
    <path fillRule="evenodd" d="M6 2a2 2 0 00-2 2v12a2 2 0 002 2h8a2 2 0 002-2V7.414A2 2 0 0015.414 6L12 2.586A2 2 0 0010.586 2H6zm2 10a1 1 0 10-2 0v3a1 1 0 102 0v-3zm2-3a1 1 0 011 1v5a1 1 0 11-2 0v-5a1 1 0 011-1zm4-1a1 1 0 10-2 0v7a1 1 0 102 0V8z" clipRule="evenodd" />
  </svg>
);

export default PayrollManagement;

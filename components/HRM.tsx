import React, { useState, useMemo, useCallback } from 'react';
import type { AppStore, User } from '../types';
import { Table, Button, InputNumber, Tag } from 'antd';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Legend } from 'recharts';
import UserFormModal from './UserFormModal';
import PayrollManagement from './PayrollManagement';
import CompactTabs from './CompactTabs';
import { Icon } from './icons';

type HRMTab = 'Overview' | 'Directory' | 'Payroll' | 'PayrollManagement' | 'Analytics';interface PayrollAdjustment {
    bonus: number;
    otherDeduction: number;
    leaveDays: number;
    tax: number;
    status: 'Pending' | 'Paid';
    note: string;
}

const HRM: React.FC<{ store: AppStore }> = ({ store }) => {
    const { users, appSettings, updateUser, currentUser, branches } = store;
    const [activeTab, setActiveTab] = useState<HRMTab>('Overview');
    
    const hrmTabs = [
        { id: 'Overview', label: 'Overview' },
        { id: 'Directory', label: 'Directory' },
        { id: 'Payroll', label: 'Payroll' },
        { id: 'PayrollManagement', label: 'Payouts' },
        { id: 'Analytics', label: 'Analytics' }
    ];
    
    // Profile Modal State
    const [selectedUser, setSelectedUser] = useState<User | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);

    // Payroll State
    const [payrollPeriod, setPayrollPeriod] = useState(new Date().toISOString().slice(0, 7)); // YYYY-MM
    const [payrollData, setPayrollData] = useState<Record<string, PayrollAdjustment>>({});
    
    const [viewingPayslip, setViewingPayslip] = useState<{ 
        user: User, 
        breakdown: {
            baseSalary: number;
            bonus: number;
            probationDeduction: number;
            leaveDeduction: number;
            otherDeduction: number;
            tax: number;
            netPay: number;
            leaveDays: number;
            isProbation: boolean;
        },
        status: string;
        note: string;
        period: string; 
    } | null>(null);

    // --- Overview Metrics ---
    const totalStaff = (users || []).length;
    const activeStaff = (users || []).filter(u => u.status === 'Active' || !u.status).length;
    
    const departmentStats = useMemo(() => {
        const counts: Record<string, number> = {};
        (users || []).forEach(u => {
            const dept = u.department || 'Unassigned';
            counts[dept] = (counts[dept] || 0) + 1;
        });
        return Object.entries(counts).map(([name, value]) => ({ name, value }));
    }, [users]);

    // --- Payroll Logic ---
    const getPayrollEntry = useCallback((userId: string): PayrollAdjustment => {
        return payrollData[`${payrollPeriod}-${userId}`] || { bonus: 0, otherDeduction: 0, leaveDays: 0, tax: 0, status: 'Pending', note: '' };
    }, [payrollData, payrollPeriod]);

    const updatePayrollEntry = (userId: string, field: keyof PayrollAdjustment, value: unknown) => {
        setPayrollData(prev => ({
            ...prev,
            [`${payrollPeriod}-${userId}`]: {
                ...getPayrollEntry(userId),
                [field]: value
            }
        }));
    };

    const checkProbation = (joinDateStr: string | undefined, periodStr: string) => {
        if (!joinDateStr) return false;
        const joinDate = new Date(joinDateStr);
        const periodDate = new Date(periodStr + '-01'); 
        
        const monthsDiff = (periodDate.getFullYear() - joinDate.getFullYear()) * 12 + (periodDate.getMonth() - joinDate.getMonth());
        
        return monthsDiff < 3 && monthsDiff >= 0; 
    };

    const calculatedPayroll = useMemo(() => {
        return (users || []).map(user => {
            const adj = getPayrollEntry(user.id);
            const baseSalary = user.salary || 0;
            
            const isProbation = checkProbation(user.joinDate, payrollPeriod);
            const probationDeduction = isProbation ? 2000 : 0;

            const dailyRate = baseSalary / 30;
            const leaveDeduction = Math.round(dailyRate * adj.leaveDays);

            const grossPay = baseSalary + adj.bonus;
            const totalDeductions = probationDeduction + leaveDeduction + adj.otherDeduction + adj.tax;
            const netPay = Math.max(0, grossPay - totalDeductions);

            return {
                user,
                ...adj,
                baseSalary,
                isProbation,
                probationDeduction,
                leaveDeduction,
                netPay
            };
        });
    }, [users, payrollPeriod, getPayrollEntry]);

    const payrollTotals = useMemo(() => {
        return calculatedPayroll.reduce((acc, curr) => ({
            totalBase: acc.totalBase + curr.baseSalary,
            totalBonus: acc.totalBonus + curr.bonus,
            totalDeduction: acc.totalDeduction + curr.probationDeduction + curr.leaveDeduction + curr.otherDeduction,
            totalTax: acc.totalTax + curr.tax,
            totalNet: acc.totalNet + curr.netPay,
            pendingCount: acc.pendingCount + (curr.status === 'Pending' ? 1 : 0)
        }), { totalBase: 0, totalBonus: 0, totalDeduction: 0, totalTax: 0, totalNet: 0, pendingCount: 0 });
    }, [calculatedPayroll]);

    const handleViewProfile = (user: User) => {
        setSelectedUser(user);
        setIsModalOpen(true);
    };

    const openPayslip = (entry: typeof calculatedPayroll[0]) => {
        setViewingPayslip({
            user: entry.user,
            breakdown: {
                baseSalary: entry.baseSalary,
                bonus: entry.bonus,
                probationDeduction: entry.probationDeduction,
                leaveDeduction: entry.leaveDeduction,
                otherDeduction: entry.otherDeduction,
                tax: entry.tax,
                netPay: entry.netPay,
                leaveDays: entry.leaveDays,
                isProbation: entry.isProbation
            },
            status: entry.status,
            note: entry.note,
            period: payrollPeriod
        });
    };

    const markAllPaid = () => {
        if (confirm(`Mark all ${payrollTotals.pendingCount} pending records as Paid for ${payrollPeriod}?`)) {
            const updates = { ...payrollData };
            (users || []).forEach(u => {
                const key = `${payrollPeriod}-${u.id}`;
                const current = updates[key] || { bonus: 0, otherDeduction: 0, leaveDays: 0, tax: 0, status: 'Pending', note: '' };
                updates[key] = { ...current, status: 'Paid' };
            });
            setPayrollData(updates);
        }
    };

    // Helper for currency formatting
    const formatCurrency = (val: number) => `${appSettings.financials.currencySymbol}${val.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 w-full">
                <div className="w-full sm:w-auto">
                    <CompactTabs 
                        tabs={hrmTabs}
                        activeTab={activeTab}
                        onTabChange={setActiveTab}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 max-w-full"
                    />
                </div>
            </div>

            <div className="animate-fade-in">
                {activeTab === 'Overview' && (
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                            <StatCard title="Total Staff" value={totalStaff} icon={<Icon name="users" className="text-blue-500"/>} color="bg-blue-50 dark:bg-blue-900/20" />
                            <StatCard title="Active Employees" value={activeStaff} icon={<CheckCircleIcon className="text-green-500"/>} color="bg-green-50 dark:bg-green-900/20" />
                            <StatCard title="Est. Monthly Payroll" value={`${appSettings.financials.currencySymbol}${payrollTotals.totalBase.toLocaleString()}`} icon={<CurrencyDollarIcon className="text-indigo-500"/>} color="bg-indigo-50 dark:bg-indigo-900/20" />
                            <StatCard title="Avg. Base Salary" value={`${appSettings.financials.currencySymbol}${activeStaff > 0 ? (payrollTotals.totalBase / activeStaff).toLocaleString(undefined, {maximumFractionDigits: 0}) : 0}`} icon={<ChartBarIcon className="text-orange-500"/>} color="bg-orange-50 dark:bg-orange-900/20" />
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                                <h3 className="text-lg font-bold mb-6 text-slate-900 dark:text-white">Department Distribution</h3>
                                <div className="h-64">
                                    <ResponsiveContainer width="100%" height={288}>
                                        <BarChart data={departmentStats} layout="vertical" margin={{ left: 20 }}>
                                            <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} />
                                            <XAxis type="number" hide />
                                            <YAxis dataKey="name" type="category" width={100} tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
                                            <Tooltip cursor={{fill: 'transparent'}} contentStyle={{ borderRadius: '8px', border: 'none', backgroundColor: '#1e293b', color: '#fff' }} />
                                            <Bar dataKey="value" fill="#6366f1" radius={[0, 4, 4, 0]} barSize={24} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                                <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Upcoming Reviews</h3>
                                <div className="space-y-4">
                                    <div className="text-center py-8 text-slate-500 dark:text-slate-400 italic">
                                        No performance reviews scheduled for this month.
                                    </div>
                                    <button className="w-full py-2 text-sm font-medium text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-colors">
                                        Schedule Review
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'Directory' && (
                    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                                    <tr>
                                        <th className="p-4">Employee</th>
                                        <th className="p-4">Position</th>
                                        <th className="p-4">Department</th>
                                        <th className="p-4">Joined</th>
                                        <th className="p-4">Status</th>
                                        <th className="p-4 text-right">Contact</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                                    {(users || []).map(user => (
                                        <tr key={user.id} onClick={() => handleViewProfile(user)} className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors cursor-pointer">
                                            <td className="p-4">
                                                <div className="font-bold text-slate-900 dark:text-white">{user.name}</div>
                                                <div className="text-xs text-slate-500">{user.username}</div>
                                            </td>
                                            <td className="p-4 text-slate-600 dark:text-slate-300">{user.position || '-'}</td>
                                            <td className="p-4">
                                                {user.department ? (
                                                    <span className="bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded text-xs font-medium text-slate-600 dark:text-slate-300">
                                                        {user.department}
                                                    </span>
                                                ) : <span className="text-slate-400 italic">Unassigned</span>}
                                            </td>
                                            <td className="p-4 text-slate-500 dark:text-slate-400">
                                                {user.joinDate ? new Date(user.joinDate).toLocaleDateString() : '-'}
                                            </td>
                                            <td className="p-4">
                                                <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                                                    user.status === 'Terminated' ? 'bg-red-100 text-red-700 dark:bg-red-900/20 dark:text-red-400' :
                                                    user.status === 'On Leave' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400' :
                                                    'bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-400'
                                                }`}>
                                                    {user.status || 'Active'}
                                                </span>
                                            </td>
                                            <td className="p-4 text-right">
                                                <button onClick={(e) => { e.stopPropagation(); handleViewProfile(user); }} className="text-indigo-600 hover:underline text-xs">View Profile</button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {activeTab === 'Payroll' && (
                    <div className="space-y-6">
                        {/* Payroll Controls */}
                        <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <div className="flex items-center gap-3">
                                <label className="text-sm font-bold text-slate-700 dark:text-slate-300">Period:</label>
                                <input 
                                    type="month" 
                                    value={payrollPeriod} 
                                    onChange={(e) => setPayrollPeriod(e.target.value)} 
                                    className="input-field py-1.5" 
                                />
                            </div>
                            
                            <div className="flex items-center gap-4 text-sm">
                                <div>
                                    <span className="text-slate-500 block text-xs uppercase font-bold">Total Payout</span>
                                    <span className="text-lg font-bold text-indigo-600 dark:text-indigo-400">{appSettings.financials.currencySymbol}{payrollTotals.totalNet.toLocaleString()}</span>
                                </div>
                                <div className="h-8 w-px bg-slate-200 dark:bg-slate-700"></div>
                                <div>
                                    <span className="text-slate-500 block text-xs uppercase font-bold">Pending</span>
                                    <span className="text-lg font-bold text-amber-500">{payrollTotals.pendingCount} Staff</span>
                                </div>
                            </div>

                            <button onClick={markAllPaid} disabled={payrollTotals.pendingCount === 0} className="btn btn-success btn-sm">
                                Mark All Paid
                            </button>
                        </div>

                        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                            <Table 
                                size="small"
                                dataSource={calculatedPayroll}
                                columns={[{
                                    title: 'Employee',
                                    dataIndex: ['user', 'name'],
                                    key: 'employee',
                                    width: 200,
                                    render: (_, record) => (
                                        <div>
                                            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                                {record.user.name}
                                                {record.isProbation && <Tag color="orange" className="text-[10px] m-0">Probation</Tag>}
                                            </div>
                                            <div className="text-xs text-slate-500 dark:text-slate-400 capitalize">{record.user.role.replace('-', ' ')}</div>
                                        </div>
                                    ),
                                }, {
                                    title: 'Base Salary',
                                    dataIndex: 'baseSalary',
                                    key: 'baseSalary',
                                    width: 100,
                                    align: 'right',
                                    render: (salary) => (
                                        <span className="font-mono text-slate-500">
                                            {appSettings.financials.currencySymbol}{salary.toLocaleString()}
                                        </span>
                                    ),
                                }, {
                                    title: 'Bonus',
                                    key: 'bonus',
                                    width: 80,
                                    align: 'center',
                                    render: (_, record) => (
                                        <InputNumber
                                            min={0}
                                            className="w-16 text-center"
                                            value={record.bonus || 0}
                                            placeholder="0"
                                            onChange={(value) => updatePayrollEntry(record.user.id, 'bonus', value || 0)}
                                            controls={false}
                                        />
                                    ),
                                }, {
                                    title: 'Leave Days',
                                    key: 'leaveDays',
                                    width: 80,
                                    align: 'center',
                                    render: (_, record) => (
                                        <div className="flex flex-col items-center">
                                            <InputNumber
                                                min={0}
                                                max={31}
                                                className="w-14 text-center"
                                                value={record.leaveDays || 0}
                                                placeholder="0"
                                                onChange={(value) => updatePayrollEntry(record.user.id, 'leaveDays', value || 0)}
                                                controls={false}
                                            />
                                            {record.leaveDeduction > 0 && <span className="text-[10px] text-red-500 mt-1">-{record.leaveDeduction}</span>}
                                        </div>
                                    ),
                                }, {
                                    title: 'Probation',
                                    key: 'probation',
                                    width: 80,
                                    align: 'center',
                                    render: (_, record) => (
                                        <span className="text-xs text-red-500 font-medium">
                                            {record.probationDeduction > 0 ? `-${record.probationDeduction}` : '-'}
                                        </span>
                                    ),
                                }, {
                                    title: 'Other Ded.',
                                    key: 'otherDeduction',
                                    width: 80,
                                    align: 'center',
                                    render: (_, record) => (
                                        <InputNumber
                                            min={0}
                                            className="w-16 text-center"
                                            value={record.otherDeduction || 0}
                                            placeholder="0"
                                            onChange={(value) => updatePayrollEntry(record.user.id, 'otherDeduction', value || 0)}
                                            controls={false}
                                        />
                                    ),
                                }, {
                                    title: 'Tax',
                                    key: 'tax',
                                    width: 80,
                                    align: 'center',
                                    render: (_, record) => (
                                        <InputNumber
                                            min={0}
                                            className="w-16 text-center"
                                            value={record.tax || 0}
                                            placeholder="0"
                                            onChange={(value) => updatePayrollEntry(record.user.id, 'tax', value || 0)}
                                            controls={false}
                                        />
                                    ),
                                }, {
                                    title: 'Net Pay',
                                    key: 'netPay',
                                    width: 120,
                                    align: 'right',
                                    render: (_, record) => (
                                        <span className="font-bold text-slate-900 dark:text-white font-mono">
                                            {appSettings.financials.currencySymbol}{record.netPay.toLocaleString()}
                                        </span>
                                    ),
                                }, {
                                    title: 'Status',
                                    key: 'status',
                                    width: 100,
                                    align: 'center',
                                    render: (_, record) => (
                                        <select 
                                            value={record.status}
                                            onChange={(e) => updatePayrollEntry(record.user.id, 'status', e.target.value as 'Pending' | 'Paid')}
                                            className={`text-xs font-bold px-2 py-1 rounded-full border-none focus:ring-0 cursor-pointer ${
                                                record.status === 'Paid' 
                                                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' 
                                                : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                                            }`}
                                        >
                                            <option value="Pending">Pending</option>
                                            <option value="Paid">Paid</option>
                                        </select>
                                    ),
                                }, {
                                    title: 'Action',
                                    key: 'action',
                                    align: 'center',
                                    render: (_, record) => (
                                        <Button 
                                            size="small" 
                                            onClick={() => openPayslip(record)}
                                            className="text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300 text-xs font-medium"
                                        >
                                            Payslip
                                        </Button>
                                    ),
                                }]}
                                rowKey={(record) => record.user.id}
                                pagination={{ pageSize: 10, showSizeChanger: true }}
                            />
                        </div>
                    </div>
                )}

                {activeTab === 'PayrollManagement' && (
                    <PayrollManagement store={store} />
                )}
                
                {activeTab === 'Analytics' && (
                    <WorkforceAnalytics store={store} />
                )}
            </div>

            {isModalOpen && (
                <UserFormModal
                    user={selectedUser}
                    onClose={() => setIsModalOpen(false)}
                    onSave={(data) => {
                        if (selectedUser) updateUser({ ...selectedUser, ...data });
                        setIsModalOpen(false);
                    }}
                    currentUser={currentUser}
                    branches={branches}
                    initialReadOnly={false} 
                />
            )}

            {/* Payslip Modal */}
            {viewingPayslip && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex justify-center items-center p-4">
                    <div id="payslip-modal" className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                        
                        {/* Print Styles */}
                        <style>{`
                            @media print {
                                body * {
                                    visibility: hidden;
                                }
                                #payslip-modal {
                                    visibility: visible !important;
                                    position: fixed !important;
                                    left: 0 !important;
                                    top: 0 !important;
                                    width: 210mm !important;
                                    height: 297mm !important;
                                    margin: 0 !important;
                                    padding: 15mm !important;
                                    background: white !important;
                                    color: black !important;
                                    box-shadow: none !important;
                                    z-index: 99999 !important;
                                    overflow: visible !important;
                                    font-family: ui-sans-serif, system-ui, sans-serif !important;
                                }
                                #payslip-modal * {
                                    visibility: visible !important;
                                    color: black !important;
                                }
                                .print\\:hidden {
                                    display: none !important;
                                }
                                .print\\:flex {
                                    display: flex !important;
                                }
                                .print\\:block {
                                    display: block !important;
                                }
                                .print\\:bg-transparent {
                                    background: transparent !important;
                                }
                                .print\\:border-slate-300 {
                                    border-color: #cbd5e1 !important;
                                }
                                /* Hide scrollbars */
                                ::-webkit-scrollbar { display: none; }
                            }
                        `}</style>

                        <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex justify-between items-center print:hidden">
                            <h3 className="font-bold text-lg">Payslip Preview</h3>
                            <button onClick={() => setViewingPayslip(null)} className="text-slate-400 hover:text-slate-600">&times;</button>
                        </div>
                        
                        <div className="p-8 space-y-6 overflow-y-auto">
                            {/* Printable Header */}
                            <div className="hidden print:block border-b-2 border-black pb-6 mb-6">
                                <div className="flex justify-between items-start">
                                    <div className="flex gap-4">
                                        {store.companyInfo.logo && <img src={store.companyInfo.logo} className="h-16 w-16 object-contain" />}
                                        <div>
                                            <h1 className="text-2xl font-bold uppercase tracking-wide">{store.companyInfo.name}</h1>
                                            <p className="text-sm">{store.companyInfo.address}</p>
                                            <p className="text-sm">{store.companyInfo.phone} | {store.companyInfo.email}</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <h2 className="text-3xl font-bold uppercase tracking-widest text-gray-300">Payslip</h2>
                                        <p className="font-bold mt-2">Period: {viewingPayslip.period}</p>
                                    </div>
                                </div>
                            </div>

                            {/* Employee Info Grid */}
                            <div className="grid grid-cols-2 gap-4 text-sm border border-slate-200 dark:border-slate-700 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/30 print:bg-transparent print:border-gray-300">
                                <div>
                                    <p className="text-slate-500 uppercase text-xs font-bold mb-1">Employee</p>
                                    <p className="font-bold text-lg text-slate-900 dark:text-white">{viewingPayslip.user.name}</p>
                                    <p className="text-slate-600 dark:text-slate-300">{viewingPayslip.user.position || viewingPayslip.user.role}</p>
                                    {viewingPayslip.breakdown.isProbation && <span className="inline-block mt-1 bg-amber-100 text-amber-800 text-[10px] px-2 py-0.5 rounded font-bold uppercase">Probation</span>}
                                </div>
                                <div className="text-right">
                                    <p className="text-slate-500 uppercase text-xs font-bold mb-1">Employment Details</p>
                                    <p>ID: <span className="font-mono">{viewingPayslip.user.id}</span></p>
                                    <p>Dept: {viewingPayslip.user.department || '-'}</p>
                                    <p>Joined: {viewingPayslip.user.joinDate ? new Date(viewingPayslip.user.joinDate).toLocaleDateString() : '-'}</p>
                                </div>
                            </div>
                            
                            {/* Earnings & Deductions Tables */}
                            <div className="grid grid-cols-2 gap-8 print:gap-4">
                                {/* Earnings */}
                                <div>
                                    <h3 className="font-bold border-b border-slate-200 dark:border-slate-700 pb-2 mb-3 uppercase text-xs tracking-wider text-slate-500">Earnings</h3>
                                    <div className="space-y-3 text-sm">
                                        <div className="flex justify-between">
                                            <span className="text-slate-600 dark:text-slate-400">Base Salary</span>
                                            <span className="font-mono font-medium">{formatCurrency(viewingPayslip.breakdown.baseSalary)}</span>
                                        </div>
                                        {viewingPayslip.breakdown.bonus > 0 && (
                                            <div className="flex justify-between text-green-600 dark:text-green-400">
                                                <span>Bonus / Commission</span>
                                                <span className="font-mono font-medium">+{formatCurrency(viewingPayslip.breakdown.bonus)}</span>
                                            </div>
                                        )}
                                        {/* Filler for alignment if no bonus */}
                                        {viewingPayslip.breakdown.bonus === 0 && <div className="h-5"></div>}
                                    </div>
                                    <div className="mt-6 pt-3 border-t border-slate-200 dark:border-slate-700 flex justify-between font-bold text-slate-900 dark:text-white">
                                        <span>Total Earnings</span>
                                        <span>{formatCurrency(viewingPayslip.breakdown.baseSalary + viewingPayslip.breakdown.bonus)}</span>
                                    </div>
                                </div>

                                {/* Deductions */}
                                <div>
                                    <h3 className="font-bold border-b border-slate-200 dark:border-slate-700 pb-2 mb-3 uppercase text-xs tracking-wider text-slate-500">Deductions</h3>
                                    <div className="space-y-3 text-sm">
                                        {viewingPayslip.breakdown.leaveDeduction > 0 ? (
                                            <div className="flex justify-between text-red-500">
                                                <span>Unpaid Leave ({viewingPayslip.breakdown.leaveDays} days)</span>
                                                <span className="font-mono font-medium">-{formatCurrency(viewingPayslip.breakdown.leaveDeduction)}</span>
                                            </div>
                                        ) : <div className="flex justify-between text-slate-400"><span>Unpaid Leave</span><span>-</span></div>}

                                        {viewingPayslip.breakdown.probationDeduction > 0 ? (
                                            <div className="flex justify-between text-red-500">
                                                <span>Probation Deduction</span>
                                                <span className="font-mono font-medium">-{formatCurrency(viewingPayslip.breakdown.probationDeduction)}</span>
                                            </div>
                                        ) : null}

                                        {viewingPayslip.breakdown.otherDeduction > 0 ? (
                                            <div className="flex justify-between text-red-500">
                                                <span>Other Deductions</span>
                                                <span className="font-mono font-medium">-{formatCurrency(viewingPayslip.breakdown.otherDeduction)}</span>
                                            </div>
                                        ) : null}

                                        {viewingPayslip.breakdown.tax > 0 ? (
                                            <div className="flex justify-between text-slate-500">
                                                <span>Tax</span>
                                                <span className="font-mono font-medium">-{formatCurrency(viewingPayslip.breakdown.tax)}</span>
                                            </div>
                                        ) : null}
                                        
                                        {/* Spacer for empty deductions to keep visual balance if needed, or collapse */}
                                        {(viewingPayslip.breakdown.leaveDeduction + viewingPayslip.breakdown.probationDeduction + viewingPayslip.breakdown.otherDeduction + viewingPayslip.breakdown.tax) === 0 && (
                                            <div className="text-slate-400 italic">None</div>
                                        )}
                                    </div>
                                    <div className="mt-6 pt-3 border-t border-slate-200 dark:border-slate-700 flex justify-between font-bold text-slate-900 dark:text-white">
                                        <span>Total Deductions</span>
                                        <span>-{formatCurrency(viewingPayslip.breakdown.leaveDeduction + viewingPayslip.breakdown.probationDeduction + viewingPayslip.breakdown.otherDeduction + viewingPayslip.breakdown.tax)}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Net Pay */}
                            <div className="bg-slate-100 dark:bg-slate-800 print:bg-gray-100 p-6 rounded-xl flex justify-between items-center mt-6 border border-slate-200 dark:border-slate-700 print:border-gray-300">
                                <div>
                                    <p className="text-xs uppercase font-bold text-slate-500 mb-1">Net Pay Distribution</p>
                                    <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                                        {viewingPayslip.user.bankAccount ? `Bank Transfer: ${viewingPayslip.user.bankAccount}` : 'Method: Cash / Cheque'}
                                    </p>
                                    <p className="text-xs text-slate-500 mt-1">Status: <span className="font-bold uppercase">{viewingPayslip.status}</span></p>
                                </div>
                                <div className="text-4xl font-bold text-indigo-600 dark:text-indigo-400 print:text-black">
                                    {formatCurrency(viewingPayslip.breakdown.netPay)}
                                </div>
                            </div>
                            
                            {viewingPayslip.note && (
                                <div className="text-sm text-slate-500 italic mt-4 bg-yellow-50 dark:bg-yellow-900/10 p-3 rounded border border-yellow-100 dark:border-yellow-900/20 print:bg-transparent print:border-none">
                                    Note: {viewingPayslip.note}
                                </div>
                            )}

                            {/* Signatures */}
                            <div className="hidden print:flex justify-between mt-16 pt-8 pb-4">
                                <div className="text-center">
                                    <div className="w-48 border-b border-black mb-2"></div>
                                    <p className="text-xs uppercase font-bold">Authorized Signature</p>
                                    <p className="text-[10px] text-slate-500">{store.companyInfo.name}</p>
                                </div>
                                <div className="text-center">
                                    <div className="w-48 border-b border-black mb-2"></div>
                                    <p className="text-xs uppercase font-bold">Employee Signature</p>
                                    <p className="text-[10px] text-slate-500">I acknowledge receipt of this payment</p>
                                </div>
                            </div>
                            
                            <div className="hidden print:block mt-8 pt-4 border-t border-gray-200 text-center text-[10px] text-gray-400">
                                <p>Generated by {store.companyInfo.name} ERP on {new Date().toLocaleDateString()} {new Date().toLocaleTimeString()}</p>
                            </div>
                        </div>
                        <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3 print:hidden">
                            <button onClick={() => setViewingPayslip(null)} className="btn btn-secondary">Close</button>
                            <button onClick={() => window.print()} className="btn btn-primary">Print Payslip</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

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

const CheckCircleIcon = ({className}: {className?: string}) => <Icon name="check-circle" className={className} />;
const CurrencyDollarIcon = ({className}: {className?: string}) => <Icon name="currency-dollar" className={className} />;
const ChartBarIcon = ({className}: {className?: string}) => <Icon name="chart-bar" className={className} />;

// Workforce Analytics Component
const WorkforceAnalytics: React.FC<{ store: AppStore }> = ({ store }) => {
  const { users, timeEntries, leaveRequests, performanceEvaluations, userTrainings, skillAssessments } = store;
  
  const [activeTab, setActiveTab] = useState<'overview' | 'attendance' | 'performance' | 'training' | 'skills'>('overview');
  
  const analyticsTabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'attendance', label: 'Attendance' },
    { id: 'performance', label: 'Performance' },
    { id: 'training', label: 'Training' },
    { id: 'skills', label: 'Skills' }
  ];
  
  // Overview Analytics
  const overviewStats = useMemo(() => {
    const totalEmployees = users ? users.length : 0;
    const activeEmployees = users ? users.filter(u => u.status === 'Active' || !u.status).length : 0;
    
    // Attendance stats
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const presentToday = timeEntries ? timeEntries.filter(entry => {
      const entryDate = new Date(entry.date);
      entryDate.setHours(0, 0, 0, 0);
      return entryDate.getTime() === today.getTime() && entry.clockOut;
    }).length : 0;
    
    // Leave stats
    const pendingLeaves = leaveRequests ? leaveRequests.filter(req => req.status === 'pending').length : 0;
    
    // Training completion
    const totalTrainings = userTrainings ? userTrainings.length : 0;
    const completedTrainings = userTrainings ? userTrainings.filter(t => t.status === 'completed').length : 0;
    const trainingCompletionRate = totalTrainings > 0 ? Math.round((completedTrainings / totalTrainings) * 100) : 0;
    
    return {
      totalEmployees,
      activeEmployees,
      presentToday,
      pendingLeaves,
      trainingCompletionRate,
      completedTrainings,
      totalTrainings
    };
  }, [users, timeEntries, leaveRequests, userTrainings]);
  
  // Department distribution data
  const departmentData = useMemo(() => {
    const deptCounts: Record<string, number> = {};
    (users || []).forEach(user => {
      const dept = user.department || 'Unassigned';
      deptCounts[dept] = (deptCounts[dept] || 0) + 1;
    });
    
    return Object.entries(deptCounts).map(([name, value]) => ({
      name,
      value
    }));
  }, [users]);
  
  // Attendance analytics
  const attendanceData = useMemo(() => {
    // Get attendance data for the last 7 days
    const data = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      
      const dayOfWeek = date.toLocaleDateString('en-US', { weekday: 'short' });
      
      const presentCount = (timeEntries || []).filter(entry => {
        const entryDate = new Date(entry.date);
        entryDate.setHours(0, 0, 0, 0);
        return entryDate.getTime() === date.getTime() && entry.clockOut;
      }).length;
      
      data.push({
        date: dayOfWeek,
        present: presentCount,
        absent: (users || []).length - presentCount
      });
    }
    
    return data;
  }, [timeEntries, users]);
  
  // Performance analytics
  const performanceData = useMemo(() => {
    // Average performance ratings by department
    const deptRatings: Record<string, { total: number, count: number }> = {};
    
    (performanceEvaluations || []).forEach(evalItem => {
      const user = users.find(u => u.id === evalItem.userId);
      if (!user) return;
      
      const dept = user.department || 'Unassigned';
      if (!deptRatings[dept]) {
        deptRatings[dept] = { total: 0, count: 0 };
      }
      
      deptRatings[dept].total += evalItem.overallRating;
      deptRatings[dept].count += 1;
    });
    
    return Object.entries(deptRatings).map(([dept, data]) => ({
      department: dept,
      avgRating: data.count > 0 ? parseFloat((data.total / data.count).toFixed(2)) : 0
    })).sort((a, b) => b.avgRating - a.avgRating);
  }, [performanceEvaluations, users]);
  
  // Training analytics
  const trainingData = useMemo(() => {
    // Training completion by category
    const categoryStats: Record<string, { assigned: number, completed: number }> = {};
    
    (userTrainings || []).forEach(training => {
      const course = store.trainingCourses.find(c => c.id === training.courseId);
      if (!course) return;
      
      const category = course.category || 'Uncategorized';
      if (!categoryStats[category]) {
        categoryStats[category] = { assigned: 0, completed: 0 };
      }
      
      categoryStats[category].assigned += 1;
      if (training.status === 'completed') {
        categoryStats[category].completed += 1;
      }
    });
    
    return Object.entries(categoryStats).map(([category, stats]) => ({
      category,
      assigned: stats.assigned,
      completed: stats.completed,
      completionRate: stats.assigned > 0 ? Math.round((stats.completed / stats.assigned) * 100) : 0
    }));
  }, [userTrainings, store.trainingCourses]);
  
  // Skills analytics
  const skillsData = useMemo(() => {
    // Average skill scores by skill category
    const skillScores: Record<string, { total: number, count: number }> = {};
    
    (skillAssessments || []).forEach(assessment => {
      const skill = store.skills.find(s => s.id === assessment.skillId);
      if (!skill) return;
      
      const category = skill.category || 'Uncategorized';
      if (!skillScores[category]) {
        skillScores[category] = { total: 0, count: 0 };
      }
      
      skillScores[category].total += assessment.score;
      skillScores[category].count += 1;
    });
    
    return Object.entries(skillScores).map(([category, data]) => ({
      subject: category,
      A: data.count > 0 ? parseFloat((data.total / data.count).toFixed(2)) : 0,
      fullMark: 100
    }));
  }, [skillAssessments, store.skills]);
  
  // Colors for charts
  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82CA9D'];
  
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Workforce Analytics</h2>
        <CompactTabs 
          tabs={analyticsTabs}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          className="rounded-lg border border-slate-200 dark:border-slate-700"
        />
      </div>
      
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <StatCard 
              title="Total Employees" 
              value={overviewStats.totalEmployees} 
              icon={
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              } 
              color="bg-blue-50 dark:bg-blue-900/20" 
            />
            <StatCard 
              title="Present Today" 
              value={overviewStats.presentToday} 
              icon={
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              } 
              color="bg-green-50 dark:bg-green-900/20" 
            />
            <StatCard 
              title="Training Completion" 
              value={`${overviewStats.trainingCompletionRate}%`} 
              icon={
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
              } 
              color="bg-indigo-50 dark:bg-indigo-900/20" 
            />
            <StatCard 
              title="Pending Leaves" 
              value={overviewStats.pendingLeaves} 
              icon={
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              } 
              color="bg-amber-50 dark:bg-amber-900/20" 
            />
          </div>
          
          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Department Distribution</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height={288}>
                  <PieChart>
                    <Pie
                      data={departmentData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    >
                      {departmentData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
            
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Performance Overview</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height={288}>
                  <BarChart data={performanceData} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} />
                    <XAxis type="number" hide />
                    <YAxis dataKey="department" type="category" width={100} tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{fill: 'transparent'}} contentStyle={{ borderRadius: '8px', border: 'none', backgroundColor: '#1e293b', color: '#fff' }} />
                    <Bar dataKey="avgRating" fill="#6366f1" radius={[0, 4, 4, 0]} barSize={24}>
                      {performanceData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {activeTab === 'attendance' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Weekly Attendance Trend</h3>
            <div className="h-80">
              <ResponsiveContainer width="100%" height={288}>
                <BarChart data={attendanceData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="present" name="Present" fill="#10B981" />
                  <Bar dataKey="absent" name="Absent" fill="#EF4444" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Leave Requests</h3>
              <div className="space-y-4">
                {(leaveRequests || []).slice(0, 5).map(request => {
                  const user = users.find(u => u.id === request.userId);
                  return (
                    <div key={request.id} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700/30 rounded-lg">
                      <div>
                        <div className="font-medium text-slate-900 dark:text-white">{user?.name || 'Unknown User'}</div>
                        <div className="text-sm text-slate-500 dark:text-slate-400">
                          {new Date(request.startDate).toLocaleDateString()} - {new Date(request.endDate).toLocaleDateString()}
                        </div>
                      </div>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        request.status === 'approved' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' :
                        request.status === 'pending' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400' :
                        request.status === 'rejected' ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400' :
                        'bg-slate-100 text-slate-800 dark:bg-slate-900/30 dark:text-slate-400'
                      }`}>
                        {request.status.charAt(0).toUpperCase() + request.status.slice(1)}
                      </span>
                    </div>
                  );
                })}
                {(leaveRequests || []).length === 0 && (
                  <div className="text-center py-8 text-slate-500 dark:text-slate-400">
                    No recent leave requests
                  </div>
                )}
              </div>
            </div>
            
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Late Arrivals</h3>
              <div className="space-y-4">
                {(timeEntries || []).filter(entry => entry.clockIn.getHours() >= 9).slice(0, 5).map(entry => {
                  const user = users.find(u => u.id === entry.userId);
                  return (
                    <div key={entry.id} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700/30 rounded-lg">
                      <div>
                        <div className="font-medium text-slate-900 dark:text-white">{user?.name || 'Unknown User'}</div>
                        <div className="text-sm text-slate-500 dark:text-slate-400">
                          {new Date(entry.date).toLocaleDateString()} - Clock in: {new Date(entry.clockIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {(timeEntries || []).filter(entry => entry.clockIn.getHours() >= 9).length === 0 && (
                  <div className="text-center py-8 text-slate-500 dark:text-slate-400">
                    No late arrivals this week
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      
      {activeTab === 'performance' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Performance Ratings by Department</h3>
            <div className="h-80">
              <ResponsiveContainer width="100%" height={288}>
                <BarChart data={performanceData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="department" />
                  <YAxis domain={[0, 5]} />
                  <Tooltip />
                  <Bar dataKey="avgRating" name="Average Rating" fill="#8B5CF6" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Top Performers</h3>
              <div className="text-center py-8">
                <div className="text-slate-400 mb-2">🏆</div>
                <h4 className="text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">No Performance Data</h4>
                <p className="text-xs text-slate-500 dark:text-slate-500">
                  Connect performance tracking to enable top performer metrics.
                </p>
              </div>
            </div>
            
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Performance Distribution</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height={288}>
                  <PieChart>
                    <Pie
                      data={[
                        { name: 'Excellent (4.5-5)', value: (performanceEvaluations || []).filter(e => e.overallRating >= 4.5).length },
                        { name: 'Good (3.5-4.4)', value: (performanceEvaluations || []).filter(e => e.overallRating >= 3.5 && e.overallRating < 4.5).length },
                        { name: 'Average (2.5-3.4)', value: (performanceEvaluations || []).filter(e => e.overallRating >= 2.5 && e.overallRating < 3.5).length },
                        { name: 'Below Average (<2.5)', value: (performanceEvaluations || []).filter(e => e.overallRating < 2.5).length }
                      ]}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      fill="#8884d8"
                      paddingAngle={5}
                      dataKey="value"
                      label
                    >
                      {[
                        { name: 'Excellent (4.5-5)', value: (performanceEvaluations || []).filter(e => e.overallRating >= 4.5).length },
                        { name: 'Good (3.5-4.4)', value: (performanceEvaluations || []).filter(e => e.overallRating >= 3.5 && e.overallRating < 4.5).length },
                        { name: 'Average (2.5-3.4)', value: (performanceEvaluations || []).filter(e => e.overallRating >= 2.5 && e.overallRating < 3.5).length },
                        { name: 'Below Average (<2.5)', value: (performanceEvaluations || []).filter(e => e.overallRating < 2.5).length }
                      ].map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {activeTab === 'training' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <StatCard 
              title="Total Trainings" 
              value={overviewStats.totalTrainings} 
              icon={
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
              } 
              color="bg-blue-50 dark:bg-blue-900/20" 
            />
            <StatCard 
              title="Completed" 
              value={overviewStats.completedTrainings} 
              icon={
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              } 
              color="bg-green-50 dark:bg-green-900/20" 
            />
            <StatCard 
              title="Completion Rate" 
              value={`${overviewStats.trainingCompletionRate}%`} 
              icon={
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              } 
              color="bg-indigo-50 dark:bg-indigo-900/20" 
            />
          </div>
          
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Training Completion by Category</h3>
            <div className="h-80">
              <ResponsiveContainer width="100%" height={288}>
                <BarChart data={trainingData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="category" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="assigned" name="Assigned" fill="#94A3B8" />
                  <Bar dataKey="completed" name="Completed" fill="#10B981" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Recent Training Activities</h3>
            <div className="space-y-4">
              {(userTrainings || []).slice(0, 5).map(training => {
                const user = users.find(u => u.id === training.userId);
                const course = store.trainingCourses.find(c => c.id === training.courseId);
                return (
                  <div key={training.id} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700/30 rounded-lg">
                    <div>
                      <div className="font-medium text-slate-900 dark:text-white">{user?.name || 'Unknown User'}</div>
                      <div className="text-sm text-slate-500 dark:text-slate-400">
                        {course?.title || 'Unknown Course'} - {training.status.charAt(0).toUpperCase() + training.status.slice(1)}
                      </div>
                    </div>
                    <div className="text-sm text-slate-500 dark:text-slate-400">
                      {training.assignedDate.toLocaleDateString()}
                    </div>
                  </div>
                );
              })}
              {(userTrainings || []).length === 0 && (
                <div className="text-center py-8 text-slate-500 dark:text-slate-400">
                  No training activities recorded
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      
      {activeTab === 'skills' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Skill Proficiency Radar</h3>
            <div className="h-80">
              <ResponsiveContainer width="100%" height={288}>
                <RadarChart cx="50%" cy="50%" outerRadius="80%" data={skillsData}>
                  <PolarGrid />
                  <PolarAngleAxis dataKey="subject" />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} />
                  <Radar name="Skill Score" dataKey="A" stroke="#8884d8" fill="#8884d8" fillOpacity={0.6} />
                  <Tooltip />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Top Skill Assessments</h3>
              <div className="space-y-4">
                {(skillAssessments || [])
                  .sort((a, b) => b.score - a.score)
                  .slice(0, 5)
                  .map(assessment => {
                    const user = users.find(u => u.id === assessment.userId);
                    const skill = store.skills.find(s => s.id === assessment.skillId);
                    return (
                      <div key={assessment.id} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700/30 rounded-lg">
                        <div>
                          <div className="font-medium text-slate-900 dark:text-white">{user?.name || 'Unknown User'}</div>
                          <div className="text-sm text-slate-500 dark:text-slate-400">
                            {skill?.name || 'Unknown Skill'} - {skill?.category || 'Uncategorized'}
                          </div>
                        </div>
                        <div className="flex items-center">
                          <span className="text-lg font-bold text-slate-900 dark:text-white mr-2">{assessment.score}</span>
                          <div className="w-24 bg-slate-200 rounded-full h-2 dark:bg-slate-700">
                            <div 
                              className="bg-indigo-600 h-2 rounded-full" 
                              style={{ width: `${assessment.score}%` }}
                            ></div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                {(skillAssessments || []).length === 0 && (
                  <div className="text-center py-8 text-slate-500 dark:text-slate-400">
                    No skill assessments recorded
                  </div>
                )}
              </div>
            </div>
            
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Skills by Category</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height={288}>
                  <PieChart>
                    <Pie
                      data={skillsData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="A"
                      nameKey="subject"
                      label={({ subject, percent }) => `${subject} ${(percent * 100).toFixed(0)}%`}
                    >
                      {skillsData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => [`${value}%`, 'Average Score']} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HRM;
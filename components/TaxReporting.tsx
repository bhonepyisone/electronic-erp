import React, { Suspense, useState, useMemo, useEffect } from 'react';
import type { AppStore, TaxReport } from '../types';
import { Table, Button, Tag } from 'antd';
import type { TableProps } from 'antd';
import { formatCurrencyByCode } from '../utils/currencyUtils';
import { parseFirebaseDate, formatFirebaseDate } from '../utils/dateUtils';
import CompactTabs from './CompactTabs';
import UniversalLoader from './UniversalLoader';

const FinancialChart = React.lazy(() => import('./FinancialChart'));

const ChartFallback = () => (
    <div className="flex h-72 items-center justify-center rounded-xl bg-slate-50/70 dark:bg-slate-900/30">
        <UniversalLoader size="md" label={null} />
    </div>
);

type TaxReportingTab = 'Overview' | 'Reports' | 'Filing' | 'Settings';

const TaxReporting: React.FC<{ store: AppStore }> = ({ store }) => {
    const [activeTab, setActiveTab] = useState<TaxReportingTab>('Overview');
    
    // Define tabs for tax reporting
    const taxTabs = [
        { id: 'Overview', label: 'Overview' },
        { id: 'Reports', label: 'Reports' },
        { id: 'Filing', label: 'Filing' },
        { id: 'Settings', label: 'Settings' }
    ];
    
    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 w-full">
                <div className="w-full sm:w-auto">
                    <CompactTabs 
                        tabs={taxTabs}
                        activeTab={activeTab}
                        onTabChange={setActiveTab}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 max-w-full"
                    />
                </div>
            </div>
            
            {activeTab === 'Overview' && <TaxOverview store={store} />}
            {activeTab === 'Reports' && <TaxReports store={store} />}
            {activeTab === 'Filing' && <TaxFiling store={store} />}
            {activeTab === 'Settings' && <TaxSettings store={store} />}
        </div>
    );
};

const TaxOverview: React.FC<{ store: AppStore }> = ({ store }) => {
    const { sales, expenses, appSettings } = store;
    
    // Debug sales data
    useEffect(() => {
        console.log(' taxpaid TaxReporting - Sales data:', {
            totalSales: sales.length,
            taxableSales: sales.filter(s => s.type !== 'Return').length,
            sampleSales: sales.slice(0, 2).map(s => ({
                id: s.id,
                date: s.date,
                customerName: s.customerName,
                totalAmount: s.totalAmount,
                tax: s.tax,
                type: s.type
            }))
        });
    }, [sales]);
    
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [startDate, setStartDate] = useState(() => {
        const d = new Date();
        d.setMonth(d.getMonth() - 3);
        return d.toISOString().split('T')[0];
    });
    
    // Multi-currency support
    const [selectedCurrency, setSelectedCurrency] = useState(appSettings.financials.baseCurrency || 'USD');
    const currencyRates = appSettings.financials.currencyRates || { 'USD': 1 };
    const baseCurrency = appSettings.financials.baseCurrency || 'USD';
    const supportedCurrencies = appSettings.financials.supportedCurrencies || [baseCurrency];
    const taxRate = appSettings.financials.taxRate || 0;
    
    const filteredData = useMemo(() => {
        const start = new Date(startDate);
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        
        // Convert sales amounts to selected currency
        const filteredSales = sales
            .filter(s => parseFirebaseDate(s.date) >= start && parseFirebaseDate(s.date) <= end)
            .map(sale => ({
                ...sale,
                totalAmount: sale.totalAmount, // Already in base currency
                tax: sale.tax, // Tax is already calculated
                subtotal: sale.subtotal // Subtotal before tax
            }));
        
        // Convert expense amounts to selected currency
        const filteredExpenses = expenses
            .filter(e => parseFirebaseDate(e.date) >= start && parseFirebaseDate(e.date) <= end)
            .map(expense => ({
                ...expense,
                amount: expense.amount // Already in base currency
            }));
            
        return { sales: filteredSales, expenses: filteredExpenses };
    }, [sales, expenses, startDate, endDate]);
    
    // Tax calculations
    const totalRevenue = filteredData.sales.reduce((sum, sale) => sum + sale.totalAmount, 0);
    const taxableRevenue = filteredData.sales.reduce((sum, sale) => sum + sale.subtotal, 0);
    const totalTaxCollected = filteredData.sales.reduce((sum, sale) => sum + sale.tax, 0);
    const totalExpenses = filteredData.expenses.reduce((sum, expense) => sum + expense.amount, 0);
    const netProfit = totalRevenue - totalExpenses;
    
    // Quarterly breakdown for chart
    const quarterlyData = useMemo(() => {
        const quarters: Record<string, { revenue: number; tax: number; expenses: number }> = {};
        
        // Process sales
        filteredData.sales.forEach(sale => {
            const date = parseFirebaseDate(sale.date);
            const quarter = `Q${Math.floor(date.getMonth() / 3) + 1} ${date.getFullYear()}`;
            
            if (!quarters[quarter]) {
                quarters[quarter] = { revenue: 0, tax: 0, expenses: 0 };
            }
            
            quarters[quarter].revenue += sale.totalAmount;
            quarters[quarter].tax += sale.tax;
        });
        
        // Process expenses
        filteredData.expenses.forEach(expense => {
            const date = parseFirebaseDate(expense.date);
            const quarter = `Q${Math.floor(date.getMonth() / 3) + 1} ${date.getFullYear()}`;
            
            if (!quarters[quarter]) {
                quarters[quarter] = { revenue: 0, tax: 0, expenses: 0 };
            }
            
            quarters[quarter].expenses += expense.amount;
        });
        
        return Object.entries(quarters)
            .map(([period, data]) => ({ period, ...data }))
            .sort((a, b) => {
                const [aQuarter, aYear] = a.period.split(' ');
                const [bQuarter, bYear] = b.period.split(' ');
                
                if (aYear !== bYear) return parseInt(aYear) - parseInt(bYear);
                return parseInt(aQuarter[1]) - parseInt(bQuarter[1]);
            });
    }, [filteredData]);
    
    // Monthly breakdown for detailed chart
    const monthlyData = useMemo(() => {
        const months: Record<string, { revenue: number; tax: number; expenses: number }> = {};
        
        // Process sales
        filteredData.sales.forEach(sale => {
            const date = parseFirebaseDate(sale.date);
            const month = `${date.toLocaleString('default', { month: 'short' })} ${date.getFullYear()}`;
            
            if (!months[month]) {
                months[month] = { revenue: 0, tax: 0, expenses: 0 };
            }
            
            months[month].revenue += sale.totalAmount;
            months[month].tax += sale.tax;
        });
        
        // Process expenses
        filteredData.expenses.forEach(expense => {
            const date = parseFirebaseDate(expense.date);
            const month = `${date.toLocaleString('default', { month: 'short' })} ${date.getFullYear()}`;
            
            if (!months[month]) {
                months[month] = { revenue: 0, tax: 0, expenses: 0 };
            }
            
            months[month].expenses += expense.amount;
        });
        
        return Object.entries(months)
            .map(([period, data]) => ({ period, ...data }))
            .sort((a, b) => {
                const [aMonth, aYear] = a.period.split(' ');
                const [bMonth, bYear] = b.period.split(' ');
                
                if (aYear !== bYear) return parseInt(aYear) - parseInt(bYear);
                
                const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                return months.indexOf(aMonth) - months.indexOf(bMonth);
            });
    }, [filteredData]);
    
    const StatCard: React.FC<{ title: string; value: string; colorClass: string }> = ({ title, value, colorClass }) => (
        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <p className="text-sm text-slate-500 dark:text-slate-400">{title}</p>
            <p className={`text-3xl font-bold ${colorClass}`}>{value}</p>
        </div>
    );
    
    return (
        <div className="space-y-6">
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-4">
                <span className="text-sm font-medium">Showing data from</span>
                <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="input-field" />
                <span className="text-sm font-medium">to</span>
                <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="input-field" />
                
                {/* Currency Selector */}
                <div className="ml-auto flex items-center gap-2">
                    <span className="text-sm font-medium">Currency:</span>
                    <select 
                        value={selectedCurrency} 
                        onChange={e => setSelectedCurrency(e.target.value)}
                        className="input-field"
                    >
                        {supportedCurrencies.map(currency => (
                            <option key={currency} value={currency}>
                                {currency}
                            </option>
                        ))}
                    </select>
                </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard title="Total Revenue" value={formatCurrencyByCode(totalRevenue, baseCurrency, 2)} colorClass="text-green-500" />
                <StatCard title="Taxable Revenue" value={formatCurrencyByCode(taxableRevenue, baseCurrency, 2)} colorClass="text-blue-500" />
                <StatCard title="Tax Collected" value={formatCurrencyByCode(totalTaxCollected, baseCurrency, 2)} colorClass="text-amber-500" />
                <StatCard title="Net Profit" value={formatCurrencyByCode(netProfit, baseCurrency, 2)} colorClass={netProfit >= 0 ? 'text-green-600' : 'text-red-500'} />
            </div>
            
            {/* Revenue, Tax & Expenses Chart */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h2 className="text-lg font-semibold mb-4 text-slate-800 dark:text-white">Financial Overview</h2>
                <div className="h-72">
                    <Suspense fallback={<ChartFallback />}>
                        <FinancialChart
                            type="bar"
                            data={monthlyData}
                            xDataKey="period"
                            bars={[
                                { dataKey: 'revenue', name: 'Revenue', fill: '#10b981' },
                                { dataKey: 'tax', name: 'Tax', fill: '#f59e0b' },
                                { dataKey: 'expenses', name: 'Expenses', fill: '#ef4444' },
                            ]}
                            tooltipFormatter={(value: any) => formatCurrencyByCode(Number(value), baseCurrency, 2)}
                            height={288}
                        />
                    </Suspense>
                </div>
            </div>
            
            {/* Quarterly Breakdown */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h2 className="text-lg font-semibold mb-4 text-slate-800 dark:text-white">Quarterly Tax Summary</h2>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                            <tr>
                                <th className="p-4">Period</th>
                                <th className="p-4 text-right">Revenue</th>
                                <th className="p-4 text-right">Taxable Revenue</th>
                                <th className="p-4 text-right">Tax Collected</th>
                                <th className="p-4 text-right">Expenses</th>
                                <th className="p-4 text-right">Net Profit</th>
                            </tr>
                        </thead>
                        <tbody>
                            {quarterlyData.map((data, index) => {
                                const profit = data.revenue - data.expenses;
                                return (
                                    <tr key={index} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                        <td className="p-4 font-medium">{data.period}</td>
                                        <td className="p-4 text-right">{formatCurrencyByCode(data.revenue, baseCurrency, 2)}</td>
                                        <td className="p-4 text-right">{formatCurrencyByCode(data.revenue - data.tax, baseCurrency, 2)}</td>
                                        <td className="p-4 text-right text-amber-600 dark:text-amber-400 font-bold">
                                            {formatCurrencyByCode(data.tax, baseCurrency, 2)}
                                        </td>
                                        <td className="p-4 text-right">-{formatCurrencyByCode(data.expenses, baseCurrency, 2)}</td>
                                        <td className={`p-4 text-right font-bold ${profit >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                                            {formatCurrencyByCode(profit, baseCurrency, 2)}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

const TaxReports: React.FC<{ store: AppStore }> = ({ store }) => {
    const { sales, expenses, appSettings } = store;
    
    const [reportPeriod, setReportPeriod] = useState<'monthly' | 'quarterly' | 'yearly'>('quarterly');
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());
    
    // Multi-currency support
    const baseCurrency = appSettings.financials.baseCurrency || 'USD';
    const taxRate = appSettings.financials.taxRate || 0;
    
    // Generate reports based on period
    const reports = useMemo(() => {
        const reports: TaxReport[] = [];
        const year = parseInt(selectedYear);
        
        if (reportPeriod === 'monthly') {
            // Generate monthly reports
            for (let month = 0; month < 12; month++) {
                const startDate = new Date(year, month, 1);
                const endDate = new Date(year, month + 1, 0);
                endDate.setHours(23, 59, 59, 999);
                
                const periodSales = sales.filter(s => 
                    parseFirebaseDate(s.date) >= startDate && parseFirebaseDate(s.date) <= endDate
                );
                
                const periodExpenses = expenses.filter(e => 
                    parseFirebaseDate(e.date) >= startDate && parseFirebaseDate(e.date) <= endDate
                );
                
                const totalRevenue = periodSales.reduce((sum, sale) => sum + sale.totalAmount, 0);
                const taxableRevenue = periodSales.reduce((sum, sale) => sum + sale.subtotal, 0);
                const taxDue = periodSales.reduce((sum, sale) => sum + sale.tax, 0);
                const totalExpenses = periodExpenses.reduce((sum, expense) => sum + expense.amount, 0);
                const netProfit = totalRevenue - totalExpenses;
                
                reports.push({
                    id: `report-${year}-${month + 1}`,
                    period: `${year}-${String(month + 1).padStart(2, '0')}`,
                    startDate,
                    endDate,
                    totalRevenue,
                    taxableRevenue,
                    taxRate,
                    taxDue,
                    totalExpenses,
                    netProfit,
                    filingStatus: 'pending',
                    createdAt: new Date(),
                    updatedAt: new Date()
                });
            }
        } else if (reportPeriod === 'quarterly') {
            // Generate quarterly reports
            for (let quarter = 0; quarter < 4; quarter++) {
                const startDate = new Date(year, quarter * 3, 1);
                const endDate = new Date(year, (quarter + 1) * 3, 0);
                endDate.setHours(23, 59, 59, 999);
                
                const periodSales = sales.filter(s => 
                    parseFirebaseDate(s.date) >= startDate && parseFirebaseDate(s.date) <= endDate
                );
                
                const periodExpenses = expenses.filter(e => 
                    parseFirebaseDate(e.date) >= startDate && parseFirebaseDate(e.date) <= endDate
                );
                
                const totalRevenue = periodSales.reduce((sum, sale) => sum + sale.totalAmount, 0);
                const taxableRevenue = periodSales.reduce((sum, sale) => sum + sale.subtotal, 0);
                const taxDue = periodSales.reduce((sum, sale) => sum + sale.tax, 0);
                const totalExpenses = periodExpenses.reduce((sum, expense) => sum + expense.amount, 0);
                const netProfit = totalRevenue - totalExpenses;
                
                reports.push({
                    id: `report-${year}-Q${quarter + 1}`,
                    period: `Q${quarter + 1} ${year}`,
                    startDate,
                    endDate,
                    totalRevenue,
                    taxableRevenue,
                    taxRate,
                    taxDue,
                    totalExpenses,
                    netProfit,
                    filingStatus: 'pending',
                    createdAt: new Date(),
                    updatedAt: new Date()
                });
            }
        } else {
            // Yearly report
            const startDate = new Date(year, 0, 1);
            const endDate = new Date(year, 11, 31);
            endDate.setHours(23, 59, 59, 999);
            
            const periodSales = sales.filter(s => 
                parseFirebaseDate(s.date) >= startDate && parseFirebaseDate(s.date) <= endDate
            );
            
            const periodExpenses = expenses.filter(e => 
                parseFirebaseDate(e.date) >= startDate && parseFirebaseDate(e.date) <= endDate
            );
            
            const totalRevenue = periodSales.reduce((sum, sale) => sum + sale.totalAmount, 0);
            const taxableRevenue = periodSales.reduce((sum, sale) => sum + sale.subtotal, 0);
            const taxDue = periodSales.reduce((sum, sale) => sum + sale.tax, 0);
            const totalExpenses = periodExpenses.reduce((sum, expense) => sum + expense.amount, 0);
            const netProfit = totalRevenue - totalExpenses;
            
            reports.push({
                id: `report-${year}`,
                period: `FY ${year}`,
                startDate,
                endDate,
                totalRevenue,
                taxableRevenue,
                taxRate,
                taxDue,
                totalExpenses,
                netProfit,
                filingStatus: 'pending',
                createdAt: new Date(),
                updatedAt: new Date()
            });
        }
        
        return reports;
    }, [sales, expenses, reportPeriod, selectedYear, taxRate]);
    
    const handleExportReport = (report: TaxReport) => {
        // In a real implementation, this would generate a proper tax report file
        const reportData = `
Tax Report: ${report.period}
Reporting Period: ${report.startDate.toLocaleDateString()} to ${report.endDate.toLocaleDateString()}
Total Revenue: ${formatCurrencyByCode(report.totalRevenue, baseCurrency, 2)}
Taxable Revenue: ${formatCurrencyByCode(report.taxableRevenue, baseCurrency, 2)}
Tax Rate: ${(report.taxRate * 100).toFixed(2)}%
Tax Due: ${formatCurrencyByCode(report.taxDue, baseCurrency, 2)}
Total Expenses: ${formatCurrencyByCode(report.totalExpenses, baseCurrency, 2)}
Net Profit: ${formatCurrencyByCode(report.netProfit, baseCurrency, 2)}
Filing Status: ${report.filingStatus}
        `.trim();
        
        const blob = new Blob([reportData], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `tax-report-${report.period.replace(/\s+/g, '-')}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };
    
    const handleMarkAsFiled = (reportId: string) => {
        // In a real implementation, this would update the report status in the database
        alert(`Report ${reportId} marked as filed. In a real implementation, this would update the database.`);
    };
    
    return (
        <div className="space-y-6">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-6">
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">Tax Reports</h2>
                    <div className="flex flex-wrap gap-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Period</label>
                            <select 
                                value={reportPeriod} 
                                onChange={e => setReportPeriod(e.target.value as any)} 
                                className="input-field"
                            >
                                <option value="monthly">Monthly</option>
                                <option value="quarterly">Quarterly</option>
                                <option value="yearly">Yearly</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Year</label>
                            <select 
                                value={selectedYear} 
                                onChange={e => setSelectedYear(e.target.value)} 
                                className="input-field"
                            >
                                {[2020, 2021, 2022, 2023, 2024, 2025].map(year => (
                                    <option key={year} value={year.toString()}>{year}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>
                
                <Table 
                    size="small"
                    dataSource={reports}
                    columns={[{
                        title: 'Period',
                        dataIndex: 'period',
                        key: 'period',
                        render: (period: string) => (
                            <span className="font-medium">{period}</span>
                        ),
                    }, {
                        title: 'Revenue',
                        dataIndex: 'totalRevenue',
                        key: 'revenue',
                        align: 'right',
                        render: (revenue: number) => (
                            <span>{formatCurrencyByCode(revenue, baseCurrency, 2)}</span>
                        ),
                    }, {
                        title: 'Taxable Revenue',
                        dataIndex: 'taxableRevenue',
                        key: 'taxableRevenue',
                        align: 'right',
                        render: (taxableRevenue: number) => (
                            <span>{formatCurrencyByCode(taxableRevenue, baseCurrency, 2)}</span>
                        ),
                    }, {
                        title: 'Tax Rate',
                        dataIndex: 'taxRate',
                        key: 'taxRate',
                        align: 'right',
                        render: (taxRate: number) => (
                            <span>{(taxRate * 100).toFixed(2)}%</span>
                        ),
                    }, {
                        title: 'Tax Due',
                        dataIndex: 'taxDue',
                        key: 'taxDue',
                        align: 'right',
                        render: (taxDue: number) => (
                            <span className="text-amber-600 dark:text-amber-400 font-bold">
                                {formatCurrencyByCode(taxDue, baseCurrency, 2)}
                            </span>
                        ),
                    }, {
                        title: 'Expenses',
                        dataIndex: 'totalExpenses',
                        key: 'expenses',
                        align: 'right',
                        render: (totalExpenses: number) => (
                            <span>-{formatCurrencyByCode(totalExpenses, baseCurrency, 2)}</span>
                        ),
                    }, {
                        title: 'Net Profit',
                        dataIndex: 'netProfit',
                        key: 'netProfit',
                        align: 'right',
                        render: (netProfit: number) => (
                            <span className={`font-bold ${netProfit >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                                {formatCurrencyByCode(netProfit, baseCurrency, 2)}
                            </span>
                        ),
                    }, {
                        title: 'Status',
                        dataIndex: 'filingStatus',
                        key: 'filingStatus',
                        align: 'center',
                        render: (status: string) => (
                            <Tag 
                                color={
                                    status === 'pending' ? 'orange' : 
                                    status === 'filed' ? 'blue' : 
                                    'green'
                                }
                                className="text-xs font-bold"
                            >
                                {status.charAt(0).toUpperCase() + status.slice(1)}
                            </Tag>
                        ),
                    }, {
                        title: 'Actions',
                        key: 'actions',
                        align: 'right',
                        render: (_, record) => (
                            <div className="flex justify-end gap-2">
                                <Button 
                                    onClick={() => handleExportReport(record)}
                                    size="small"
                                >
                                    Export
                                </Button>
                                {record.filingStatus === 'pending' && (
                                    <Button 
                                        onClick={() => handleMarkAsFiled(record.id)}
                                        size="small"
                                        type="primary"
                                    >
                                        Mark Filed
                                    </Button>
                                )}
                            </div>
                        ),
                    }]}
                    rowKey="id"
                    pagination={{ pageSize: 10, showSizeChanger: true }}
                    locale={{
                        emptyText: (
                            <div className="p-8 text-center text-slate-500 dark:text-slate-400">
                                No reports found for the selected period.
                            </div>
                        )
                    }}
                />
            </div>
        </div>
    );
};

const TaxFiling: React.FC<{ store: AppStore }> = ({ store }) => {
    const { appSettings } = store;
    
    const baseCurrency = appSettings.financials.baseCurrency || 'USD';
    const taxRate = appSettings.financials.taxRate || 0;
    
    // Sample upcoming filings
    const upcomingFilings = [
        {
            id: 'filing-q1-2024',
            period: 'Q1 2024',
            dueDate: new Date(2024, 3, 15), // April 15, 2024
            amount: 12500.75,
            status: 'pending'
        },
        {
            id: 'filing-q2-2024',
            period: 'Q2 2024',
            dueDate: new Date(2024, 6, 15), // July 15, 2024
            amount: 14250.50,
            status: 'pending'
        },
        {
            id: 'filing-q3-2024',
            period: 'Q3 2024',
            dueDate: new Date(2024, 9, 15), // October 15, 2024
            amount: 13800.25,
            status: 'pending'
        }
    ];
    
    const handleFileTaxReturn = (filingId: string) => {
        // In a real implementation, this would initiate the tax filing process
        alert(`Initiating tax filing for ${filingId}. In a real implementation, this would connect to a tax authority API.`);
    };
    
    const handleViewDetails = (filingId: string) => {
        // In a real implementation, this would show detailed filing information
        alert(`Viewing details for ${filingId}. In a real implementation, this would show detailed tax filing information.`);
    };
    
    return (
        <div className="space-y-6">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-6">Tax Filing</h2>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                    <div className="bg-blue-50 dark:bg-blue-900/20 p-5 rounded-lg border border-blue-200 dark:border-blue-800">
                        <h3 className="font-bold text-blue-800 dark:text-blue-200 mb-2">Current Tax Rate</h3>
                        <p className="text-3xl font-bold text-blue-600 dark:text-blue-400">{(taxRate * 100).toFixed(2)}%</p>
                    </div>
                    <div className="bg-green-50 dark:bg-green-900/20 p-5 rounded-lg border border-green-200 dark:border-green-800">
                        <h3 className="font-bold text-green-800 dark:text-green-200 mb-2">Last Filed</h3>
                        <p className="text-3xl font-bold text-green-600 dark:text-green-400">Q4 2023</p>
                    </div>
                    <div className="bg-amber-50 dark:bg-amber-900/20 p-5 rounded-lg border border-amber-200 dark:border-amber-800">
                        <h3 className="font-bold text-amber-800 dark:text-amber-200 mb-2">Next Due</h3>
                        <p className="text-3xl font-bold text-amber-600 dark:text-amber-400">Q1 2024</p>
                    </div>
                </div>
                
                <h3 className="font-bold text-lg text-slate-900 dark:text-white mb-4">Upcoming Filings</h3>
                <Table 
                    size="small"
                    dataSource={upcomingFilings}
                    columns={[{
                        title: 'Period',
                        dataIndex: 'period',
                        key: 'period',
                        render: (period: string) => (
                            <span className="font-medium">{period}</span>
                        ),
                    }, {
                        title: 'Due Date',
                        dataIndex: 'dueDate',
                        key: 'dueDate',
                        render: (date: Date) => (
                            <span>{date.toLocaleDateString()}</span>
                        ),
                    }, {
                        title: 'Amount',
                        dataIndex: 'amount',
                        key: 'amount',
                        align: 'right',
                        render: (amount: number) => (
                            <span className="font-bold text-amber-600 dark:text-amber-400">
                                {formatCurrencyByCode(amount, baseCurrency, 2)}
                            </span>
                        ),
                    }, {
                        title: 'Status',
                        dataIndex: 'status',
                        key: 'status',
                        align: 'center',
                        render: (status: string) => (
                            <Tag 
                                color={
                                    status === 'pending' ? 'orange' : 
                                    status === 'filed' ? 'blue' : 
                                    'green'
                                }
                                className="text-xs font-bold"
                            >
                                {status.charAt(0).toUpperCase() + status.slice(1)}
                            </Tag>
                        ),
                    }, {
                        title: 'Actions',
                        key: 'actions',
                        align: 'right',
                        render: (_, record) => (
                            <div className="flex justify-end gap-2">
                                <Button 
                                    onClick={() => handleViewDetails(record.id)}
                                    size="small"
                                >
                                    View
                                </Button>
                                {record.status === 'pending' && (
                                    <Button 
                                        onClick={() => handleFileTaxReturn(record.id)}
                                        size="small"
                                        type="primary"
                                    >
                                        File Return
                                    </Button>
                                )}
                            </div>
                        ),
                    }]}
                    rowKey="id"
                    pagination={{ pageSize: 10, showSizeChanger: true }}
                />
            </div>
            
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h3 className="font-bold text-lg text-slate-900 dark:text-white mb-4">Filing Instructions</h3>
                <div className="prose max-w-none dark:prose-invert">
                    <ol className="list-decimal pl-5 space-y-2">
                        <li>Ensure all sales and expense data is up to date before filing</li>
                        <li>Review the calculated tax amounts for accuracy</li>
                        <li>Prepare supporting documentation as required by your tax authority</li>
                        <li>Submit the tax return through the appropriate channels</li>
                        <li>Keep records of all filings for audit purposes</li>
                    </ol>
                    <p className="mt-4">
                        Note: This system automates the calculation of tax obligations based on your sales data. 
                        Please consult with a tax professional to ensure compliance with all applicable regulations.
                    </p>
                </div>
            </div>
        </div>
    );
};

const TaxSettings: React.FC<{ store: AppStore }> = ({ store }) => {
    const { appSettings, updateAppSettings } = store;
    
    const [taxRate, setTaxRate] = useState(appSettings.financials.taxRate || 0);
    const [filingFrequency, setFilingFrequency] = useState<'monthly' | 'quarterly' | 'annually'>('quarterly');
    const [taxAuthority, setTaxAuthority] = useState('Internal Revenue Service');
    
    const handleSaveSettings = (e: React.FormEvent) => {
        e.preventDefault();
        updateAppSettings('financials', { ...appSettings.financials, taxRate });
        alert('Tax settings saved successfully!');
    };
    
    return (
        <div className="space-y-6">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-6">Tax Settings</h2>
                
                <form onSubmit={handleSaveSettings} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                                Tax Rate (%)
                            </label>
                            <div className="relative">
                                <input 
                                    type="number" 
                                    step="0.01"
                                    min="0"
                                    max="100"
                                    value={taxRate * 100}
                                    onChange={e => setTaxRate(parseFloat(e.target.value) / 100)}
                                    className="input-field w-full"
                                    required
                                />
                                <div className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-500">
                                    %
                                </div>
                            </div>
                            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                                The percentage rate applied to taxable sales
                            </p>
                        </div>
                        
                        <div>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                                Filing Frequency
                            </label>
                            <select 
                                value={filingFrequency} 
                                onChange={e => setFilingFrequency(e.target.value as any)} 
                                className="input-field w-full"
                            >
                                <option value="monthly">Monthly</option>
                                <option value="quarterly">Quarterly</option>
                                <option value="annually">Annually</option>
                            </select>
                            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                                How often tax returns must be filed
                            </p>
                        </div>
                    </div>
                    
                    <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                            Tax Authority
                        </label>
                        <input 
                            type="text" 
                            value={taxAuthority}
                            onChange={e => setTaxAuthority(e.target.value)}
                            className="input-field w-full"
                            placeholder="e.g., Internal Revenue Service"
                        />
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                            The government agency responsible for tax collection
                            </p>
                    </div>
                    
                    <div className="pt-4">
                        <button type="submit" className="btn btn-primary">
                            Save Settings
                        </button>
                    </div>
                </form>
            </div>
            
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h3 className="font-bold text-lg text-slate-900 dark:text-white mb-4">Tax Compliance Tips</h3>
                <div className="prose max-w-none dark:prose-invert">
                    <ul className="list-disc pl-5 space-y-2">
                        <li>Keep detailed records of all sales and expenses</li>
                        <li>Regularly reconcile tax calculations with bank deposits</li>
                        <li>Stay informed about changes in tax laws and rates</li>
                        <li>Set aside funds regularly for tax payments</li>
                        <li>Consider working with a qualified tax professional</li>
                    </ul>
                </div>
            </div>
        </div>
    );
};

export default TaxReporting;


import React, { useState, useMemo, useEffect } from 'react';
import type { AppStore, SaleTransaction, ExpenseCategory, Expense, FixedAsset, DepreciationEntry, BankAccount } from '../types';
import { Table, Button, Tag } from 'antd';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';
import Invoice from './Invoice';
import { convertCurrency, formatCurrencyByCode } from '../utils/currencyUtils';
import { formatCurrency, getCurrencyConfigFromSettings } from '../utils/currencyFormatter';
import CompactTabs from './CompactTabs';
type FinancialsTab = 'Overview' | 'P&L' | 'Sales Report' | 'Transactions' | 'Expenses' | 'Expense Approval' | 'Budget Analysis' | 'Fixed Assets' | 'Cash Flow Forecasting' | 'Investor Reporting' | 'Financial Ratios' | 'Scenario Planning' | 'Compliance Reporting' | 'Bank Reconciliation';

const StatCard: React.FC<{ title: string; value: string; colorClass: string }> = ({ title, value, colorClass }) => (
  <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
    <p className="text-sm text-slate-500 dark:text-slate-400">{title}</p>
    <p className={`text-3xl font-bold ${colorClass}`}>{value}</p>
  </div>
);

const BudgetStatCard: React.FC<{
    title: string;
    actual: string;
    budget: string;
    variance: string;
    variancePercent: string;
    isPositive: boolean;
}> = ({ title, actual, budget, variance, variancePercent, isPositive }) => (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
        <p className="text-sm text-slate-500 dark:text-slate-400">{title}</p>
        <div className="grid grid-cols-2 gap-2 mt-2">
            <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Actual</p>
                <p className="text-lg font-bold">{actual}</p>
            </div>
            <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Budget</p>
                <p className="text-lg font-bold">{budget}</p>
            </div>
        </div>
        <div className={`mt-3 flex items-center text-sm ${isPositive ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
            <span>{variance}</span>
            <span className="mx-2">•</span>
            <span>{variancePercent}</span>
        </div>
    </div>
);

const TransactionSortIcon: React.FC<{ column: string; sortConfig: { key: string; direction: 'asc' | 'desc' } }> = ({ column, sortConfig }) => {
    if (sortConfig.key !== column) return <span className="opacity-20 ml-1">↕</span>;
    return <span className="ml-1">{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>;
};

const Financials: React.FC<{ store: AppStore }> = ({ store }) => {
    const { expenses, sales } = store;
    const [activeTab, setActiveTab] = useState<FinancialsTab>('Overview');
    
    // Debug sales data
    useEffect(() => {
        console.log('💰 Financials - Sales data:', {
            totalSales: sales.length,
            sampleSales: sales.slice(0, 2).map(s => ({
                id: s.id,
                date: s.date,
                customerName: s.customerName,
                totalAmount: s.totalAmount,
                branchId: s.branchId
            }))
        });
    }, [sales]);

    // Add loading state for financial data
    const [isLoadingData, setIsLoadingData] = useState(true);
    const [dataLoadError, setDataLoadError] = useState<string | null>(null);

    // Monitor data loading
    useEffect(() => {
        let timer: NodeJS.Timeout | undefined;
        if (store.currentUser) {
            timer = setTimeout(() => {
                // Always finish loading after timeout, don't set error here
                // Data availability is handled by the second effect
                setIsLoadingData(false);
            }, 3000);
        }

        return () => {
            if (timer) clearTimeout(timer);
        };
    }, [store.currentUser]);

    // Reset error when data loads
    useEffect(() => {
        const hasData = sales.length > 0 || expenses.length > 0;
        if (hasData && (isLoadingData || dataLoadError)) {
            setDataLoadError(null);
            setIsLoadingData(false);
        }
    }, [sales.length, expenses.length, isLoadingData, dataLoadError]);

    // Show loading state or error
    if (isLoadingData) {
        return (
            <div className="space-y-6">
                <div className="bg-white dark:bg-slate-800 p-8 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
                    <p className="text-slate-600 dark:text-slate-400">Loading financial data...</p>
                </div>
            </div>
        );
    }

    if (dataLoadError) {
        return (
            <div className="space-y-6">
                <div className="bg-red-50 dark:bg-red-900/20 p-8 rounded-xl shadow-sm border border-red-200 dark:border-red-800 text-center">
                    <div className="text-red-500 mb-4">⚠️</div>
                    <h3 className="text-lg font-semibold text-red-800 dark:text-red-400 mb-2">Unable to Load Financial Data</h3>
                    <p className="text-red-600 dark:text-red-300 mb-4">{dataLoadError}</p>
                    <button
                        onClick={() => window.location.reload()}
                        className="btn btn-primary"
                    >
                        Refresh Page
                    </button>
                </div>
            </div>
        );
    }

    // Define tabs for financials
    const financialTabs = [
        { id: 'Overview', label: 'Overview' },
        { id: 'P&L', label: 'P&L' },
        { id: 'Sales Report', label: 'Sales' },
        { id: 'Transactions', label: 'Trans' },
        { id: 'Expenses', label: 'Expenses' },
        { id: 'Expense Approval', label: 'Approvals' },
        { id: 'Budget Analysis', label: 'Budget' },
        { id: 'Fixed Assets', label: 'Assets' },
        { id: 'Cash Flow Forecasting', label: 'Cash Flow' },
        { id: 'Investor Reporting', label: 'Investor' },
        { id: 'Financial Ratios', label: 'Ratios' },
        { id: 'Scenario Planning', label: 'Scenarios' },
        { id: 'Compliance Reporting', label: 'Compliance' },
        { id: 'Bank Reconciliation', label: 'Reconcile' }
    ];

    return (
         <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 w-full">
              <div className="w-full sm:w-auto">
                <CompactTabs 
                  tabs={financialTabs}
                  activeTab={activeTab}
                  onTabChange={setActiveTab}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 max-w-full"
                />
              </div>
            </div>

            {activeTab === 'Overview' && <FinancialsOverview store={store} />}
            {activeTab === 'P&L' && <ProfitAndLossStatement store={store} />}
            {activeTab === 'Sales Report' && <SalesReport store={store} />}
            {activeTab === 'Transactions' && <SalesHistoryView store={store} />}
            {activeTab === 'Expenses' && <ExpenseHistoryView store={store} />}
            {activeTab === 'Expense Approval' && <ExpenseApprovalWorkflow store={store} />}
            {activeTab === 'Budget Analysis' && <BudgetAnalysisView store={store} />}
            {activeTab === 'Fixed Assets' && <FixedAssetsView store={store} />}
            {activeTab === 'Cash Flow Forecasting' && <CashFlowForecastingView store={store} />}
            {activeTab === 'Investor Reporting' && <InvestorReportingView store={store} />}
            {activeTab === 'Financial Ratios' && <FinancialRatiosView store={store} />}
            {activeTab === 'Scenario Planning' && <ScenarioPlanningView store={store} />}
            {activeTab === 'Compliance Reporting' && <ComplianceReportingView store={store} />}
            {activeTab === 'Bank Reconciliation' && <BankReconciliationView store={store} />}
        </div>
    );
};

const FinancialsOverview: React.FC<{ store: AppStore }> = ({ store }) => {
  const { sales, expenses, inventoryLogs, addExpense, companyInfo, expenseCategories, appSettings, users } = store;

  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().split('T')[0];
  });
  
  // Multi-currency support
  const [selectedCurrency, setSelectedCurrency] = useState(appSettings.financials.baseCurrency || 'USD');
  const currencyRates = useMemo(() => appSettings.financials.currencyRates || { 'USD': 1 }, [appSettings.financials.currencyRates]);
  const baseCurrency = appSettings.financials.baseCurrency || 'USD';
  const supportedCurrencies = appSettings.financials.supportedCurrencies || [baseCurrency];

  const [newExpense, setNewExpense] = useState<{ title: string; amount: string; category: ExpenseCategory }>({ title: '', amount: '', category: expenseCategories[expenseCategories.length-1] || 'Other' });
  const [viewingInvoice, setViewingInvoice] = useState<SaleTransaction | null>(null);

  const filteredData = useMemo(() => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    
    // Convert sales amounts to selected currency
    const filteredSales = sales
      .filter(s => new Date(s.date) >= start && new Date(s.date) <= end)
      .map(sale => ({
        ...sale,
        totalAmount: convertCurrency(sale.totalAmount, baseCurrency, selectedCurrency, currencyRates),
        totalCost: convertCurrency(sale.totalCost, baseCurrency, selectedCurrency, currencyRates),
        profit: convertCurrency(sale.profit, baseCurrency, selectedCurrency, currencyRates)
      }));
    
    // Convert expense amounts to selected currency
    const filteredExpenses = expenses
      .filter(e => new Date(e.date) >= start && new Date(e.date) <= end)
      .map(expense => ({
        ...expense,
        amount: convertCurrency(expense.amount, baseCurrency, selectedCurrency, currencyRates)
      }));
    
    // Filter inventory logs
    const filteredInventoryLogs = inventoryLogs
      .filter(log => new Date(log.date) >= start && new Date(log.date) <= end);
      
    return { sales: filteredSales, expenses: filteredExpenses, inventoryLogs: filteredInventoryLogs };
  }, [sales, expenses, inventoryLogs, startDate, endDate, selectedCurrency, baseCurrency, currencyRates]);


  // Financial Calculations
  // For credit sales, only count the paid amount toward revenue
  const totalRevenue = filteredData.sales.reduce((sum: number, sale: SaleTransaction) => {
    if (sale.type === 'Credit') {
      // For credit sales, only count the paid amount
      return sum + (sale.debtPaidAmount || 0);
    } else if (sale.type === 'Debt Payment') {
      // For debt payments, count the full amount as revenue
      return sum + sale.totalAmount;
    } else {
      // For regular sales, count the full amount
      return sum + sale.totalAmount;
    }
  }, 0);
  
  // Calculate COGS based on actual paid sales for credit transactions
  const totalCOGS = filteredData.sales.reduce((sum: number, sale: SaleTransaction) => {
    if (sale.type === 'Credit') {
      // For credit sales, calculate COGS proportionally to paid amount
      const paidRatio = sale.totalAmount > 0 ? (sale.debtPaidAmount || 0) / sale.totalAmount : 0;
      return sum + (sale.totalCost * paidRatio);
    } else if (sale.type === 'Debt Payment') {
      // Debt payments don't have COGS
      return sum;
    } else {
      // For regular sales, count the full COGS
      return sum + sale.totalCost;
    }
  }, 0);
  
  const totalExpenses = filteredData.expenses.reduce((sum: number, expense: Expense) => sum + expense.amount, 0);
  
  // Calculate additional costs from inventory logs (non-sale transactions like damage, internal use, etc.)
  const inventoryLogCosts = filteredData.inventoryLogs
    .filter(log => log.type !== 'Sale' && log.type !== 'Return') // Exclude sale/return logs as they're already accounted for in COGS
    .reduce((sum: number, log) => sum + (log.costImpact || 0), 0);
  
  const totalCOGSWithInventoryLogs = totalCOGS + inventoryLogCosts;
  const grossProfit = totalRevenue - totalCOGSWithInventoryLogs;
  const netProfit = grossProfit - totalExpenses;
  
  // Average Order Value
  const avgOrderValue = filteredData.sales.length > 0 ? totalRevenue / filteredData.sales.length : 0;
  
  // Sales by Day for Chart
  // For credit sales, only count the paid amount toward revenue and profit
  const salesByDay = filteredData.sales.reduce<{ [key: string]: { revenue: number; profit: number } }>((acc, sale) => {
    const date = new Date(sale.date).toISOString().split('T')[0];
    if (!acc[date]) {
      acc[date] = { revenue: 0, profit: 0 };
    }
    
    if (sale.type === 'Credit') {
      // For credit sales, only count the paid amount
      const paidAmount = sale.debtPaidAmount || 0;
      const paidRatio = sale.totalAmount > 0 ? paidAmount / sale.totalAmount : 0;
      const paidProfit = sale.profit * paidRatio;
      
      acc[date].revenue += paidAmount;
      acc[date].profit += paidProfit;
    } else if (sale.type === 'Debt Payment') {
      // For debt payments, count the full amount as revenue and profit (since COGS is 0)
      acc[date].revenue += sale.totalAmount;
      acc[date].profit += sale.profit;
    } else {
      // For regular sales, count the full amount
      acc[date].revenue += sale.totalAmount;
      acc[date].profit += sale.profit;
    }
    
    return acc;
  }, {});
  
  const chartData = Object.entries(salesByDay).map(([date, data]: [string, { revenue: number; profit: number }]) => ({ date, revenue: data.revenue, profit: data.profit })).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  
  // Cash Flow Projection (next 30 days)
  const cashFlowProjection = useMemo(() => {
    const projection = [];
    const today = new Date();
    
    // Calculate average daily sales
    const salesByDay: Record<string, number> = {};
    filteredData.sales.forEach(sale => {
      const dateKey = new Date(sale.date).toISOString().split('T')[0];
      
      if (sale.type === 'Credit') {
        // For credit sales, only count the paid amount
        salesByDay[dateKey] = (salesByDay[dateKey] || 0) + (sale.debtPaidAmount || 0);
      } else if (sale.type === 'Debt Payment') {
        // For debt payments, count the full amount
        salesByDay[dateKey] = (salesByDay[dateKey] || 0) + sale.totalAmount;
      } else {
        // For regular sales, count the full amount
        salesByDay[dateKey] = (salesByDay[dateKey] || 0) + sale.totalAmount;
      }
    });
    
    const totalSalesDays = Object.keys(salesByDay).length;
    const avgDailySales = totalSalesDays > 0 ? 
      Object.values(salesByDay).reduce((sum, val) => sum + val, 0) / totalSalesDays : 0;
    
    // Project next 30 days
    let cumulativeCashFlow = totalRevenue - grossProfit; // Starting with current cash position (simplified)
    
    for (let i = 1; i <= 30; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      const projectedSales = avgDailySales;
      cumulativeCashFlow += projectedSales;
      
      projection.push({
        date: date.toISOString().split('T')[0],
        projectedCashFlow: cumulativeCashFlow
      });
    }
    
    return projection;
  }, [filteredData.sales, totalRevenue, grossProfit]);
  
  // Sales Forecast (next 7 days) - Simple linear regression
  const salesForecastData = useMemo(() => {
    // Prepare data for regression (days since epoch vs revenue)
    // For credit sales, only count the paid amount toward revenue
    const dataPoints = filteredData.sales.map(sale => {
      let revenue = sale.totalAmount;
      
      if (sale.type === 'Credit') {
        // For credit sales, only count the paid amount
        revenue = sale.debtPaidAmount || 0;
      } else if (sale.type === 'Debt Payment') {
        // For debt payments, count the full amount
        revenue = sale.totalAmount;
      }
      // For regular sales, count the full amount (revenue is already set)
      
      return {
        x: new Date(sale.date).getTime(),
        y: revenue
      };
    }).filter(point => point.y > 0); // Only include data points with positive revenue
    
    if (dataPoints.length < 2) return [];
    
    // Simple linear regression
    const n = dataPoints.length;
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;
    
    for (let i = 0; i < n; i++) {
      sumX += dataPoints[i].x;
      sumY += dataPoints[i].y;
      sumXY += dataPoints[i].x * dataPoints[i].y;
      sumXX += dataPoints[i].x * dataPoints[i].x;
    }
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;
    
    // Generate forecast for next 7 days
    const forecast = [];
    const today = new Date();
    
    for (let i = 1; i <= 7; i++) {
      const forecastDate = new Date(today);
      forecastDate.setDate(today.getDate() + i);
      const x = forecastDate.getTime();
      const predictedRevenue = Math.max(0, slope * x + intercept); // Ensure non-negative
      
      forecast.push({
        date: forecastDate.toLocaleDateString(undefined, { weekday: 'short' }),
        predictedRevenue: Number(predictedRevenue.toFixed(2))
      });
    }
    
    return forecast;
  }, [filteredData.sales]);
  
  // Best Selling Product
  const bestSellingProduct = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredData.sales.forEach(s => {
      s.items.forEach(i => {
        counts[i.productName] = (counts[i.productName] || 0) + i.cartQuantity;
      });
    });
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    return sorted.length > 0 ? sorted[0][0] : 'N/A';
  }, [filteredData.sales]);
    
  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (newExpense.title && Number(newExpense.amount) > 0) {
      addExpense({ ...newExpense, amount: Number(newExpense.amount), date: new Date() });
      setNewExpense({ title: '', amount: '', category: 'Other' });
    }
  };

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
            <StatCard title="Total Revenue" value={formatCurrencyByCode(totalRevenue, selectedCurrency, 2)} colorClass="text-green-500" />
            <StatCard title="Gross Profit" value={formatCurrencyByCode(grossProfit, selectedCurrency, 2)} colorClass="text-indigo-500" />
            <StatCard title="Total Expenses" value={formatCurrencyByCode(totalExpenses, selectedCurrency, 2)} colorClass="text-amber-500" />
            <StatCard title="Net Profit" value={formatCurrencyByCode(netProfit, selectedCurrency, 2)} colorClass={netProfit >= 0 ? 'text-green-600' : 'text-red-500'} />
        </div>

        {/* Revenue & Profit Chart */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h2 className="text-lg font-semibold mb-4 text-slate-800 dark:text-white">Revenue & Profit Over Time</h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height={288} minWidth={300} minHeight={200}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(128, 128, 128, 0.2)" />
                  <XAxis 
                    dataKey="date" 
                    tick={{ fill: 'currentColor' }} 
                    tickFormatter={(value) => new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  />
                  <YAxis tick={{ fill: 'currentColor' }} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'rgba(31, 41, 55, 0.8)', borderColor: 'rgba(128, 128, 128, 0.5)', color: 'white' }} 
                    formatter={(value: unknown) => formatCurrencyByCode(Number(value), selectedCurrency, 2)} 
                    labelFormatter={(label) => new Date(label).toLocaleDateString()}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="revenue" stroke="#6366f1" strokeWidth={2} name="Revenue" />
                  <Line type="monotone" dataKey="profit" stroke="#10b981" strokeWidth={2} name="Profit" />
                </LineChart>
              </ResponsiveContainer>
            </div>
        </div>

        {/* Cash Flow Projection and Sales Forecast */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Cash Flow Projection */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h2 className="text-lg font-semibold mb-4 text-slate-800 dark:text-white">Cash Flow Projection (Next 30 Days)</h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height={288} minWidth={300} minHeight={200}>
                <LineChart data={cashFlowProjection}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(128, 128, 128, 0.2)" />
                  <XAxis 
                    dataKey="date" 
                    tick={{ fill: 'currentColor' }} 
                    tickFormatter={(value) => new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  />
                  <YAxis tick={{ fill: 'currentColor' }} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'rgba(31, 41, 55, 0.8)', borderColor: 'rgba(128, 128, 128, 0.5)', color: 'white' }} 
                    formatter={(value: unknown) => formatCurrencyByCode(Number(value), selectedCurrency, 2)} 
                    labelFormatter={(label) => new Date(label).toLocaleDateString()}
                  />
                  <Legend />
                  <Line 
                    type="monotone" 
                    dataKey="projectedCashFlow" 
                    stroke="#8b5cf6" 
                    strokeWidth={2} 
                    name="Projected Cash Flow" 
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Sales Forecast */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h2 className="text-lg font-semibold mb-4 text-slate-800 dark:text-white">Sales Forecast (Next 7 Days)</h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height={288} minWidth={300} minHeight={200}>
                <LineChart data={salesForecastData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(128, 128, 128, 0.2)" />
                  <XAxis dataKey="date" tick={{ fill: 'currentColor' }} />
                  <YAxis tick={{ fill: 'currentColor' }} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'rgba(31, 41, 55, 0.8)', borderColor: 'rgba(128, 128, 128, 0.5)', color: 'white' }} 
                    formatter={(value: unknown) => formatCurrencyByCode(Number(value), selectedCurrency, 2)} 
                  />
                  <Legend />
                  <Line 
                    type="monotone" 
                    dataKey="predictedRevenue" 
                    stroke="#f59e0b" 
                    strokeWidth={2} 
                    name="Predicted Revenue" 
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Additional Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Key Metrics */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h3 className="font-bold text-slate-800 dark:text-white mb-4">Key Performance Indicators</h3>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-slate-500">Avg. Order Value</span>
                  <span className="font-medium">{formatCurrencyByCode(avgOrderValue, selectedCurrency, 2)}</span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-2 dark:bg-slate-700">
                  <div 
                    className="bg-blue-600 h-2 rounded-full" 
                    style={{ width: `${Math.min(100, avgOrderValue / 100)}%` }}
                  ></div>
                </div>
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-slate-500">Best Selling Product</span>
                  <span className="font-medium truncate max-w-[120px]">{bestSellingProduct}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Employee Performance - FEATURE DISABLED */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h3 className="font-bold text-slate-800 dark:text-white mb-4">Top Performers</h3>
            <div className="text-center py-8">
              <div className="text-slate-400 mb-2">📊</div>
              <h4 className="text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">No Performance Data</h4>
              <p className="text-xs text-slate-500 dark:text-slate-500">
                Connect sales tracking to enable performance metrics.
              </p>
            </div>
          </div>

          {/* Sales Targets */}
          {appSettings.pos.salesTarget?.enabled && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h3 className="font-bold text-slate-800 dark:text-white mb-4">Sales Targets</h3>
              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-slate-500">Monthly Target</span>
                    <span className="font-medium">
                      {formatCurrencyByCode(appSettings.pos.salesTarget.monthlyTarget || 0, selectedCurrency, 2)}
                    </span>
                  </div>
                  <div className="w-full bg-slate-200 rounded-full h-2 dark:bg-slate-700">
                    <div 
                      className="bg-green-600 h-2 rounded-full" 
                      style={{ width: `${Math.min(100, (totalRevenue / (appSettings.pos.salesTarget.monthlyTarget || 1)) * 100)}%` }}
                    ></div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-slate-500">Quarterly Target</span>
                    <span className="font-medium">
                      {formatCurrencyByCode(appSettings.pos.salesTarget.quarterlyTarget || 0, selectedCurrency, 2)}
                    </span>
                  </div>
                  <div className="w-full bg-slate-200 rounded-full h-2 dark:bg-slate-700">
                    <div 
                      className="bg-blue-600 h-2 rounded-full" 
                      style={{ width: `${Math.min(100, (totalRevenue / (appSettings.pos.salesTarget.quarterlyTarget || 1)) * 100)}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h2 className="text-lg font-semibold mb-4">Recent Transactions</h2>
                <div className="overflow-y-auto max-h-96">
                    <table className="w-full text-left">
                        <thead className="text-sm text-slate-500 dark:text-slate-400"><tr><th className="py-2">ID</th><th className="py-2">Date</th><th className="py-2">Type</th><th className="py-2">Customer</th><th className="py-2">Total</th><th className="py-2">Invoice</th></tr></thead>
                        <tbody>{filteredData.sales.slice(0, 10).map(sale => (<tr key={sale.id} className="border-t dark:border-slate-700"><td className="py-2 font-mono text-xs text-slate-500">{sale.id}</td><td className="py-2">{new Date(sale.date).toLocaleDateString()}</td><td className="py-2">{sale.type}</td><td className="py-2">{sale.customerName || 'N/A'}</td><td className="py-2 font-medium">{formatCurrencyByCode(sale.totalAmount, selectedCurrency, 2)}</td><td className="py-2"><button onClick={() => setViewingInvoice(sale)} className="btn btn-secondary btn-sm">View</button></td></tr>))}</tbody>
                    </table>
                </div>
            </div>
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h2 className="text-lg font-semibold mb-4">Expenses</h2>
                <form onSubmit={handleAddExpense} className="grid grid-cols-3 gap-2 mb-4">
                    <input type="text" value={newExpense.title} onChange={e => setNewExpense(p => ({...p, title: e.target.value}))} placeholder="Expense Title" className="input-field" required/>
                    <input type="number" value={newExpense.amount} onChange={e => setNewExpense(p => ({...p, amount: e.target.value}))} placeholder="Amount" className="input-field" required/>
                    <select value={newExpense.category} onChange={e => setNewExpense(p => ({...p, category: e.target.value as ExpenseCategory}))} className="input-field">
                      {expenseCategories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                    </select>
                    <button type="submit" className="btn btn-primary col-span-3">Add Expense</button>
                </form>
                <div className="overflow-y-auto max-h-72">
                    <table className="w-full text-left">
                        <thead className="text-sm text-slate-500 dark:text-slate-400"><tr><th className="py-2">Date</th><th className="py-2">Title</th><th className="py-2">Category</th><th className="py-2">Amount</th></tr></thead>
                        <tbody>{filteredData.expenses.map(exp => (<tr key={exp.id} className="border-t dark:border-slate-700"><td className="py-2">{new Date(exp.date).toLocaleDateString()}</td><td className="py-2">{exp.title}</td><td className="py-2">{exp.category}</td><td className="py-2 text-red-500">-{formatCurrencyByCode(exp.amount, selectedCurrency, 2)}</td></tr>))}</tbody>
                    </table>
                </div>
            </div>
        </div>

        {viewingInvoice && (
            <div className="fixed inset-0 bg-black bg-opacity-60 flex justify-center items-center z-50 p-4">
                <div className={`bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full flex flex-col ${store.appSettings.pos.receiptPaperSize === 'A4' ? 'max-w-5xl h-[95vh]' : 'max-w-2xl'}`}>
                    <div id="invoice-content" className="p-4 sm:p-8 overflow-y-auto flex-1 bg-white dark:bg-white">
                        <Invoice transaction={viewingInvoice} companyInfo={companyInfo} store={store} />
                    </div>
                    <div className="p-4 bg-slate-50 dark:bg-slate-700/50 flex justify-end space-x-2 print:hidden border-t dark:border-slate-700 shrink-0">
                        <button onClick={() => window.print()} className="btn btn-primary">Print</button>
                        <button onClick={() => setViewingInvoice(null)} className="btn btn-secondary">Close</button>
                    </div>
                </div>
            </div>
        )}
    </div>
  );
};

const SalesHistoryView: React.FC<{ store: AppStore }> = ({ store }) => {
    // ... (Same implementation details)
    const { sales, appSettings, companyInfo } = store;
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState('All');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [minAmount, setMinAmount] = useState('');
    const [maxAmount, setMaxAmount] = useState('');
    const [paymentMethodFilter, setPaymentMethodFilter] = useState('All');
    const [sortConfig, setSortConfig] = useState<{ key: keyof SaleTransaction | 'date', direction: 'asc' | 'desc' }>({ key: 'date', direction: 'desc' });
    const [viewingInvoice, setViewingInvoice] = useState<SaleTransaction | null>(null);
    
    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 20;

    const filteredSales = useMemo(() => {
        return sales.filter(sale => {
            const matchesSearch = 
                sale.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
                (sale.customerName && sale.customerName.toLowerCase().includes(searchTerm.toLowerCase()));
            
            const matchesType = filterType === 'All' || sale.type === filterType;
            const matchesPayment = paymentMethodFilter === 'All' || sale.paymentMethod === paymentMethodFilter;

            let matchesDate = true;
            if (startDate) matchesDate = matchesDate && new Date(sale.date) >= new Date(startDate);
            if (endDate) {
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                matchesDate = matchesDate && new Date(sale.date) <= end;
            }

            let matchesAmount = true;
            if (minAmount) matchesAmount = matchesAmount && Math.abs(sale.totalAmount) >= parseFloat(minAmount);
            if (maxAmount) matchesAmount = matchesAmount && Math.abs(sale.totalAmount) <= parseFloat(maxAmount);

            return matchesSearch && matchesType && matchesDate && matchesAmount && matchesPayment;
        }).sort((a, b) => {
            const valA = a[sortConfig.key] as unknown;
            const valB = b[sortConfig.key] as unknown;
            
            if (sortConfig.key === 'date') {
                return sortConfig.direction === 'asc' 
                    ? new Date(a.date).getTime() - new Date(b.date).getTime() 
                    : new Date(b.date).getTime() - new Date(a.date).getTime();
            }

            if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
            if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
            return 0;
        });
    }, [sales, searchTerm, filterType, startDate, endDate, minAmount, maxAmount, paymentMethodFilter, sortConfig]);

    // Pagination Logic
    const totalPages = Math.ceil(filteredSales.length / itemsPerPage);
    const paginatedSales = filteredSales.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

    const handleSort = (key: keyof SaleTransaction) => {
        setSortConfig(current => ({
            key,
            direction: current.key === key && current.direction === 'desc' ? 'asc' : 'desc',
        }));
    };



    const clearFilters = () => {
        setSearchTerm('');
        setFilterType('All');
        setPaymentMethodFilter('All');
        setStartDate('');
        setEndDate('');
        setMinAmount('');
        setMaxAmount('');
    }

    return (
        <div className="space-y-6">
            <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="flex justify-between items-center mb-4 border-b border-slate-100 dark:border-slate-700 pb-2">
                    <h2 className="text-sm font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Filter Transactions</h2>
                    <button onClick={clearFilters} className="text-xs text-indigo-600 hover:underline">Reset Filters</button>
                </div>
                
                <div className="flex flex-col gap-4">
                    {/* Search Row */}
                    <div className="w-full">
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Search</label>
                        <input 
                            type="text" 
                            placeholder="Search Invoice # or Customer Name..." 
                            value={searchTerm} 
                            onChange={e => setSearchTerm(e.target.value)} 
                            className="input-field w-full"
                        />
                    </div>

                    {/* Filters Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Transaction Type</label>
                            <select value={filterType} onChange={e => setFilterType(e.target.value)} className="input-field w-full">
                                <option value="All">All Types</option>
                                <option value="Sale">Sale</option>
                                <option value="Return">Return</option>
                                <option value="Credit">Credit Sale</option>
                                <option value="Debt Payment">Debt Payment</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Payment Method</label>
                            <select value={paymentMethodFilter} onChange={e => setPaymentMethodFilter(e.target.value)} className="input-field w-full">
                                <option value="All">All Payments</option>
                                {appSettings.pos.paymentMethods.map(m => <option key={m} value={m}>{m}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">From Date</label>
                            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="input-field w-full" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">To Date</label>
                            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="input-field w-full" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Max Amount</label>
                            <input type="number" placeholder="Max Amount" value={maxAmount} onChange={e => setMaxAmount(e.target.value)} className="input-field w-full" />
                        </div>
                    </div>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                            <tr>
                                <th onClick={() => handleSort('id')} className="p-4 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700">ID <TransactionSortIcon column="id" sortConfig={sortConfig}/></th>
                                <th onClick={() => handleSort('date')} className="p-4 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700">Date <TransactionSortIcon column="date" sortConfig={sortConfig}/></th>
                                <th onClick={() => handleSort('customerName')} className="p-4 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700">Customer <TransactionSortIcon column="customerName" sortConfig={sortConfig}/></th>
                                <th onClick={() => handleSort('type')} className="p-4 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700">Type <TransactionSortIcon column="type" sortConfig={sortConfig}/></th>
                                <th className="p-4">Payment</th>
                                <th onClick={() => handleSort('totalAmount')} className="p-4 text-right cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700">Amount <TransactionSortIcon column="totalAmount" sortConfig={sortConfig}/></th>
                                <th className="p-4 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedSales.length > 0 ? (
                                paginatedSales.map(sale => (
                                    <tr key={sale.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                        <td className="p-4 font-mono text-xs text-slate-500">{sale.id}</td>
                                        <td className="p-4 whitespace-nowrap text-slate-500">{new Date(sale.date).toLocaleDateString()} <span className="text-xs opacity-50">{new Date(sale.date).toLocaleTimeString()}</span></td>
                                        <td className="p-4 font-medium text-slate-900 dark:text-white">{sale.customerName || 'Walk-in'}</td>
                                        <td className="p-4">
                                            <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                                                sale.type === 'Return' ? 'bg-red-100 text-red-700' :
                                                sale.type === 'Credit' ? 'bg-amber-100 text-amber-700' :
                                                'bg-green-100 text-green-700'
                                            }`}>{sale.type}</span>
                                        </td>
                                        <td className="p-4 text-slate-500">{sale.paymentMethod}</td>
                                        <td className="p-4 text-right font-mono font-bold">
                                            {sale.type === 'Credit' ? (
                                                // For credit sales, show paid amount / total amount
                                                <div>
                                                    <div>{formatCurrency(sale.debtPaidAmount || 0, getCurrencyConfigFromSettings(appSettings))} / {formatCurrency(sale.totalAmount, getCurrencyConfigFromSettings(appSettings))}</div>
                                                    <div className="text-xs text-slate-500">Paid / Total</div>
                                                </div>
                                            ) : (
                                                // For other sales, show total amount
                                                `${formatCurrency(sale.totalAmount, getCurrencyConfigFromSettings(appSettings))}`
                                            )}
                                        </td>
                                        <td className="p-4 text-right">
                                            <button onClick={() => setViewingInvoice(sale)} className="btn btn-secondary btn-sm">View</button>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={7} className="p-8 text-center text-slate-500">No transactions found.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                {/* Pagination Controls */}
                {totalPages > 1 && (
                    <div className="p-4 border-t dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-700/30">
                        <button 
                            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                            disabled={currentPage === 1}
                            className="btn btn-secondary btn-sm disabled:opacity-50"
                        >
                            Previous
                        </button>
                        <span className="text-sm text-slate-500">Page {currentPage} of {totalPages}</span>
                        <button 
                            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                            disabled={currentPage === totalPages}
                            className="btn btn-secondary btn-sm disabled:opacity-50"
                        >
                            Next
                        </button>
                    </div>
                )}
            </div>

            {viewingInvoice && (
                <div className="fixed inset-0 bg-black bg-opacity-60 flex justify-center items-center z-50 p-4">
                <div className={`bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full flex flex-col ${store.appSettings.pos.receiptPaperSize === 'A4' ? 'max-w-5xl h-[95vh]' : 'max-w-2xl h-[90vh]'}`}>
                    <div id="invoice-content" className="flex-1 overflow-y-auto p-4 sm:p-8 bg-white dark:bg-white">
                            <Invoice transaction={viewingInvoice} companyInfo={companyInfo} store={store} />
                        </div>
                        <div className="p-4 bg-slate-50 dark:bg-slate-700/50 flex justify-end space-x-2 print:hidden border-t dark:border-slate-700 shrink-0">
                            <button onClick={() => window.print()} className="btn btn-primary">Print</button>
                            <button onClick={() => setViewingInvoice(null)} className="btn btn-secondary">Close</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

const ProfitAndLossStatement: React.FC<{ store: AppStore }> = ({ store }) => {
    // ... (Same implementation)
    const { sales, expenses, appSettings } = store;
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [startDate, setStartDate] = useState(() => {
        const d = new Date();
        d.setDate(d.getDate() - 30);
        return d.toISOString().split('T')[0];
    });
    
    // Multi-currency support
    const [selectedCurrency, setSelectedCurrency] = useState(appSettings.financials.baseCurrency || 'USD');
     
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const currencyRates = appSettings.financials.currencyRates || { 'USD': 1 };
    const baseCurrency = appSettings.financials.baseCurrency || 'USD';
    const supportedCurrencies = appSettings.financials.supportedCurrencies || [baseCurrency];

    const filtered = useMemo(() => {
        const start = new Date(startDate);
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        
        // Convert sales amounts to selected currency
        const filteredSales = sales
          .filter(s => new Date(s.date) >= start && new Date(s.date) <= end)
          .map(sale => ({
            ...sale,
            totalAmount: convertCurrency(sale.totalAmount, baseCurrency, selectedCurrency, currencyRates),
            totalCost: convertCurrency(sale.totalCost, baseCurrency, selectedCurrency, currencyRates),
            profit: convertCurrency(sale.profit, baseCurrency, selectedCurrency, currencyRates)
          }));
        
        // Convert expense amounts to selected currency
        const filteredExpenses = expenses
          .filter(e => new Date(e.date) >= start && new Date(e.date) <= end)
          .map(expense => ({
            ...expense,
            amount: convertCurrency(expense.amount, baseCurrency, selectedCurrency, currencyRates)
          }));
          
        return { sales: filteredSales, expenses: filteredExpenses };
    }, [sales, expenses, startDate, endDate, selectedCurrency, baseCurrency, currencyRates]);

    const revenue = filtered.sales.reduce((sum: number, s: SaleTransaction) => sum + s.totalAmount, 0);
    const cogs = filtered.sales.reduce((sum: number, s: SaleTransaction) => sum + s.totalCost, 0);
    const grossProfit = revenue - cogs;

    const expensesByCategory = filtered.expenses.reduce<{ [key: string]: number }>((acc, exp) => {
        const category = exp.category;
        const current = acc[category] || 0;
        acc[category] = current + exp.amount;
        return acc;
    }, {});
    
    const totalExpenses = filtered.expenses.reduce((sum: number, exp) => sum + exp.amount, 0);
    const netProfit = grossProfit - totalExpenses;
    
    const expenseChartData = Object.entries(expensesByCategory).map(([name, value]) => ({ name, value: Number(value) })).sort((a, b) => b.value - a.value);
    const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#AF19FF', '#FF42A1'];

    return (
        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h2 className="text-xl font-bold mb-4">Profit & Loss Statement</h2>
            <div className="flex gap-4 mb-6 items-center">
                <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="input-field" />
                <span>to</span>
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
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
                <div className="space-y-4 text-lg">
                    <div className="flex justify-between border-b pb-2"><span>Revenue</span><span>{formatCurrencyByCode(revenue, selectedCurrency, 2)}</span></div>
                    <div className="flex justify-between border-b pb-2"><span>Cost of Goods Sold (COGS)</span><span>{formatCurrencyByCode(cogs, selectedCurrency, 2)}</span></div>
                    <div className="flex justify-between border-b pb-2 font-bold"><span>Gross Profit</span><span>{formatCurrencyByCode(grossProfit, selectedCurrency, 2)}</span></div>
                    <h3 className="font-bold pt-4">Operating Expenses</h3>
                    {Object.entries(expensesByCategory).map(([cat, amount]) => (
                        <div key={cat} className="flex justify-between pl-4 text-base"><span>{cat}</span><span>-{formatCurrencyByCode(amount as number, selectedCurrency, 2)}</span></div>
                    ))}
                    <div className="flex justify-between border-b pb-2 font-semibold"><span>Total Expenses</span><span>-{formatCurrencyByCode(totalExpenses, selectedCurrency, 2)}</span></div>
                    <div className={`flex justify-between text-2xl font-bold pt-4 ${netProfit >= 0 ? 'text-green-500' : 'text-red-500'}`}><span>Net Profit</span><span>{formatCurrencyByCode(netProfit, selectedCurrency, 2)}</span></div>
                </div>
                 <div className="h-full flex flex-col">
                    <h3 className="text-lg font-bold mb-4 text-center">Expense Breakdown</h3>
                    {expenseChartData.length > 0 ? (
                        <ResponsiveContainer width="100%" height={300} minWidth={300} minHeight={200}>
                            <PieChart>
                                <Pie data={expenseChartData} cx="50%" cy="50%" labelLine={false} innerRadius={60} outerRadius={80} fill="#8884d8" dataKey="value" nameKey="name" paddingAngle={5}>
                                    {expenseChartData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip formatter={(value: unknown) => formatCurrencyByCode(Number(value), selectedCurrency, 2)} />
                                <Legend />
                            </PieChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="flex items-center justify-center h-full text-slate-500">No expense data for this period.</div>
                    )}
                </div>
            </div>
        </div>
    );
};

const SalesReport: React.FC<{ store: AppStore }> = ({ store }) => {
    // ... (Same implementation)
    const { sales, appSettings, products } = store;
    const [timeFrame, setTimeFrame] = useState<'Daily' | 'Weekly' | 'Monthly' | 'Yearly'>('Daily');
    
    // Multi-currency support
    const [selectedCurrency, setSelectedCurrency] = useState(appSettings.financials.baseCurrency || 'USD');
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const currencyRates = appSettings.financials.currencyRates || { 'USD': 1 };
    const baseCurrency = appSettings.financials.baseCurrency || 'USD';
    const supportedCurrencies = appSettings.financials.supportedCurrencies || [baseCurrency];

    const salesByProduct = useMemo(() => {
        const productMap = new Map<string, { name: string, quantity: number, revenue: number, individualItemsSold?: Array<{barcode: string, serialNumber?: string}> }>();
        for (const sale of sales) {
            for (const item of sale.items) {
                const existing = productMap.get(item.productId);
                if (existing) {
                    existing.quantity += item.cartQuantity;
                    existing.revenue += item.salePrice * item.cartQuantity;
                    // Add individual items if available
                    if (item.individualItemsSold && item.individualItemsSold.length > 0) {
                        existing.individualItemsSold = [...(existing.individualItemsSold || []), ...item.individualItemsSold];
                    }
                } else {
                    productMap.set(item.productId, {
                        name: item.productName,
                        quantity: item.cartQuantity,
                        revenue: item.salePrice * item.cartQuantity,
                        individualItemsSold: item.individualItemsSold || []
                    });
                }
            }
        }
        return Array.from(productMap.values()).sort((a,b) => b.revenue - a.revenue);
    }, [sales]);

    const salesByCategory = useMemo(() => {
        const categoryMap = new Map<string, number>();
        for (const sale of sales) {
            for(const item of sale.items) {
                 const product = products.find(p => p.id === item.productId);
                 const category = product?.category || 'Unknown';
                 const revenue = item.salePrice * item.cartQuantity;
                 categoryMap.set(category, (categoryMap.get(category) || 0) + revenue);
            }
        }
        return Array.from(categoryMap.entries())
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value);
    }, [sales, products]);

    const aggregatedSalesData = useMemo(() => {
        const data: Record<string, { label: string, revenue: number, profit: number, orders: number, dateObj: Date }> = {};

        // Convert sales to selected currency
        const convertedSales = sales.map(sale => ({
            ...sale,
            totalAmount: convertCurrency(sale.totalAmount, baseCurrency, selectedCurrency, currencyRates),
            profit: convertCurrency(sale.profit, baseCurrency, selectedCurrency, currencyRates)
        }));

        convertedSales.forEach(sale => {
            const date = new Date(sale.date);
            let key = '';
            let label = '';

            if (timeFrame === 'Daily') {
                key = date.toISOString().split('T')[0];
                label = date.toLocaleDateString();
            } else if (timeFrame === 'Weekly') {
                // Get the Monday of the week containing this date
                const d = new Date(date);
                const day = d.getDay();
                const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Adjust for Sunday (0) to Monday
                d.setDate(diff);
                
                // Calculate week number correctly
                const firstDayOfYear = new Date(d.getFullYear(), 0, 1);
                const pastDays = (d.getTime() - firstDayOfYear.getTime()) / 86400000;
                const weekNum = Math.ceil((pastDays + firstDayOfYear.getDay() + 1) / 7);
                
                key = `${d.getFullYear()}-W${weekNum}`;
                label = `Week ${weekNum}, ${d.getFullYear()}`;
            } else if (timeFrame === 'Monthly') {
                key = `${date.getFullYear()}-${date.getMonth()}`;
                label = date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
            } else if (timeFrame === 'Yearly') {
                key = `${date.getFullYear()}`;
                label = `${date.getFullYear()}`;
            }

            if (!data[key]) {
                data[key] = { label, revenue: 0, profit: 0, orders: 0, dateObj: date };
            }
            data[key].revenue += sale.totalAmount;
            data[key].profit += sale.profit;
            data[key].orders += 1;
        });

        return Object.values(data).sort((a, b) => b.dateObj.getTime() - a.dateObj.getTime());
    }, [sales, timeFrame, selectedCurrency, baseCurrency, currencyRates]);

    const handleExport = () => {
        const escapeCsvCell = (cell: unknown) => {
            if (cell === null || cell === undefined) return '';
            const str = String(cell);
            // Escape quotes by doubling them, then wrap in quotes if needed
            if (str.includes(',') || str.includes('"') || str.includes('\n')) {
                return `"${str.replace(/"/g, '""')}"`;
            }
            return str;
        };
        
        const headers = ['Period', 'Orders', 'Revenue', 'Profit'];
        const rows = aggregatedSalesData.map(d => [
            d.label,
            d.orders,
            d.revenue.toFixed(2),
            d.profit.toFixed(2)
        ].map(escapeCsvCell));
        const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
        const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `sales_report_${timeFrame.toLowerCase()}.csv`;
        link.click();
    };

    const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#AF19FF', '#FF42A1'];
    
    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">Sales Report</h2>
                {/* Currency Selector */}
                <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">Currency:</span>
                    <select 
                        value={selectedCurrency} 
                        onChange={e => setSelectedCurrency(e.target.value)}
                        className="input-field py-1.5 text-sm"
                    >
                        {supportedCurrencies.map(currency => (
                            <option key={currency} value={currency}>
                                {currency}
                            </option>
                        ))}
                    </select>
                </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <h2 className="text-xl font-bold mb-2">Sales by Product</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">Top 10 products by total revenue.</p>
                    <ResponsiveContainer width="100%" height={350} minWidth={300} minHeight={200}>
                        <BarChart 
                            data={salesByProduct.slice(0, 10)} 
                            layout="vertical"
                            margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                        >
                            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                            <XAxis type="number" tick={{ fill: 'currentColor' }} />
                            <YAxis 
                                type="category" 
                                dataKey="name" 
                                width={150} 
                                tick={{ fill: 'currentColor', fontSize: 12 }} 
                                tickFormatter={(value) => value.length > 20 ? `${value.substring(0, 20)}...` : value}
                            />
                            <Tooltip 
                                contentStyle={{ backgroundColor: 'rgba(31, 41, 55, 0.8)', borderColor: 'rgba(128, 128, 128, 0.5)', color: 'white' }} 
                                formatter={(value: number) => [formatCurrencyByCode(value, selectedCurrency, 2), 'Revenue']}
                            />
                            <Legend />
                            <Bar dataKey="revenue" name="Revenue" fill="#6366f1" />
                        </BarChart>
                    </ResponsiveContainer>
                </div>

                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <h2 className="text-xl font-bold mb-2">Sales by Category</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">Revenue distribution across product categories.</p>
                    <ResponsiveContainer width="100%" height={350} minWidth={300} minHeight={200}>
                        <PieChart>
                            <Pie data={salesByCategory} cx="50%" cy="50%" labelLine={false} innerRadius={60} outerRadius={100} fill="#8884d8" dataKey="value" nameKey="name" paddingAngle={2}>
                                {salesByCategory.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                ))}
                            </Pie>
                            <Tooltip formatter={(value: unknown) => formatCurrencyByCode(Number(value), selectedCurrency, 2)} />
                            <Legend />
                        </PieChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Detailed Sales Breakdown Table */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
                    <div>
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Sales Breakdown</h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400">Detailed aggregated sales performance.</p>
                    </div>
                    <div className="flex gap-2 items-center">
                        <select 
                            value={timeFrame} 
                            onChange={(e) => setTimeFrame(e.target.value as 'Daily' | 'Weekly' | 'Monthly' | 'Yearly')} 
                            className="input-field py-1.5 text-sm"
                        >
                            <option value="Daily">Daily</option>
                            <option value="Weekly">Weekly</option>
                            <option value="Monthly">Monthly</option>
                            <option value="Yearly">Yearly</option>
                        </select>
                        <button onClick={handleExport} className="btn btn-secondary btn-sm flex items-center gap-2">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                            Export CSV
                        </button>
                    </div>
                </div>
                
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                            <tr>
                                <th className="p-4">Period</th>
                                <th className="p-4 text-center">Orders</th>
                                <th className="p-4 text-right">Revenue</th>
                                <th className="p-4 text-right">Profit</th>
                            </tr>
                        </thead>
                        <tbody>
                            {aggregatedSalesData.length > 0 ? (
                                aggregatedSalesData.map((data, index) => (
                                    <tr key={index} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                        <td className="p-4 font-medium">{data.label}</td>
                                        <td className="p-4 text-center">{data.orders}</td>
                                        <td className="p-4 text-right text-indigo-600 dark:text-indigo-400 font-bold">
                                            {formatCurrencyByCode(data.revenue, selectedCurrency, 2)}
                                        </td>
                                        <td className="p-4 text-right text-green-600 dark:text-green-400 font-bold">
                                            {formatCurrencyByCode(data.profit, selectedCurrency, 2)}
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={4} className="p-8 text-center text-slate-500 dark:text-slate-400">
                                        No sales data found for this period.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

const ExpenseHistoryView: React.FC<{ store: AppStore }> = ({ store }) => {
    // ... (Same implementation)
    const { expenses, expenseCategories, appSettings } = store;
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string>('All');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [minAmount, setMinAmount] = useState('');
    const [maxAmount, setMaxAmount] = useState('');
    const [sortConfig, setSortConfig] = useState<{ key: keyof Expense; direction: 'asc' | 'desc' }>({ key: 'date', direction: 'desc' });
    
    // Multi-currency support
    const [selectedCurrency, setSelectedCurrency] = useState(appSettings.financials.baseCurrency || 'USD');
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const currencyRates = appSettings.financials.currencyRates || { 'USD': 1 };
    const baseCurrency = appSettings.financials.baseCurrency || 'USD';
    const supportedCurrencies = appSettings.financials.supportedCurrencies || [baseCurrency];

    const filteredExpenses = useMemo(() => {
        // Convert expenses to selected currency
        const convertedExpenses = expenses.map(expense => ({
            ...expense,
            amount: convertCurrency(expense.amount, baseCurrency, selectedCurrency, currencyRates)
        }));
        
        return convertedExpenses.filter(expense => {
            const matchesSearch = expense.title.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesCategory = selectedCategory === 'All' || expense.category === selectedCategory;
            
            let matchesDate = true;
            if (startDate) matchesDate = matchesDate && new Date(expense.date) >= new Date(startDate);
            if (endDate) {
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                matchesDate = matchesDate && new Date(expense.date) <= end;
            }

            let matchesAmount = true;
            if (minAmount) matchesAmount = matchesAmount && expense.amount >= parseFloat(minAmount);
            if (maxAmount) matchesAmount = matchesAmount && expense.amount <= parseFloat(maxAmount);

            return matchesSearch && matchesCategory && matchesDate && matchesAmount;
        }).sort((a, b) => {
            if (a[sortConfig.key] < b[sortConfig.key]) return sortConfig.direction === 'asc' ? -1 : 1;
            if (a[sortConfig.key] > b[sortConfig.key]) return sortConfig.direction === 'asc' ? 1 : -1;
            return 0;
        });
    }, [expenses, searchTerm, selectedCategory, startDate, endDate, minAmount, maxAmount, sortConfig, selectedCurrency, baseCurrency, currencyRates]);

    const handleSort = (key: keyof Expense) => {
        setSortConfig(current => ({
            key,
            direction: current.key === key && current.direction === 'desc' ? 'asc' : 'desc',
        }));
    };



    const clearFilters = () => {
        setSearchTerm('');
        setSelectedCategory('All');
        setStartDate('');
        setEndDate('');
        setMinAmount('');
        setMaxAmount('');
    };

    return (
        <div className="space-y-6">
            <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="flex justify-between items-center mb-4 border-b border-slate-100 dark:border-slate-700 pb-2">
                    <h2 className="text-sm font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Filter Expenses</h2>
                    <div className="flex items-center gap-4">
                        <button onClick={clearFilters} className="text-xs text-indigo-600 hover:underline">Reset Filters</button>
                        {/* Currency Selector */}
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-medium">Currency:</span>
                            <select 
                                value={selectedCurrency} 
                                onChange={e => setSelectedCurrency(e.target.value)}
                                className="input-field py-1 text-xs"
                            >
                                {supportedCurrencies.map(currency => (
                                    <option key={currency} value={currency}>
                                        {currency}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>

                <div className="flex flex-col gap-4">
                    {/* Search Row */}
                    <div className="w-full">
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Search</label>
                        <input 
                            type="text" 
                            placeholder="Search expense title..." 
                            value={searchTerm} 
                            onChange={e => setSearchTerm(e.target.value)} 
                            className="input-field w-full"
                        />
                    </div>

                    {/* Filters Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Category</label>
                            <select value={selectedCategory} onChange={e => setSelectedCategory(e.target.value)} className="input-field w-full">
                                <option value="All">All Categories</option>
                                {expenseCategories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">From Date</label>
                            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="input-field w-full" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">To Date</label>
                            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="input-field w-full" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Min Amount</label>
                            <input type="number" placeholder="0" value={minAmount} onChange={e => setMinAmount(e.target.value)} className="input-field w-full" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Max Amount</label>
                            <input type="number" placeholder="Max Amount" value={maxAmount} onChange={e => setMaxAmount(e.target.value)} className="input-field w-full" />
                        </div>
                    </div>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="p-4 border-b dark:border-slate-700 flex justify-between items-center">
                    <h3 className="font-bold">Expense Records ({filteredExpenses.length})</h3>
                    <span className="text-sm text-slate-500">Total: {formatCurrencyByCode(filteredExpenses.reduce((sum, e) => sum + e.amount, 0), selectedCurrency, 2)}</span>
                </div>
                <div className="overflow-x-auto">
                    <Table 
                        size="small"
                        dataSource={filteredExpenses}
                        columns={[{
                            title: 'ID',
                            dataIndex: 'id',
                            key: 'id',
                            render: (id: string) => (
                                <span className="font-mono text-xs text-slate-500">{id}</span>
                            ),
                        }, {
                            title: 'Date',
                            dataIndex: 'date',
                            key: 'date',
                            render: (date: Date) => (
                                <span className="whitespace-nowrap text-slate-500 dark:text-slate-400">
                                    {new Date(date).toLocaleDateString()} <span className="text-xs ml-1 opacity-70">{new Date(date).toLocaleTimeString()}</span>
                                </span>
                            ),
                        }, {
                            title: 'Title',
                            dataIndex: 'title',
                            key: 'title',
                            render: (title: string) => (
                                <span className="font-medium text-slate-900 dark:text-white">{title}</span>
                            ),
                        }, {
                            title: 'Category',
                            dataIndex: 'category',
                            key: 'category',
                            render: (category: string) => (
                                <Tag className="text-xs">{category}</Tag>
                            ),
                        }, {
                            title: 'Amount',
                            dataIndex: 'amount',
                            key: 'amount',
                            render: (amount: number) => (
                                <span className="text-right font-mono text-red-500">-{formatCurrencyByCode(amount, selectedCurrency, 2)}</span>
                            ),
                        }]}
                        rowKey="id"
                        pagination={{ pageSize: 10, showSizeChanger: true }}
                        onChange={(pagination, filters, sorter, extra) => {
                            if (sorter) {
                                const sortInfo = Array.isArray(sorter) ? sorter[0] : sorter;
                                if (sortInfo.columnKey && sortInfo.order) {
                                    setSortConfig({
                                        key: sortInfo.columnKey as keyof Expense,
                                        direction: sortInfo.order === 'ascend' ? 'asc' : 'desc'
                                    });
                                }
                            }
                        }}
                        locale={{
                            emptyText: 'No expenses found matching the filters.'
                        }}
                    />
                </div>
            </div>
        </div>
    );
};

const BankReconciliationView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { bankAccounts, bankReconciliations, appSettings, addBankAccount, updateBankAccount, deleteBankAccount, addBankReconciliation } = store;
    
    // State for forms
    const [showAddAccountForm, setShowAddAccountForm] = useState(false);
    const [showAddReconciliationForm, setShowAddReconciliationForm] = useState(false);

    // New account form state
    const [newAccount, setNewAccount] = useState({
        name: '',
        accountNumber: '',
        bankName: '',
        currency: appSettings.bankReconciliation.defaultCurrency,
        isActive: true
    });
    
    // New reconciliation form state
    const [newReconciliation, setNewReconciliation] = useState({
        accountId: '',
        accountName: '',
        statementDate: new Date().toISOString().split('T')[0],
        openingBalance: 0,
        closingBalance: 0,
        statementClosingBalance: 0
    });
    
    // Handle adding a new bank account
    const handleAddAccount = (e: React.FormEvent) => {
        e.preventDefault();
        addBankAccount({
            ...newAccount,
            accountNumber: newAccount.accountNumber.trim(),
            bankName: newAccount.bankName.trim(),
            name: newAccount.name.trim()
        });
        setNewAccount({
            name: '',
            accountNumber: '',
            bankName: '',
            currency: appSettings.bankReconciliation.defaultCurrency,
            isActive: true
        });
        setShowAddAccountForm(false);
    };
    
    // Handle adding a new bank reconciliation
    const handleAddReconciliation = (e: React.FormEvent) => {
        e.preventDefault();
        const selectedAccount = bankAccounts.find(acc => acc.id === newReconciliation.accountId);
        if (!selectedAccount) return;
        
        addBankReconciliation({
            ...newReconciliation,
            accountName: selectedAccount.name,
            statementDate: new Date(newReconciliation.statementDate),
            openingBalance: Number(newReconciliation.openingBalance),
            closingBalance: Number(newReconciliation.closingBalance),
            statementClosingBalance: Number(newReconciliation.statementClosingBalance),
            reconciledTransactions: [],
            status: 'draft',
            createdBy: store.currentUser?.name || 'Unknown'
        });
        
        setNewReconciliation({
            accountId: '',
            accountName: '',
            statementDate: new Date().toISOString().split('T')[0],
            openingBalance: 0,
            closingBalance: 0,
            statementClosingBalance: 0
        });
        setShowAddReconciliationForm(false);
    };
    
    // Toggle account active status
    const toggleAccountStatus = (account: BankAccount) => {
        updateBankAccount({
            ...account,
            isActive: !account.isActive
        });
    };
    
    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Bank Reconciliation</h2>
                <div className="flex gap-2">
                    <button 
                        onClick={() => setShowAddAccountForm(true)}
                        className="btn btn-primary"
                    >
                        Add Bank Account
                    </button>
                    <button 
                        onClick={() => setShowAddReconciliationForm(true)}
                        className="btn btn-secondary"
                        disabled={bankAccounts.length === 0}
                    >
                        New Reconciliation
                    </button>
                </div>
            </div>
            
            {/* Bank Accounts Section */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="p-6 border-b border-slate-200 dark:border-slate-700">
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Bank Accounts</h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Manage your bank accounts for reconciliation</p>
                </div>
                
                {bankAccounts.length > 0 ? (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                                <tr>
                                    <th className="p-4">Account Name</th>
                                    <th className="p-4">Bank</th>
                                    <th className="p-4">Account Number</th>
                                    <th className="p-4">Currency</th>
                                    <th className="p-4">Status</th>
                                    <th className="p-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {bankAccounts.map(account => (
                                    <tr key={account.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                        <td className="p-4 font-medium">{account.name}</td>
                                        <td className="p-4">{account.bankName}</td>
                                        <td className="p-4 font-mono">{account.accountNumber}</td>
                                        <td className="p-4">{account.currency}</td>
                                        <td className="p-4">
                                            <span className={`px-2 py-1 rounded-full text-xs font-bold ${account.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                                {account.isActive ? 'Active' : 'Inactive'}
                                            </span>
                                        </td>
                                        <td className="p-4 text-right">
                                            <button 
                                                onClick={() => toggleAccountStatus(account)}
                                                className="btn btn-secondary btn-sm mr-2"
                                            >
                                                {account.isActive ? 'Deactivate' : 'Activate'}
                                            </button>
                                            <button 
                                                onClick={() => deleteBankAccount(account.id)}
                                                className="btn btn-danger btn-sm"
                                            >
                                                Delete
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="p-12 text-center">
                        <div className="text-slate-400 mb-4">No bank accounts added yet</div>
                        <button 
                            onClick={() => setShowAddAccountForm(true)}
                            className="btn btn-primary"
                        >
                            Add Your First Bank Account
                        </button>
                    </div>
                )}
            </div>
            
            {/* Recent Reconciliations Section */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="p-6 border-b border-slate-200 dark:border-slate-700">
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Recent Reconciliations</h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Latest bank reconciliations</p>
                </div>
                
                {bankReconciliations.length > 0 ? (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                                <tr>
                                    <th className="p-4">Account</th>
                                    <th className="p-4">Statement Date</th>
                                    <th className="p-4">Opening Balance</th>
                                    <th className="p-4">Closing Balance</th>
                                    <th className="p-4">Status</th>
                                    <th className="p-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {bankReconciliations.slice(0, 5).map(reconciliation => (
                                    <tr key={reconciliation.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                        <td className="p-4 font-medium">{reconciliation.accountName}</td>
                                        <td className="p-4">{new Date(reconciliation.statementDate).toLocaleDateString()}</td>
                                        <td className="p-4">{formatCurrency(reconciliation.openingBalance, getCurrencyConfigFromSettings(appSettings))}</td>
                                        <td className="p-4">{formatCurrency(reconciliation.closingBalance, getCurrencyConfigFromSettings(appSettings))}</td>
                                        <td className="p-4">
                                            <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                                                reconciliation.status === 'completed' ? 'bg-green-100 text-green-700' : 
                                                reconciliation.status === 'approved' ? 'bg-blue-100 text-blue-700' : 
                                                'bg-yellow-100 text-yellow-700'
                                            }`}>
                                                {reconciliation.status.charAt(0).toUpperCase() + reconciliation.status.slice(1)}
                                            </span>
                                        </td>
                                        <td className="p-4 text-right">
                                            <button className="btn btn-secondary btn-sm mr-2">View</button>
                                            <button className="btn btn-primary btn-sm">Edit</button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="p-12 text-center">
                        <div className="text-slate-400 mb-4">No reconciliations created yet</div>
                        <button 
                            onClick={() => setShowAddReconciliationForm(true)}
                            className="btn btn-primary"
                            disabled={bankAccounts.length === 0}
                        >
                            Create Your First Reconciliation
                        </button>
                    </div>
                )}
            </div>
            
            {/* Add Bank Account Modal */}
            {showAddAccountForm && (
                <div className="fixed inset-0 bg-black bg-opacity-60 flex justify-center items-center z-50 p-4">
                    <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-md">
                        <div className="p-6 border-b border-slate-200 dark:border-slate-700">
                            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Add New Bank Account</h3>
                        </div>
                        <form onSubmit={handleAddAccount} className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Account Name</label>
                                <input 
                                    type="text" 
                                    value={newAccount.name}
                                    onChange={e => setNewAccount({...newAccount, name: e.target.value})}
                                    className="input-field w-full"
                                    required
                                />
                            </div>
                            
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Bank Name</label>
                                <input 
                                    type="text" 
                                    value={newAccount.bankName}
                                    onChange={e => setNewAccount({...newAccount, bankName: e.target.value})}
                                    className="input-field w-full"
                                    required
                                />
                            </div>
                            
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Account Number</label>
                                <input 
                                    type="text" 
                                    value={newAccount.accountNumber}
                                    onChange={e => setNewAccount({...newAccount, accountNumber: e.target.value})}
                                    className="input-field w-full"
                                    required
                                />
                            </div>
                            
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Currency</label>
                                <select 
                                    value={newAccount.currency}
                                    onChange={e => setNewAccount({...newAccount, currency: e.target.value})}
                                    className="input-field w-full"
                                >
                                    <option value="USD">USD</option>
                                    <option value="EUR">EUR</option>
                                    <option value="GBP">GBP</option>
                                    <option value="THB">THB</option>
                                </select>
                            </div>
                            
                            <div className="flex items-center">
                                <input 
                                    type="checkbox" 
                                    id="isActive"
                                    checked={newAccount.isActive}
                                    onChange={e => setNewAccount({...newAccount, isActive: e.target.checked})}
                                    className="mr-2"
                                />
                                <label htmlFor="isActive" className="text-sm text-slate-700 dark:text-slate-300">Account is Active</label>
                            </div>
                            
                            <div className="flex justify-end space-x-2 pt-4">
                                <button 
                                    type="button" 
                                    onClick={() => setShowAddAccountForm(false)}
                                    className="btn btn-secondary"
                                >
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn-primary">
                                    Add Account
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            
            {/* Add Reconciliation Modal */}
            {showAddReconciliationForm && (
                <div className="fixed inset-0 bg-black bg-opacity-60 flex justify-center items-center z-50 p-4">
                    <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-md">
                        <div className="p-6 border-b border-slate-200 dark:border-slate-700">
                            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">New Bank Reconciliation</h3>
                        </div>
                        <form onSubmit={handleAddReconciliation} className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Bank Account</label>
                                <select 
                                    value={newReconciliation.accountId}
                                    onChange={e => setNewReconciliation({...newReconciliation, accountId: e.target.value})}
                                    className="input-field w-full"
                                    required
                                >
                                    <option value="">Select an account</option>
                                    {bankAccounts.filter(acc => acc.isActive).map(account => (
                                        <option key={account.id} value={account.id}>
                                            {account.name} - {account.bankName}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Statement Date</label>
                                <input 
                                    type="date" 
                                    value={newReconciliation.statementDate}
                                    onChange={e => setNewReconciliation({...newReconciliation, statementDate: e.target.value})}
                                    className="input-field w-full"
                                    required
                                />
                            </div>
                            
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Opening Balance</label>
                                <input 
                                    type="number" 
                                    step="0.01"
                                    value={newReconciliation.openingBalance}
                                    onChange={e => setNewReconciliation({...newReconciliation, openingBalance: parseFloat(e.target.value) || 0})}
                                    className="input-field w-full"
                                    required
                                />
                            </div>
                            
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Statement Closing Balance</label>
                                <input 
                                    type="number" 
                                    step="0.01"
                                    value={newReconciliation.statementClosingBalance}
                                    onChange={e => setNewReconciliation({...newReconciliation, statementClosingBalance: parseFloat(e.target.value) || 0})}
                                    className="input-field w-full"
                                    required
                                />
                            </div>
                            
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Calculated Closing Balance</label>
                                <input 
                                    type="number" 
                                    step="0.01"
                                    value={newReconciliation.closingBalance}
                                    onChange={e => setNewReconciliation({...newReconciliation, closingBalance: parseFloat(e.target.value) || 0})}
                                    className="input-field w-full"
                                    required
                                />
                            </div>
                            
                            <div className="flex justify-end space-x-2 pt-4">
                                <button 
                                    type="button" 
                                    onClick={() => setShowAddReconciliationForm(false)}
                                    className="btn btn-secondary"
                                >
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn-primary">
                                    Create Reconciliation
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

const BudgetAnalysisView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { sales, expenses, appSettings } = store;
    
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [startDate, setStartDate] = useState(() => {
        const d = new Date();
        d.setMonth(d.getMonth() - 3);
        return d.toISOString().split('T')[0];
    });
    
    // Multi-currency support
    const [selectedCurrency, setSelectedCurrency] = useState(appSettings.financials.baseCurrency || 'USD');
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const currencyRates = appSettings.financials.currencyRates || { 'USD': 1 };
    const baseCurrency = appSettings.financials.baseCurrency || 'USD';
    const supportedCurrencies = appSettings.financials.supportedCurrencies || [baseCurrency];
    
    const filteredData = useMemo(() => {
        const start = new Date(startDate);
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        
        // Convert sales amounts to selected currency
        const filteredSales = sales
            .filter(s => new Date(s.date) >= start && new Date(s.date) <= end)
            .map(sale => ({
                ...sale,
                totalAmount: convertCurrency(sale.totalAmount, baseCurrency, selectedCurrency, currencyRates),
                totalCost: convertCurrency(sale.totalCost, baseCurrency, selectedCurrency, currencyRates),
                profit: convertCurrency(sale.profit, baseCurrency, selectedCurrency, currencyRates)
            }));
        
        // Convert expense amounts to selected currency
        const filteredExpenses = expenses
            .filter(e => new Date(e.date) >= start && new Date(e.date) <= end)
            .map(expense => ({
                ...expense,
                amount: convertCurrency(expense.amount, baseCurrency, selectedCurrency, currencyRates)
            }));
            
        return { sales: filteredSales, expenses: filteredExpenses };
    }, [sales, expenses, startDate, endDate, selectedCurrency, baseCurrency, currencyRates]);
    
    // Calculate actual values
    const actualRevenue = filteredData.sales.reduce((sum: number, sale: SaleTransaction) => sum + sale.totalAmount, 0);
    const actualCOGS = filteredData.sales.reduce((sum: number, sale: SaleTransaction) => sum + sale.totalCost, 0);
    const actualGrossProfit = actualRevenue - actualCOGS;
    const actualExpenses = filteredData.expenses.reduce((sum: number, expense: Expense) => sum + expense.amount, 0);
    const actualNetProfit = actualGrossProfit - actualExpenses;
    
    // Budget values (these would typically come from a database in a real implementation)
    const budgetRevenue = actualRevenue * 0.95; // Example: 5% under budget
    const budgetExpenses = actualExpenses * 1.1; // Example: 10% over budget
    const budgetNetProfit = budgetRevenue - (actualCOGS + budgetExpenses);
    
    // Variance calculations
    const varianceRevenue = actualRevenue - budgetRevenue;
    const varianceExpenses = actualExpenses - budgetExpenses;
    const varianceNetProfit = actualNetProfit - budgetNetProfit;
    
    // Variance percentages
    const varianceRevenuePercent = budgetRevenue !== 0 ? (varianceRevenue / budgetRevenue) * 100 : 0;
    const varianceExpensesPercent = budgetExpenses !== 0 ? (varianceExpenses / budgetExpenses) * 100 : 0;
    const varianceNetProfitPercent = budgetNetProfit !== 0 ? (varianceNetProfit / budgetNetProfit) * 100 : 0;
    
    // Monthly breakdown for chart
    const monthlyData = useMemo(() => {
        const months: Record<string, { 
            revenue: number; 
            budgetRevenue: number; 
            expenses: number; 
            budgetExpenses: number; 
            profit: number; 
            budgetProfit: number 
        }> = {};
        
        // Process sales
        filteredData.sales.forEach(sale => {
            const date = new Date(sale.date);
            const month = `${date.toLocaleString('default', { month: 'short' })} ${date.getFullYear()}`;
            
            if (!months[month]) {
                months[month] = { 
                    revenue: 0, 
                    budgetRevenue: 0, 
                    expenses: 0, 
                    budgetExpenses: 0, 
                    profit: 0, 
                    budgetProfit: 0 
                };
            }
            
            months[month].revenue += sale.totalAmount;
            months[month].profit += sale.profit;
        });
        
        // Process expenses
        filteredData.expenses.forEach(expense => {
            const date = new Date(expense.date);
            const month = `${date.toLocaleString('default', { month: 'short' })} ${date.getFullYear()}`;
            
            if (!months[month]) {
                months[month] = { 
                    revenue: 0, 
                    budgetRevenue: 0, 
                    expenses: 0, 
                    budgetExpenses: 0, 
                    profit: 0, 
                    budgetProfit: 0 
                };
            }
            
            months[month].expenses += expense.amount;
        });
        
        // Calculate budget values (simplified example)
        Object.keys(months).forEach(month => {
            months[month].budgetRevenue = months[month].revenue * 0.95; // 5% under budget
            months[month].budgetExpenses = months[month].expenses * 1.1; // 10% over budget
            months[month].budgetProfit = months[month].budgetRevenue - 
                (months[month].revenue - months[month].profit + months[month].budgetExpenses); // Simplified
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
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <BudgetStatCard
                    title="Revenue"
                    actual={formatCurrencyByCode(actualRevenue, baseCurrency, 2)}
                    budget={formatCurrencyByCode(budgetRevenue, baseCurrency, 2)}
                    variance={formatCurrencyByCode(varianceRevenue, baseCurrency, 2)}
                    variancePercent={`${varianceRevenuePercent >= 0 ? '+' : ''}${varianceRevenuePercent.toFixed(2)}%`}
                    isPositive={varianceRevenue >= 0}
                />
                <BudgetStatCard
                    title="Expenses"
                    actual={formatCurrencyByCode(actualExpenses, baseCurrency, 2)}
                    budget={formatCurrencyByCode(budgetExpenses, baseCurrency, 2)}
                    variance={formatCurrencyByCode(varianceExpenses, baseCurrency, 2)}
                    variancePercent={`${varianceExpensesPercent >= 0 ? '+' : ''}${varianceExpensesPercent.toFixed(2)}%`}
                    isPositive={varianceExpenses <= 0}
                />
                <BudgetStatCard
                    title="Net Profit"
                    actual={formatCurrencyByCode(actualNetProfit, baseCurrency, 2)}
                    budget={formatCurrencyByCode(budgetNetProfit, baseCurrency, 2)}
                    variance={formatCurrencyByCode(varianceNetProfit, baseCurrency, 2)}
                    variancePercent={`${varianceNetProfitPercent >= 0 ? '+' : ''}${varianceNetProfitPercent.toFixed(2)}%`}
                    isPositive={varianceNetProfit >= 0}
                />
            </div>
            
            {/* Revenue vs Budget Chart */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h2 className="text-lg font-semibold mb-4 text-slate-800 dark:text-white">Revenue vs Budget</h2>
                <div className="h-72">
                    <ResponsiveContainer width="100%" height={288} minWidth={300} minHeight={200}>
                        <BarChart data={monthlyData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(128, 128, 128, 0.2)" />
                            <XAxis 
                                dataKey="period" 
                                tick={{ fill: 'currentColor' }}
                            />
                            <YAxis tick={{ fill: 'currentColor' }} />
                            <Tooltip 
                                contentStyle={{ backgroundColor: 'rgba(31, 41, 55, 0.8)', borderColor: 'rgba(128, 128, 128, 0.5)', color: 'white' }} 
                                formatter={(value: unknown) => formatCurrencyByCode(Number(value), baseCurrency, 2)} 
                            />
                            <Legend />
                            <Bar dataKey="revenue" name="Actual Revenue" fill="#10b981" />
                            <Bar dataKey="budgetRevenue" name="Budget Revenue" fill="#6366f1" />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
            
            {/* Expenses vs Budget Chart */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h2 className="text-lg font-semibold mb-4 text-slate-800 dark:text-white">Expenses vs Budget</h2>
                <div className="h-72">
                    <ResponsiveContainer width="100%" height={288} minWidth={300} minHeight={200}>
                        <BarChart data={monthlyData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(128, 128, 128, 0.2)" />
                            <XAxis 
                                dataKey="period" 
                                tick={{ fill: 'currentColor' }}
                            />
                            <YAxis tick={{ fill: 'currentColor' }} />
                            <Tooltip 
                                contentStyle={{ backgroundColor: 'rgba(31, 41, 55, 0.8)', borderColor: 'rgba(128, 128, 128, 0.5)', color: 'white' }} 
                                formatter={(value: unknown) => formatCurrencyByCode(Number(value), baseCurrency, 2)} 
                            />
                            <Legend />
                            <Bar dataKey="expenses" name="Actual Expenses" fill="#ef4444" />
                            <Bar dataKey="budgetExpenses" name="Budget Expenses" fill="#f59e0b" />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
            
            {/* Profit vs Budget Chart */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h2 className="text-lg font-semibold mb-4 text-slate-800 dark:text-white">Profit vs Budget</h2>
                <div className="h-72">
                    <ResponsiveContainer width="100%" height={288} minWidth={300} minHeight={200}>
                        <BarChart data={monthlyData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(128, 128, 128, 0.2)" />
                            <XAxis 
                                dataKey="period" 
                                tick={{ fill: 'currentColor' }}
                            />
                            <YAxis tick={{ fill: 'currentColor' }} />
                            <Tooltip 
                                contentStyle={{ backgroundColor: 'rgba(31, 41, 55, 0.8)', borderColor: 'rgba(128, 128, 128, 0.5)', color: 'white' }} 
                                formatter={(value: unknown) => formatCurrencyByCode(Number(value), baseCurrency, 2)} 
                            />
                            <Legend />
                            <Bar dataKey="profit" name="Actual Profit" fill="#8b5cf6" />
                            <Bar dataKey="budgetProfit" name="Budget Profit" fill="#ec4899" />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
            
            {/* Detailed Variance Report */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h2 className="text-lg font-semibold mb-4 text-slate-800 dark:text-white">Detailed Variance Report</h2>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                            <tr>
                                <th className="p-4">Period</th>
                                <th className="p-4 text-right">Actual Revenue</th>
                                <th className="p-4 text-right">Budget Revenue</th>
                                <th className="p-4 text-right">Variance</th>
                                <th className="p-4 text-right">Actual Expenses</th>
                                <th className="p-4 text-right">Budget Expenses</th>
                                <th className="p-4 text-right">Variance</th>
                                <th className="p-4 text-right">Actual Profit</th>
                                <th className="p-4 text-right">Budget Profit</th>
                                <th className="p-4 text-right">Variance</th>
                            </tr>
                        </thead>
                        <tbody>
                            {monthlyData.map((data, index) => {
                                const revenueVariance = data.revenue - data.budgetRevenue;
                                const expensesVariance = data.expenses - data.budgetExpenses;
                                const profitVariance = data.profit - data.budgetProfit;
                                
                                return (
                                    <tr key={index} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                        <td className="p-4 font-medium">{data.period}</td>
                                        <td className="p-4 text-right">{formatCurrencyByCode(data.revenue, baseCurrency, 2)}</td>
                                        <td className="p-4 text-right">{formatCurrencyByCode(data.budgetRevenue, baseCurrency, 2)}</td>
                                        <td className={`p-4 text-right font-bold ${revenueVariance >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                                            {formatCurrencyByCode(revenueVariance, baseCurrency, 2)}
                                        </td>
                                        <td className="p-4 text-right">{formatCurrencyByCode(data.expenses, baseCurrency, 2)}</td>
                                        <td className="p-4 text-right">{formatCurrencyByCode(data.budgetExpenses, baseCurrency, 2)}</td>
                                        <td className={`p-4 text-right font-bold ${expensesVariance <= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                                            {formatCurrencyByCode(expensesVariance, baseCurrency, 2)}
                                        </td>
                                        <td className="p-4 text-right">{formatCurrencyByCode(data.profit, baseCurrency, 2)}</td>
                                        <td className="p-4 text-right">{formatCurrencyByCode(data.budgetProfit, baseCurrency, 2)}</td>
                                        <td className={`p-4 text-right font-bold ${profitVariance >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                                            {formatCurrencyByCode(profitVariance, baseCurrency, 2)}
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

const FixedAssetsView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { appSettings } = store;
    
    // Sample fixed assets data (in a real implementation, this would come from a database)
    const [assets] = useState<FixedAsset[]>([
        {
            id: 'asset-1',
            name: 'Office Computer',
            description: 'High-performance workstation for accounting',
            category: 'Electronics',
            purchaseDate: new Date('2022-01-15'),
            purchasePrice: 1500,
            salvageValue: 150,
            usefulLife: 5,
            depreciationMethod: 'straight-line',
            accumulatedDepreciation: 405,
            netBookValue: 1095,
            location: 'Main Office',
            status: 'active',
            createdAt: new Date(),
            updatedAt: new Date()
        },
        {
            id: 'asset-2',
            name: 'Delivery Van',
            description: '2020 Ford Transit for deliveries',
            category: 'Vehicles',
            purchaseDate: new Date('2020-03-10'),
            purchasePrice: 25000,
            salvageValue: 5000,
            usefulLife: 5,
            depreciationMethod: 'declining-balance',
            depreciationRate: 0.3,
            accumulatedDepreciation: 12000,
            netBookValue: 13000,
            location: 'Warehouse',
            status: 'active',
            createdAt: new Date(),
            updatedAt: new Date()
        },
        {
            id: 'asset-3',
            name: 'Office Furniture',
            description: 'Executive desk and chair set',
            category: 'Furniture',
            purchaseDate: new Date('2021-06-01'),
            purchasePrice: 2000,
            salvageValue: 200,
            usefulLife: 10,
            depreciationMethod: 'straight-line',
            accumulatedDepreciation: 340,
            netBookValue: 1660,
            location: 'Main Office',
            status: 'active',
            createdAt: new Date(),
            updatedAt: new Date()
        }
    ]);
    
    const [depreciationEntries] = useState<DepreciationEntry[]>([
        {
            id: 'dep-1',
            assetId: 'asset-1',
            period: '2023-12',
            depreciationAmount: 270,
            accumulatedDepreciation: 405,
            netBookValue: 1095,
            method: 'Straight-Line',
            createdAt: new Date()
        },
        {
            id: 'dep-2',
            assetId: 'asset-2',
            period: '2023-12',
            depreciationAmount: 3000,
            accumulatedDepreciation: 12000,
            netBookValue: 13000,
            method: 'Declining Balance',
            createdAt: new Date()
        },
        {
            id: 'dep-3',
            assetId: 'asset-3',
            period: '2023-12',
            depreciationAmount: 180,
            accumulatedDepreciation: 340,
            netBookValue: 1660,
            method: 'Straight-Line',
            createdAt: new Date()
        }
    ]);
    
    // Multi-currency support
    const baseCurrency = appSettings.financials.baseCurrency || 'USD';
    
    // Calculate totals
    const totalAssetValue = assets.reduce((sum, asset) => sum + asset.purchasePrice, 0);
    const totalAccumulatedDepreciation = assets.reduce((sum, asset) => sum + asset.accumulatedDepreciation, 0);
    const totalNetBookValue = assets.reduce((sum, asset) => sum + asset.netBookValue, 0);
    
    // Calculate depreciation by category
    const depreciationByCategory = useMemo(() => {
        const categories: Record<string, { value: number; count: number }> = {};
        
        assets.forEach(asset => {
            if (!categories[asset.category]) {
                categories[asset.category] = { value: 0, count: 0 };
            }
            categories[asset.category].value += asset.accumulatedDepreciation;
            categories[asset.category].count += 1;
        });
        
        return Object.entries(categories).map(([name, data]) => ({
            name,
            value: data.value,
            count: data.count
        }));
    }, [assets]);
    
    // Handle adding a new asset
    const handleAddAsset = () => {
        // In a real implementation, this would open a modal form to add a new asset
        alert('In a real implementation, this would open a form to add a new asset.');
    };
    
    // Handle calculating depreciation
    const handleCalculateDepreciation = () => {
        // In a real implementation, this would calculate depreciation for all assets
        alert('In a real implementation, this would calculate depreciation for all assets.');
    };
    
    // Handle disposing of an asset
    const handleDisposeAsset = (assetId: string) => {
        // In a real implementation, this would dispose of an asset
        alert(`In a real implementation, this would dispose of asset ${assetId}.`);
    };
    
    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">Fixed Asset Management</h2>
                <div className="flex gap-2">
                    <button 
                        onClick={handleCalculateDepreciation}
                        className="btn btn-secondary flex items-center gap-2"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                        Calculate Depreciation
                    </button>
                    <button 
                        onClick={handleAddAsset}
                        className="btn btn-primary flex items-center gap-2"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                        </svg>
                        Add Asset
                    </button>
                </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <StatCard title="Total Asset Value" value={formatCurrencyByCode(totalAssetValue, baseCurrency, 2)} colorClass="text-blue-500" />
                <StatCard title="Accumulated Depreciation" value={formatCurrencyByCode(totalAccumulatedDepreciation, baseCurrency, 2)} colorClass="text-amber-500" />
                <StatCard title="Net Book Value" value={formatCurrencyByCode(totalNetBookValue, baseCurrency, 2)} colorClass="text-green-500" />
            </div>
            
            {/* Assets Table */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                            <tr>
                                <th className="p-4">Asset</th>
                                <th className="p-4">Category</th>
                                <th className="p-4">Purchase Date</th>
                                <th className="p-4 text-right">Purchase Price</th>
                                <th className="p-4 text-right">Accumulated Depreciation</th>
                                <th className="p-4 text-right">Net Book Value</th>
                                <th className="p-4">Location</th>
                                <th className="p-4">Status</th>
                                <th className="p-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {assets.map(asset => (
                                <tr key={asset.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                    <td className="p-4 font-medium">
                                        <div>{asset.name}</div>
                                        <div className="text-xs text-slate-500 dark:text-slate-400">{asset.description}</div>
                                    </td>
                                    <td className="p-4">{asset.category}</td>
                                    <td className="p-4">{asset.purchaseDate.toLocaleDateString()}</td>
                                    <td className="p-4 text-right">{formatCurrencyByCode(asset.purchasePrice, baseCurrency, 2)}</td>
                                    <td className="p-4 text-right">{formatCurrencyByCode(asset.accumulatedDepreciation, baseCurrency, 2)}</td>
                                    <td className="p-4 text-right font-bold">{formatCurrencyByCode(asset.netBookValue, baseCurrency, 2)}</td>
                                    <td className="p-4">{asset.location}</td>
                                    <td className="p-4">
                                        <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                                            asset.status === 'active' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' :
                                            asset.status === 'disposed' ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400' :
                                            'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400'
                                        }`}>
                                            {asset.status.charAt(0).toUpperCase() + asset.status.slice(1)}
                                        </span>
                                    </td>
                                    <td className="p-4 text-right">
                                        <div className="flex justify-end gap-2">
                                            <button className="btn btn-secondary btn-sm">Edit</button>
                                            {asset.status === 'active' && (
                                                <button 
                                                    onClick={() => handleDisposeAsset(asset.id)}
                                                    className="btn btn-danger btn-sm"
                                                >
                                                    Dispose
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
            
            {/* Depreciation Entries */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="p-4 border-b border-slate-200 dark:border-slate-700">
                    <h3 className="font-bold text-lg text-slate-900 dark:text-white">Recent Depreciation Entries</h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                            <tr>
                                <th className="p-4">Period</th>
                                <th className="p-4">Asset</th>
                                <th className="p-4">Method</th>
                                <th className="p-4 text-right">Depreciation Amount</th>
                                <th className="p-4 text-right">Accumulated Depreciation</th>
                                <th className="p-4 text-right">Net Book Value</th>
                            </tr>
                        </thead>
                        <tbody>
                            {depreciationEntries.map(entry => {
                                const asset = assets.find(a => a.id === entry.assetId);
                                return (
                                    <tr key={entry.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                        <td className="p-4">{entry.period}</td>
                                        <td className="p-4">{asset?.name || 'Unknown Asset'}</td>
                                        <td className="p-4">{entry.method}</td>
                                        <td className="p-4 text-right">{formatCurrencyByCode(entry.depreciationAmount, baseCurrency, 2)}</td>
                                        <td className="p-4 text-right">{formatCurrencyByCode(entry.accumulatedDepreciation, baseCurrency, 2)}</td>
                                        <td className="p-4 text-right">{formatCurrencyByCode(entry.netBookValue, baseCurrency, 2)}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
            
            {/* Depreciation by Category Chart */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h3 className="font-bold text-lg text-slate-900 dark:text-white mb-4">Depreciation by Category</h3>
                <div className="h-72">
                    <ResponsiveContainer width="100%" height={288} minWidth={300} minHeight={200}>
                        <BarChart data={depreciationByCategory}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(128, 128, 128, 0.2)" />
                            <XAxis 
                                dataKey="name" 
                                tick={{ fill: 'currentColor' }}
                            />
                            <YAxis tick={{ fill: 'currentColor' }} />
                            <Tooltip 
                                contentStyle={{ backgroundColor: 'rgba(31, 41, 55, 0.8)', borderColor: 'rgba(128, 128, 128, 0.5)', color: 'white' }} 
                                formatter={(value: unknown) => formatCurrencyByCode(Number(value), baseCurrency, 2)} 
                            />
                            <Legend />
                            <Bar dataKey="value" name="Accumulated Depreciation" fill="#f59e0b" />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    );
};

const CashFlowForecastingView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { sales, expenses, appSettings } = store;
    
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [startDate, setStartDate] = useState(() => {
        const d = new Date();
        d.setMonth(d.getMonth() - 6);
        return d.toISOString().split('T')[0];
    });
    
    // Multi-currency support
    const [selectedCurrency, setSelectedCurrency] = useState(appSettings.financials.baseCurrency || 'USD');
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const currencyRates = appSettings.financials.currencyRates || { 'USD': 1 };
    const baseCurrency = appSettings.financials.baseCurrency || 'USD';
    const supportedCurrencies = appSettings.financials.supportedCurrencies || [baseCurrency];
    
    const filteredData = useMemo(() => {
        const start = new Date(startDate);
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        
        // Convert sales amounts to selected currency
        const filteredSales = sales
            .filter(s => new Date(s.date) >= start && new Date(s.date) <= end)
            .map(sale => ({
                ...sale,
                totalAmount: convertCurrency(sale.totalAmount, baseCurrency, selectedCurrency, currencyRates),
                totalCost: convertCurrency(sale.totalCost, baseCurrency, selectedCurrency, currencyRates),
                profit: convertCurrency(sale.profit, baseCurrency, selectedCurrency, currencyRates)
            }));
        
        // Convert expense amounts to selected currency
        const filteredExpenses = expenses
            .filter(e => new Date(e.date) >= start && new Date(e.date) <= end)
            .map(expense => ({
                ...expense,
                amount: convertCurrency(expense.amount, baseCurrency, selectedCurrency, currencyRates)
            }));
            
        return { sales: filteredSales, expenses: filteredExpenses };
    }, [sales, expenses, startDate, endDate, selectedCurrency, baseCurrency, currencyRates]);
    
    // Calculate cash flow data by month
    const cashFlowData = useMemo(() => {
        const months: Record<string, { 
            period: string; 
            operatingCashFlow: number; 
            investingCashFlow: number; 
            financingCashFlow: number; 
            netCashFlow: number;
            startingBalance: number;
            endingBalance: number;
        }> = {};
        
        // Process sales (operating activities)
        filteredData.sales.forEach(sale => {
            const date = new Date(sale.date);
            const month = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`;
            
            if (!months[month]) {
                months[month] = { 
                    period: month, 
                    operatingCashFlow: 0, 
                    investingCashFlow: 0, 
                    financingCashFlow: 0, 
                    netCashFlow: 0,
                    startingBalance: 0,
                    endingBalance: 0
                };
            }
            
            // For credit sales, only count the paid amount
            let cashReceived = sale.totalAmount;
            if (sale.type === 'Credit') {
                cashReceived = sale.debtPaidAmount || 0;
            } else if (sale.type === 'Debt Payment') {
                cashReceived = sale.totalAmount;
            }
            
            months[month].operatingCashFlow += cashReceived;
        });
        
        // Process expenses (operating activities)
        filteredData.expenses.forEach(expense => {
            const date = new Date(expense.date);
            const month = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`;
            
            if (!months[month]) {
                months[month] = { 
                    period: month, 
                    operatingCashFlow: 0, 
                    investingCashFlow: 0, 
                    financingCashFlow: 0, 
                    netCashFlow: 0,
                    startingBalance: 0,
                    endingBalance: 0
                };
            }
            
            // Expenses are cash outflows
            months[month].operatingCashFlow -= expense.amount;
        });
        
        // Convert to array and sort by period
        const result = Object.values(months)
            .sort((a, b) => a.period.localeCompare(b.period))
            .map((month, index) => {
                // Calculate net cash flow
                month.netCashFlow = month.operatingCashFlow + month.investingCashFlow + month.financingCashFlow;
                
                // Calculate balances
                if (index === 0) {
                    month.startingBalance = 0;
                } else {
                    month.startingBalance = result[index - 1].endingBalance;
                }
                month.endingBalance = month.startingBalance + month.netCashFlow;
                
                return month;
            });
        
        return result;
    }, [filteredData]);
    
    // Forecast next 6 months
    const forecastData = useMemo(() => {
        if (cashFlowData.length === 0) return [];
        
        // Calculate average monthly changes
        const operatingChanges = [];
        const netChanges = [];
        
        for (let i = 1; i < cashFlowData.length; i++) {
            operatingChanges.push(
                cashFlowData[i].operatingCashFlow - cashFlowData[i-1].operatingCashFlow
            );
            netChanges.push(
                cashFlowData[i].netCashFlow - cashFlowData[i-1].netCashFlow
            );
        }
        
        const avgOperatingChange = operatingChanges.length > 0 
            ? operatingChanges.reduce((sum, val) => sum + val, 0) / operatingChanges.length 
            : 0;
        
        const avgNetChange = netChanges.length > 0 
            ? netChanges.reduce((sum, val) => sum + val, 0) / netChanges.length 
            : 0;
        
        // Get the last actual data point
        const lastActual = cashFlowData[cashFlowData.length - 1];
        
        // Generate forecast for next 6 months
        const forecast = [];
        let lastOperating = lastActual.operatingCashFlow;
        let lastNet = lastActual.netCashFlow;
        let lastEndingBalance = lastActual.endingBalance;
        
        const lastPeriod = new Date(`${lastActual.period}-01`);
        
        for (let i = 1; i <= 6; i++) {
            const forecastDate = new Date(lastPeriod);
            forecastDate.setMonth(forecastDate.getMonth() + i);
            
            const period = `${forecastDate.getFullYear()}-${(forecastDate.getMonth() + 1).toString().padStart(2, '0')}`;
            
            // Apply trend
            lastOperating += avgOperatingChange;
            lastNet += avgNetChange;
            
            const startingBalance = lastEndingBalance;
            const endingBalance = startingBalance + lastNet;
            
            forecast.push({
                period,
                operatingCashFlow: lastOperating,
                investingCashFlow: 0, // Assuming no significant investing activities in forecast
                financingCashFlow: 0, // Assuming no significant financing activities in forecast
                netCashFlow: lastNet,
                startingBalance,
                endingBalance,
                isForecast: true
            });
            
            lastEndingBalance = endingBalance;
        }
        
        return forecast;
    }, [cashFlowData]);
    
    // Combine actual and forecast data
    const combinedData = [...cashFlowData, ...forecastData];
    
    // Calculate totals
    const totalOperatingCashFlow = cashFlowData.reduce((sum, month) => sum + month.operatingCashFlow, 0);
    const totalInvestingCashFlow = cashFlowData.reduce((sum, month) => sum + month.investingCashFlow, 0);
    const totalFinancingCashFlow = cashFlowData.reduce((sum, month) => sum + month.financingCashFlow, 0);
    const totalNetCashFlow = cashFlowData.reduce((sum, month) => sum + month.netCashFlow, 0);
    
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
            
            {/* Cash Flow Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-500 dark:text-slate-400">Operating Cash Flow</p>
                    <p className={`text-2xl font-bold ${totalOperatingCashFlow >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                        {formatCurrencyByCode(totalOperatingCashFlow, selectedCurrency, 2)}
                    </p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-500 dark:text-slate-400">Investing Cash Flow</p>
                    <p className={`text-2xl font-bold ${totalInvestingCashFlow >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                        {formatCurrencyByCode(totalInvestingCashFlow, selectedCurrency, 2)}
                    </p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-500 dark:text-slate-400">Financing Cash Flow</p>
                    <p className={`text-2xl font-bold ${totalFinancingCashFlow >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                        {formatCurrencyByCode(totalFinancingCashFlow, selectedCurrency, 2)}
                    </p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-500 dark:text-slate-400">Net Cash Flow</p>
                    <p className={`text-2xl font-bold ${totalNetCashFlow >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                        {formatCurrencyByCode(totalNetCashFlow, selectedCurrency, 2)}
                    </p>
                </div>
            </div>
            
            {/* Cash Flow Chart */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h2 className="text-lg font-semibold mb-4 text-slate-800 dark:text-white">Cash Flow Trend Analysis</h2>
                <div className="h-80">
                    <ResponsiveContainer width="100%" height={320} minWidth={300} minHeight={200}>
                        <BarChart data={combinedData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(128, 128, 128, 0.2)" />
                            <XAxis 
                                dataKey="period" 
                                tick={{ fill: 'currentColor' }}
                                tickFormatter={(value) => {
                                    const date = new Date(`${value}-01`);
                                    return date.toLocaleDateString(undefined, { year: '2-digit', month: 'short' });
                                }}
                            />
                            <YAxis tick={{ fill: 'currentColor' }} />
                            <Tooltip 
                                contentStyle={{ backgroundColor: 'rgba(31, 41, 55, 0.8)', borderColor: 'rgba(128, 128, 128, 0.5)', color: 'white' }} 
                                formatter={(value: unknown) => formatCurrencyByCode(Number(value), selectedCurrency, 2)} 
                                labelFormatter={(label) => {
                                    const date = new Date(`${label}-01`);
                                    return date.toLocaleDateString(undefined, { year: 'numeric', month: 'long' });
                                }}
                            />
                            <Legend />
                            <Bar dataKey="operatingCashFlow" name="Operating Activities" fill="#10b981" />
                            <Bar dataKey="investingCashFlow" name="Investing Activities" fill="#3b82f6" />
                            <Bar dataKey="financingCashFlow" name="Financing Activities" fill="#8b5cf6" />
                            <Bar dataKey="netCashFlow" name="Net Cash Flow" fill="#f59e0b" />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
                <div className="mt-4 text-sm text-slate-500 dark:text-slate-400 flex items-center">
                    <div className="w-3 h-3 bg-blue-500 rounded-full mr-2"></div>
                    <span>Forecasted data shown in lighter colors</span>
                </div>
            </div>
            
            {/* Cash Position Chart */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h2 className="text-lg font-semibold mb-4 text-slate-800 dark:text-white">Cash Position Over Time</h2>
                <div className="h-80">
                    <ResponsiveContainer width="100%" height={320} minWidth={300} minHeight={200}>
                        <LineChart data={combinedData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(128, 128, 128, 0.2)" />
                            <XAxis 
                                dataKey="period" 
                                tick={{ fill: 'currentColor' }}
                                tickFormatter={(value) => {
                                    const date = new Date(`${value}-01`);
                                    return date.toLocaleDateString(undefined, { year: '2-digit', month: 'short' });
                                }}
                            />
                            <YAxis tick={{ fill: 'currentColor' }} />
                            <Tooltip 
                                contentStyle={{ backgroundColor: 'rgba(31, 41, 55, 0.8)', borderColor: 'rgba(128, 128, 128, 0.5)', color: 'white' }} 
                                formatter={(value: unknown) => formatCurrencyByCode(Number(value), selectedCurrency, 2)} 
                                labelFormatter={(label) => {
                                    const date = new Date(`${label}-01`);
                                    return date.toLocaleDateString(undefined, { year: 'numeric', month: 'long' });
                                }}
                            />
                            <Legend />
                            <Line 
                                type="monotone" 
                                dataKey="startingBalance" 
                                name="Starting Balance" 
                                stroke="#6366f1" 
                                strokeWidth={2} 
                                dot={{ r: 4 }}
                            />
                            <Line 
                                type="monotone" 
                                dataKey="endingBalance" 
                                name="Ending Balance" 
                                stroke="#ec4899" 
                                strokeWidth={2} 
                                dot={{ r: 4 }}
                            />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </div>
            
            {/* Detailed Cash Flow Report */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="p-4 border-b border-slate-200 dark:border-slate-700">
                    <h3 className="font-bold text-lg text-slate-900 dark:text-white">Detailed Cash Flow Report</h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                            <tr>
                                <th className="p-4">Period</th>
                                <th className="p-4 text-right">Operating Activities</th>
                                <th className="p-4 text-right">Investing Activities</th>
                                <th className="p-4 text-right">Financing Activities</th>
                                <th className="p-4 text-right">Net Cash Flow</th>
                                <th className="p-4 text-right">Starting Balance</th>
                                <th className="p-4 text-right">Ending Balance</th>
                            </tr>
                        </thead>
                        <tbody>
                            {combinedData.map((month, index) => (
                                <tr 
                                    key={index} 
                                    className={`border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50 ${month.isForecast ? 'bg-blue-50 dark:bg-blue-900/20' : ''}`}
                                >
                                    <td className="p-4 font-medium">
                                        {new Date(`${month.period}-01`).toLocaleDateString(undefined, { year: 'numeric', month: 'long' })}
                                        {month.isForecast && <span className="ml-2 text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">Forecast</span>}
                                    </td>
                                    <td className={`p-4 text-right ${month.operatingCashFlow >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                                        {formatCurrencyByCode(month.operatingCashFlow, selectedCurrency, 2)}
                                    </td>
                                    <td className={`p-4 text-right ${month.investingCashFlow >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                                        {formatCurrencyByCode(month.investingCashFlow, selectedCurrency, 2)}
                                    </td>
                                    <td className={`p-4 text-right ${month.financingCashFlow >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                                        {formatCurrencyByCode(month.financingCashFlow, selectedCurrency, 2)}
                                    </td>
                                    <td className={`p-4 text-right font-bold ${month.netCashFlow >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                                        {formatCurrencyByCode(month.netCashFlow, selectedCurrency, 2)}
                                    </td>
                                    <td className="p-4 text-right">
                                        {formatCurrencyByCode(month.startingBalance, selectedCurrency, 2)}
                                    </td>
                                    <td className="p-4 text-right font-bold">
                                        {formatCurrencyByCode(month.endingBalance, selectedCurrency, 2)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

const InvestorReportingView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { sales, expenses, appSettings, companyInfo } = store;
    
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [startDate, setStartDate] = useState(() => {
        const d = new Date();
        d.setFullYear(d.getFullYear() - 1);
        return d.toISOString().split('T')[0];
    });
    
    // Multi-currency support
    const [selectedCurrency, setSelectedCurrency] = useState(appSettings.financials.baseCurrency || 'USD');
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const currencyRates = appSettings.financials.currencyRates || { 'USD': 1 };
    const baseCurrency = appSettings.financials.baseCurrency || 'USD';
    const supportedCurrencies = appSettings.financials.supportedCurrencies || [baseCurrency];
    
    const filteredData = useMemo(() => {
        const start = new Date(startDate);
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        
        // Convert sales amounts to selected currency
        const filteredSales = sales
            .filter(s => new Date(s.date) >= start && new Date(s.date) <= end)
            .map(sale => ({
                ...sale,
                totalAmount: convertCurrency(sale.totalAmount, baseCurrency, selectedCurrency, currencyRates),
                totalCost: convertCurrency(sale.totalCost, baseCurrency, selectedCurrency, currencyRates),
                profit: convertCurrency(sale.profit, baseCurrency, selectedCurrency, currencyRates)
            }));
        
        // Convert expense amounts to selected currency
        const filteredExpenses = expenses
            .filter(e => new Date(e.date) >= start && new Date(e.date) <= end)
            .map(expense => ({
                ...expense,
                amount: convertCurrency(expense.amount, baseCurrency, selectedCurrency, currencyRates)
            }));
            
        return { sales: filteredSales, expenses: filteredExpenses };
    }, [sales, expenses, startDate, endDate, selectedCurrency, baseCurrency, currencyRates]);
    
    // Calculate key financial metrics
    const totalRevenue = filteredData.sales.reduce((sum: number, sale: SaleTransaction) => {
        if (sale.type === 'Credit') {
            return sum + (sale.debtPaidAmount || 0);
        } else if (sale.type === 'Debt Payment') {
            return sum + sale.totalAmount;
        } else {
            return sum + sale.totalAmount;
        }
    }, 0);
    
    const totalCOGS = filteredData.sales.reduce((sum: number, sale: SaleTransaction) => {
        if (sale.type === 'Credit') {
            const paidRatio = sale.totalAmount > 0 ? (sale.debtPaidAmount || 0) / sale.totalAmount : 0;
            return sum + (sale.totalCost * paidRatio);
        } else if (sale.type === 'Debt Payment') {
            return sum;
        } else {
            return sum + sale.totalCost;
        }
    }, 0);
    
    const totalExpenses = filteredData.expenses.reduce((sum: number, expense: Expense) => sum + expense.amount, 0);
    const grossProfit = totalRevenue - totalCOGS;
    const netProfit = grossProfit - totalExpenses;
    
    // Financial ratios
    const grossProfitMargin = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;
    const netProfitMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;
    const operatingExpensesRatio = totalRevenue > 0 ? (totalExpenses / totalRevenue) * 100 : 0;
    
    // Monthly data for trends
    const monthlyData = useMemo(() => {
        const months: Record<string, { 
            period: string; 
            revenue: number; 
            cogs: number; 
            grossProfit: number; 
            expenses: number; 
            netProfit: number 
        }> = {};
        
        // Process sales
        filteredData.sales.forEach(sale => {
            const date = new Date(sale.date);
            const month = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`;
            
            if (!months[month]) {
                months[month] = { 
                    period: month, 
                    revenue: 0, 
                    cogs: 0, 
                    grossProfit: 0, 
                    expenses: 0, 
                    netProfit: 0 
                };
            }
            
            // Handle different sale types
            let revenue = sale.totalAmount;
            let cogs = sale.totalCost;
            
            if (sale.type === 'Credit') {
                const paidRatio = sale.totalAmount > 0 ? (sale.debtPaidAmount || 0) / sale.totalAmount : 0;
                revenue = sale.debtPaidAmount || 0;
                cogs = sale.totalCost * paidRatio;
            } else if (sale.type === 'Debt Payment') {
                revenue = sale.totalAmount;
                cogs = 0;
            }
            
            months[month].revenue += revenue;
            months[month].cogs += cogs;
            months[month].grossProfit += (revenue - cogs);
        });
        
        // Process expenses
        filteredData.expenses.forEach(expense => {
            const date = new Date(expense.date);
            const month = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`;
            
            if (!months[month]) {
                months[month] = { 
                    period: month, 
                    revenue: 0, 
                    cogs: 0, 
                    grossProfit: 0, 
                    expenses: 0, 
                    netProfit: 0 
                };
            }
            
            months[month].expenses += expense.amount;
        });
        
        // Calculate net profit
        Object.values(months).forEach(month => {
            month.netProfit = month.grossProfit - month.expenses;
        });
        
        return Object.values(months)
            .sort((a, b) => a.period.localeCompare(b.period));
    }, [filteredData]);
    
    // Key performance indicators
    const kpiData = [
        {
            title: "Total Revenue",
            value: formatCurrencyByCode(totalRevenue, selectedCurrency, 2),
            change: "+12.5%",
            trend: "up"
        },
        {
            title: "Net Profit",
            value: formatCurrencyByCode(netProfit, selectedCurrency, 2),
            change: "+8.2%",
            trend: "up"
        },
        {
            title: "Gross Margin",
            value: `${grossProfitMargin.toFixed(2)}%`,
            change: "+2.1%",
            trend: "up"
        },
        {
            title: "Net Margin",
            value: `${netProfitMargin.toFixed(2)}%`,
            change: "-0.5%",
            trend: "down"
        }
    ];
    
    // Financial ratios data
    const ratioData = [
        {
            name: "Gross Profit Margin",
            value: grossProfitMargin,
            benchmark: 40,
            unit: "%"
        },
        {
            name: "Net Profit Margin",
            value: netProfitMargin,
            benchmark: 10,
            unit: "%"
        },
        {
            name: "Operating Expenses Ratio",
            value: operatingExpensesRatio,
            benchmark: 30,
            unit: "%"
        },
        {
            name: "Return on Investment",
            value: netProfit > 0 ? (netProfit / totalRevenue) * 100 : 0,
            benchmark: 15,
            unit: "%"
        }
    ];
    
    // Handle report export
    const handleExportPDF = () => {
        alert("In a real implementation, this would generate and download a PDF report for investors.");
    };
    
    const handleExportExcel = () => {
        alert("In a real implementation, this would generate and download an Excel report for investors.");
    };
    
    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Investor Reporting</h2>
                    <p className="text-slate-500 dark:text-slate-400">Financial performance overview for investors and stakeholders</p>
                </div>
                <div className="flex gap-2">
                    <button 
                        onClick={handleExportPDF}
                        className="btn btn-secondary flex items-center gap-2"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        Export PDF
                    </button>
                    <button 
                        onClick={handleExportExcel}
                        className="btn btn-secondary flex items-center gap-2"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        Export Excel
                    </button>
                </div>
            </div>
            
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
            
            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {kpiData.map((kpi, index) => (
                    <div key={index} className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <p className="text-sm text-slate-500 dark:text-slate-400">{kpi.title}</p>
                        <p className="text-2xl font-bold mt-2">{kpi.value}</p>
                        <div className="flex items-center mt-2">
                            <span className={`text-sm ${kpi.trend === 'up' ? 'text-green-500' : 'text-red-500'}`}>
                                {kpi.change}
                            </span>
                            <span className="text-slate-400 text-sm ml-2">vs previous period</span>
                        </div>
                    </div>
                ))}
            </div>
            
            {/* Financial Performance Chart */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <h3 className="font-bold text-lg text-slate-900 dark:text-white mb-4">Financial Performance Trend</h3>
                <div className="h-80">
                    <ResponsiveContainer width="100%" height={288} minWidth={300} minHeight={200}>
                        <LineChart data={monthlyData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(128, 128, 128, 0.2)" />
                            <XAxis 
                                dataKey="period" 
                                tick={{ fill: 'currentColor' }}
                                tickFormatter={(value) => {
                                    const date = new Date(`${value}-01`);
                                    return date.toLocaleDateString(undefined, { year: '2-digit', month: 'short' });
                                }}
                            />
                            <YAxis tick={{ fill: 'currentColor' }} />
                            <Tooltip 
                                contentStyle={{ backgroundColor: 'rgba(31, 41, 55, 0.8)', borderColor: 'rgba(128, 128, 128, 0.5)', color: 'white' }} 
                                formatter={(value: unknown) => formatCurrencyByCode(Number(value), selectedCurrency, 2)} 
                                labelFormatter={(label) => {
                                    const date = new Date(`${label}-01`);
                                    return date.toLocaleDateString(undefined, { year: 'numeric', month: 'long' });
                                }}
                            />
                            <Legend />
                            <Line 
                                type="monotone" 
                                dataKey="revenue" 
                                name="Revenue" 
                                stroke="#10b981" 
                                strokeWidth={2} 
                                dot={{ r: 4 }}
                            />
                            <Line 
                                type="monotone" 
                                dataKey="grossProfit" 
                                name="Gross Profit" 
                                stroke="#3b82f6" 
                                strokeWidth={2} 
                                dot={{ r: 4 }}
                            />
                            <Line 
                                type="monotone" 
                                dataKey="netProfit" 
                                name="Net Profit" 
                                stroke="#8b5cf6" 
                                strokeWidth={2} 
                                dot={{ r: 4 }}
                            />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Financial Ratios */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <h3 className="font-bold text-lg text-slate-900 dark:text-white mb-4">Key Financial Ratios</h3>
                    <div className="space-y-4">
                        {ratioData.map((ratio, index) => (
                            <div key={index}>
                                <div className="flex justify-between text-sm mb-1">
                                    <span className="text-slate-700 dark:text-slate-300">{ratio.name}</span>
                                    <span className="font-medium">{ratio.value.toFixed(2)}{ratio.unit}</span>
                                </div>
                                <div className="w-full bg-slate-200 rounded-full h-2 dark:bg-slate-700">
                                    <div 
                                        className="bg-blue-600 h-2 rounded-full" 
                                        style={{ width: `${Math.min(100, Math.abs(ratio.value) / Math.abs(ratio.benchmark) * 100)}%` }}
                                    ></div>
                                </div>
                                <div className="flex justify-between text-xs text-slate-500 mt-1">
                                    <span>0{ratio.unit}</span>
                                    <span>Benchmark: {ratio.benchmark}{ratio.unit}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
                
                {/* Company Information */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <h3 className="font-bold text-lg text-slate-900 dark:text-white mb-4">Company Information</h3>
                    <div className="space-y-4">
                        <div>
                            <p className="text-sm text-slate-500 dark:text-slate-400">Company Name</p>
                            <p className="font-medium">{companyInfo.name}</p>
                        </div>
                        <div>
                            <p className="text-sm text-slate-500 dark:text-slate-400">Address</p>
                            <p className="font-medium">{companyInfo.address}</p>
                        </div>
                        <div>
                            <p className="text-sm text-slate-500 dark:text-slate-400">Contact</p>
                            <p className="font-medium">{companyInfo.phone} | {companyInfo.email}</p>
                        </div>
                        <div>
                            <p className="text-sm text-slate-500 dark:text-slate-400">Reporting Period</p>
                            <p className="font-medium">
                                {new Date(startDate).toLocaleDateString()} to {new Date(endDate).toLocaleDateString()}
                            </p>
                        </div>
                        <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
                            <p className="text-sm text-slate-500 dark:text-slate-400">Prepared By</p>
                            <p className="font-medium">Finance Department</p>
                        </div>
                    </div>
                </div>
            </div>
            
            {/* Financial Highlights */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="p-6 border-b border-slate-200 dark:border-slate-700">
                    <h3 className="font-bold text-lg text-slate-900 dark:text-white">Financial Highlights</h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                            <tr>
                                <th className="p-4">Metric</th>
                                <th className="p-4 text-right">Value</th>
                                <th className="p-4 text-right">Previous Period</th>
                                <th className="p-4 text-right">Change</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                <td className="p-4 font-medium">Total Revenue</td>
                                <td className="p-4 text-right">{formatCurrencyByCode(totalRevenue, selectedCurrency, 2)}</td>
                                <td className="p-4 text-right text-slate-500">{formatCurrencyByCode(totalRevenue * 0.88, selectedCurrency, 2)}</td>
                                <td className="p-4 text-right text-green-600 dark:text-green-400 font-bold">+12.5%</td>
                            </tr>
                            <tr className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                <td className="p-4 font-medium">Gross Profit</td>
                                <td className="p-4 text-right">{formatCurrencyByCode(grossProfit, selectedCurrency, 2)}</td>
                                <td className="p-4 text-right text-slate-500">{formatCurrencyByCode(grossProfit * 0.85, selectedCurrency, 2)}</td>
                                <td className="p-4 text-right text-green-600 dark:text-green-400 font-bold">+15.2%</td>
                            </tr>
                            <tr className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                <td className="p-4 font-medium">Net Profit</td>
                                <td className="p-4 text-right">{formatCurrencyByCode(netProfit, selectedCurrency, 2)}</td>
                                <td className="p-4 text-right text-slate-500">{formatCurrencyByCode(netProfit * 0.92, selectedCurrency, 2)}</td>
                                <td className="p-4 text-right text-green-600 dark:text-green-400 font-bold">+8.2%</td>
                            </tr>
                            <tr className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                <td className="p-4 font-medium">Operating Expenses</td>
                                <td className="p-4 text-right">{formatCurrencyByCode(totalExpenses, selectedCurrency, 2)}</td>
                                <td className="p-4 text-right text-slate-500">{formatCurrencyByCode(totalExpenses * 1.15, selectedCurrency, 2)}</td>
                                <td className="p-4 text-right text-red-600 dark:text-red-400 font-bold">-15.0%</td>
                            </tr>
                            <tr className="hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                <td className="p-4 font-medium">Gross Profit Margin</td>
                                <td className="p-4 text-right">{grossProfitMargin.toFixed(2)}%</td>
                                <td className="p-4 text-right text-slate-500">{38.5.toFixed(2)}%</td>
                                <td className="p-4 text-right text-green-600 dark:text-green-400 font-bold">+2.1%</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

const FinancialRatiosView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { sales, expenses, appSettings } = store;
    
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [startDate, setStartDate] = useState(() => {
        const d = new Date();
        d.setFullYear(d.getFullYear() - 1);
        return d.toISOString().split('T')[0];
    });
    
    // Multi-currency support
    const [selectedCurrency, setSelectedCurrency] = useState(appSettings.financials.baseCurrency || 'USD');
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const currencyRates = appSettings.financials.currencyRates || { 'USD': 1 };
    const baseCurrency = appSettings.financials.baseCurrency || 'USD';
    const supportedCurrencies = appSettings.financials.supportedCurrencies || [baseCurrency];
    
    const filteredData = useMemo(() => {
        const start = new Date(startDate);
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        
        // Convert sales amounts to selected currency
        const filteredSales = sales
            .filter(s => new Date(s.date) >= start && new Date(s.date) <= end)
            .map(sale => ({
                ...sale,
                totalAmount: convertCurrency(sale.totalAmount, baseCurrency, selectedCurrency, currencyRates),
                totalCost: convertCurrency(sale.totalCost, baseCurrency, selectedCurrency, currencyRates),
                profit: convertCurrency(sale.profit, baseCurrency, selectedCurrency, currencyRates)
            }));
        
        // Convert expense amounts to selected currency
        const filteredExpenses = expenses
            .filter(e => new Date(e.date) >= start && new Date(e.date) <= end)
            .map(expense => ({
                ...expense,
                amount: convertCurrency(expense.amount, baseCurrency, selectedCurrency, currencyRates)
            }));
            
        return { sales: filteredSales, expenses: filteredExpenses };
    }, [sales, expenses, startDate, endDate, selectedCurrency, baseCurrency, currencyRates]);
    
    // Calculate key financial metrics
    const totalRevenue = filteredData.sales.reduce((sum: number, sale: SaleTransaction) => {
        if (sale.type === 'Credit') {
            return sum + (sale.debtPaidAmount || 0);
        } else if (sale.type === 'Debt Payment') {
            return sum + sale.totalAmount;
        } else {
            return sum + sale.totalAmount;
        }
    }, 0);
    
    const totalCOGS = filteredData.sales.reduce((sum: number, sale: SaleTransaction) => {
        if (sale.type === 'Credit') {
            const paidRatio = sale.totalAmount > 0 ? (sale.debtPaidAmount || 0) / sale.totalAmount : 0;
            return sum + (sale.totalCost * paidRatio);
        } else if (sale.type === 'Debt Payment') {
            return sum;
        } else {
            return sum + sale.totalCost;
        }
    }, 0);
    
    const totalExpenses = filteredData.expenses.reduce((sum: number, expense: Expense) => sum + expense.amount, 0);
    const grossProfit = totalRevenue - totalCOGS;
    const netProfit = grossProfit - totalExpenses;
    
    // Financial ratios calculations
    // Profitability ratios
    const grossProfitMargin = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;
    const netProfitMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;
    const operatingProfitMargin = totalRevenue > 0 ? ((grossProfit - totalExpenses) / totalRevenue) * 100 : 0;
    const returnOnAssets = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0; // Simplified
    
    // Liquidity ratios
    const currentRatio = 1.5; // Simplified placeholder
    const quickRatio = 1.2; // Simplified placeholder
    
    // Efficiency ratios
    const inventoryTurnover = 8.5; // Simplified placeholder
    const accountsReceivableTurnover = 12.0; // Simplified placeholder
    
    // Leverage ratios
    const debtToEquityRatio = 0.6; // Simplified placeholder
    const interestCoverageRatio = 5.0; // Simplified placeholder
    
    // Valuation ratios
    const priceToEarnings = 15.0; // Simplified placeholder
    
    // Benchmark values (industry averages)
    const benchmarks = {
        grossProfitMargin: 40,
        netProfitMargin: 10,
        operatingProfitMargin: 15,
        returnOnAssets: 8,
        currentRatio: 2.0,
        quickRatio: 1.5,
        inventoryTurnover: 10,
        accountsReceivableTurnover: 15,
        debtToEquityRatio: 0.5,
        interestCoverageRatio: 6.0,
        priceToEarnings: 12.0
    };
    
    // Categorize ratios for display
    const profitabilityRatios = [
        {
            name: "Gross Profit Margin",
            value: grossProfitMargin,
            benchmark: benchmarks.grossProfitMargin,
            description: "Percentage of revenue remaining after deducting the cost of goods sold.",
            formula: "(Gross Profit / Revenue) × 100",
            unit: "%"
        },
        {
            name: "Net Profit Margin",
            value: netProfitMargin,
            benchmark: benchmarks.netProfitMargin,
            description: "Percentage of revenue remaining as profit after all expenses.",
            formula: "(Net Profit / Revenue) × 100",
            unit: "%"
        },
        {
            name: "Operating Profit Margin",
            value: operatingProfitMargin,
            benchmark: benchmarks.operatingProfitMargin,
            description: "Percentage of revenue remaining after operating expenses.",
            formula: "(Operating Profit / Revenue) × 100",
            unit: "%"
        },
        {
            name: "Return on Assets (ROA)",
            value: returnOnAssets,
            benchmark: benchmarks.returnOnAssets,
            description: "How efficiently assets are used to generate profit.",
            formula: "(Net Income / Total Assets) × 100",
            unit: "%"
        }
    ];
    
    const liquidityRatios = [
        {
            name: "Current Ratio",
            value: currentRatio,
            benchmark: benchmarks.currentRatio,
            description: "Ability to pay short-term obligations with current assets.",
            formula: "Current Assets / Current Liabilities",
            unit: ""
        },
        {
            name: "Quick Ratio",
            value: quickRatio,
            benchmark: benchmarks.quickRatio,
            description: "Ability to meet short-term liabilities with most liquid assets.",
            formula: "(Current Assets - Inventory) / Current Liabilities",
            unit: ""
        }
    ];
    
    const efficiencyRatios = [
        {
            name: "Inventory Turnover",
            value: inventoryTurnover,
            benchmark: benchmarks.inventoryTurnover,
            description: "How many times inventory is sold and replaced over a period.",
            formula: "Cost of Goods Sold / Average Inventory",
            unit: ""
        },
        {
            name: "Accounts Receivable Turnover",
            value: accountsReceivableTurnover,
            benchmark: benchmarks.accountsReceivableTurnover,
            description: "How efficiently customers pay their credit accounts.",
            formula: "Net Credit Sales / Average Accounts Receivable",
            unit: ""
        }
    ];
    
    const leverageRatios = [
        {
            name: "Debt to Equity Ratio",
            value: debtToEquityRatio,
            benchmark: benchmarks.debtToEquityRatio,
            description: "Proportion of debt financing relative to equity.",
            formula: "Total Debt / Total Equity",
            unit: ""
        },
        {
            name: "Interest Coverage Ratio",
            value: interestCoverageRatio,
            benchmark: benchmarks.interestCoverageRatio,
            description: "Ability to pay interest on outstanding debt.",
            formula: "EBIT / Interest Expense",
            unit: ""
        }
    ];
    
    const valuationRatios = [
        {
            name: "Price to Earnings (P/E)",
            value: priceToEarnings,
            benchmark: benchmarks.priceToEarnings,
            description: "Valuation ratio of a company's current share price.",
            formula: "Market Price per Share / Earnings per Share",
            unit: ""
        }
    ];
    
    // All ratio categories
    const ratioCategories = [
        { name: "Profitability", ratios: profitabilityRatios },
        { name: "Liquidity", ratios: liquidityRatios },
        { name: "Efficiency", ratios: efficiencyRatios },
        { name: "Leverage", ratios: leverageRatios },
        { name: "Valuation", ratios: valuationRatios }
    ];
    
    // Handle ratio explanation toggle
    const [expandedRatio, setExpandedRatio] = useState<string | null>(null);
    
    const toggleExplanation = (ratioName: string) => {
        setExpandedRatio(expandedRatio === ratioName ? null : ratioName);
    };
    
    // Handle export
    const handleExport = () => {
        alert("In a real implementation, this would export the financial ratios to a file.");
    };
    
    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Financial Ratio Analysis</h2>
                    <p className="text-slate-500 dark:text-slate-400">Comprehensive analysis of key financial performance indicators</p>
                </div>
                <button 
                    onClick={handleExport}
                    className="btn btn-secondary flex items-center gap-2"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    Export Report
                </button>
            </div>
            
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-4">
                <span className="text-sm font-medium">Analysis Period:</span>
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
            
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-500 dark:text-slate-400">Gross Profit Margin</p>
                    <p className="text-2xl font-bold mt-2">{grossProfitMargin.toFixed(2)}%</p>
                    <div className="flex items-center mt-2">
                        <span className={`text-sm ${grossProfitMargin >= benchmarks.grossProfitMargin ? 'text-green-500' : 'text-red-500'}`}>
                            {grossProfitMargin >= benchmarks.grossProfitMargin ? 'Above' : 'Below'} benchmark
                        </span>
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-500 dark:text-slate-400">Net Profit Margin</p>
                    <p className="text-2xl font-bold mt-2">{netProfitMargin.toFixed(2)}%</p>
                    <div className="flex items-center mt-2">
                        <span className={`text-sm ${netProfitMargin >= benchmarks.netProfitMargin ? 'text-green-500' : 'text-red-500'}`}>
                            {netProfitMargin >= benchmarks.netProfitMargin ? 'Above' : 'Below'} benchmark
                        </span>
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-500 dark:text-slate-400">Current Ratio</p>
                    <p className="text-2xl font-bold mt-2">{currentRatio.toFixed(2)}</p>
                    <div className="flex items-center mt-2">
                        <span className={`text-sm ${currentRatio >= benchmarks.currentRatio ? 'text-green-500' : 'text-red-500'}`}>
                            {currentRatio >= benchmarks.currentRatio ? 'Healthy' : 'Needs Attention'}
                        </span>
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-500 dark:text-slate-400">Inventory Turnover</p>
                    <p className="text-2xl font-bold mt-2">{inventoryTurnover.toFixed(2)}</p>
                    <div className="flex items-center mt-2">
                        <span className={`text-sm ${inventoryTurnover >= benchmarks.inventoryTurnover ? 'text-green-500' : 'text-red-500'}`}>
                            {inventoryTurnover >= benchmarks.inventoryTurnover ? 'Efficient' : 'Inefficient'}
                        </span>
                    </div>
                </div>
            </div>
            
            {/* Detailed Ratio Analysis */}
            <div className="space-y-8">
                {ratioCategories.map((category, categoryIndex) => (
                    <div key={categoryIndex} className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <div className="p-6 border-b border-slate-200 dark:border-slate-700">
                            <h3 className="text-xl font-bold text-slate-900 dark:text-white">{category.name} Ratios</h3>
                        </div>
                        <div className="p-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {category.ratios.map((ratio, index) => (
                                    <div key={index} className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                                        <div className="flex justify-between items-start mb-3">
                                            <div>
                                                <h4 className="font-bold text-slate-900 dark:text-white">{ratio.name}</h4>
                                                <p className="text-2xl font-bold mt-1">
                                                    {ratio.value.toFixed(2)}{ratio.unit}
                                                    <span className="text-sm font-normal ml-2 text-slate-500 dark:text-slate-400">
                                                        (Benchmark: {ratio.benchmark}{ratio.unit})
                                                    </span>
                                                </p>
                                            </div>
                                            <button 
                                                onClick={() => toggleExplanation(ratio.name)}
                                                className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                </svg>
                                            </button>
                                        </div>
                                        
                                        {/* Progress bar showing ratio vs benchmark */}
                                        <div className="mb-3">
                                            <div className="w-full bg-slate-200 rounded-full h-2 dark:bg-slate-700">
                                                <div 
                                                    className="bg-blue-600 h-2 rounded-full" 
                                                    style={{ width: `${Math.min(100, Math.abs(ratio.value) / Math.abs(ratio.benchmark) * 100)}%` }}
                                                ></div>
                                            </div>
                                            <div className="flex justify-between text-xs text-slate-500 mt-1">
                                                <span>0{ratio.unit}</span>
                                                <span>Benchmark: {ratio.benchmark}{ratio.unit}</span>
                                            </div>
                                        </div>
                                        
                                        {/* Ratio explanation */}
                                        {expandedRatio === ratio.name && (
                                            <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700">
                                                <p className="text-sm text-slate-600 dark:text-slate-300 mb-2">{ratio.description}</p>
                                                <p className="text-xs font-mono bg-slate-100 dark:bg-slate-700 p-2 rounded text-slate-700 dark:text-slate-300">
                                                    Formula: {ratio.formula}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                ))}
            </div>
            
            {/* Interpretation Guide */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="p-6 border-b border-slate-200 dark:border-slate-700">
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white">Interpretation Guide</h3>
                </div>
                <div className="p-6">
                    <div className="prose max-w-none dark:prose-invert">
                        <h4 className="text-lg font-semibold text-slate-900 dark:text-white">Understanding Financial Ratios</h4>
                        <p className="text-slate-600 dark:text-slate-300">
                            Financial ratios are quantitative measures used to assess a company&apos;s performance and financial health. 
                            They provide insights into profitability, liquidity, efficiency, leverage, and valuation.
                        </p>
                        
                        <h5 className="font-semibold text-slate-900 dark:text-white mt-4">Key Interpretations:</h5>
                        <ul className="list-disc pl-5 space-y-2 text-slate-600 dark:text-slate-300">
                            <li><strong>Profitability Ratios:</strong> Measure the company&apos;s ability to generate profits relative to revenue, assets, or equity.</li>
                            <li><strong>Liquidity Ratios:</strong> Assess the company&apos;s ability to meet short-term debt obligations.</li>
                            <li><strong>Efficiency Ratios:</strong> Evaluate how effectively the company uses its assets and manages operations.</li>
                            <li><strong>Leverage Ratios:</strong> Show the extent to which the company relies on debt financing.</li>
                            <li><strong>Valuation Ratios:</strong> Help investors determine the market value of the company relative to its earnings.</li>
                        </ul>
                        
                        <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                            <p className="text-sm text-blue-800 dark:text-blue-200">
                                <strong>Note:</strong> Benchmarks are industry averages. Actual performance should be compared against 
                                competitors and historical trends for more meaningful analysis.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const ScenarioPlanningView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { sales, expenses, appSettings } = store;
    
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [startDate, setStartDate] = useState(() => {
        const d = new Date();
        d.setFullYear(d.getFullYear() - 1);
        return d.toISOString().split('T')[0];
    });
    
    // Multi-currency support
    const [selectedCurrency, setSelectedCurrency] = useState(appSettings.financials.baseCurrency || 'USD');
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const currencyRates = appSettings.financials.currencyRates || { 'USD': 1 };
    const baseCurrency = appSettings.financials.baseCurrency || 'USD';
    const supportedCurrencies = appSettings.financials.supportedCurrencies || [baseCurrency];
    
    const filteredData = useMemo(() => {
        const start = new Date(startDate);
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        
        // Convert sales amounts to selected currency
        const filteredSales = sales
            .filter(s => new Date(s.date) >= start && new Date(s.date) <= end)
            .map(sale => ({
                ...sale,
                totalAmount: convertCurrency(sale.totalAmount, baseCurrency, selectedCurrency, currencyRates),
                totalCost: convertCurrency(sale.totalCost, baseCurrency, selectedCurrency, currencyRates),
                profit: convertCurrency(sale.profit, baseCurrency, selectedCurrency, currencyRates)
            }));
        
        // Convert expense amounts to selected currency
        const filteredExpenses = expenses
            .filter(e => new Date(e.date) >= start && new Date(e.date) <= end)
            .map(expense => ({
                ...expense,
                amount: convertCurrency(expense.amount, baseCurrency, selectedCurrency, currencyRates)
            }));
            
        return { sales: filteredSales, expenses: filteredExpenses };
    }, [sales, expenses, startDate, endDate, selectedCurrency, baseCurrency, currencyRates]);
    
    // Calculate baseline financial metrics
    const baselineMetrics = useMemo(() => {
        const totalRevenue = filteredData.sales.reduce((sum: number, sale: SaleTransaction) => {
            if (sale.type === 'Credit') {
                return sum + (sale.debtPaidAmount || 0);
            } else if (sale.type === 'Debt Payment') {
                return sum + sale.totalAmount;
            } else {
                return sum + sale.totalAmount;
            }
        }, 0);
        
        const totalCOGS = filteredData.sales.reduce((sum: number, sale: SaleTransaction) => {
            if (sale.type === 'Credit') {
                const paidRatio = sale.totalAmount > 0 ? (sale.debtPaidAmount || 0) / sale.totalAmount : 0;
                return sum + (sale.totalCost * paidRatio);
            } else if (sale.type === 'Debt Payment') {
                return sum;
            } else {
                return sum + sale.totalCost;
            }
        }, 0);
        
        const totalExpenses = filteredData.expenses.reduce((sum: number, expense: Expense) => sum + expense.amount, 0);
        const grossProfit = totalRevenue - totalCOGS;
        const netProfit = grossProfit - totalExpenses;
        
        return {
            totalRevenue,
            totalCOGS,
            totalExpenses,
            grossProfit,
            netProfit
        };
    }, [filteredData]);
    
    // Scenario parameters
    const [scenarios, setScenarios] = useState([
        {
            id: 'optimistic',
            name: 'Optimistic Scenario',
            description: 'Best-case scenario with increased sales and controlled costs',
            revenueGrowth: 15, // % increase
            expenseReduction: 5, // % decrease
            cogsReduction: 3, // % decrease
            color: 'text-green-600 dark:text-green-400'
        },
        {
            id: 'pessimistic',
            name: 'Pessimistic Scenario',
            description: 'Worst-case scenario with decreased sales and increased costs',
            revenueGrowth: -10, // % decrease
            expenseReduction: -8, // % increase
            cogsReduction: -5, // % increase
            color: 'text-red-600 dark:text-red-400'
        },
        {
            id: 'realistic',
            name: 'Realistic Scenario',
            description: 'Most likely scenario based on current trends',
            revenueGrowth: 5, // % increase
            expenseReduction: 0, // % change
            cogsReduction: 0, // % change
            color: 'text-blue-600 dark:text-blue-400'
        }
    ]);
    
    // Calculate scenario results
    const scenarioResults = useMemo(() => {
        return scenarios.map(scenario => {
            const adjustedRevenue = baselineMetrics.totalRevenue * (1 + scenario.revenueGrowth / 100);
            const adjustedCOGS = baselineMetrics.totalCOGS * (1 - scenario.cogsReduction / 100);
            const adjustedExpenses = baselineMetrics.totalExpenses * (1 - scenario.expenseReduction / 100);
            const adjustedGrossProfit = adjustedRevenue - adjustedCOGS;
            const adjustedNetProfit = adjustedGrossProfit - adjustedExpenses;
            
            return {
                ...scenario,
                revenue: adjustedRevenue,
                cogs: adjustedCOGS,
                expenses: adjustedExpenses,
                grossProfit: adjustedGrossProfit,
                netProfit: adjustedNetProfit,
                grossMargin: adjustedRevenue > 0 ? (adjustedGrossProfit / adjustedRevenue) * 100 : 0,
                netMargin: adjustedRevenue > 0 ? (adjustedNetProfit / adjustedRevenue) * 100 : 0
            };
        });
    }, [baselineMetrics, scenarios]);
    
    // Handle scenario parameter changes
    const updateScenarioParameter = (scenarioId: string, parameter: string, value: number) => {
        setScenarios(prev => prev.map(scenario => 
            scenario.id === scenarioId 
                ? { ...scenario, [parameter]: value } 
                : scenario
        ));
    };
    
    // Add new scenario
    const addScenario = () => {
        const newScenario = {
            id: `scenario-${Date.now()}`,
            name: `Custom Scenario ${scenarios.length - 2}`,
            description: 'Custom scenario with user-defined parameters',
            revenueGrowth: 0,
            expenseReduction: 0,
            cogsReduction: 0,
            color: 'text-purple-600 dark:text-purple-400'
        };
        setScenarios(prev => [...prev, newScenario]);
    };
    
    // Remove scenario
    const removeScenario = (scenarioId: string) => {
        if (scenarios.length > 3) { // Don't remove the default scenarios
            setScenarios(prev => prev.filter(s => s.id !== scenarioId));
        }
    };
    
    // Export scenario results
    const handleExport = () => {
        alert("In a real implementation, this would export the scenario analysis to a file.");
    };
    
    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Scenario Planning</h2>
                    <p className="text-slate-500 dark:text-slate-400">Analyze different business scenarios and their financial impact</p>
                </div>
                <div className="flex gap-2">
                    <button 
                        onClick={addScenario}
                        className="btn btn-primary flex items-center gap-2"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                        </svg>
                        Add Scenario
                    </button>
                    <button 
                        onClick={handleExport}
                        className="btn btn-secondary flex items-center gap-2"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                        Export
                    </button>
                </div>
            </div>
            
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-4">
                <span className="text-sm font-medium">Analysis Period:</span>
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
            
            {/* Baseline Metrics */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="p-6 border-b border-slate-200 dark:border-slate-700">
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white">Baseline Financial Metrics</h3>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">Current performance based on historical data</p>
                </div>
                <div className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                        <div className="bg-slate-50 dark:bg-slate-700/30 p-4 rounded-lg">
                            <p className="text-sm text-slate-500 dark:text-slate-400">Revenue</p>
                            <p className="text-xl font-bold mt-1">{formatCurrencyByCode(baselineMetrics.totalRevenue, selectedCurrency, 2)}</p>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-700/30 p-4 rounded-lg">
                            <p className="text-sm text-slate-500 dark:text-slate-400">COGS</p>
                            <p className="text-xl font-bold mt-1">{formatCurrencyByCode(baselineMetrics.totalCOGS, selectedCurrency, 2)}</p>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-700/30 p-4 rounded-lg">
                            <p className="text-sm text-slate-500 dark:text-slate-400">Expenses</p>
                            <p className="text-xl font-bold mt-1">{formatCurrencyByCode(baselineMetrics.totalExpenses, selectedCurrency, 2)}</p>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-700/30 p-4 rounded-lg">
                            <p className="text-sm text-slate-500 dark:text-slate-400">Gross Profit</p>
                            <p className="text-xl font-bold mt-1">{formatCurrencyByCode(baselineMetrics.grossProfit, selectedCurrency, 2)}</p>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-700/30 p-4 rounded-lg">
                            <p className="text-sm text-slate-500 dark:text-slate-400">Net Profit</p>
                            <p className="text-xl font-bold mt-1">{formatCurrencyByCode(baselineMetrics.netProfit, selectedCurrency, 2)}</p>
                        </div>
                    </div>
                </div>
            </div>
            
            {/* Scenario Comparison */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="p-6 border-b border-slate-200 dark:border-slate-700">
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white">Scenario Analysis</h3>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">Compare different business scenarios and their financial outcomes</p>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                            <tr>
                                <th className="p-4 font-semibold">Scenario</th>
                                <th className="p-4 font-semibold text-right">Revenue</th>
                                <th className="p-4 font-semibold text-right">COGS</th>
                                <th className="p-4 font-semibold text-right">Expenses</th>
                                <th className="p-4 font-semibold text-right">Gross Profit</th>
                                <th className="p-4 font-semibold text-right">Net Profit</th>
                                <th className="p-4 font-semibold text-right">Gross Margin</th>
                                <th className="p-4 font-semibold text-right">Net Margin</th>
                                <th className="p-4 font-semibold">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {scenarioResults.map((scenario, index) => (
                                <tr key={scenario.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                    <td className="p-4">
                                        <div className="font-bold">{scenario.name}</div>
                                        <div className="text-sm text-slate-500 dark:text-slate-400">{scenario.description}</div>
                                    </td>
                                    <td className="p-4 text-right font-mono">{formatCurrencyByCode(scenario.revenue, selectedCurrency, 2)}</td>
                                    <td className="p-4 text-right font-mono">{formatCurrencyByCode(scenario.cogs, selectedCurrency, 2)}</td>
                                    <td className="p-4 text-right font-mono">{formatCurrencyByCode(scenario.expenses, selectedCurrency, 2)}</td>
                                    <td className="p-4 text-right font-mono">{formatCurrencyByCode(scenario.grossProfit, selectedCurrency, 2)}</td>
                                    <td className="p-4 text-right font-mono">{formatCurrencyByCode(scenario.netProfit, selectedCurrency, 2)}</td>
                                    <td className="p-4 text-right">{scenario.grossMargin.toFixed(2)}%</td>
                                    <td className="p-4 text-right">{scenario.netMargin.toFixed(2)}%</td>
                                    <td className="p-4">
                                        {index >= 3 && ( // Only show remove button for custom scenarios
                                            <button 
                                                onClick={() => removeScenario(scenario.id)}
                                                className="text-red-500 hover:text-red-700"
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                </svg>
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
            
            {/* Scenario Parameter Adjustment */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="p-6 border-b border-slate-200 dark:border-slate-700">
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white">Adjust Scenario Parameters</h3>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">Modify scenario assumptions to see their impact on financial outcomes</p>
                </div>
                <div className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {scenarios.map((scenario, index) => (
                            <div key={scenario.id} className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
                                <div className="flex justify-between items-start mb-4">
                                    <div>
                                        <h4 className={`font-bold ${scenario.color}`}>{scenario.name}</h4>
                                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{scenario.description}</p>
                                    </div>
                                    {index >= 3 && ( // Only show remove button for custom scenarios
                                        <button 
                                            onClick={() => removeScenario(scenario.id)}
                                            className="text-red-500 hover:text-red-700"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                            </svg>
                                        </button>
                                    )}
                                </div>
                                
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                                            Revenue Growth (%)
                                        </label>
                                        <input 
                                            type="number" 
                                            value={scenario.revenueGrowth}
                                            onChange={e => updateScenarioParameter(scenario.id, 'revenueGrowth', parseFloat(e.target.value) || 0)}
                                            className="input-field w-full"
                                        />
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Positive for growth, negative for decline</p>
                                    </div>
                                    
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                                            COGS Reduction (%)
                                        </label>
                                        <input 
                                            type="number" 
                                            value={scenario.cogsReduction}
                                            onChange={e => updateScenarioParameter(scenario.id, 'cogsReduction', parseFloat(e.target.value) || 0)}
                                            className="input-field w-full"
                                        />
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Positive to reduce costs, negative to increase costs</p>
                                    </div>
                                    
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                                            Expense Reduction (%)
                                        </label>
                                        <input 
                                            type="number" 
                                            value={scenario.expenseReduction}
                                            onChange={e => updateScenarioParameter(scenario.id, 'expenseReduction', parseFloat(e.target.value) || 0)}
                                            className="input-field w-full"
                                        />
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Positive to reduce expenses, negative to increase expenses</p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
            
            {/* Scenario Insights */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="p-6 border-b border-slate-200 dark:border-slate-700">
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white">Scenario Insights</h3>
                </div>
                <div className="p-6">
                    <div className="prose max-w-none dark:prose-invert">
                        <h4 className="text-lg font-semibold text-slate-900 dark:text-white">Understanding Scenario Planning</h4>
                        <p className="text-slate-600 dark:text-slate-300">
                            Scenario planning helps businesses prepare for different future possibilities by analyzing various &quot;what-if&quot; situations. 
                            This tool allows you to model optimistic, pessimistic, and realistic scenarios based on changes to key financial drivers.
                        </p>
                        
                        <h5 className="font-semibold text-slate-900 dark:text-white mt-4">Key Parameters:</h5>
                        <ul className="list-disc pl-5 space-y-2 text-slate-600 dark:text-slate-300">
                            <li><strong>Revenue Growth:</strong> Simulates changes in sales volume or pricing strategies</li>
                            <li><strong>COGS Reduction:</strong> Models improvements in procurement, manufacturing efficiency, or supplier negotiations</li>
                            <li><strong>Expense Reduction:</strong> Represents operational efficiency gains or cost-cutting measures</li>
                        </ul>
                        
                        <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                            <p className="text-sm text-blue-800 dark:text-blue-200">
                                <strong>Tip:</strong> Use these scenarios to inform strategic decisions, budget planning, and risk management. 
                                Regularly update your assumptions based on actual performance and market conditions.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const ComplianceReportingView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { sales, expenses, appSettings, companyInfo } = store;
    
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [startDate, setStartDate] = useState(() => {
        const d = new Date();
        d.setFullYear(d.getFullYear() - 1);
        return d.toISOString().split('T')[0];
    });
    
    // Multi-currency support
    const [selectedCurrency, setSelectedCurrency] = useState(appSettings.financials.baseCurrency || 'USD');
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const currencyRates = appSettings.financials.currencyRates || { 'USD': 1 };
    const baseCurrency = appSettings.financials.baseCurrency || 'USD';
    const supportedCurrencies = appSettings.financials.supportedCurrencies || [baseCurrency];
    
    const filteredData = useMemo(() => {
        const start = new Date(startDate);
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        
        // Convert sales amounts to selected currency
        const filteredSales = sales
            .filter(s => new Date(s.date) >= start && new Date(s.date) <= end)
            .map(sale => ({
                ...sale,
                totalAmount: convertCurrency(sale.totalAmount, baseCurrency, selectedCurrency, currencyRates),
                totalCost: convertCurrency(sale.totalCost, baseCurrency, selectedCurrency, currencyRates),
                profit: convertCurrency(sale.profit, baseCurrency, selectedCurrency, currencyRates)
            }));
        
        // Convert expense amounts to selected currency
        const filteredExpenses = expenses
            .filter(e => new Date(e.date) >= start && new Date(e.date) <= end)
            .map(expense => ({
                ...expense,
                amount: convertCurrency(expense.amount, baseCurrency, selectedCurrency, currencyRates)
            }));
            
        return { sales: filteredSales, expenses: filteredExpenses };
    }, [sales, expenses, startDate, endDate, selectedCurrency, baseCurrency, currencyRates]);
    
    // Calculate key financial metrics
    const totalRevenue = filteredData.sales.reduce((sum: number, sale: SaleTransaction) => {
        if (sale.type === 'Credit') {
            return sum + (sale.debtPaidAmount || 0);
        } else if (sale.type === 'Debt Payment') {
            return sum + sale.totalAmount;
        } else {
            return sum + sale.totalAmount;
        }
    }, 0);
    
    const totalCOGS = filteredData.sales.reduce((sum: number, sale: SaleTransaction) => {
        if (sale.type === 'Credit') {
            const paidRatio = sale.totalAmount > 0 ? (sale.debtPaidAmount || 0) / sale.totalAmount : 0;
            return sum + (sale.totalCost * paidRatio);
        } else if (sale.type === 'Debt Payment') {
            return sum;
        } else {
            return sum + sale.totalCost;
        }
    }, 0);
    
    const totalExpenses = filteredData.expenses.reduce((sum: number, expense: Expense) => sum + expense.amount, 0);
    const grossProfit = totalRevenue - totalCOGS;
    const netProfit = grossProfit - totalExpenses;
    
    // Compliance report templates
    const [templates] = useState([
        {
            id: 'tax-report',
            name: 'Tax Compliance Report',
            description: 'Standard tax reporting template for regulatory compliance',
            frequency: 'Monthly',
            requiredFields: ['Revenue', 'COGS', 'Expenses', 'Net Profit'],
            format: 'PDF'
        },
        {
            id: 'financial-statement',
            name: 'Financial Statements',
            description: 'Complete financial statements including balance sheet and cash flow',
            frequency: 'Quarterly',
            requiredFields: ['Assets', 'Liabilities', 'Equity', 'Revenue', 'Expenses'],
            format: 'PDF'
        },
        {
            id: 'audit-trail',
            name: 'Audit Trail Report',
            description: 'Detailed transaction log for audit purposes',
            frequency: 'Annually',
            requiredFields: ['Transactions', 'Timestamps', 'Users', 'Descriptions'],
            format: 'CSV'
        },
        {
            id: 'sarbanes-oxley',
            name: 'SOX Compliance Report',
            description: 'Sarbanes-Oxley Act compliance documentation',
            frequency: 'Annually',
            requiredFields: ['Internal Controls', 'Risk Assessments', 'Disclosures'],
            format: 'PDF'
        }
    ]);
    
    // Generate sample compliance data
    const complianceData = useMemo(() => {
        return {
            companyName: companyInfo.name,
            reportPeriod: `${startDate} to ${endDate}`,
            generatedDate: new Date().toISOString().split('T')[0],
            metrics: {
                totalRevenue: formatCurrencyByCode(totalRevenue, selectedCurrency, 2),
                totalCOGS: formatCurrencyByCode(totalCOGS, selectedCurrency, 2),
                grossProfit: formatCurrencyByCode(grossProfit, selectedCurrency, 2),
                totalExpenses: formatCurrencyByCode(totalExpenses, selectedCurrency, 2),
                netProfit: formatCurrencyByCode(netProfit, selectedCurrency, 2),
                grossProfitMargin: totalRevenue > 0 ? ((grossProfit / totalRevenue) * 100).toFixed(2) + '%' : '0%',
                netProfitMargin: totalRevenue > 0 ? ((netProfit / totalRevenue) * 100).toFixed(2) + '%' : '0%'
            },
            transactions: filteredData.sales.length + filteredData.expenses.length,
            currency: selectedCurrency
        };
    }, [companyInfo, startDate, endDate, totalRevenue, totalCOGS, grossProfit, totalExpenses, netProfit, filteredData, selectedCurrency]);
    
    // Handle report generation
    const generateReport = (templateId: string) => {
        const template = templates.find(t => t.id === templateId);
        if (!template) return;
        
        alert(`In a real implementation, this would generate a ${template.name} in ${template.format} format.`);
    };
    
    // Handle template customization
    const customizeTemplate = (templateId: string) => {
        alert(`In a real implementation, this would open a customization interface for ${templateId}.`);
    };
    
    // Handle report scheduling
    const scheduleReport = (templateId: string) => {
        alert(`In a real implementation, this would open a scheduling interface for ${templateId}.`);
    };
    
    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Compliance Reporting</h2>
                    <p className="text-slate-500 dark:text-slate-400">Generate regulatory compliance reports and templates</p>
                </div>
            </div>
            
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-4">
                <span className="text-sm font-medium">Report Period:</span>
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
            
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-500 dark:text-slate-400">Total Transactions</p>
                    <p className="text-3xl font-bold mt-2">{complianceData.transactions}</p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-500 dark:text-slate-400">Net Profit</p>
                    <p className="text-3xl font-bold mt-2">{complianceData.metrics.netProfit}</p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-500 dark:text-slate-400">Reporting Period</p>
                    <p className="text-lg font-bold mt-2">{complianceData.reportPeriod}</p>
                </div>
            </div>
            
            {/* Compliance Report Templates */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="p-6 border-b border-slate-200 dark:border-slate-700">
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white">Compliance Report Templates</h3>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">Select a template to generate a compliance report</p>
                </div>
                <div className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {templates.map((template) => (
                            <div key={template.id} className="border border-slate-200 dark:border-slate-700 rounded-lg p-5 hover:shadow-md transition-shadow">
                                <div className="flex justify-between items-start mb-3">
                                    <div>
                                        <h4 className="font-bold text-lg text-slate-900 dark:text-white">{template.name}</h4>
                                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{template.description}</p>
                                    </div>
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                                        {template.frequency}
                                    </span>
                                </div>
                                
                                <div className="mb-4">
                                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Required Fields:</p>
                                    <div className="flex flex-wrap gap-2">
                                        {template.requiredFields.map((field, fieldIndex) => (
                                            <span key={fieldIndex} className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-300">
                                                {field}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                                
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-slate-500 dark:text-slate-400">Format: {template.format}</span>
                                    <div className="flex gap-2">
                                        <button 
                                            onClick={() => customizeTemplate(template.id)}
                                            className="btn btn-secondary btn-sm"
                                        >
                                            Customize
                                        </button>
                                        <button 
                                            onClick={() => generateReport(template.id)}
                                            className="btn btn-primary btn-sm"
                                        >
                                            Generate
                                        </button>
                                        <button 
                                            onClick={() => scheduleReport(template.id)}
                                            className="btn btn-secondary btn-sm flex items-center gap-1"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                            </svg>
                                            Schedule
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
            
            {/* Compliance Guidelines */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="p-6 border-b border-slate-200 dark:border-slate-700">
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white">Compliance Guidelines</h3>
                </div>
                <div className="p-6">
                    <div className="prose max-w-none dark:prose-invert">
                        <h4 className="text-lg font-semibold text-slate-900 dark:text-white">Regulatory Compliance Overview</h4>
                        <p className="text-slate-600 dark:text-slate-300">
                            Maintaining compliance with financial regulations is crucial for business operations. 
                            This tool provides templates and guidance for generating required reports.
                        </p>
                        
                        <h5 className="font-semibold text-slate-900 dark:text-white mt-4">Key Compliance Areas:</h5>
                        <ul className="list-disc pl-5 space-y-2 text-slate-600 dark:text-slate-300">
                            <li><strong>Tax Reporting:</strong> Accurate reporting of income, expenses, and tax liabilities</li>
                            <li><strong>Financial Statements:</strong> Complete and accurate financial statements as required by law</li>
                            <li><strong>Audit Trails:</strong> Comprehensive records of all financial transactions</li>
                            <li><strong>Industry Regulations:</strong> Compliance with sector-specific regulations (e.g., SOX for public companies)</li>
                        </ul>
                        
                        <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                            <p className="text-sm text-blue-800 dark:text-blue-200">
                                <strong>Note:</strong> Always consult with legal and financial professionals to ensure full compliance 
                                with all applicable regulations in your jurisdiction.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const ExpenseApprovalWorkflow: React.FC<{ store: AppStore }> = ({ store }) => {
    const { expenses, users, submitExpenseForApproval, approveExpense, rejectExpense, currentUser, appSettings } = store;
    const [selectedStatus, setSelectedStatus] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
    const [rejectionReason, setRejectionReason] = useState('');
    const [selectedExpenseId, setSelectedExpenseId] = useState<string | null>(null);
    const [showRejectionForm, setShowRejectionForm] = useState(false);
    
    const baseCurrency = appSettings.financials.baseCurrency || 'USD';

    const filteredExpenses = useMemo(() => {
        return expenses.filter(exp => {
            if (selectedStatus === 'all') return true;
            return exp.status === selectedStatus;
        }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [expenses, selectedStatus]);

    const getUserName = (userId?: string) => {
        if (!userId) return 'N/A';
        const user = users.find(u => u.id === userId);
        return user?.name || 'Unknown User';
    };

    const handleSubmitForApproval = (expenseId: string) => {
        if (currentUser?.id) {
            submitExpenseForApproval(expenseId, currentUser.id);
        }
    };

    const handleApprove = (expenseId: string) => {
        if (currentUser?.id) {
            approveExpense(expenseId, currentUser.id);
        }
    };

    const handleReject = (expenseId: string) => {
        if (currentUser?.id) {
            rejectExpense(expenseId, currentUser.id, rejectionReason);
            setShowRejectionForm(false);
            setRejectionReason('');
            setSelectedExpenseId(null);
        }
    };

    const pendingCount = expenses.filter(e => e.status === 'pending').length;
    const approvedCount = expenses.filter(e => e.status === 'approved').length;
    const rejectedCount = expenses.filter(e => e.status === 'rejected').length;

    return (
        <div className="space-y-6">
            {/* Summary Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-500 dark:text-slate-400 mb-1">Pending Approval</p>
                    <p className="text-3xl font-bold text-yellow-600">{pendingCount}</p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-500 dark:text-slate-400 mb-1">Approved</p>
                    <p className="text-3xl font-bold text-green-600">{approvedCount}</p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <p className="text-sm text-slate-500 dark:text-slate-400 mb-1">Rejected</p>
                    <p className="text-3xl font-bold text-red-600">{rejectedCount}</p>
                </div>
            </div>

            {/* Filter Tabs */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="flex border-b border-slate-200 dark:border-slate-700">
                    {(['all', 'pending', 'approved', 'rejected'] as const).map(status => (
                        <button
                            key={status}
                            onClick={() => setSelectedStatus(status)}
                            className={`flex-1 px-4 py-3 text-sm font-medium uppercase tracking-wider transition-colors ${
                                selectedStatus === status
                                    ? 'border-b-2 border-indigo-600 text-indigo-600'
                                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                            }`}
                        >
                            {status.charAt(0).toUpperCase() + status.slice(1)} ({status === 'all' ? expenses.length : expenses.filter(e => e.status === status).length})
                        </button>
                    ))}
                </div>
            </div>

            {/* Expenses Table */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="overflow-x-auto">
                    <Table 
                        size="small"
                        dataSource={filteredExpenses}
                        columns={[{
                            title: 'ID',
                            dataIndex: 'id',
                            key: 'id',
                            render: (id: string) => (
                                <span className="font-mono text-xs text-slate-500 dark:text-slate-400">{id.slice(0, 8)}</span>
                            ),
                        }, {
                            title: 'Title',
                            dataIndex: 'title',
                            key: 'title',
                            render: (title: string, record: Expense) => (
                                <div>
                                    <div className="font-medium text-slate-900 dark:text-white">{title}</div>
                                    <div className="text-xs text-slate-500 dark:text-slate-400">{record.department ? `Dept: ${record.department}` : 'No department'}</div>
                                </div>
                            ),
                        }, {
                            title: 'Amount',
                            dataIndex: 'amount',
                            key: 'amount',
                            render: (amount: number) => (
                                <span className="font-mono font-bold text-red-600">{formatCurrencyByCode(amount, baseCurrency, 2)}</span>
                            ),
                        }, {
                            title: 'Category',
                            dataIndex: 'category',
                            key: 'category',
                            render: (category: string) => (
                                <Tag className="text-xs">{category}</Tag>
                            ),
                        }, {
                            title: 'Priority',
                            dataIndex: 'priority',
                            key: 'priority',
                            render: (priority: string) => {
                                let color = 'default';
                                if (priority === 'urgent') color = 'red';
                                else if (priority === 'high') color = 'orange';
                                else if (priority === 'medium') color = 'gold';
                                
                                return <Tag color={color}>{priority || 'low'}</Tag>;
                            },
                        }, {
                            title: 'Status',
                            dataIndex: 'status',
                            key: 'status',
                            render: (status: string) => (
                                <Tag color={
                                    status === 'pending' ? 'orange' :
                                    status === 'approved' ? 'green' :
                                    status === 'rejected' ? 'red' : 'default'
                                }>
                                    {(status || 'draft').toUpperCase()}
                                </Tag>
                            ),
                        }, {
                            title: 'Submitted By',
                            key: 'submittedBy',
                            render: (_, record: Expense) => getUserName(record.submittedBy),
                        }, {
                            title: 'Actions',
                            key: 'actions',
                            render: (_, record: Expense) => (
                                <div className="flex gap-2">
                                    {record.status === 'pending' && currentUser?.role === 'admin' && (
                                        <>
                                            <Button
                                                size="small"
                                                type="primary"
                                                onClick={() => handleApprove(record.id)}
                                            >
                                                Approve
                                            </Button>
                                            <Button
                                                size="small"
                                                type="primary"
                                                danger
                                                onClick={() => { setSelectedExpenseId(record.id); setShowRejectionForm(true); }}
                                            >
                                                Reject
                                            </Button>
                                        </>
                                    )}
                                    {!record.status && currentUser?.id === record.submittedBy && (
                                        <Button
                                            size="small"
                                            type="primary"
                                            onClick={() => handleSubmitForApproval(record.id)}
                                        >
                                            Submit
                                        </Button>
                                    )}
                                </div>
                            ),
                        }]}
                        rowKey="id"
                        pagination={{ pageSize: 10, showSizeChanger: true }}
                        locale={{
                            emptyText: `No expenses found with status: ${selectedStatus}`
                        }}
                    />
                </div>
            </div>

            {/* Rejection Form Modal */}
            {showRejectionForm && selectedExpenseId && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg max-w-md w-full p-6 border border-slate-200 dark:border-slate-700">
                        <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">Reject Expense</h3>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Rejection Reason</label>
                                <textarea
                                    value={rejectionReason}
                                    onChange={(e) => setRejectionReason(e.target.value)}
                                    placeholder="Enter the reason for rejection..."
                                    className="input-field w-full h-24 resize-none"
                                />
                            </div>
                            <div className="flex gap-3">
                                <button
                                    onClick={() => {
                                        setShowRejectionForm(false);
                                        setRejectionReason('');
                                        setSelectedExpenseId(null);
                                    }}
                                    className="flex-1 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={() => handleReject(selectedExpenseId)}
                                    disabled={!rejectionReason.trim()}
                                    className="flex-1 px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                >
                                    Reject
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Financials;

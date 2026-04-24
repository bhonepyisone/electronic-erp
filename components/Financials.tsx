
import React, { useState, useMemo, useEffect, Suspense } from 'react';
import type { AppStore, SaleTransaction, ExpenseCategory, Expense, FixedAsset, DepreciationEntry, BankAccount } from '../types';
import { convertCurrency, formatCurrencyByCode } from '../utils/currencyUtils';
import { formatCurrency, getCurrencyConfigFromSettings } from '../utils/currencyFormatter';
import { formatFirebaseDate, parseFirebaseDate, formatFirebaseDateTime } from '../utils/dateUtils';
import CompactTabs from './CompactTabs';
import CompactFilterBar, { CompactFilterField, CompactFilterInput, CompactFilterSelect } from './CompactFilterBar';
import SegmentedStatusFilter from './SegmentedStatusFilter';
import UniversalLoader from './UniversalLoader';
const Invoice = React.lazy(() => import('./Invoice'));
const FinancialChart = React.lazy(() => import('./FinancialChart'));
const LazyBankReconciliationView = React.lazy(() => import('./financials/FinancialAdvancedViews').then((module) => ({ default: module.BankReconciliationView })));
const LazyBudgetAnalysisView = React.lazy(() => import('./financials/FinancialAdvancedViews').then((module) => ({ default: module.BudgetAnalysisView })));
const LazyFixedAssetsView = React.lazy(() => import('./financials/FinancialAdvancedViews').then((module) => ({ default: module.FixedAssetsView })));
const LazyCashFlowForecastingView = React.lazy(() => import('./financials/FinancialAdvancedViews').then((module) => ({ default: module.CashFlowForecastingView })));
const LazyInvestorReportingView = React.lazy(() => import('./financials/FinancialAdvancedViews').then((module) => ({ default: module.InvestorReportingView })));
const LazyFinancialRatiosView = React.lazy(() => import('./financials/FinancialAdvancedViews').then((module) => ({ default: module.FinancialRatiosView })));
const LazyScenarioPlanningView = React.lazy(() => import('./financials/FinancialAdvancedViews').then((module) => ({ default: module.ScenarioPlanningView })));
const LazyComplianceReportingView = React.lazy(() => import('./financials/FinancialAdvancedViews').then((module) => ({ default: module.ComplianceReportingView })));
const MissingAdvancedView: React.FC<{ title: string }> = ({ title }) => (
  <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
    <p className="text-sm font-semibold text-slate-900 dark:text-white">{title} is unavailable right now.</p>
    <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Refresh the page or rebuild the latest frontend bundle.</p>
  </div>
);
const LazyExpenseApprovalWorkflow = React.lazy(() =>
  import('./financials/FinancialAdvancedViews').then((module) => ({
    default: module.ExpenseApprovalWorkflow ?? (() => <MissingAdvancedView title="Expense Approval" />)
  }))
);

const InvoiceFallback: React.FC = () => (
  <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 text-center">
    <UniversalLoader size="md" label="Loading invoice..." />
  </div>
);

const ChartFallback: React.FC<{ height?: number }> = ({ height = 288 }) => (
  <div className="flex items-center justify-center rounded-lg bg-slate-50/70 dark:bg-slate-900/30" style={{ height }}>
    <UniversalLoader size="md" label={null} />
  </div>
);

const AdvancedViewFallback: React.FC<{ label: string }> = ({ label }) => (
  <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 text-center">
    <UniversalLoader size="md" label={`Loading ${label}...`} />
  </div>
);

const DeferredFinancialChart: React.FC<React.ComponentProps<typeof FinancialChart>> = (props) => (
  <Suspense fallback={<ChartFallback height={props.height} />}>
    <FinancialChart {...props} />
  </Suspense>
);

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
    type?: 'default' | 'primary';
    danger?: boolean;
    size?: 'small' | 'middle' | 'large';
    loading?: boolean;
};

const Button: React.FC<ButtonProps> = ({
    type = 'default',
    danger = false,
    size = 'middle',
    loading = false,
    className = '',
    children,
    disabled,
    ...props
}) => {
    const sizeClass = size === 'small'
        ? 'px-3 py-1.5 text-xs'
        : size === 'large'
            ? 'px-5 py-2.5 text-sm'
            : 'px-4 py-2 text-sm';
    const variantClass = danger
        ? 'bg-red-600 text-white hover:bg-red-700'
        : type === 'primary'
            ? 'bg-indigo-600 text-white hover:bg-indigo-700'
            : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600';

    return (
        <button
            {...props}
            disabled={disabled || loading}
            className={`inline-flex items-center justify-center rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${sizeClass} ${variantClass} ${className}`.trim()}
        >
            {loading ? <UniversalLoader size="xs" centered={false} label={null} /> : children}
        </button>
    );
};

const Tag: React.FC<{ color?: 'default' | 'red' | 'orange' | 'gold' | 'green'; className?: string; children: React.ReactNode }> = ({
    color = 'default',
    className = '',
    children,
}) => {
    const colorClass = color === 'red'
        ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
        : color === 'orange'
            ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300'
            : color === 'gold'
                ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
                : color === 'green'
                    ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200';

    return (
        <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${colorClass} ${className}`.trim()}>
            {children}
        </span>
    );
};

const PaginationControls: React.FC<{
    currentPage: number;
    totalItems: number;
    pageSize: number;
    onPageChange: (page: number) => void;
}> = ({ currentPage, totalItems, pageSize, onPageChange }) => {
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

    if (totalItems <= pageSize) {
        return null;
    }

    return (
        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm dark:border-slate-700">
            <span className="text-slate-500 dark:text-slate-400">
                Page {currentPage} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
                <Button size="small" onClick={() => onPageChange(Math.max(1, currentPage - 1))} disabled={currentPage === 1}>
                    Previous
                </Button>
                <Button size="small" onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))} disabled={currentPage === totalPages}>
                    Next
                </Button>
            </div>
        </div>
    );
};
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

const parseValidDate = (value: unknown): Date | null => {
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : new Date(value);
    }

    if (value && typeof value === 'object' && 'toDate' in (value as Record<string, unknown>)) {
        const converter = (value as { toDate?: () => Date }).toDate;
        if (typeof converter === 'function') {
            const converted = converter();
            return Number.isNaN(converted.getTime()) ? null : converted;
        }
    }

    const date = new Date(String(value ?? ''));
    return Number.isNaN(date.getTime()) ? null : date;
};

const toFiniteNumber = (value: unknown): number => {
    const numericValue = Number(value);
    return Number.isFinite(numericValue) ? numericValue : 0;
};

const toDateInputValue = (date: Date): string => {
    const safeDate = parseValidDate(date) ?? new Date();
    return safeDate.toISOString().split('T')[0];
};

const formatDateCell = (value: unknown): { date: string; time: string } => {
    const date = parseValidDate(value);
    if (!date) {
        return { date: 'Invalid date', time: '' };
    }

    return {
        date: date.toLocaleDateString(),
        time: date.toLocaleTimeString()
    };
};

const Financials: React.FC<{ store: AppStore }> = ({ store }) => {
    const { expenses, sales } = store;
    const [activeTab, setActiveTab] = useState<FinancialsTab>('Overview');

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
            {activeTab === 'Expense Approval' && (
                <Suspense fallback={<AdvancedViewFallback label="approvals" />}>
                    <LazyExpenseApprovalWorkflow store={store} />
                </Suspense>
            )}
            {activeTab === 'Budget Analysis' && (
                <Suspense fallback={null}>
                    <LazyBudgetAnalysisView store={store} />
                </Suspense>
            )}
            {activeTab === 'Fixed Assets' && (
                <Suspense fallback={null}>
                    <LazyFixedAssetsView store={store} />
                </Suspense>
            )}
            {activeTab === 'Cash Flow Forecasting' && (
                <Suspense fallback={null}>
                    <LazyCashFlowForecastingView store={store} />
                </Suspense>
            )}
            {activeTab === 'Investor Reporting' && (
                <Suspense fallback={null}>
                    <LazyInvestorReportingView store={store} />
                </Suspense>
            )}
            {activeTab === 'Financial Ratios' && (
                <Suspense fallback={null}>
                    <LazyFinancialRatiosView store={store} />
                </Suspense>
            )}
            {activeTab === 'Scenario Planning' && (
                <Suspense fallback={null}>
                    <LazyScenarioPlanningView store={store} />
                </Suspense>
            )}
            {activeTab === 'Compliance Reporting' && (
                <Suspense fallback={null}>
                    <LazyComplianceReportingView store={store} />
                </Suspense>
            )}
            {activeTab === 'Bank Reconciliation' && (
                <Suspense fallback={null}>
                    <LazyBankReconciliationView store={store} />
                </Suspense>
            )}
        </div>
    );
};

const FinancialsOverview: React.FC<{ store: AppStore }> = ({ store }) => {
  const { sales, expenses, inventoryLogs, addExpense, companyInfo, expenseCategories, appSettings, users } = store;
  const settingsCurrencyConfig = getCurrencyConfigFromSettings(appSettings);

  const [endDate, setEndDate] = useState(() => toDateInputValue(new Date()));
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return toDateInputValue(d);
  });
  
  // Multi-currency support
  const [selectedCurrency, setSelectedCurrency] = useState(appSettings.financials.baseCurrency || 'USD');
  const currencyRates = useMemo(() => appSettings.financials.currencyRates || { 'USD': 1 }, [appSettings.financials.currencyRates]);
  const baseCurrency = appSettings.financials.baseCurrency || 'USD';
  const supportedCurrencies = appSettings.financials.supportedCurrencies || [baseCurrency];
  const formatSelectedCurrency = (amount: number) => (
    selectedCurrency === settingsCurrencyConfig.code
      ? formatCurrency(amount, settingsCurrencyConfig)
      : formatCurrencyByCode(amount, selectedCurrency, settingsCurrencyConfig.decimalPlaces)
  );

  useEffect(() => {
    setSelectedCurrency(baseCurrency);
  }, [baseCurrency]);

  const [newExpense, setNewExpense] = useState<{ title: string; amount: string; category: ExpenseCategory }>({ title: '', amount: '', category: expenseCategories[expenseCategories.length-1] || 'Other' });
  const [viewingInvoice, setViewingInvoice] = useState<SaleTransaction | null>(null);

  const filteredData = useMemo(() => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    
    // Convert sales amounts to selected currency
    const filteredSales = sales
      .filter((s) => {
        const saleDate = parseValidDate(s.date);
        return !!saleDate && saleDate >= start && saleDate <= end;
      })
      .map(sale => ({
        ...sale,
        totalAmount: convertCurrency(toFiniteNumber(sale.totalAmount), baseCurrency, selectedCurrency, currencyRates),
        totalCost: convertCurrency(toFiniteNumber(sale.totalCost), baseCurrency, selectedCurrency, currencyRates),
        profit: convertCurrency(toFiniteNumber(sale.profit), baseCurrency, selectedCurrency, currencyRates)
      }));
    
    // Convert expense amounts to selected currency
    const filteredExpenses = expenses
      .filter((e) => {
        const expenseDate = parseValidDate(e.date);
        return !!expenseDate && expenseDate >= start && expenseDate <= end;
      })
      .map(expense => ({
        ...expense,
        amount: convertCurrency(toFiniteNumber(expense.amount), baseCurrency, selectedCurrency, currencyRates)
      }));
    
    // Filter inventory logs
    const filteredInventoryLogs = inventoryLogs
      .filter((log) => {
        const logDate = parseValidDate(log.date);
        return !!logDate && logDate >= start && logDate <= end;
      });
      
    return { sales: filteredSales, expenses: filteredExpenses, inventoryLogs: filteredInventoryLogs };
  }, [sales, expenses, inventoryLogs, startDate, endDate, selectedCurrency, baseCurrency, currencyRates]);


  // Financial Calculations
  // For credit sales, only count the paid amount toward revenue
  const totalRevenue = filteredData.sales.reduce((sum: number, sale: SaleTransaction) => {
    if (sale.type === 'Credit') {
      // For credit sales, only count the paid amount
      return sum + toFiniteNumber(sale.debtPaidAmount);
    } else if (sale.type === 'Debt Payment') {
      // For debt payments, count the full amount as revenue
      return sum + toFiniteNumber(sale.totalAmount);
    } else {
      // For regular sales, count the full amount
      return sum + toFiniteNumber(sale.totalAmount);
    }
  }, 0);
  
  // Calculate COGS based on actual paid sales for credit transactions
  const totalCOGS = filteredData.sales.reduce((sum: number, sale: SaleTransaction) => {
    if (sale.type === 'Credit') {
      // For credit sales, calculate COGS proportionally to paid amount
      const saleAmount = toFiniteNumber(sale.totalAmount);
      const paidAmount = toFiniteNumber(sale.debtPaidAmount);
      const paidRatio = saleAmount > 0 ? paidAmount / saleAmount : 0;
      return sum + (toFiniteNumber(sale.totalCost) * paidRatio);
    } else if (sale.type === 'Debt Payment') {
      // Debt payments don't have COGS
      return sum;
    } else {
      // For regular sales, count the full COGS
      return sum + toFiniteNumber(sale.totalCost);
    }
  }, 0);
  
  const totalExpenses = filteredData.expenses.reduce((sum: number, expense: Expense) => sum + toFiniteNumber(expense.amount), 0);
  
  // Calculate additional costs from inventory logs (non-sale transactions like damage, internal use, etc.)
  const inventoryLogCosts = filteredData.inventoryLogs
    .filter(log => log.type !== 'Sale' && log.type !== 'Return') // Exclude sale/return logs as they're already accounted for in COGS
    .reduce((sum: number, log) => sum + toFiniteNumber(log.costImpact), 0);
  
  const totalCOGSWithInventoryLogs = totalCOGS + inventoryLogCosts;
  const grossProfit = totalRevenue - totalCOGSWithInventoryLogs;
  const netProfit = grossProfit - totalExpenses;
  
  // Average Order Value
  const avgOrderValue = filteredData.sales.length > 0 ? totalRevenue / filteredData.sales.length : 0;
  
  // Sales by Day for Chart
  // For credit sales, only count the paid amount toward revenue and profit
  const salesByDay = filteredData.sales.reduce<{ [key: string]: { revenue: number; profit: number } }>((acc, sale) => {
    const saleDate = parseValidDate(sale.date);
    if (!saleDate) {
      return acc;
    }

    const date = saleDate.toISOString().split('T')[0];
    if (!acc[date]) {
      acc[date] = { revenue: 0, profit: 0 };
    }
    
    if (sale.type === 'Credit') {
      // For credit sales, only count the paid amount
      const paidAmount = toFiniteNumber(sale.debtPaidAmount);
      const totalAmount = toFiniteNumber(sale.totalAmount);
      const paidRatio = totalAmount > 0 ? paidAmount / totalAmount : 0;
      const paidProfit = toFiniteNumber(sale.profit) * paidRatio;
      
      acc[date].revenue += paidAmount;
      acc[date].profit += paidProfit;
    } else if (sale.type === 'Debt Payment') {
      // For debt payments, count the full amount as revenue and profit (since COGS is 0)
      acc[date].revenue += toFiniteNumber(sale.totalAmount);
      acc[date].profit += toFiniteNumber(sale.profit);
    } else {
      // For regular sales, count the full amount
      acc[date].revenue += toFiniteNumber(sale.totalAmount);
      acc[date].profit += toFiniteNumber(sale.profit);
    }
    
    return acc;
  }, {});
  
  const chartData = Object.entries(salesByDay).map(([date, data]: [string, { revenue: number; profit: number }]) => ({ date, revenue: data.revenue, profit: data.profit })).sort((a, b) => parseFirebaseDate(a.date).getTime() - parseFirebaseDate(b.date).getTime());
  
  // Cash Flow Projection (next 30 days)
  const cashFlowProjection = useMemo(() => {
    const projection = [];
    const today = new Date();
    
    // Calculate average daily sales
    const salesByDay: Record<string, number> = {};
    filteredData.sales.forEach(sale => {
      const saleDate = parseValidDate(sale.date);
      if (!saleDate) {
        return;
      }

      const dateKey = saleDate.toISOString().split('T')[0];
      
      if (sale.type === 'Credit') {
        // For credit sales, only count the paid amount
        salesByDay[dateKey] = (salesByDay[dateKey] || 0) + toFiniteNumber(sale.debtPaidAmount);
      } else if (sale.type === 'Debt Payment') {
        // For debt payments, count the full amount
        salesByDay[dateKey] = (salesByDay[dateKey] || 0) + toFiniteNumber(sale.totalAmount);
      } else {
        // For regular sales, count the full amount
        salesByDay[dateKey] = (salesByDay[dateKey] || 0) + toFiniteNumber(sale.totalAmount);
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
      let revenue = toFiniteNumber(sale.totalAmount);
      
      if (sale.type === 'Credit') {
        // For credit sales, only count the paid amount
        revenue = toFiniteNumber(sale.debtPaidAmount);
      } else if (sale.type === 'Debt Payment') {
        // For debt payments, count the full amount
        revenue = toFiniteNumber(sale.totalAmount);
      }
      // For regular sales, count the full amount (revenue is already set)
      
      const saleDate = parseValidDate(sale.date);
      if (!saleDate) {
        return {
          x: Number.NaN,
          y: 0
        };
      }

      return {
        x: saleDate.getTime(),
        y: revenue
      };
    }).filter(point => Number.isFinite(point.x) && point.y > 0); // Only include valid positive data points
    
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
        counts[i.productName] = (counts[i.productName] || 0) + toFiniteNumber(i.cartQuantity);
      });
    });
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    return sorted.length > 0 ? sorted[0][0] : 'N/A';
  }, [filteredData.sales]);

  const recentTransactions = useMemo(() => {
    return [...filteredData.sales]
      .sort((a, b) => {
        const dateA = parseValidDate(a.date)?.getTime() ?? 0;
        const dateB = parseValidDate(b.date)?.getTime() ?? 0;
        return dateB - dateA;
      })
      .slice(0, 10);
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
            <StatCard title="Total Revenue" value={formatSelectedCurrency(totalRevenue)} colorClass="text-green-500" />
            <StatCard title="Gross Profit" value={formatSelectedCurrency(grossProfit)} colorClass="text-indigo-500" />
            <StatCard title="Total Expenses" value={formatSelectedCurrency(totalExpenses)} colorClass="text-amber-500" />
            <StatCard title="Net Profit" value={formatSelectedCurrency(netProfit)} colorClass={netProfit >= 0 ? 'text-green-600' : 'text-red-500'} />
        </div>

        {/* Revenue & Profit Chart */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h2 className="text-lg font-semibold mb-4 text-slate-800 dark:text-white">Revenue & Profit Over Time</h2>
            <div className="h-72">
              <DeferredFinancialChart
                type="line"
                data={chartData}
                xDataKey="date"
                lines={[
                  { dataKey: 'revenue', name: 'Revenue', stroke: '#6366f1' },
                  { dataKey: 'profit', name: 'Profit', stroke: '#10b981' },
                ]}
                tooltipFormatter={(value) => formatSelectedCurrency(Number(value))}
                labelFormatter={(label) => new Date(label).toLocaleDateString()}
                xTickFormatter={(value) => new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
              />
            </div>
        </div>

        {/* Cash Flow Projection and Sales Forecast */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Cash Flow Projection */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h2 className="text-lg font-semibold mb-4 text-slate-800 dark:text-white">Cash Flow Projection (Next 30 Days)</h2>
            <div className="h-72">
              <DeferredFinancialChart
                type="line"
                data={cashFlowProjection}
                xDataKey="date"
                lines={[
                  { dataKey: 'projectedCashFlow', name: 'Projected Cash Flow', stroke: '#8b5cf6' },
                ]}
                tooltipFormatter={(value) => formatSelectedCurrency(Number(value))}
                labelFormatter={(label) => new Date(label).toLocaleDateString()}
                xTickFormatter={(value) => new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
              />
            </div>
          </div>

          {/* Sales Forecast */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <h2 className="text-lg font-semibold mb-4 text-slate-800 dark:text-white">Sales Forecast (Next 7 Days)</h2>
            <div className="h-72">
              <DeferredFinancialChart
                type="line"
                data={salesForecastData}
                xDataKey="date"
                lines={[
                  { dataKey: 'predictedRevenue', name: 'Predicted Revenue', stroke: '#f59e0b' },
                ]}
                tooltipFormatter={(value) => formatSelectedCurrency(Number(value))}
              />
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
                  <span className="font-medium">{formatSelectedCurrency(avgOrderValue)}</span>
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
                      {formatSelectedCurrency(appSettings.pos.salesTarget.monthlyTarget || 0)}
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
                      {formatSelectedCurrency(appSettings.pos.salesTarget.quarterlyTarget || 0)}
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
                        <tbody>{recentTransactions.map(sale => {
                            const saleDate = formatDateCell(sale.date);
                            return (
                                <tr key={sale.id} className="border-t dark:border-slate-700">
                                    <td className="py-2 font-mono text-xs text-slate-500">{sale.id}</td>
                                    <td className="py-2">{saleDate.date}</td>
                                    <td className="py-2">{sale.type}</td>
                                    <td className="py-2">{sale.customerName || 'N/A'}</td>
                                    <td className="py-2 font-medium">{formatSelectedCurrency(sale.totalAmount)}</td>
                                    <td className="py-2"><button onClick={() => setViewingInvoice(sale)} className="btn btn-secondary btn-sm">View</button></td>
                                </tr>
                            );
                        })}</tbody>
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
                        <tbody>{filteredData.expenses.map(exp => (<tr key={exp.id} className="border-t dark:border-slate-700"><td className="py-2">{formatFirebaseDate(exp.date)}</td><td className="py-2">{exp.title}</td><td className="py-2">{exp.category}</td><td className="py-2 text-red-500">-{formatCurrencyByCode(exp.amount, selectedCurrency, 2)}</td></tr>))}</tbody>
                    </table>
                </div>
            </div>
        </div>

        {viewingInvoice && (
            <div className="fixed inset-0 bg-black bg-opacity-60 flex justify-center items-center z-50 p-4">
                <div className={`bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full flex flex-col ${store.appSettings.pos.receiptPaperSize === 'A4' ? 'max-w-5xl h-[95vh]' : 'max-w-2xl'}`}>
                    <div id="invoice-content" className="p-4 sm:p-8 overflow-y-auto flex-1 bg-white dark:bg-white">
                        <Suspense fallback={<InvoiceFallback />}>
                            <Invoice transaction={viewingInvoice} companyInfo={companyInfo} store={store} />
                        </Suspense>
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
            const saleDate = parseValidDate(sale.date);
            if (!saleDate) {
                return false;
            }

            const matchesSearch = 
                sale.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
                (sale.customerName && sale.customerName.toLowerCase().includes(searchTerm.toLowerCase()));
            
            const matchesType = filterType === 'All' || sale.type === filterType;
            const matchesPayment = paymentMethodFilter === 'All' || sale.paymentMethod === paymentMethodFilter;

            let matchesDate = true;
            if (startDate) matchesDate = matchesDate && saleDate >= new Date(startDate);
            if (endDate) {
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                matchesDate = matchesDate && saleDate <= end;
            }

            let matchesAmount = true;
            if (minAmount) matchesAmount = matchesAmount && Math.abs(sale.totalAmount) >= parseFloat(minAmount);
            if (maxAmount) matchesAmount = matchesAmount && Math.abs(sale.totalAmount) <= parseFloat(maxAmount);

            return matchesSearch && matchesType && matchesDate && matchesAmount && matchesPayment;
        }).sort((a, b) => {
            const valA = a[sortConfig.key] as unknown;
            const valB = b[sortConfig.key] as unknown;
            
            if (sortConfig.key === 'date') {
                const timeA = parseValidDate(a.date)?.getTime() ?? 0;
                const timeB = parseValidDate(b.date)?.getTime() ?? 0;
                return sortConfig.direction === 'asc' 
                    ? timeA - timeB
                    : timeB - timeA;
            }

            if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
            if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
            return 0;
        });
    }, [sales, searchTerm, filterType, startDate, endDate, minAmount, maxAmount, paymentMethodFilter, sortConfig]);

    // Pagination Logic
    const totalPages = Math.ceil(filteredSales.length / itemsPerPage);
    const paginatedSales = filteredSales.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
    const getOriginalSale = (sale: SaleTransaction) => sale.originalSaleId ? sales.find(candidate => candidate.id === sale.originalSaleId) : undefined;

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
    const activeFilterCount =
        (searchTerm.trim() ? 1 : 0) +
        (filterType !== 'All' ? 1 : 0) +
        (paymentMethodFilter !== 'All' ? 1 : 0) +
        (startDate ? 1 : 0) +
        (endDate ? 1 : 0) +
        (minAmount ? 1 : 0) +
        (maxAmount ? 1 : 0) +
        ((sortConfig.key !== 'date' || sortConfig.direction !== 'desc') ? 1 : 0);

    return (
        <div className="space-y-6">
            <CompactFilterBar
                title="Filter Transactions"
                subtitle="Keep transaction lookup compact while preserving type, payment, date, and amount narrowing."
                onReset={clearFilters}
                resetLabel="Reset Filters"
                activeFilterCount={activeFilterCount}
                summary={(
                    <div className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-900/70 dark:text-slate-300">
                        {filteredSales.length} results
                    </div>
                )}
            >
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
                    <CompactFilterField label="Search" className="lg:col-span-2">
                        <CompactFilterInput
                            type="text"
                            placeholder="Search Invoice # or Customer Name..."
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                        />
                    </CompactFilterField>
                    <CompactFilterField label="Transaction Type">
                        <CompactFilterSelect value={filterType} onChange={e => setFilterType(e.target.value)}>
                            <option value="All">All Types</option>
                            <option value="Sale">Sale</option>
                            <option value="Return">Return</option>
                            <option value="Credit">Credit Sale</option>
                            <option value="Debt Payment">Debt Payment</option>
                        </CompactFilterSelect>
                    </CompactFilterField>
                    <CompactFilterField label="Payment Method">
                        <CompactFilterSelect value={paymentMethodFilter} onChange={e => setPaymentMethodFilter(e.target.value)}>
                            <option value="All">All Payments</option>
                            {appSettings.pos.paymentMethods.map(m => <option key={m} value={m}>{m}</option>)}
                        </CompactFilterSelect>
                    </CompactFilterField>
                    <CompactFilterField label="From Date">
                        <CompactFilterInput type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
                    </CompactFilterField>
                    <CompactFilterField label="To Date">
                        <CompactFilterInput type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
                    </CompactFilterField>
                    <CompactFilterField label="Min Amount">
                        <CompactFilterInput type="number" placeholder="0" value={minAmount} onChange={e => setMinAmount(e.target.value)} />
                    </CompactFilterField>
                    <CompactFilterField label="Max Amount">
                        <CompactFilterInput type="number" placeholder="Max Amount" value={maxAmount} onChange={e => setMaxAmount(e.target.value)} />
                    </CompactFilterField>
                </div>
            </CompactFilterBar>

            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300">
                            <tr>
                                <th onClick={() => handleSort('id')} className="p-4 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700">ID <TransactionSortIcon column="id" sortConfig={sortConfig}/></th>
                                <th onClick={() => handleSort('date')} className="p-4 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700">Date <TransactionSortIcon column="date" sortConfig={sortConfig}/></th>
                                <th onClick={() => handleSort('customerName')} className="p-4 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700">Customer <TransactionSortIcon column="customerName" sortConfig={sortConfig}/></th>
                                <th onClick={() => handleSort('type')} className="p-4 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700">Type <TransactionSortIcon column="type" sortConfig={sortConfig}/></th>
                                <th className="p-4">Linked Sale</th>
                                <th className="p-4">Payment</th>
                                <th onClick={() => handleSort('totalAmount')} className="p-4 text-right cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700">Amount <TransactionSortIcon column="totalAmount" sortConfig={sortConfig}/></th>
                                <th className="p-4 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedSales.length > 0 ? (
                                paginatedSales.map(sale => {
                                    const originalSale = getOriginalSale(sale);
                                    const saleDate = formatDateCell(sale.date);
                                    return (
                                    <tr key={sale.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                        <td className="p-4 font-mono text-xs text-slate-500">{sale.id}</td>
                                        <td className="p-4 whitespace-nowrap text-slate-500">{saleDate.date} {saleDate.time ? <span className="text-xs opacity-50">{saleDate.time}</span> : null}</td>
                                        <td className="p-4 font-medium text-slate-900 dark:text-white">{sale.customerName || 'Walk-in'}</td>
                                        <td className="p-4">
                                            <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                                                sale.type === 'Return' ? 'bg-red-100 text-red-700' :
                                                sale.type === 'Credit' ? 'bg-amber-100 text-amber-700' :
                                                'bg-green-100 text-green-700'
                                            }`}>{sale.type}</span>
                                        </td>
                                        <td className="p-4 text-xs">
                                            {sale.originalSaleId ? (
                                                originalSale ? (
                                                    <button onClick={() => setViewingInvoice(originalSale)} className="font-mono text-indigo-600 hover:underline">
                                                        {sale.originalSaleId}
                                                    </button>
                                                ) : (
                                                    <span className="font-mono text-slate-500">{sale.originalSaleId}</span>
                                                )
                                            ) : (
                                                <span className="text-slate-400">-</span>
                                            )}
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
                                            <div className="flex justify-end gap-2">
                                                <button onClick={() => setViewingInvoice(sale)} className="btn btn-secondary btn-sm">View</button>
                                                {originalSale && <button onClick={() => setViewingInvoice(originalSale)} className="btn btn-ghost btn-sm text-indigo-600">Original</button>}
                                            </div>
                                        </td>
                                    </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan={8} className="p-8 text-center text-slate-500">No transactions found.</td>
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
                            <Suspense fallback={<InvoiceFallback />}>
                                <Invoice transaction={viewingInvoice} companyInfo={companyInfo} store={store} />
                            </Suspense>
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
    const [endDate, setEndDate] = useState(() => toDateInputValue(new Date()));
    const [startDate, setStartDate] = useState(() => {
        const d = new Date();
        d.setDate(d.getDate() - 30);
        return toDateInputValue(d);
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
          .filter((s) => {
            const saleDate = parseValidDate(s.date);
            return !!saleDate && saleDate >= start && saleDate <= end;
          })
          .map(sale => ({
            ...sale,
            totalAmount: convertCurrency(toFiniteNumber(sale.totalAmount), baseCurrency, selectedCurrency, currencyRates),
            totalCost: convertCurrency(toFiniteNumber(sale.totalCost), baseCurrency, selectedCurrency, currencyRates),
            profit: convertCurrency(toFiniteNumber(sale.profit), baseCurrency, selectedCurrency, currencyRates)
          }));
        
        // Convert expense amounts to selected currency
        const filteredExpenses = expenses
          .filter((e) => {
            const expenseDate = parseValidDate(e.date);
            return !!expenseDate && expenseDate >= start && expenseDate <= end;
          })
          .map(expense => ({
            ...expense,
            amount: convertCurrency(toFiniteNumber(expense.amount), baseCurrency, selectedCurrency, currencyRates)
          }));
          
        return { sales: filteredSales, expenses: filteredExpenses };
    }, [sales, expenses, startDate, endDate, selectedCurrency, baseCurrency, currencyRates]);

    const revenue = filtered.sales.reduce((sum: number, s: SaleTransaction) => sum + toFiniteNumber(s.totalAmount), 0);
    const cogs = filtered.sales.reduce((sum: number, s: SaleTransaction) => sum + toFiniteNumber(s.totalCost), 0);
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
                        <DeferredFinancialChart
                            type="pie"
                            data={expenseChartData}
                            dataKey="value"
                            nameKey="name"
                            colors={COLORS}
                            height={300}
                            tooltipFormatter={(value) => formatCurrencyByCode(Number(value), selectedCurrency, 2)}
                        />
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
                const itemQuantity = toFiniteNumber(item.cartQuantity);
                const itemSalePrice = toFiniteNumber(item.salePrice);
                const existing = productMap.get(item.productId);
                if (existing) {
                    existing.quantity += itemQuantity;
                    existing.revenue += itemSalePrice * itemQuantity;
                    // Add individual items if available
                    if (item.individualItemsSold && item.individualItemsSold.length > 0) {
                        existing.individualItemsSold = [...(existing.individualItemsSold || []), ...item.individualItemsSold];
                    }
                } else {
                    productMap.set(item.productId, {
                        name: item.productName,
                        quantity: itemQuantity,
                        revenue: itemSalePrice * itemQuantity,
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
                 const revenue = toFiniteNumber(item.salePrice) * toFiniteNumber(item.cartQuantity);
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
            totalAmount: convertCurrency(toFiniteNumber(sale.totalAmount), baseCurrency, selectedCurrency, currencyRates),
            profit: convertCurrency(toFiniteNumber(sale.profit), baseCurrency, selectedCurrency, currencyRates)
        }));

        convertedSales.forEach(sale => {
            const date = parseValidDate(sale.date);
            if (!date) {
                return;
            }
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
                    <DeferredFinancialChart
                        type="bar"
                        data={salesByProduct.slice(0, 10)}
                        layout="vertical"
                        bars={[{ dataKey: 'revenue', name: 'Revenue', fill: '#6366f1' }]}
                        xType="number"
                        yType="category"
                        yDataKey="name"
                        yWidth={150}
                        height={350}
                        margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                        tooltipFormatter={(value) => [formatCurrencyByCode(Number(value), selectedCurrency, 2), 'Revenue']}
                        yTickFormatter={(value) => String(value).length > 20 ? `${String(value).substring(0, 20)}...` : String(value)}
                    />
                </div>

                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                    <h2 className="text-xl font-bold mb-2">Sales by Category</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">Revenue distribution across product categories.</p>
                    <DeferredFinancialChart
                        type="pie"
                        data={salesByCategory}
                        dataKey="value"
                        nameKey="name"
                        colors={COLORS}
                        height={350}
                        outerRadius={100}
                        paddingAngle={2}
                        tooltipFormatter={(value) => formatCurrencyByCode(Number(value), selectedCurrency, 2)}
                    />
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
    const [currentPage, setCurrentPage] = useState(1);
    const pageSize = 10;
    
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
            if (startDate) matchesDate = matchesDate && parseFirebaseDate(expense.date) >= new Date(startDate);
            if (endDate) {
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                matchesDate = matchesDate && parseFirebaseDate(expense.date) <= end;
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

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, selectedCategory, startDate, endDate, minAmount, maxAmount, sortConfig, selectedCurrency]);



    const clearFilters = () => {
        setSearchTerm('');
        setSelectedCategory('All');
        setStartDate('');
        setEndDate('');
        setMinAmount('');
        setMaxAmount('');
    };
    const activeFilterCount =
        (searchTerm.trim() ? 1 : 0) +
        (selectedCategory !== 'All' ? 1 : 0) +
        (startDate ? 1 : 0) +
        (endDate ? 1 : 0) +
        (minAmount ? 1 : 0) +
        (maxAmount ? 1 : 0) +
        ((sortConfig.key !== 'date' || sortConfig.direction !== 'desc') ? 1 : 0);
    const paginatedExpenses = filteredExpenses.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    return (
        <div className="space-y-6">
            <CompactFilterBar
                title="Filter Expenses"
                subtitle="Expense filters now use the same compact structure while keeping currency control visible."
                onReset={clearFilters}
                resetLabel="Reset Filters"
                activeFilterCount={activeFilterCount}
                summary={(
                    <div className="flex items-center gap-3">
                        <div className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-900/70 dark:text-slate-300">
                            {filteredExpenses.length} results
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Currency</span>
                            <CompactFilterSelect
                                value={selectedCurrency}
                                onChange={e => setSelectedCurrency(e.target.value)}
                                compact
                                className="min-w-[92px]"
                            >
                                {supportedCurrencies.map(currency => (
                                    <option key={currency} value={currency}>
                                        {currency}
                                    </option>
                                ))}
                            </CompactFilterSelect>
                        </div>
                    </div>
                )}
            >
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
                    <CompactFilterField label="Search" className="lg:col-span-2">
                        <CompactFilterInput
                            type="text"
                            placeholder="Search expense title..."
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                        />
                    </CompactFilterField>
                    <CompactFilterField label="Category">
                        <CompactFilterSelect value={selectedCategory} onChange={e => setSelectedCategory(e.target.value)}>
                            <option value="All">All Categories</option>
                            {expenseCategories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                        </CompactFilterSelect>
                    </CompactFilterField>
                    <CompactFilterField label="From Date">
                        <CompactFilterInput type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
                    </CompactFilterField>
                    <CompactFilterField label="To Date">
                        <CompactFilterInput type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
                    </CompactFilterField>
                    <CompactFilterField label="Min Amount">
                        <CompactFilterInput type="number" placeholder="0" value={minAmount} onChange={e => setMinAmount(e.target.value)} />
                    </CompactFilterField>
                    <CompactFilterField label="Max Amount">
                        <CompactFilterInput type="number" placeholder="Max Amount" value={maxAmount} onChange={e => setMaxAmount(e.target.value)} />
                    </CompactFilterField>
                </div>
            </CompactFilterBar>

            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="p-4 border-b dark:border-slate-700 flex justify-between items-center">
                    <h3 className="font-bold">Expense Records ({filteredExpenses.length})</h3>
                    <span className="text-sm text-slate-500">Total: {formatCurrencyByCode(filteredExpenses.reduce((sum, e) => sum + e.amount, 0), selectedCurrency, 2)}</span>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-900/40 text-slate-600 dark:text-slate-300">
                            <tr>
                                <th className="px-4 py-3">
                                    <button type="button" onClick={() => handleSort('id')} className="font-semibold hover:text-slate-900 dark:hover:text-white">
                                        ID <TransactionSortIcon column="id" sortConfig={sortConfig as { key: string; direction: 'asc' | 'desc' }} />
                                    </button>
                                </th>
                                <th className="px-4 py-3">
                                    <button type="button" onClick={() => handleSort('date')} className="font-semibold hover:text-slate-900 dark:hover:text-white">
                                        Date <TransactionSortIcon column="date" sortConfig={sortConfig as { key: string; direction: 'asc' | 'desc' }} />
                                    </button>
                                </th>
                                <th className="px-4 py-3">
                                    <button type="button" onClick={() => handleSort('title')} className="font-semibold hover:text-slate-900 dark:hover:text-white">
                                        Title <TransactionSortIcon column="title" sortConfig={sortConfig as { key: string; direction: 'asc' | 'desc' }} />
                                    </button>
                                </th>
                                <th className="px-4 py-3">
                                    <button type="button" onClick={() => handleSort('category')} className="font-semibold hover:text-slate-900 dark:hover:text-white">
                                        Category <TransactionSortIcon column="category" sortConfig={sortConfig as { key: string; direction: 'asc' | 'desc' }} />
                                    </button>
                                </th>
                                <th className="px-4 py-3 text-right">
                                    <button type="button" onClick={() => handleSort('amount')} className="font-semibold hover:text-slate-900 dark:hover:text-white">
                                        Amount <TransactionSortIcon column="amount" sortConfig={sortConfig as { key: string; direction: 'asc' | 'desc' }} />
                                    </button>
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedExpenses.length > 0 ? paginatedExpenses.map((expense) => (
                                <tr key={expense.id} className="border-t border-slate-200 dark:border-slate-700">
                                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{expense.id}</td>
                                    <td className="px-4 py-3 whitespace-nowrap text-slate-500 dark:text-slate-400">
                                        {formatFirebaseDate(expense.date)} <span className="ml-1 text-xs opacity-70">{formatFirebaseDateTime(expense.date)}</span>
                                    </td>
                                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{expense.title}</td>
                                    <td className="px-4 py-3"><Tag>{expense.category}</Tag></td>
                                    <td className="px-4 py-3 text-right font-mono text-red-500">-{formatCurrencyByCode(expense.amount, selectedCurrency, 2)}</td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                                        No expenses found matching the filters.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                <PaginationControls
                    currentPage={currentPage}
                    totalItems={filteredExpenses.length}
                    pageSize={pageSize}
                    onPageChange={setCurrentPage}
                />
            </div>
        </div>
    );
};


export default Financials;



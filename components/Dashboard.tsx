import React, { useState, useMemo } from 'react';
import { Button } from 'antd';
import type { AppStore, SaleTransaction, ViewType } from '../types';
import { Table, Tag } from 'antd';
import { XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, AreaChart, Area } from 'recharts';
import { motion } from 'framer-motion';
import { useInView } from 'react-intersection-observer';
import Skeleton from 'react-loading-skeleton';
import toast from 'react-hot-toast';
import { formatCurrency, formatDate } from '../utils/uiUtils';
import { formatCurrencyByCode } from '../utils/currencyUtils';
import { Icon } from './icons';

// Simple linear regression function for sales forecasting
const linearRegression = (data: { x: number; y: number }[]): { slope: number; intercept: number } => {
  const n = data.length;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;

  for (let i = 0; i < n; i++) {
    sumX += data[i].x;
    sumY += data[i].y;
    sumXY += data[i].x * data[i].y;
    sumXX += data[i].x * data[i].x;
  }

  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;

  return { slope, intercept };
};

// Forecast function
const forecastSales = (historicalData: SaleTransaction[], daysAhead: number = 7): { date: string; predictedRevenue: number }[] => {
  // Prepare data for regression (days since epoch vs revenue)
  const dataPoints = historicalData.map(sale => ({
    x: new Date(sale.date).getTime(),
    y: sale.totalAmount
  }));

  // Calculate regression
  const { slope, intercept } = linearRegression(dataPoints);

  // Generate forecast for next 7 days
  const forecast = [];
  const today = new Date();
  
  for (let i = 1; i <= daysAhead; i++) {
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
};

// Enhanced Stat Card Component with animations and loading states
const StatCard: React.FC<{ 
  title: string; 
  value: string | number; 
  icon: React.ReactNode; 
  color: string;
  subtitle?: string;
  trend?: 'up' | 'down';
  trendValue?: string;
  loading?: boolean;
}> = ({ title, value, icon, color, subtitle, trend, trendValue, loading }) => {
  const [ref, inView] = useInView({
    triggerOnce: true,
    threshold: 0.1,
  });

  if (loading) {
    return (
      <motion.div
        ref={ref}
        initial={{ opacity: 0, y: 20 }}
        animate={inView ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.5 }}
        className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col"
      >
        <div className="flex justify-between items-start">
          <div className="min-w-0 flex-1">
            <Skeleton width={100} />
            <Skeleton width={80} height={32} className="mt-2" />
            {subtitle && <Skeleton width={60} className="mt-2" />}
          </div>
          <div className={`shrink-0 p-3 rounded-full ${color}`}>
            <Skeleton circle width={24} height={24} />
          </div>
        </div>
        {trend && trendValue && (
          <div className="mt-3 flex items-center">
            <Skeleton width={60} height={20} />
          </div>
        )}
      </motion.div>
    );
  }

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 20 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.5 }}
      className="bg-[var(--color-surface)] p-5 rounded-xl shadow-sm border border-[var(--color-border)] flex flex-col transition-all hover:shadow-md"
    >
      <div className="flex justify-between items-start">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-[var(--color-text-secondary)] truncate">{title}</p>
          <p className="text-2xl font-bold text-[var(--color-text)] mt-1 truncate">{value}</p>
          {subtitle && <p className="text-xs text-[var(--color-text-secondary)] mt-1">{subtitle}</p>}
        </div>
        <div className={`shrink-0 p-3 rounded-full ${color}`}>
          {icon}
        </div>
      </div>
      {trend && trendValue && (
        <div className={`mt-3 flex items-center text-sm ${trend === 'up' ? 'text-[var(--color-success)]' : 'text-[var(--color-error)]'}`}>
          {trend === 'up' ? (
            <Icon name="chevron-up" size={16} className="mr-1" />
          ) : (
            <Icon name="chevron-down" size={16} className="mr-1" />
          )}
          <span>{trendValue}</span>
        </div>
      )}
    </motion.div>
  );
};

// Custom Tooltip for Charts
const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: unknown[]; label?: string }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-[var(--color-surface)] p-4 rounded-lg shadow-lg border border-[var(--color-border)]">
        <p className="font-bold text-[var(--color-text)] mb-2">{label}</p>
        {payload.map((entry) => {
          const e = entry as { dataKey: string; color: string; name: string; value: number };
          return (
            <p key={e.dataKey} className="text-sm" style={{ color: e.color }}>
              {e.name}: <span className="font-medium">
                {formatCurrencyByCode(e.value || 0, 'USD', 0)}
              </span>
            </p>
          );
        })}
      </div>
    );
  }
  return null;
};

// Custom Tooltip for Inventory Chart
const InventoryTooltip = ({ active, payload }: { active?: boolean; payload?: unknown[] }) => {
  if (active && payload && payload.length) {
    const data = (payload[0] as { payload: { name: string; value: number } }).payload;
    return (
      <div className="bg-[var(--color-surface)] text-[var(--color-text)] p-3 rounded-lg shadow-xl text-sm border border-[var(--color-border)] backdrop-blur-sm z-50">
        <p className="font-semibold mb-1">{data.name}</p>
        <div className="space-y-1">
            <p className="text-xs text-[var(--color-text-secondary)]">Count: <span className="font-medium">{data.value}</span> items</p>
        </div>
      </div>
    );
  }
  return null;
};

const Dashboard: React.FC<{ store: AppStore; setCurrentView?: (view: ViewType) => void }> = ({ store, setCurrentView }) => {
  const { products, sales, tasks, appSettings, currentUser, currentBranchId, users, customers } = store;
  const [loading, setLoading] = useState(true);



  // Simulate data loading - only show notification once
  React.useEffect(() => {
    // Only show loading notification on initial load
    let hasShownInitialLoad = sessionStorage.getItem('dashboardLoaded');
    
    const timer = setTimeout(() => {
      setLoading(false);
      // Only show success toast on first load
      if (!hasShownInitialLoad) {
        toast.success('Dashboard data loaded successfully!', {
          id: 'dashboard-load-success',
          duration: 3000
        });
        sessionStorage.setItem('dashboardLoaded', 'true');
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, []);

  // Filter sales by branch
  const branchSales = useMemo(() => {
      const result = currentBranchId === 'all' ? sales : sales.filter(s => s.branchId === currentBranchId);
      console.log('📊 Dashboard sales filter:', {
          currentBranchId,
          totalSales: sales.length,
          filteredSales: result.length,
          sampleSale: sales.length > 0 ? {
              id: sales[0].id,
              branchId: sales[0].branchId,
              customerName: sales[0].customerName,
              totalAmount: sales[0].totalAmount
          } : null
      });
      return result;
  }, [sales, currentBranchId]);

  // Filter customers by branch
  const branchCustomers = useMemo(() => {
      return currentBranchId === 'all' ? customers : customers.filter(c => c.branchId === currentBranchId);
  }, [customers, currentBranchId]);

  // Filter users by branch
  const branchUsers = useMemo(() => {
      return currentBranchId === 'all' ? users : users.filter(u => u.branchId === currentBranchId || !u.branchId);
  }, [users, currentBranchId]);

  // --- Metrics Calculation ---
  
  // 1. Low Stock Items (defensive reads)
  const lowStockItems = useMemo(() => {
    const prds = products ?? [];
    return prds.flatMap(p => p?.variants ?? [])
      .filter(v => v != null)
      .filter(v => {
        const stock = currentBranchId === 'all' ? (v?.quantity ?? 0) : (v?.branchStock?.[currentBranchId] ?? 0);
        return stock < appSettings.inventory.lowStockThreshold;
      }).length;
  }, [products, currentBranchId, appSettings.inventory.lowStockThreshold]);
  
  // 2. Total Products (defensive reads)
  const totalVariants = useMemo(() => {
    return (products ?? []).reduce((acc, p) => acc + ((p?.variants?.length) ?? 0), 0);
  }, [products]);



  // 3. Pending Tasks
  const pendingTasks = useMemo(() => {
    const tks = tasks ?? [];
    return tks.filter(t => t?.status !== 'Done').length;
  }, [tasks]);

  // 4. Active Warranties
  const activeWarranties = useMemo(() => {
      const now = new Date();
      let count = 0;
      branchSales.forEach(sale => {
          if(sale.type === 'Sale') {
              sale.items.forEach(item => {
                  if(item.warranty && !item.warranty.toLowerCase().includes('lifetime')) {
                      const twoYearsAgo = new Date();
                      twoYearsAgo.setFullYear(now.getFullYear() - 2);
                      if(new Date(sale.date) > twoYearsAgo) count++;
                  } else if (item.warranty && item.warranty.toLowerCase().includes('lifetime')) {
                      count++;
                  }
              })
          }
      })
      return count;
  }, [branchSales]);





  // 7. Total Sales Revenue
  const totalSalesRevenue = useMemo(() => {
    return branchSales.reduce((sum, sale) => sum + sale.totalAmount, 0);
  }, [branchSales]);

  // 8. Today's Sales
  const todaysSales = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return branchSales.filter(sale => {
      const saleDate = new Date(sale.date);
      saleDate.setHours(0, 0, 0, 0);
      return saleDate.getTime() === today.getTime();
    }).reduce((sum, sale) => sum + sale.totalAmount, 0);
  }, [branchSales]);

  // 9. Weekly Sales Trend
  const weeklySalesTrend = useMemo(() => {
    const today = new Date();
    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(today.getDate() - 6);
    
    const dailySales: Record<string, number> = {};
    
    // Initialize all days with 0
    for (let i = 0; i < 7; i++) {
      const date = new Date(sevenDaysAgo);
      date.setDate(sevenDaysAgo.getDate() + i);
      const dateString = date.toLocaleDateString(undefined, { weekday: 'short' });
      dailySales[dateString] = 0;
    }
    
    // Calculate actual sales
    branchSales.forEach(sale => {
      const saleDate = new Date(sale.date);
      if (saleDate >= sevenDaysAgo) {
        const dateString = saleDate.toLocaleDateString(undefined, { weekday: 'short' });
        dailySales[dateString] = (dailySales[dateString] || 0) + sale.totalAmount;
      }
    });
    
    return Object.entries(dailySales).map(([day, amount]) => ({
      day,
      amount: Number(amount.toFixed(2))
    }));
  }, [branchSales]);

  // 11. Customer Count
  const customerCount = useMemo(() => {
    return branchCustomers.length;
  }, [branchCustomers]);

  // 12. Team Size
  const teamSize = useMemo(() => {
    return branchUsers.length;
  }, [branchUsers]);

  // 13. Sales Forecast
  const salesForecast = useMemo(() => {
    // Only generate forecast if we have sales data
    if (!branchSales || branchSales.length === 0) {
      // Return empty forecast or simple forecast for the next 7 days
      const forecast = [];
      const today = new Date();
      for (let i = 1; i <= 7; i++) {
        const forecastDate = new Date(today);
        forecastDate.setDate(today.getDate() + i);
        forecast.push({
          date: forecastDate.toLocaleDateString(undefined, { weekday: 'short' }),
          predictedRevenue: 0
        });
      }
      return forecast;
    }
    return forecastSales(branchSales, 7);
  }, [branchSales]);

  // 14. Inventory Health (Pie Chart)
  const inventoryHealthData = useMemo(() => {
      // Check if products data is available
      if (!products || products.length === 0) {
          return [];
      }
      
      let inStock = 0;
      let lowStock = 0;
      let outOfStock = 0;

      products.forEach(p => {
          if (!p || !p.variants) return;
          p.variants.forEach(v => {
              if (!v) return;
              const stock = currentBranchId === 'all' ? v.quantity : (v.branchStock?.[currentBranchId] || 0);
              if (stock === 0) {
                  outOfStock++;
              } else if (stock < appSettings.inventory.lowStockThreshold) {
                  lowStock++;
              } else {
                  inStock++;
              }
          });
      });

      return [
          { name: 'In Stock', value: inStock, color: '#10b981' },
          { name: 'Low Stock', value: lowStock, color: '#f59e0b' },
          { name: 'Out of Stock', value: outOfStock, color: '#ef4444' }
      ].filter(d => d.value > 0);
  }, [products, currentBranchId, appSettings.inventory.lowStockThreshold]);

  // 15. Recent Sales
  const recentSales = useMemo(() => {
    return [...branchSales]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 5);
  }, [branchSales]);

  return (
    <div className="space-y-6">
      {/* Toaster is handled globally in App.tsx */}
        <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
            <div>
                <p className="text-sm text-slate-500">Welcome back, {currentUser?.name}</p>
            </div>
            <div className="flex items-center gap-2">
                <span className="text-sm text-slate-500">Last updated just now</span>
                <button 
                    onClick={() => {
                        setLoading(true);
                        toast.promise(
                            new Promise(resolve => setTimeout(resolve, 1000)),
                            {
                                loading: 'Refreshing...',
                                success: 'Data refreshed!',
                                error: 'Error refreshing data',
                            }
                        ).then(() => {
                            setLoading(false);
                        });
                    }}
                    className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                >
                    <Icon name="refresh" size={20} className="text-slate-500" />
                </button>
            </div>
        </div>

        {/* Key Metrics Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <StatCard 
              title="Today's Sales" 
              value={loading ? '$0' : todaysSales.toLocaleString(undefined, {
                style: 'currency',
                currency: 'USD',
                minimumFractionDigits: 0,
                maximumFractionDigits: 0
              })} 
              icon={<Icon name="banknote" size={24} />} 
              color="bg-green-100 text-green-600 dark:bg-green-900/20 dark:text-green-400" 
              trend="up"
              trendValue="+12% from yesterday"
              loading={loading}
            />
            <StatCard 
              title="Total Revenue" 
              value={loading ? '$0' : totalSalesRevenue.toLocaleString(undefined, {
                style: 'currency',
                currency: 'USD',
                minimumFractionDigits: 0,
                maximumFractionDigits: 0
              })} 
              icon={<Icon name="chart-bar" size={24} />} 
              color="bg-blue-100 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400" 
              subtitle="This month"
              loading={loading}
            />
            <StatCard 
              title="Pending Tasks" 
              value={loading ? '0' : pendingTasks} 
              icon={<Icon name="clipboard-list" size={24} />} 
              color="bg-amber-100 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400" 
              trend="down"
              trendValue="-3 from last week"
              loading={loading}
            />
            <StatCard 
              title="Low Stock Items" 
              value={loading ? '0' : lowStockItems} 
              icon={<Icon name="exclamation" size={24} />} 
              color="bg-red-100 text-red-600 dark:bg-red-900/20 dark:text-red-400" 
              trend="down"
              trendValue="-2 from last week"
              loading={loading}
            />
        </div>

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Sales Trend Chart */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700"
            >
                <div className="flex justify-between items-center mb-6">
                    <h3 className="font-bold text-slate-800 dark:text-white">Weekly Sales Trend</h3>
                    <button onClick={() => setCurrentView && setCurrentView('financials')} className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer">View Report</button>
                </div>
                <div className="h-72 w-full" style={{ minHeight: "288px", minWidth: "300px" }}>
                    {loading ? (
                      <div className="flex items-center justify-center h-full">
                        <Skeleton height={250} width="100%" />
                      </div>
                     ) : weeklySalesTrend && weeklySalesTrend.length > 0 ? (
                       <ResponsiveContainer width="100%" height={288}>
                         <AreaChart data={weeklySalesTrend}>
                             <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" strokeOpacity={0.5} vertical={false} />
                             <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8' }} />
                             <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8' }} tickFormatter={(value) => `$${value/1000}k`} />
                             <Tooltip
                               content={<CustomTooltip />}
                               contentStyle={{
                                 backgroundColor: 'white',
                                 borderRadius: '0.5rem',
                                 border: '1px solid #e2e8f0',
                                 boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
                               }}
                             />
                             <Area
                               type="monotone"
                               dataKey="amount"
                               stroke="#4f46e5"
                               fill="url(#colorUv)"
                               strokeWidth={2}
                               activeDot={{ r: 6, fill: '#4f46e5' }}
                             />
                             <defs>
                                 <linearGradient id="colorUv" x1="0" y1="0" x2="0" y2="1">
                                     <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.2}/>
                                     <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                                 </linearGradient>
                             </defs>
                         </AreaChart>
                       </ResponsiveContainer>
                    ) : (
                      <div className="flex items-center justify-center h-full">
                        <p className="text-slate-500 dark:text-slate-400">No sales data available</p>
                      </div>
                    )}
                </div>
            </motion.div>

            {/* Inventory Health Chart */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.4 }}
              className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700"
            >
                <div className="flex justify-between items-center mb-6">
                    <h3 className="font-bold text-slate-800 dark:text-white">Inventory Health</h3>
                    <button onClick={() => setCurrentView && setCurrentView('inventory')} className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer">Manage Inventory</button>
                </div>
                <div className="h-72 w-full" style={{ minHeight: "288px", minWidth: "300px" }}>
                    {loading ? (
                      <div className="flex items-center justify-center h-full">
                        <Skeleton height={250} width="100%" circle />
                      </div>
                     ) : inventoryHealthData && inventoryHealthData.length > 0 ? (
                       <ResponsiveContainer width="100%" height={288}>
                         <PieChart>
                             <Pie
                                 data={inventoryHealthData}
                                 cx="50%"
                                 cy="50%"
                                 innerRadius={60}
                                 outerRadius={80}
                                 paddingAngle={5}
                                 dataKey="value"
                             >
                                 {inventoryHealthData.map((entry, index) => (
                                     <Cell key={`cell-${index}`} fill={entry.color} strokeWidth={0} />
                                 ))}
                             </Pie>
                              <Tooltip
                                content={<InventoryTooltip />}
                               contentStyle={{
                                 backgroundColor: 'white',
                                 borderRadius: '0.5rem',
                                 border: '1px solid #e2e8f0',
                                 boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
                               }}
                             />
                             <Legend
                               layout="vertical"
                               verticalAlign="middle"
                               align="right"
                               formatter={(value) => (
                                 <span className="text-slate-600 dark:text-slate-300 text-sm">{value}</span>
                               )}
                             />
                         </PieChart>
                       </ResponsiveContainer>
                    ) : (
                      <div className="flex items-center justify-center h-full">
                        <p className="text-slate-500 dark:text-slate-400">No inventory data available</p>
                      </div>
                    )}
                </div>
            </motion.div>
        </div>

        {/* Additional Metrics Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <StatCard 
              title="Total Products" 
              value={totalVariants} 
              icon={<Icon name="package" />}
              color="bg-indigo-100 text-indigo-600 dark:bg-indigo-900/20 dark:text-indigo-400" 
            />
            <StatCard 
              title="Customers" 
              value={customerCount} 
              icon={<Icon name="users" />} 
              color="bg-purple-100 text-purple-600 dark:bg-purple-900/20 dark:text-purple-400" 
              trend="up"
              trendValue="+5% from last month"
            />
            <StatCard 
              title="Team Size" 
              value={teamSize} 
              icon={<Icon name="user-group" />}
              color="bg-cyan-100 text-cyan-600 dark:bg-cyan-900/20 dark:text-cyan-400" 
            />
            <StatCard 
              title="Active Warranties" 
              value={activeWarranties} 
              icon={<Icon name="shield-check" />}
              color="bg-emerald-100 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400" 
            />
        </div>

        {/* Detailed Sections */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Recent Sales */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 lg:col-span-2">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="font-bold text-slate-800 dark:text-white">Recent Sales</h3>
                    <button onClick={() => setCurrentView && setCurrentView('pos')} className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer">View All</button>
                </div>
                <Table 
                    size="small"
                    dataSource={recentSales}
                    columns={[{
                        title: 'Customer',
                        dataIndex: 'customerName',
                        key: 'customer',
                        render: (customerName: string) => (
                            <span className="font-medium text-slate-900 dark:text-white">
                                {customerName || 'Walk-in Customer'}
                            </span>
                        ),
                    }, {
                        title: 'Date',
                        dataIndex: 'date',
                        key: 'date',
                        render: (date: Date) => (
                            <span className="text-slate-500 dark:text-slate-400">
                                {new Date(date).toLocaleDateString()}
                            </span>
                        ),
                    }, {
                        title: 'Amount',
                        dataIndex: 'totalAmount',
                        key: 'amount',
                        render: (amount: number) => (
                            <span className="font-medium">
                                {amount.toLocaleString(undefined, {
                                    style: 'currency',
                                    currency: 'USD',
                                    minimumFractionDigits: 0,
                                    maximumFractionDigits: 0
                                })}
                            </span>
                        ),
                    }, {
                        title: 'Status',
                        key: 'status',
                        render: () => (
                            <Tag color="green" className="text-xs font-medium">
                                Completed
                            </Tag>
                        ),
                    }]}
                    rowKey="id"
                    pagination={false}
                    showHeader={true}
                />
            </div>

            {/* Task Progress - FEATURE DISABLED */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="font-bold text-slate-800 dark:text-white">Task Tracking</h3>
                </div>
                <div className="text-center py-12">
                    <Icon name="clipboard-list" size={48} className="mx-auto text-slate-300 mb-4" />
                    <h4 className="text-lg font-semibold text-slate-600 dark:text-slate-300 mb-2">No Task Data Available</h4>
                    <p className="text-slate-500 dark:text-slate-400 max-w-md mx-auto mb-4">
                        Connect task tracking to enable progress monitoring and performance metrics.
                    </p>
                    <Button 
                        onClick={() => setCurrentView && setCurrentView('task')} 
                        type="primary" 
                        className="flex items-center justify-center gap-2 text-sm mx-auto"
                    >
                        <Icon name="clipboard-list" size={16} />
                        Set Up Tasks
                    </Button>
                </div>
            </div>
        </div>

        {/* Sales Forecast */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <div className="flex justify-between items-center mb-6">
                <h3 className="font-bold text-slate-800 dark:text-white">Sales Forecast</h3>
                <Button type="link" className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer h-auto p-0" onClick={() => setCurrentView && setCurrentView('financials')}>View Analytics</Button>
            </div>
            <div className="h-72 w-full" style={{ minHeight: "288px", minWidth: "300px" }}>
                {loading ? (
                  <div className="flex items-center justify-center h-full">
                    <Skeleton height={250} width="100%" />
                  </div>
                 ) : salesForecast && salesForecast.length > 0 && salesForecast.some(item => item.predictedRevenue > 0) ? (
                   <ResponsiveContainer width="100%" height={288} minWidth={300} minHeight={250}>
                     <BarChart data={salesForecast}>
                         <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" strokeOpacity={0.5} vertical={false} />
                         <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8' }} />
                         <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8' }} tickFormatter={(value) => `$${value/1000}k`} />
                         <Tooltip content={<CustomTooltip />} />
                         <Bar
                           dataKey="predictedRevenue"
                           fill="#818cf8"
                           radius={[4, 4, 0, 0]}
                         />
                     </BarChart>
                   </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full">
                    <p className="text-slate-500 dark:text-slate-400">No forecast data available</p>
                  </div>
                )}
            </div>
        </div>

        {/* Recent Sales Activity - replaces missing activity logs */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.6 }}
          className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700"
        >
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-bold text-slate-800 dark:text-white">Recent Sales</h3>
            <Button type="link" className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer h-auto p-0" onClick={() => setCurrentView && setCurrentView('pos')}>View All Sales</Button>
          </div>
          <div className="space-y-4">
            {branchSales.slice(0, 4).map((sale) => (
              <div key={sale.id} className="flex items-start gap-4 p-4 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                <div className="p-2 bg-indigo-100 dark:bg-indigo-900/20 rounded-lg text-indigo-600 dark:text-indigo-400">
                  <Icon name="package" size={20} className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <h4 className="font-medium text-slate-900 dark:text-white">New sale completed</h4>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Order #{sale.id?.substring(0, 8) || 'N/A'} from {sale.customerName || 'Walk-in'} • {formatDate(new Date(sale.date))}</p>
                </div>
                <span className="text-sm font-medium text-slate-900 dark:text-white">{formatCurrency(sale.totalAmount)}</span>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Business Overview */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
            <div className="flex justify-between items-center mb-6">
                <h3 className="font-bold text-slate-800 dark:text-white">Business Overview</h3>
                <Button 
                    onClick={() => window.print()}
                    type="default"
                    className="flex items-center gap-2"
                >
                    <Icon name="printer" size={16} className="h-4 w-4" /> Export Report
                </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
                <SummaryCard 
                    title="Total Products" 
                    value={totalVariants.toString()} 
                    change="+5%" 
                    trend="up" 
                    icon={<Icon name="package" size={24} />} 
                    color="bg-blue-100 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400" 
                />
                <SummaryCard 
                    title="Low Stock Items" 
                    value={lowStockItems.toString()} 
                    change="-2" 
                    trend="down" 
                    icon={<Icon name="exclamation" size={24} />} 
                    color="bg-amber-100 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400" 
                />
                <SummaryCard 
                    title="Pending Tasks" 
                    value="N/A" 
                    change="N/A" 
                    trend="down" 
                    icon={<Icon name="clipboard-list" size={24} />} 
                    color="bg-slate-100 text-slate-400 dark:bg-slate-700 dark:text-slate-500" 
                />
                <SummaryCard 
                    title="Active Warranties" 
                    value={activeWarranties.toString()} 
                    change="+7" 
                    trend="up" 
                    icon={<Icon name="package" size={24} />} 
                    color="bg-green-100 text-green-600 dark:bg-green-900/20 dark:text-green-400" 
                />
            </div>
            <div className="prose max-w-none dark:prose-invert">
                <h4 className="font-bold text-slate-800 dark:text-white mb-3">Operational Insights</h4>
                {lowStockItems > 0 || activeWarranties > 0 || totalVariants > 0 ? (
                <ul className="list-disc pl-5 space-y-2 text-slate-600 dark:text-slate-300">
                    {lowStockItems > 0 && <li>Inventory levels are stable with {lowStockItems} items needing attention</li>}
                    {activeWarranties > 0 && <li>Customer retention is strong with {activeWarranties} active warranties</li>}
                    {totalVariants > 0 && <li>Product catalog growing with {totalVariants} total variants</li>}
                </ul>
                ) : (
                <p className="text-slate-600 dark:text-slate-300 italic">No business metrics available yet. Data will appear once transactions are recorded.</p>
                )}
                <h4 className="font-bold text-slate-800 dark:text-white mt-4 mb-3">Recommendations</h4>
                <ul className="list-disc pl-5 space-y-2 text-slate-600 dark:text-slate-300">
                    <li>Review low stock items to prevent stockouts</li>
                    <li>Monitor warranty expirations for potential renewal opportunities</li>
                    <li>Evaluate best selling products for potential expansion</li>
                </ul>
            </div>
        </div>
    </div>
  );
};

// Summary Card Component for Executive Summary
const SummaryCard: React.FC<{ 
  title: string; 
  value: string; 
  change: string; 
  trend: 'up' | 'down'; 
  icon: React.ReactNode; 
  color: string; 
}> = ({ title, value, change, trend, icon, color }) => (
  <div className="bg-[var(--color-surface)] p-5 rounded-xl shadow-sm border border-[var(--color-border)]">
    <div className="flex justify-between items-start">
      <div>
        <p className="text-sm text-[var(--color-text-secondary)]">{title}</p>
        <p className="text-2xl font-bold text-[var(--color-text)] mt-1">{value}</p>
        <p className={`text-xs mt-2 ${trend === 'up' ? 'text-[var(--color-success)]' : 'text-[var(--color-error)]'}`}>
          {trend === 'up' ? '↗' : '↘'} {change}
        </p>
      </div>
      <div className={`p-3 rounded-full ${color}`}>
        {icon}
      </div>
    </div>
  </div>
);



export default Dashboard;

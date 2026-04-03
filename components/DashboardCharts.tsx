import React from 'react';
import type { ViewType } from '../types';
import AreaMetricChart from './AreaMetricChart';
import FinancialChart from './FinancialChart';
import UniversalLoader from './UniversalLoader';

interface DashboardChartsProps {
  inventoryHealthData: Array<{ name: string; value: number; color: string }>;
  loading: boolean;
  salesForecast: Array<{ date: string; predictedRevenue: number }>;
  setCurrentView?: (view: ViewType) => void;
  weeklySalesTrend: Array<{ day: string; amount: number }>;
}

const DashboardCharts: React.FC<DashboardChartsProps> = ({
  inventoryHealthData,
  loading,
  salesForecast,
  setCurrentView,
  weeklySalesTrend,
}) => {
  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-bold text-slate-800 dark:text-white">Weekly Sales Trend</h3>
            <button onClick={() => setCurrentView && setCurrentView('financials')} className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer">View Report</button>
          </div>
          <div className="h-72 w-full" style={{ minHeight: '288px', minWidth: '300px' }}>
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <UniversalLoader size="lg" label={null} />
              </div>
            ) : weeklySalesTrend.length > 0 ? (
              <AreaMetricChart
                data={weeklySalesTrend}
                xDataKey="day"
                areas={[{ dataKey: 'amount', name: 'Sales', stroke: '#4f46e5' }]}
                height={288}
                tooltipFormatter={(value: number) =>
                  value.toLocaleString(undefined, {
                    style: 'currency',
                    currency: 'USD',
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 0,
                  })
                }
              />
            ) : (
              <div className="flex items-center justify-center h-full">
                <p className="text-slate-500 dark:text-slate-400">No sales data available</p>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-bold text-slate-800 dark:text-white">Inventory Health</h3>
            <button onClick={() => setCurrentView && setCurrentView('inventory')} className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer">Manage Inventory</button>
          </div>
          <div className="h-72 w-full" style={{ minHeight: '288px', minWidth: '300px' }}>
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <UniversalLoader size="lg" label={null} />
              </div>
            ) : inventoryHealthData.length > 0 ? (
              <FinancialChart
                type="pie"
                data={inventoryHealthData}
                dataKey="value"
                nameKey="name"
                colors={inventoryHealthData.map((entry) => entry.color)}
                innerRadius={60}
                outerRadius={80}
                paddingAngle={5}
                height={288}
              />
            ) : (
              <div className="flex items-center justify-center h-full">
                <p className="text-slate-500 dark:text-slate-400">No inventory data available</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
        <div className="flex justify-between items-center mb-6">
          <h3 className="font-bold text-slate-800 dark:text-white">Sales Forecast</h3>
          <button className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer h-auto p-0" onClick={() => setCurrentView && setCurrentView('financials')}>View Analytics</button>
        </div>
        <div className="h-72 w-full" style={{ minHeight: '288px', minWidth: '300px' }}>
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <UniversalLoader size="lg" label={null} />
            </div>
          ) : salesForecast.length > 0 && salesForecast.some((item) => item.predictedRevenue > 0) ? (
            <FinancialChart
              type="bar"
              data={salesForecast}
              xDataKey="date"
              bars={[{ dataKey: 'predictedRevenue', name: 'Forecast', fill: '#818cf8' }]}
              height={288}
              tooltipFormatter={(value: number) =>
                value.toLocaleString(undefined, {
                  style: 'currency',
                  currency: 'USD',
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0,
                })
              }
            />
          ) : (
            <div className="flex items-center justify-center h-full">
              <p className="text-slate-500 dark:text-slate-400">No forecast data available</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default DashboardCharts;

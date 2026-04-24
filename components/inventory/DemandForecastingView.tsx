import React, { useMemo } from 'react';
import type { AppStore, Product, ProductVariant } from '../../types';
import { formatCurrency as formatCurrencyNew, getCurrencyConfigFromSettings } from '../../utils/currencyFormatter';
import { parseFirebaseDate } from '../../utils/dateUtils';

const DemandForecastingView: React.FC<{ store: AppStore }> = ({ store }) => {
    const { products, sales, appSettings } = store;

    const forecastData = useMemo(() => {
        const forecasts: {
            product: Product;
            variant: ProductVariant;
            historicalData: { date: Date; quantity: number }[];
            forecastNext30Days: number;
            forecastNext90Days: number;
            trend: 'increasing' | 'decreasing' | 'stable';
            confidence: number;
            seasonalFactors: Record<string, number>;
        }[] = [];

        products.forEach((product) => {
            product.variants.forEach((variant) => {
                const variantSales = sales
                    .filter((sale) => sale.items.some((item) => item.id === variant.id))
                    .sort((a, b) => parseFirebaseDate(a.date).getTime() - parseFirebaseDate(b.date).getTime());

                if (variantSales.length === 0) {
                    return;
                }

                const historicalData: { date: Date; quantity: number }[] = [];
                const monthlySales: Record<string, number> = {};

                variantSales.forEach((sale) => {
                    const items = sale.items.filter((item) => item.id === variant.id);
                    const quantity = items.reduce((sum, item) => sum + item.cartQuantity, 0);
                    const saleDate = parseFirebaseDate(sale.date);

                    historicalData.push({
                        date: saleDate,
                        quantity
                    });

                    const monthKey = `${saleDate.getFullYear()}-${saleDate.getMonth()}`;
                    monthlySales[monthKey] = (monthlySales[monthKey] || 0) + quantity;
                });

                const seasonalFactors: Record<string, number> = {};
                const monthlyAverages = Object.values(monthlySales);
                const overallAverage = monthlyAverages.reduce((sum, value) => sum + value, 0) / monthlyAverages.length || 1;

                Object.keys(monthlySales).forEach((monthKey) => {
                    seasonalFactors[monthKey] = monthlySales[monthKey] / overallAverage;
                });

                if (historicalData.length > 1) {
                    const n = historicalData.length;
                    let sumX = 0;
                    let sumY = 0;
                    let sumXY = 0;
                    let sumXX = 0;

                    historicalData.forEach((data, index) => {
                        const x = index;
                        const y = data.quantity;
                        sumX += x;
                        sumY += y;
                        sumXY += x * y;
                        sumXX += x * x;
                    });

                    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
                    const intercept = (sumY - slope * sumX) / n;
                    const lastDataPointIndex = historicalData.length - 1;
                    const forecastNext30Days = Math.max(0, Math.round(slope * (lastDataPointIndex + 30) + intercept));
                    const forecastNext90Days = Math.max(0, Math.round(slope * (lastDataPointIndex + 90) + intercept));

                    let trend: 'increasing' | 'decreasing' | 'stable' = 'stable';
                    if (Math.abs(slope) > 0.1) {
                        trend = slope > 0 ? 'increasing' : 'decreasing';
                    }

                    let ssTot = 0;
                    let ssRes = 0;
                    const meanY = sumY / n;

                    historicalData.forEach((data, index) => {
                        const predictedY = slope * index + intercept;
                        ssTot += Math.pow(data.quantity - meanY, 2);
                        ssRes += Math.pow(data.quantity - predictedY, 2);
                    });

                    const rSquared = 1 - (ssRes / ssTot);
                    const confidence = Math.max(0, Math.min(100, Math.round(rSquared * 100)));

                    forecasts.push({
                        product,
                        variant,
                        historicalData,
                        forecastNext30Days,
                        forecastNext90Days,
                        trend,
                        confidence,
                        seasonalFactors
                    });
                } else {
                    const avgQuantity = historicalData.reduce((sum, data) => sum + data.quantity, 0) / historicalData.length;

                    forecasts.push({
                        product,
                        variant,
                        historicalData,
                        forecastNext30Days: Math.round(avgQuantity * 30),
                        forecastNext90Days: Math.round(avgQuantity * 90),
                        trend: 'stable',
                        confidence: 50,
                        seasonalFactors
                    });
                }
            });
        });

        return forecasts.sort((a, b) => b.confidence - a.confidence);
    }, [products, sales]);

    const getTrendIndicator = (trend: 'increasing' | 'decreasing' | 'stable') => {
        switch (trend) {
            case 'increasing':
                return '↑';
            case 'decreasing':
                return '↓';
            case 'stable':
                return '→';
            default:
                return '';
        }
    };

    const getTrendClass = (trend: 'increasing' | 'decreasing' | 'stable') => {
        switch (trend) {
            case 'increasing':
                return 'text-green-600 dark:text-green-400';
            case 'decreasing':
                return 'text-red-600 dark:text-red-400';
            case 'stable':
                return 'text-slate-600 dark:text-slate-400';
            default:
                return 'text-slate-600 dark:text-slate-400';
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <p className="mt-1 text-slate-500 dark:text-slate-400">Predictive analytics for inventory planning</p>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                    <div className="mb-1 text-sm text-slate-500 dark:text-slate-400">Total Products</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{forecastData.length}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                    <div className="mb-1 text-sm text-slate-500 dark:text-slate-400">High Confidence</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{forecastData.filter((forecast) => forecast.confidence > 80).length}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                    <div className="mb-1 text-sm text-slate-500 dark:text-slate-400">Increasing Demand</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{forecastData.filter((forecast) => forecast.trend === 'increasing').length}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                    <div className="mb-1 text-sm text-slate-500 dark:text-slate-400">Decreasing Demand</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">{forecastData.filter((forecast) => forecast.trend === 'decreasing').length}</div>
                </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
                <div className="border-b border-slate-200 p-5 dark:border-slate-700">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Demand Forecasts</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">Sorted by confidence level</p>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-slate-50 text-sm text-slate-600 dark:bg-slate-700/50 dark:text-slate-300">
                            <tr>
                                <th className="p-4">Product</th>
                                <th className="p-4">Variant</th>
                                <th className="p-4 text-right">Historical Sales</th>
                                <th className="p-4 text-right">30-Day Forecast</th>
                                <th className="p-4 text-right">90-Day Forecast</th>
                                <th className="p-4 text-center">Trend</th>
                                <th className="p-4 text-center">Confidence</th>
                            </tr>
                        </thead>
                        <tbody>
                            {forecastData.length > 0 ? (
                                forecastData.map((forecast) => (
                                    <tr key={`${forecast.product.id}-${forecast.variant.id}`} className="border-b border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-700/50">
                                        <td className="p-4 font-medium">{forecast.product.name}</td>
                                        <td className="p-4">
                                            <div>{forecast.variant.name}</div>
                                            <div className="text-xs text-slate-500">{forecast.variant.sku || 'No SKU'}</div>
                                        </td>
                                        <td className="p-4 text-right">{forecast.historicalData.reduce((sum, data) => sum + data.quantity, 0)}</td>
                                        <td className="p-4 text-right font-bold text-indigo-600 dark:text-indigo-400">{forecast.forecastNext30Days}</td>
                                        <td className="p-4 text-right font-bold text-indigo-600 dark:text-indigo-400">{forecast.forecastNext90Days}</td>
                                        <td className="p-4 text-center">
                                            <span className={`font-bold ${getTrendClass(forecast.trend)}`}>
                                                {getTrendIndicator(forecast.trend)} {forecast.trend.charAt(0).toUpperCase() + forecast.trend.slice(1)}
                                            </span>
                                        </td>
                                        <td className="p-4 text-center">
                                            <div className="flex items-center justify-center">
                                                <div className="h-2 w-16 rounded-full bg-slate-200 dark:bg-slate-700">
                                                    <div
                                                        className={`h-2 rounded-full ${
                                                            forecast.confidence > 80 ? 'bg-green-500' :
                                                            forecast.confidence > 60 ? 'bg-yellow-500' : 'bg-red-500'
                                                        }`}
                                                        style={{ width: `${forecast.confidence}%` }}
                                                    />
                                                </div>
                                                <span className="ml-2 text-sm font-medium">{forecast.confidence}%</span>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={7} className="p-8 text-center text-slate-500 dark:text-slate-400">
                                        No products with sufficient sales history for forecasting.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                <h3 className="mb-4 font-bold text-slate-900 dark:text-white">Understanding Demand Forecasting</h3>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                    <div className="rounded-lg bg-blue-50 p-4 dark:bg-blue-900/20">
                        <h4 className="mb-2 font-bold text-blue-800 dark:text-blue-200">Linear Regression</h4>
                        <p className="text-sm text-blue-700 dark:text-blue-300">
                            Uses historical sales data to predict future demand trends. The algorithm calculates the best-fit line through historical data points.
                        </p>
                    </div>
                    <div className="rounded-lg bg-amber-50 p-4 dark:bg-amber-900/20">
                        <h4 className="mb-2 font-bold text-amber-800 dark:text-amber-200">Confidence Levels</h4>
                        <p className="text-sm text-amber-700 dark:text-amber-300">
                            Indicates how reliable the forecast is based on historical data consistency. Higher confidence means more reliable predictions.
                        </p>
                    </div>
                    <div className="rounded-lg bg-green-50 p-4 dark:bg-green-900/20">
                        <h4 className="mb-2 font-bold text-green-800 dark:text-green-200">Seasonal Factors</h4>
                        <p className="text-sm text-green-700 dark:text-green-300">
                            Accounts for recurring patterns in sales data, such as higher demand during certain months or seasons.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DemandForecastingView;

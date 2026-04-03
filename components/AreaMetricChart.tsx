import React from 'react';
import { LightweightAreaChart } from './charts/LightweightCharts';

type AreaMetricChartProps = {
  areas: Array<{
    dataKey: string;
    fill?: string;
    fillOpacity?: number;
    name: string;
    stroke: string;
    strokeWidth?: number;
  }>;
  data: any[];
  height?: number;
  lines?: Array<{
    dataKey: string;
    dot?: boolean;
    name: string;
    stroke: string;
    strokeWidth?: number;
    yAxisId?: 'left' | 'right';
  }>;
  tooltipFormatter?: (value: any) => any;
  xDataKey: string;
};

const AreaMetricChart: React.FC<AreaMetricChartProps> = ({ areas, data, height, lines, tooltipFormatter, xDataKey }) => (
  <LightweightAreaChart
    areas={areas.map(({ dataKey, name, stroke }) => ({ dataKey, name, stroke }))}
    data={data}
    height={height}
    lines={lines?.map(({ dataKey, name, stroke }) => ({ dataKey, name, stroke }))}
    tooltipFormatter={tooltipFormatter}
    xDataKey={xDataKey}
  />
);

export default AreaMetricChart;

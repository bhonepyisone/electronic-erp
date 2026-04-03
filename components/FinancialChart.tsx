import React from 'react';
import {
  LightweightBarChart,
  LightweightLineChart,
  LightweightPieChart,
} from './charts/LightweightCharts';

type Formatter = (value: any) => any;

type BaseProps = {
  data: any[];
  height?: number;
  labelFormatter?: Formatter;
  minHeight?: number;
  minWidth?: number;
  tooltipFormatter?: Formatter;
  xTickFormatter?: Formatter;
  yTickFormatter?: Formatter;
};

type LineSeries = {
  dataKey: string;
  dot?: { r: number } | boolean;
  name: string;
  stroke: string;
  strokeWidth?: number;
};

type BarSeries = {
  dataKey: string;
  fill: string;
  name: string;
};

type LineChartProps = BaseProps & {
  lines: LineSeries[];
  type: 'line';
  xDataKey: string;
};

type BarChartProps = BaseProps & {
  bars: BarSeries[];
  layout?: 'horizontal' | 'vertical';
  margin?: { bottom?: number; left?: number; right?: number; top?: number };
  type: 'bar';
  xDataKey?: string;
  xType?: 'category' | 'number';
  yDataKey?: string;
  yType?: 'category' | 'number';
  yWidth?: number;
};

type PieChartProps = BaseProps & {
  colors: string[];
  dataKey: string;
  innerRadius?: number;
  nameKey: string;
  outerRadius?: number;
  paddingAngle?: number;
  type: 'pie';
};

type FinancialChartProps = LineChartProps | BarChartProps | PieChartProps;

const FinancialChart: React.FC<FinancialChartProps> = (props) => {
  if (props.type === 'pie') {
    return (
      <LightweightPieChart
        colors={props.colors}
        data={props.data}
        dataKey={props.dataKey}
        height={props.height}
        innerRadius={props.innerRadius}
        nameKey={props.nameKey}
        outerRadius={props.outerRadius}
        tooltipFormatter={props.tooltipFormatter}
      />
    );
  }

  if (props.type === 'bar') {
    return (
      <LightweightBarChart
        bars={props.bars}
        data={props.data}
        height={props.height}
        layout={props.layout}
        tooltipFormatter={props.tooltipFormatter}
        xDataKey={props.xDataKey}
        yDataKey={props.yDataKey}
      />
    );
  }

  return (
    <LightweightLineChart
      data={props.data}
      height={props.height}
      lines={props.lines.map(({ dataKey, name, stroke }) => ({ dataKey, name, stroke }))}
      tooltipFormatter={props.tooltipFormatter}
      xDataKey={props.xDataKey}
    />
  );
};

export default FinancialChart;

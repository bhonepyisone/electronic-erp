import React from 'react';

type Formatter = (value: any) => any;

type LegendItem = {
  color: string;
  label: string;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const toNumber = (value: unknown) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
};

const formatTick = (formatter: Formatter | undefined, value: unknown) => {
  const formatted = formatter ? formatter(value) : value;
  return Array.isArray(formatted) ? formatted[0] : formatted;
};

const Legend: React.FC<{ items: LegendItem[] }> = ({ items }) => (
  <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-500 dark:text-slate-400">
    {items.map((item) => (
      <div key={item.label} className="flex items-center gap-2">
        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
        <span>{item.label}</span>
      </div>
    ))}
  </div>
);

const ChartFrame: React.FC<{ children: React.ReactNode; legend?: LegendItem[] }> = ({ children, legend }) => (
  <div className="h-full">
    <div className="h-full rounded-lg border border-slate-100 bg-slate-50/60 p-4 dark:border-slate-700 dark:bg-slate-900/20">
      {children}
    </div>
    {legend && legend.length > 0 ? <Legend items={legend} /> : null}
  </div>
);

export const LightweightPieChart: React.FC<{
  colors: string[];
  data: any[];
  dataKey: string;
  height?: number;
  innerRadius?: number;
  nameKey: string;
  outerRadius?: number;
  tooltipFormatter?: Formatter;
}> = ({ colors, data, dataKey, height = 288, innerRadius = 60, nameKey, outerRadius = 90, tooltipFormatter }) => {
  const values = data.map((entry) => toNumber(entry[dataKey]));
  const total = values.reduce((sum, value) => sum + value, 0);
  const radius = 50;
  const strokeWidth = clamp(outerRadius - innerRadius, 14, 28);
  let offset = 0;

  return (
    <ChartFrame
      legend={data.map((entry, index) => ({
        color: colors[index % colors.length],
        label: `${entry[nameKey]} (${formatTick(tooltipFormatter, entry[dataKey])})`,
      }))}
    >
      <div className="flex h-full items-center justify-center">
        <svg viewBox="0 0 140 140" className="h-full max-h-[220px] w-full max-w-[220px] -rotate-90">
          <circle cx="70" cy="70" r={radius} fill="none" stroke="rgba(148, 163, 184, 0.12)" strokeWidth={strokeWidth} />
          {data.map((entry, index) => {
            const value = values[index];
            const length = total > 0 ? (value / total) * (2 * Math.PI * radius) : 0;
            const segment = (
              <circle
                key={`${entry[nameKey]}-${index}`}
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={colors[index % colors.length]}
                strokeWidth={strokeWidth}
                strokeDasharray={`${length} ${2 * Math.PI * radius}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
              />
            );
            offset += length;
            return segment;
          })}
        </svg>
      </div>
    </ChartFrame>
  );
};

export const LightweightBarChart: React.FC<{
  bars: Array<{ dataKey: string; fill: string; name: string }>;
  data: any[];
  height?: number;
  layout?: 'horizontal' | 'vertical';
  tooltipFormatter?: Formatter;
  xDataKey?: string;
  yDataKey?: string;
}> = ({ bars, data, height = 288, layout = 'horizontal', tooltipFormatter, xDataKey, yDataKey }) => {
  const maxValue = Math.max(1, ...data.flatMap((entry) => bars.map((bar) => toNumber(entry[bar.dataKey]))));

  if (layout === 'vertical') {
    return (
      <ChartFrame legend={bars.map((bar) => ({ color: bar.fill, label: bar.name }))}>
        <div className="flex h-full flex-col justify-center gap-3" style={{ minHeight: height }}>
          {data.map((entry, index) => (
            <div key={`${entry[yDataKey || 'label'] ?? index}`} className="grid grid-cols-[minmax(0,120px)_1fr] items-center gap-3">
              <div className="truncate text-xs text-slate-500 dark:text-slate-400">{entry[yDataKey || 'name']}</div>
              <div className="space-y-2">
                {bars.map((bar) => {
                  const value = toNumber(entry[bar.dataKey]);
                  return (
                    <div key={bar.dataKey} className="flex items-center gap-2">
                      <div className="h-4 flex-1 overflow-hidden rounded-full bg-slate-200/70 dark:bg-slate-700/60">
                        <div className="h-full rounded-full" style={{ width: `${(value / maxValue) * 100}%`, backgroundColor: bar.fill }} />
                      </div>
                      <span className="w-16 text-right text-xs font-medium text-slate-600 dark:text-slate-300">
                        {formatTick(tooltipFormatter, value)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </ChartFrame>
    );
  }

  return (
    <ChartFrame legend={bars.map((bar) => ({ color: bar.fill, label: bar.name }))}>
      <div className="flex h-full items-end gap-3 overflow-hidden" style={{ minHeight: height }}>
        {data.map((entry, index) => (
          <div key={`${entry[xDataKey || 'label'] ?? index}`} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2">
            <div className="flex h-full w-full items-end justify-center gap-1 rounded-t-lg bg-slate-200/25 px-1 pt-3 dark:bg-slate-800/40">
              {bars.map((bar) => {
                const value = toNumber(entry[bar.dataKey]);
                return (
                  <div key={bar.dataKey} className="flex w-full flex-col items-center justify-end">
                    <div className="mb-1 text-[10px] text-slate-500 dark:text-slate-400">{formatTick(tooltipFormatter, value)}</div>
                    <div
                      className="w-full rounded-t-md"
                      style={{ height: `${Math.max(6, (value / maxValue) * 100)}%`, backgroundColor: bar.fill }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="truncate text-center text-[11px] text-slate-500 dark:text-slate-400">{entry[xDataKey || 'name']}</div>
          </div>
        ))}
      </div>
    </ChartFrame>
  );
};

export const LightweightLineChart: React.FC<{
  data: any[];
  height?: number;
  lines: Array<{ dataKey: string; name: string; stroke: string }>;
  tooltipFormatter?: Formatter;
  xDataKey: string;
}> = ({ data, height = 288, lines, tooltipFormatter, xDataKey }) => {
  const width = 520;
  const svgHeight = 220;
  const padding = 28;
  const values = data.flatMap((entry) => lines.map((line) => toNumber(entry[line.dataKey])));
  const min = Math.min(0, ...values);
  const max = Math.max(1, ...values);
  const range = Math.max(1, max - min);
  const stepX = data.length > 1 ? (width - padding * 2) / (data.length - 1) : 0;

  const pointsFor = (dataKey: string) =>
    data.map((entry, index) => {
      const x = padding + stepX * index;
      const value = toNumber(entry[dataKey]);
      const y = svgHeight - padding - ((value - min) / range) * (svgHeight - padding * 2);
      return { x, y, value };
    });

  return (
    <ChartFrame legend={lines.map((line) => ({ color: line.stroke, label: line.name }))}>
      <div style={{ minHeight: height }}>
        <svg viewBox={`0 0 ${width} ${svgHeight}`} className="h-full w-full">
          {[0, 1, 2, 3].map((tick) => {
            const y = padding + ((svgHeight - padding * 2) / 3) * tick;
            return <line key={tick} x1={padding} y1={y} x2={width - padding} y2={y} stroke="rgba(148,163,184,0.2)" strokeDasharray="4 4" />;
          })}
          {lines.map((line) => {
            const points = pointsFor(line.dataKey);
            return (
              <g key={line.dataKey}>
                <polyline
                  fill="none"
                  stroke={line.stroke}
                  strokeWidth="3"
                  points={points.map((point) => `${point.x},${point.y}`).join(' ')}
                />
                {points.map((point, index) => (
                  <circle key={index} cx={point.x} cy={point.y} r="3" fill={line.stroke}>
                    <title>{`${line.name}: ${formatTick(tooltipFormatter, point.value)}`}</title>
                  </circle>
                ))}
              </g>
            );
          })}
          {data.map((entry, index) => {
            const x = padding + stepX * index;
            return (
              <text key={index} x={x} y={svgHeight - 8} textAnchor="middle" fontSize="11" fill="#94a3b8">
                {entry[xDataKey]}
              </text>
            );
          })}
        </svg>
      </div>
    </ChartFrame>
  );
};

export const LightweightAreaChart: React.FC<{
  areas: Array<{ dataKey: string; name: string; stroke: string }>;
  data: any[];
  height?: number;
  lines?: Array<{ dataKey: string; name: string; stroke: string }>;
  tooltipFormatter?: Formatter;
  xDataKey: string;
}> = ({ areas, data, height = 288, lines = [], tooltipFormatter, xDataKey }) => {
  const width = 520;
  const svgHeight = 220;
  const padding = 28;
  const values = data.flatMap((entry) => [...areas, ...lines].map((series) => toNumber(entry[series.dataKey])));
  const min = Math.min(0, ...values);
  const max = Math.max(1, ...values);
  const range = Math.max(1, max - min);
  const stepX = data.length > 1 ? (width - padding * 2) / (data.length - 1) : 0;

  const pointsFor = (dataKey: string) =>
    data.map((entry, index) => {
      const x = padding + stepX * index;
      const value = toNumber(entry[dataKey]);
      const y = svgHeight - padding - ((value - min) / range) * (svgHeight - padding * 2);
      return { x, y, value };
    });

  return (
    <ChartFrame legend={[...areas, ...lines].map((series) => ({ color: series.stroke, label: series.name }))}>
      <div style={{ minHeight: height }}>
        <svg viewBox={`0 0 ${width} ${svgHeight}`} className="h-full w-full">
          {[0, 1, 2, 3].map((tick) => {
            const y = padding + ((svgHeight - padding * 2) / 3) * tick;
            return <line key={tick} x1={padding} y1={y} x2={width - padding} y2={y} stroke="rgba(148,163,184,0.2)" strokeDasharray="4 4" />;
          })}
          {areas.map((area) => {
            const points = pointsFor(area.dataKey);
            const polygonPoints = [
              `${points[0]?.x ?? padding},${svgHeight - padding}`,
              ...points.map((point) => `${point.x},${point.y}`),
              `${points[points.length - 1]?.x ?? width - padding},${svgHeight - padding}`,
            ].join(' ');
            return (
              <g key={area.dataKey}>
                <polygon points={polygonPoints} fill={area.stroke} fillOpacity="0.12" />
                <polyline
                  fill="none"
                  stroke={area.stroke}
                  strokeWidth="3"
                  points={points.map((point) => `${point.x},${point.y}`).join(' ')}
                />
                {points.map((point, index) => (
                  <circle key={index} cx={point.x} cy={point.y} r="3" fill={area.stroke}>
                    <title>{`${area.name}: ${formatTick(tooltipFormatter, point.value)}`}</title>
                  </circle>
                ))}
              </g>
            );
          })}
          {lines.map((line) => {
            const points = pointsFor(line.dataKey);
            return (
              <g key={line.dataKey}>
                <polyline
                  fill="none"
                  stroke={line.stroke}
                  strokeWidth="2.5"
                  points={points.map((point) => `${point.x},${point.y}`).join(' ')}
                />
                {points.map((point, index) => (
                  <circle key={index} cx={point.x} cy={point.y} r="2.5" fill={line.stroke}>
                    <title>{`${line.name}: ${formatTick(tooltipFormatter, point.value)}`}</title>
                  </circle>
                ))}
              </g>
            );
          })}
          {data.map((entry, index) => {
            const x = padding + stepX * index;
            return (
              <text key={index} x={x} y={svgHeight - 8} textAnchor="middle" fontSize="11" fill="#94a3b8">
                {entry[xDataKey]}
              </text>
            );
          })}
        </svg>
      </div>
    </ChartFrame>
  );
};

export const LightweightRadarChart: React.FC<{
  data: Array<{ [key: string]: any }>;
  dataKey: string;
  height?: number;
  labelKey: string;
  maxValue?: number;
  stroke?: string;
}> = ({ data, dataKey, height = 288, labelKey, maxValue = 100, stroke = '#8884d8' }) => {
  const size = 240;
  const center = size / 2;
  const radius = 78;
  const steps = 4;
  const angleStep = (Math.PI * 2) / Math.max(1, data.length);

  const polygonPoints = data.map((entry, index) => {
    const rawValue = clamp(toNumber(entry[dataKey]), 0, maxValue);
    const distance = (rawValue / maxValue) * radius;
    const angle = -Math.PI / 2 + index * angleStep;
    const x = center + Math.cos(angle) * distance;
    const y = center + Math.sin(angle) * distance;
    return { x, y, label: entry[labelKey], value: rawValue };
  });

  return (
    <ChartFrame legend={[{ color: stroke, label: dataKey }]}>
      <div className="flex h-full items-center justify-center" style={{ minHeight: height }}>
        <svg viewBox={`0 0 ${size} ${size}`} className="h-full max-h-[240px] w-full max-w-[320px]">
          {Array.from({ length: steps }).map((_, index) => {
            const stepRadius = (radius / steps) * (index + 1);
            const ringPoints = data.map((_, pointIndex) => {
              const angle = -Math.PI / 2 + pointIndex * angleStep;
              const x = center + Math.cos(angle) * stepRadius;
              const y = center + Math.sin(angle) * stepRadius;
              return `${x},${y}`;
            }).join(' ');
            return <polygon key={index} points={ringPoints} fill="none" stroke="rgba(148,163,184,0.25)" strokeWidth="1" />;
          })}
          {data.map((entry, index) => {
            const angle = -Math.PI / 2 + index * angleStep;
            const x = center + Math.cos(angle) * radius;
            const y = center + Math.sin(angle) * radius;
            const labelX = center + Math.cos(angle) * (radius + 22);
            const labelY = center + Math.sin(angle) * (radius + 22);
            return (
              <g key={entry[labelKey]}>
                <line x1={center} y1={center} x2={x} y2={y} stroke="rgba(148,163,184,0.25)" strokeWidth="1" />
                <text x={labelX} y={labelY} textAnchor="middle" dominantBaseline="middle" fontSize="11" fill="#94a3b8">
                  {entry[labelKey]}
                </text>
              </g>
            );
          })}
          <polygon points={polygonPoints.map((point) => `${point.x},${point.y}`).join(' ')} fill={stroke} fillOpacity="0.18" stroke={stroke} strokeWidth="2.5" />
          {polygonPoints.map((point, index) => (
            <circle key={index} cx={point.x} cy={point.y} r="3" fill={stroke}>
              <title>{`${point.label}: ${point.value}`}</title>
            </circle>
          ))}
        </svg>
      </div>
    </ChartFrame>
  );
};

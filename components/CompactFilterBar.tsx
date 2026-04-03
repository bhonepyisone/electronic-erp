import React, { useMemo, useState } from 'react';

interface CompactFilterBarProps {
  title: string;
  subtitle?: string;
  summary?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  onReset?: () => void;
  resetLabel?: string;
  activeFilterCount?: number;
  collapsible?: boolean;
  defaultExpanded?: boolean;
}

interface CompactFilterFieldProps {
  label: string;
  children: React.ReactNode;
  className?: string;
}

interface CompactFilterInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  compact?: boolean;
}

interface CompactFilterSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  compact?: boolean;
}

interface CompactFilterChipOption {
  value: string;
  label: string;
  count?: number;
}

interface CompactFilterChipGroupProps {
  label: string;
  options: CompactFilterChipOption[];
  selectedValues: string[];
  onToggle: (value: string) => void;
  className?: string;
}

const fieldInputClass =
  'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 shadow-sm transition-colors focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-900/40';

const CompactFilterBar: React.FC<CompactFilterBarProps> = ({
  title,
  subtitle,
  summary,
  children,
  className = '',
  onReset,
  resetLabel = 'Reset',
  activeFilterCount = 0,
  collapsible = false,
  defaultExpanded = true
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const shouldShowBody = !collapsible || isExpanded;

  return (
    <div className={`rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/95 shadow-sm ${className}`}>
      <div className="flex flex-col gap-3 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">{title}</h3>
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
                  {activeFilterCount} active
                </span>
              )}
            </div>
            {subtitle && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
            {summary}
            {collapsible && (
              <button
                type="button"
                onClick={() => setIsExpanded((prev) => !prev)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:border-indigo-300 hover:text-indigo-600 dark:text-slate-300 dark:hover:border-indigo-700 dark:hover:text-indigo-300"
              >
                {isExpanded ? 'Hide filters' : 'Show filters'}
              </button>
            )}
            {onReset && (
              <button
                type="button"
                onClick={onReset}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-indigo-600 transition-colors hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-900/30"
              >
                {resetLabel}
              </button>
            )}
          </div>
        </div>

        {shouldShowBody && (
          <div className="border-t border-slate-100 pt-4 dark:border-slate-700/70">
            {children}
          </div>
        )}
      </div>
    </div>
  );
};

export const CompactFilterField: React.FC<CompactFilterFieldProps> = ({ label, children, className = '' }) => (
  <div className={className}>
    <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
      {label}
    </label>
    {children}
  </div>
);

export const CompactFilterInput: React.FC<CompactFilterInputProps> = ({ className = '', compact, ...props }) => (
  <input
    {...props}
    className={`${fieldInputClass} ${compact ? 'py-2 text-sm' : ''} ${className}`.trim()}
  />
);

export const CompactFilterSelect: React.FC<CompactFilterSelectProps> = ({ className = '', compact, children, ...props }) => (
  <select
    {...props}
    className={`${fieldInputClass} ${compact ? 'py-2 text-sm' : ''} ${className}`.trim()}
  >
    {children}
  </select>
);

export const CompactFilterChipGroup: React.FC<CompactFilterChipGroupProps> = ({
  label,
  options,
  selectedValues,
  onToggle,
  className = ''
}) => {
  const selectedLookup = useMemo(() => new Set(selectedValues), [selectedValues]);

  return (
    <div className={className}>
      <div className="mb-2 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {label}
      </div>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const isSelected = selectedLookup.has(option.value);
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onToggle(option.value)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                isSelected
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-900/30 dark:text-indigo-200'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:border-indigo-700 dark:hover:text-indigo-300'
              }`}
            >
              {option.label}
              {typeof option.count === 'number' && (
                <span className="ml-1.5 opacity-75">{option.count}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default CompactFilterBar;

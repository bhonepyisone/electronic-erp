import React from 'react';

type SegmentedStatusTheme = 'orange' | 'blue' | 'slate' | 'neutral';

interface SegmentedStatusOption {
  value: string;
  label: string;
  count?: number;
}

interface SegmentedStatusFilterProps {
  options: SegmentedStatusOption[];
  value: string;
  onChange: (value: string) => void;
  theme?: SegmentedStatusTheme;
  className?: string;
}

const themeStyles: Record<SegmentedStatusTheme, { active: string; inactive: string; badgeActive: string; badgeInactive: string }> = {
  orange: {
    active: 'bg-orange-600 text-white shadow-md shadow-orange-500/20',
    inactive: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600',
    badgeActive: 'bg-white/20 text-white',
    badgeInactive: 'bg-white/70 text-slate-500 dark:bg-slate-800 dark:text-slate-300',
  },
  blue: {
    active: 'bg-blue-600 text-white shadow-lg shadow-blue-200 dark:shadow-none',
    inactive: 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600',
    badgeActive: 'bg-white/20 text-white',
    badgeInactive: 'bg-white/70 text-slate-500 dark:bg-slate-800 dark:text-slate-300',
  },
  slate: {
    active: 'bg-[var(--color-text)] text-[var(--color-button-text)] dark:bg-[var(--color-button-text)] dark:text-[var(--color-text)] shadow-lg',
    inactive: 'bg-[var(--color-surface)] text-[var(--color-text)] dark:bg-[var(--color-text-secondary)] dark:text-[var(--color-text)] hover:bg-[var(--color-border)] dark:hover:bg-[var(--color-text)]',
    badgeActive: 'bg-white/20 text-current',
    badgeInactive: 'bg-black/5 text-[var(--color-text-secondary)] dark:bg-black/20 dark:text-[var(--color-text)]',
  },
  neutral: {
    active: 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-md',
    inactive: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600',
    badgeActive: 'bg-white/20 text-white dark:bg-slate-900/10 dark:text-slate-900',
    badgeInactive: 'bg-white/70 text-slate-500 dark:bg-slate-800 dark:text-slate-300',
  },
};

const SegmentedStatusFilter: React.FC<SegmentedStatusFilterProps> = ({
  options,
  value,
  onChange,
  theme = 'neutral',
  className = '',
}) => {
  const styles = themeStyles[theme];

  return (
    <div className={`flex gap-2 overflow-x-auto no-scrollbar py-1 ${className}`}>
      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold whitespace-nowrap transition-all ${
              isActive ? styles.active : styles.inactive
            }`}
          >
            <span>{option.label}</span>
            {typeof option.count === 'number' && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                  isActive ? styles.badgeActive : styles.badgeInactive
                }`}
              >
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default SegmentedStatusFilter;

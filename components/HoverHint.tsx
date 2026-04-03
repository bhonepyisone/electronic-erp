import React from 'react';

interface HoverHintProps {
  label: string;
  children: React.ReactNode;
  className?: string;
  side?: 'top' | 'bottom';
}

const HoverHint: React.FC<HoverHintProps> = ({
  label,
  children,
  className = '',
  side = 'top'
}) => {
  const positionClass = side === 'bottom'
    ? 'top-full mt-1'
    : 'bottom-full mb-1';

  return (
    <span className={`group relative inline-flex ${className}`.trim()}>
      {children}
      <span
        className={`pointer-events-none absolute left-1/2 z-50 -translate-x-1/2 ${positionClass} opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100`}
      >
        <span className="block bg-transparent px-2 py-1">
          <span className="block whitespace-nowrap rounded-md bg-slate-950/92 px-2 py-1 text-[10px] font-semibold text-white shadow-lg dark:bg-slate-100 dark:text-slate-900">
            {label}
          </span>
        </span>
      </span>
    </span>
  );
};

export default HoverHint;

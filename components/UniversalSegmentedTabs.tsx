import React from 'react';

interface Tab {
  id: string;
  label: string;
}

interface UniversalSegmentedTabsProps {
  tabs: Tab[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  className?: string;
}

const UniversalSegmentedTabs: React.FC<UniversalSegmentedTabsProps> = ({ 
  tabs, 
  activeTab, 
  onTabChange,
  className = ''
}) => {
  return (
    <div className={`flex border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 overflow-x-auto no-scrollbar max-w-full ${className}`}>
      <div className="flex space-x-1 min-w-max">
      {tabs.map(tab => (
        <button
          key={tab.id}
          onClick={() => onTabChange(tab.id)}
          className={`px-2 py-2 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors min-w-[60px] max-w-[120px] ${
            activeTab === tab.id
              ? 'border-b-2 border-indigo-500 text-indigo-600 dark:text-indigo-400 font-bold'
              : 'border-b-2 border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300'
          }`}
        >
          <span className="truncate">{tab.label}</span>
        </button>
      ))}
      </div>
    </div>
  );
};

export default UniversalSegmentedTabs;
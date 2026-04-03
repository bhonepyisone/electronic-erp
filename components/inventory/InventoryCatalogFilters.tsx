import React from 'react';
import CompactFilterBar, { CompactFilterField, CompactFilterInput, CompactFilterSelect } from '../CompactFilterBar';

export interface InventoryCatalogFilterOption {
  value: string;
  label: string;
}

interface InventoryCatalogFiltersProps {
  title: string;
  subtitle: string;
  resultCount: number;
  resultLabel?: string;
  onReset: () => void;
  activeFilterCount: number;
  searchTerm: string;
  onSearchTermChange: (value: string) => void;
  searchPlaceholder?: string;
  categoryFilter: string;
  onCategoryFilterChange: (value: string) => void;
  categoryOptions: InventoryCatalogFilterOption[];
  stockFilter: string;
  onStockFilterChange: (value: string) => void;
  stockOptions: InventoryCatalogFilterOption[];
  salesTypeFilter: string;
  onSalesTypeFilterChange: (value: string) => void;
  sortValue: string;
  onSortValueChange: (value: string) => void;
  sortOptions: InventoryCatalogFilterOption[];
  minPrice: string;
  onMinPriceChange: (value: string) => void;
  maxPrice: string;
  onMaxPriceChange: (value: string) => void;
  extraFields?: React.ReactNode;
  className?: string;
  collapsible?: boolean;
  defaultExpanded?: boolean;
}

export const matchesSalesTypeFilter = (
  productSalesType: 'Retail' | 'Wholesale' | 'Both' | undefined,
  filterValue: string
) => {
  if (filterValue === 'all') return true;

  const normalizedSalesType = productSalesType || 'Both';
  if (filterValue === 'Retail') {
    return normalizedSalesType === 'Retail' || normalizedSalesType === 'Both';
  }
  if (filterValue === 'Wholesale') {
    return normalizedSalesType === 'Wholesale' || normalizedSalesType === 'Both';
  }
  if (filterValue === 'Both') {
    return normalizedSalesType === 'Both';
  }
  return normalizedSalesType === filterValue;
};

const salesTypeOptions: InventoryCatalogFilterOption[] = [
  { value: 'all', label: 'All Types' },
  { value: 'Retail', label: 'Retail' },
  { value: 'Wholesale', label: 'Wholesale' },
  { value: 'Both', label: 'Both' }
];

const InventoryCatalogFilters: React.FC<InventoryCatalogFiltersProps> = ({
  title,
  subtitle,
  resultCount,
  resultLabel = 'results',
  onReset,
  activeFilterCount,
  searchTerm,
  onSearchTermChange,
  searchPlaceholder = 'Search products...',
  categoryFilter,
  onCategoryFilterChange,
  categoryOptions,
  stockFilter,
  onStockFilterChange,
  stockOptions,
  salesTypeFilter,
  onSalesTypeFilterChange,
  sortValue,
  onSortValueChange,
  sortOptions,
  minPrice,
  onMinPriceChange,
  maxPrice,
  onMaxPriceChange,
  extraFields,
  className = '',
  collapsible = false,
  defaultExpanded = true
}) => (
  <CompactFilterBar
    title={title}
    subtitle={subtitle}
    onReset={onReset}
    resetLabel="Reset Filters"
    activeFilterCount={activeFilterCount}
    summary={(
      <div className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-900/70 dark:text-slate-300">
        {resultCount} {resultLabel}
      </div>
    )}
    className={className}
    collapsible={collapsible}
    defaultExpanded={defaultExpanded}
  >
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-6">
      <CompactFilterField label="Search" className="lg:col-span-3">
        <CompactFilterInput
          type="text"
          placeholder={searchPlaceholder}
          value={searchTerm}
          onChange={(event) => onSearchTermChange(event.target.value)}
        />
      </CompactFilterField>
      <CompactFilterField label="Category">
        <CompactFilterSelect value={categoryFilter} onChange={(event) => onCategoryFilterChange(event.target.value)}>
          {categoryOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </CompactFilterSelect>
      </CompactFilterField>
      <CompactFilterField label="Stock Status">
        <CompactFilterSelect value={stockFilter} onChange={(event) => onStockFilterChange(event.target.value)}>
          {stockOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </CompactFilterSelect>
      </CompactFilterField>
      <CompactFilterField label="Sales Type">
        <CompactFilterSelect value={salesTypeFilter} onChange={(event) => onSalesTypeFilterChange(event.target.value)}>
          {salesTypeOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </CompactFilterSelect>
      </CompactFilterField>
      <CompactFilterField label="Sort By">
        <CompactFilterSelect value={sortValue} onChange={(event) => onSortValueChange(event.target.value)}>
          {sortOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </CompactFilterSelect>
      </CompactFilterField>
      <CompactFilterField label="Min Price">
        <CompactFilterInput type="number" placeholder="0" value={minPrice} onChange={(event) => onMinPriceChange(event.target.value)} />
      </CompactFilterField>
      <CompactFilterField label="Max Price">
        <CompactFilterInput type="number" placeholder="∞" value={maxPrice} onChange={(event) => onMaxPriceChange(event.target.value)} />
      </CompactFilterField>
      {extraFields}
    </div>
  </CompactFilterBar>
);

export default InventoryCatalogFilters;

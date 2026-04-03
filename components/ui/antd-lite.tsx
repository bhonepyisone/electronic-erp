import React from 'react';
import toast from 'react-hot-toast';
import UniversalLoader from '../UniversalLoader';

type Key = React.Key;
type DataIndex = string | number | Array<string | number>;

type PaginationConfig = false | {
  pageSize?: number;
  showSizeChanger?: boolean;
  showTotal?: (total: number, range: [number, number]) => React.ReactNode;
};

type ColumnType<T> = {
  title?: React.ReactNode;
  dataIndex?: DataIndex;
  key?: Key;
  render?: (value: any, record: T, index: number) => React.ReactNode;
  width?: number | string;
  className?: string;
};

export type TableProps<T> = {
  columns?: ColumnType<T>[];
  dataSource?: T[];
  rowKey?: keyof T | ((record: T) => Key);
  pagination?: PaginationConfig;
  loading?: boolean;
  locale?: {
    emptyText?: React.ReactNode;
  };
  className?: string;
  showHeader?: boolean;
  size?: 'small' | 'middle' | 'large';
  scroll?: {
    x?: number | string | true;
    y?: number | string;
  };
};

const join = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');

const getValue = (record: any, dataIndex?: DataIndex) => {
  if (dataIndex === undefined || dataIndex === null) {
    return undefined;
  }

  if (Array.isArray(dataIndex)) {
    return dataIndex.reduce<any>((acc, key) => (acc == null ? undefined : acc[key]), record);
  }

  return record?.[dataIndex];
};

const getRowKey = <T,>(record: T, rowKey: TableProps<T>['rowKey'], index: number) => {
  if (typeof rowKey === 'function') {
    return rowKey(record);
  }

  if (typeof rowKey === 'string') {
    return (record as any)?.[rowKey] ?? index;
  }

  return (record as any)?.id ?? index;
};

export const Button: React.FC<{
  children?: React.ReactNode;
  className?: string;
  danger?: boolean;
  disabled?: boolean;
  htmlType?: 'button' | 'submit' | 'reset';
  icon?: React.ReactNode;
  loading?: boolean;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  size?: 'small' | 'middle' | 'large';
  type?: 'primary' | 'default' | 'link' | 'text';
}> = ({
  children,
  className,
  danger,
  disabled,
  htmlType = 'button',
  icon,
  loading,
  onClick,
  size = 'middle',
  type = 'default',
}) => {
  const isLink = type === 'link';
  const isText = type === 'text';

  const baseClass = isLink || isText
    ? 'inline-flex items-center gap-2 rounded-md transition-colors disabled:opacity-60 disabled:cursor-not-allowed'
    : 'inline-flex items-center justify-center gap-2 rounded-lg border font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed';

  const sizeClass = isLink || isText
    ? size === 'small' ? 'text-sm px-1 py-0.5' : 'text-sm px-2 py-1'
    : size === 'small'
      ? 'text-xs px-3 py-1.5'
      : size === 'large'
        ? 'text-sm px-5 py-3'
        : 'text-sm px-4 py-2';

  const toneClass = isLink
    ? join(
        'border-transparent bg-transparent',
        danger ? 'text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300' : 'text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300'
      )
    : isText
      ? join(
          'border-transparent bg-transparent',
          danger ? 'text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700'
        )
      : type === 'primary'
        ? 'border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-700 hover:border-indigo-700'
        : danger
          ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300'
          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700';

  return (
    <button
      type={htmlType}
      className={join(baseClass, sizeClass, toneClass, className)}
      disabled={disabled || loading}
      onClick={onClick}
    >
      {loading && <UniversalLoader size="xs" centered={false} label={null} className="shrink-0" />}
      {!loading && icon}
      <span>{children}</span>
    </button>
  );
};

export const Tag: React.FC<{
  children?: React.ReactNode;
  className?: string;
  color?: string;
}> = ({ children, className, color }) => {
  const palette: Record<string, string> = {
    blue: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
    cyan: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300',
    default: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
    green: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
    orange: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
    purple: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
    red: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
    success: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
    warning: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
    yellow: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  };

  return (
    <span className={join('inline-flex items-center rounded-full px-2 py-1 text-xs font-medium', palette[color || 'default'] || palette.default, className)}>
      {children}
    </span>
  );
};

export const Table = <T,>({
  columns = [],
  dataSource = [],
  rowKey,
  pagination = { pageSize: 10 },
  loading,
  locale,
  className,
  showHeader = true,
}: TableProps<T>) => {
  const initialPageSize = pagination && typeof pagination === 'object' && pagination.pageSize ? pagination.pageSize : 10;
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(initialPageSize);

  React.useEffect(() => {
    const nextPageSize = pagination && typeof pagination === 'object' && pagination.pageSize ? pagination.pageSize : 10;
    setPageSize(nextPageSize);
  }, [pagination && typeof pagination === 'object' ? pagination.pageSize : undefined]);

  React.useEffect(() => {
    const totalPages = Math.max(1, Math.ceil(dataSource.length / pageSize));
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [dataSource.length, page, pageSize]);

  const paginationConfig = pagination && typeof pagination === 'object' ? pagination : null;
  const paginatedRows = pagination === false ? dataSource : dataSource.slice((page - 1) * pageSize, page * pageSize);
  const totalPages = Math.max(1, Math.ceil(dataSource.length / pageSize));
  const rangeStart = dataSource.length === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(page * pageSize, dataSource.length);

  return (
    <div className={join('space-y-4', className)}>
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
        <table className="min-w-full text-left text-sm">
          {showHeader && (
            <thead className="bg-slate-50 dark:bg-slate-900/40">
              <tr>
                {columns.map((column, index) => (
                  <th
                    key={String(column.key ?? column.dataIndex ?? index)}
                    className={join('px-4 py-3 font-semibold text-slate-700 dark:text-slate-200', column.className)}
                    style={column.width ? { width: column.width } : undefined}
                  >
                    {column.title}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody className="divide-y divide-slate-200 dark:divide-slate-700 bg-white dark:bg-slate-800">
            {loading ? (
              <tr>
                <td colSpan={Math.max(columns.length, 1)} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                  <UniversalLoader size="md" label="Loading..." />
                </td>
              </tr>
            ) : paginatedRows.length === 0 ? (
              <tr>
                <td colSpan={Math.max(columns.length, 1)} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                  {locale?.emptyText ?? 'No data'}
                </td>
              </tr>
            ) : (
              paginatedRows.map((record, rowIndex) => (
                <tr key={String(getRowKey(record, rowKey, rowIndex))} className="align-top">
                  {columns.map((column, columnIndex) => {
                    const value = getValue(record, column.dataIndex);
                    const rendered = column.render
                      ? column.render(column.dataIndex === undefined ? record : value, record, rowIndex)
                      : value;

                    return (
                      <td key={String(column.key ?? column.dataIndex ?? columnIndex)} className={join('px-4 py-3 text-slate-700 dark:text-slate-200', column.className)}>
                        {rendered as React.ReactNode}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination !== false && totalPages > 0 && (
        <div className="flex flex-col gap-3 text-sm text-slate-500 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {paginationConfig?.showTotal
              ? paginationConfig.showTotal(dataSource.length, [rangeStart, rangeEnd])
              : `Showing ${rangeStart}-${rangeEnd} of ${dataSource.length}`}
          </div>
          <div className="flex items-center gap-3">
            {paginationConfig?.showSizeChanger && (
              <select
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setPage(1);
                }}
                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm dark:border-slate-600 dark:bg-slate-800"
              >
                {[10, 20, 50, 100].map((sizeOption) => (
                  <option key={sizeOption} value={sizeOption}>
                    {sizeOption} / page
                  </option>
                ))}
              </select>
            )}
            <div className="flex items-center gap-2">
              <Button size="small" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1}>
                Prev
              </Button>
              <span>
                Page {page} of {totalPages}
              </span>
              <Button size="small" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page >= totalPages}>
                Next
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  allowClear?: boolean;
};

const BaseInput = React.forwardRef<HTMLInputElement, InputProps>(({ allowClear, className, style, value, onChange, ...props }, ref) => {
  const hasValue = value !== undefined && value !== null && String(value).length > 0;

  return (
    <div className="relative">
      <input
        ref={ref}
        value={value}
        onChange={onChange}
        style={style}
        className={join('w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-white', allowClear ? 'pr-9' : '', className)}
        {...props}
      />
      {allowClear && hasValue && (
        <button
          type="button"
          className="absolute inset-y-0 right-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          onClick={() => {
            onChange?.({
              target: { value: '' },
            } as React.ChangeEvent<HTMLInputElement>);
          }}
        >
          x
        </button>
      )}
    </div>
  );
});
BaseInput.displayName = 'BaseInput';

type SearchProps = InputProps & {
  onSearch?: (value: string) => void;
};

const Search: React.FC<SearchProps> = ({ onSearch, enterButton, ...props }: SearchProps & { enterButton?: React.ReactNode | boolean }) => {
  const [internalValue, setInternalValue] = React.useState(props.defaultValue ?? '');
  const controlled = props.value !== undefined;
  const currentValue = controlled ? props.value : internalValue;

  return (
    <div className="flex items-center gap-2">
      <BaseInput
        {...props}
        value={currentValue as any}
        onChange={(event) => {
          if (!controlled) {
            setInternalValue(event.target.value);
          }
          props.onChange?.(event);
        }}
        onKeyDown={(event) => {
          props.onKeyDown?.(event);
          if (event.key === 'Enter') {
            onSearch?.(String(controlled ? props.value ?? '' : internalValue ?? ''));
          }
        }}
      />
      {enterButton ? (
        <Button onClick={() => onSearch?.(String(controlled ? props.value ?? '' : internalValue ?? ''))}>
          {enterButton === true ? 'Search' : enterButton}
        </Button>
      ) : null}
    </div>
  );
};

export const Input = Object.assign(BaseInput, { Search });

export const InputNumber: React.FC<{
  className?: string;
  max?: number;
  min?: number;
  onChange?: (value: number | null) => void;
  step?: number;
  value?: number | null;
}> = ({ className, max, min, onChange, step, value }) => (
  <input
    type="number"
    className={join('w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-white', className)}
    value={value ?? ''}
    min={min}
    max={max}
    step={step}
    onChange={(event) => {
      const nextValue = event.target.value === '' ? null : Number(event.target.value);
      onChange?.(nextValue);
    }}
  />
);

const SelectOption: React.FC<{ children?: React.ReactNode; value?: string | number }> = ({ children }) => <>{children}</>;

export const Select = Object.assign(({
  children,
  className,
  onChange,
  value,
}: {
  children?: React.ReactNode;
  className?: string;
  onChange?: (value: any) => void;
  value?: string | number;
}) => (
  <select
    className={join('w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-white', className)}
    value={value}
    onChange={(event) => onChange?.(event.target.value)}
  >
    {children}
  </select>
), { Option: SelectOption });

export const DatePicker: React.FC<{
  className?: string;
  onChange?: (value: string | null) => void;
  value?: string;
}> = ({ className, onChange, value }) => (
  <input
    type="date"
    className={join('w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-white', className)}
    value={value ?? ''}
    onChange={(event) => onChange?.(event.target.value || null)}
  />
);

const FormItem: React.FC<{ children?: React.ReactNode; className?: string; label?: React.ReactNode }> = ({ children, className, label }) => (
  <div className={join('space-y-2', className)}>
    {label ? <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">{label}</label> : null}
    {children}
  </div>
);

export const Form = Object.assign(({
  children,
  className,
  onFinish,
}: {
  children?: React.ReactNode;
  className?: string;
  onFinish?: () => void;
}) => (
  <form
    className={className}
    onSubmit={(event) => {
      event.preventDefault();
      onFinish?.();
    }}
  >
    {children}
  </form>
), { Item: FormItem });

export const Progress: React.FC<{ percent?: number; className?: string }> = ({ percent = 0, className }) => (
  <div className={join('space-y-1', className)}>
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
      <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
    </div>
    <div className="text-xs text-slate-500 dark:text-slate-400">{Math.round(percent)}%</div>
  </div>
);

export const Modal: React.FC<{
  children?: React.ReactNode;
  footer?: React.ReactNode;
  onCancel?: () => void;
  open?: boolean;
  title?: React.ReactNode;
}> = ({ children, footer, onCancel, open = false, title }) => {
  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-700">
          <div className="text-lg font-semibold text-slate-900 dark:text-white">{title}</div>
          <button type="button" onClick={onCancel} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
            x
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
        {footer ? <div className="border-t border-slate-200 px-6 py-4 dark:border-slate-700">{footer}</div> : null}
      </div>
    </div>
  );
};

export const ConfigProvider: React.FC<{ children?: React.ReactNode }> = ({ children }) => <>{children}</>;

export const theme = {
  defaultAlgorithm: 'defaultAlgorithm',
};

export const message = {
  error(content: React.ReactNode) {
    toast.error(String(content));
  },
  success(content: React.ReactNode) {
    toast.success(String(content));
  },
};

export default {
  Button,
  ConfigProvider,
  DatePicker,
  Form,
  Input,
  InputNumber,
  message,
  Modal,
  Progress,
  Select,
  Table,
  Tag,
  theme,
};

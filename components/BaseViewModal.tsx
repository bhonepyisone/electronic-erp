import React, { useEffect } from 'react';
import { Icon } from './icons';
import type { UserRole } from '../types';

interface BaseEntity {
  id: string;
  [key: string]: any;
}

interface ModalProps<T extends BaseEntity> {
  isOpen: boolean;
  onClose: () => void;
  entity: T | null;
  entityType: 'product' | 'publicProduct' | 'user' | 'customer' | 'sale';
  currentUserRole: UserRole | null;
}

// Define field configuration types
interface FieldConfig {
  key: string;
  label: string;
  type?: 'text' | 'currency' | 'date' | 'badge' | 'image' | 'list';
  format?: (value: any) => string;
  hideForRoles?: UserRole[];
}

interface SectionConfig {
  title: string;
  fields: FieldConfig[];
  hideForRoles?: UserRole[];
}

// Role-based permission checker
const hasPermission = (currentUserRole: UserRole | null, fieldConfig: FieldConfig | SectionConfig): boolean => {
  if (!currentUserRole) return false;
  
  const hideForRoles = 'hideForRoles' in fieldConfig ? fieldConfig.hideForRoles : [];
  return !hideForRoles?.includes(currentUserRole);
};

// Format currency
const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(value);
};

// Format date
const formatDate = (date: Date | string): string => {
  if (!date) return '';
  const d = date instanceof Date ? date : new Date(date);
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

// Render field value based on type
const renderFieldValue = (value: any, type: FieldConfig['type'] = 'text', format?: (value: any) => string) => {
  if (value === undefined || value === null) return '-';
  
  switch (type) {
    case 'currency':
      return formatCurrency(typeof value === 'number' ? value : parseFloat(value) || 0);
    case 'date':
      return formatDate(value);
    case 'badge':
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300">
          {value}
        </span>
      );
    case 'image':
      return value ? (
        <img 
          src={value} 
          alt="Preview" 
          className="w-16 h-16 object-cover rounded-md border border-slate-200 dark:border-slate-700"
        />
      ) : (
        <span className="text-slate-400">No image</span>
      );
    case 'list':
      return Array.isArray(value) ? (
        <ul className="list-disc pl-5 space-y-1">
          {value.map((item, idx) => (
            <li key={idx} className="text-sm">{item}</li>
          ))}
        </ul>
      ) : (
        String(value)
      );
    default:
      return format ? format(value) : String(value);
  }
};

// Field renderer component
const FieldRenderer: React.FC<{ 
  field: FieldConfig; 
  value: any; 
  currentUserRole: UserRole | null 
}> = ({ field, value, currentUserRole }) => {
  if (!hasPermission(currentUserRole, field)) return null;
  
  return (
    <div className="grid grid-cols-3 gap-4 py-2 border-b border-slate-100 dark:border-slate-700 last:border-0">
      <dt className="text-sm font-medium text-slate-500 dark:text-slate-400">{field.label}</dt>
      <dd className="text-sm text-slate-900 dark:text-slate-200 col-span-2">
        {renderFieldValue(value, field.type, field.format)}
      </dd>
    </div>
  );
};

// Section renderer component
const SectionRenderer: React.FC<{ 
  section: SectionConfig; 
  entity: any; 
  currentUserRole: UserRole | null 
}> = ({ section, entity, currentUserRole }) => {
  if (!hasPermission(currentUserRole, section)) return null;
  
  const visibleFields = section.fields.filter(field => hasPermission(currentUserRole, field));
  
  if (visibleFields.length === 0) return null;
  
  return (
    <div className="mb-6">
      <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-4 border-b pb-2 dark:border-slate-700">
        {section.title}
      </h3>
      <dl className="divide-y divide-slate-100 dark:divide-slate-700">
        {visibleFields.map((field) => (
          <FieldRenderer
            key={field.key}
            field={field}
            value={entity[field.key]}
            currentUserRole={currentUserRole}
          />
        ))}
      </dl>
    </div>
  );
};

// Configuration for each entity type
const entityConfigMap: Record<string, SectionConfig[]> = {
  product: [
    {
      title: 'Basic Information',
      fields: [
        { key: 'name', label: 'Product Name' },
        { key: 'sku', label: 'SKU' },
        { key: 'category', label: 'Category' },
        { key: 'brand', label: 'Brand' },
      ]
    },
    {
      title: 'Pricing',
      fields: [
        { key: 'salePrice', label: 'Sale Price', type: 'currency' },
        { 
          key: 'costPrice', 
          label: 'Cost Price', 
          type: 'currency',
          hideForRoles: ['staff']
        },
      ]
    },
    {
      title: 'Inventory',
      fields: [
        { key: 'quantity', label: 'Stock Quantity' },
        { key: 'minStockLevel', label: 'Minimum Stock Level' },
        { key: 'supplier', label: 'Supplier', hideForRoles: ['staff'] },
      ]
    },
    {
      title: 'Status',
      fields: [
        { 
          key: 'status', 
          label: 'Status', 
          type: 'badge',
          format: (value: string) => value?.toUpperCase() || 'UNKNOWN'
        },
        { key: 'live', label: 'Live on Store', type: 'badge' },
      ]
    },
    {
      title: 'Media',
      fields: [
        { key: 'images', label: 'Images', type: 'list' },
        { key: 'primaryImage', label: 'Primary Image', type: 'image' },
      ]
    }
  ],
  publicProduct: [
    {
      title: 'Product Information',
      fields: [
        { key: 'name', label: 'Product Name' },
        { key: 'publicDescription', label: 'Description' },
        { key: 'brand', label: 'Brand' },
      ]
    },
    {
      title: 'Pricing',
      fields: [
        { key: 'price', label: 'Public Price', type: 'currency' },
      ]
    },
    {
      title: 'Availability',
      fields: [
        { key: 'availableMarkets', label: 'Available Markets', type: 'list' },
        { key: 'inStock', label: 'In Stock', type: 'badge' },
      ]
    },
    {
      title: 'Media',
      fields: [
        { key: 'images', label: 'Images', type: 'list' },
        { key: 'primaryImage', label: 'Primary Image', type: 'image' },
      ]
    }
  ],
  user: [
    {
      title: 'User Information',
      fields: [
        { key: 'name', label: 'Full Name' },
        { key: 'email', label: 'Email Address' },
        { 
          key: 'role', 
          label: 'Role', 
          type: 'badge',
          format: (value: string) => value?.replace('-', ' ').toUpperCase() || 'UNKNOWN'
        },
      ]
    },
    {
      title: 'Status',
      fields: [
        { 
          key: 'status', 
          label: 'Account Status', 
          type: 'badge',
          format: (value: string) => value?.toUpperCase() || 'UNKNOWN'
        },
        { key: 'lastLogin', label: 'Last Login', type: 'date' },
      ]
    },
    {
      title: 'Metadata',
      fields: [
        { key: 'createdAt', label: 'Created Date', type: 'date' },
        { key: 'branchId', label: 'Assigned Branch' },
      ]
    }
  ],
  customer: [
    {
      title: 'Customer Information',
      fields: [
        { key: 'name', label: 'Full Name' },
        { key: 'email', label: 'Email Address' },
        { key: 'phone', label: 'Phone Number' },
      ]
    },
    {
      title: 'Order History',
      fields: [
        { key: 'totalOrders', label: 'Total Orders' },
        { key: 'totalSpent', label: 'Total Spent', type: 'currency' },
        { key: 'lastOrderDate', label: 'Last Order Date', type: 'date' },
      ]
    },
    {
      title: 'Details',
      fields: [
        { key: 'address', label: 'Address' },
        { key: 'notes', label: 'Notes' },
      ]
    }
  ],
  sale: [
    {
      title: 'Order Information',
      fields: [
        { key: 'id', label: 'Order ID' },
        { key: 'date', label: 'Order Date', type: 'date' },
        { 
          key: 'status', 
          label: 'Status', 
          type: 'badge',
          format: (value: string) => value?.toUpperCase() || 'UNKNOWN'
        },
      ]
    },
    {
      title: 'Financials',
      fields: [
        { key: 'subtotal', label: 'Subtotal', type: 'currency' },
        { key: 'discount', label: 'Discount', type: 'currency' },
        { key: 'tax', label: 'Tax', type: 'currency' },
        { key: 'total', label: 'Total Amount', type: 'currency' },
      ]
    },
    {
      title: 'Payment & Fulfillment',
      fields: [
        { key: 'paymentMethod', label: 'Payment Method' },
        { key: 'fulfillmentStatus', label: 'Fulfillment Status', type: 'badge' },
      ]
    },
    {
      title: 'Customer & Staff',
      fields: [
        { key: 'customerId', label: 'Customer ID' },
        { key: 'staffId', label: 'Processed By' },
      ]
    },
    {
      title: 'Items',
      fields: [
        { 
          key: 'items', 
          label: 'Order Items', 
          type: 'list',
          format: (value: any[]) => {
            if (!Array.isArray(value)) return 'No items';
            return value.map(item => 
              `${item.productName || item.name} (${item.quantity} x ${formatCurrency(item.unitPrice || item.price)})`
            ).join(', ');
          }
        },
      ]
    }
  ]
};

const BaseViewModal: React.FC<ModalProps<any>> = ({ 
  isOpen, 
  onClose, 
  entity, 
  entityType, 
  currentUserRole 
}) => {
  // Handle ESC key to close modal
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      window.addEventListener('keydown', handleEsc);
    }

    return () => {
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !entity) return null;

  const config = entityConfigMap[entityType] || [];

  // Determine title based on entity type and available data
  let title = `${entityType.charAt(0).toUpperCase() + entityType.slice(1)} Details`;
  if (entity.name) {
    title = `${entity.name}`;
  } else if (entity.id) {
    title = `${entityType.charAt(0).toUpperCase() + entityType.slice(1)} #${entity.id}`;
  }

  return (
    <div 
      className={`fixed inset-0 z-50 overflow-y-auto ${isOpen ? 'block' : 'hidden'}`}
      aria-labelledby="modal-title"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
        {/* Backdrop */}
        <div 
          className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
          onClick={onClose}
          aria-hidden="true"
        ></div>

        {/* Modal container */}
        <span className="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">&#8203;</span>
        
        <div className="inline-block align-bottom bg-white dark:bg-slate-800 rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-3xl sm:w-full max-h-[90vh] overflow-y-auto">
          {/* Modal header */}
          <div className="bg-white dark:bg-slate-800 px-4 pt-5 pb-4 sm:p-6 sm:pb-4 sticky top-0 z-10 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
            <div className="flex justify-between items-start">
              <h3 
                className="text-lg leading-6 font-medium text-slate-900 dark:text-white"
                id="modal-title"
              >
                {title}
              </h3>
              <button
                type="button"
                className="text-slate-400 hover:text-slate-500 dark:hover:text-slate-300 focus:outline-none"
                onClick={onClose}
              >
                <Icon name="x" size={24} />
              </button>
            </div>
          </div>

          {/* Modal body */}
          <div className="bg-white dark:bg-slate-800 px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
            <div className="space-y-6">
              {config.map((section, index) => (
                <SectionRenderer
                  key={index}
                  section={section}
                  entity={entity}
                  currentUserRole={currentUserRole}
                />
              ))}
            </div>
          </div>

          {/* Modal footer */}
          <div className="bg-slate-50 dark:bg-slate-700/50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
            <button
              type="button"
              className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-indigo-600 text-base font-medium text-white hover:bg-indigo-700 focus:outline-none sm:ml-3 sm:w-auto sm:text-sm"
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BaseViewModal;
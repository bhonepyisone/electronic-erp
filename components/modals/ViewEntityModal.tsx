import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../icons';

interface ViewEntityModalProps {
  open: boolean;
  entityType: string;
  entityId: string;
  onClose: () => void;
  children: React.ReactNode;
}

export const ViewEntityModal: React.FC<ViewEntityModalProps> = ({
  open,
  entityType,
  entityId,
  onClose,
  children
}) => {
  // Handle ESC key press
  useEffect(() => {
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && open) {
        onClose();
      }
    };

    if (open) {
      document.addEventListener('keydown', handleEsc);
      // Prevent body scroll when modal is open
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = 'unset';
    };
  }, [open, onClose]);

  // Don't render if not open
  if (!open) return null;

  // Modal backdrop click handler
  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  // Get entity display name for title
  const getEntityTitle = () => {
    const titles: Record<string, string> = {
      product: 'Product Details',
      publicProduct: 'Public Product Details',
      user: 'User Details',
      customer: 'Customer Details',
      sale: 'Sale Details'
    };
    return titles[entityType] || 'Details';
  };

  return createPortal(
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-3 lg:p-4"
      onClick={handleBackdropClick}
    >
      <div 
        className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-[96vw] xl:max-w-[1700px] max-h-[94vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-700">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            {getEntityTitle()}
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
            aria-label="Close modal"
          >
            <Icon name="x" size={20} className="text-slate-500 dark:text-slate-400" />
          </button>
        </div>

        {/* Modal Body - Scrollable */}
        <div className="flex-1 overflow-y-auto p-6">
          {children}
        </div>

        {/* Modal Footer */}
        <div className="flex justify-end p-6 border-t border-slate-200 dark:border-slate-700">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

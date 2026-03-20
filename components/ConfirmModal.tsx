import React, { useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './icons';

export interface ConfirmModalProps {
  open: boolean;
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'info' | 'warning' | 'danger' | 'success';
  onConfirm: () => void;
  onCancel?: () => void;
  showCancel?: boolean;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title = 'Confirm',
  message,
  confirmText = 'OK',
  cancelText = 'Cancel',
  type = 'info',
  onConfirm,
  onCancel,
  showCancel = true,
}) => {
  const handleConfirm = useCallback(() => {
    onConfirm();
  }, [onConfirm]);

  const handleCancel = useCallback(() => {
    onCancel?.();
  }, [onCancel]);

  useEffect(() => {
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && open) {
        handleCancel();
      }
    };

    if (open) {
      document.addEventListener('keydown', handleEsc);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = 'unset';
    };
  }, [open, handleCancel]);

  if (!open) return null;

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      handleCancel();
    }
  };

  const typeStyles = {
    info: {
      icon: 'info',
      iconClass: 'text-blue-500',
      buttonClass: 'bg-blue-600 hover:bg-blue-700',
    },
    warning: {
      icon: 'alert-triangle',
      iconClass: 'text-amber-500',
      buttonClass: 'bg-amber-600 hover:bg-amber-700',
    },
    danger: {
      icon: 'alert-triangle',
      iconClass: 'text-red-500',
      buttonClass: 'bg-red-600 hover:bg-red-700',
    },
    success: {
      icon: 'check-circle',
      iconClass: 'text-green-500',
      buttonClass: 'bg-green-600 hover:bg-green-700',
    },
  };

  const { icon, iconClass, buttonClass } = typeStyles[type];

  return createPortal(
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
      onClick={handleBackdropClick}
    >
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl max-w-md w-full overflow-hidden">
        <div className="p-6">
          <div className="flex items-start gap-4">
            <div className={`flex-shrink-0 ${iconClass}`}>
              <Icon name={icon as any} size={24} />
            </div>
            <div className="flex-1">
              {title && (
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">
                  {title}
                </h3>
              )}
              <p className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                {message}
              </p>
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-3 px-6 py-4 bg-slate-50 dark:bg-slate-700/50">
          {showCancel && (
            <button
              onClick={handleCancel}
              className="px-4 py-2 bg-slate-100 dark:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-500 transition-colors font-medium"
            >
              {cancelText}
            </button>
          )}
          <button
            onClick={handleConfirm}
            className={`px-4 py-2 ${buttonClass} text-white rounded-lg transition-colors font-medium`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

interface AlertModalProps {
  open: boolean;
  title?: string;
  message: string;
  type?: 'info' | 'warning' | 'danger' | 'success';
  onClose: () => void;
}

export const AlertModal: React.FC<AlertModalProps> = ({
  open,
  title,
  message,
  type = 'info',
  onClose,
}) => {
  return (
    <ConfirmModal
      open={open}
      title={title}
      message={message}
      type={type}
      onConfirm={onClose}
      showCancel={false}
    />
  );
};

interface PromptModalProps {
  open: boolean;
  title?: string;
  message: string;
  defaultValue?: string;
  placeholder?: string;
  onConfirm: (value: string) => void;
  onCancel: () => void;
}

export const PromptModal: React.FC<PromptModalProps> = ({
  open,
  title = 'Input',
  message,
  defaultValue = '',
  placeholder,
  onConfirm,
  onCancel,
}) => {
  const [value, setValue] = React.useState(defaultValue);
  const prevOpenRef = React.useRef(open);
  const prevDefaultValueRef = React.useRef(defaultValue);

  useEffect(() => {
    // Only update value when modal opens or defaultValue changes
    const wasOpen = prevOpenRef.current;
    const prevDefaultValue = prevDefaultValueRef.current;
    
    if ((open && !wasOpen) || (defaultValue !== undefined && defaultValue !== prevDefaultValue)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setValue(defaultValue);
    }
    
    prevOpenRef.current = open;
    prevDefaultValueRef.current = defaultValue;
  }, [open, defaultValue]);

  const handleConfirm = () => {
    onConfirm(value);
  };

  return (
    <ConfirmModal
      open={open}
      title={title}
      message={message}
      confirmText="Submit"
      onConfirm={handleConfirm}
      onCancel={onCancel}
      type="info"
    >
      <div className="mt-4">
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          autoFocus
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              handleConfirm();
            }
          }}
        />
      </div>
    </ConfirmModal>
  );
};

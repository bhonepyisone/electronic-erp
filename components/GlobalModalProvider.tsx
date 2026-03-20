import React, { createContext, useContext, useState, useCallback } from 'react';
import { ConfirmModal, AlertModal, PromptModal } from './ConfirmModal';

interface ModalOptions {
  title?: string;
  type?: 'info' | 'warning' | 'danger' | 'success';
}

interface ConfirmOptions extends ModalOptions {
  confirmText?: string;
  cancelText?: string;
}

interface PromptOptions extends ModalOptions {
  defaultValue?: string;
  placeholder?: string;
}

interface GlobalModalContextType {
  alert: (message: string, options?: ModalOptions) => Promise<void>;
  confirm: (message: string, options?: ConfirmOptions) => Promise<boolean>;
  prompt: (message: string, options?: PromptOptions) => Promise<string | null>;
}

const GlobalModalContext = createContext<GlobalModalContextType | null>(null);

export const useGlobalModal = () => {
  const context = useContext(GlobalModalContext);
  if (!context) {
    return {
      alert: (message: string, options?: ModalOptions) => window.alert(message),
      confirm: (message: string, options?: ConfirmOptions) => window.confirm(message),
      prompt: (message: string, options?: PromptOptions) => {
        return window.prompt(message, options?.defaultValue) ?? null;
      },
    };
  }
  return context;
};

interface GlobalModalProviderProps {
  children: React.ReactNode;
}

export const GlobalModalProvider: React.FC<GlobalModalProviderProps> = ({ children }) => {
  const [alertState, setAlertState] = useState<{
    open: boolean;
    message: string;
    title?: string;
    type: 'info' | 'warning' | 'danger' | 'success';
  }>({
    open: false,
    message: '',
    type: 'info',
  });

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    message: string;
    title?: string;
    type: 'info' | 'warning' | 'danger' | 'success';
    confirmText?: string;
    cancelText?: string;
    resolve: ((value: boolean) => void) | null;
  }>({
    open: false,
    message: '',
    resolve: null,
    type: 'info',
  });

  const [promptState, setPromptState] = useState<{
    open: boolean;
    message: string;
    title?: string;
    defaultValue?: string;
    placeholder?: string;
    resolve: ((value: string | null) => void) | null;
  }>({
    open: false,
    message: '',
    resolve: null,
  });

  const alert = useCallback((message: string, options?: ModalOptions) => {
    return new Promise<void>((resolve) => {
      setAlertState({
        open: true,
        message,
        title: options?.title,
        type: options?.type || 'info',
      });
      const checkResolved = () => {
        if (!alertState.open) {
          resolve();
        } else {
          setTimeout(checkResolved, 100);
        }
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const confirm = useCallback((message: string, options?: ConfirmOptions): Promise<boolean> => {
    return new Promise<boolean>((resolve) => {
      setConfirmState({
        open: true,
        message,
        title: options?.title,
        type: options?.type || 'info',
        confirmText: options?.confirmText,
        cancelText: options?.cancelText,
        resolve: resolve,
      });
    });
     
  }, []);

  const prompt = useCallback((message: string, options?: PromptOptions): Promise<string | null> => {
    return new Promise<string | null>((resolve) => {
      setPromptState({
        open: true,
        message,
        title: options?.title,
        defaultValue: options?.defaultValue,
        placeholder: options?.placeholder,
        resolve: resolve,
      });
    });
     
  }, []);

  const closeAlert = useCallback(() => {
    setAlertState((prev) => ({ ...prev, open: false }));
  }, []);

   
  const handleConfirmResolve = useCallback((value: boolean) => {
    if (confirmState.resolve) {
      confirmState.resolve(value);
    }
    setConfirmState((prev) => ({ ...prev, open: false, resolve: null }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmState.resolve]);

  const handlePromptResolve = useCallback((value: string | null) => {
    if (promptState.resolve) {
      promptState.resolve(value);
    }
    setPromptState((prev) => ({ ...prev, open: false, resolve: null }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promptState.resolve]);

  return (
    <GlobalModalContext.Provider value={{ alert, confirm, prompt }}>
      {children}
      
      <AlertModal
        open={alertState.open}
        message={alertState.message}
        title={alertState.title}
        type={alertState.type}
        onClose={closeAlert}
      />

      <ConfirmModal
        open={confirmState.open}
        message={confirmState.message}
        title={confirmState.title}
        type={confirmState.type}
        confirmText={confirmState.confirmText}
        cancelText={confirmState.cancelText}
        onConfirm={() => handleConfirmResolve(true)}
        onCancel={() => handleConfirmResolve(false)}
      />

      <PromptModal
        open={promptState.open}
        message={promptState.message}
        title={promptState.title}
        defaultValue={promptState.defaultValue}
        placeholder={promptState.placeholder}
        onConfirm={handlePromptResolve}
        onCancel={() => handlePromptResolve(null)}
      />
    </GlobalModalContext.Provider>
  );
};

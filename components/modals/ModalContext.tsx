import React, { createContext, useContext, useState, useCallback } from 'react';
import type { RegisteredEntityType } from './entityViewRegistry';

interface ModalState {
  open: boolean;
  entityType: RegisteredEntityType | null;
  entityId: string | null;
}

interface ModalContextType {
  modalState: ModalState;
  openModal: (entityType: RegisteredEntityType, entityId: string) => void;
  closeModal: () => void;
}

const ModalContext = createContext<ModalContextType | null>(null);

export const useModal = () => {
  const context = useContext(ModalContext);
  if (!context) {
    throw new Error('useModal must be used within a ModalProvider');
  }
  return context;
};

interface ModalProviderProps {
  children: React.ReactNode;
}

export const ModalProvider: React.FC<ModalProviderProps> = ({ children }) => {
  const [modalState, setModalState] = useState<ModalState>({
    open: false,
    entityType: null,
    entityId: null
  });

  const openModal = useCallback((entityType: RegisteredEntityType, entityId: string) => {
    setModalState({
      open: true,
      entityType,
      entityId
    });
  }, []);

  const closeModal = useCallback(() => {
    setModalState({
      open: false,
      entityType: null,
      entityId: null
    });
  }, []);

  return (
    <ModalContext.Provider value={{ modalState, openModal, closeModal }}>
      {children}
    </ModalContext.Provider>
  );
};
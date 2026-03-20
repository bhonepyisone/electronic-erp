import { useState } from 'react';
import type { UserRole } from '../types';

export interface ModalEntity {
  id: string;
  [key: string]: any;
}

export type EntityType = 'product' | 'publicProduct' | 'user' | 'customer' | 'sale';

export interface ModalState<T extends ModalEntity> {
  isOpen: boolean;
  entity: T | null;
  entityType: EntityType | null;
}

export const useModal = <T extends ModalEntity>() => {
  const [modalState, setModalState] = useState<ModalState<T>>({
    isOpen: false,
    entity: null,
    entityType: null,
  });

  const openModal = (entity: T, entityType: EntityType) => {
    setModalState({
      isOpen: true,
      entity,
      entityType,
    });
  };

  const closeModal = () => {
    setModalState({
      isOpen: false,
      entity: null,
      entityType: null,
    });
  };

  return {
    modalState,
    openModal,
    closeModal,
  };
};
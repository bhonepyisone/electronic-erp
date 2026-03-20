import type { EntityType } from '../../types';

// Import view components
import { ProductView } from './views/ProductView';
import { PublicProductView } from './views/PublicProductView';
import { UserView } from './views/UserView';
import { CustomerView } from './views/CustomerView';
import { SaleView } from './views/SaleView';

// Entity view registry mapping entity types to view components
export const entityViewRegistry = {
  product: ProductView,
  publicProduct: PublicProductView,
  user: UserView,
  customer: CustomerView,
  sale: SaleView,
} as const;

// Type helper for registry keys
export type RegisteredEntityType = keyof typeof entityViewRegistry;

// Validate that all entity types are covered
export const isValidEntityType = (type: string): type is RegisteredEntityType => {
  return type in entityViewRegistry;
};
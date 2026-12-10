/** Справочники: категории, товары, поставщики. */

export type CategoryKind = 'product' | 'service';

export interface Category {
  id: string;
  name: string;
  kind: CategoryKind;
  parentId: string | null;
  active: boolean;
}

export type Unit = 'шт' | 'л' | 'кг' | 'м';

export interface ProductLink {
  id: string;
  label: string;
  url: string;
}

export interface Product {
  id: string;
  name: string;
  categoryId: string;
  unit: Unit;
  links: ProductLink[];
  active: boolean;
}

export interface Supplier {
  id: string;
  name: string;
  contact?: string;
  phone: string[];
  email: string[];
  address?: string;
  comment?: string;
  active: boolean;
}

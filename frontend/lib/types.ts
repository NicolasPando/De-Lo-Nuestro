export type Unit = 'UNIDAD' | 'KG';

export interface Category {
  id: string;
  name: string;
}

export interface Product {
  id: string;
  name: string;
  unit: Unit;
  costPrice: number;
  salePrice: number;
  stock: number;
  lowStockThreshold: number;
  expiresAt: string | null;
  categoryId: string | null;
  category: Category | null;
}

export interface Summary {
  costValue: number;
  saleValue: number;
  lowStock: number;
  expiring: number;
  expiringDays: number;
}

export interface SaleItem {
  id: string;
  productName: string;
  categoryName: string | null;
  unit: Unit;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface Sale {
  id: string;
  number: number;
  total: number;
  paidInCash: boolean;
  createdAt: string;
  items: SaleItem[];
}

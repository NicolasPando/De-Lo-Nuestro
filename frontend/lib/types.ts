export type Unit = 'UNIDAD' | 'KG';

export interface Category {
  id: string;
  name: string;
}

// Un lote es stock que entró junto y vence en la misma fecha. Vienen ordenados: vence primero el de arriba.
export interface Batch {
  id: string;
  quantity: number;
  expiresAt: string | null;
}

export interface Product {
  id: string;
  name: string;
  unit: Unit;
  costPrice: number;
  salePrice: number;
  stock: number;
  lowStockThreshold: number;
  categories: Category[];
  batches: Batch[];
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

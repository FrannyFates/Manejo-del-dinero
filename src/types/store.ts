export type AppTab = 'menu' | 'store' | 'practice';

export type RoleMode = 'vendor' | 'customer';

export type ActiveSection = 'workspace' | 'history';

export type FoodCategory =
  | 'Frutas y Verduras'
  | 'Bebidas'
  | 'Dulces y Chocolates'
  | 'Lácteos'
  | 'Panadería'
  | 'Granos y Despensa'
  | 'Proteínas';

export type FoodUnit = 'kg' | 'unidad' | 'litro' | 'paquete';

export interface FoodItem {
  id: string;
  sku: string;
  name: string;
  category: FoodCategory;
  unit: FoodUnit;
  unitPrice: number; // Precio base antes de descuentos e impuestos
  stock: number;
  minStock: number;
  discountPercent: number; // 0 - 70
  taxPercent: number; // 0, 5, 16, 19
  expiryDate?: string; // YYYY-MM-DD opcional
  imageUrl?: string;
  createdBy: string;
  updatedAt: string;
}

export interface CartItem {
  foodId: string;
  quantity: number;
}

export interface TaxLine {
  rate: number;
  taxableBase: number;
  taxAmount: number;
}

export interface PriceBreakdown {
  grossSubtotal: number;
  productDiscountsTotal: number;
  subtotalAfterProductDiscounts: number;
  storeDiscountPercent: number;
  storeDiscountAmount: number;
  taxableSubtotal: number;
  taxLines: TaxLine[];
  totalTax: number;
  finalTotal: number;
  totalUnitsCount: number;
}

export interface PurchasedLine {
  foodId: string;
  name: string;
  category: FoodCategory;
  unit: FoodUnit;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  taxPercent: number;
  lineSubtotalGross: number;
  lineDiscountAmount: number;
  lineTaxable: number;
  lineTaxAmount: number;
  lineTotal: number;
}

export interface SaleTransaction {
  id: string;
  receiptNumber: string;
  timestamp: string;
  studentName: string;
  lines: PurchasedLine[];
  grossSubtotal: number;
  productDiscountsTotal: number;
  storeDiscountPercent: number;
  storeDiscountAmount: number;
  taxableSubtotal: number;
  totalTax: number;
  finalTotal: number;
  cashReceived: number;
  changeDue: number;
}

import {
  CartItem,
  FoodItem,
  FoodUnit,
  PriceBreakdown,
  PurchasedLine,
  SaleTransaction,
  TaxLine,
} from '../types/store';

export function roundMoney(value: number): number {
  return Math.round(value);
}

export function roundQuantity(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(roundMoney(value));
}

export function formatQuantity(value: number, unit: FoodUnit): string {
  const formatted = Number.isInteger(value) ? value.toString() : value.toFixed(1);
  const shortUnit =
    unit === 'kg' ? 'kg' : unit === 'litro' ? 'L' : unit === 'paquete' ? 'pq' : 'u';
  return `${formatted} ${shortUnit}`;
}

export function getUnitStep(unit: FoodUnit): number {
  return unit === 'kg' ? 0.5 : 1;
}

export function getStockStatus(item: FoodItem): {
  code: 'out' | 'low' | 'ok';
  label: string;
} {
  if (item.stock <= 0) {
    return { code: 'out', label: 'Sin stock' };
  }
  if (item.stock <= item.minStock) {
    return { code: 'low', label: 'Queda poco' };
  }
  return { code: 'ok', label: 'Disponible' };
}

export function calculateUnitFinalPrice(item: FoodItem): {
  discountedUnitPrice: number;
  taxPerUnit: number;
  finalUnitPrice: number;
} {
  const discountedUnitPrice = roundMoney(item.unitPrice * (1 - item.discountPercent / 100));
  const taxPerUnit = roundMoney(discountedUnitPrice * (item.taxPercent / 100));
  const finalUnitPrice = roundMoney(discountedUnitPrice + taxPerUnit);
  return { discountedUnitPrice, taxPerUnit, finalUnitPrice };
}

export function calculateCartBreakdown(
  cart: CartItem[],
  foods: FoodItem[],
  storeDiscountPercent: number
): { breakdown: PriceBreakdown; lines: PurchasedLine[] } {
  const foodMap = new Map(foods.map((f) => [f.id, f]));
  const clampedStoreDiscount = Math.max(0, Math.min(50, storeDiscountPercent));

  let grossSubtotal = 0;
  let productDiscountsTotal = 0;
  let subtotalAfterProductDiscounts = 0;
  let totalUnitsCount = 0;

  interface TempLine {
    food: FoodItem;
    quantity: number;
    gross: number;
    productDiscount: number;
    afterProductDiscount: number;
  }

  const tempLines: TempLine[] = [];

  for (const cartEntry of cart) {
    const food = foodMap.get(cartEntry.foodId);
    if (!food || cartEntry.quantity <= 0) continue;

    const quantity = roundQuantity(Math.min(cartEntry.quantity, food.stock));
    if (quantity <= 0) continue;

    const gross = roundMoney(food.unitPrice * quantity);
    const productDiscount = roundMoney(gross * (food.discountPercent / 100));
    const afterProductDiscount = roundMoney(gross - productDiscount);

    grossSubtotal = roundMoney(grossSubtotal + gross);
    productDiscountsTotal = roundMoney(productDiscountsTotal + productDiscount);
    subtotalAfterProductDiscounts = roundMoney(
      subtotalAfterProductDiscounts + afterProductDiscount
    );
    totalUnitsCount = roundQuantity(totalUnitsCount + quantity);

    tempLines.push({
      food,
      quantity,
      gross,
      productDiscount,
      afterProductDiscount,
    });
  }

  const storeDiscountAmount = roundMoney(
    subtotalAfterProductDiscounts * (clampedStoreDiscount / 100)
  );
  const taxableSubtotal = roundMoney(subtotalAfterProductDiscounts - storeDiscountAmount);

  const taxByRate = new Map<number, { base: number; tax: number }>();
  const purchasedLines: PurchasedLine[] = [];
  let totalTax = 0;

  for (const item of tempLines) {
    const lineStoreShare =
      subtotalAfterProductDiscounts > 0
        ? roundMoney(item.afterProductDiscount * (clampedStoreDiscount / 100))
        : 0;
    const lineTaxable = roundMoney(item.afterProductDiscount - lineStoreShare);
    const lineTaxAmount = roundMoney(lineTaxable * (item.food.taxPercent / 100));
    const lineTotal = roundMoney(lineTaxable + lineTaxAmount);

    totalTax = roundMoney(totalTax + lineTaxAmount);

    const existingRate = taxByRate.get(item.food.taxPercent) ?? { base: 0, tax: 0 };
    taxByRate.set(item.food.taxPercent, {
      base: roundMoney(existingRate.base + lineTaxable),
      tax: roundMoney(existingRate.tax + lineTaxAmount),
    });

    purchasedLines.push({
      foodId: item.food.id,
      name: item.food.name,
      category: item.food.category,
      unit: item.food.unit,
      quantity: item.quantity,
      unitPrice: item.food.unitPrice,
      discountPercent: item.food.discountPercent,
      taxPercent: item.food.taxPercent,
      lineSubtotalGross: item.gross,
      lineDiscountAmount: roundMoney(item.productDiscount + lineStoreShare),
      lineTaxable,
      lineTaxAmount,
      lineTotal,
    });
  }

  const taxLines: TaxLine[] = Array.from(taxByRate.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([rate, vals]) => ({
      rate,
      taxableBase: vals.base,
      taxAmount: vals.tax,
    }));

  const finalTotal = roundMoney(taxableSubtotal + totalTax);

  return {
    breakdown: {
      grossSubtotal,
      productDiscountsTotal,
      subtotalAfterProductDiscounts,
      storeDiscountPercent: clampedStoreDiscount,
      storeDiscountAmount,
      taxableSubtotal,
      taxLines,
      totalTax,
      finalTotal,
      totalUnitsCount,
    },
    lines: purchasedLines,
  };
}

export function exportTransactionsToCsv(transactions: SaleTransaction[]): string {
  const header = [
    'Boleta',
    'Fecha y Hora',
    'Participante',
    'Alimentos',
    'Subtotal (CLP)',
    'Descuentos Productos (CLP)',
    'Descuento Tienda (%)',
    'Descuento Tienda (CLP)',
    'Monto antes de IVA (CLP)',
    'IVA (CLP)',
    'Total Final (CLP)',
    'Dinero Entregado (CLP)',
    'Vuelto (CLP)',
  ].join(',');

  const rows = transactions.map((tx) => {
    const itemsSummary = tx.lines
      .map((l) => `${l.name} (${l.quantity} ${l.unit})`)
      .join(' | ')
      .replace(/"/g, '""');

    return [
      tx.receiptNumber,
      new Date(tx.timestamp).toLocaleString('es-CL'),
      `"${tx.studentName.replace(/"/g, '""')}"`,
      `"${itemsSummary}"`,
      roundMoney(tx.grossSubtotal).toString(),
      roundMoney(tx.productDiscountsTotal).toString(),
      tx.storeDiscountPercent.toFixed(0),
      roundMoney(tx.storeDiscountAmount).toString(),
      roundMoney(tx.taxableSubtotal).toString(),
      roundMoney(tx.totalTax).toString(),
      roundMoney(tx.finalTotal).toString(),
      roundMoney(tx.cashReceived).toString(),
      roundMoney(tx.changeDue).toString(),
    ].join(',');
  });

  return [header, ...rows].join('\n');
}

import { ChangeEvent, FormEvent, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ImagePlus,
  Minus,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  FOOD_CATEGORIES,
  FOOD_UNITS,
  TAX_PRESETS,
} from '../data/initialFoods';
import { FoodCategory, FoodItem, FoodUnit } from '../types/store';
import {
  calculateUnitFinalPrice,
  formatCurrency,
  formatQuantity,
  getStockStatus,
  getUnitStep,
  roundMoney,
  roundQuantity,
} from '../utils/pricing';
import { readAndResizeImageFile } from '../utils/imageUpload';
import { FoodVisual } from './FoodVisual';

interface VendorWorkspaceProps {
  foods: FoodItem[];
  studentName: string;
  onAddFood: (item: Omit<FoodItem, 'id' | 'sku' | 'updatedAt'>) => void;
  onUpdateFood: (id: string, updates: Partial<FoodItem>) => void;
  onDeleteFood: (id: string) => void;
  onAdjustStock: (id: string, delta: number) => void;
}

type StockFilter = 'all' | 'ok' | 'low' | 'out';

interface FormState {
  name: string;
  category: FoodCategory;
  unit: FoodUnit;
  unitPrice: string;
  stock: string;
  minStock: string;
  discountPercent: string;
  taxPercent: string;
  expiryDate: string;
  imageUrl: string;
}

const DEFAULT_FORM: FormState = {
  name: '',
  category: 'Frutas y Verduras',
  unit: 'kg',
  unitPrice: '',
  stock: '',
  minStock: '5',
  discountPercent: '0',
  taxPercent: '0',
  expiryDate: '',
  imageUrl: '',
};

export function VendorWorkspace({
  foods,
  studentName,
  onAddFood,
  onUpdateFood,
  onDeleteFood,
  onAdjustStock,
}: VendorWorkspaceProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | FoodCategory>('all');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formFeedback, setFormFeedback] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const metrics = useMemo(() => {
    let totalInventoryValue = 0;
    let totalUnits = 0;
    let alertCount = 0;

    for (const item of foods) {
      const { finalUnitPrice } = calculateUnitFinalPrice(item);
      totalInventoryValue = roundMoney(totalInventoryValue + finalUnitPrice * item.stock);
      totalUnits = roundQuantity(totalUnits + item.stock);
      const status = getStockStatus(item);
      if (status.code === 'low' || status.code === 'out') {
        alertCount += 1;
      }
    }

    return {
      totalProducts: foods.length,
      totalUnits,
      alertCount,
      totalInventoryValue,
    };
  }, [foods]);

  const filteredFoods = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return foods.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }
      const status = getStockStatus(item);
      if (stockFilter !== 'all' && status.code !== stockFilter) {
        return false;
      }
      if (query) {
        return (
          item.name.toLowerCase().includes(query) ||
          item.sku.toLowerCase().includes(query) ||
          item.category.toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [foods, searchQuery, categoryFilter, stockFilter]);

  const previewPricing = useMemo(() => {
    const base = parseFloat(form.unitPrice) || 0;
    const discount = Math.max(0, Math.min(70, parseFloat(form.discountPercent) || 0));
    const tax = Math.max(0, Math.min(30, parseFloat(form.taxPercent) || 0));
    const afterDiscount = roundMoney(base * (1 - discount / 100));
    const taxAmount = roundMoney(afterDiscount * (tax / 100));
    const finalPrice = roundMoney(afterDiscount + taxAmount);
    return { base, discount, tax, afterDiscount, taxAmount, finalPrice };
  }, [form.unitPrice, form.discountPercent, form.taxPercent]);

  const startEditing = (item: FoodItem) => {
    setEditingId(item.id);
    setFormError(null);
    setFormFeedback(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setForm({
      name: item.name,
      category: item.category,
      unit: item.unit,
      unitPrice: item.unitPrice.toString(),
      stock: item.stock.toString(),
      minStock: item.minStock.toString(),
      discountPercent: item.discountPercent.toString(),
      taxPercent: item.taxPercent.toString(),
      expiryDate: item.expiryDate ?? '',
      imageUrl: item.imageUrl ?? '',
    });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setForm(DEFAULT_FORM);
    setFormError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleImageFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFormError(null);
    setIsProcessingImage(true);
    try {
      const optimizedUrl = await readAndResizeImageFile(file);
      setForm((prev) => ({ ...prev, imageUrl: optimizedUrl }));
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la imagen seleccionada.';
      setFormError(message);
    } finally {
      setIsProcessingImage(false);
      e.target.value = '';
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormFeedback(null);

    const trimmedName = form.name.trim();
    const unitPrice = parseFloat(form.unitPrice);
    const stock = parseFloat(form.stock);
    const minStock = parseFloat(form.minStock);
    const discountPercent = parseFloat(form.discountPercent || '0');
    const taxPercent = parseFloat(form.taxPercent || '0');

    if (trimmedName.length < 2) {
      setFormError('Ingresa un nombre de alimento de al menos 2 caracteres.');
      return;
    }
    if (Number.isNaN(unitPrice) || unitPrice <= 0) {
      setFormError('El precio unitario debe ser mayor a 0.');
      return;
    }
    if (Number.isNaN(stock) || stock < 0) {
      setFormError('El stock no puede ser negativo.');
      return;
    }
    if (Number.isNaN(minStock) || minStock < 0) {
      setFormError('El stock mínimo debe ser 0 o mayor.');
      return;
    }
    if (Number.isNaN(discountPercent) || discountPercent < 0 || discountPercent > 70) {
      setFormError('El descuento debe estar entre 0% y 70%.');
      return;
    }
    if (Number.isNaN(taxPercent) || taxPercent < 0 || taxPercent > 30) {
      setFormError('El impuesto debe estar entre 0% y 30%.');
      return;
    }

    if (editingId) {
      onUpdateFood(editingId, {
        name: trimmedName,
        category: form.category,
        unit: form.unit,
        unitPrice: roundMoney(unitPrice),
        stock: roundQuantity(stock),
        minStock: roundQuantity(minStock),
        discountPercent: Math.round(discountPercent),
        taxPercent: Math.round(taxPercent),
        expiryDate: form.expiryDate || undefined,
        imageUrl: form.imageUrl || undefined,
        createdBy: studentName || 'Estudiante',
      });
      setFormFeedback(`"${trimmedName}" actualizado en el inventario.`);
      setEditingId(null);
      setForm(DEFAULT_FORM);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } else {
      onAddFood({
        name: trimmedName,
        category: form.category,
        unit: form.unit,
        unitPrice: roundMoney(unitPrice),
        stock: roundQuantity(stock),
        minStock: roundQuantity(minStock),
        discountPercent: Math.round(discountPercent),
        taxPercent: Math.round(taxPercent),
        expiryDate: form.expiryDate || undefined,
        imageUrl: form.imageUrl || undefined,
        createdBy: studentName || 'Estudiante',
      });
      setFormFeedback(`"${trimmedName}" registrado correctamente.`);
      setForm(DEFAULT_FORM);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* 4-Column Summary KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Alimentos registrados</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {metrics.totalProducts}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Existencias totales</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {Number.isInteger(metrics.totalUnits)
              ? metrics.totalUnits
              : metrics.totalUnits.toFixed(1)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Alertas de reposición</p>
          <p
            className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
              metrics.alertCount > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {metrics.alertCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Valor comercial en stock</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrency(metrics.totalInventoryValue)}
          </p>
        </div>
      </div>

      {/* Main Split: Inventory List (Left) + Registration Form (Right) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Inventory Table Section */}
        <section
          id="inventario"
          className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8"
        >
          <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-900">
                Control de inventario
              </h2>
              <p className="mt-0.5 text-sm text-slate-500">
                Ajusta existencias, verifica alertas de reposición o edita precios e impuestos.
              </p>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar alimento o código..."
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50/50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'all' | FoodCategory)}
                aria-label="Filtrar por categoría"
                className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-emerald-700 focus:outline-none"
              >
                <option value="all">Todas las categorías</option>
                {FOOD_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {(
                  [
                    { id: 'all', label: 'Todos' },
                    { id: 'ok', label: 'Disponible' },
                    { id: 'low', label: 'Bajo' },
                    { id: 'out', label: 'Agotado' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStockFilter(tab.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      stockFilter === tab.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Inventory Table */}
          <div className="mt-4 overflow-x-auto">
            {filteredFoods.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 py-12 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No se encontraron alimentos con esa búsqueda.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Cambia los filtros o agrega un alimento nuevo en el formulario de la derecha.
                </p>
              </div>
            ) : (
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-3 pr-3">Alimento</th>
                    <th className="px-3 py-3 text-right">Precio final</th>
                    <th className="px-3 py-3 text-right">Desc. / IVA</th>
                    <th className="px-3 py-3 text-center">Cantidad en tienda</th>
                    <th className="px-3 py-3">Estado</th>
                    <th className="py-3 pl-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredFoods.map((item) => {
                    const status = getStockStatus(item);
                    const { finalUnitPrice } = calculateUnitFinalPrice(item);
                    const step = getUnitStep(item.unit);

                    return (
                      <tr
                        key={item.id}
                        className="group transition-colors hover:bg-slate-50/70"
                      >
                        <td className="py-3.5 pr-3">
                          <div className="flex items-center gap-3">
                            <FoodVisual
                              name={item.name}
                              category={item.category}
                              imageUrl={item.imageUrl}
                              compact
                              className="h-11 w-11 shrink-0 rounded-lg border border-slate-200"
                            />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-slate-900">
                                {item.name}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-500">
                                <span className="font-mono">{item.sku}</span>
                                <span aria-hidden="true"> · </span>
                                <span>{item.category}</span>
                                {item.expiryDate && (
                                  <>
                                    <span aria-hidden="true"> · </span>
                                    <span>Vence {item.expiryDate}</span>
                                  </>
                                )}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                          <p className="font-semibold text-slate-900">
                            {formatCurrency(finalUnitPrice)}
                          </p>
                          <p className="text-xs text-slate-500">
                            Base {formatCurrency(item.unitPrice)}/{item.unit}
                          </p>
                        </td>

                        <td className="px-3 py-3.5 text-right font-mono text-xs text-slate-600 tabular-nums">
                          <p>{item.discountPercent}% desc.</p>
                          <p className="text-slate-500">
                            {item.taxPercent === 0 ? 'Sin IVA' : `${item.taxPercent}% IVA`}
                          </p>
                        </td>

                        <td className="px-3 py-3.5">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onAdjustStock(item.id, -step)}
                              disabled={item.stock <= 0}
                              aria-label={`Quitar cantidad de ${item.name}`}
                              className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <span className="w-16 text-center font-mono text-xs font-semibold text-slate-900 tabular-nums">
                              {formatQuantity(item.stock, item.unit)}
                            </span>
                            <button
                              type="button"
                              onClick={() => onAdjustStock(item.id, step)}
                              aria-label={`Sumar cantidad de ${item.name}`}
                              className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onAdjustStock(item.id, step * 5)}
                              title={`Sumar +${step * 5}`}
                              className="h-9 rounded-md border border-slate-200 bg-slate-50 px-2.5 font-mono text-xs font-medium text-slate-700 transition-colors hover:bg-emerald-50 hover:text-emerald-800 whitespace-nowrap shrink-0"
                            >
                              +{step * 5}
                            </button>
                          </div>
                        </td>

                        <td className="px-3 py-3.5">
                          {status.code === 'ok' && (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                              <CheckCircle2 className="h-4 w-4 shrink-0" />
                              <span>Disponible</span>
                            </span>
                          )}
                          {status.code === 'low' && (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                              <AlertTriangle className="h-4 w-4 shrink-0" />
                              <span>Queda poco</span>
                            </span>
                          )}
                          {status.code === 'out' && (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
                              <XCircle className="h-4 w-4 shrink-0" />
                              <span>Sin stock</span>
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 pl-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => startEditing(item)}
                              aria-label={`Editar ${item.name}`}
                              className="flex h-9 w-9 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>

                            {confirmDeleteId === item.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteFood(item.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="rounded-md bg-red-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-700 whitespace-nowrap shrink-0"
                                >
                                  Borrar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-md px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 whitespace-nowrap shrink-0"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item.id)}
                                aria-label={`Eliminar ${item.name}`}
                                className="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Register / Edit Food Form */}
        <aside className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 lg:sticky lg:top-6">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-900">
                {editingId ? 'Editar alimento' : 'Registrar alimento'}
              </h2>
              <p className="mt-0.5 text-sm text-slate-500">
                {editingId
                  ? 'Cambia los datos del producto seleccionado.'
                  : 'Agrega un alimento nuevo para vender en la tienda.'}
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={cancelEditing}
                className="text-xs font-medium text-slate-600 underline-offset-2 hover:text-slate-900 hover:underline whitespace-nowrap shrink-0"
              >
                Cancelar
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="food-name"
                className="block text-xs font-medium text-slate-700"
              >
                Nombre del alimento
              </label>
              <input
                id="food-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Ej. Yogur Natural"
                className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="food-category"
                  className="block text-xs font-medium text-slate-700"
                >
                  Categoría
                </label>
                <select
                  id="food-category"
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value as FoodCategory })
                  }
                  className="mt-1 h-11 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                >
                  {FOOD_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="food-unit"
                  className="block text-xs font-medium text-slate-700"
                >
                  Cómo se vende
                </label>
                <select
                  id="food-unit"
                  value={form.unit}
                  onChange={(e) =>
                    setForm({ ...form, unit: e.target.value as FoodUnit })
                  }
                  className="mt-1 h-11 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                >
                  {FOOD_UNITS.map((u) => (
                    <option key={u.value} value={u.value}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="food-price"
                  className="block text-xs font-medium text-slate-700"
                >
                  Precio (CLP $)
                </label>
                <input
                  id="food-price"
                  type="number"
                  step="10"
                  min="1"
                  required
                  value={form.unitPrice}
                  onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
                  placeholder="1500"
                  className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="food-stock"
                  className="block text-xs font-medium text-slate-700"
                >
                  Cantidad inicial
                </label>
                <input
                  id="food-stock"
                  type="number"
                  step={form.unit === 'kg' ? '0.5' : '1'}
                  min="0"
                  required
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  placeholder="10"
                  className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="food-min-stock"
                  className="block text-xs font-medium text-slate-700"
                >
                  Aviso mínimo
                </label>
                <input
                  id="food-min-stock"
                  type="number"
                  step={form.unit === 'kg' ? '0.5' : '1'}
                  min="0"
                  required
                  value={form.minStock}
                  onChange={(e) => setForm({ ...form, minStock: e.target.value })}
                  className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-emerald-700 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="food-discount"
                  className="block text-xs font-medium text-slate-700"
                >
                  Descuento (%)
                </label>
                <input
                  id="food-discount"
                  type="number"
                  min="0"
                  max="70"
                  step="5"
                  value={form.discountPercent}
                  onChange={(e) =>
                    setForm({ ...form, discountPercent: e.target.value })
                  }
                  className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 tabular-nums focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="food-tax"
                  className="block text-xs font-medium text-slate-700"
                >
                  Impuesto (IVA)
                </label>
                <select
                  id="food-tax"
                  value={form.taxPercent}
                  onChange={(e) => setForm({ ...form, taxPercent: e.target.value })}
                  className="mt-1 h-11 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                >
                  {TAX_PRESETS.map((preset) => (
                    <option key={preset.rate} value={preset.rate}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="food-expiry"
                className="block text-xs font-medium text-slate-700"
              >
                Fecha de vencimiento (opcional)
              </label>
              <input
                id="food-expiry"
                type="date"
                value={form.expiryDate}
                onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>

            {/* Product Image Attachment */}
            <div>
              <span className="block text-xs font-medium text-slate-700">
                Imagen del producto (opcional)
              </span>
              <input
                ref={fileInputRef}
                id="food-image-upload"
                type="file"
                accept="image/*"
                onChange={handleImageFileChange}
                className="sr-only"
              />
              <div className="mt-1.5 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <FoodVisual
                  name={form.name || 'Vista previa'}
                  category={form.category}
                  imageUrl={form.imageUrl || undefined}
                  compact
                  className="h-14 w-14 shrink-0 rounded-lg border border-slate-200"
                />

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isProcessingImage}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap"
                    >
                      <ImagePlus className="h-4 w-4 text-emerald-700" />
                      {isProcessingImage
                        ? 'Cargando...'
                        : form.imageUrl
                          ? 'Cambiar imagen'
                          : 'Adjuntar imagen'}
                    </button>

                    {form.imageUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setForm((prev) => ({ ...prev, imageUrl: '' }));
                          if (fileInputRef.current) {
                            fileInputRef.current.value = '';
                          }
                        }}
                        aria-label="Quitar imagen adjunta"
                        className="inline-flex h-9 items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 whitespace-nowrap"
                      >
                        <X className="h-3.5 w-3.5" />
                        Quitar
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {form.imageUrl
                      ? 'Imagen lista para mostrarse en la tienda.'
                      : 'Sube una foto desde tu equipo (JPG, PNG o WebP).'}
                  </p>
                </div>
              </div>
            </div>

            {/* Live Pricing Calculation Preview */}
            <div className="border-t border-slate-200 pt-3">
              <p className="text-xs font-medium text-slate-500">
                Así verá el precio el cliente (por {form.unit})
              </p>
              <div className="mt-2 space-y-1.5 font-mono text-xs tabular-nums">
                <div className="flex justify-between text-slate-600">
                  <span>1. Precio base</span>
                  <span>{formatCurrency(previewPricing.base)}</span>
                </div>
                {previewPricing.discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>2. Con {previewPricing.discount}% descuento</span>
                    <span>{formatCurrency(previewPricing.afterDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>{previewPricing.discount > 0 ? '3.' : '2.'} IVA ({previewPricing.tax}%)</span>
                  <span>+{formatCurrency(previewPricing.taxAmount)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-1.5 text-sm font-semibold text-slate-900">
                  <span>Precio final</span>
                  <span>{formatCurrency(previewPricing.finalPrice)}</span>
                </div>
              </div>
            </div>

            {formError && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {formError}
              </p>
            )}

            {formFeedback && (
              <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                {formFeedback}
              </p>
            )}

            <button
              type="submit"
              className="h-11 w-full rounded-lg bg-emerald-700 px-4 text-sm font-medium text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 whitespace-nowrap"
            >
              {editingId ? 'Guardar cambios' : 'Registrar en inventario'}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}

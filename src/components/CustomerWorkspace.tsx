import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calculator,
  Check,
  CheckCircle2,
  ClipboardList,
  Coins,
  HelpCircle,
  Minus,
  Plus,
  Printer,
  ReceiptText,
  Search,
  ShoppingBag,
  Store,
  Trash2,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import {
  CurrencyOption,
  decomposeAmountToItems,
} from '../data/chileanCurrency';
import { FOOD_CATEGORIES } from '../data/initialFoods';
import {
  CartItem,
  FoodCategory,
  FoodItem,
  SaleTransaction,
} from '../types/store';
import {
  calculateCartBreakdown,
  calculateUnitFinalPrice,
  formatCurrency,
  formatQuantity,
  getStockStatus,
  getUnitStep,
  roundMoney,
  roundQuantity,
} from '../utils/pricing';
import { isSpeechSupported, speakSpanish } from '../utils/speech';
import { ChileanCashSelector } from './ChileanCashSelector';
import { FoodVisual } from './FoodVisual';
import { StorePictorialAlgorithm } from './StorePictorialAlgorithm';

type CustomerStep = 'list' | 'aisles' | 'payment' | 'change';
type ListEntryMode = 'ask' | 'enter';

interface ShoppingListItem {
  id: string;
  foodId?: string;
  name: string;
  targetQuantity: number;
  unitLabel: string;
  category?: FoodCategory;
}

function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function findMatchingStoreFood(
  entry: ShoppingListItem,
  foods: FoodItem[]
): FoodItem | undefined {
  if (entry.foodId) {
    return foods.find((f) => f.id === entry.foodId);
  }
  const needle = normalizeSearchText(entry.name);
  if (needle.length < 2) return undefined;

  return (
    foods.find((f) => normalizeSearchText(f.name) === needle) ??
    foods.find((f) => normalizeSearchText(f.name).includes(needle)) ??
    foods.find((f) => {
      const words = needle.split(/\s+/).filter((w) => w.length >= 3);
      if (words.length === 0) return false;
      const hay = normalizeSearchText(f.name);
      return words.some((w) => hay.includes(w));
    })
  );
}

interface CustomerWorkspaceProps {
  foods: FoodItem[];
  cart: CartItem[];
  storeDiscountPercent: number;
  studentName: string;
  onSetStoreDiscount: (discount: number) => void;
  onAddToCart: (foodId: string, delta: number) => void;
  onRemoveFromCart: (foodId: string) => void;
  onClearCart: () => void;
  onCompletePurchase: (cashReceived: number) => SaleTransaction | null;
}

const STORE_DISCOUNT_OPTIONS = [0, 5, 10, 15, 20];

export function CustomerWorkspace({
  foods,
  cart,
  storeDiscountPercent,
  studentName,
  onSetStoreDiscount,
  onAddToCart,
  onRemoveFromCart,
  onClearCart,
  onCompletePurchase,
}: CustomerWorkspaceProps) {
  const [step, setStep] = useState<CustomerStep>('list');
  const [listEntryMode, setListEntryMode] = useState<ListEntryMode>('ask');

  // Step 1: Shopping list state
  const [shoppingList, setShoppingList] = useState<ShoppingListItem[]>([]);
  const [customItemName, setCustomItemName] = useState('');
  const [customItemQty, setCustomItemQty] = useState('1');

  // Step 2: Aisles state
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | FoodCategory>('all');

  // Step 3: Payment state
  const [cashValue, setCashValue] = useState<number>(0);
  const [tapHistory, setTapHistory] = useState<number[]>([]);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [showPaymentAlgorithm, setShowPaymentAlgorithm] = useState(false);

  // Step 4: Change request state
  const [selectedChangeGuess, setSelectedChangeGuess] = useState<number | null>(null);
  const [changeFeedback, setChangeFeedback] = useState<string | null>(null);
  const [showChangeHelp, setShowChangeHelp] = useState(false);
  const [showChangeAlgorithm, setShowChangeAlgorithm] = useState(false);

  // Completed receipt modal
  const [latestReceipt, setLatestReceipt] = useState<SaleTransaction | null>(null);

  const speechAvailable = useMemo(() => isSpeechSupported(), []);

  const cartQuantityMap = useMemo(
    () => new Map(cart.map((entry) => [entry.foodId, entry.quantity])),
    [cart]
  );

  const listByFoodId = useMemo(
    () =>
      new Map(
        shoppingList
          .filter((item) => item.foodId)
          .map((item) => [item.foodId as string, item])
      ),
    [shoppingList]
  );

  const filteredFoods = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return foods.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }
      if (query) {
        return (
          item.name.toLowerCase().includes(query) ||
          item.category.toLowerCase().includes(query) ||
          item.sku.toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [foods, searchQuery, categoryFilter]);

  const { breakdown, lines } = useMemo(
    () => calculateCartBreakdown(cart, foods, storeDiscountPercent),
    [cart, foods, storeDiscountPercent]
  );

  const isCashSufficient = cashValue >= breakdown.finalTotal && breakdown.finalTotal > 0;
  const expectedChange = Math.max(0, roundMoney(cashValue - breakdown.finalTotal));
  const changeCurrencyPieces = useMemo<CurrencyOption[]>(
    () => (expectedChange > 0 ? decomposeAmountToItems(expectedChange) : []),
    [expectedChange]
  );

  // Generate 3 clear change options for Step 4 active practice
  const changeOptions = useMemo(() => {
    if (expectedChange <= 0) return [];
    const options = new Set<number>([expectedChange]);
    const stepA = expectedChange >= 1000 ? 500 : 100;
    const stepB = expectedChange >= 2000 ? 1000 : 200;

    options.add(expectedChange + stepA);
    if (expectedChange > stepB) {
      options.add(expectedChange - stepB);
    } else {
      options.add(expectedChange + stepB);
    }

    return Array.from(options).sort((a, b) => a - b);
  }, [expectedChange]);

  const listAvailabilitySummary = useMemo(() => {
    let availableCount = 0;
    let partialCount = 0;
    let missingCount = 0;

    const details = shoppingList.map((entry) => {
      const matched = findMatchingStoreFood(entry, foods);
      if (!matched || matched.stock <= 0) {
        missingCount += 1;
        return {
          entry,
          matched,
          status: matched ? ('out' as const) : ('not-found' as const),
        };
      }
      if (matched.stock < entry.targetQuantity) {
        partialCount += 1;
        return {
          entry,
          matched,
          status: 'partial' as const,
        };
      }
      availableCount += 1;
      return {
        entry,
        matched,
        status: 'ok' as const,
      };
    });

    return { details, availableCount, partialCount, missingCount };
  }, [shoppingList, foods]);

  // Shopping list handlers
  const handleToggleFoodInList = (food: FoodItem) => {
    const unitStep = getUnitStep(food.unit);
    setShoppingList((prev) => {
      const existing = prev.find((item) => item.foodId === food.id);
      if (existing) {
        return prev.map((item) =>
          item.foodId === food.id
            ? { ...item, targetQuantity: roundQuantity(item.targetQuantity + unitStep) }
            : item
        );
      }
      return [
        ...prev,
        {
          id: `list-${food.id}`,
          foodId: food.id,
          name: food.name,
          targetQuantity: unitStep,
          unitLabel: food.unit,
          category: food.category,
        },
      ];
    });
  };

  const handleAdjustListQty = (id: string, delta: number) => {
    setShoppingList((prev) =>
      prev
        .map((item) => {
          if (item.id !== id) return item;
          const next = roundQuantity(item.targetQuantity + delta);
          return next <= 0 ? null : { ...item, targetQuantity: next };
        })
        .filter((item): item is ShoppingListItem => item !== null)
    );
  };

  const handleAddCustomListItem = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customItemName.trim();
    if (!trimmed) return;
    const qty = Math.max(1, parseFloat(customItemQty) || 1);
    const matched = findMatchingStoreFood(
      { id: '', name: trimmed, targetQuantity: qty, unitLabel: '' },
      foods
    );
    setShoppingList((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        foodId: matched?.id,
        name: trimmed,
        targetQuantity: qty,
        unitLabel: matched ? matched.unit : qty === 1 ? 'unidad' : 'unidades',
        category: matched?.category,
      },
    ]);
    setCustomItemName('');
    setCustomItemQty('1');
  };

  const handleLoadSuggestedList = () => {
    const available = foods.filter((f) => f.stock > 0).slice(0, 3);
    const items: ShoppingListItem[] = available.map((food) => ({
      id: `list-${food.id}`,
      foodId: food.id,
      name: food.name,
      targetQuantity: getUnitStep(food.unit),
      unitLabel: food.unit,
      category: food.category,
    }));
    setShoppingList(items);
  };

  // Payment handlers
  const handleAddCashAmount = (amount: number) => {
    setCheckoutError(null);
    setCashValue((prev) => roundMoney(prev + amount));
    setTapHistory((prev) => [...prev, amount]);
  };

  const handleUndoCashTap = () => {
    if (tapHistory.length === 0) return;
    const lastAmount = tapHistory[tapHistory.length - 1];
    setTapHistory((prev) => prev.slice(0, -1));
    setCashValue((prev) => Math.max(0, roundMoney(prev - lastAmount)));
  };

  const handleSetExactCash = () => {
    setCheckoutError(null);
    setCashValue(breakdown.finalTotal);
    setTapHistory([]);
  };

  const handleClearCash = () => {
    setCheckoutError(null);
    setCashValue(0);
    setTapHistory([]);
  };

  const handleManualCashChange = (value: number) => {
    setCheckoutError(null);
    setCashValue(value);
    setTapHistory([]);
  };

  const handleClearCartAndCash = () => {
    onClearCart();
    setCashValue(0);
    setTapHistory([]);
    setCheckoutError(null);
    setShowPaymentAlgorithm(false);
    setSelectedChangeGuess(null);
    setChangeFeedback(null);
    setShowChangeHelp(false);
    setShowChangeAlgorithm(false);
  };

  const finalizePurchase = () => {
    const tx = onCompletePurchase(cashValue);
    if (tx) {
      setLatestReceipt(tx);
      setCashValue(0);
      setTapHistory([]);
      setShowPaymentAlgorithm(false);
      setSelectedChangeGuess(null);
      setChangeFeedback(null);
      setShowChangeHelp(false);
      setShowChangeAlgorithm(false);
      setShoppingList([]);
      setListEntryMode('ask');
      setStep('list');
    }
  };

  const handleProceedFromPayment = () => {
    setCheckoutError(null);
    if (lines.length === 0) {
      setCheckoutError('Agrega al menos un alimento antes de pagar.');
      return;
    }
    if (!isCashSufficient) {
      setCheckoutError('Toca las monedas o billetes hasta completar el total a pagar.');
      return;
    }

    if (expectedChange === 0) {
      finalizePurchase();
    } else {
      setSelectedChangeGuess(null);
      setChangeFeedback(null);
      setShowChangeHelp(false);
      setStep('change');
    }
  };

  const handleSelectChangeGuess = (guess: number) => {
    setSelectedChangeGuess(guess);
    if (guess === expectedChange) {
      setChangeFeedback(
        `¡Muy bien! Tu vuelto es ${formatCurrency(expectedChange)}. Toca el botón verde para terminar.`
      );
    } else {
      setChangeFeedback(
        `Elegiste ${formatCurrency(guess)}. Resta ${formatCurrency(cashValue)} menos ${formatCurrency(breakdown.finalTotal)}.`
      );
    }
  };

  const stepAudioInstruction = useMemo(() => {
    if (step === 'list') {
      if (listEntryMode === 'ask') {
        return 'Paso 1. ¿Tienes una lista para comprar? Elige sí para anotar tu lista y ver si hay en la tienda. Elige no para ir directo a los pasillos.';
      }
      return 'Paso 1. Escribe o toca los alimentos de tu lista. Así revisas si están en la tienda.';
    }
    if (step === 'aisles') {
      return `Paso 2. Busca alimentos en los pasillos. Toca Agregar para ponerlos en tu canasta. Llevas ${formatCurrency(breakdown.finalTotal)}.`;
    }
    if (step === 'payment') {
      return `Paso 3. Tienes que pagar ${formatCurrency(breakdown.finalTotal)}. Toca las monedas y billetes hasta juntar ese dinero.`;
    }
    return `Paso 4. Pagaste con ${formatCurrency(cashValue)}. Tu compra cuesta ${formatCurrency(breakdown.finalTotal)}. Elige cuánto vuelto te deben dar.`;
  }, [step, listEntryMode, breakdown.finalTotal, cashValue]);

  const stepItems = [
    { id: 'list' as const, num: 1, label: '¿Tienes lista?', Icon: ClipboardList },
    { id: 'aisles' as const, num: 2, label: 'Pasillos', Icon: Store },
    { id: 'payment' as const, num: 3, label: 'Pagar', Icon: ShoppingBag },
    { id: 'change' as const, num: 4, label: 'Pedir vuelto', Icon: Coins },
  ];

  const isStepClickable = (targetId: CustomerStep) => {
    if (targetId === 'list' || targetId === 'aisles') return true;
    if (targetId === 'payment') return lines.length > 0;
    if (targetId === 'change') return lines.length > 0 && expectedChange > 0;
    return false;
  };

  return (
    <div className="space-y-6">
      {/* DUA 4-Step Progress Bar + Audio Narration Support */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <nav
            aria-label="Pasos para comprar en la tienda"
            className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:flex lg:flex-wrap lg:items-center"
          >
            {stepItems.map((item) => {
              const Icon = item.Icon;
              const isActive = step === item.id;
              const enabled = isStepClickable(item.id);

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!enabled}
                  onClick={() => enabled && setStep(item.id)}
                  className={`flex h-11 items-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'border-blue-700 bg-blue-700 text-white'
                      : enabled
                        ? 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                        : 'border-slate-100 bg-slate-50/50 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>
                    {item.num}. {item.label}
                  </span>
                </button>
              );
            })}
          </nav>

          {speechAvailable && (
            <button
              type="button"
              onClick={() => speakSpanish(stepAudioInstruction)}
              className="flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Volume2 className="h-4 w-4 text-blue-700" />
              Escuchar paso actual
            </button>
          )}
        </div>
      </div>

      {/* STEP 1: PREGUNTAR SI TIENE LISTA O PASAR DIRECTO A LOS PASILLOS */}
      {step === 'list' && listEntryMode === 'ask' && (
        <div className="mx-auto max-w-4xl space-y-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <p className="text-xs font-semibold text-blue-700">
                Paso 1 · Antes de comprar
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-slate-900 sm:text-3xl">
                ¿Tienes una lista para comprar?
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Elige una opción.
              </p>
            </div>

            {speechAvailable && (
              <button
                type="button"
                onClick={() =>
                  speakSpanish(
                    '¿Tienes una lista para comprar? Elige sí para anotar tu lista y ver si hay en la tienda. Elige no para ir directo a los pasillos.'
                  )
                }
                className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Volume2 className="h-4 w-4 text-blue-700" />
                Escuchar pregunta
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Option 1: Yes, enter list and check store availability */}
            <div className="flex flex-col justify-between rounded-xl border border-blue-200 bg-blue-50/35 p-6">
              <div>
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-blue-800">
                  <ClipboardList className="h-6 w-6" />
                </div>
                <h3 className="mt-4 font-display text-xl font-semibold text-slate-900">
                  Sí, tengo una lista
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Anota tus alimentos. Te mostramos si están en la tienda.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setListEntryMode('enter')}
                className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
              >
                Anotar y revisar mi lista
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            {/* Option 2: No, go straight to aisles */}
            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-6">
              <div>
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
                  <Store className="h-6 w-6" />
                </div>
                <h3 className="mt-4 font-display text-xl font-semibold text-slate-900">
                  No, ir directo a los pasillos
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Mira los pasillos de la tienda. Elige lo que quieras comprar.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setStep('aisles')}
                className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
              >
                Ir directo a los pasillos
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 1B: ANOTAR LISTA Y COMPROBAR SI ESTÁN LOS PRODUCTOS */}
      {step === 'list' && listEntryMode === 'enter' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left: Enter list items + quick tap store foods */}
          <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7">
            <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <button
                  type="button"
                  onClick={() => setListEntryMode('ask')}
                  className="mb-1.5 inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Volver a la pregunta
                </button>
                <h2 className="font-display text-xl font-semibold text-slate-900">
                  Anota tu lista
                </h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  Escribe un alimento para ver si hay en la tienda. También puedes tocar los alimentos de abajo.
                </p>
              </div>
              <button
                type="button"
                onClick={handleLoadSuggestedList}
                className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                Lista de ejemplo
              </button>
            </div>

            {/* Option A: Write item from student's list to check store availability */}
            <form
              onSubmit={handleAddCustomListItem}
              className="rounded-xl border border-blue-200 bg-blue-50/40 p-4"
            >
              <label
                htmlFor="custom-list-item"
                className="block text-sm font-semibold text-slate-900"
              >
                Escribe un alimento de tu lista:
              </label>
              <p className="mt-0.5 text-xs text-slate-600">
                Toca «Agregar y revisar» para ver si está en la tienda.
              </p>
              <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
                <input
                  id="custom-list-item"
                  type="text"
                  value={customItemName}
                  onChange={(e) => setCustomItemName(e.target.value)}
                  placeholder="Ej. Manzana, leche, pan, bebida..."
                  className="h-11 flex-1 rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                />
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={customItemQty}
                  onChange={(e) => setCustomItemQty(e.target.value)}
                  aria-label="Cuánto quieres"
                  className="h-11 w-24 rounded-lg border border-slate-300 bg-white px-3 text-center font-mono text-sm text-slate-900 tabular-nums focus:border-blue-700 focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-11 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
                >
                  Agregar y revisar
                </button>
              </div>
            </form>

            {/* Option B: Tap store foods directly */}
            <div>
              <p className="mb-3 text-xs font-semibold text-slate-600">
                O toca alimentos de la tienda para sumarlos a tu lista:
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {foods.map((food) => {
                  const inList = listByFoodId.get(food.id);
                  const { finalUnitPrice } = calculateUnitFinalPrice(food);
                  const isOut = food.stock <= 0;
                  return (
                    <div
                      key={food.id}
                      className={`flex items-center gap-2 rounded-xl border p-2.5 transition-colors ${
                        inList
                          ? 'border-blue-600 bg-blue-50/50'
                          : isOut
                            ? 'border-slate-200 bg-slate-50/70'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleFoodInList(food)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <FoodVisual
                          name={food.name}
                          category={food.category}
                          imageUrl={food.imageUrl}
                          compact
                          className="h-12 w-12 shrink-0 rounded-lg border border-slate-200"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {food.name}
                          </p>
                          <p className="mt-0.5 font-mono text-xs text-slate-600 tabular-nums">
                            {formatCurrency(finalUnitPrice)} / {food.unit}
                            {isOut ? ' · Se acabó' : ''}
                          </p>
                        </div>
                        <span className="font-mono text-xs font-semibold text-blue-700 shrink-0">
                          {inList
                            ? `${formatQuantity(inList.targetQuantity, food.unit)}`
                            : '+ Anotar'}
                        </span>
                      </button>

                      {speechAvailable && (
                        <button
                          type="button"
                          onClick={() =>
                            speakSpanish(
                              `${food.name}. Cuesta ${formatCurrency(finalUnitPrice)} por ${food.unit}. ${
                                isOut ? 'Se acabó en la tienda.' : 'Sí hay disponible.'
                              }`
                            )
                          }
                          title={`Escuchar ${food.name}`}
                          aria-label={`Escuchar ${food.name}`}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-blue-700"
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Right: Shopping List + Automatic Store Availability Check */}
          <aside className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5 lg:sticky lg:top-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  Revisión de tu lista
                </h3>
                <p className="text-xs text-slate-500">
                  {shoppingList.length}{' '}
                  {shoppingList.length === 1 ? 'producto anotado' : 'productos anotados'}
                </p>
              </div>
              {shoppingList.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShoppingList([])}
                  className="text-xs font-medium text-slate-500 hover:text-red-700"
                >
                  Limpiar lista
                </button>
              )}
            </div>

            {shoppingList.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                <p className="font-medium text-slate-800">
                  Disponibles:{' '}
                  <strong className="text-emerald-700">
                    {listAvailabilitySummary.availableCount} de {shoppingList.length}
                  </strong>
                  {listAvailabilitySummary.missingCount > 0 && (
                    <span className="text-amber-800">
                      {' '}
                      ({listAvailabilitySummary.missingCount} no hay)
                    </span>
                  )}
                </p>
                {speechAvailable && (
                  <button
                    type="button"
                    onClick={() => {
                      const summaryText = listAvailabilitySummary.details
                        .map((item) => {
                          if (item.status === 'ok') return `${item.entry.name}: sí hay en la tienda.`;
                          if (item.status === 'partial')
                            return `${item.entry.name}: queda poco en la tienda.`;
                          if (item.status === 'out')
                            return `${item.entry.name}: se acabó en la tienda.`;
                          return `${item.entry.name}: no está en esta tienda.`;
                        })
                        .join(' ');
                      speakSpanish(summaryText);
                    }}
                    className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline whitespace-nowrap"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    Escuchar revisión
                  </button>
                )}
              </div>
            )}

            {shoppingList.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 py-10 text-center px-4">
                <p className="text-sm font-medium text-slate-700">
                  Tu lista está vacía
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Escribe o toca un alimento a la izquierda. Así ves si hay en la tienda.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {listAvailabilitySummary.details.map(({ entry, matched, status }) => {
                  const stepDelta = entry.unitLabel === 'kg' ? 0.5 : 1;
                  return (
                    <li
                      key={entry.id}
                      className="flex items-start justify-between gap-3 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {entry.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          Quieres:{' '}
                          <span className="font-mono font-medium text-slate-700">
                            {entry.targetQuantity} {entry.unitLabel}
                          </span>
                        </p>
                        <p className="mt-1 flex items-center gap-1 text-xs font-medium">
                          {status === 'ok' && matched ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                              Sí hay ({formatQuantity(matched.stock, matched.unit)} · {matched.category})
                            </span>
                          ) : status === 'partial' && matched ? (
                            <span className="inline-flex items-center gap-1 text-amber-700">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                              Quedan solo {formatQuantity(matched.stock, matched.unit)}
                            </span>
                          ) : status === 'out' ? (
                            <span className="inline-flex items-center gap-1 text-red-700">
                              <XCircle className="h-3.5 w-3.5 shrink-0" />
                              Se acabó en la tienda
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-slate-600">
                              <XCircle className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                              No está en esta tienda
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 pt-0.5">
                        {speechAvailable && (
                          <button
                            type="button"
                            onClick={() => {
                              const availabilitySpeech =
                                status === 'ok' && matched
                                  ? `Sí hay en el pasillo ${matched.category}.`
                                  : status === 'partial' && matched
                                    ? `Quedan solo ${formatQuantity(matched.stock, matched.unit)}.`
                                    : status === 'out'
                                      ? 'Se acabó en la tienda.'
                                      : 'No está en esta tienda.';
                              speakSpanish(
                                `${entry.name}. Pediste ${entry.targetQuantity} ${entry.unitLabel}. ${availabilitySpeech}`
                              );
                            }}
                            title={`Escuchar ${entry.name}`}
                            aria-label={`Escuchar producto ${entry.name}`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-blue-700 hover:bg-blue-50"
                          >
                            <Volume2 className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleAdjustListQty(entry.id, -stepDelta)}
                          aria-label={`Disminuir ${entry.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdjustListQty(entry.id, stepDelta)}
                          aria-label={`Aumentar ${entry.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setShoppingList((prev) =>
                              prev.filter((i) => i.id !== entry.id)
                            )
                          }
                          aria-label={`Quitar ${entry.name} de la lista`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => setStep('aisles')}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
              >
                {shoppingList.length > 0
                  ? 'Ir a los pasillos a buscarlos'
                  : 'Ir directo a los pasillos'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* STEP 2: EXPLORAR PASILLOS Y ELEGIR CANTIDADES */}
      {step === 'aisles' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left: Aisle Selector + Products */}
          <section className="space-y-5 lg:col-span-8">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-display text-xl font-semibold text-slate-900">
                    Paso 2 · Pasillos de la tienda
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Elige un pasillo. Luego toca «Agregar» en los alimentos que quieres.
                  </p>
                </div>
                <div className="relative w-full sm:w-60">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar alimento..."
                    className="h-11 w-full rounded-lg border border-slate-200 bg-slate-50/60 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Large Visual Aisle Tabs */}
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className={`h-10 rounded-lg border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === 'all'
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Todos los pasillos ({foods.length})
                </button>
                {FOOD_CATEGORIES.map((category, idx) => {
                  const count = foods.filter((f) => f.category === category).length;
                  if (count === 0) return null;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setCategoryFilter(category)}
                      className={`h-10 rounded-lg border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        categoryFilter === category
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Pasillo {idx + 1} · {category} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredFoods.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-white py-14 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No hay alimentos en este pasillo con esa búsqueda.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                {filteredFoods.map((item) => {
                  const inCartQty = cartQuantityMap.get(item.id) ?? 0;
                  const remainingStock = Math.max(0, item.stock - inCartQty);
                  const status = getStockStatus(item);
                  const stepQty = getUnitStep(item.unit);
                  const { finalUnitPrice } = calculateUnitFinalPrice(item);
                  const listMatch = listByFoodId.get(item.id);

                  return (
                    <article
                      key={item.id}
                      className={`group flex flex-col overflow-hidden rounded-xl border bg-white transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-sm ${
                        listMatch ? 'border-blue-300' : 'border-slate-200'
                      }`}
                    >
                      <FoodVisual
                        name={item.name}
                        category={item.category}
                        imageUrl={item.imageUrl}
                        className="aspect-[4/3] w-full border-b border-slate-100"
                      />

                      <div className="flex flex-1 flex-col justify-between p-4">
                        <div>
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                            <span className="truncate">{item.category}</span>
                            <div className="flex items-center gap-2 shrink-0">
                              {item.discountPercent > 0 && (
                                <span className="font-mono font-semibold text-emerald-700">
                                  -{item.discountPercent}% oferta
                                </span>
                              )}
                              {speechAvailable && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    speakSpanish(
                                      `${item.name}. Cuesta ${formatCurrency(finalUnitPrice)} por ${item.unit}.`
                                    )
                                  }
                                  aria-label={`Escuchar precio de ${item.name}`}
                                  className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-blue-700"
                                >
                                  <Volume2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </div>

                          <h3 className="mt-1 font-display text-lg font-semibold text-slate-900 line-clamp-1">
                            {item.name}
                          </h3>

                          {listMatch && (
                            <p className="mt-1 text-xs font-medium text-blue-700">
                              En tu lista: pediste {formatQuantity(listMatch.targetQuantity, item.unit)}
                              {inCartQty >= listMatch.targetQuantity ? ' (Listo)' : ''}
                            </p>
                          )}

                          <div className="mt-2 flex items-baseline gap-2 font-mono tabular-nums">
                            <span className="text-xl font-semibold text-slate-900">
                              {formatCurrency(finalUnitPrice)}
                            </span>
                            <span className="text-xs text-slate-500">por {item.unit}</span>
                            {item.discountPercent > 0 && (
                              <span className="text-xs text-slate-400 line-through">
                                {formatCurrency(item.unitPrice)}
                              </span>
                            )}
                          </div>

                          <p className="mt-1.5 text-xs text-slate-600">
                            {item.taxPercent === 0 ? 'Sin IVA' : `Incluye IVA ${item.taxPercent}%`}
                            <span aria-hidden="true"> · </span>
                            {status.code === 'out' ? (
                              <span className="inline-flex items-center gap-1 font-medium text-red-700">
                                <XCircle className="h-3.5 w-3.5" />
                                Se acabó
                              </span>
                            ) : status.code === 'low' ? (
                              <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Quedan {formatQuantity(remainingStock, item.unit)}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-slate-600">
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                                Hay {formatQuantity(remainingStock, item.unit)}
                              </span>
                            )}
                          </p>
                        </div>

                        <div className="mt-4 border-t border-slate-100 pt-3">
                          {inCartQty === 0 ? (
                            <button
                              type="button"
                              onClick={() => onAddToCart(item.id, stepQty)}
                              disabled={item.stock <= 0}
                              className="h-11 w-full rounded-lg bg-blue-700 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap"
                            >
                              {item.stock <= 0
                                ? 'Se acabó'
                                : `Agregar (${formatQuantity(stepQty, item.unit)})`}
                            </button>
                          ) : (
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => onAddToCart(item.id, -stepQty)}
                                aria-label={`Quitar ${item.name}`}
                                className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100"
                              >
                                <Minus className="h-4 w-4" />
                              </button>
                              <span className="font-mono text-sm font-semibold text-blue-800 tabular-nums">
                                {formatQuantity(inCartQty, item.unit)}
                              </span>
                              <button
                                type="button"
                                onClick={() => onAddToCart(item.id, stepQty)}
                                disabled={inCartQty + stepQty > item.stock}
                                aria-label={`Agregar más ${item.name}`}
                                className="flex h-11 w-11 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-800 transition-colors hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <Plus className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right: Checklist + Basket Summary + Next Step CTA */}
          <aside className="space-y-5 lg:col-span-4 lg:sticky lg:top-6">
            {shoppingList.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Tu lista de compras
                  </h3>
                  <div className="flex items-center gap-2">
                    {speechAvailable && (
                      <button
                        type="button"
                        onClick={() => {
                          const listSpeech = listAvailabilitySummary.details
                            .map(({ entry, matched, status }) => {
                              const inCartQty = matched
                                ? cartQuantityMap.get(matched.id) ?? 0
                                : 0;
                              const isDone = matched
                                ? inCartQty >= entry.targetQuantity
                                : false;
                              if (isDone) return `${entry.name}: listo en tu canasta.`;
                              if (status === 'out') return `${entry.name}: se acabó.`;
                              if (status === 'not-found') return `${entry.name}: no está en la tienda.`;
                              return `${entry.name}: ${entry.targetQuantity} ${entry.unitLabel}.`;
                            })
                            .join(' ');
                          speakSpanish(`Tu lista de compras. ${listSpeech}`);
                        }}
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-blue-700 hover:bg-slate-100 whitespace-nowrap"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        Escuchar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setListEntryMode('enter');
                        setStep('list');
                      }}
                      className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
                    >
                      Editar lista
                    </button>
                  </div>
                </div>
                <ul className="mt-3 space-y-2.5 text-sm">
                  {listAvailabilitySummary.details.map(({ entry, matched, status }) => {
                    const inCartQty = matched
                      ? cartQuantityMap.get(matched.id) ?? 0
                      : 0;
                    const isDone = matched
                      ? inCartQty >= entry.targetQuantity
                      : false;

                    return (
                      <li
                        key={entry.id}
                        className="flex items-center justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (matched?.category) {
                              setCategoryFilter(matched.category);
                            } else if (entry.category) {
                              setCategoryFilter(entry.category);
                            }
                          }}
                          className={`flex min-w-0 flex-1 items-center gap-2 text-left text-xs ${
                            isDone
                              ? 'text-emerald-800 line-through'
                              : status === 'not-found' || status === 'out'
                                ? 'text-slate-400'
                                : 'text-slate-800 hover:text-blue-700'
                          }`}
                        >
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded border shrink-0 ${
                              isDone
                                ? 'border-emerald-600 bg-emerald-600 text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {isDone && <Check className="h-3.5 w-3.5" />}
                          </span>
                          <span className="truncate">
                            {entry.name} ({entry.targetQuantity} {entry.unitLabel})
                            {status === 'not-found'
                              ? ' · No está'
                              : status === 'out'
                                ? ' · Se acabó'
                                : ''}
                          </span>
                        </button>

                        {speechAvailable && (
                          <button
                            type="button"
                            onClick={() => {
                              const stateText = isDone
                                ? 'Ya lo pusiste en tu canasta.'
                                : status === 'out'
                                  ? 'Se acabó en la tienda.'
                                  : status === 'not-found'
                                    ? 'No está en esta tienda.'
                                    : matched
                                      ? `Búscalo en el pasillo ${matched.category}.`
                                      : '';
                              speakSpanish(
                                `${entry.name}. Pediste ${entry.targetQuantity} ${entry.unitLabel}. ${stateText}`
                              );
                            }}
                            title={`Escuchar ${entry.name}`}
                            aria-label={`Escuchar ${entry.name} de tu lista`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-blue-700 hover:bg-blue-50"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="h-5 w-5 text-blue-700" />
                  <h3 className="font-display text-lg font-semibold text-slate-900">
                    Tu canasta
                  </h3>
                </div>
                {lines.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearCartAndCash}
                    className="text-xs font-medium text-slate-500 hover:text-red-700"
                  >
                    Vaciar
                  </button>
                )}
              </div>

              {lines.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  Tu canasta está vacía. Toca «Agregar» en un alimento.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  <ul className="max-h-52 divide-y divide-slate-100 overflow-y-auto pr-1 text-sm">
                    {lines.map((line) => (
                      <li
                        key={line.foodId}
                        className="flex items-center justify-between gap-2 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900">
                            {line.name}
                          </p>
                          <p className="font-mono text-xs text-slate-500 tabular-nums">
                            {formatQuantity(line.quantity, line.unit)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                            {formatCurrency(line.lineTotal)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onRemoveFromCart(line.foodId)}
                            aria-label={`Quitar ${line.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>

                  <div className="flex items-baseline justify-between border-t border-slate-200 pt-3">
                    <span className="text-sm font-semibold text-slate-900">
                      Total estimado
                    </span>
                    <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                      {formatCurrency(breakdown.finalTotal)}
                    </span>
                  </div>
                </div>
              )}

              <div className="mt-4 space-y-2.5">
                <button
                  type="button"
                  disabled={lines.length === 0}
                  onClick={() => {
                    setCheckoutError(null);
                    setStep('payment');
                  }}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap"
                >
                  Ir a pagar en caja
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setStep('list')}
                  className="flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Volver a mi lista
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* STEP 3: ENTREGAR EL DINERO CORRESPONDIENTE */}
      {step === 'payment' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left: Clear Itemized Breakdown & Store Discount */}
          <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-slate-900">
                  Paso 3 · Tu cuenta en caja
                </h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  Comprador: {studentName || 'Participante'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStep('aisles')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Volver a pasillos
              </button>
            </div>

            {lines.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm text-slate-600">Tu canasta está vacía.</p>
                <button
                  type="button"
                  onClick={() => setStep('aisles')}
                  className="mt-3 h-10 rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white"
                >
                  Ir a los pasillos
                </button>
              </div>
            ) : (
              <>
                <ul className="divide-y divide-slate-100 text-sm">
                  {lines.map((line) => (
                    <li
                      key={line.foodId}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <div>
                        <p className="font-medium text-slate-900">{line.name}</p>
                        <p className="font-mono text-xs text-slate-500 tabular-nums">
                          {formatQuantity(line.quantity, line.unit)} ×{' '}
                          {formatCurrency(line.unitPrice)}
                          {line.discountPercent > 0 && ` · -${line.discountPercent}%`}
                          {line.taxPercent > 0 && ` · IVA ${line.taxPercent}%`}
                        </p>
                      </div>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(line.lineTotal)}
                      </span>
                    </li>
                  ))}
                </ul>

                {/* Store-wide Discount Selector */}
                <div className="border-t border-slate-200 pt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-700">
                      Descuento extra de la tienda
                    </span>
                    <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                      {storeDiscountPercent}%
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-5 gap-1.5">
                    {STORE_DISCOUNT_OPTIONS.map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => onSetStoreDiscount(pct)}
                        className={`h-9 rounded-md font-mono text-xs font-medium transition-colors ${
                          storeDiscountPercent === pct
                            ? 'bg-blue-700 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>

                {/* Step-by-Step Math */}
                <div className="space-y-1.5 border-t border-slate-200 pt-4 font-mono text-xs tabular-nums">
                  <div className="flex justify-between text-slate-600">
                    <span>1. Precio de alimentos</span>
                    <span>{formatCurrency(breakdown.grossSubtotal)}</span>
                  </div>
                  {breakdown.productDiscountsTotal > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>2. Ofertas de productos</span>
                      <span>-{formatCurrency(breakdown.productDiscountsTotal)}</span>
                    </div>
                  )}
                  {breakdown.storeDiscountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Descuento tienda ({breakdown.storeDiscountPercent}%)</span>
                      <span>-{formatCurrency(breakdown.storeDiscountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-slate-100 pt-1.5 font-medium text-slate-800">
                    <span>Total sin IVA</span>
                    <span>{formatCurrency(breakdown.taxableSubtotal)}</span>
                  </div>
                  {breakdown.taxLines.map((taxLine) => (
                    <div key={taxLine.rate} className="flex justify-between text-slate-600">
                      <span>
                        {taxLine.rate === 0
                          ? `Sin IVA (sobre ${formatCurrency(taxLine.taxableBase)})`
                          : `Más IVA ${taxLine.rate}%`}
                      </span>
                      <span>+{formatCurrency(taxLine.taxAmount)}</span>
                    </div>
                  ))}

                  <div className="flex items-baseline justify-between border-t border-slate-200 pt-3">
                    <span className="font-sans text-base font-semibold text-slate-900">
                      Total a pagar
                    </span>
                    <span className="text-3xl font-bold text-slate-900">
                      {formatCurrency(breakdown.finalTotal)}
                    </span>
                  </div>
                </div>
              </>
            )}
          </section>

          {/* Right: Interactive Chilean Cash Delivery + Optional Pictorial Algorithm */}
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <ChileanCashSelector
              totalDue={breakdown.finalTotal}
              cashValue={cashValue}
              tapHistory={tapHistory}
              onAddAmount={handleAddCashAmount}
              onUndoLast={handleUndoCashTap}
              onSetExact={handleSetExactCash}
              onClearCash={handleClearCash}
              onManualChange={handleManualCashChange}
            />

            {lines.length > 0 && (
              <div className="border-t border-slate-200 pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-700">
                      ¿Quieres sumar o restar en columnas?
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Te muestra la cuenta paso a paso con monedas y billetes.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPaymentAlgorithm((prev) => !prev)}
                    className={`inline-flex h-10 items-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      showPaymentAlgorithm
                        ? 'border-blue-700 bg-blue-700 text-white'
                        : 'border-blue-200 bg-blue-50 text-blue-900 hover:bg-blue-100'
                    }`}
                  >
                    <Calculator className="h-4 w-4" />
                    {showPaymentAlgorithm
                      ? 'Ocultar columnas'
                      : 'Sumar y restar en columnas'}
                  </button>
                </div>

                {showPaymentAlgorithm && (
                  <StorePictorialAlgorithm
                    lines={lines}
                    totalDue={breakdown.finalTotal}
                    taxableSubtotal={breakdown.taxableSubtotal}
                    totalTax={breakdown.totalTax}
                    cashValue={cashValue}
                    defaultTask={
                      isCashSufficient && expectedChange > 0 && lines.length < 2
                        ? 'change'
                        : 'sum'
                    }
                  />
                )}
              </div>
            )}

            {checkoutError && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {checkoutError}
              </p>
            )}

            <button
              type="button"
              onClick={handleProceedFromPayment}
              disabled={!isCashSufficient}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap"
            >
              {expectedChange === 0 && isCashSufficient ? (
                <span>Confirmar pago exacto y ver boleta</span>
              ) : (
                <>
                  <span>Entregar dinero y pedir vuelto</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </section>
        </div>
      )}

      {/* STEP 4: SOLICITAR EL VUELTO CUANDO EL PAGO NO ES EXACTO */}
      {step === 'change' && (
        <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-slate-900">
                Paso 4 · Pide tu vuelto
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Pagaste más que el total. Elige cuánto vuelto te deben dar.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep('payment')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Cambiar mi pago
            </button>
          </div>

          {/* Side-by-Side Payment Comparison */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-medium text-slate-500">Total de tu compra</p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {formatCurrency(breakdown.finalTotal)}
              </p>
            </div>
            <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4">
              <p className="text-xs font-medium text-blue-800">Dinero que entregaste</p>
              <p className="mt-1 font-mono text-2xl font-bold text-blue-900 tabular-nums">
                {formatCurrency(cashValue)}
              </p>
            </div>
          </div>

          {/* Interactive Change Calculation Question */}
          <div className="space-y-4 rounded-xl border border-slate-200 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-base font-semibold text-slate-900">
                ¿Cuánto vuelto te tienen que dar?
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {speechAvailable && (
                  <button
                    type="button"
                    onClick={() =>
                      speakSpanish(
                        `Pagaste con ${formatCurrency(cashValue)}. Tu compra cuesta ${formatCurrency(
                          breakdown.finalTotal
                        )}. ¿Cuánto vuelto te tienen que dar?`
                      )
                    }
                    className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <Volume2 className="h-4 w-4 text-blue-700" />
                    Escuchar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowChangeAlgorithm((prev) => !prev)}
                  className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    showChangeAlgorithm
                      ? 'border-blue-700 bg-blue-700 text-white'
                      : 'border-blue-200 bg-blue-50 text-blue-900 hover:bg-blue-100'
                  }`}
                >
                  <Calculator className="h-4 w-4" />
                  {showChangeAlgorithm
                    ? 'Ocultar columnas'
                    : 'Calcular en columnas'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowChangeHelp((prev) => !prev)}
                  className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <HelpCircle className="h-4 w-4" />
                  {showChangeHelp ? 'Ocultar ayuda' : 'Ver ayuda'}
                </button>
              </div>
            </div>

            {showChangeAlgorithm && (
              <StorePictorialAlgorithm
                lines={lines}
                totalDue={breakdown.finalTotal}
                taxableSubtotal={breakdown.taxableSubtotal}
                totalTax={breakdown.totalTax}
                cashValue={cashValue}
                defaultTask="change"
                onChangeSolved={(solved) => handleSelectChangeGuess(solved)}
              />
            )}

            {showChangeHelp && (
              <div className="rounded-lg bg-slate-50 p-3.5 font-mono text-sm text-slate-800 tabular-nums">
                <span className="font-sans text-xs font-semibold text-slate-600 block mb-1">
                  Resta lo que entregaste menos el total:
                </span>
                {formatCurrency(cashValue)} − {formatCurrency(breakdown.finalTotal)} ={' '}
                <strong className="text-emerald-700">
                  {formatCurrency(expectedChange)}
                </strong>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {changeOptions.map((option) => {
                const isSelected = selectedChangeGuess === option;
                const isCorrect = option === expectedChange;

                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleSelectChangeGuess(option)}
                    className={`h-14 rounded-xl border font-mono text-lg font-bold tabular-nums transition-colors ${
                      isSelected && isCorrect
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                        : isSelected && !isCorrect
                          ? 'border-amber-500 bg-amber-50 text-amber-900'
                          : 'border-slate-200 bg-white text-slate-900 hover:border-blue-500 hover:bg-blue-50/40'
                    }`}
                  >
                    {formatCurrency(option)}
                  </button>
                );
              })}
            </div>

            {changeFeedback && (
              <p
                className={`rounded-lg px-4 py-3 text-sm font-medium ${
                  selectedChangeGuess === expectedChange
                    ? 'bg-emerald-50 text-emerald-900'
                    : 'bg-amber-50 text-amber-900'
                }`}
              >
                {changeFeedback}
              </p>
            )}
          </div>

          {/* Visual Change Coins & Banknotes Breakdown (shown once verified or help enabled) */}
          {(selectedChangeGuess === expectedChange || showChangeHelp) &&
            changeCurrencyPieces.length > 0 && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-5 space-y-3">
                <p className="text-sm font-semibold text-emerald-900">
                  Vuelto que recibirás ({formatCurrency(expectedChange)}):
                </p>
                <div className="flex flex-wrap gap-3">
                  {changeCurrencyPieces.map((piece, idx) => (
                    <div
                      key={`${piece.id}-${idx}`}
                      className="flex flex-col items-center rounded-lg border border-emerald-200 bg-white p-2.5"
                    >
                      <img
                        src={piece.imageSrc}
                        alt={piece.name}
                        className={
                          piece.kind === 'bill'
                            ? 'h-10 w-20 rounded object-cover object-left'
                            : 'h-10 w-10 object-contain'
                        }
                      />
                      <span className="mt-1 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(piece.value)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

          {/* Request Change & Finish */}
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={finalizePurchase}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap"
            >
              <Coins className="h-4 w-4" />
              Pedir vuelto de {formatCurrency(expectedChange)} y ver boleta
            </button>
          </div>
        </div>
      )}

      {/* Receipt Modal after Completed Purchase */}
      {latestReceipt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="receipt-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-2.5">
                <ReceiptText className="h-5 w-5 text-emerald-700" />
                <div>
                  <h3
                    id="receipt-title"
                    className="font-display text-lg font-semibold text-slate-900"
                  >
                    Boleta {latestReceipt.receiptNumber}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Compra lista · Alimentos actualizados
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLatestReceipt(null)}
                aria-label="Cerrar boleta"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 font-mono text-xs tabular-nums">
              <div className="flex justify-between text-slate-500">
                <span>Comprador</span>
                <span className="font-sans font-medium text-slate-900">
                  {latestReceipt.studentName}
                </span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Fecha</span>
                <span>{new Date(latestReceipt.timestamp).toLocaleString('es-CL')}</span>
              </div>

              <div className="space-y-2 border-y border-dashed border-slate-300 py-3">
                {latestReceipt.lines.map((line) => (
                  <div key={line.foodId} className="flex justify-between gap-2">
                    <span className="font-sans text-slate-800">
                      {line.name}{' '}
                      <span className="font-mono text-slate-500">
                        ({formatQuantity(line.quantity, line.unit)})
                      </span>
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(line.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1 text-slate-600">
                <div className="flex justify-between">
                  <span>Precio de alimentos</span>
                  <span>{formatCurrency(latestReceipt.grossSubtotal)}</span>
                </div>
                {latestReceipt.productDiscountsTotal + latestReceipt.storeDiscountAmount >
                  0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Descuentos</span>
                    <span>
                      -
                      {formatCurrency(
                        latestReceipt.productDiscountsTotal +
                          latestReceipt.storeDiscountAmount
                      )}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>IVA</span>
                  <span>+{formatCurrency(latestReceipt.totalTax)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-semibold text-slate-900">
                  <span>Total pagado</span>
                  <span>{formatCurrency(latestReceipt.finalTotal)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Dinero entregado</span>
                  <span>{formatCurrency(latestReceipt.cashReceived)}</span>
                </div>
                <div className="flex justify-between text-sm font-semibold text-emerald-700">
                  <span>Vuelto recibido</span>
                  <span>{formatCurrency(latestReceipt.changeDue)}</span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Printer className="h-4 w-4" />
                Imprimir
              </button>
              <button
                type="button"
                onClick={() => setLatestReceipt(null)}
                className="h-11 flex-1 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap"
              >
                Nueva compra
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Eye,
  Gauge,
  History,
  RotateCcw,
  ShoppingCart,
  Store,
  Type,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ClassroomGuideModal } from './components/ClassroomGuideModal';
import { CustomerWorkspace } from './components/CustomerWorkspace';
import { MoneyPracticeWorkspace } from './components/MoneyPracticeWorkspace';
import { TransactionHistory } from './components/TransactionHistory';
import { VendorWorkspace } from './components/VendorWorkspace';
import { INITIAL_FOODS } from './data/initialFoods';
import {
  ActiveSection,
  AppTab,
  CartItem,
  FoodItem,
  RoleMode,
  SaleTransaction,
} from './types/store';
import {
  calculateCartBreakdown,
  roundMoney,
  roundQuantity,
} from './utils/pricing';
import {
  isSpeechSupported,
  setSpeechPace,
  speakSpanish,
  stopSpeaking,
} from './utils/speech';

const STORAGE_KEY = 'mercado_aula_clp_v4';
const DUA_STORAGE_KEY = 'mercado_aula_dua_v1';

interface DuaPreferences {
  largeText: boolean;
  slowSpeech: boolean;
  highContrast: boolean;
  calmMotion: boolean;
}

function loadDuaPreferences(): DuaPreferences {
  try {
    const raw = localStorage.getItem(DUA_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DuaPreferences>;
      return {
        largeText: Boolean(parsed.largeText),
        slowSpeech: Boolean(parsed.slowSpeech),
        highContrast: Boolean(parsed.highContrast),
        calmMotion: Boolean(parsed.calmMotion),
      };
    }
  } catch {
    // Ignore storage errors
  }
  return {
    largeText: false,
    slowSpeech: false,
    highContrast: false,
    calmMotion: false,
  };
}

interface PersistedState {
  foods: FoodItem[];
  cart: CartItem[];
  transactions: SaleTransaction[];
  roleMode: RoleMode;
  studentName: string;
  storeDiscountPercent: number;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        foods:
          Array.isArray(parsed.foods) && parsed.foods.length > 0
            ? parsed.foods
            : INITIAL_FOODS,
        cart: Array.isArray(parsed.cart) ? parsed.cart : [],
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
        roleMode: parsed.roleMode === 'customer' ? 'customer' : 'vendor',
        studentName:
          typeof parsed.studentName === 'string' ? parsed.studentName : 'Estudiante 1',
        storeDiscountPercent:
          typeof parsed.storeDiscountPercent === 'number'
            ? parsed.storeDiscountPercent
            : 0,
      };
    }
  } catch {
    // Fallback to defaults if localStorage is unavailable or corrupted
  }
  return {
    foods: INITIAL_FOODS,
    cart: [],
    transactions: [],
    roleMode: 'vendor',
    studentName: 'Estudiante 1',
    storeDiscountPercent: 0,
  };
}

export default function App() {
  const [initial] = useState<PersistedState>(() => loadInitialState());
  const [foods, setFoods] = useState<FoodItem[]>(initial.foods);
  const [cart, setCart] = useState<CartItem[]>(initial.cart);
  const [transactions, setTransactions] = useState<SaleTransaction[]>(initial.transactions);
  const [activeTab, setActiveTab] = useState<AppTab>('menu');
  const [roleMode, setRoleMode] = useState<RoleMode>(initial.roleMode);
  const [activeSection, setActiveSection] = useState<ActiveSection>('workspace');
  const [studentName, setStudentName] = useState<string>(initial.studentName);
  const [storeDiscountPercent, setStoreDiscountPercent] = useState<number>(
    initial.storeDiscountPercent
  );
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [duaPrefs, setDuaPrefs] = useState<DuaPreferences>(() => loadDuaPreferences());
  const speechAvailable = isSpeechSupported();

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dua-large-text', duaPrefs.largeText);
    root.classList.toggle('dua-high-contrast', duaPrefs.highContrast);
    root.classList.toggle('dua-reduced-motion', duaPrefs.calmMotion);
    setSpeechPace(duaPrefs.slowSpeech ? 'slow' : 'normal');
    try {
      localStorage.setItem(DUA_STORAGE_KEY, JSON.stringify(duaPrefs));
    } catch {
      // Ignore storage errors
    }
  }, [duaPrefs]);

  useEffect(() => {
    try {
      const stateToSave: PersistedState = {
        foods,
        cart,
        transactions,
        roleMode,
        studentName,
        storeDiscountPercent,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stateToSave));
    } catch {
      // Ignore storage quota errors
    }
  }, [foods, cart, transactions, roleMode, studentName, storeDiscountPercent]);

  const handleAddFood = (newFood: Omit<FoodItem, 'id' | 'sku' | 'updatedAt'>) => {
    const nextNum = foods.length + 1;
    const sku = `ALM-${String(nextNum).padStart(3, '0')}`;
    const created: FoodItem = {
      ...newFood,
      id: `food-${Date.now()}`,
      sku,
      updatedAt: new Date().toISOString(),
    };
    setFoods((prev) => [created, ...prev]);
  };

  const handleUpdateFood = (id: string, updates: Partial<FoodItem>) => {
    setFoods((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, ...updates, updatedAt: new Date().toISOString() }
          : item
      )
    );
  };

  const handleDeleteFood = (id: string) => {
    setFoods((prev) => prev.filter((item) => item.id !== id));
    setCart((prev) => prev.filter((entry) => entry.foodId !== id));
  };

  const handleAdjustStock = (id: string, delta: number) => {
    setFoods((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextStock = Math.max(0, roundQuantity(item.stock + delta));
        return {
          ...item,
          stock: nextStock,
          updatedAt: new Date().toISOString(),
        };
      })
    );
  };

  const handleAddToCart = (foodId: string, delta: number) => {
    const targetFood = foods.find((f) => f.id === foodId);
    if (!targetFood) return;

    setCart((prev) => {
      const existing = prev.find((entry) => entry.foodId === foodId);
      const currentQty = existing ? existing.quantity : 0;
      const nextQty = roundQuantity(Math.min(targetFood.stock, currentQty + delta));

      if (nextQty <= 0) {
        return prev.filter((entry) => entry.foodId !== foodId);
      }
      if (existing) {
        return prev.map((entry) =>
          entry.foodId === foodId ? { ...entry, quantity: nextQty } : entry
        );
      }
      return [...prev, { foodId, quantity: nextQty }];
    });
  };

  const handleRemoveFromCart = (foodId: string) => {
    setCart((prev) => prev.filter((entry) => entry.foodId !== foodId));
  };

  const handleClearCart = () => {
    setCart([]);
    setStoreDiscountPercent(0);
  };

  const handleCompletePurchase = (cashReceived: number): SaleTransaction | null => {
    const { breakdown, lines } = calculateCartBreakdown(
      cart,
      foods,
      storeDiscountPercent
    );
    if (lines.length === 0 || cashReceived < breakdown.finalTotal) {
      return null;
    }

    const purchasedMap = new Map(lines.map((line) => [line.foodId, line.quantity]));

    setFoods((prev) =>
      prev.map((item) => {
        const soldQty = purchasedMap.get(item.id);
        if (!soldQty) return item;
        return {
          ...item,
          stock: Math.max(0, roundQuantity(item.stock - soldQty)),
          updatedAt: new Date().toISOString(),
        };
      })
    );

    const receiptNum = `BOL-${String(transactions.length + 101).padStart(4, '0')}`;
    const transaction: SaleTransaction = {
      id: `tx-${Date.now()}`,
      receiptNumber: receiptNum,
      timestamp: new Date().toISOString(),
      studentName: studentName.trim() || 'Participante',
      lines,
      grossSubtotal: breakdown.grossSubtotal,
      productDiscountsTotal: breakdown.productDiscountsTotal,
      storeDiscountPercent: breakdown.storeDiscountPercent,
      storeDiscountAmount: breakdown.storeDiscountAmount,
      taxableSubtotal: breakdown.taxableSubtotal,
      totalTax: breakdown.totalTax,
      finalTotal: breakdown.finalTotal,
      cashReceived: roundMoney(cashReceived),
      changeDue: roundMoney(cashReceived - breakdown.finalTotal),
    };

    setTransactions((prev) => [transaction, ...prev]);
    setCart([]);
    setStoreDiscountPercent(0);
    return transaction;
  };

  const handleResetDemo = () => {
    setFoods(INITIAL_FOODS);
    setCart([]);
    setTransactions([]);
    setStoreDiscountPercent(0);
    setConfirmReset(false);
  };

  const openStoreTab = (nextRole?: RoleMode) => {
    if (nextRole) {
      setRoleMode(nextRole);
    }
    setActiveTab('store');
    setActiveSection('workspace');
  };

  const openPracticeTab = () => {
    setActiveTab('practice');
  };

  const cartItemsCount = cart.length;

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-8 px-4 py-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single-element Wordmark */}
          <a
            href="#inicio"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('menu');
            }}
            className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Mercado Aula
          </a>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => setActiveTab('menu')}
              className={`transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:text-slate-900 hover:underline ${
                activeTab === 'menu' ? 'text-slate-900 underline' : ''
              }`}
            >
              Menú principal
            </button>
            <button
              type="button"
              onClick={() => openStoreTab()}
              className={`transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:text-slate-900 hover:underline ${
                activeTab === 'store' ? 'text-slate-900 underline' : ''
              }`}
            >
              Tienda
            </button>
            <button
              type="button"
              onClick={openPracticeTab}
              className={`transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:text-slate-900 hover:underline ${
                activeTab === 'practice' ? 'text-slate-900 underline' : ''
              }`}
            >
              Ejercicios con dinero
            </button>
            <button
              type="button"
              onClick={() => setIsGuideOpen(true)}
              className="transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:text-slate-900 hover:underline"
            >
              Guía
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmReset((prev) => !prev)}
              className="flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reiniciar datos
            </button>
          </div>
        </div>
      </header>

      {/* DUA 3.0 Universal Accessibility & Comfort Strip */}
      <div className="border-b border-slate-200 bg-slate-50/90">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-600 mr-1 whitespace-nowrap shrink-0">
              Tus apoyos (DUA):
            </span>
            <button
              type="button"
              aria-pressed={duaPrefs.largeText}
              onClick={() =>
                setDuaPrefs((prev) => ({ ...prev, largeText: !prev.largeText }))
              }
              className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                duaPrefs.largeText
                  ? 'border-blue-700 bg-blue-700 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Type className="h-3.5 w-3.5" />
              Texto grande
            </button>

            {speechAvailable && (
              <button
                type="button"
                aria-pressed={duaPrefs.slowSpeech}
                onClick={() => {
                  const nextSlow = !duaPrefs.slowSpeech;
                  setSpeechPace(nextSlow ? 'slow' : 'normal');
                  setDuaPrefs((prev) => ({ ...prev, slowSpeech: nextSlow }));
                  speakSpanish(
                    nextSlow
                      ? 'Voz lenta activada. Ahora leeré más despacio.'
                      : 'Voz normal activada.'
                  );
                }}
                className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  duaPrefs.slowSpeech
                    ? 'border-blue-700 bg-blue-700 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Gauge className="h-3.5 w-3.5" />
                {duaPrefs.slowSpeech ? 'Voz lenta activa' : 'Voz lenta'}
              </button>
            )}

            <button
              type="button"
              aria-pressed={duaPrefs.highContrast}
              onClick={() =>
                setDuaPrefs((prev) => ({ ...prev, highContrast: !prev.highContrast }))
              }
              className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                duaPrefs.highContrast
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Más contraste
            </button>

            <button
              type="button"
              aria-pressed={duaPrefs.calmMotion}
              onClick={() =>
                setDuaPrefs((prev) => ({ ...prev, calmMotion: !prev.calmMotion }))
              }
              className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                duaPrefs.calmMotion
                  ? 'border-emerald-700 bg-emerald-700 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              Sin animaciones
            </button>
          </div>

          <div className="flex items-center gap-2">
            {speechAvailable && (
              <button
                type="button"
                onClick={stopSpeaking}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                <VolumeX className="h-3.5 w-3.5 text-slate-600" />
                Parar voz
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsGuideOpen(true)}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 md:hidden whitespace-nowrap shrink-0"
            >
              Ver guía
            </button>
          </div>
        </div>
      </div>

      {/* Inline Reset Confirmation Strip */}
      {confirmReset && (
        <div className="border-b border-amber-200 bg-amber-50">
          <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm sm:px-6 lg:px-8">
            <p className="font-medium text-amber-900">
              ¿Quieres borrar las boletas y volver a los alimentos del inicio?
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetDemo}
                className="rounded-lg bg-amber-800 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-amber-900 whitespace-nowrap shrink-0"
              >
                Sí, restaurar datos
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Workspace Toolbar when inside Tienda or Ejercicios */}
      {activeTab !== 'menu' && (
        <section className="border-b border-slate-200 bg-white/80">
          <div className="mx-auto flex max-w-[1320px] flex-col gap-4 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('menu')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Menú principal
                </button>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                {/* Main Two-Tab Switcher */}
                <div
                  role="tablist"
                  aria-label="Secciones principales"
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'store'}
                    onClick={() => openStoreTab()}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      activeTab === 'store'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Pestaña 1 · Tienda
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'practice'}
                    onClick={openPracticeTab}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      activeTab === 'practice'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Pestaña 2 · Ejercicios con dinero
                  </button>
                </div>
              </div>

              <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl [text-wrap:balance]">
                {activeTab === 'practice'
                  ? 'Practicamos con monedas y billetes'
                  : activeSection === 'history'
                    ? 'Boletas guardadas'
                    : roleMode === 'vendor'
                      ? 'Tienda · Modo Profesor'
                      : 'Tienda · Modo Cliente'}
              </h1>
            </div>

            {activeTab === 'store' && (
              <div className="flex flex-wrap items-center gap-3">
                {/* Active Participant Name */}
                <div className="flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3">
                  <User className="h-4 w-4 text-slate-400 shrink-0" />
                  <label htmlFor="student-name" className="sr-only">
                    Nombre de quien participa
                  </label>
                  <input
                    id="student-name"
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Tu nombre"
                    className="w-32 bg-transparent text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none sm:w-36"
                  />
                </div>

                {/* Role & History Switcher */}
                <div
                  role="group"
                  aria-label="Selector de rol en tienda"
                  className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
                >
                  <button
                    type="button"
                    onClick={() => openStoreTab('vendor')}
                    className={`flex h-9 items-center gap-2 rounded-md px-3.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      activeSection === 'workspace' && roleMode === 'vendor'
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    <Store className="h-4 w-4" />
                    Rol Profesor
                  </button>
                  <button
                    type="button"
                    onClick={() => openStoreTab('customer')}
                    className={`flex h-9 items-center gap-2 rounded-md px-3.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      activeSection === 'workspace' && roleMode === 'customer'
                        ? 'bg-blue-700 text-white shadow-xs'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    <ShoppingCart className="h-4 w-4" />
                    Rol Cliente
                    {cartItemsCount > 0 && (
                      <span className="font-mono text-xs opacity-90">
                        ({cartItemsCount})
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveSection(
                        activeSection === 'history' ? 'workspace' : 'history'
                      )
                    }
                    className={`flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      activeSection === 'history'
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    <History className="h-4 w-4" />
                    Boletas ({transactions.length})
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Main Content Stage */}
      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {activeTab === 'menu' ? (
          /* Menú Principal with Two Clear Activity Tabs */
          <div className="mx-auto max-w-5xl space-y-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-medium text-slate-500">
                  Menú principal · Pesos chilenos ($)
                </p>
                <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
                  {studentName.trim()
                    ? `¡Hola, ${studentName.trim()}! ¿Qué quieres practicar hoy?`
                    : '¡Hola! ¿Qué quieres practicar hoy?'}
                </h1>
                <p className="mt-2 text-base text-slate-600">
                  Elige una actividad para aprender a tu ritmo. Puedes usar la voz, el teclado o tocar la pantalla.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {speechAvailable && (
                  <button
                    type="button"
                    onClick={() =>
                      speakSpanish(
                        `${
                          studentName.trim() ? `Hola ${studentName.trim()}. ` : 'Hola. '
                        }¿Qué quieres practicar hoy? Tienes dos actividades. Primera actividad: Entrar a la tienda para jugar como cliente o profesor. Segunda actividad: Ejercicios con dinero para aprender con el ábaco, monedas y billetes.`
                      )
                    }
                    className="flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <Volume2 className="h-4 w-4 text-blue-700" />
                    Escuchar bienvenida
                  </button>
                )}

                <div className="flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 shrink-0">
                  <User className="h-4 w-4 text-slate-400 shrink-0" />
                  <label htmlFor="menu-participant-name" className="sr-only">
                    Tu nombre
                  </label>
                  <input
                    id="menu-participant-name"
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Tu nombre"
                    className="w-36 bg-transparent text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Two Big Accessible Cards */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* Tab 1 Card: Tienda */}
              <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
                <div>
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                      <Store className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        Pestaña 1 · Jugar en la tienda
                      </p>
                      <h2 className="font-display text-2xl font-semibold text-slate-900">
                        Entrar a la tienda
                      </h2>
                    </div>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-slate-600">
                    Entra como <strong>Profesor</strong> para anotar alimentos y precios. Entra como <strong>Cliente</strong> para comprar, pagar y pedir tu vuelto.
                  </p>

                  <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                    <p>· Revisa si tu lista está en la tienda o ve directo a los pasillos.</p>
                    <p>· Paga tocando billetes y monedas o usando las columnas.</p>
                    <p>· Toca «Escuchar» para oír cada paso en voz alta.</p>
                  </div>
                </div>

                <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => openStoreTab('customer')}
                    className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
                  >
                    Entrar como Cliente
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openStoreTab('vendor')}
                    className="flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
                  >
                    Entrar como Profesor
                  </button>
                </div>
              </article>

              {/* Tab 2 Card: Ejercicios con monedas y billetes */}
              <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
                <div>
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                      <Banknote className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        Pestaña 2 · Practicar paso a paso
                      </p>
                      <h2 className="font-display text-2xl font-semibold text-slate-900">
                        Ejercicios con dinero
                      </h2>
                    </div>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-slate-600">
                    Aprende cuánto vale cada moneda y billete. Practica a tu ritmo con el ábaco, precios, sumas y restas.
                  </p>

                  <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                    <p>· 1. Grupos de 10 y ábaco: junta de a 10 y cambia de columna.</p>
                    <p>· 2. Armar monto: junta el dinero pedido.</p>
                    <p>· 3. Contar dinero: cuenta cuánto dinero hay.</p>
                    <p>· 4. Sumar en columnas: ordena por colores y suma o resta.</p>
                    <p>· 5. Sumas y restas: junta o quita monedas y billetes.</p>
                  </div>
                </div>

                <div className="mt-6">
                  <button
                    type="button"
                    onClick={openPracticeTab}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
                  >
                    Empezar a practicar
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </article>
            </div>

            {/* Clean Visual Color Key for the Decimal System */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4">
              <p className="text-xs font-semibold text-slate-700">
                Colores de las columnas en toda la aplicación:
              </p>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-700 tabular-nums">
                <span className="inline-flex items-center gap-2">
                  <span aria-hidden="true" className="h-3.5 w-3.5 rounded-xs bg-orange-600" />
                  DM Naranja ($10.000)
                </span>
                <span className="inline-flex items-center gap-2">
                  <span aria-hidden="true" className="h-3.5 w-3.5 rounded-xs border border-yellow-500 bg-yellow-300" />
                  UM Amarilla ($1.000)
                </span>
                <span className="inline-flex items-center gap-2">
                  <span aria-hidden="true" className="h-3.5 w-3.5 rounded-xs bg-green-600" />
                  C Verde ($100)
                </span>
                <span className="inline-flex items-center gap-2">
                  <span aria-hidden="true" className="h-3.5 w-3.5 rounded-xs bg-red-600" />
                  D Roja ($10)
                </span>
                <span className="inline-flex items-center gap-2">
                  <span aria-hidden="true" className="h-3.5 w-3.5 rounded-xs bg-blue-600" />
                  U Azul ($1)
                </span>
              </div>
            </div>
          </div>
        ) : activeTab === 'practice' ? (
          <MoneyPracticeWorkspace />
        ) : activeSection === 'history' ? (
          <TransactionHistory
            transactions={transactions}
            onClearHistory={() => setTransactions([])}
          />
        ) : roleMode === 'vendor' ? (
          <VendorWorkspace
            foods={foods}
            studentName={studentName}
            onAddFood={handleAddFood}
            onUpdateFood={handleUpdateFood}
            onDeleteFood={handleDeleteFood}
            onAdjustStock={handleAdjustStock}
          />
        ) : (
          <CustomerWorkspace
            foods={foods}
            cart={cart}
            storeDiscountPercent={storeDiscountPercent}
            studentName={studentName}
            onSetStoreDiscount={setStoreDiscountPercent}
            onAddToCart={handleAddToCart}
            onRemoveFromCart={handleRemoveFromCart}
            onClearCart={handleClearCart}
            onCompletePurchase={handleCompletePurchase}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1320px] flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <p>Mercado Aula — Práctica interactiva en pesos chilenos (CLP)</p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('menu')}
              className="hover:text-slate-900 hover:underline underline-offset-2"
            >
              Menú principal
            </button>
            <button
              type="button"
              onClick={() => openStoreTab()}
              className="hover:text-slate-900 hover:underline underline-offset-2"
            >
              Tienda
            </button>
            <button
              type="button"
              onClick={openPracticeTab}
              className="hover:text-slate-900 hover:underline underline-offset-2"
            >
              Ejercicios con dinero
            </button>
            <button
              type="button"
              onClick={() => setIsGuideOpen(true)}
              className="hover:text-slate-900 hover:underline underline-offset-2"
            >
              Guía
            </button>
          </div>
        </div>
      </footer>

      <ClassroomGuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
      />
    </div>
  );
}

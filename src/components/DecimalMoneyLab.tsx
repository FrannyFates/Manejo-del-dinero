import { useCallback, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Minus,
  Plus,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { CHILEAN_BILLS, CHILEAN_COINS, CurrencyOption } from '../data/chileanCurrency';
import { formatCurrency } from '../utils/pricing';
import { PLACE_COLOR_THEMES } from '../utils/placeColors';
import { isSpeechSupported, speakSpanish } from '../utils/speech';

type DifficultyLevel = 1 | 2 | 3;
type DecimalSubTab = 'explore' | 'practice';

interface EquivalenceRule {
  id: string;
  title: string;
  description: string;
  unitCurrency: CurrencyOption;
  requiredCount: number;
  resultCurrency: CurrencyOption;
  placeLabel: string;
}

const EQUIVALENCE_RULES: EquivalenceRule[] = [
  {
    id: 'eq-10-to-100',
    title: '10 monedas de $10 = $100',
    description: 'Diez monedas de $10 valen lo mismo que una moneda de $100.',
    unitCurrency: CHILEAN_COINS[0], // $10
    requiredCount: 10,
    resultCurrency: CHILEAN_COINS[3], // $100 bimetálica
    placeLabel: '10 Decenas (D) → 1 Centena (C)',
  },
  {
    id: 'eq-50-to-100',
    title: '2 monedas de $50 = $100',
    description: 'Dos monedas de $50 valen lo mismo que una moneda de $100.',
    unitCurrency: CHILEAN_COINS[1], // $50
    requiredCount: 2,
    resultCurrency: CHILEAN_COINS[3], // $100
    placeLabel: 'Cambio rápido a $100',
  },
  {
    id: 'eq-100-to-1000',
    title: '10 monedas de $100 = $1.000',
    description: 'Diez monedas de $100 valen lo mismo que un billete de $1.000.',
    unitCurrency: CHILEAN_COINS[3], // $100
    requiredCount: 10,
    resultCurrency: CHILEAN_BILLS[0], // $1.000
    placeLabel: '10 Centenas (C) → 1 Unidad de mil (UM)',
  },
  {
    id: 'eq-500-to-1000',
    title: '2 monedas de $500 = $1.000',
    description: 'Dos monedas de $500 valen lo mismo que un billete de $1.000.',
    unitCurrency: CHILEAN_COINS[4], // $500
    requiredCount: 2,
    resultCurrency: CHILEAN_BILLS[0], // $1.000
    placeLabel: 'Cambio rápido a $1.000',
  },
  {
    id: 'eq-1000-to-10000',
    title: '10 billetes de $1.000 = $10.000',
    description: 'Diez billetes de $1.000 valen lo mismo que un billete de $10.000.',
    unitCurrency: CHILEAN_BILLS[0], // $1.000
    requiredCount: 10,
    resultCurrency: CHILEAN_BILLS[3], // $10.000
    placeLabel: '10 Unidades de mil (UM) → 1 Decena de mil (DM)',
  },
  {
    id: 'eq-5000-to-10000',
    title: '2 billetes de $5.000 = $10.000',
    description: 'Dos billetes de $5.000 valen lo mismo que un billete de $10.000.',
    unitCurrency: CHILEAN_BILLS[2], // $5.000
    requiredCount: 2,
    resultCurrency: CHILEAN_BILLS[3], // $10.000
    placeLabel: 'Cambio rápido a $10.000',
  },
  {
    id: 'eq-10000-to-20000',
    title: '2 billetes de $10.000 = $20.000',
    description: 'Dos billetes de $10.000 valen lo mismo que un billete de $20.000.',
    unitCurrency: CHILEAN_BILLS[3], // $10.000
    requiredCount: 2,
    resultCurrency: CHILEAN_BILLS[4], // $20.000
    placeLabel: 'Cambio rápido a $20.000',
  },
];

interface DecimalCounts {
  tenThousands: number;
  thousands: number;
  hundreds: number;
  tens: number;
}

const EMPTY_COUNTS: DecimalCounts = {
  tenThousands: 0,
  thousands: 0,
  hundreds: 0,
  tens: 0,
};

function generateDecimalTarget(level: DifficultyLevel, previous?: number): number {
  let candidate = 1200;
  for (let i = 0; i < 12; i += 1) {
    if (level === 1) {
      // Nivel 1: Unidades de mil (1-4) y centenas (1-5) sin decenas, o centenas y decenas
      const useThousands = Math.random() > 0.35;
      if (useThousands) {
        const th = Math.floor(Math.random() * 4) + 1;
        const hu = Math.floor(Math.random() * 6) + 1;
        candidate = th * 1000 + hu * 100;
      } else {
        const hu = Math.floor(Math.random() * 5) + 1;
        const te = Math.floor(Math.random() * 5) + 1;
        candidate = hu * 100 + te * 10;
      }
    } else if (level === 2) {
      // Nivel 2: Miles (1-8), Centenas (0-9) y Decenas (1-9)
      const th = Math.floor(Math.random() * 7) + 1;
      const hu = Math.floor(Math.random() * 8) + 1;
      const te = Math.floor(Math.random() * 8) + 1;
      candidate = th * 1000 + hu * 100 + te * 10;
    } else {
      // Nivel 3: Decenas de mil (1-3), Miles (0-9), Centenas (1-9), Decenas (1-9)
      const tt = Math.floor(Math.random() * 3) + 1;
      const th = Math.floor(Math.random() * 9);
      const hu = Math.floor(Math.random() * 9) + 1;
      const te = Math.floor(Math.random() * 9) + 1;
      candidate = tt * 10000 + th * 1000 + hu * 100 + te * 10;
    }

    if (candidate !== previous) break;
  }
  return candidate;
}

interface DecimalMoneyLabProps {
  level: DifficultyLevel;
  onSuccess: () => void;
  onMistake: () => void;
}

export function DecimalMoneyLab({
  level,
  onSuccess,
  onMistake,
}: DecimalMoneyLabProps) {
  const [subTab, setSubTab] = useState<DecimalSubTab>('explore');
  const speechAvailable = useMemo(() => isSpeechSupported(), []);

  // Sub-tab 1: Visual Equivalence Explorer
  const [selectedRuleId, setSelectedRuleId] = useState<string>(EQUIVALENCE_RULES[0].id);
  const [filledCount, setFilledCount] = useState<number>(1);

  const activeRule = useMemo(
    () => EQUIVALENCE_RULES.find((r) => r.id === selectedRuleId) ?? EQUIVALENCE_RULES[0],
    [selectedRuleId]
  );

  const isEquivalenceComplete = filledCount >= activeRule.requiredCount;

  const handleSelectRule = (ruleId: string) => {
    setSelectedRuleId(ruleId);
    setFilledCount(1);
  };

  // Sub-tab 2: Place-Value Decomposition Practice
  const [targetAmount, setTargetAmount] = useState<number>(() =>
    generateDecimalTarget(level)
  );
  const [counts, setCounts] = useState<DecimalCounts>(EMPTY_COUNTS);
  const [showSumHelp, setShowSumHelp] = useState(true);
  const [feedback, setFeedback] = useState<{
    status: 'correct' | 'hint';
    message: string;
  } | null>(null);

  // Sync target when difficulty changes from parent
  const [trackedLevel, setTrackedLevel] = useState<DifficultyLevel>(level);
  if (trackedLevel !== level) {
    setTrackedLevel(level);
    setTargetAmount(generateDecimalTarget(level));
    setCounts(EMPTY_COUNTS);
    setFeedback(null);
  }

  const currentTotal = useMemo(
    () =>
      counts.tenThousands * 10000 +
      counts.thousands * 1000 +
      counts.hundreds * 100 +
      counts.tens * 10,
    [counts]
  );

  const startNextPractice = useCallback(() => {
    setTargetAmount((prev) => generateDecimalTarget(level, prev));
    setCounts(EMPTY_COUNTS);
    setFeedback(null);
  }, [level]);

  const adjustColumn = (col: keyof DecimalCounts, delta: number) => {
    setCounts((prev) => {
      const nextVal = Math.max(0, Math.min(9, prev[col] + delta));
      return { ...prev, [col]: nextVal };
    });
    if (feedback?.status === 'hint') {
      setFeedback(null);
    }
  };

  const handleCheckPractice = () => {
    if (currentTotal === targetAmount) {
      setFeedback({
        status: 'correct',
        message: `¡Muy bien! Armaste ${formatCurrency(targetAmount)} en las columnas.`,
      });
      onSuccess();
      return;
    }

    onMistake();
    const expectedTT = Math.floor(targetAmount / 10000);
    const expectedTH = Math.floor((targetAmount % 10000) / 1000);
    const expectedHU = Math.floor((targetAmount % 1000) / 100);
    const expectedTE = Math.floor((targetAmount % 100) / 10);

    const hintParts: string[] = [];
    if (level === 3 && counts.tenThousands !== expectedTT) {
      hintParts.push(`en Decena de mil ($10.000) pon ${expectedTT}`);
    }
    if (counts.thousands !== expectedTH) {
      hintParts.push(`en Unidad de mil ($1.000) pon ${expectedTH}`);
    }
    if (counts.hundreds !== expectedHU) {
      hintParts.push(`en Centena ($100) pon ${expectedHU}`);
    }
    if ((level >= 2 || expectedTE > 0) && counts.tens !== expectedTE) {
      hintParts.push(`en Decena ($10) pon ${expectedTE}`);
    }

    setFeedback({
      status: 'hint',
      message: `Llevas ${formatCurrency(currentTotal)}. Pista: ${hintParts[0] || 'revisa cada columna'}.`,
    });
  };

  const columnsConfig = useMemo(() => {
    const allCols: {
      key: keyof DecimalCounts;
      title: string;
      placeName: string;
      value: number;
      currency: CurrencyOption;
    }[] = [
      {
        key: 'tenThousands',
        title: 'Decena de mil (DM)',
        placeName: 'Billetes de $10.000',
        value: 10000,
        currency: CHILEAN_BILLS[3], // $10.000
      },
      {
        key: 'thousands',
        title: 'Unidad de mil (UM)',
        placeName: 'Billetes de $1.000',
        value: 1000,
        currency: CHILEAN_BILLS[0], // $1.000
      },
      {
        key: 'hundreds',
        title: 'Centena (C)',
        placeName: 'Monedas de $100',
        value: 100,
        currency: CHILEAN_COINS[3], // $100
      },
      {
        key: 'tens',
        title: 'Decena (D)',
        placeName: 'Monedas de $10',
        value: 10,
        currency: CHILEAN_COINS[0], // $10
      },
    ];

    if (level === 1) {
      const hasThousands = targetAmount >= 1000;
      return hasThousands
        ? allCols.filter((c) => c.key === 'thousands' || c.key === 'hundreds')
        : allCols.filter((c) => c.key === 'hundreds' || c.key === 'tens');
    }
    if (level === 2) {
      return allCols.filter((c) => c.key !== 'tenThousands');
    }
    return allCols;
  }, [level, targetAmount]);

  return (
    <div className="space-y-6">
      {/* Sub-mode Switcher: Explore Equivalences vs Practice Decimal Table */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Grupos de 10 con monedas y billetes
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Aprende cuántas monedas necesitas. Así puedes cambiar por un billete más grande.
          </p>
        </div>

        <div
          role="group"
          aria-label="Actividad de grupos de 10"
          className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 shrink-0"
        >
          <button
            type="button"
            onClick={() => setSubTab('explore')}
            className={`h-10 rounded-md px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'explore'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            A. Juntar de a 10
          </button>
          <button
            type="button"
            onClick={() => setSubTab('practice')}
            className={`h-10 rounded-md px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'practice'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            B. Tabla de valores
          </button>
        </div>
      </div>

      {/* SUB-TAB A: VISUAL EQUIVALENCE EXPLORER */}
      {subTab === 'explore' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left: Equivalence Rule Selector */}
          <aside className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
            <p className="text-xs font-semibold text-slate-500">
              Elige un cambio de dinero:
            </p>
            <div className="space-y-2">
              {EQUIVALENCE_RULES.map((rule) => {
                const isSelected = rule.id === activeRule.id;
                return (
                  <button
                    key={rule.id}
                    type="button"
                    onClick={() => handleSelectRule(rule.id)}
                    className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                      isSelected
                        ? 'border-blue-700 bg-blue-50/50'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-[11px] font-medium text-slate-500">
                      {rule.placeLabel}
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {rule.title}
                    </p>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right: Interactive Grouping Stage */}
          <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-semibold text-blue-700">
                  {activeRule.placeLabel}
                </p>
                <h3 className="mt-1 font-display text-2xl font-semibold text-slate-900">
                  {activeRule.title}
                </h3>
                <p className="mt-1 text-sm text-slate-600">{activeRule.description}</p>
              </div>

              {speechAvailable && (
                <button
                  type="button"
                  onClick={() => speakSpanish(`${activeRule.title}. ${activeRule.description}`)}
                  className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Volume2 className="h-4 w-4 text-blue-700" />
                  Escuchar
                </button>
              )}
            </div>

            {/* Interactive Slots to Fill up to requiredCount */}
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-700">
                  Toca los espacios o el botón para contar ({filledCount} de{' '}
                  {activeRule.requiredCount}):
                </p>
                <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                  Llevas {formatCurrency(filledCount * activeRule.unitCurrency.value)}
                </span>
              </div>

              <div
                className={`grid gap-3 ${
                  activeRule.requiredCount === 2
                    ? 'grid-cols-2 max-w-md'
                    : 'grid-cols-2 sm:grid-cols-5'
                }`}
              >
                {Array.from({ length: activeRule.requiredCount }).map((_, idx) => {
                  const isFilled = idx < filledCount;
                  const runningVal = (idx + 1) * activeRule.unitCurrency.value;

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setFilledCount(idx + 1)}
                      className={`flex flex-col items-center justify-center rounded-xl border p-3 transition-all ${
                        isFilled
                          ? 'border-blue-600 bg-blue-50/40'
                          : 'border-dashed border-slate-300 bg-slate-50/50 hover:border-slate-400'
                      }`}
                    >
                      <div className="flex h-14 items-center justify-center">
                        <img
                          src={activeRule.unitCurrency.imageSrc}
                          alt={activeRule.unitCurrency.name}
                          className={`transition-opacity ${
                            isFilled ? 'opacity-100' : 'opacity-25 grayscale'
                          } ${
                            activeRule.unitCurrency.kind === 'bill'
                              ? 'h-10 w-20 rounded object-cover object-left'
                              : 'h-12 w-12 object-contain'
                          }`}
                        />
                      </div>
                      <span
                        className={`mt-1.5 font-mono text-xs font-semibold tabular-nums ${
                          isFilled ? 'text-blue-900' : 'text-slate-400'
                        }`}
                      >
                        {formatCurrency(runningVal)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Equivalence Action Controls */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={isEquivalenceComplete}
                onClick={() =>
                  setFilledCount((prev) => Math.min(activeRule.requiredCount, prev + 1))
                }
                className="flex h-11 items-center gap-2 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Agregar 1 {activeRule.unitCurrency.kind === 'bill' ? 'billete' : 'moneda'} de{' '}
                {formatCurrency(activeRule.unitCurrency.value)}
              </button>
              <button
                type="button"
                onClick={() => setFilledCount(1)}
                className="flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                Reiniciar cuenta
              </button>
            </div>

            {/* Completed Transformation Visual */}
            {isEquivalenceComplete && (
              <div className="flex flex-col items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 p-5 sm:flex-row">
                <div className="space-y-1">
                  <p className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-900">
                    <CheckCircle2 className="h-5 w-5 text-emerald-700" />
                    ¡Completaste el grupo!
                  </p>
                  <p className="text-sm text-emerald-900">
                    {activeRule.requiredCount} × {formatCurrency(activeRule.unitCurrency.value)} es igual a{' '}
                    <strong className="font-mono">
                      1 {activeRule.resultCurrency.kind === 'bill' ? 'billete' : 'moneda'} de{' '}
                      {formatCurrency(activeRule.resultCurrency.value)}
                    </strong>
                    .
                  </p>
                </div>

                <div className="flex flex-col items-center rounded-xl border border-emerald-200 bg-white p-3 shrink-0">
                  <img
                    src={activeRule.resultCurrency.imageSrc}
                    alt={activeRule.resultCurrency.name}
                    className={
                      activeRule.resultCurrency.kind === 'bill'
                        ? 'h-14 w-28 rounded object-cover object-left'
                        : 'h-14 w-14 object-contain'
                    }
                  />
                  <span className="mt-1.5 font-mono text-sm font-bold text-slate-900 tabular-nums">
                    = {formatCurrency(activeRule.resultCurrency.value)}
                  </span>
                </div>
              </div>
            )}
          </section>
        </div>
      ) : (
        /* SUB-TAB B: PLACE-VALUE DECIMAL PRACTICE TABLE */
        <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-slate-600">
                Arma este precio. Usa los botones + y − de cada columna:
              </p>
              <p className="mt-1 font-mono text-4xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-5xl">
                {formatCurrency(targetAmount)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {speechAvailable && (
                <button
                  type="button"
                  onClick={() =>
                    speakSpanish(
                      `Arma el precio ${formatCurrency(targetAmount)}. Usa los botones más y menos de cada columna.`
                    )
                  }
                  className="flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Volume2 className="h-4 w-4 text-blue-700" />
                  Escuchar
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowSumHelp((prev) => !prev)}
                className="flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                {showSumHelp ? (
                  <>
                    <EyeOff className="h-4 w-4" />
                    Ocultar suma
                  </>
                ) : (
                  <>
                    <Eye className="h-4 w-4" />
                    Ver suma
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Decimal Columns Grid */}
          <div
            className={`grid gap-4 ${
              columnsConfig.length === 2
                ? 'grid-cols-1 sm:grid-cols-2'
                : columnsConfig.length === 3
                  ? 'grid-cols-1 md:grid-cols-3'
                  : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4'
            }`}
          >
            {columnsConfig.map((col) => {
              const count = counts[col.key];
              const columnSubtotal = count * col.value;
              const theme = PLACE_COLOR_THEMES[col.key];

              return (
                <div
                  key={col.key}
                  className={`flex flex-col justify-between overflow-hidden rounded-xl border ${theme.columnBase}`}
                >
                  <div>
                    <div className={`flex items-center justify-between gap-2 px-4 py-3 ${theme.headerBox}`}>
                      <div>
                        <h3 className={`font-display text-base font-semibold ${theme.headerTitle}`}>
                          {col.title}
                        </h3>
                        <p className={`text-xs ${theme.headerSub}`}>{col.placeName}</p>
                      </div>
                      <span className={`font-mono text-sm font-bold tabular-nums ${theme.headerTitle}`}>
                        {formatCurrency(col.value)}
                      </span>
                    </div>

                    {/* Visual Stack of Selected Pieces */}
                    <div className="mx-4 my-4 flex min-h-[96px] flex-wrap items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white p-3">
                      {count === 0 ? (
                        <span className="text-xs text-slate-400">
                          0 {col.currency.kind === 'bill' ? 'billetes' : 'monedas'}
                        </span>
                      ) : (
                        Array.from({ length: count }).map((_, idx) => (
                          <img
                            key={idx}
                            src={col.currency.imageSrc}
                            alt={col.currency.name}
                            className={
                              col.currency.kind === 'bill'
                                ? 'h-9 w-18 rounded-xs object-cover object-left shadow-xs'
                                : 'h-10 w-10 object-contain'
                            }
                          />
                        ))
                      )}
                    </div>
                  </div>

                  {/* Steppers + Column Subtotal */}
                  <div className="space-y-3 px-4 pb-4">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => adjustColumn(col.key, -1)}
                        disabled={count <= 0}
                        aria-label={`Quitar ${col.title}`}
                        className="flex h-11 w-12 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-800 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Minus className="h-4 w-4" />
                      </button>

                      <span className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                        {count}
                      </span>

                      <button
                        type="button"
                        onClick={() => adjustColumn(col.key, 1)}
                        disabled={count >= 9}
                        aria-label={`Agregar ${col.title}`}
                        className={`flex h-11 w-12 items-center justify-center rounded-lg border transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${theme.plusButton}`}
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2 font-mono text-xs tabular-nums border border-slate-200">
                      <span className="text-slate-500">Valor columna</span>
                      <span className="font-semibold text-slate-900">
                        {showSumHelp ? formatCurrency(columnSubtotal) : '$ • • •'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Live Decimal Decomposition Equation */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="font-mono text-sm text-slate-700 tabular-nums">
              <span className="font-sans text-xs font-semibold text-slate-500 block mb-1">
                Suma de tus columnas:
              </span>
              {showSumHelp ? (
                <span>
                  {columnsConfig
                    .map((c) => formatCurrency(counts[c.key] * c.value))
                    .join(' + ')}{' '}
                  = <strong className="text-lg text-slate-900">{formatCurrency(currentTotal)}</strong>
                </span>
              ) : (
                <span>Suma oculta (toca &ldquo;Ver suma&rdquo; para revisarla)</span>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setCounts(EMPTY_COUNTS);
                setFeedback(null);
              }}
              className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Empezar de cero
            </button>
          </div>

          {feedback && (
            <div
              className={`rounded-lg border p-4 text-sm ${
                feedback.status === 'correct'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-amber-200 bg-amber-50 text-amber-900'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {feedback.status === 'correct' && (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                )}
                <p className="font-medium leading-relaxed">{feedback.message}</p>
              </div>
            </div>
          )}

          {/* Bottom Actions */}
          <div className="flex flex-col gap-3 sm:flex-row">
            {feedback?.status === 'correct' ? (
              <button
                type="button"
                onClick={startNextPractice}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap"
              >
                Siguiente número
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleCheckPractice}
                  className="h-12 flex-1 rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
                >
                  Revisar mi respuesta
                </button>
                <button
                  type="button"
                  onClick={startNextPractice}
                  className="h-12 rounded-xl border border-slate-200 bg-white px-5 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  Otro monto
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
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
import { PurchasedLine } from '../types/store';
import { formatCurrency } from '../utils/pricing';
import { isSpeechSupported, speakSpanish } from '../utils/speech';

type PlaceKey = 'tenThousands' | 'thousands' | 'hundreds' | 'tens' | 'units';

interface PlaceMeta {
  key: PlaceKey;
  title: string;
  shortLabel: string;
  value: number;
  currency?: CurrencyOption;
}

const ALL_PLACES: PlaceMeta[] = [
  {
    key: 'tenThousands',
    title: 'Decenas de mil',
    shortLabel: '$10.000',
    value: 10000,
    currency: CHILEAN_BILLS[3],
  },
  {
    key: 'thousands',
    title: 'Miles',
    shortLabel: '$1.000',
    value: 1000,
    currency: CHILEAN_BILLS[0],
  },
  {
    key: 'hundreds',
    title: 'Centenas',
    shortLabel: '$100',
    value: 100,
    currency: CHILEAN_COINS[3],
  },
  {
    key: 'tens',
    title: 'Decenas',
    shortLabel: '$10',
    value: 10,
    currency: CHILEAN_COINS[0],
  },
  {
    key: 'units',
    title: 'Unidades',
    shortLabel: '$1',
    value: 1,
  },
];

type DigitMap = Record<PlaceKey, number>;
type BoolMap = Record<PlaceKey, boolean>;

const ZERO_DIGITS: DigitMap = {
  tenThousands: 0,
  thousands: 0,
  hundreds: 0,
  tens: 0,
  units: 0,
};

const FALSE_FLAGS: BoolMap = {
  tenThousands: false,
  thousands: false,
  hundreds: false,
  tens: false,
  units: false,
};

function amountToDigits(amount: number): DigitMap {
  const safe = Math.max(0, Math.round(amount));
  return {
    tenThousands: Math.floor(safe / 10000),
    thousands: Math.floor((safe % 10000) / 1000),
    hundreds: Math.floor((safe % 1000) / 100),
    tens: Math.floor((safe % 100) / 10),
    units: safe % 10,
  };
}

function digitsToAmount(digits: DigitMap): number {
  return (
    digits.tenThousands * 10000 +
    digits.thousands * 1000 +
    digits.hundreds * 100 +
    digits.tens * 10 +
    digits.units
  );
}

interface StorePictorialAlgorithmProps {
  lines: PurchasedLine[];
  totalDue: number;
  taxableSubtotal: number;
  totalTax: number;
  cashValue: number;
  defaultTask?: 'sum' | 'change';
  onChangeSolved?: (changeAmount: number) => void;
}

export function StorePictorialAlgorithm({
  lines,
  totalDue,
  taxableSubtotal,
  totalTax,
  cashValue,
  defaultTask = 'sum',
  onChangeSolved,
}: StorePictorialAlgorithmProps) {
  const speechAvailable = useMemo(() => isSpeechSupported(), []);

  const canComputeChange = cashValue >= totalDue && cashValue - totalDue > 0;
  const canComputeSum = lines.length >= 2 || (lines.length === 1 && totalTax > 0);

  const [taskMode, setTaskMode] = useState<'sum' | 'change'>(() => {
    if (defaultTask === 'change' && canComputeChange) return 'change';
    if (canComputeSum) return 'sum';
    if (canComputeChange) return 'change';
    return 'sum';
  });

  // For multi-item sums, allow chaining step-by-step from item 1+2, then +3, etc.
  const [sumStepIndex, setSumStepIndex] = useState(1);

  // Keep taskMode valid when cashValue or lines change
  useEffect(() => {
    if (taskMode === 'change' && !canComputeChange) {
      setTaskMode('sum');
    }
  }, [taskMode, canComputeChange]);

  useEffect(() => {
    setSumStepIndex(1);
  }, [lines.length, totalDue]);

  const currentOperation = useMemo(() => {
    if (taskMode === 'change' && canComputeChange) {
      return {
        operator: 'sub' as const,
        title: 'Resta para calcular tu vuelto',
        topLabel: 'Dinero que entregas',
        bottomLabel: 'Total a pagar',
        topAmount: Math.round(cashValue),
        bottomAmount: Math.round(totalDue),
        expectedTotal: Math.round(cashValue - totalDue),
        hasNextSumStep: false,
      };
    }

    if (lines.length >= 2) {
      const clampedStep = Math.min(sumStepIndex, lines.length - 1);
      const accumulatedBefore = lines
        .slice(0, clampedStep)
        .reduce((acc, l) => acc + l.lineTotal, 0);
      const nextLine = lines[clampedStep];
      const topAmt = Math.round(accumulatedBefore);
      const botAmt = Math.round(nextLine.lineTotal);
      return {
        operator: 'add' as const,
        title:
          lines.length > 2
            ? `Suma de productos (paso ${clampedStep} de ${lines.length - 1})`
            : 'Suma de tus productos',
        topLabel:
          clampedStep === 1 ? lines[0].name : `Subtotal acumulado (${clampedStep} prod.)`,
        bottomLabel: nextLine.name,
        topAmount: topAmt,
        bottomAmount: botAmt,
        expectedTotal: topAmt + botAmt,
        hasNextSumStep: clampedStep < lines.length - 1,
      };
    }

    if (lines.length === 1 && totalTax > 0) {
      return {
        operator: 'add' as const,
        title: 'Suma precio neto + IVA',
        topLabel: `${lines[0].name} (sin IVA)`,
        bottomLabel: 'IVA de la compra',
        topAmount: Math.round(taxableSubtotal),
        bottomAmount: Math.round(totalTax),
        expectedTotal: Math.round(totalDue),
        hasNextSumStep: false,
      };
    }

    return {
      operator: 'add' as const,
      title: 'Cuenta de tu producto',
      topLabel: lines[0]?.name ?? 'Compra',
      bottomLabel: 'Adicional',
      topAmount: Math.round(totalDue),
      bottomAmount: 0,
      expectedTotal: Math.round(totalDue),
      hasNextSumStep: false,
    };
  }, [
    taskMode,
    canComputeChange,
    cashValue,
    totalDue,
    lines,
    sumStepIndex,
    taxableSubtotal,
    totalTax,
  ]);

  const activePlaces = useMemo(() => {
    const maxVal = Math.max(
      currentOperation.topAmount,
      currentOperation.bottomAmount,
      currentOperation.expectedTotal
    );
    const needsUnits =
      currentOperation.topAmount % 10 !== 0 ||
      currentOperation.bottomAmount % 10 !== 0 ||
      currentOperation.expectedTotal % 10 !== 0;
    const needsTenThousands = maxVal >= 10000;

    return ALL_PLACES.filter((place) => {
      if (place.key === 'tenThousands') return needsTenThousands;
      if (place.key === 'units') return needsUnits;
      return true;
    });
  }, [currentOperation]);

  const topDigits = useMemo(
    () => amountToDigits(currentOperation.topAmount),
    [currentOperation.topAmount]
  );
  const bottomDigits = useMemo(
    () => amountToDigits(currentOperation.bottomAmount),
    [currentOperation.bottomAmount]
  );
  const expectedDigits = useMemo(
    () => amountToDigits(currentOperation.expectedTotal),
    [currentOperation.expectedTotal]
  );

  const [workTopDigits, setWorkTopDigits] = useState<DigitMap>(() => ({ ...topDigits }));
  const [carryIn, setCarryIn] = useState<DigitMap>(ZERO_DIGITS);
  const [exchangedOut, setExchangedOut] = useState<BoolMap>(FALSE_FLAGS);
  const [resultDigits, setResultDigits] = useState<DigitMap>(ZERO_DIGITS);
  const [showSumHelp, setShowSumHelp] = useState(true);
  const [activeColumn, setActiveColumn] = useState<PlaceKey>(
    activePlaces[activePlaces.length - 1]?.key ?? 'tens'
  );
  const [feedback, setFeedback] = useState<{
    status: 'correct' | 'hint';
    message: string;
  } | null>(null);

  const resetBoard = useCallback(() => {
    setWorkTopDigits({ ...topDigits });
    setCarryIn({ ...ZERO_DIGITS });
    setExchangedOut({ ...FALSE_FLAGS });
    setResultDigits({ ...ZERO_DIGITS });
    setActiveColumn(activePlaces[activePlaces.length - 1]?.key ?? 'tens');
    setFeedback(null);
  }, [topDigits, activePlaces]);

  useEffect(() => {
    resetBoard();
  }, [resetBoard]);

  const learnerTotal = useMemo(() => digitsToAmount(resultDigits), [resultDigits]);

  const adjustResultDigit = (key: PlaceKey, delta: number) => {
    setActiveColumn(key);
    setResultDigits((prev) => ({
      ...prev,
      [key]: Math.max(0, Math.min(9, prev[key] + delta)),
    }));
    if (feedback?.status === 'hint') {
      setFeedback(null);
    }
  };

  const handleAdditionCarry = (key: PlaceKey) => {
    const idx = activePlaces.findIndex((p) => p.key === key);
    if (idx <= 0) return;
    const leftKey = activePlaces[idx - 1].key;

    setExchangedOut((prev) => ({ ...prev, [key]: true }));
    setCarryIn((prev) => ({ ...prev, [leftKey]: prev[leftKey] + 1 }));
    setActiveColumn(key);
    if (feedback?.status === 'hint') {
      setFeedback(null);
    }
  };

  const handleSubtractionBorrow = (key: PlaceKey) => {
    const idx = activePlaces.findIndex((p) => p.key === key);
    if (idx <= 0) return;
    const leftKey = activePlaces[idx - 1].key;
    if (workTopDigits[leftKey] <= 0) return;

    setWorkTopDigits((prev) => ({
      ...prev,
      [leftKey]: prev[leftKey] - 1,
      [key]: prev[key] + 10,
    }));
    setActiveColumn(key);
    if (feedback?.status === 'hint') {
      setFeedback(null);
    }
  };

  const handleCheck = () => {
    if (learnerTotal === currentOperation.expectedTotal) {
      const symbol = currentOperation.operator === 'add' ? '+' : '−';
      setFeedback({
        status: 'correct',
        message: `¡Correcto! ${formatCurrency(
          currentOperation.topAmount
        )} ${symbol} ${formatCurrency(
          currentOperation.bottomAmount
        )} = ${formatCurrency(currentOperation.expectedTotal)}.`,
      });
      if (currentOperation.operator === 'sub' && onChangeSolved) {
        onChangeSolved(currentOperation.expectedTotal);
      }
      return;
    }

    const rightToLeft = [...activePlaces].reverse();
    const firstWrong = rightToLeft.find(
      (p) => resultDigits[p.key] !== expectedDigits[p.key]
    );

    if (firstWrong) {
      const expectedD = expectedDigits[firstWrong.key];
      const topVal = workTopDigits[firstWrong.key] + carryIn[firstWrong.key];
      const botVal = bottomDigits[firstWrong.key];

      if (currentOperation.operator === 'sub' && topVal < botVal) {
        setActiveColumn(firstWrong.key);
        setFeedback({
          status: 'hint',
          message: `Revisa la columna de ${firstWrong.title} (${firstWrong.shortLabel}): arriba hay ${topVal} y debes restar ${botVal}. Pide 1 a la columna de la izquierda para sumar 10 aquí.`,
        });
        return;
      }

      if (
        currentOperation.operator === 'add' &&
        topVal + botVal >= 10 &&
        !exchangedOut[firstWrong.key]
      ) {
        setActiveColumn(firstWrong.key);
        setFeedback({
          status: 'hint',
          message: `En ${firstWrong.title} (${firstWrong.shortLabel}) juntas ${
            topVal + botVal
          } piezas. Presiona "Canjear 10 → llevar 1" para pasar 1 a la izquierda y dejar ${expectedD} aquí.`,
        });
        return;
      }

      setActiveColumn(firstWrong.key);
      setFeedback({
        status: 'hint',
        message: `Revisa la columna de ${firstWrong.title} (${firstWrong.shortLabel}). Pusiste ${
          resultDigits[firstWrong.key]
        } y corresponden ${expectedD}.`,
      });
      return;
    }

    setFeedback({
      status: 'hint',
      message: `Tu resultado es ${formatCurrency(
        learnerTotal
      )}. Revisa cada columna de derecha a izquierda.`,
    });
  };

  return (
    <div className="space-y-4 rounded-xl border border-blue-200 bg-blue-50/30 p-4 sm:p-5">
      {/* Header & Task Mode Switcher */}
      <div className="flex flex-col gap-3 border-b border-blue-200/70 pb-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-blue-800">
            Algoritmo pictórico con billetes y monedas
          </p>
          <h3 className="font-display text-lg font-semibold text-slate-900">
            {currentOperation.title}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canComputeSum && canComputeChange && (
            <div className="flex items-center gap-1 rounded-lg bg-white p-1 border border-slate-200">
              <button
                type="button"
                onClick={() => setTaskMode('sum')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  taskMode === 'sum'
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Sumar cuenta (+)
              </button>
              <button
                type="button"
                onClick={() => setTaskMode('change')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  taskMode === 'change'
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Calcular vuelto (−)
              </button>
            </div>
          )}

          {speechAvailable && (
            <button
              type="button"
              onClick={() => {
                const verb = currentOperation.operator === 'add' ? 'Suma' : 'Resta';
                const prep = currentOperation.operator === 'add' ? 'más' : 'menos';
                speakSpanish(
                  `${verb} ${formatCurrency(currentOperation.topAmount)} ${prep} ${formatCurrency(
                    currentOperation.bottomAmount
                  )}. Empieza por la columna de la derecha.`
                );
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <Volume2 className="h-3.5 w-3.5 text-blue-700" />
              Escuchar
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowSumHelp((prev) => !prev)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            {showSumHelp ? (
              <>
                <EyeOff className="h-3.5 w-3.5" />
                Ocultar total
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" />
                Ver total
              </>
            )}
          </button>

          <button
            type="button"
            onClick={resetBoard}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reiniciar
          </button>
        </div>
      </div>

      {/* Equation Context Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-4 py-2.5 border border-slate-200">
        <div className="flex flex-wrap items-center gap-2 font-mono text-lg font-bold text-slate-900 tabular-nums sm:text-xl">
          <span>{formatCurrency(currentOperation.topAmount)}</span>
          <span
            className={
              currentOperation.operator === 'add' ? 'text-emerald-700' : 'text-amber-700'
            }
          >
            {currentOperation.operator === 'add' ? '+' : '−'}
          </span>
          <span>{formatCurrency(currentOperation.bottomAmount)}</span>
          <span className="text-slate-400">=</span>
          <span className="text-blue-700">
            {showSumHelp ? formatCurrency(learnerTotal) : '$ • • •'}
          </span>
        </div>

        <p className="text-xs text-slate-500">
          {currentOperation.topLabel}{' '}
          {currentOperation.operator === 'add' ? '+' : '−'}{' '}
          {currentOperation.bottomLabel}
        </p>
      </div>

      {/* Vertical Place-Value Pictorial Columns */}
      <div className="overflow-x-auto pb-1">
        <div
          className={`grid gap-2.5 ${
            activePlaces.length === 5
              ? 'min-w-[820px] grid-cols-5'
              : activePlaces.length === 4
                ? 'min-w-[680px] grid-cols-4'
                : 'min-w-[540px] grid-cols-3'
          }`}
        >
          {activePlaces.map((place, colIdx) => {
            const isFocused = activeColumn === place.key;
            const initialTop = topDigits[place.key];
            const currentTop = workTopDigits[place.key];
            const botDigit = bottomDigits[place.key];
            const carriedIntoHere = carryIn[place.key];
            const wasExchanged = exchangedOut[place.key];
            const hasLeftNeighbor = colIdx > 0;
            const leftPlace = hasLeftNeighbor ? activePlaces[colIdx - 1] : null;

            const rawAddSum = currentTop + botDigit + carriedIntoHere;
            const canExchangeAdd =
              currentOperation.operator === 'add' &&
              hasLeftNeighbor &&
              rawAddSum >= 10 &&
              !wasExchanged;

            const rightColumnsNeedBorrow = activePlaces
              .slice(colIdx + 1)
              .some((rPlace) => workTopDigits[rPlace.key] < bottomDigits[rPlace.key]);

            const needsBorrowSub =
              currentOperation.operator === 'sub' &&
              hasLeftNeighbor &&
              leftPlace !== null &&
              workTopDigits[leftPlace.key] > 0 &&
              (currentTop < botDigit || (currentTop === 0 && rightColumnsNeedBorrow));

            const displayTopCount = currentTop + carriedIntoHere;
            const effectiveTopAfterExchange =
              currentOperation.operator === 'add' && wasExchanged
                ? Math.max(0, displayTopCount - 10)
                : displayTopCount;
            const resultDigit = resultDigits[place.key];

            return (
              <div
                key={place.key}
                onClick={() => setActiveColumn(place.key)}
                className={`flex flex-col rounded-xl border p-3 transition-colors ${
                  isFocused
                    ? 'border-blue-600 bg-white shadow-xs'
                    : 'border-slate-200 bg-white/80'
                }`}
              >
                {/* Header */}
                <div className="flex items-center justify-between gap-1.5 border-b border-slate-200 pb-2">
                  <div>
                    <p className="font-display text-xs font-semibold text-slate-900">
                      {place.title}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {place.shortLabel}
                    </p>
                  </div>
                  {place.currency ? (
                    <img
                      src={place.currency.imageSrc}
                      alt={place.currency.name}
                      className={
                        place.currency.kind === 'bill'
                          ? 'h-6 w-12 rounded-xs object-cover object-left shadow-xs'
                          : 'h-7 w-7 object-contain'
                      }
                    />
                  ) : (
                    <span className="flex h-7 w-7 items-center justify-center rounded-full border border-amber-400 bg-amber-100 font-mono text-[11px] font-bold text-amber-900">
                      $1
                    </span>
                  )}
                </div>

                {/* Carry / Borrow Annotation */}
                <div className="mt-2 flex min-h-[24px] items-center justify-between rounded bg-slate-50 px-2 py-0.5 text-[11px] border border-slate-200/70">
                  {currentOperation.operator === 'add' ? (
                    carriedIntoHere > 0 ? (
                      <span className="font-mono font-semibold text-emerald-700">
                        +{carriedIntoHere} reserva
                      </span>
                    ) : wasExchanged ? (
                      <span className="font-mono font-medium text-blue-700">
                        Canjeado (−10)
                      </span>
                    ) : (
                      <span className="text-slate-400">Sin reserva</span>
                    )
                  ) : currentTop !== initialTop ? (
                    <span className="font-mono font-semibold text-amber-800">
                      {initialTop} → {currentTop}
                    </span>
                  ) : (
                    <span className="text-slate-400">Arriba</span>
                  )}
                </div>

                {/* Top Row */}
                <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50/50 p-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-slate-500">1.</span>
                    <span className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                      {effectiveTopAfterExchange}
                    </span>
                  </div>
                  <PictorialMiniStack
                    count={effectiveTopAfterExchange}
                    currency={place.currency}
                  />
                </div>

                {/* Bottom Row */}
                <div className="mt-1.5 rounded-lg border border-slate-200 bg-slate-50/50 p-2">
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-bold ${
                        currentOperation.operator === 'add'
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {currentOperation.operator === 'add' ? '+' : '−'}
                    </span>
                    <span className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                      {botDigit}
                    </span>
                  </div>
                  <PictorialMiniStack
                    count={botDigit}
                    currency={place.currency}
                    muted={currentOperation.operator === 'sub'}
                  />
                </div>

                {/* Regrouping Button */}
                {(canExchangeAdd || needsBorrowSub) && leftPlace && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (canExchangeAdd) {
                        handleAdditionCarry(place.key);
                      } else {
                        handleSubtractionBorrow(place.key);
                      }
                    }}
                    className={`mt-2 flex min-h-[36px] w-full items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                      canExchangeAdd
                        ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                        : 'bg-amber-600 text-white hover:bg-amber-700'
                    }`}
                  >
                    <ArrowLeftRight className="h-3 w-3 shrink-0" />
                    {canExchangeAdd
                      ? `Canjear 10 → +1 (${leftPlace.shortLabel})`
                      : `Pedir 1 de ${leftPlace.shortLabel} (+10)`}
                  </button>
                )}

                <div className="my-2.5 h-0.5 w-full bg-slate-800 rounded-full" />

                {/* Result Row */}
                <div className="rounded-lg border border-blue-200 bg-blue-50/20 p-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-blue-800">
                      Resultado
                    </span>
                    <span className="font-mono text-xl font-bold text-blue-900 tabular-nums">
                      {resultDigit}
                    </span>
                  </div>
                  <PictorialMiniStack count={resultDigit} currency={place.currency} />
                  <div className="mt-2 flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        adjustResultDigit(place.key, -1);
                      }}
                      disabled={resultDigit <= 0}
                      aria-label={`Quitar ${place.title}`}
                      className="flex h-9 w-10 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-800 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="font-mono text-[11px] font-semibold text-slate-600 tabular-nums">
                      {showSumHelp ? formatCurrency(resultDigit * place.value) : '$ •'}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        adjustResultDigit(place.key, 1);
                      }}
                      disabled={resultDigit >= 9}
                      aria-label={`Agregar ${place.title}`}
                      className="flex h-9 w-10 items-center justify-center rounded-md border border-blue-200 bg-blue-50 text-blue-900 hover:bg-blue-100 disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border p-3.5 text-sm ${
            feedback.status === 'correct'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          <div className="flex items-start gap-2">
            {feedback.status === 'correct' && (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            )}
            <p className="font-medium leading-relaxed">{feedback.message}</p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2.5 sm:flex-row">
        <button
          type="button"
          onClick={handleCheck}
          className="h-11 flex-1 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
        >
          Comprobar algoritmo
        </button>

        {feedback?.status === 'correct' && currentOperation.hasNextSumStep && (
          <button
            type="button"
            onClick={() => setSumStepIndex((prev) => prev + 1)}
            className="flex h-11 items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap"
          >
            Sumar siguiente producto
            <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

function PictorialMiniStack({
  count,
  currency,
  muted = false,
}: {
  count: number;
  currency?: CurrencyOption;
  muted?: boolean;
}) {
  return (
    <div className="mt-1.5 flex min-h-[54px] flex-wrap items-center justify-center gap-1 rounded bg-white p-1.5 border border-slate-100">
      {count === 0 ? (
        <span className="text-[11px] text-slate-400">0</span>
      ) : (
        Array.from({ length: count }).map((_, idx) =>
          currency ? (
            <img
              key={idx}
              src={currency.imageSrc}
              alt={currency.name}
              className={`${muted ? 'opacity-80' : ''} ${
                currency.kind === 'bill'
                  ? 'h-5 w-10 rounded-xs object-cover object-left shadow-xs'
                  : 'h-6 w-6 object-contain'
              }`}
            />
          ) : (
            <span
              key={idx}
              className={`flex h-5 w-5 items-center justify-center rounded-full border border-amber-400 bg-amber-100 font-mono text-[9px] font-bold text-amber-900 ${
                muted ? 'opacity-80' : ''
              }`}
            >
              $1
            </span>
          )
        )
      )}
    </div>
  );
}

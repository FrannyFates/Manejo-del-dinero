import { useCallback, useMemo, useState } from 'react';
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
import { formatCurrency } from '../utils/pricing';
import { isSpeechSupported, speakSpanish } from '../utils/speech';

type DifficultyLevel = 1 | 2 | 3;
type ArithmeticOpFilter = 'mixed' | 'add' | 'sub';
type PlaceKey = 'tenThousands' | 'thousands' | 'hundreds' | 'tens';

interface PlaceMeta {
  key: PlaceKey;
  title: string;
  shortLabel: string;
  value: number;
  currency: CurrencyOption;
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
];

type DigitMap = Record<PlaceKey, number>;
type BoolMap = Record<PlaceKey, boolean>;

const ZERO_DIGITS: DigitMap = {
  tenThousands: 0,
  thousands: 0,
  hundreds: 0,
  tens: 0,
};

const FALSE_FLAGS: BoolMap = {
  tenThousands: false,
  thousands: false,
  hundreds: false,
  tens: false,
};

interface AlgorithmChallenge {
  operator: 'add' | 'sub';
  activeKeys: PlaceKey[];
  topDigits: DigitMap;
  bottomDigits: DigitMap;
  topAmount: number;
  bottomAmount: number;
  expectedTotal: number;
  expectedDigits: DigitMap;
}

function digitsToAmount(digits: DigitMap): number {
  return (
    digits.tenThousands * 10000 +
    digits.thousands * 1000 +
    digits.hundreds * 100 +
    digits.tens * 10
  );
}

function amountToDigits(amount: number): DigitMap {
  return {
    tenThousands: Math.floor(amount / 10000),
    thousands: Math.floor((amount % 10000) / 1000),
    hundreds: Math.floor((amount % 1000) / 100),
    tens: Math.floor((amount % 100) / 10),
  };
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateAlgorithmChallenge(
  level: DifficultyLevel,
  opFilter: ArithmeticOpFilter,
  previousExpected?: number
): AlgorithmChallenge {
  const activeKeys: PlaceKey[] =
    level === 3
      ? ['tenThousands', 'thousands', 'hundreds', 'tens']
      : ['thousands', 'hundreds', 'tens'];

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const operator: 'add' | 'sub' =
      opFilter === 'mixed' ? (Math.random() > 0.5 ? 'add' : 'sub') : opFilter;

    const top: DigitMap = { ...ZERO_DIGITS };
    const bottom: DigitMap = { ...ZERO_DIGITS };

    if (level === 1) {
      // Nivel 1: 3 columnas ($1.000, $100, $10), SIN canje ni préstamo
      if (operator === 'add') {
        top.thousands = randInt(1, 5);
        bottom.thousands = randInt(1, 9 - top.thousands);
        top.hundreds = randInt(1, 6);
        bottom.hundreds = randInt(1, 9 - top.hundreds);
        top.tens = randInt(1, 6);
        bottom.tens = randInt(1, 9 - top.tens);
      } else {
        top.thousands = randInt(3, 8);
        bottom.thousands = randInt(1, top.thousands - 1);
        top.hundreds = randInt(3, 9);
        bottom.hundreds = randInt(1, top.hundreds - 1);
        top.tens = randInt(3, 9);
        bottom.tens = randInt(1, top.tens - 1);
      }
    } else if (level === 2) {
      // Nivel 2: 3 columnas ($1.000, $100, $10), CON 1 canje o préstamo claro
      const carryOnTens = Math.random() > 0.4;
      if (operator === 'add') {
        if (carryOnTens) {
          top.tens = randInt(5, 9);
          bottom.tens = randInt(10 - top.tens, 9);
          top.hundreds = randInt(1, 4);
          bottom.hundreds = randInt(1, 8 - top.hundreds);
        } else {
          top.tens = randInt(1, 5);
          bottom.tens = randInt(1, 9 - top.tens);
          top.hundreds = randInt(5, 9);
          bottom.hundreds = randInt(10 - top.hundreds, 9);
        }
        top.thousands = randInt(1, 4);
        bottom.thousands = randInt(1, 8 - top.thousands);
      } else {
        if (carryOnTens) {
          top.tens = randInt(1, 4);
          bottom.tens = randInt(top.tens + 2, 9);
          top.hundreds = randInt(4, 8);
          bottom.hundreds = randInt(1, top.hundreds - 2);
        } else {
          top.tens = randInt(4, 9);
          bottom.tens = randInt(1, top.tens - 1);
          top.hundreds = randInt(1, 4);
          bottom.hundreds = randInt(top.hundreds + 2, 9);
        }
        top.thousands = randInt(3, 8);
        bottom.thousands = randInt(1, top.thousands - 2);
      }
    } else {
      // Nivel 3: 4 columnas ($10.000, $1.000, $100, $10), con múltiples canjes/préstamos
      if (operator === 'add') {
        top.tens = randInt(5, 9);
        bottom.tens = randInt(10 - top.tens, 9);
        top.hundreds = randInt(4, 9);
        bottom.hundreds = randInt(10 - top.hundreds, 9);
        top.thousands = randInt(2, 7);
        bottom.thousands = randInt(1, 8);
        top.tenThousands = randInt(1, 4);
        bottom.tenThousands = randInt(1, 8 - top.tenThousands);
      } else {
        top.tens = randInt(1, 4);
        bottom.tens = randInt(top.tens + 2, 9);
        top.hundreds = randInt(2, 5);
        bottom.hundreds = randInt(top.hundreds + 1, 9);
        top.thousands = randInt(3, 7);
        bottom.thousands = randInt(1, top.thousands - 1);
        top.tenThousands = randInt(3, 7);
        bottom.tenThousands = randInt(1, top.tenThousands - 1);
      }
    }

    const topAmount = digitsToAmount(top);
    const bottomAmount = digitsToAmount(bottom);
    const expectedTotal =
      operator === 'add' ? topAmount + bottomAmount : topAmount - bottomAmount;

    if (expectedTotal > 0 && expectedTotal !== previousExpected) {
      return {
        operator,
        activeKeys,
        topDigits: top,
        bottomDigits: bottom,
        topAmount,
        bottomAmount,
        expectedTotal,
        expectedDigits: amountToDigits(expectedTotal),
      };
    }
  }

  // Deterministic safe fallback
  const fallbackTop: DigitMap = { tenThousands: 0, thousands: 2, hundreds: 3, tens: 4 };
  const fallbackBot: DigitMap = { tenThousands: 0, thousands: 1, hundreds: 2, tens: 3 };
  return {
    operator: 'add',
    activeKeys: ['thousands', 'hundreds', 'tens'],
    topDigits: fallbackTop,
    bottomDigits: fallbackBot,
    topAmount: 2340,
    bottomAmount: 1230,
    expectedTotal: 3570,
    expectedDigits: { tenThousands: 0, thousands: 3, hundreds: 5, tens: 7 },
  };
}

interface AlgorithmMoneyLabProps {
  level: DifficultyLevel;
  onSuccess: () => void;
  onMistake: () => void;
}

export function AlgorithmMoneyLab({
  level,
  onSuccess,
  onMistake,
}: AlgorithmMoneyLabProps) {
  const speechAvailable = useMemo(() => isSpeechSupported(), []);
  const [opFilter, setOpFilter] = useState<ArithmeticOpFilter>('mixed');
  const [challenge, setChallenge] = useState<AlgorithmChallenge>(() =>
    generateAlgorithmChallenge(level, 'mixed')
  );

  // Working state for pictorial regrouping (carry/borrow) & learner answer digits
  const [workTopDigits, setWorkTopDigits] = useState<DigitMap>(
    () => challenge.topDigits
  );
  const [carryIn, setCarryIn] = useState<DigitMap>(ZERO_DIGITS);
  const [exchangedOut, setExchangedOut] = useState<BoolMap>(FALSE_FLAGS);
  const [resultDigits, setResultDigits] = useState<DigitMap>(ZERO_DIGITS);
  const [showSumHelp, setShowSumHelp] = useState(true);
  const [activeColumn, setActiveColumn] = useState<PlaceKey>('tens');
  const [feedback, setFeedback] = useState<{
    status: 'correct' | 'hint';
    message: string;
  } | null>(null);

  const resetWorkingState = useCallback((nextChallenge: AlgorithmChallenge) => {
    setChallenge(nextChallenge);
    setWorkTopDigits({ ...nextChallenge.topDigits });
    setCarryIn({ ...ZERO_DIGITS });
    setExchangedOut({ ...FALSE_FLAGS });
    setResultDigits({ ...ZERO_DIGITS });
    setActiveColumn('tens');
    setFeedback(null);
  }, []);

  // Sync when difficulty changes from parent
  const [trackedLevel, setTrackedLevel] = useState<DifficultyLevel>(level);
  if (trackedLevel !== level) {
    setTrackedLevel(level);
    const next = generateAlgorithmChallenge(level, opFilter);
    resetWorkingState(next);
  }

  const startNextChallenge = useCallback(
    (nextOpFilter: ArithmeticOpFilter = opFilter) => {
      const next = generateAlgorithmChallenge(
        level,
        nextOpFilter,
        challenge.expectedTotal
      );
      resetWorkingState(next);
    },
    [level, opFilter, challenge.expectedTotal, resetWorkingState]
  );

  const handleOpFilterChange = (nextFilter: ArithmeticOpFilter) => {
    setOpFilter(nextFilter);
    startNextChallenge(nextFilter);
  };

  const handleResetCurrent = () => {
    setWorkTopDigits({ ...challenge.topDigits });
    setCarryIn({ ...ZERO_DIGITS });
    setExchangedOut({ ...FALSE_FLAGS });
    setResultDigits({ ...ZERO_DIGITS });
    setActiveColumn('tens');
    setFeedback(null);
  };

  const activePlaces = useMemo(
    () => ALL_PLACES.filter((p) => challenge.activeKeys.includes(p.key)),
    [challenge.activeKeys]
  );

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

  // Addition pictorial carry: group 10 from `key` into +1 of left neighbor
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

  // Subtraction pictorial borrow: take 1 from left neighbor and add +10 to `key`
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
    if (learnerTotal === challenge.expectedTotal) {
      const symbol = challenge.operator === 'add' ? '+' : '−';
      setFeedback({
        status: 'correct',
        message: `¡Excelente! Resolviste el algoritmo completo: ${formatCurrency(
          challenge.topAmount
        )} ${symbol} ${formatCurrency(challenge.bottomAmount)} = ${formatCurrency(
          challenge.expectedTotal
        )}.`,
      });
      onSuccess();
      return;
    }

    onMistake();

    // Find the first mismatch from right to left to guide the learner column-by-column
    const rightToLeft = [...activePlaces].reverse();
    const firstWrong = rightToLeft.find(
      (p) => resultDigits[p.key] !== challenge.expectedDigits[p.key]
    );

    if (firstWrong) {
      const expectedD = challenge.expectedDigits[firstWrong.key];
      const topVal = workTopDigits[firstWrong.key] + carryIn[firstWrong.key];
      const botVal = challenge.bottomDigits[firstWrong.key];

      if (challenge.operator === 'sub' && topVal < botVal) {
        setActiveColumn(firstWrong.key);
        setFeedback({
          status: 'hint',
          message: `Revisa la columna de ${firstWrong.title} (${firstWrong.shortLabel}): tienes ${topVal} y debes restar ${botVal}. Usa "Pedir 1" a la columna de la izquierda para sumar 10 aquí.`,
        });
        return;
      }

      if (
        challenge.operator === 'add' &&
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
        } y corresponden ${expectedD} piezas en el resultado.`,
      });
      return;
    }

    setFeedback({
      status: 'hint',
      message: `Tu resultado marca ${formatCurrency(
        learnerTotal
      )}. Revisa cada columna de derecha a izquierda.`,
    });
  };

  const activePlaceMeta =
    activePlaces.find((p) => p.key === activeColumn) ??
    activePlaces[activePlaces.length - 1];

  return (
    <div className="space-y-6">
      {/* Header Card with Operation Filter & Audio */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Algoritmo de suma y resta con billetes y monedas
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Resuelve columna por columna, siempre desde la derecha ($10) hacia la izquierda, usando el material pictórico.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                { id: 'mixed', label: 'Mixto' },
                { id: 'add', label: 'Solo sumas (+)' },
                { id: 'sub', label: 'Solo restas (−)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleOpFilterChange(opt.id)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  opFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {speechAvailable && (
            <button
              type="button"
              onClick={() => {
                const verb = challenge.operator === 'add' ? 'Suma' : 'Resta';
                const prep = challenge.operator === 'add' ? 'más' : 'menos';
                speakSpanish(
                  `${verb} ${formatCurrency(challenge.topAmount)} ${prep} ${formatCurrency(
                    challenge.bottomAmount
                  )}. Empieza por la columna de la derecha, las monedas de $10.`
                );
              }}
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
                Ocultar total
              </>
            ) : (
              <>
                <Eye className="h-4 w-4" />
                Ver total
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Pictorial Vertical Algorithm Board */}
      <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        {/* Operation Summary Strip + Right-to-Left Guide */}
        <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2 font-mono text-2xl font-bold text-slate-900 tabular-nums sm:text-3xl">
            <span>{formatCurrency(challenge.topAmount)}</span>
            <span
              className={
                challenge.operator === 'add' ? 'text-emerald-700' : 'text-amber-700'
              }
            >
              {challenge.operator === 'add' ? '+' : '−'}
            </span>
            <span>{formatCurrency(challenge.bottomAmount)}</span>
            <span className="text-slate-400">=</span>
            <span className="text-blue-700">
              {showSumHelp ? formatCurrency(learnerTotal) : '$ • • •'}
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <span>
              Columna activa:{' '}
              <strong className="text-blue-800">
                {activePlaceMeta.title} ({activePlaceMeta.shortLabel})
              </strong>
            </span>
            <button
              type="button"
              onClick={handleResetCurrent}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reiniciar
            </button>
          </div>
        </div>

        {/* Horizontal Scroll Wrapper preserves true vertical place-value alignment on all viewports */}
        <div className="overflow-x-auto pb-2">
          <div
            className={`grid gap-3 ${
              activePlaces.length === 4 ? 'min-w-[780px] grid-cols-4' : 'min-w-[620px] grid-cols-3'
            }`}
          >
            {activePlaces.map((place, colIdx) => {
              const isFocused = activeColumn === place.key;
              const initialTop = challenge.topDigits[place.key];
              const currentTop = workTopDigits[place.key];
              const botDigit = challenge.bottomDigits[place.key];
              const carriedIntoHere = carryIn[place.key];
              const wasExchanged = exchangedOut[place.key];
              const hasLeftNeighbor = colIdx > 0;
              const leftPlace = hasLeftNeighbor ? activePlaces[colIdx - 1] : null;

              const rawAddSum = currentTop + botDigit + carriedIntoHere;
              const canExchangeAdd =
                challenge.operator === 'add' &&
                hasLeftNeighbor &&
                rawAddSum >= 10 &&
                !wasExchanged;

              const needsBorrowSub =
                challenge.operator === 'sub' &&
                hasLeftNeighbor &&
                currentTop < botDigit &&
                leftPlace !== null &&
                workTopDigits[leftPlace.key] > 0;

              const displayTopCount = currentTop + carriedIntoHere;
              const effectiveTopAfterExchange =
                challenge.operator === 'add' && wasExchanged
                  ? Math.max(0, displayTopCount - 10)
                  : displayTopCount;
              const resultDigit = resultDigits[place.key];

              return (
                <div
                  key={place.key}
                  onClick={() => setActiveColumn(place.key)}
                  className={`flex flex-col rounded-xl border p-3.5 transition-colors ${
                    isFocused
                      ? 'border-blue-600 bg-blue-50/25'
                      : 'border-slate-200 bg-slate-50/40'
                  }`}
                >
                  {/* Column Place Header */}
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                    <div>
                      <p className="font-display text-sm font-semibold text-slate-900">
                        {place.title}
                      </p>
                      <p className="font-mono text-xs text-slate-500 tabular-nums">
                        {place.shortLabel}
                      </p>
                    </div>
                    <img
                      src={place.currency.imageSrc}
                      alt={place.currency.name}
                      className={
                        place.currency.kind === 'bill'
                          ? 'h-7 w-14 rounded-xs object-cover object-left shadow-xs'
                          : 'h-8 w-8 object-contain'
                      }
                    />
                  </div>

                  {/* Reserve / Borrow Annotation Slot */}
                  <div className="mt-2.5 flex min-h-[28px] items-center justify-between rounded-md bg-white px-2.5 py-1 text-xs border border-slate-200/80">
                    {challenge.operator === 'add' ? (
                      carriedIntoHere > 0 ? (
                        <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                          +{carriedIntoHere} reserva que llevas
                        </span>
                      ) : wasExchanged ? (
                        <span className="font-mono font-medium text-blue-700 tabular-nums">
                          Canjeado (−10 → +1 izq.)
                        </span>
                      ) : (
                        <span className="text-slate-400">Sin reserva</span>
                      )
                    ) : currentTop !== initialTop ? (
                      <span className="font-mono font-semibold text-amber-800 tabular-nums">
                        Antes {initialTop} → ahora {currentTop}
                      </span>
                    ) : (
                      <span className="text-slate-400">Cantidad arriba</span>
                    )}
                  </div>

                  {/* ROW 1: Top Number + Pictorial Coins/Bills */}
                  <div className="mt-2.5 rounded-lg border border-slate-200 bg-white p-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-slate-500">
                        1. Arriba
                      </span>
                      <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                        {effectiveTopAfterExchange}
                      </span>
                    </div>
                    <PictorialStack
                      count={effectiveTopAfterExchange}
                      currency={place.currency}
                      emptyText="0"
                    />
                  </div>

                  {/* ROW 2: Operator + Bottom Number + Pictorial Coins/Bills */}
                  <div className="mt-2 rounded-lg border border-slate-200 bg-white p-2.5">
                    <div className="flex items-center justify-between">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold ${
                          challenge.operator === 'add'
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {challenge.operator === 'add' ? (
                          <>
                            <Plus className="h-3.5 w-3.5" /> Sumar
                          </>
                        ) : (
                          <>
                            <Minus className="h-3.5 w-3.5" /> Restar
                          </>
                        )}
                      </span>
                      <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                        {botDigit}
                      </span>
                    </div>
                    <PictorialStack
                      count={botDigit}
                      currency={place.currency}
                      emptyText="0"
                      muted={challenge.operator === 'sub'}
                    />
                  </div>

                  {/* Interactive Regrouping Action (Canje / Préstamo) when applicable */}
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
                      className={`mt-2 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
                        canExchangeAdd
                          ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                          : 'bg-amber-600 text-white hover:bg-amber-700'
                      }`}
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" />
                      {canExchangeAdd
                        ? `Canjear 10 → +1 a ${leftPlace.shortLabel}`
                        : `Pedir 1 de ${leftPlace.shortLabel} (+10 aquí)`}
                    </button>
                  )}

                  {/* Horizontal Algorithm Line */}
                  <div className="my-3 h-0.5 w-full bg-slate-800 rounded-full" />

                  {/* ROW 3: Learner Result Digit + Interactive Pictorial Pieces */}
                  <div className="rounded-lg border border-blue-200 bg-white p-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-blue-800">
                        Resultado
                      </span>
                      <span className="font-mono text-2xl font-bold text-blue-900 tabular-nums">
                        {resultDigit}
                      </span>
                    </div>

                    <PictorialStack
                      count={resultDigit}
                      currency={place.currency}
                      emptyText="Elige con + o −"
                    />

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          adjustResultDigit(place.key, -1);
                        }}
                        disabled={resultDigit <= 0}
                        aria-label={`Quitar ${place.title} del resultado`}
                        className="flex h-10 w-11 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums">
                        {showSumHelp
                          ? formatCurrency(resultDigit * place.value)
                          : '$ • •'}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          adjustResultDigit(place.key, 1);
                        }}
                        disabled={resultDigit >= 9}
                        aria-label={`Agregar ${place.title} al resultado`}
                        className="flex h-10 w-11 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-900 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Feedback Banner */}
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

        {/* Bottom Action Row */}
        <div className="flex flex-col gap-3 sm:flex-row">
          {feedback?.status === 'correct' ? (
            <button
              type="button"
              onClick={() => startNextChallenge()}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap"
            >
              Siguiente ejercicio
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleCheck}
                className="h-12 flex-1 rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
              >
                Comprobar algoritmo
              </button>
              <button
                type="button"
                onClick={() => startNextChallenge()}
                className="h-12 rounded-xl border border-slate-200 bg-white px-5 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                Otro ejercicio
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

function PictorialStack({
  count,
  currency,
  emptyText,
  muted = false,
}: {
  count: number;
  currency: CurrencyOption;
  emptyText: string;
  muted?: boolean;
}) {
  return (
    <div className="mt-2 flex min-h-[74px] flex-wrap items-center justify-center gap-1 rounded-md border border-slate-100 bg-slate-50/70 p-2">
      {count === 0 ? (
        <span className="text-xs text-slate-400">{emptyText}</span>
      ) : (
        Array.from({ length: count }).map((_, idx) => (
          <img
            key={idx}
            src={currency.imageSrc}
            alt={currency.name}
            className={`${muted ? 'opacity-80' : ''} ${
              currency.kind === 'bill'
                ? 'h-6 w-12 rounded-xs object-cover object-left shadow-xs'
                : 'h-7 w-7 object-contain'
            }`}
          />
        ))
      )}
    </div>
  );
}

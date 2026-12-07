import { useCallback, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Delete,
  Eye,
  EyeOff,
  HelpCircle,
  Minus,
  Plus,
  RotateCcw,
  Undo2,
  Volume2,
} from 'lucide-react';
import {
  CHILEAN_BILLS,
  CHILEAN_COINS,
  CurrencyOption,
  decomposeAmountToItems,
} from '../data/chileanCurrency';
import { formatCurrency } from '../utils/pricing';
import { isSpeechSupported, speakSpanish } from '../utils/speech';
import { AlgorithmMoneyLab } from './AlgorithmMoneyLab';
import { DecimalMoneyLab } from './DecimalMoneyLab';

type PracticeMode = 'decimal' | 'assemble' | 'count' | 'arithmetic' | 'algorithm';
type ArithmeticOpFilter = 'mixed' | 'add' | 'sub';
type DifficultyLevel = 1 | 2 | 3;

interface CountChallenge {
  items: CurrencyOption[];
  exactTotal: number;
}

interface ArithmeticChallenge {
  operator: 'add' | 'sub';
  leftAmount: number;
  rightAmount: number;
  leftItems: CurrencyOption[];
  rightItems: CurrencyOption[];
  expectedResult: number;
}

function generateTargetAmount(level: DifficultyLevel, previousTarget?: number): number {
  let candidate = 1500;
  let attempts = 0;

  while (attempts < 10) {
    if (level === 1) {
      const stepOptions = [100, 500];
      const step = stepOptions[Math.floor(Math.random() * stepOptions.length)];
      const minUnits = step === 500 ? 1 : 5;
      const maxUnits = step === 500 ? 10 : 45;
      const units = Math.floor(Math.random() * (maxUnits - minUnits + 1)) + minUnits;
      candidate = units * step;
    } else if (level === 2) {
      const units = Math.floor(Math.random() * (370 - 24 + 1)) + 24;
      candidate = units * 50;
    } else {
      const units = Math.floor(Math.random() * (4500 - 255 + 1)) + 255;
      candidate = units * 10;
    }

    if (candidate !== previousTarget) break;
    attempts += 1;
  }

  return candidate;
}

function generateCountChallenge(level: DifficultyLevel, previousTotal?: number): CountChallenge {
  let target = 0;
  let items: CurrencyOption[] = [];
  let attempts = 0;

  while (attempts < 15) {
    if (level === 1) {
      const units = Math.floor(Math.random() * 10) + 2;
      target = units * 500 + (Math.random() > 0.5 ? 100 : 0);
    } else if (level === 2) {
      const units = Math.floor(Math.random() * 180) + 30;
      target = units * 50;
    } else {
      const units = Math.floor(Math.random() * 3500) + 350;
      target = units * 10;
    }

    items = decomposeAmountToItems(target);
    if (target !== previousTotal && items.length >= 2 && items.length <= 8) {
      break;
    }
    attempts += 1;
  }

  return { items, exactTotal: target };
}

function generateArithmeticChallenge(
  level: DifficultyLevel,
  opFilter: ArithmeticOpFilter,
  previousExpected?: number
): ArithmeticChallenge {
  let operator: 'add' | 'sub' = 'add';
  let leftAmount = 2000;
  let rightAmount = 1000;
  let leftItems: CurrencyOption[] = [];
  let rightItems: CurrencyOption[] = [];
  let expectedResult = 3000;

  for (let attempts = 0; attempts < 20; attempts += 1) {
    operator =
      opFilter === 'mixed'
        ? Math.random() > 0.5
          ? 'add'
          : 'sub'
        : opFilter;

    if (level === 1) {
      // Nivel 1 (Fácil): múltiplos de $500 o $1.000, pocas piezas (máx 3 por grupo)
      const easyPool = [500, 1000, 1500, 2000, 2500, 3000, 5000];
      const a = easyPool[Math.floor(Math.random() * easyPool.length)];
      const b = easyPool[Math.floor(Math.random() * easyPool.length)];
      if (operator === 'add') {
        leftAmount = a;
        rightAmount = b;
      } else {
        leftAmount = Math.max(a, b);
        rightAmount = Math.min(a, b);
        if (leftAmount === rightAmount) {
          leftAmount = 5000;
          rightAmount = 2000;
        }
      }
    } else if (level === 2) {
      // Nivel 2 (Medio): múltiplos de $100 o $50, hasta $15.000
      const a = (Math.floor(Math.random() * 110) + 15) * 100; // $1.500 a $12.400
      const b = (Math.floor(Math.random() * 55) + 5) * 100; // $500 a $5.900
      if (operator === 'add') {
        leftAmount = a;
        rightAmount = b;
      } else {
        leftAmount = Math.max(a, b);
        rightAmount = Math.min(a, b);
        if (leftAmount === rightAmount) {
          leftAmount = a + 500;
        }
      }
    } else {
      // Nivel 3 (Avanzado): múltiplos de $10 con monedas de $10, $50, $100, $500 y billetes hasta $20.000
      const a = (Math.floor(Math.random() * 2200) + 350) * 10; // $3.500 a $25.500
      const b = (Math.floor(Math.random() * 1400) + 120) * 10; // $1.200 a $15.200
      if (operator === 'add') {
        leftAmount = a;
        rightAmount = b;
      } else {
        leftAmount = Math.max(a, b);
        rightAmount = Math.min(a, b);
        if (leftAmount === rightAmount) {
          leftAmount = a + 450;
        }
      }
    }

    expectedResult =
      operator === 'add' ? leftAmount + rightAmount : leftAmount - rightAmount;
    leftItems = decomposeAmountToItems(leftAmount);
    rightItems = decomposeAmountToItems(rightAmount);

    const maxPieces = level === 1 ? 4 : level === 2 ? 7 : 9;
    if (
      expectedResult > 0 &&
      expectedResult !== previousExpected &&
      leftItems.length <= maxPieces &&
      rightItems.length <= maxPieces
    ) {
      break;
    }
  }

  return {
    operator,
    leftAmount,
    rightAmount,
    leftItems,
    rightItems,
    expectedResult,
  };
}

export function MoneyPracticeWorkspace() {
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('decimal');
  const [level, setLevel] = useState<DifficultyLevel>(1);
  const speechAvailable = isSpeechSupported();

  const [correctCount, setCorrectCount] = useState(0);
  const [streakCount, setStreakCount] = useState(0);

  // Mode 1: Assemble target amount
  const [targetAmount, setTargetAmount] = useState<number>(() => generateTargetAmount(1));
  const [selectedItems, setSelectedItems] = useState<CurrencyOption[]>([]);
  const [showRunningTotal, setShowRunningTotal] = useState(true);
  const [assembleResult, setAssembleResult] = useState<{
    status: 'correct' | 'hint';
    message: string;
  } | null>(null);

  // Mode 2: Count presented money
  const [countChallenge, setCountChallenge] = useState<CountChallenge>(() =>
    generateCountChallenge(1)
  );
  const [countInput, setCountInput] = useState('');
  const [showStepHint, setShowStepHint] = useState(false);
  const [countResult, setCountResult] = useState<{
    status: 'correct' | 'hint';
    message: string;
  } | null>(null);

  // Mode 3: Arithmetic (Additions and Subtractions with Money)
  const [opFilter, setOpFilter] = useState<ArithmeticOpFilter>('mixed');
  const [arithmeticChallenge, setArithmeticChallenge] = useState<ArithmeticChallenge>(() =>
    generateArithmeticChallenge(1, 'mixed')
  );
  const [arithmeticInput, setArithmeticInput] = useState('');
  const [showArithmeticHint, setShowArithmeticHint] = useState(false);
  const [arithmeticResult, setArithmeticResult] = useState<{
    status: 'correct' | 'hint';
    message: string;
  } | null>(null);

  const currentAssembledSum = useMemo(
    () => selectedItems.reduce((sum, item) => sum + item.value, 0),
    [selectedItems]
  );

  const startNextAssemble = useCallback(
    (nextLevel: DifficultyLevel = level) => {
      setTargetAmount((prev) => generateTargetAmount(nextLevel, prev));
      setSelectedItems([]);
      setAssembleResult(null);
    },
    [level]
  );

  const startNextCount = useCallback(
    (nextLevel: DifficultyLevel = level) => {
      setCountChallenge((prev) => generateCountChallenge(nextLevel, prev.exactTotal));
      setCountInput('');
      setShowStepHint(false);
      setCountResult(null);
    },
    [level]
  );

  const startNextArithmetic = useCallback(
    (nextLevel: DifficultyLevel = level, nextFilter: ArithmeticOpFilter = opFilter) => {
      setArithmeticChallenge((prev) =>
        generateArithmeticChallenge(nextLevel, nextFilter, prev.expectedResult)
      );
      setArithmeticInput('');
      setShowArithmeticHint(false);
      setArithmeticResult(null);
    },
    [level, opFilter]
  );

  const handleLevelChange = (nextLevel: DifficultyLevel) => {
    setLevel(nextLevel);
    startNextAssemble(nextLevel);
    startNextCount(nextLevel);
    startNextArithmetic(nextLevel, opFilter);
  };

  const handleOpFilterChange = (nextFilter: ArithmeticOpFilter) => {
    setOpFilter(nextFilter);
    startNextArithmetic(level, nextFilter);
  };

  const handleAddCurrencyItem = (option: CurrencyOption) => {
    setSelectedItems((prev) => [...prev, option]);
    if (assembleResult?.status === 'hint') {
      setAssembleResult(null);
    }
  };

  const handleRemoveSelectedAt = (index: number) => {
    setSelectedItems((prev) => prev.filter((_, idx) => idx !== index));
    if (assembleResult?.status === 'hint') {
      setAssembleResult(null);
    }
  };

  const handleUndoSelected = () => {
    setSelectedItems((prev) => prev.slice(0, -1));
    if (assembleResult?.status === 'hint') {
      setAssembleResult(null);
    }
  };

  const handleCheckAssemble = () => {
    if (currentAssembledSum === targetAmount) {
      setAssembleResult({
        status: 'correct',
        message: `¡Muy bien! Juntaste exactamente ${formatCurrency(targetAmount)}.`,
      });
      setCorrectCount((prev) => prev + 1);
      setStreakCount((prev) => prev + 1);
      return;
    }

    setStreakCount(0);
    const diff = targetAmount - currentAssembledSum;
    if (diff > 0) {
      setAssembleResult({
        status: 'hint',
        message: `Llevas ${formatCurrency(currentAssembledSum)}. Te faltan ${formatCurrency(diff)}.`,
      });
    } else {
      setAssembleResult({
        status: 'hint',
        message: `Llevas ${formatCurrency(currentAssembledSum)}. Te pasaste por ${formatCurrency(Math.abs(diff))}. Toca una moneda o billete arriba para quitarlo.`,
      });
    }
  };

  const parsedCountGuess = useMemo(() => {
    const cleaned = countInput.replace(/[^\d]/g, '');
    if (!cleaned) return null;
    const val = parseInt(cleaned, 10);
    return Number.isNaN(val) ? null : val;
  }, [countInput]);

  const handleCheckCount = () => {
    if (parsedCountGuess === null) {
      setCountResult({
        status: 'hint',
        message: 'Escribe los números para poner cuánto dinero hay.',
      });
      return;
    }

    if (parsedCountGuess === countChallenge.exactTotal) {
      setCountResult({
        status: 'correct',
        message: `¡Muy bien! En total hay ${formatCurrency(countChallenge.exactTotal)}.`,
      });
      setCorrectCount((prev) => prev + 1);
      setStreakCount((prev) => prev + 1);
      return;
    }

    setStreakCount(0);
    const diff = countChallenge.exactTotal - parsedCountGuess;
    if (diff > 0) {
      setCountResult({
        status: 'hint',
        message: `Pusiste ${formatCurrency(parsedCountGuess)}. Falta dinero (${formatCurrency(diff)}). Cuenta otra vez las monedas y billetes.`,
      });
    } else {
      setCountResult({
        status: 'hint',
        message: `Pusiste ${formatCurrency(parsedCountGuess)}. Sobra dinero (${formatCurrency(Math.abs(diff))}). Cuenta primero los billetes y después las monedas.`,
      });
    }
  };

  const parsedArithmeticGuess = useMemo(() => {
    const cleaned = arithmeticInput.replace(/[^\d]/g, '');
    if (!cleaned) return null;
    const val = parseInt(cleaned, 10);
    return Number.isNaN(val) ? null : val;
  }, [arithmeticInput]);

  const handleCheckArithmetic = () => {
    if (parsedArithmeticGuess === null) {
      setArithmeticResult({
        status: 'hint',
        message: 'Escribe los números para poner tu respuesta.',
      });
      return;
    }

    if (parsedArithmeticGuess === arithmeticChallenge.expectedResult) {
      const symbol = arithmeticChallenge.operator === 'add' ? '+' : '−';
      setArithmeticResult({
        status: 'correct',
        message: `¡Muy bien! ${formatCurrency(arithmeticChallenge.leftAmount)} ${symbol} ${formatCurrency(arithmeticChallenge.rightAmount)} = ${formatCurrency(arithmeticChallenge.expectedResult)}.`,
      });
      setCorrectCount((prev) => prev + 1);
      setStreakCount((prev) => prev + 1);
      return;
    }

    setStreakCount(0);
    const opWord =
      arithmeticChallenge.operator === 'add'
        ? 'juntar los dos grupos'
        : 'quitar el segundo grupo al primero';
    setArithmeticResult({
      status: 'hint',
      message: `Pusiste ${formatCurrency(parsedArithmeticGuess)}. Recuerda ${opWord}. Toca «Ver ayuda» si quieres ver los números.`,
    });
  };

  const billsInChallenge = useMemo(
    () => countChallenge.items.filter((i) => i.kind === 'bill'),
    [countChallenge.items]
  );
  const coinsInChallenge = useMemo(
    () => countChallenge.items.filter((i) => i.kind === 'coin'),
    [countChallenge.items]
  );

  return (
    <div className="space-y-6">
      {/* Top Practice Controls Bar */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          {/* Exercise Mode Switch */}
          <div
            role="group"
            aria-label="Tipo de ejercicio con dinero"
            className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
          >
            <button
              type="button"
              onClick={() => setPracticeMode('decimal')}
              className={`h-10 rounded-md px-3.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                practiceMode === 'decimal'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              1. Grupos de 10 y ábaco
            </button>
            <button
              type="button"
              onClick={() => setPracticeMode('assemble')}
              className={`h-10 rounded-md px-3.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                practiceMode === 'assemble'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              2. Armar monto
            </button>
            <button
              type="button"
              onClick={() => setPracticeMode('count')}
              className={`h-10 rounded-md px-3.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                practiceMode === 'count'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              3. Contar dinero
            </button>
            <button
              type="button"
              onClick={() => setPracticeMode('algorithm')}
              className={`h-10 rounded-md px-3.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                practiceMode === 'algorithm'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              4. Sumar en columnas
            </button>
            <button
              type="button"
              onClick={() => setPracticeMode('arithmetic')}
              className={`h-10 rounded-md px-3.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                practiceMode === 'arithmetic'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              5. Sumas y restas
            </button>
          </div>

          {/* Difficulty Selector */}
          <div
            role="group"
            aria-label="Nivel de complejidad"
            className="flex items-center gap-1 rounded-lg bg-slate-100 p-1"
          >
            {([1, 2, 3] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => handleLevelChange(lvl)}
                className={`h-10 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  level === lvl
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lvl === 1 ? 'Nivel 1 · Fácil' : lvl === 2 ? 'Nivel 2 · Medio' : 'Nivel 3 · Avanzado'}
              </button>
            ))}
          </div>
        </div>

        {/* Clean Unboxed Progress Metadata */}
        <div className="flex items-center gap-3 text-sm text-slate-600 font-mono tabular-nums shrink-0">
          <span>
            Aciertos: <strong className="text-slate-900">{correctCount}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            Racha: <strong className="text-emerald-700">{streakCount}</strong>
          </span>
        </div>
      </div>

      {/* Mode 1: Decimal System Comprehension with Money */}
      {practiceMode === 'decimal' && (
        <DecimalMoneyLab
          level={level}
          onSuccess={() => {
            setCorrectCount((prev) => prev + 1);
            setStreakCount((prev) => prev + 1);
          }}
          onMistake={() => setStreakCount(0)}
        />
      )}

      {/* Mode 2: Assemble Target Amount */}
      {practiceMode === 'assemble' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left: Target Prompt + Assembled Tray */}
          <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
            <div className="border-b border-slate-200 pb-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-600">
                  Junta esta cantidad de dinero:
                </p>
                {speechAvailable && (
                  <button
                    type="button"
                    onClick={() =>
                      speakSpanish(
                        `Junta ${formatCurrency(targetAmount)}. Toca las monedas y billetes de la derecha.`
                      )
                    }
                    className="flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-blue-700" />
                    Escuchar
                  </button>
                )}
              </div>
              <p className="mt-2 font-mono text-4xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-5xl">
                {formatCurrency(targetAmount)}
              </p>
            </div>

            {/* Running Total Toggle + Value */}
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3">
              <div>
                <p className="text-xs font-medium text-slate-500">Dinero que llevas</p>
                <p className="mt-0.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  {showRunningTotal ? formatCurrency(currentAssembledSum) : '$ • • •'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRunningTotal((prev) => !prev)}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                {showRunningTotal ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    Ocultar suma
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    Ver suma
                  </>
                )}
              </button>
            </div>

            {/* Visual Tray of Selected Money */}
            <div>
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-600">
                  Tus billetes y monedas elegidos ({selectedItems.length})
                </p>
                <div className="flex items-center gap-1.5">
                  {selectedItems.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={handleUndoSelected}
                        className="flex h-8 items-center gap-1 rounded-md border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Undo2 className="h-3.5 w-3.5" />
                        Deshacer
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedItems([]);
                          setAssembleResult(null);
                        }}
                        className="flex h-8 items-center gap-1 rounded-md border border-slate-200 px-2.5 text-xs font-medium text-red-700 hover:bg-red-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Cero
                      </button>
                    </>
                  )}
                </div>
              </div>

              {selectedItems.length === 0 ? (
                <div className="mt-3 rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
                  Toca las monedas y billetes de la derecha.
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedItems.map((item, idx) => (
                    <button
                      key={`${item.id}-${idx}`}
                      type="button"
                      onClick={() => handleRemoveSelectedAt(idx)}
                      title={`Quitar ${item.name}`}
                      className="group flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 transition-colors hover:border-red-300 hover:bg-red-50"
                    >
                      <img
                        src={item.imageSrc}
                        alt={item.name}
                        className={
                          item.kind === 'bill'
                            ? 'h-6 w-12 rounded-xs object-cover object-left'
                            : 'h-6 w-6 object-contain'
                        }
                      />
                      <span className="font-mono text-xs font-semibold text-slate-800 tabular-nums group-hover:text-red-800">
                        {formatCurrency(item.value)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Result Banner */}
            {assembleResult && (
              <div
                className={`rounded-lg border p-4 text-sm ${
                  assembleResult.status === 'correct'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-amber-200 bg-amber-50 text-amber-900'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-start gap-2.5">
                    {assembleResult.status === 'correct' && (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                    )}
                    <p className="font-medium leading-relaxed">{assembleResult.message}</p>
                  </div>
                  {speechAvailable && (
                    <button
                      type="button"
                      onClick={() => speakSpanish(assembleResult.message)}
                      className="flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-blue-700" />
                      Escuchar
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
              {assembleResult?.status === 'correct' ? (
                <button
                  type="button"
                  onClick={() => startNextAssemble()}
                  className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap"
                >
                  Siguiente ejercicio
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleCheckAssemble}
                    className="h-12 flex-1 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
                  >
                    Revisar mi respuesta
                  </button>
                  <button
                    type="button"
                    onClick={() => startNextAssemble()}
                    className="h-12 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    Otro número
                  </button>
                </>
              )}
            </div>
          </section>

          {/* Right: Clickable Coins & Banknotes Palette */}
          <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-900">
                Toca las monedas y billetes para sumar
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Puedes tocar el mismo dinero varias veces.
              </p>
            </div>

            <div>
              <h3 className="mb-3 text-xs font-semibold tracking-wide text-slate-500">
                Billetes chilenos
              </h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {CHILEAN_BILLS.map((bill) => (
                  <button
                    key={bill.id}
                    type="button"
                    onClick={() => handleAddCurrencyItem(bill)}
                    className="group flex flex-col items-center rounded-xl border border-slate-200 bg-white p-3 transition-all duration-150 hover:border-blue-500 hover:bg-blue-50/40 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                  >
                    <div className="aspect-[16/8] w-full overflow-hidden rounded-md bg-slate-50">
                      <img
                        src={bill.imageSrc}
                        alt={bill.name}
                        className="h-full w-full object-cover object-left transition-transform duration-150 group-hover:scale-[1.03]"
                      />
                    </div>
                    <span className="mt-2 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {bill.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-200 pt-5">
              <h3 className="mb-3 text-xs font-semibold tracking-wide text-slate-500">
                Monedas chilenas
              </h3>
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                {CHILEAN_COINS.map((coin) => (
                  <button
                    key={coin.id}
                    type="button"
                    onClick={() => handleAddCurrencyItem(coin)}
                    className="group flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-3 transition-all duration-150 hover:border-blue-500 hover:bg-blue-50/40 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                  >
                    <div className="flex h-14 w-14 items-center justify-center">
                      <img
                        src={coin.imageSrc}
                        alt={coin.name}
                        className="h-12 w-12 object-contain transition-transform duration-150 group-hover:scale-105"
                      />
                    </div>
                    <span className="mt-2 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {coin.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Mode 2: Count Presented Money & Enter Exact Total */}
      {practiceMode === 'count' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left: Money Shown on the Table */}
          <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-slate-900">
                  ¿Cuánto dinero hay aquí?
                </h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  Cuenta los billetes y monedas. Luego escribe el total.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {speechAvailable && (
                  <button
                    type="button"
                    onClick={() =>
                      speakSpanish(
                        'Cuenta los billetes y monedas. Luego escribe cuánto dinero hay en total.'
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
                  onClick={() => setShowStepHint((prev) => !prev)}
                  className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <HelpCircle className="h-4 w-4" />
                  {showStepHint ? 'Ocultar ayuda' : 'Ver ayuda'}
                </button>
              </div>
            </div>

            {billsInChallenge.length > 0 && (
              <div>
                <p className="mb-3 text-xs font-semibold text-slate-500">
                  Billetes entregados ({billsInChallenge.length})
                </p>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                  {billsInChallenge.map((bill, idx) => (
                    <div
                      key={`${bill.id}-${idx}`}
                      className="flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                    >
                      <div className="aspect-[16/8] w-full overflow-hidden rounded-md bg-white">
                        <img
                          src={bill.imageSrc}
                          alt={bill.name}
                          className="h-full w-full object-cover object-left"
                        />
                      </div>
                      <span className="mt-2 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(bill.value)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {coinsInChallenge.length > 0 && (
              <div className={billsInChallenge.length > 0 ? 'border-t border-slate-200 pt-5' : ''}>
                <p className="mb-3 text-xs font-semibold text-slate-500">
                  Monedas entregadas ({coinsInChallenge.length})
                </p>
                <div className="flex flex-wrap gap-3">
                  {coinsInChallenge.map((coin, idx) => (
                    <div
                      key={`${coin.id}-${idx}`}
                      className="flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3"
                    >
                      <img
                        src={coin.imageSrc}
                        alt={coin.name}
                        className="h-14 w-14 object-contain"
                      />
                      <span className="mt-2 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(coin.value)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {showStepHint && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 space-y-1.5 font-mono tabular-nums">
                <p className="font-sans font-semibold text-slate-900">
                  Pista para sumar paso a paso:
                </p>
                {billsInChallenge.length > 0 && (
                  <p>
                    Billetes: {billsInChallenge.map((b) => formatCurrency(b.value)).join(' + ')} ={' '}
                    <strong>
                      {formatCurrency(
                        billsInChallenge.reduce((sum, b) => sum + b.value, 0)
                      )}
                    </strong>
                  </p>
                )}
                {coinsInChallenge.length > 0 && (
                  <p>
                    Monedas: {coinsInChallenge.map((c) => formatCurrency(c.value)).join(' + ')} ={' '}
                    <strong>
                      {formatCurrency(
                        coinsInChallenge.reduce((sum, c) => sum + c.value, 0)
                      )}
                    </strong>
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Right: Answer Input + Accessible On-Screen Keypad */}
          <aside className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
            <div>
              <label
                htmlFor="count-answer-input"
                className="block font-display text-lg font-semibold text-slate-900"
              >
                Escribe cuánto dinero hay ($)
              </label>
              <p className="mt-0.5 text-xs text-slate-500">
                Usa tu teclado o toca los números de abajo.
              </p>

              <div className="mt-3 flex items-center rounded-xl border border-slate-300 bg-slate-50 px-4 h-14 focus-within:border-blue-700 focus-within:bg-white">
                <span className="font-mono text-xl font-semibold text-slate-500 mr-2">$</span>
                <input
                  id="count-answer-input"
                  type="text"
                  inputMode="numeric"
                  value={
                    parsedCountGuess !== null
                      ? parsedCountGuess.toLocaleString('es-CL')
                      : ''
                  }
                  onChange={(e) => {
                    const digits = e.target.value.replace(/[^\d]/g, '');
                    setCountInput(digits);
                    if (countResult?.status === 'hint') setCountResult(null);
                  }}
                  placeholder="0"
                  className="w-full bg-transparent font-mono text-2xl font-bold text-slate-900 tabular-nums focus:outline-none"
                />
              </div>
            </div>

            <NumericKeypad
              onDigit={(digit) => {
                setCountInput((prev) => {
                  if (digit === '0' && prev.length === 0) return prev;
                  return prev.length < 7 ? prev + digit : prev;
                });
                if (countResult?.status === 'hint') setCountResult(null);
              }}
              onClear={() => {
                setCountInput('');
                setCountResult(null);
              }}
              onBackspace={() => {
                setCountInput((prev) => prev.slice(0, -1));
                if (countResult?.status === 'hint') setCountResult(null);
              }}
            />

            {countResult && (
              <div
                className={`rounded-lg border p-4 text-sm ${
                  countResult.status === 'correct'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-amber-200 bg-amber-50 text-amber-900'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-start gap-2.5">
                    {countResult.status === 'correct' && (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                    )}
                    <p className="font-medium leading-relaxed">{countResult.message}</p>
                  </div>
                  {speechAvailable && (
                    <button
                      type="button"
                      onClick={() => speakSpanish(countResult.message)}
                      className="flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-blue-700" />
                      Escuchar
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2.5 sm:flex-row">
              {countResult?.status === 'correct' ? (
                <button
                  type="button"
                  onClick={() => startNextCount()}
                  className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap"
                >
                  Siguiente ejercicio
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleCheckCount}
                    className="h-12 flex-1 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
                  >
                    Revisar mi respuesta
                  </button>
                  <button
                    type="button"
                    onClick={() => startNextCount()}
                    className="h-12 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    Otro ejercicio
                  </button>
                </>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Mode 3: Additions & Subtractions with Money across 3 Complexity Levels */}
      {practiceMode === 'arithmetic' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left: Visual Money Addition or Subtraction Stage */}
          <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-slate-900">
                  {arithmeticChallenge.operator === 'add'
                    ? 'Suma estos dos grupos'
                    : 'Resta el segundo grupo al primero'}
                </h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  {arithmeticChallenge.operator === 'add'
                    ? 'Junta el primer grupo con el segundo. ¿Cuánto dinero tienes en total?'
                    : 'Tienes el primer dinero. Pagas el segundo dinero. ¿Cuánto te queda?'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {speechAvailable && (
                  <button
                    type="button"
                    onClick={() =>
                      speakSpanish(
                        arithmeticChallenge.operator === 'add'
                          ? `Tienes ${formatCurrency(
                              arithmeticChallenge.leftAmount
                            )}. Te dan ${formatCurrency(
                              arithmeticChallenge.rightAmount
                            )}. ¿Cuánto dinero tienes en total?`
                          : `Tienes ${formatCurrency(
                              arithmeticChallenge.leftAmount
                            )}. Pagas ${formatCurrency(
                              arithmeticChallenge.rightAmount
                            )}. ¿Cuánto dinero te queda?`
                      )
                    }
                    className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <Volume2 className="h-4 w-4 text-blue-700" />
                    Escuchar
                  </button>
                )}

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

                <button
                  type="button"
                  onClick={() => setShowArithmeticHint((prev) => !prev)}
                  className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <HelpCircle className="h-4 w-4" />
                  {showArithmeticHint ? 'Ocultar ayuda' : 'Ver ayuda'}
                </button>
              </div>
            </div>

            {/* Group A */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-700">
                  {arithmeticChallenge.operator === 'add'
                    ? '1. Dinero inicial'
                    : '1. Dinero que tienes'}
                </p>
                {showArithmeticHint && (
                  <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    = {formatCurrency(arithmeticChallenge.leftAmount)}
                  </span>
                )}
              </div>
              <CurrencyVisualList items={arithmeticChallenge.leftItems} />
            </div>

            {/* Clear Mathematical Operator Divider */}
            <div className="flex items-center justify-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <div
                className={`flex h-11 items-center gap-2 rounded-lg border px-4 text-sm font-semibold ${
                  arithmeticChallenge.operator === 'add'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                {arithmeticChallenge.operator === 'add' ? (
                  <>
                    <Plus className="h-5 w-5" />
                    <span>Más (sumar)</span>
                  </>
                ) : (
                  <>
                    <Minus className="h-5 w-5" />
                    <span>Menos (restar)</span>
                  </>
                )}
              </div>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            {/* Group B */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-700">
                  {arithmeticChallenge.operator === 'add'
                    ? '2. Dinero que sumas'
                    : '2. Dinero que pagas o restas'}
                </p>
                {showArithmeticHint && (
                  <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    = {formatCurrency(arithmeticChallenge.rightAmount)}
                  </span>
                )}
              </div>
              <CurrencyVisualList items={arithmeticChallenge.rightItems} />
            </div>

            {showArithmeticHint && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-sm text-slate-800 tabular-nums">
                <span className="font-sans text-xs font-semibold text-slate-600 block mb-1">
                  Operación en números:
                </span>
                {formatCurrency(arithmeticChallenge.leftAmount)}{' '}
                {arithmeticChallenge.operator === 'add' ? '+' : '−'}{' '}
                {formatCurrency(arithmeticChallenge.rightAmount)} = ?
              </div>
            )}
          </section>

          {/* Right: Answer Box + On-Screen Keypad */}
          <aside className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
            <div>
              <label
                htmlFor="arithmetic-answer-input"
                className="block font-display text-lg font-semibold text-slate-900"
              >
                {arithmeticChallenge.operator === 'add'
                  ? 'Escribe cuánto suma en total ($)'
                  : 'Escribe cuánto dinero queda ($)'}
              </label>
              <p className="mt-0.5 text-xs text-slate-500">
                Usa tu teclado o toca los números de abajo.
              </p>

              <div className="mt-3 flex items-center rounded-xl border border-slate-300 bg-slate-50 px-4 h-14 focus-within:border-blue-700 focus-within:bg-white">
                <span className="font-mono text-xl font-semibold text-slate-500 mr-2">$</span>
                <input
                  id="arithmetic-answer-input"
                  type="text"
                  inputMode="numeric"
                  value={
                    parsedArithmeticGuess !== null
                      ? parsedArithmeticGuess.toLocaleString('es-CL')
                      : ''
                  }
                  onChange={(e) => {
                    const digits = e.target.value.replace(/[^\d]/g, '');
                    setArithmeticInput(digits);
                    if (arithmeticResult?.status === 'hint') setArithmeticResult(null);
                  }}
                  placeholder="0"
                  className="w-full bg-transparent font-mono text-2xl font-bold text-slate-900 tabular-nums focus:outline-none"
                />
              </div>
            </div>

            <NumericKeypad
              onDigit={(digit) => {
                setArithmeticInput((prev) => {
                  if (digit === '0' && prev.length === 0) return prev;
                  return prev.length < 7 ? prev + digit : prev;
                });
                if (arithmeticResult?.status === 'hint') setArithmeticResult(null);
              }}
              onClear={() => {
                setArithmeticInput('');
                setArithmeticResult(null);
              }}
              onBackspace={() => {
                setArithmeticInput((prev) => prev.slice(0, -1));
                if (arithmeticResult?.status === 'hint') setArithmeticResult(null);
              }}
            />

            {arithmeticResult && (
              <div
                className={`rounded-lg border p-4 text-sm ${
                  arithmeticResult.status === 'correct'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-amber-200 bg-amber-50 text-amber-900'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-start gap-2.5">
                    {arithmeticResult.status === 'correct' && (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                    )}
                    <p className="font-medium leading-relaxed">{arithmeticResult.message}</p>
                  </div>
                  {speechAvailable && (
                    <button
                      type="button"
                      onClick={() => speakSpanish(arithmeticResult.message)}
                      className="flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-blue-700" />
                      Escuchar
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2.5 sm:flex-row">
              {arithmeticResult?.status === 'correct' ? (
                <button
                  type="button"
                  onClick={() => startNextArithmetic()}
                  className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap"
                >
                  Siguiente ejercicio
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleCheckArithmetic}
                    className="h-12 flex-1 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
                  >
                    Revisar mi respuesta
                  </button>
                  <button
                    type="button"
                    onClick={() => startNextArithmetic()}
                    className="h-12 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    Otro ejercicio
                  </button>
                </>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Mode 5: Vertical Pictorial Algorithm with Chilean Bills and Coins */}
      {practiceMode === 'algorithm' && (
        <AlgorithmMoneyLab
          level={level}
          onSuccess={() => {
            setCorrectCount((prev) => prev + 1);
            setStreakCount((prev) => prev + 1);
          }}
          onMistake={() => setStreakCount(0)}
        />
      )}
    </div>
  );
}

function CurrencyVisualList({ items }: { items: CurrencyOption[] }) {
  const bills = items.filter((i) => i.kind === 'bill');
  const coins = items.filter((i) => i.kind === 'coin');

  return (
    <div className="space-y-3">
      {bills.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {bills.map((bill, idx) => (
            <div
              key={`${bill.id}-${idx}`}
              className="flex flex-col items-center rounded-lg border border-slate-200 bg-white p-2.5"
            >
              <div className="aspect-[16/8] w-full overflow-hidden rounded bg-slate-50">
                <img
                  src={bill.imageSrc}
                  alt={bill.name}
                  className="h-full w-full object-cover object-left"
                />
              </div>
              <span className="mt-1.5 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                {formatCurrency(bill.value)}
              </span>
            </div>
          ))}
        </div>
      )}

      {coins.length > 0 && (
        <div className="flex flex-wrap gap-2.5">
          {coins.map((coin, idx) => (
            <div
              key={`${coin.id}-${idx}`}
              className="flex flex-col items-center rounded-lg border border-slate-200 bg-white px-3 py-2"
            >
              <img
                src={coin.imageSrc}
                alt={coin.name}
                className="h-12 w-12 object-contain"
              />
              <span className="mt-1 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                {formatCurrency(coin.value)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface NumericKeypadProps {
  onDigit: (digit: string) => void;
  onClear: () => void;
  onBackspace: () => void;
}

function NumericKeypad({ onDigit, onClear, onBackspace }: NumericKeypadProps) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
        <button
          key={digit}
          type="button"
          onClick={() => onDigit(digit)}
          className="h-12 rounded-lg border border-slate-200 bg-slate-50 font-mono text-lg font-semibold text-slate-900 transition-colors hover:bg-slate-100 active:bg-slate-200"
        >
          {digit}
        </button>
      ))}
      <button
        type="button"
        onClick={onClear}
        className="h-12 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100"
      >
        Limpiar
      </button>
      <button
        type="button"
        onClick={() => onDigit('0')}
        className="h-12 rounded-lg border border-slate-200 bg-slate-50 font-mono text-lg font-semibold text-slate-900 transition-colors hover:bg-slate-100 active:bg-slate-200"
      >
        0
      </button>
      <button
        type="button"
        onClick={onBackspace}
        aria-label="Borrar último número"
        className="flex h-12 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
      >
        <Delete className="h-5 w-5" />
      </button>
    </div>
  );
}

import { useCallback, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Minus,
  Plus,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import {
  CHILEAN_BILLS,
  CHILEAN_COINS,
  CurrencyOption,
  decomposeAmountToItems,
} from '../data/chileanCurrency';
import { formatCurrency } from '../utils/pricing';
import { PLACE_COLOR_THEMES } from '../utils/placeColors';
import { isSpeechSupported, speakSpanish } from '../utils/speech';
import {
  ABACUS_COLUMNS,
  AbacusColumnControl,
  AbacusColumnKey,
  AbacusColumnVisual,
  AbacusCounts,
  AbacusJumpHighlight,
  DecimalAbacus,
} from './DecimalAbacus';

type DifficultyLevel = 1 | 2 | 3;
type DecimalSubTab = 'explore' | 'practice' | 'abacus';

interface EquivalenceRule {
  id: string;
  title: string;
  description: string;
  unitCurrency: CurrencyOption;
  requiredCount: number;
  resultCurrency: CurrencyOption;
  placeLabel: string;
  sourceCol: AbacusColumnKey;
  targetCol: AbacusColumnKey;
  beadsPerUnit: number;
  changesColumn: boolean;
  sourceName: string;
  targetName: string;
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
    sourceCol: 'tens',
    targetCol: 'hundreds',
    beadsPerUnit: 1,
    changesColumn: true,
    sourceName: 'Decena (D)',
    targetName: 'Centena (C)',
  },
  {
    id: 'eq-50-to-100',
    title: '2 monedas de $50 = $100',
    description: 'Dos monedas de $50 valen lo mismo que una moneda de $100.',
    unitCurrency: CHILEAN_COINS[1], // $50
    requiredCount: 2,
    resultCurrency: CHILEAN_COINS[3], // $100
    placeLabel: '10 Decenas (D) → 1 Centena (C)',
    sourceCol: 'tens',
    targetCol: 'hundreds',
    beadsPerUnit: 5,
    changesColumn: true,
    sourceName: 'Decena (D)',
    targetName: 'Centena (C)',
  },
  {
    id: 'eq-100-to-1000',
    title: '10 monedas de $100 = $1.000',
    description: 'Diez monedas de $100 valen lo mismo que un billete de $1.000.',
    unitCurrency: CHILEAN_COINS[3], // $100
    requiredCount: 10,
    resultCurrency: CHILEAN_BILLS[0], // $1.000
    placeLabel: '10 Centenas (C) → 1 Unidad de mil (UM)',
    sourceCol: 'hundreds',
    targetCol: 'thousands',
    beadsPerUnit: 1,
    changesColumn: true,
    sourceName: 'Centena (C)',
    targetName: 'Unidad de mil (UM)',
  },
  {
    id: 'eq-500-to-1000',
    title: '2 monedas de $500 = $1.000',
    description: 'Dos monedas de $500 valen lo mismo que un billete de $1.000.',
    unitCurrency: CHILEAN_COINS[4], // $500
    requiredCount: 2,
    resultCurrency: CHILEAN_BILLS[0], // $1.000
    placeLabel: '10 Centenas (C) → 1 Unidad de mil (UM)',
    sourceCol: 'hundreds',
    targetCol: 'thousands',
    beadsPerUnit: 5,
    changesColumn: true,
    sourceName: 'Centena (C)',
    targetName: 'Unidad de mil (UM)',
  },
  {
    id: 'eq-1000-to-10000',
    title: '10 billetes de $1.000 = $10.000',
    description: 'Diez billetes de $1.000 valen lo mismo que un billete de $10.000.',
    unitCurrency: CHILEAN_BILLS[0], // $1.000
    requiredCount: 10,
    resultCurrency: CHILEAN_BILLS[3], // $10.000
    placeLabel: '10 Unidades de mil (UM) → 1 Decena de mil (DM)',
    sourceCol: 'thousands',
    targetCol: 'tenThousands',
    beadsPerUnit: 1,
    changesColumn: true,
    sourceName: 'Unidad de mil (UM)',
    targetName: 'Decena de mil (DM)',
  },
  {
    id: 'eq-5000-to-10000',
    title: '2 billetes de $5.000 = $10.000',
    description: 'Dos billetes de $5.000 valen lo mismo que un billete de $10.000.',
    unitCurrency: CHILEAN_BILLS[2], // $5.000
    requiredCount: 2,
    resultCurrency: CHILEAN_BILLS[3], // $10.000
    placeLabel: '10 Unidades de mil (UM) → 1 Decena de mil (DM)',
    sourceCol: 'thousands',
    targetCol: 'tenThousands',
    beadsPerUnit: 5,
    changesColumn: true,
    sourceName: 'Unidad de mil (UM)',
    targetName: 'Decena de mil (DM)',
  },
  {
    id: 'eq-10000-to-20000',
    title: '2 billetes de $10.000 = $20.000',
    description: 'Dos billetes de $10.000 valen lo mismo que un billete de $20.000.',
    unitCurrency: CHILEAN_BILLS[3], // $10.000
    requiredCount: 2,
    resultCurrency: CHILEAN_BILLS[4], // $20.000
    placeLabel: 'Cambio rápido en Decena de mil (DM)',
    sourceCol: 'tenThousands',
    targetCol: 'tenThousands',
    beadsPerUnit: 1,
    changesColumn: false,
    sourceName: 'Decena de mil (DM)',
    targetName: 'Decena de mil (DM)',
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

const EMPTY_ABACUS: AbacusCounts = {
  tenThousands: 0,
  thousands: 0,
  hundreds: 0,
  tens: 0,
  units: 0,
};

const NEXT_LEFT_COLUMN: Partial<Record<AbacusColumnKey, AbacusColumnKey>> = {
  units: 'tens',
  tens: 'hundreds',
  hundreds: 'thousands',
  thousands: 'tenThousands',
};

function generateDecimalTarget(level: DifficultyLevel, previous?: number): number {
  let candidate = 1200;
  for (let i = 0; i < 12; i += 1) {
    if (level === 1) {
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
      const th = Math.floor(Math.random() * 7) + 1;
      const hu = Math.floor(Math.random() * 8) + 1;
      const te = Math.floor(Math.random() * 8) + 1;
      candidate = th * 1000 + hu * 100 + te * 10;
    } else {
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

  // Sub-tab A: Visual Equivalence Explorer + Abacus
  const [selectedRuleId, setSelectedRuleId] = useState<string>(EQUIVALENCE_RULES[0].id);
  const [filledCount, setFilledCount] = useState<number>(1);
  const [abacusStepView, setAbacusStepView] = useState<'grouped' | 'jumped'>('jumped');

  const activeRule = useMemo(
    () => EQUIVALENCE_RULES.find((r) => r.id === selectedRuleId) ?? EQUIVALENCE_RULES[0],
    [selectedRuleId]
  );

  const isEquivalenceComplete = filledCount >= activeRule.requiredCount;

  const handleSelectRule = (ruleId: string) => {
    setSelectedRuleId(ruleId);
    setFilledCount(1);
    setAbacusStepView('jumped');
  };

  // Compute live abacus state for Sub-tab A
  const exploreAbacusData = useMemo(() => {
    const nextCounts: AbacusCounts = { ...EMPTY_ABACUS };
    const rawBeads = filledCount * activeRule.beadsPerUnit;

    let jumpHighlight: AbacusJumpHighlight | null = null;
    let caption = '';
    let activeColumn: AbacusColumnKey = activeRule.sourceCol;
    const columnVisuals: Partial<Record<AbacusColumnKey, AbacusColumnVisual>> = {};

    if (!isEquivalenceComplete) {
      nextCounts[activeRule.sourceCol] = rawBeads;
      columnVisuals[activeRule.sourceCol] = {
        imageSrc: activeRule.unitCurrency.imageSrc,
        kind: activeRule.unitCurrency.kind,
        label: `${filledCount} × ${formatCurrency(activeRule.unitCurrency.value)}`,
      };
      caption = `Tienes ${rawBeads} ${rawBeads === 1 ? 'ficha' : 'fichas'} en ${activeRule.sourceName}. Cuando llegues a 10, pasas a ${activeRule.targetName}.`;
    } else if (activeRule.changesColumn) {
      if (abacusStepView === 'grouped') {
        nextCounts[activeRule.sourceCol] = 10;
        activeColumn = activeRule.sourceCol;
        columnVisuals[activeRule.sourceCol] = {
          imageSrc: activeRule.unitCurrency.imageSrc,
          kind: activeRule.unitCurrency.kind,
          label: `${activeRule.requiredCount} × ${formatCurrency(activeRule.unitCurrency.value)}`,
        };
        caption = `¡Juntaste 10 fichas en ${activeRule.sourceName}! Ya no caben más ahí. Toca «2. Pasar a la columna siguiente».`;
      } else {
        nextCounts[activeRule.targetCol] = 1;
        activeColumn = activeRule.targetCol;
        columnVisuals[activeRule.targetCol] = {
          imageSrc: activeRule.resultCurrency.imageSrc,
          kind: activeRule.resultCurrency.kind,
          label: `1 × ${formatCurrency(activeRule.resultCurrency.value)}`,
        };
        jumpHighlight = {
          from: activeRule.sourceCol,
          to: activeRule.targetCol,
          title: `10 en ${activeRule.sourceName} → 1 en ${activeRule.targetName}`,
          detail: 'Las 10 fichas pasan a valer 1 ficha en la columna de la izquierda.',
        };
        caption = `Las 10 fichas de ${activeRule.sourceName} se cambiaron por 1 ficha en ${activeRule.targetName}. Así avanzamos en el sistema decimal.`;
      }
    } else {
      nextCounts[activeRule.sourceCol] = rawBeads;
      columnVisuals[activeRule.sourceCol] = {
        imageSrc: activeRule.unitCurrency.imageSrc,
        kind: activeRule.unitCurrency.kind,
        label: `${filledCount} × ${formatCurrency(activeRule.unitCurrency.value)}`,
      };
      caption = `Juntaste 2 billetes de $10.000. Sigues en ${activeRule.sourceName}. Tienes 2 fichas ($20.000).`;
    }

    return {
      counts: nextCounts,
      jumpHighlight,
      caption,
      activeColumn,
      columnVisuals,
    };
  }, [filledCount, activeRule, isEquivalenceComplete, abacusStepView]);

  const adjustFilledCount = (delta: number) => {
    setFilledCount((prev) => {
      const next = Math.max(0, Math.min(activeRule.requiredCount, prev + delta));
      if (next >= activeRule.requiredCount) {
        setAbacusStepView('jumped');
      }
      return next;
    });
  };

  const exploreInteractiveColumns = useMemo<AbacusColumnKey[]>(() => {
    if (isEquivalenceComplete && activeRule.changesColumn && abacusStepView === 'jumped') {
      return [activeRule.targetCol];
    }
    return [activeRule.sourceCol];
  }, [isEquivalenceComplete, activeRule, abacusStepView]);

  const exploreColumnControls = useMemo<
    Partial<Record<AbacusColumnKey, AbacusColumnControl>>
  >(() => {
    if (isEquivalenceComplete && activeRule.changesColumn && abacusStepView === 'jumped') {
      return {
        [activeRule.targetCol]: {
          canAdd: false,
          canRemove: true,
        },
      };
    }
    return {
      [activeRule.sourceCol]: {
        canAdd: filledCount < activeRule.requiredCount,
        canRemove: filledCount > 0,
      },
    };
  }, [isEquivalenceComplete, activeRule, abacusStepView, filledCount]);

  // Sub-tab B: Place-Value Decomposition Practice
  const [targetAmount, setTargetAmount] = useState<number>(() =>
    generateDecimalTarget(level)
  );
  const [counts, setCounts] = useState<DecimalCounts>(EMPTY_COUNTS);
  const [showSumHelp, setShowSumHelp] = useState(true);
  const [showPracticeAbacus, setShowPracticeAbacus] = useState(true);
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
        message: `¡Muy bien! Armaste ${formatCurrency(targetAmount)} en las columnas y en el ábaco.`,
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
      message: `¡Vas bien! Llevas ${formatCurrency(currentTotal)}. Pista: ${hintParts[0] || 'revisa cada columna'}.`,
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

  const practiceAbacusCounts: AbacusCounts = useMemo(
    () => ({
      tenThousands: counts.tenThousands,
      thousands: counts.thousands,
      hundreds: counts.hundreds,
      tens: counts.tens,
      units: 0,
    }),
    [counts]
  );

  // Sub-tab C: Interactive Free Abacus (groups of 10 carry across U -> D -> C -> UM -> DM)
  const [freeAbacus, setFreeAbacus] = useState<AbacusCounts>({
    ...EMPTY_ABACUS,
    tens: 1,
  });

  const pendingCarryColumn = useMemo<AbacusColumnKey | null>(() => {
    const order: AbacusColumnKey[] = ['units', 'tens', 'hundreds', 'thousands'];
    return order.find((col) => freeAbacus[col] >= 10) ?? null;
  }, [freeAbacus]);

  const pendingCarryTarget = pendingCarryColumn
    ? NEXT_LEFT_COLUMN[pendingCarryColumn] ?? null
    : null;

  const freeAbacusTotal = useMemo(
    () =>
      freeAbacus.tenThousands * 10000 +
      freeAbacus.thousands * 1000 +
      freeAbacus.hundreds * 100 +
      freeAbacus.tens * 10 +
      freeAbacus.units,
    [freeAbacus]
  );

  const freeAbacusCashItems = useMemo(
    () => decomposeAmountToItems(Math.floor(freeAbacusTotal / 10) * 10),
    [freeAbacusTotal]
  );

  const handleAdjustFreeAbacus = (col: AbacusColumnKey, delta: number) => {
    // Allow up to 10 in columns that can carry left, and up to 9 in tenThousands (DM)
    const maxCap = col === 'tenThousands' ? 9 : 10;
    setFreeAbacus((prev) => ({
      ...prev,
      [col]: Math.max(0, Math.min(maxCap, prev[col] + delta)),
    }));
  };

  const handleCarryFreeAbacus = () => {
    if (!pendingCarryColumn || !pendingCarryTarget) return;
    setFreeAbacus((prev) => {
      if (prev[pendingCarryColumn] < 10) return prev;
      const targetMax = pendingCarryTarget === 'tenThousands' ? 9 : 10;
      if (prev[pendingCarryTarget] >= targetMax) return prev;
      return {
        ...prev,
        [pendingCarryColumn]: prev[pendingCarryColumn] - 10,
        [pendingCarryTarget]: prev[pendingCarryTarget] + 1,
      };
    });
  };

  const freeAbacusJumpHighlight = useMemo<AbacusJumpHighlight | null>(() => {
    if (!pendingCarryColumn || !pendingCarryTarget) return null;
    const fromMeta = ABACUS_COLUMNS.find((c) => c.key === pendingCarryColumn);
    const toMeta = ABACUS_COLUMNS.find((c) => c.key === pendingCarryTarget);
    if (!fromMeta || !toMeta) return null;
    return {
      from: pendingCarryColumn,
      to: pendingCarryTarget,
      title: `¡Juntaste 10 en ${fromMeta.name} (${fromMeta.shortLabel})!`,
      detail: `Cambia 10 fichas de ${fromMeta.shortLabel} por 1 ficha en ${toMeta.name} (${toMeta.shortLabel}).`,
    };
  }, [pendingCarryColumn, pendingCarryTarget]);

  const freeAbacusCaption = useMemo(() => {
    if (pendingCarryColumn && pendingCarryTarget) {
      const fromMeta = ABACUS_COLUMNS.find((c) => c.key === pendingCarryColumn);
      const toMeta = ABACUS_COLUMNS.find((c) => c.key === pendingCarryTarget);
      return `La columna ${fromMeta?.name} tiene 10 fichas. Toca el botón verde para pasar 1 ficha a ${toMeta?.name}.`;
    }
    return 'Suma fichas en cualquier columna. Cuando una columna llegue a 10, podrás cambiarlas por 1 ficha en la columna de la izquierda.';
  }, [pendingCarryColumn, pendingCarryTarget]);

  const freeAbacusColumnVisuals = useMemo<
    Partial<Record<AbacusColumnKey, AbacusColumnVisual>>
  >(
    () => ({
      tenThousands: {
        imageSrc: CHILEAN_BILLS[3].imageSrc,
        kind: 'bill',
        label: `${freeAbacus.tenThousands} × $10.000`,
      },
      thousands: {
        imageSrc: CHILEAN_BILLS[0].imageSrc,
        kind: 'bill',
        label: `${freeAbacus.thousands} × $1.000`,
      },
      hundreds: {
        imageSrc: CHILEAN_COINS[3].imageSrc,
        kind: 'coin',
        label: `${freeAbacus.hundreds} × $100`,
      },
      tens: {
        imageSrc: CHILEAN_COINS[0].imageSrc,
        kind: 'coin',
        label: `${freeAbacus.tens} × $10`,
      },
      units: {
        kind: 'token',
        label: `${freeAbacus.units} × $1`,
      },
    }),
    [freeAbacus]
  );

  return (
    <div className="space-y-6">
      {/* Sub-mode Switcher */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Grupos de 10 con monedas, billetes y ábaco
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Junta grupos de 10 y mira el ábaco. Así entiendes cómo pasamos a otra columna del sistema decimal.
          </p>
        </div>

        <div
          role="group"
          aria-label="Actividad de grupos de 10"
          className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 shrink-0"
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
          <button
            type="button"
            onClick={() => setSubTab('abacus')}
            className={`h-10 rounded-md px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'abacus'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            C. Ábaco libre
          </button>
        </div>
      </div>

      {/* SUB-TAB A: VISUAL EQUIVALENCE EXPLORER + ACCOMPANIED ABACUS */}
      {subTab === 'explore' && (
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
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                      <span
                        aria-hidden="true"
                        className={`h-2.5 w-2.5 rounded-xs shrink-0 ${
                          rule.sourceCol === 'tenThousands'
                            ? 'bg-orange-600'
                            : rule.sourceCol === 'thousands'
                              ? 'border border-yellow-500 bg-yellow-300'
                              : rule.sourceCol === 'hundreds'
                                ? 'bg-green-600'
                                : 'bg-red-600'
                        }`}
                      />
                      {rule.changesColumn && (
                        <>
                          <span aria-hidden="true">→</span>
                          <span
                            aria-hidden="true"
                            className={`h-2.5 w-2.5 rounded-xs shrink-0 ${
                              rule.targetCol === 'tenThousands'
                                ? 'bg-orange-600'
                                : rule.targetCol === 'thousands'
                                  ? 'border border-yellow-500 bg-yellow-300'
                                  : 'bg-green-600'
                            }`}
                          />
                        </>
                      )}
                      <span>{rule.placeLabel}</span>
                    </div>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {rule.title}
                    </p>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right: Interactive Grouping Stage + Live Decimal Abacus */}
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

            {/* TOP: Live Accompanied Decimal Abacus */}
            <div className="space-y-3">
              {isEquivalenceComplete && activeRule.changesColumn && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-700">
                    Mira el cambio en el ábaco y en el dinero:
                  </p>
                  <div
                    role="group"
                    aria-label="Paso del cambio en el ábaco"
                    className="flex items-center gap-1 rounded-lg bg-slate-100 p-1"
                  >
                    <button
                      type="button"
                      onClick={() => setAbacusStepView('grouped')}
                      className={`h-9 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        abacusStepView === 'grouped'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      1. Ver 10 fichas juntas
                    </button>
                    <button
                      type="button"
                      onClick={() => setAbacusStepView('jumped')}
                      className={`h-9 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        abacusStepView === 'jumped'
                          ? 'bg-emerald-700 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      2. Pasar a la columna siguiente
                    </button>
                  </div>
                </div>
              )}

              <DecimalAbacus
                counts={exploreAbacusData.counts}
                activeColumn={exploreAbacusData.activeColumn}
                interactiveColumns={exploreInteractiveColumns}
                columnControls={exploreColumnControls}
                onAdjustColumn={(_col, delta) => adjustFilledCount(delta)}
                maxPerColumn={10}
                jumpHighlight={exploreAbacusData.jumpHighlight}
                columnVisuals={exploreAbacusData.columnVisuals}
                caption={exploreAbacusData.caption}
                onSpeak={
                  speechAvailable
                    ? () => speakSpanish(exploreAbacusData.caption)
                    : undefined
                }
              />
            </div>

            {/* BELOW ABACUS: Transforming Coins & Bills Slots */}
            <div className="space-y-4 border-t border-slate-200 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-slate-700">
                    Monedas o billetes que juntas ({filledCount} de{' '}
                    {activeRule.requiredCount}):
                  </p>
                  <p className="text-xs text-slate-500">
                    Toca un espacio vacío para agregar. Toca la última moneda o el botón «Quitar 1» para sacar.
                  </p>
                </div>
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
                  const isLastFilled = idx === filledCount - 1;
                  const runningVal = (idx + 1) * activeRule.unitCurrency.value;

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        const nextCount = isLastFilled ? idx : idx + 1;
                        setFilledCount(nextCount);
                        if (nextCount >= activeRule.requiredCount) {
                          setAbacusStepView('jumped');
                        }
                      }}
                      title={
                        isLastFilled
                          ? 'Toca para quitar'
                          : isFilled
                            ? `Dejar en ${idx + 1}`
                            : `Llegar a ${idx + 1}`
                      }
                      className={`flex flex-col items-center justify-center rounded-xl border p-3 transition-all ${
                        isFilled
                          ? 'border-blue-600 bg-blue-50/40 hover:bg-blue-50'
                          : 'border-dashed border-slate-300 bg-slate-50/50 hover:border-blue-400 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex h-12 items-center justify-center">
                        <img
                          src={activeRule.unitCurrency.imageSrc}
                          alt={activeRule.unitCurrency.name}
                          className={`transition-opacity ${
                            isFilled ? 'opacity-100' : 'opacity-25 grayscale'
                          } ${
                            activeRule.unitCurrency.kind === 'bill'
                              ? 'h-9 w-18 rounded object-cover object-left'
                              : 'h-11 w-11 object-contain'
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

              {/* Equivalence Action Controls */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={isEquivalenceComplete}
                  onClick={() => adjustFilledCount(1)}
                  className="flex h-11 items-center gap-2 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  Agregar 1 {activeRule.unitCurrency.kind === 'bill' ? 'billete' : 'moneda'} de{' '}
                  {formatCurrency(activeRule.unitCurrency.value)}
                </button>
                <button
                  type="button"
                  disabled={filledCount <= 0}
                  onClick={() => adjustFilledCount(-1)}
                  className="flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
                >
                  <Minus className="h-4 w-4" />
                  Quitar 1
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilledCount(0);
                    setAbacusStepView('jumped');
                  }}
                  className="flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <RotateCcw className="h-4 w-4" />
                  Dejar en $0
                </button>
              </div>
            </div>

            {/* Completed Coin/Bill Transformation Strip */}
            {isEquivalenceComplete && (
              <div className="flex flex-col items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 p-5 sm:flex-row">
                <div className="space-y-1">
                  <p className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-900">
                    <CheckCircle2 className="h-5 w-5 text-emerald-700" />
                    ¡Se transformaron al juntar el grupo!
                  </p>
                  <p className="text-sm text-emerald-900">
                    {activeRule.requiredCount} × {formatCurrency(activeRule.unitCurrency.value)} cambian por{' '}
                    <strong className="font-mono">
                      1 {activeRule.resultCurrency.kind === 'bill' ? 'billete' : 'moneda'} de{' '}
                      {formatCurrency(activeRule.resultCurrency.value)}
                    </strong>
                    .
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div
                    className={`flex flex-col items-center rounded-xl border p-2.5 transition-opacity ${
                      abacusStepView === 'grouped'
                        ? 'border-blue-500 bg-white ring-2 ring-blue-400/40'
                        : 'border-emerald-200 bg-white/80 opacity-85'
                    }`}
                  >
                    <img
                      src={activeRule.unitCurrency.imageSrc}
                      alt={activeRule.unitCurrency.name}
                      className={
                        activeRule.unitCurrency.kind === 'bill'
                          ? 'h-10 w-20 rounded object-cover object-left'
                          : 'h-10 w-10 object-contain'
                      }
                    />
                    <span className="mt-1 font-mono text-xs font-bold text-slate-800 tabular-nums">
                      {activeRule.requiredCount} × {formatCurrency(activeRule.unitCurrency.value)}
                    </span>
                  </div>

                  <ArrowRight className="h-5 w-5 shrink-0 text-emerald-700" />

                  <div
                    className={`flex flex-col items-center rounded-xl border p-2.5 transition-opacity ${
                      abacusStepView === 'jumped' || !activeRule.changesColumn
                        ? 'border-emerald-600 bg-white ring-2 ring-emerald-500/35'
                        : 'border-emerald-200 bg-white/80 opacity-75'
                    }`}
                  >
                    <img
                      src={activeRule.resultCurrency.imageSrc}
                      alt={activeRule.resultCurrency.name}
                      className={
                        activeRule.resultCurrency.kind === 'bill'
                          ? 'h-12 w-24 rounded object-cover object-left'
                          : 'h-12 w-12 object-contain'
                      }
                    />
                    <span className="mt-1 font-mono text-xs font-bold text-emerald-900 tabular-nums">
                      = {formatCurrency(activeRule.resultCurrency.value)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* SUB-TAB B: PLACE-VALUE DECIMAL PRACTICE TABLE + SYNCED ABACUS */}
      {subTab === 'practice' && (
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
                onClick={() => setShowPracticeAbacus((prev) => !prev)}
                className="flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                {showPracticeAbacus ? (
                  <>
                    <EyeOff className="h-4 w-4" />
                    Ocultar ábaco
                  </>
                ) : (
                  <>
                    <Eye className="h-4 w-4" />
                    Ver ábaco
                  </>
                )}
              </button>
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

          {showPracticeAbacus && (
            <DecimalAbacus
              compact
              counts={practiceAbacusCounts}
              interactiveColumns={columnsConfig.map((c) => c.key)}
              onAdjustColumn={(col, delta) => {
                if (col !== 'units') {
                  adjustColumn(col, delta);
                }
              }}
              caption="El ábaco muestra tus monedas y billetes en cada columna. También puedes sumar o quitar fichas aquí."
            />
          )}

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

                    {/* Visual Stack of Selected Pieces (click background to add, click piece to remove) */}
                    <div className="relative mx-4 my-4 flex min-h-[104px] flex-wrap items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white p-3">
                      <button
                        type="button"
                        disabled={count >= 9}
                        onClick={() => adjustColumn(col.key, 1)}
                        title={count < 9 ? `Toca para agregar 1 en ${col.title}` : undefined}
                        aria-label={`Tocar zona para agregar 1 en ${col.title}`}
                        className="absolute inset-0 z-0 rounded-lg transition-colors hover:bg-slate-50 disabled:cursor-default disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-blue-700"
                      />
                      {count === 0 ? (
                        <span className="pointer-events-none relative z-10 text-xs text-slate-400">
                          Toca aquí para agregar ({col.currency.kind === 'bill' ? 'billetes' : 'monedas'})
                        </span>
                      ) : (
                        Array.from({ length: count }).map((_, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => adjustColumn(col.key, -1)}
                            title="Toca para quitar 1"
                            aria-label={`Quitar 1 ${col.currency.name}`}
                            className="relative z-10 cursor-pointer rounded p-0.5 transition-transform hover:scale-105 hover:bg-red-50 active:scale-95 focus-visible:outline-2 focus-visible:outline-slate-900"
                          >
                            <img
                              src={col.currency.imageSrc}
                              alt={col.currency.name}
                              className={
                                col.currency.kind === 'bill'
                                  ? 'h-9 w-18 rounded-xs object-cover object-left shadow-xs'
                                  : 'h-10 w-10 object-contain'
                              }
                            />
                          </button>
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
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-start gap-2.5">
                  {feedback.status === 'correct' && (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                  )}
                  <p className="font-medium leading-relaxed">{feedback.message}</p>
                </div>
                {speechAvailable && (
                  <button
                    type="button"
                    onClick={() => speakSpanish(feedback.message)}
                    className="flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-blue-700" />
                    Escuchar
                  </button>
                )}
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

      {/* SUB-TAB C: FREE INTERACTIVE ABACUS SANDBOX */}
      {subTab === 'abacus' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left: Interactive 5-Column Abacus */}
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h3 className="font-display text-xl font-semibold text-slate-900">
                  Explora los grupos de 10 en el ábaco
                </h3>
                <p className="mt-0.5 text-sm text-slate-600">
                  Agrega fichas en cualquier columna. Cuando juntes 10, cámbialas por 1 ficha de la columna de al lado.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setFreeAbacus(EMPTY_ABACUS)}
                className="flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Dejar en $0
              </button>
            </div>

            {pendingCarryColumn && pendingCarryTarget && (
              <div className="flex flex-col gap-3 rounded-xl border border-emerald-300 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-emerald-950">
                    ¡La columna {ABACUS_COLUMNS.find((c) => c.key === pendingCarryColumn)?.name} tiene 10 fichas!
                  </p>
                  <p className="text-xs text-emerald-900">
                    Cambia esas 10 fichas por 1 ficha en {ABACUS_COLUMNS.find((c) => c.key === pendingCarryTarget)?.name}.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCarryFreeAbacus}
                  className="flex h-11 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Cambiar 10 {ABACUS_COLUMNS.find((c) => c.key === pendingCarryColumn)?.shortLabel} por 1{' '}
                  {ABACUS_COLUMNS.find((c) => c.key === pendingCarryTarget)?.shortLabel}
                </button>
              </div>
            )}

            <DecimalAbacus
              counts={freeAbacus}
              activeColumn={pendingCarryColumn}
              interactiveColumns={['tenThousands', 'thousands', 'hundreds', 'tens', 'units']}
              maxPerColumn={10}
              onAdjustColumn={handleAdjustFreeAbacus}
              jumpHighlight={freeAbacusJumpHighlight}
              columnVisuals={freeAbacusColumnVisuals}
              caption={freeAbacusCaption}
              onSpeak={
                speechAvailable
                  ? () =>
                      speakSpanish(
                        `Tienes ${formatCurrency(freeAbacusTotal)}. ${freeAbacusCaption}`
                      )
                  : undefined
              }
            />
          </section>

          {/* Right: Live Reading + Equivalent Money */}
          <aside className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4">
            <div className="border-b border-slate-200 pb-4">
              <p className="text-xs font-semibold text-slate-500">Número formado</p>
              <p className="mt-1 font-mono text-4xl font-bold text-slate-900 tabular-nums">
                {formatCurrency(freeAbacusTotal)}
              </p>

              <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs font-medium text-slate-700 tabular-nums">
                {ABACUS_COLUMNS.map((col) => (
                  <span key={col.key}>
                    <strong className={PLACE_COLOR_THEMES[col.key].activeText}>
                      {freeAbacus[col.key]}
                    </strong>{' '}
                    {col.shortLabel}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-slate-500">
                Prueba llegar a 10 rápido:
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setFreeAbacus({ ...EMPTY_ABACUS, units: 9 })
                  }
                  className="h-10 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-900 hover:bg-blue-100 whitespace-nowrap"
                >
                  Poner 9 en U ($9)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFreeAbacus({ ...EMPTY_ABACUS, tens: 9 })
                  }
                  className="h-10 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-900 hover:bg-red-100 whitespace-nowrap"
                >
                  Poner 9 en D ($90)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFreeAbacus({ ...EMPTY_ABACUS, hundreds: 9 })
                  }
                  className="h-10 rounded-lg border border-green-200 bg-green-50 px-3 text-xs font-semibold text-green-900 hover:bg-green-100 whitespace-nowrap"
                >
                  Poner 9 en C ($900)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFreeAbacus({ ...EMPTY_ABACUS, thousands: 9 })
                  }
                  className="h-10 rounded-lg border border-yellow-300 bg-yellow-50 px-3 text-xs font-semibold text-yellow-950 hover:bg-yellow-100 whitespace-nowrap"
                >
                  Poner 9 en UM ($9.000)
                </button>
              </div>
            </div>

            <div className="space-y-2.5 border-t border-slate-200 pt-4">
              <p className="text-xs font-semibold text-slate-500">
                Así se ve en dinero chileno:
              </p>
              {freeAbacusTotal === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
                  El ábaco está en $0. Agrega fichas para ver monedas y billetes.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {freeAbacusCashItems.length > 0 && (
                    <div className="flex flex-wrap gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                      {freeAbacusCashItems.slice(0, 12).map((item, idx) => (
                        <div
                          key={`${item.id}-${idx}`}
                          className="flex flex-col items-center rounded border border-slate-200 bg-white p-1.5"
                        >
                          <img
                            src={item.imageSrc}
                            alt={item.name}
                            className={
                              item.kind === 'bill'
                                ? 'h-7 w-14 rounded-xs object-cover object-left'
                                : 'h-8 w-8 object-contain'
                            }
                          />
                          <span className="mt-0.5 font-mono text-[10px] font-semibold text-slate-800 tabular-nums">
                            {formatCurrency(item.value)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {freeAbacus.units > 0 && (
                    <div className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-950">
                      <span className="font-medium">
                        Unidades (U) en fichas de $1:
                      </span>
                      <span className="font-mono font-bold tabular-nums">
                        {freeAbacus.units} × $1
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

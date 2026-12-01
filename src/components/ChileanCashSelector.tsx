import { AlertTriangle, CheckCircle2, RotateCcw, Undo2 } from 'lucide-react';
import { CHILEAN_BILLS, CHILEAN_COINS } from '../data/chileanCurrency';
import { formatCurrency, roundMoney } from '../utils/pricing';

interface ChileanCashSelectorProps {
  totalDue: number;
  cashValue: number;
  tapHistory: number[];
  onAddAmount: (amount: number) => void;
  onUndoLast: () => void;
  onSetExact: () => void;
  onClearCash: () => void;
  onManualChange: (value: number) => void;
}

export function ChileanCashSelector({
  totalDue,
  cashValue,
  tapHistory,
  onAddAmount,
  onUndoLast,
  onSetExact,
  onClearCash,
  onManualChange,
}: ChileanCashSelectorProps) {
  const difference = roundMoney(cashValue - totalDue);
  const isSufficient = cashValue >= totalDue && totalDue > 0;

  // Summarize tapped denominations cleanly (e.g. "2 × $5.000 · 1 × $500")
  const tapSummary = tapHistory.reduce<Map<number, number>>((acc, val) => {
    acc.set(val, (acc.get(val) ?? 0) + 1);
    return acc;
  }, new Map());

  const summaryEntries = Array.from(tapSummary.entries()).sort((a, b) => b[0] - a[0]);

  return (
    <div className="space-y-4 border-t border-slate-200 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-900">
          Toca monedas o billetes para pagar
        </p>

        <div className="flex items-center gap-1.5">
          {tapHistory.length > 0 && (
            <button
              type="button"
              onClick={onUndoLast}
              className="flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Deshacer
            </button>
          )}
          <button
            type="button"
            onClick={onSetExact}
            className="h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
          >
            Monto exacto
          </button>
          {cashValue > 0 && (
            <button
              type="button"
              onClick={onClearCash}
              className="flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Cero
            </button>
          )}
        </div>
      </div>

      {/* Coins Grid */}
      <div>
        <p className="mb-2 text-xs font-medium text-slate-500">Monedas (haz clic para sumar)</p>
        <div className="grid grid-cols-5 gap-2">
          {CHILEAN_COINS.map((coin) => (
            <button
              key={coin.id}
              type="button"
              onClick={() => onAddAmount(coin.value)}
              aria-label={`Sumar moneda de ${formatCurrency(coin.value)}`}
              className="group flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-white p-2 transition-all duration-150 hover:border-blue-500 hover:bg-blue-50/40 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <div className="flex h-12 w-12 items-center justify-center">
                <img
                  src={coin.imageSrc}
                  alt={`Moneda de ${formatCurrency(coin.value)}`}
                  className="h-11 w-11 object-contain transition-transform duration-150 group-hover:scale-105"
                />
              </div>
              <span className="mt-1 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                {coin.label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Banknotes Grid */}
      <div>
        <p className="mb-2 text-xs font-medium text-slate-500">Billetes (haz clic para sumar)</p>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {CHILEAN_BILLS.map((bill) => (
            <button
              key={bill.id}
              type="button"
              onClick={() => onAddAmount(bill.value)}
              aria-label={`Sumar billete de ${formatCurrency(bill.value)}`}
              className="group flex flex-col items-center rounded-lg border border-slate-200 bg-white p-2 transition-all duration-150 hover:border-blue-500 hover:bg-blue-50/40 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <div className="aspect-[16/8] w-full overflow-hidden rounded bg-slate-50">
                <img
                  src={bill.imageSrc}
                  alt={`Billete de ${formatCurrency(bill.value)}`}
                  className="h-full w-full object-cover object-left transition-transform duration-150 group-hover:scale-[1.03]"
                />
              </div>
              <span className="mt-1.5 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                {bill.label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Tapped Denominations Summary */}
      {summaryEntries.length > 0 && (
        <p className="text-xs text-slate-600">
          <span className="font-medium text-slate-700">Dinero elegido: </span>
          <span className="font-mono tabular-nums">
            {summaryEntries
              .map(([val, count]) => `${count} × ${formatCurrency(val)}`)
              .join(' · ')}
          </span>
        </p>
      )}

      {/* Cash Total Input + Feedback Box */}
      <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
        <div className="flex items-center justify-between gap-3">
          <label
            htmlFor="cash-received"
            className="text-xs font-medium text-slate-700"
          >
            Dinero que entregas (CLP)
          </label>
          <input
            id="cash-received"
            type="number"
            step="10"
            min="0"
            value={cashValue === 0 ? '' : cashValue}
            onChange={(e) => {
              const parsed = parseFloat(e.target.value);
              onManualChange(Number.isNaN(parsed) || parsed < 0 ? 0 : roundMoney(parsed));
            }}
            placeholder="0"
            className="h-10 w-36 rounded-lg border border-slate-300 bg-white px-3 text-right font-mono text-base font-semibold text-slate-900 tabular-nums focus:border-blue-700 focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 pt-2.5">
          {isSufficient ? (
            <>
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Vuelto a recibir
              </span>
              <span className="font-mono text-lg font-semibold text-emerald-800 tabular-nums">
                {formatCurrency(difference)}
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-800">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Falta por agregar
              </span>
              <span className="font-mono text-lg font-semibold text-amber-800 tabular-nums">
                {formatCurrency(Math.abs(difference))}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

import { ArrowLeft, Minus, Plus, Volume2 } from 'lucide-react';
import { formatCurrency } from '../utils/pricing';
import { PLACE_COLOR_THEMES, PlaceColorKey } from '../utils/placeColors';

export type AbacusColumnKey = PlaceColorKey;

export interface AbacusCounts {
  tenThousands: number;
  thousands: number;
  hundreds: number;
  tens: number;
  units: number;
}

interface AbacusColumnMeta {
  key: AbacusColumnKey;
  shortLabel: string;
  name: string;
  unitValue: number;
  beadFill: string;
  beadBorder: string;
  beadShine: string;
  ringHighlight: string;
}

export const ABACUS_COLUMNS: AbacusColumnMeta[] = [
  {
    key: 'tenThousands',
    shortLabel: 'DM',
    name: 'Decena de mil',
    unitValue: 10000,
    beadFill: 'bg-orange-500',
    beadBorder: 'border-orange-700',
    beadShine: 'bg-orange-300',
    ringHighlight: 'ring-2 ring-orange-500/40',
  },
  {
    key: 'thousands',
    shortLabel: 'UM',
    name: 'Unidad de mil',
    unitValue: 1000,
    beadFill: 'bg-yellow-400',
    beadBorder: 'border-yellow-600',
    beadShine: 'bg-yellow-200',
    ringHighlight: 'ring-2 ring-yellow-500/50',
  },
  {
    key: 'hundreds',
    shortLabel: 'C',
    name: 'Centena',
    unitValue: 100,
    beadFill: 'bg-green-600',
    beadBorder: 'border-green-800',
    beadShine: 'bg-green-400',
    ringHighlight: 'ring-2 ring-green-600/40',
  },
  {
    key: 'tens',
    shortLabel: 'D',
    name: 'Decena',
    unitValue: 10,
    beadFill: 'bg-red-600',
    beadBorder: 'border-red-800',
    beadShine: 'bg-red-400',
    ringHighlight: 'ring-2 ring-red-500/40',
  },
  {
    key: 'units',
    shortLabel: 'U',
    name: 'Unidad',
    unitValue: 1,
    beadFill: 'bg-blue-600',
    beadBorder: 'border-blue-800',
    beadShine: 'bg-blue-400',
    ringHighlight: 'ring-2 ring-blue-500/40',
  },
];

export interface AbacusJumpHighlight {
  from: AbacusColumnKey;
  to: AbacusColumnKey;
  title: string;
  detail: string;
}

export interface AbacusColumnVisual {
  imageSrc?: string;
  label: string;
  kind: 'coin' | 'bill' | 'token';
}

export interface AbacusColumnControl {
  canAdd?: boolean;
  canRemove?: boolean;
}

interface DecimalAbacusProps {
  counts: AbacusCounts;
  visibleColumns?: AbacusColumnKey[];
  activeColumn?: AbacusColumnKey | null;
  interactiveColumns?: AbacusColumnKey[];
  columnControls?: Partial<Record<AbacusColumnKey, AbacusColumnControl>>;
  maxPerColumn?: number;
  onAdjustColumn?: (col: AbacusColumnKey, delta: number) => void;
  jumpHighlight?: AbacusJumpHighlight | null;
  columnVisuals?: Partial<Record<AbacusColumnKey, AbacusColumnVisual>>;
  caption?: string;
  onSpeak?: () => void;
  compact?: boolean;
}

export function DecimalAbacus({
  counts,
  visibleColumns,
  activeColumn = null,
  interactiveColumns = [],
  columnControls,
  maxPerColumn = 9,
  onAdjustColumn,
  jumpHighlight = null,
  columnVisuals,
  caption,
  onSpeak,
  compact = false,
}: DecimalAbacusProps) {
  const columns = visibleColumns
    ? ABACUS_COLUMNS.filter((c) => visibleColumns.includes(c.key))
    : ABACUS_COLUMNS;

  const totalValue =
    counts.tenThousands * 10000 +
    counts.thousands * 1000 +
    counts.hundreds * 100 +
    counts.tens * 10 +
    counts.units;

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="font-display text-base font-semibold text-slate-900">
            Ábaco del sistema decimal
          </h4>
          <p className="text-xs text-slate-600">
            Cada columna vale 10 veces más que la columna de su derecha.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-right">
            <span className="block text-[11px] font-medium text-slate-500">
              Total en el ábaco
            </span>
            <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
              {formatCurrency(totalValue)}
            </span>
          </div>

          {onSpeak && (
            <button
              type="button"
              onClick={onSpeak}
              className="flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              <Volume2 className="h-4 w-4 text-blue-700" />
              Escuchar
            </button>
          )}
        </div>
      </div>

      {/* Directional Jump Banner (10 in lower column -> 1 in left column) */}
      {jumpHighlight && (
        <div className="flex flex-col gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-950">
            <ArrowLeft className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>{jumpHighlight.title}</span>
          </div>
          <p className="text-xs font-medium text-emerald-900">{jumpHighlight.detail}</p>
        </div>
      )}

      {/* Abacus Frame */}
      <div className="overflow-x-auto pb-1">
        <div
          className={`grid min-w-[460px] gap-2 sm:gap-3 ${
            columns.length === 2
              ? 'grid-cols-2'
              : columns.length === 3
                ? 'grid-cols-3'
                : columns.length === 4
                  ? 'grid-cols-4'
                  : 'grid-cols-5'
          }`}
        >
          {columns.map((col) => {
            const count = counts[col.key];
            const theme = PLACE_COLOR_THEMES[col.key];
            const isActive = activeColumn === col.key;
            const isJumpSource = jumpHighlight?.from === col.key;
            const isJumpTarget = jumpHighlight?.to === col.key;
            const canInteract = interactiveColumns.includes(col.key) && Boolean(onAdjustColumn);
            const customCtrl = columnControls?.[col.key];
            const allowAdd = canInteract && (customCtrl?.canAdd ?? count < maxPerColumn);
            const allowRemove = canInteract && (customCtrl?.canRemove ?? count > 0);
            const isFullTen = count >= 10;

            return (
              <div
                key={col.key}
                className={`flex flex-col justify-between overflow-hidden rounded-xl border bg-white transition-all ${
                  isJumpTarget
                    ? `${theme.columnFocused} ring-2 ring-emerald-500/50`
                    : isActive || isJumpSource
                      ? theme.columnFocused
                      : 'border-slate-200'
                }`}
              >
                {/* Colored Place-Value Header */}
                <div className={`px-2 py-2 text-center ${theme.headerBox}`}>
                  <p className={`font-display text-sm font-bold leading-tight ${theme.headerTitle}`}>
                    {col.shortLabel}
                  </p>
                  <p className={`text-[11px] font-medium leading-tight truncate ${theme.headerSub}`}>
                    {col.name}
                  </p>
                  <p className={`mt-0.5 font-mono text-[11px] font-semibold tabular-nums ${theme.headerTitle}`}>
                    {formatCurrency(col.unitValue)}
                  </p>
                </div>

                {/* Vertical Rod + Stacked Beads */}
                <div className="relative flex flex-col items-center justify-end px-2 pt-3 pb-0">
                  <div
                    className={`relative flex w-full flex-col-reverse items-center justify-start gap-1 ${
                      compact ? 'h-36' : 'h-44'
                    }`}
                  >
                    {/* Clickable rod background to add 1 bead */}
                    {canInteract && onAdjustColumn && (
                      <button
                        type="button"
                        onClick={() => onAdjustColumn(col.key, 1)}
                        disabled={!allowAdd}
                        title={allowAdd ? `Toca para sumar 1 en ${col.name}` : undefined}
                        aria-label={`Tocar varilla para sumar 1 en ${col.name}`}
                        className="group absolute inset-0 z-0 flex items-start justify-center rounded-t-lg transition-colors hover:bg-slate-100/70 disabled:cursor-default disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-blue-700"
                      >
                        {allowAdd && (
                          <span className="mt-1 text-[10px] font-medium text-slate-400 opacity-0 transition-opacity group-hover:opacity-100">
                            +1
                          </span>
                        )}
                      </button>
                    )}

                    {/* Vertical Metal/Wood Rod */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-1/2 w-1.5 -translate-x-1/2 rounded-t-full bg-slate-300"
                    />

                    {/* Beads stacked from bottom to top */}
                    {Array.from({ length: Math.min(count, 10) }).map((_, idx) =>
                      allowRemove && onAdjustColumn ? (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onAdjustColumn(col.key, -1)}
                          title={`Toca para quitar 1 en ${col.name}`}
                          aria-label={`Quitar 1 ficha de ${col.name}`}
                          className={`relative z-10 flex cursor-pointer items-center justify-center rounded-full border shadow-xs transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900 ${
                            compact ? 'h-2.5 w-10 sm:w-11' : 'h-3 w-11 sm:w-12'
                          } ${col.beadFill} ${col.beadBorder} ${
                            isFullTen ? 'ring-1 ring-slate-900/30' : ''
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`h-0.5 w-5 rounded-full opacity-70 ${col.beadShine}`}
                          />
                        </button>
                      ) : (
                        <div
                          key={idx}
                          className={`relative z-10 flex items-center justify-center rounded-full border shadow-xs transition-transform duration-150 ${
                            compact ? 'h-2.5 w-10 sm:w-11' : 'h-3 w-11 sm:w-12'
                          } ${col.beadFill} ${col.beadBorder} ${
                            isFullTen ? 'ring-1 ring-slate-900/30' : ''
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`h-0.5 w-5 rounded-full opacity-70 ${col.beadShine}`}
                          />
                        </div>
                      )
                    )}
                  </div>

                  {/* Abacus Wooden/Slate Base Bar */}
                  <div className="h-2 w-full rounded-b-sm bg-slate-700" />
                </div>

                {/* Written Digit & Interactive Controls */}
                <div className="space-y-2 p-2.5 text-center">
                  <div
                    className={`mx-auto flex h-9 w-12 items-center justify-center rounded-lg border font-mono text-lg font-bold tabular-nums ${
                      count > 0 ? theme.resultBox : 'border-slate-200 bg-slate-50'
                    } ${count > 0 ? theme.resultDigit : 'text-slate-400'}`}
                  >
                    {count}
                  </div>

                  {columnVisuals?.[col.key] && count > 0 && (
                    <div className="flex flex-col items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50/80 px-1.5 py-1.5">
                      {columnVisuals[col.key]?.imageSrc ? (
                        <img
                          src={columnVisuals[col.key]?.imageSrc}
                          alt={columnVisuals[col.key]?.label}
                          className={
                            columnVisuals[col.key]?.kind === 'bill'
                              ? 'h-6 w-12 rounded-xs object-cover object-left shadow-xs'
                              : 'h-7 w-7 object-contain'
                          }
                        />
                      ) : (
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-blue-600 bg-blue-600 font-mono text-[10px] font-bold text-white">
                          $1
                        </span>
                      )}
                      <span className="font-mono text-[11px] font-semibold text-slate-800 tabular-nums">
                        {columnVisuals[col.key]?.label}
                      </span>
                    </div>
                  )}

                  {canInteract && onAdjustColumn && (
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onAdjustColumn(col.key, -1)}
                        disabled={!allowRemove}
                        aria-label={`Quitar 1 en ${col.name}`}
                        className="flex h-9 w-10 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onAdjustColumn(col.key, 1)}
                        disabled={!allowAdd}
                        aria-label={`Agregar 1 en ${col.name}`}
                        className={`flex h-9 w-10 items-center justify-center rounded-md border transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${theme.plusButton}`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Simple Lectura Fácil Caption */}
      {caption && (
        <p className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium leading-relaxed text-slate-700">
          {caption}
        </p>
      )}
    </div>
  );
}

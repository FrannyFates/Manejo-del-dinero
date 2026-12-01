import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Download, ReceiptText } from 'lucide-react';
import { SaleTransaction } from '../types/store';
import {
  exportTransactionsToCsv,
  formatCurrency,
  formatQuantity,
  roundMoney,
} from '../utils/pricing';

interface TransactionHistoryProps {
  transactions: SaleTransaction[];
  onClearHistory: () => void;
}

export function TransactionHistory({
  transactions,
  onClearHistory,
}: TransactionHistoryProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const summary = useMemo(() => {
    let totalSales = 0;
    let totalTaxCollected = 0;
    let totalDiscountsGiven = 0;

    for (const tx of transactions) {
      totalSales = roundMoney(totalSales + tx.finalTotal);
      totalTaxCollected = roundMoney(totalTaxCollected + tx.totalTax);
      totalDiscountsGiven = roundMoney(
        totalDiscountsGiven + tx.productDiscountsTotal + tx.storeDiscountAmount
      );
    }

    return {
      count: transactions.length,
      totalSales,
      totalTaxCollected,
      totalDiscountsGiven,
    };
  }, [transactions]);

  const handleDownloadCsv = () => {
    if (transactions.length === 0) return;
    const csvContent = exportTransactionsToCsv(transactions);
    const blob = new Blob(['\uFEFF' + csvContent], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mercado_aula_ventas_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section id="historial" className="space-y-6">
      {/* 4-Column Sales Summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Compras realizadas</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {summary.count}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total vendido (CLP)</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrency(summary.totalSales)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Descuentos aplicados</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {formatCurrency(summary.totalDiscountsGiven)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">IVA cobrado</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrency(summary.totalTaxCollected)}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Historial de boletas y compras
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              Revisa cada compra realizada y cuánto se pagó en pesos chilenos (CLP).
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={transactions.length === 0}
              className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4" />
              Descargar CSV
            </button>

            {transactions.length > 0 &&
              (confirmClear ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClearHistory();
                      setConfirmClear(false);
                    }}
                    className="h-10 rounded-lg bg-red-600 px-3 text-xs font-medium text-white hover:bg-red-700 whitespace-nowrap shrink-0"
                  >
                    Sí, borrar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="h-10 rounded-lg px-3 text-xs font-medium text-slate-600 hover:bg-slate-100 whitespace-nowrap shrink-0"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="h-10 rounded-lg px-3 text-sm font-medium text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700 whitespace-nowrap shrink-0"
                >
                  Limpiar historial
                </button>
              ))}
          </div>
        </div>

        {transactions.length === 0 ? (
          <div className="py-14 text-center">
            <ReceiptText className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-medium text-slate-700">
              Aún no hay compras guardadas
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Cambia al rol Cliente, elige alimentos y confirma una compra para ver tu boleta aquí.
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-200">
            {transactions.map((tx) => {
              const isExpanded = expandedId === tx.id;
              const totalDiscounts = roundMoney(
                tx.productDiscountsTotal + tx.storeDiscountAmount
              );

              return (
                <div key={tx.id} className="py-3.5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-mono font-semibold text-slate-900">
                          {tx.receiptNumber}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-medium text-slate-800">
                          {tx.studentName}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="text-xs text-slate-500">
                          {new Date(tx.timestamp).toLocaleString('es-CL')}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {tx.lines.length}{' '}
                        {tx.lines.length === 1 ? 'alimento distinto' : 'alimentos distintos'}
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">
                          Pagó: {formatCurrency(tx.cashReceived)} · Vuelto:{' '}
                          {formatCurrency(tx.changeDue)}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <div className="text-right font-mono tabular-nums">
                        <p className="text-base font-semibold text-slate-900">
                          {formatCurrency(tx.finalTotal)}
                        </p>
                        <p className="text-xs text-slate-500">
                          IVA {formatCurrency(tx.totalTax)}
                          {totalDiscounts > 0 &&
                            ` · Desc. -${formatCurrency(totalDiscounts)}`}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : tx.id)}
                        className="flex h-9 items-center gap-1 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                      >
                        <span>{isExpanded ? 'Ocultar' : 'Detalle'}</span>
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-3 rounded-lg bg-slate-50 p-4">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="pb-2">Alimento</th>
                            <th className="pb-2 text-right">Cant.</th>
                            <th className="pb-2 text-right">Precio base</th>
                            <th className="pb-2 text-right">Desc.</th>
                            <th className="pb-2 text-right">IVA</th>
                            <th className="pb-2 text-right">Subtotal final</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/70 font-mono tabular-nums">
                          {tx.lines.map((line) => (
                            <tr key={line.foodId}>
                              <td className="py-2 font-sans font-medium text-slate-800">
                                {line.name}
                              </td>
                              <td className="py-2 text-right text-slate-700">
                                {formatQuantity(line.quantity, line.unit)}
                              </td>
                              <td className="py-2 text-right text-slate-600">
                                {formatCurrency(line.unitPrice)}
                              </td>
                              <td className="py-2 text-right text-emerald-700">
                                -{formatCurrency(line.lineDiscountAmount)}
                              </td>
                              <td className="py-2 text-right text-slate-600">
                                +{formatCurrency(line.lineTaxAmount)} ({line.taxPercent}%)
                              </td>
                              <td className="py-2 text-right font-semibold text-slate-900">
                                {formatCurrency(line.lineTotal)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

import { X } from 'lucide-react';

interface ClassroomGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ClassroomGuideModal({ isOpen, onClose }: ClassroomGuideModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-modal-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2
              id="guide-modal-title"
              className="font-display text-2xl font-semibold tracking-tight text-slate-900"
            >
              Guía de práctica en el aula
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Pasos claros para practicar como vendedor y como cliente usando pesos chilenos (CLP).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            aria-label="Cerrar guía"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 space-y-5 text-sm leading-relaxed text-slate-700">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                1. Cuando eres Vendedor
              </h3>
              <ul className="mt-2 space-y-2 text-slate-700">
                <li>Anota el nombre del alimento, su precio en pesos ($) y cuántas unidades hay.</li>
                <li>Elige si tiene descuento o IVA (19% en Chile).</li>
                <li>Revisa los avisos de &ldquo;Queda poco&rdquo; para reponer mercadería.</li>
              </ul>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                2. Cuando eres Cliente
              </h3>
              <ul className="mt-2 space-y-2 text-slate-700">
                <li>Paso 1: Crea tu lista de compras o elige una lista sugerida.</li>
                <li>Paso 2: Recorre los pasillos, marca tu lista y elige las cantidades.</li>
                <li>Paso 3 y 4: Paga con monedas o billetes reales y solicita tu vuelto si sobra dinero.</li>
              </ul>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 p-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Ejemplo simple de cálculo en pesos (CLP)
            </h3>
            <div className="mt-3 space-y-1.5 font-mono text-xs text-slate-700">
              <p>1. Producto de $2.000 sin descuento = $2.000</p>
              <p>2. Más IVA 19% ($2.000 × 19%) = +$380</p>
              <p className="font-semibold text-slate-900">
                3. Total final a pagar = $2.380
              </p>
              <p className="pt-1 text-emerald-800">
                Si pagas con un billete de $5.000 → Tu vuelto es $2.620
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="h-11 rounded-lg bg-slate-900 px-6 text-sm font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}

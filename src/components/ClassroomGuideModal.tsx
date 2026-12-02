import { Volume2, X } from 'lucide-react';
import { isSpeechSupported, speakSpanish } from '../utils/speech';

interface ClassroomGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ClassroomGuideModal({ isOpen, onClose }: ClassroomGuideModalProps) {
  if (!isOpen) return null;

  const speechAvailable = isSpeechSupported();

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
              ¿Cómo usar Mercado Aula?
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Guía fácil para usar la aplicación. Avanza a tu ritmo. Toca «Escuchar» si quieres oír la guía.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {speechAvailable && (
              <button
                type="button"
                onClick={() =>
                  speakSpanish(
                    'Guía de Mercado Aula. En la tienda puedes entrar como profesor o como cliente. Como profesor anotas alimentos y precios. Como cliente revisas tu lista, buscas en los pasillos, pagas y pides tu vuelto. En ejercicios con dinero practicas con monedas y billetes paso a paso.'
                  )
                }
                className="flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                <Volume2 className="h-4 w-4 text-blue-700" />
                Escuchar
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              aria-label="Cerrar guía"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="mt-5 space-y-4 text-sm leading-relaxed text-slate-700">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                1. Si entras como Profesor
              </h3>
              <ul className="mt-2 space-y-1.5 text-slate-700">
                <li>· Escribe el nombre del alimento.</li>
                <li>· Escribe su precio en pesos ($) y cuántos hay.</li>
                <li>· Puedes subir una foto del alimento desde tu equipo.</li>
              </ul>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                2. Si entras como Cliente
              </h3>
              <ul className="mt-2 space-y-1.5 text-slate-700">
                <li>· Paso 1: Elige si tienes una lista o ve directo a los pasillos.</li>
                <li>· Paso 2: Busca alimentos y ponlos en tu canasta.</li>
                <li>· Paso 3 y 4: Paga con monedas y billetes. Luego pide tu vuelto.</li>
              </ul>
            </div>
          </div>

          <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Ayudas para ti
            </h3>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
              <li>
                · <strong>Escuchar:</strong> lee en voz alta las instrucciones y precios.
              </li>
              <li>
                · <strong>Ver o Ocultar suma:</strong> muestra cuánto dinero llevas juntado.
              </li>
              <li>
                · <strong>Columnas de colores:</strong> te ayudan a sumar y restar en orden de derecha a izquierda.
              </li>
            </ul>
          </div>

          <div className="rounded-lg border border-slate-200 p-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Ejemplo fácil de compra
            </h3>
            <div className="mt-2 space-y-1 font-mono text-xs text-slate-700">
              <p>· Pan ($2.000) + Fruta ($1.500) = Total $3.500.</p>
              <p className="text-emerald-800 font-semibold">
                · Pagas con un billete de $5.000. Tu vuelto es $1.500.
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
            ¡Listo, empecemos!
          </button>
        </div>
      </div>
    </div>
  );
}

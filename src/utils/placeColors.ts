export type PlaceColorKey = 'tenThousands' | 'thousands' | 'hundreds' | 'tens' | 'units';

export interface PlaceColorTheme {
  columnBase: string;
  columnFocused: string;
  headerBox: string;
  headerTitle: string;
  headerSub: string;
  resultBox: string;
  resultLabel: string;
  resultDigit: string;
  plusButton: string;
  activeText: string;
}

export const PLACE_COLOR_THEMES: Record<PlaceColorKey, PlaceColorTheme> = {
  // Decena de mil (DM) - Naranja
  tenThousands: {
    columnBase: 'border-orange-300 bg-orange-50/60',
    columnFocused: 'border-orange-600 bg-orange-50/90 ring-2 ring-orange-500/35',
    headerBox: 'border-b border-orange-700 bg-orange-600 text-white',
    headerTitle: 'text-white',
    headerSub: 'text-orange-100',
    resultBox: 'border-orange-300 bg-orange-50/80',
    resultLabel: 'text-orange-900',
    resultDigit: 'text-orange-950',
    plusButton: 'border-orange-300 bg-orange-100 text-orange-950 hover:bg-orange-200',
    activeText: 'text-orange-800',
  },
  // Unidad de mil (UM) - Amarilla
  thousands: {
    columnBase: 'border-yellow-400 bg-yellow-50/70',
    columnFocused: 'border-yellow-500 bg-yellow-50 ring-2 ring-yellow-400/50',
    headerBox: 'border-b border-yellow-400 bg-yellow-300 text-yellow-950',
    headerTitle: 'text-yellow-950',
    headerSub: 'text-yellow-900',
    resultBox: 'border-yellow-400 bg-yellow-50/90',
    resultLabel: 'text-yellow-950',
    resultDigit: 'text-yellow-950',
    plusButton: 'border-yellow-400 bg-yellow-200 text-yellow-950 hover:bg-yellow-300',
    activeText: 'text-yellow-900',
  },
  // Centena (C) - Verde
  hundreds: {
    columnBase: 'border-green-300 bg-green-50/60',
    columnFocused: 'border-green-600 bg-green-50/90 ring-2 ring-green-600/35',
    headerBox: 'border-b border-green-700 bg-green-600 text-white',
    headerTitle: 'text-white',
    headerSub: 'text-green-100',
    resultBox: 'border-green-300 bg-green-50/80',
    resultLabel: 'text-green-900',
    resultDigit: 'text-green-950',
    plusButton: 'border-green-300 bg-green-100 text-green-950 hover:bg-green-200',
    activeText: 'text-green-800',
  },
  // Decena (D) - Roja
  tens: {
    columnBase: 'border-red-300 bg-red-50/60',
    columnFocused: 'border-red-600 bg-red-50/90 ring-2 ring-red-500/35',
    headerBox: 'border-b border-red-700 bg-red-600 text-white',
    headerTitle: 'text-white',
    headerSub: 'text-red-100',
    resultBox: 'border-red-300 bg-red-50/80',
    resultLabel: 'text-red-900',
    resultDigit: 'text-red-950',
    plusButton: 'border-red-300 bg-red-100 text-red-950 hover:bg-red-200',
    activeText: 'text-red-800',
  },
  // Unidad (U) - Azul
  units: {
    columnBase: 'border-blue-300 bg-blue-50/60',
    columnFocused: 'border-blue-600 bg-blue-50/90 ring-2 ring-blue-500/35',
    headerBox: 'border-b border-blue-700 bg-blue-600 text-white',
    headerTitle: 'text-white',
    headerSub: 'text-blue-100',
    resultBox: 'border-blue-300 bg-blue-50/80',
    resultLabel: 'text-blue-900',
    resultDigit: 'text-blue-950',
    plusButton: 'border-blue-300 bg-blue-100 text-blue-950 hover:bg-blue-200',
    activeText: 'text-blue-800',
  },
};

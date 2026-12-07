export type SpeechPace = 'normal' | 'slow';

const SPEECH_PACE_KEY = 'mercado_aula_speech_pace';

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function getSpeechPace(): SpeechPace {
  if (typeof window === 'undefined') return 'normal';
  try {
    return localStorage.getItem(SPEECH_PACE_KEY) === 'slow' ? 'slow' : 'normal';
  } catch {
    return 'normal';
  }
}

export function setSpeechPace(pace: SpeechPace): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SPEECH_PACE_KEY, pace);
  } catch {
    // Ignore storage errors
  }
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore speech synthesis errors on restricted environments
  }
}

export function formatSpeechForChileanPesos(text: string): string {
  return text
    .replace(/\$\s?(\d{1,3}(?:\.\d{3})+|\d+)/g, (_match, rawNum: string) => {
      const numericString = rawNum.replace(/\./g, '');
      const value = parseInt(numericString, 10);
      if (value === 1) return '1 peso';
      return `${numericString} pesos`;
    })
    .replace(/\$/g, 'pesos')
    .replace(/\s*=\s*/g, ' es igual a ')
    .replace(/→/g, ' pasa a ')
    .replace(/\bCLP\b/g, 'pesos chilenos');
}

export function speakSpanish(text: string): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
    const spokenText = formatSpeechForChileanPesos(text);
    const utterance = new SpeechSynthesisUtterance(spokenText);
    utterance.lang = 'es-CL';
    utterance.rate = getSpeechPace() === 'slow' ? 0.72 : 0.92;
    utterance.pitch = 1;

    const voices = window.speechSynthesis.getVoices();
    const preferredVoice =
      voices.find((v) => v.lang.toLowerCase() === 'es-cl') ??
      voices.find((v) => v.lang.toLowerCase().startsWith('es-419')) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('es'));
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis errors
  }
}

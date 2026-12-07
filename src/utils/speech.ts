export type SpeechPace = 'normal' | 'slow';

const SPEECH_PACE_KEY = 'mercado_aula_speech_pace';

let activeSessionId = 0;
let pauseTimeoutId: number | null = null;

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

function clearPendingSpeechTimer(): void {
  if (pauseTimeoutId !== null && typeof window !== 'undefined') {
    window.clearTimeout(pauseTimeoutId);
    pauseTimeoutId = null;
  }
}

export function stopSpeaking(): void {
  activeSessionId += 1;
  clearPendingSpeechTimer();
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

function selectSpanishVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang.toLowerCase() === 'es-cl') ??
    voices.find((v) => v.lang.toLowerCase().startsWith('es-419')) ??
    voices.find((v) => v.lang.toLowerCase().startsWith('es'))
  );
}

export function speakSpanish(text: string): void {
  if (!isSpeechSupported()) return;
  try {
    activeSessionId += 1;
    const currentSession = activeSessionId;
    clearPendingSpeechTimer();
    window.speechSynthesis.cancel();

    const spokenText = formatSpeechForChileanPesos(text);
    const isSlow = getSpeechPace() === 'slow';
    const rate = isSlow ? 0.55 : 0.92;
    const preferredVoice = selectSpanishVoice();

    if (!isSlow) {
      const utterance = new SpeechSynthesisUtterance(spokenText);
      utterance.lang = 'es-CL';
      utterance.rate = rate;
      utterance.pitch = 1;
      if (preferredVoice) {
        utterance.voice = preferredVoice;
      }
      window.speechSynthesis.speak(utterance);
      return;
    }

    // Slow mode: split into sentences and pause gently between ideas for Lectura Fácil clarity
    const rawChunks = spokenText.match(/[^.!?]+[.!?]*/g) ?? [spokenText];
    const chunks = rawChunks.map((part) => part.trim()).filter(Boolean);
    if (chunks.length === 0) return;

    const speakChunkAt = (index: number) => {
      if (currentSession !== activeSessionId || index >= chunks.length) return;
      const utterance = new SpeechSynthesisUtterance(chunks[index]);
      utterance.lang = 'es-CL';
      utterance.rate = rate;
      utterance.pitch = 1;
      if (preferredVoice) {
        utterance.voice = preferredVoice;
      }

      if (index + 1 < chunks.length) {
        utterance.onend = () => {
          if (currentSession !== activeSessionId) return;
          pauseTimeoutId = window.setTimeout(() => {
            speakChunkAt(index + 1);
          }, 360);
        };
        utterance.onerror = () => {
          if (currentSession !== activeSessionId) return;
          pauseTimeoutId = window.setTimeout(() => {
            speakChunkAt(index + 1);
          }, 150);
        };
      }

      window.speechSynthesis.speak(utterance);
    };

    speakChunkAt(0);
  } catch {
    // Ignore speech synthesis errors
  }
}

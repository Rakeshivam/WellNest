import { Platform } from 'react-native';

export type SpeechLang = 'en' | 'hi';

type ExpoSpeechLike = {
  speak?: (text: string, options?: { language?: string; rate?: number }) => void;
  stop?: () => Promise<void> | void;
};

interface WebSpeechUtteranceLike {
  lang: string;
  rate: number;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

interface WebSpeechSynthesisLike {
  cancel: () => void;
  speak: (utterance: WebSpeechUtteranceLike) => void;
}

type WebUtteranceConstructor = new (text: string) => WebSpeechUtteranceLike;

let activeWebUtterance: WebSpeechUtteranceLike | null = null;

function getNativeSpeech(): ExpoSpeechLike | null {
  if (Platform.OS === 'web') return null;
  try {
    // Optional native binding when built with expo-speech; safe no-op otherwise.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-speech') as ExpoSpeechLike;
  } catch {
    return null;
  }
}

export function stopCareSpeech(): void {
  if (Platform.OS === 'web' && typeof globalThis !== 'undefined') {
    const synth = (globalThis as { speechSynthesis?: WebSpeechSynthesisLike }).speechSynthesis;
    if (synth) {
      synth.cancel();
    }
    activeWebUtterance = null;
    return;
  }

  const nativeSpeech = getNativeSpeech();
  void nativeSpeech?.stop?.();
}

/**
 * Reads clinical or routine guidance aloud in the user's selected language so
 * patients who prefer listening over reading can verify doses and warnings safely.
 */
export function speakCareText(
  text: string,
  language: SpeechLang,
  onDone?: () => void,
): boolean {
  const clean = text.trim();
  if (!clean) return false;

  const localeTag = language === 'hi' ? 'hi-IN' : 'en-IN';
  stopCareSpeech();

  if (Platform.OS === 'web' && typeof globalThis !== 'undefined') {
    const g = globalThis as {
      speechSynthesis?: WebSpeechSynthesisLike;
      SpeechSynthesisUtterance?: WebUtteranceConstructor;
    };
    if (!g.speechSynthesis || !g.SpeechSynthesisUtterance) {
      onDone?.();
      return false;
    }

    const utterance = new g.SpeechSynthesisUtterance(clean);
    utterance.lang = localeTag;
    utterance.rate = 0.92;
    utterance.onend = () => {
      activeWebUtterance = null;
      onDone?.();
    };
    utterance.onerror = () => {
      activeWebUtterance = null;
      onDone?.();
    };
    activeWebUtterance = utterance;
    g.speechSynthesis.speak(utterance);
    return Boolean(activeWebUtterance);
  }

  const nativeSpeech = getNativeSpeech();
  if (nativeSpeech?.speak) {
    nativeSpeech.speak(clean, { language: localeTag, rate: 0.92 });
    return true;
  }

  onDone?.();
  return false;
}

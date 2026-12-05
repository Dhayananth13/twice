import {
  DEFAULT_LANGUAGE,
  pickVoiceForLanguage,
  TWICE_SPEAK_SCRIPTS,
  type LanguageCode,
} from './languages';

export const TWICE_SPEAK_SCRIPT = TWICE_SPEAK_SCRIPTS[DEFAULT_LANGUAGE];

export function isSpeechSynthesisAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function getTwiceSpeakScript(lang: LanguageCode): string {
  return TWICE_SPEAK_SCRIPTS[lang] ?? TWICE_SPEAK_SCRIPT;
}

export function buildUtteranceForLanguage(
  voices: readonly SpeechSynthesisVoice[],
  lang: LanguageCode,
  localizedText: string,
  englishFallbackText: string,
): { text: string; lang: string; voice?: SpeechSynthesisVoice } {
  if (voices.length === 0 || lang === 'en-IN') {
    const { voice } = pickVoiceForLanguage(voices, lang);
    return {
      text: localizedText,
      lang: voice?.lang ?? lang,
      voice,
    };
  }

  const { voice, matchedTarget } = pickVoiceForLanguage(voices, lang);
  if (matchedTarget && voice) {
    return { text: localizedText, lang: voice.lang, voice };
  }

  // Phone has no voice for the chosen language: fall back cleanly to English voice
  return {
    text: englishFallbackText,
    lang: voice?.lang ?? 'en-IN',
    voice,
  };
}

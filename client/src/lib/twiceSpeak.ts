export const TWICE_SPEAK_SCRIPT =
  'This call is being checked by a scam safety assistant. Real police, CBI and banks never ask for money on a call. This conversation is ending now, and this number is being reported to the cyber crime helpline 1930.';

export function isSpeechSynthesisAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function pickIndianEnglishVoice(
  voices: readonly SpeechSynthesisVoice[],
): SpeechSynthesisVoice | undefined {
  return (
    voices.find((v) => v.lang.toLowerCase() === 'en-in') ??
    voices.find((v) => v.lang.toLowerCase().startsWith('en-in')) ??
    voices.find((v) => v.lang.toLowerCase().startsWith('en'))
  );
}

export const SUPPORTED_LANGUAGES = [
  { code: 'en-IN', englishName: 'English', label: 'English (India)' },
  { code: 'hi-IN', englishName: 'Hindi', label: 'Hindi – हिन्दी' },
  { code: 'ta-IN', englishName: 'Tamil', label: 'Tamil – தமிழ்' },
  { code: 'te-IN', englishName: 'Telugu', label: 'Telugu – తెలుగు' },
  { code: 'kn-IN', englishName: 'Kannada', label: 'Kannada – ಕನ್ನಡ' },
  { code: 'ml-IN', englishName: 'Malayalam', label: 'Malayalam – മലയാളം' },
  { code: 'mr-IN', englishName: 'Marathi', label: 'Marathi – मराठी' },
  { code: 'bn-IN', englishName: 'Bengali', label: 'Bengali – বাংলা' },
  { code: 'gu-IN', englishName: 'Gujarati', label: 'Gujarati – ગુજરાતી' },
  { code: 'pa-IN', englishName: 'Punjabi', label: 'Punjabi – ਪੰਜਾਬੀ' },
  { code: 'ur-IN', englishName: 'Urdu', label: 'Urdu – اردو' },
] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];

export const DEFAULT_LANGUAGE: LanguageCode = 'en-IN';

const LANGUAGE_MAP = new Map<string, (typeof SUPPORTED_LANGUAGES)[number]>(
  SUPPORTED_LANGUAGES.map((lang) => [lang.code, lang]),
);

/**
 * Type guard verifying whether an unknown value is a supported BCP-47 language code.
 */
export function isSupportedLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === 'string' && LANGUAGE_MAP.has(value);
}

/**
 * Returns metadata (code, English name, native script label) for a supported language.
 */
export function getLanguageInfo(code: LanguageCode) {
  return LANGUAGE_MAP.get(code) ?? SUPPORTED_LANGUAGES[0];
}

import { describe, expect, it } from 'vitest';
import {
  getLanguageInfo,
  pickVoiceForLanguage,
  SUPPORTED_LANGUAGES,
  TWICE_SPEAK_SCRIPTS,
} from '../client/src/lib/languages.js';
import {
  buildWhatsAppAlertMessage,
  buildWhatsAppUrl,
  isValidInternationalPhone,
  normalizePhoneForTel,
  normalizePhoneForWa,
} from '../client/src/lib/trustedContact.js';
import {
  buildUtteranceForLanguage,
  getTwiceSpeakScript,
} from '../client/src/lib/twiceSpeak.js';
import type { AnalysisResult } from '../shared/types.js';

describe('trustedContact helpers', () => {
  it('validates international phone numbers and normalizes for WhatsApp and tel:', () => {
    expect(isValidInternationalPhone('+91 98765 43210')).toBe(true);
    expect(isValidInternationalPhone('9876543210')).toBe(true);
    expect(isValidInternationalPhone('12345')).toBe(false);

    expect(normalizePhoneForWa('+91 98765-43210')).toBe('919876543210');
    expect(normalizePhoneForTel('+91 98765-43210')).toBe('+919876543210');
  });

  it('builds plain-English WhatsApp alert messages without repeating "they"', () => {
    const scamAnalysis: AnalysisResult = {
      pressureScore: 90,
      stage: 'payment',
      tacticsDetected: ['Authority', 'Payment'],
      nextMove: 'Demand urgent transfer',
      counterLine: 'Hanging up now.',
      verdict: 'scam',
      calmMessage: 'Stay calm.',
    };

    const msg = buildWhatsAppAlertMessage(
      scamAnalysis,
      "This is CBI. Transfer money now and don't tell anyone.",
    );
    expect(msg).toBe(
      "I'm on a call from someone claiming to be CBI. They want money and told me not to tell anyone. Please call me now.",
    );

    const url = buildWhatsAppUrl('+91 98765 43210', msg);
    expect(url.startsWith('https://wa.me/919876543210?text=')).toBe(true);
    expect(decodeURIComponent(url.split('text=')[1])).toBe(msg);
  });

  it('builds fear and fallback WhatsApp messages accurately', () => {
    const fearAnalysis: AnalysisResult = {
      pressureScore: 60,
      stage: 'fear',
      tacticsDetected: ['Fear'],
      nextMove: 'Demand secrecy',
      counterLine: 'Hanging up.',
      verdict: 'suspicious',
      calmMessage: 'Stay calm.',
    };

    expect(
      buildWhatsAppAlertMessage(
        fearAnalysis,
        'Police say there is an arrest warrant.',
      ),
    ).toBe(
      "I'm on a call from someone claiming to be police. They are threatening me with arrest. Please call me now.",
    );
  });
});

describe('languages & Let Twice speak localization', () => {
  it('lists all 11 supported Indian languages with English and native script names', () => {
    expect(SUPPORTED_LANGUAGES).toHaveLength(11);
    expect(getLanguageInfo('en-IN').label).toBe('English (India)');
    expect(getLanguageInfo('ta-IN').label).toBe('Tamil – தமிழ்');
    expect(getLanguageInfo('hi-IN').label).toBe('Hindi – हिन्दी');
  });

  it('provides non-empty truthful Let Twice speak scripts for all 11 languages', () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      const script = getTwiceSpeakScript(lang.code);
      expect(script).toBe(TWICE_SPEAK_SCRIPTS[lang.code]);
      expect(script).toContain('1930');
      expect(script.toLowerCase()).not.toContain('record');
    }
  });

  it('picks matching speechSynthesis voice or falls back to English when unavailable', () => {
    const fakeVoices = [
      { lang: 'en-IN', name: 'Rishi' },
      { lang: 'hi-IN', name: 'Lekha' },
    ] as unknown as SpeechSynthesisVoice[];

    const hindiMatch = pickVoiceForLanguage(fakeVoices, 'hi-IN');
    expect(hindiMatch.matchedTarget).toBe(true);
    expect(hindiMatch.voice?.lang).toBe('hi-IN');

    const tamilFallback = buildUtteranceForLanguage(
      fakeVoices,
      'ta-IN',
      TWICE_SPEAK_SCRIPTS['ta-IN'],
      TWICE_SPEAK_SCRIPTS['en-IN'],
    );
    expect(tamilFallback.lang).toBe('en-IN');
    expect(tamilFallback.text).toBe(TWICE_SPEAK_SCRIPTS['en-IN']);
  });
});

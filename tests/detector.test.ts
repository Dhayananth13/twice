import { describe, expect, it } from 'vitest';
import {
  analyzeLocally,
  determineStage,
  mergeAnalysisResults,
  tokenizeTranscript,
} from '../shared/detector.js';
import type { AnalysisResult, TacticCategory } from '../shared/types.js';
import { SUPPORTED_LANGUAGES } from '../shared/languages.js';
import { buildWhatsAppAlertMessage } from '../client/src/lib/trustedContact.js';
import { TWICE_SPEAK_SCRIPTS } from '../client/src/lib/languages.js';
import { TWICE_SPEAK_SCRIPT } from '../client/src/lib/twiceSpeak.js';

describe('tokenizeTranscript', () => {
  it('highlights all four tactic categories inline while keeping original spacing', () => {
    const sample =
      "CBI officer says there is an arrest warrant. Don't tell anyone and transfer UPI verification amount.";
    const tokens = tokenizeTranscript(sample);

    const tagged = tokens
      .filter((t) => t.category)
      .map((t) => ({ text: t.text.toLowerCase(), category: t.category }));

    expect(tagged).toContainEqual({ text: 'cbi', category: 'AUTHORITY' });
    expect(tagged).toContainEqual({ text: 'officer', category: 'AUTHORITY' });
    expect(tagged).toContainEqual({ text: 'arrest', category: 'FEAR' });
    expect(tagged).toContainEqual({ text: 'warrant', category: 'FEAR' });
    expect(tagged).toContainEqual({
      text: "don't tell anyone",
      category: 'SECRECY',
    });
    expect(tagged).toContainEqual({ text: 'transfer', category: 'PAYMENT' });
    expect(tagged).toContainEqual({ text: 'upi', category: 'PAYMENT' });
    expect(tagged).toContainEqual({
      text: 'verification amount',
      category: 'PAYMENT',
    });

    expect(tokens.map((t) => t.text).join('')).toBe(sample);
  });

  it('prefers longer multi-word phrases over shorter inner words', () => {
    const tokens = tokenizeTranscript('This is a money laundering case.');
    const fearTokens = tokens.filter((t) => t.category === 'FEAR');
    expect(fearTokens.map((t) => t.text)).toEqual(['money laundering', 'case']);
  });
});

describe('determineStage', () => {
  it('progresses through approach -> trust -> fear -> isolation -> payment', () => {
    expect(determineStage(new Set<TacticCategory>(), 0, 'Hello')).toBe(
      'approach',
    );
    expect(
      determineStage(
        new Set<TacticCategory>(['AUTHORITY']),
        1,
        'This is CBI with your case number',
      ),
    ).toBe('trust');
    expect(
      determineStage(new Set<TacticCategory>(['AUTHORITY', 'FEAR']), 1, ''),
    ).toBe('fear');
    expect(
      determineStage(
        new Set<TacticCategory>(['AUTHORITY', 'FEAR', 'SECRECY']),
        1,
        '',
      ),
    ).toBe('isolation');
    expect(
      determineStage(
        new Set<TacticCategory>(['AUTHORITY', 'FEAR', 'SECRECY', 'PAYMENT']),
        1,
        '',
      ),
    ).toBe('payment');
  });
});

describe('analyzeLocally', () => {
  it('returns calm unclear defaults for empty transcript', () => {
    const result = analyzeLocally('   ');
    expect(result.pressureScore).toBe(0);
    expect(result.stage).toBe('approach');
    expect(result.verdict).toBe('unclear');
    expect(result.tacticsDetected).toEqual([]);
  });

  it('marks a multi-tactic digital arrest script as scam with pressureScore >= 70', () => {
    const result = analyzeLocally(
      "CBI police say there is a drugs parcel and arrest warrant. Don't tell anyone and transfer verification amount to safe account.",
    );

    expect(result.pressureScore).toBeGreaterThanOrEqual(70);
    expect(result.pressureScore).toBeLessThanOrEqual(100);
    expect(result.stage).toBe('payment');
    expect(result.verdict).toBe('scam');
    expect(result.tacticsDetected.length).toBe(4);
    expect(result.nextMove.split(/\s+/).length).toBeLessThanOrEqual(15);
    expect(result.counterLine.length).toBeGreaterThan(10);
  });

  it('detects suspicious isolation stage before payment demand arrives', () => {
    const result = analyzeLocally(
      "Customs officer says my Aadhaar parcel has drugs. Stay on the call and don't tell family.",
    );
    expect(result.stage).toBe('isolation');
    expect(result.pressureScore).toBeGreaterThanOrEqual(70);
    expect(result.verdict).toBe('scam');
  });
});

describe('mergeAnalysisResults', () => {
  const baseLocal: AnalysisResult = {
    pressureScore: 82,
    stage: 'isolation',
    tacticsDetected: ['Secrecy & isolation'],
    nextMove: 'They will ask for money into a "safe account" for verification.',
    counterLine: 'I am hanging up now and calling 1930 and my family.',
    verdict: 'scam',
    calmMessage: 'No real police asks you to hide a call from family.',
  };

  it('returns local analysis when AI analysis is null', () => {
    expect(mergeAnalysisResults(baseLocal, null)).toEqual(baseLocal);
  });

  it('uses local stage and local nextMove when local stage is further along the script', () => {
    const olderStageAi: AnalysisResult = {
      pressureScore: 55,
      stage: 'fear',
      tacticsDetected: ['Fear & threat tactics'],
      nextMove: 'AI older prediction about isolation',
      counterLine: 'AI counter line',
      verdict: 'suspicious',
      calmMessage: 'AI calm message',
    };

    const merged = mergeAnalysisResults(baseLocal, olderStageAi);
    expect(merged.stage).toBe('isolation');
    expect(merged.nextMove).toBe(baseLocal.nextMove);
    expect(merged.pressureScore).toBe(82);
    expect(merged.verdict).toBe('scam');
  });

  it('keeps AI stage and AI nextMove when AI stage is equal or further along', () => {
    const furtherAi: AnalysisResult = {
      pressureScore: 92,
      stage: 'payment',
      tacticsDetected: ['Payment demand'],
      nextMove: 'They will pressure you to send UPI immediately.',
      counterLine: 'I will not send any money. Goodbye.',
      verdict: 'scam',
      calmMessage: 'Hang up safely now.',
    };

    const merged = mergeAnalysisResults(baseLocal, furtherAi);
    expect(merged.stage).toBe('payment');
    expect(merged.nextMove).toBe(furtherAi.nextMove);
    expect(merged.pressureScore).toBe(92);
    expect(merged.counterLine).toBe(furtherAi.counterLine);
  });
});

describe('buildWhatsAppAlertMessage', () => {
  it('never repeats "they" when joining payment and secrecy details', () => {
    const transcript =
      "This is CBI. Transfer money now and don't tell anyone.";
    const analysis = analyzeLocally(transcript);
    const msg = buildWhatsAppAlertMessage(analysis, transcript);

    expect(msg).toBe(
      "I'm on a call from someone claiming to be CBI. They want money and told me not to tell anyone. Please call me now.",
    );
    expect(msg.toLowerCase()).not.toContain('they they');
  });
});

describe('TWICE_SPEAK_SCRIPT', () => {
  it('uses truthful wording without claiming the call is recorded', () => {
    expect(TWICE_SPEAK_SCRIPT).toBe(
      'This call is being checked by a scam safety assistant. Real police, CBI and banks never ask for money on a call. This conversation is ending now, and this number is being reported to the cyber crime helpline 1930.',
    );
    expect(TWICE_SPEAK_SCRIPT.toLowerCase()).not.toContain('record');
  });

  it('provides pre-written static scripts for all 11 supported languages', () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      const text = TWICE_SPEAK_SCRIPTS[lang.code];
      expect(text).toBeTruthy();
      expect(text.length).toBeGreaterThan(40);
      expect(text).toContain('1930');
    }
  });
});

describe('multi-language local detector (Hindi Devanagari & romanised)', () => {
  it('detects Devanagari Hindi digital arrest tactics inline and scores as scam', () => {
    const sample =
      'सीबीआई पुलिस कहती है गिरफ्तारी वारंट है। किसी को मत बताना और पैसे भेजो।';
    const tokens = tokenizeTranscript(sample);
    const categories = new Set(
      tokens.filter((t) => t.category).map((t) => t.category),
    );

    expect(categories).toContain('AUTHORITY');
    expect(categories).toContain('FEAR');
    expect(categories).toContain('SECRECY');
    expect(categories).toContain('PAYMENT');

    const analysis = analyzeLocally(sample);
    expect(analysis.pressureScore).toBeGreaterThanOrEqual(70);
    expect(analysis.stage).toBe('payment');
    expect(analysis.verdict).toBe('scam');
  });

  it('detects romanised Hinglish digital arrest keywords', () => {
    const sample =
      'Police adhikari bol rahe hain giraftar warant hai, kisi ko mat batana aur paise bhejo.';
    const analysis = analyzeLocally(sample);

    expect(analysis.pressureScore).toBeGreaterThanOrEqual(70);
    expect(analysis.stage).toBe('payment');
    expect(analysis.verdict).toBe('scam');
    expect(analysis.tacticsDetected.length).toBe(4);
  });
});

import { describe, expect, it } from 'vitest';
import {
  analyzeLocally,
  determineStage,
  tokenizeTranscript,
} from '../shared/detector.js';
import type { TacticCategory } from '../shared/types.js';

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

import { describe, expect, it } from 'vitest';
import {
  MAX_TRANSCRIPT_CHARS,
  parseAndValidateAnalysisResult,
  validateAnalyzeRequest,
} from '../shared/validation.js';

describe('validateAnalyzeRequest', () => {
  it('accepts a valid transcript payload', () => {
    const res = validateAnalyzeRequest({
      transcript: 'Hello, this is CBI calling about your parcel.',
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.transcript).toBe(
        'Hello, this is CBI calling about your parcel.',
      );
      expect(res.value.image).toBeUndefined();
    }
  });

  it('accepts an image-only PNG data URL payload', () => {
    const res = validateAnalyzeRequest({
      transcript: '',
      image: 'data:image/png;base64,iVBORw0KGgo=',
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.image).toEqual({
        mimeType: 'image/png',
        data: 'iVBORw0KGgo=',
      });
    }
  });

  it('rejects empty transcript without an image', () => {
    const res = validateAnalyzeRequest({ transcript: '   ' });
    expect(res.ok).toBe(false);
  });

  it('rejects non-object bodies and oversized transcripts', () => {
    expect(validateAnalyzeRequest(null).ok).toBe(false);
    expect(validateAnalyzeRequest([]).ok).toBe(false);
    expect(
      validateAnalyzeRequest({
        transcript: 'a'.repeat(MAX_TRANSCRIPT_CHARS + 1),
      }).ok,
    ).toBe(false);
  });

  it('rejects unsupported image MIME types', () => {
    const res = validateAnalyzeRequest({
      transcript: 'Notice',
      image: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
    });
    expect(res.ok).toBe(false);
  });
});

describe('parseAndValidateAnalysisResult', () => {
  const validPayload = {
    pressureScore: 84.6,
    stage: 'isolation',
    tacticsDetected: ['Fake CBI claim', 'Told you not to tell family'],
    nextMove: 'They will ask for money into a safe account.',
    counterLine: 'I am hanging up and calling 1930.',
    verdict: 'scam',
    calmMessage: 'No digital arrest exists in Indian law.',
  };

  it('parses valid JSON string (including markdown fences) and clamps/rounds score', () => {
    const wrapped = `\`\`\`json\n${JSON.stringify({
      ...validPayload,
      pressureScore: 145,
    })}\n\`\`\``;

    const parsed = parseAndValidateAnalysisResult(wrapped);
    expect(parsed).not.toBeNull();
    expect(parsed?.pressureScore).toBe(100);
    expect(parsed?.stage).toBe('isolation');
    expect(parsed?.verdict).toBe('scam');
  });

  it('rejects invalid stage, verdict, or missing required strings', () => {
    expect(
      parseAndValidateAnalysisResult({ ...validPayload, stage: 'unknown' }),
    ).toBeNull();
    expect(
      parseAndValidateAnalysisResult({ ...validPayload, verdict: 'danger' }),
    ).toBeNull();
    expect(
      parseAndValidateAnalysisResult({ ...validPayload, nextMove: '   ' }),
    ).toBeNull();
    expect(parseAndValidateAnalysisResult('not json at all')).toBeNull();
  });
});

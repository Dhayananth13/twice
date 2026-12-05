import {
  DEFAULT_LANGUAGE,
  isSupportedLanguageCode,
  type LanguageCode,
} from './languages.js';
import type { AnalysisResult, ScamStage, Verdict } from './types.js';

export const MAX_TRANSCRIPT_CHARS = 15_000;
export const MAX_IMAGE_BASE64_CHARS = 5_600_000; // ~4 MB decoded binary

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);

const VALID_STAGES = new Set<ScamStage>([
  'approach',
  'trust',
  'fear',
  'isolation',
  'payment',
]);

const VALID_VERDICTS = new Set<Verdict>(['scam', 'suspicious', 'unclear']);

export interface ParsedImageInput {
  mimeType: string;
  data: string;
}

export interface ValidatedAnalyzeRequest {
  transcript: string;
  image?: ParsedImageInput;
  callerLanguage: LanguageCode;
  replyLanguage: LanguageCode;
}

export type RequestValidationResult =
  { ok: true; value: ValidatedAnalyzeRequest } | { ok: false; error: string };

/**
 * Parses and validates a base64 or data-URL image upload (PNG, JPEG, WebP under 4 MB).
 */
export function parseBase64Image(raw: string): ParsedImageInput | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_IMAGE_BASE64_CHARS) {
    return null;
  }

  let mimeType = 'image/png';
  let data = trimmed;

  const dataUrlMatch = /^data:([^;]+);base64,(.+)$/is.exec(trimmed);
  if (dataUrlMatch) {
    mimeType = dataUrlMatch[1].toLowerCase();
    if (mimeType === 'image/jpg') {
      mimeType = 'image/jpeg';
    }
    data = dataUrlMatch[2].replace(/\s+/g, '');
  } else {
    data = trimmed.replace(/\s+/g, '');
  }

  if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
    return null;
  }

  if (!data || data.length > MAX_IMAGE_BASE64_CHARS) {
    return null;
  }

  // Basic base64 character validation
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data)) {
    return null;
  }

  return { mimeType, data };
}

/**
 * Validates and normalizes an incoming POST /api/analyze request body.
 */
export function validateAnalyzeRequest(body: unknown): RequestValidationResult {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const record = body as Record<string, unknown>;
  const rawTranscript = record.transcript;
  const rawImage = record.image;

  if (typeof rawTranscript !== 'string') {
    return { ok: false, error: 'transcript must be a string.' };
  }

  const transcript = rawTranscript.trim();
  if (transcript.length > MAX_TRANSCRIPT_CHARS) {
    return {
      ok: false,
      error: `transcript exceeds maximum length of ${MAX_TRANSCRIPT_CHARS} characters.`,
    };
  }

  let parsedImage: ParsedImageInput | undefined;
  if (rawImage !== undefined && rawImage !== null && rawImage !== '') {
    if (typeof rawImage !== 'string') {
      return { ok: false, error: 'image must be a base64 string.' };
    }
    const parsed = parseBase64Image(rawImage);
    if (!parsed) {
      return {
        ok: false,
        error:
          'image must be a valid PNG, JPEG, or WebP base64 string under 4 MB.',
      };
    }
    parsedImage = parsed;
  }

  let callerLanguage: LanguageCode = DEFAULT_LANGUAGE;
  if (record.callerLanguage !== undefined && record.callerLanguage !== null) {
    if (!isSupportedLanguageCode(record.callerLanguage)) {
      return {
        ok: false,
        error: 'callerLanguage must be one of the supported language codes.',
      };
    }
    callerLanguage = record.callerLanguage;
  }

  let replyLanguage: LanguageCode = DEFAULT_LANGUAGE;
  if (record.replyLanguage !== undefined && record.replyLanguage !== null) {
    if (!isSupportedLanguageCode(record.replyLanguage)) {
      return {
        ok: false,
        error: 'replyLanguage must be one of the supported language codes.',
      };
    }
    replyLanguage = record.replyLanguage;
  }

  if (!transcript && !parsedImage) {
    return {
      ok: false,
      error: 'Provide either a non-empty transcript or a screenshot image.',
    };
  }

  return {
    ok: true,
    value: {
      transcript,
      image: parsedImage,
      callerLanguage,
      replyLanguage,
    },
  };
}

function stripJsonCodeFence(text: string): string {
  const trimmed = text.trim();
  const fenceMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

/**
 * Parses and validates a Gemini or API JSON payload into a safe AnalysisResult.
 */
export function parseAndValidateAnalysisResult(
  raw: unknown,
): AnalysisResult | null {
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    const cleaned = stripJsonCodeFence(raw);
    if (!cleaned) return null;
    try {
      obj = JSON.parse(cleaned);
    } catch {
      return null;
    }
  }

  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return null;
  }

  const record = obj as Record<string, unknown>;

  const rawScore = record.pressureScore;
  if (typeof rawScore !== 'number' || !Number.isFinite(rawScore)) {
    return null;
  }
  const pressureScore = Math.max(0, Math.min(100, Math.round(rawScore)));

  const stage = record.stage;
  if (typeof stage !== 'string' || !VALID_STAGES.has(stage as ScamStage)) {
    return null;
  }

  const verdict = record.verdict;
  if (typeof verdict !== 'string' || !VALID_VERDICTS.has(verdict as Verdict)) {
    return null;
  }

  const rawTactics = record.tacticsDetected;
  if (!Array.isArray(rawTactics)) {
    return null;
  }
  const tacticsDetected = rawTactics
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, 140))
    .filter(Boolean)
    .slice(0, 8);

  const nextMove =
    typeof record.nextMove === 'string' ? record.nextMove.trim() : '';
  const counterLine =
    typeof record.counterLine === 'string' ? record.counterLine.trim() : '';
  const calmMessage =
    typeof record.calmMessage === 'string' ? record.calmMessage.trim() : '';

  if (!nextMove || !counterLine || !calmMessage) {
    return null;
  }

  const detectedLanguage =
    typeof record.detectedLanguage === 'string' &&
    record.detectedLanguage.trim()
      ? record.detectedLanguage.trim().slice(0, 60)
      : undefined;

  return {
    pressureScore,
    stage: stage as ScamStage,
    tacticsDetected,
    nextMove: nextMove.slice(0, 160),
    counterLine: counterLine.slice(0, 180),
    verdict: verdict as Verdict,
    calmMessage: calmMessage.slice(0, 240),
    ...(detectedLanguage ? { detectedLanguage } : {}),
  };
}

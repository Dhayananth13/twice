import { GoogleGenAI } from '@google/genai';
import { analyzeLocally } from '../../shared/detector.js';
import { getLanguageInfo } from '../../shared/languages.js';
import type { AnalyzeApiResponse } from '../../shared/types.js';
import {
  parseAndValidateAnalysisResult,
  type ValidatedAnalyzeRequest,
} from '../../shared/validation.js';

const DEFAULT_MODEL = 'gemini-flash-latest';
const GEMINI_TIMEOUT_MS = 10_000;

const SYSTEM_INSTRUCTION = [
  'You are a calm fraud-safety analyst for India, expert in the "digital arrest" scam playbook:',
  'impersonating CBI, police, customs, TRAI, NCB, or RBI; claiming a parcel, Aadhaar, or SIM is "linked to a crime";',
  'sending fake warrants or arrest notices on WhatsApp; forcing the victim to stay on a video or voice call;',
  'demanding secrecy from family; and asking for money transfer to a "safe account" or RBI account for "verification".',
  'Key facts: no "digital arrest" exists in Indian law, and no government agency or police officer ever asks for money on a call.',
  'The transcript may be in any Indian language, mixed language, or transliterated (such as Hinglish or Tanglish).',
  'Detect the digital arrest pattern in any language.',
  'Write nextMove, counterLine, calmMessage, and tacticsDetected in the requested replyLanguage, using simple everyday words with no technical or legal jargon.',
  "Predict the scammer's next move in nextMove (max 15 words).",
  'Keep stage and verdict as the exact English enum values.',
  'Set detectedLanguage to the short English name of the primary language spoken in the transcript (for example: "English", "Hindi", "Hinglish", "Tamil", "Telugu", "Kannada", "Malayalam", "Marathi", "Bengali", "Gujarati", "Punjabi", or "Urdu").',
  'Return strict JSON only matching the schema.',
].join(' ');

const ANALYSIS_JSON_SCHEMA = {
  type: 'object',
  properties: {
    pressureScore: {
      type: 'integer',
      description: 'Scam pressure score from 0 (safe) to 100 (certain scam).',
    },
    stage: {
      type: 'string',
      enum: ['approach', 'trust', 'fear', 'isolation', 'payment'],
      description: 'Current stage of the digital arrest script.',
    },
    tacticsDetected: {
      type: 'array',
      items: { type: 'string' },
      description:
        'Short descriptions of manipulation tactics observed, written in replyLanguage.',
    },
    nextMove: {
      type: 'string',
      description:
        'What the caller will likely try next, max 15 words, written in replyLanguage.',
    },
    counterLine: {
      type: 'string',
      description:
        'A short sentence the user can say to end the call, written in replyLanguage.',
    },
    verdict: {
      type: 'string',
      enum: ['scam', 'suspicious', 'unclear'],
      description: 'Overall risk verdict.',
    },
    calmMessage: {
      type: 'string',
      description:
        'Short, warm, calming reassurance for an elderly listener, written in replyLanguage.',
    },
    detectedLanguage: {
      type: 'string',
      description:
        'Short English name of the language detected in the transcript (e.g., "Hindi", "English", "Tamil", "Hinglish").',
    },
  },
  required: [
    'pressureScore',
    'stage',
    'tacticsDetected',
    'nextMove',
    'counterLine',
    'verdict',
    'calmMessage',
    'detectedLanguage',
  ],
};

function buildFallbackResponse(
  request: ValidatedAnalyzeRequest,
): AnalyzeApiResponse {
  if (!request.transcript && request.image) {
    return {
      pressureScore: 65,
      stage: 'fear',
      tacticsDetected: [
        'Screenshot of a legal notice or warrant shared on chat',
      ],
      nextMove:
        'They may demand secrecy or ask you to pay to cancel this notice.',
      counterLine:
        'Real courts and police never serve warrants on WhatsApp. I am hanging up.',
      verdict: 'suspicious',
      calmMessage:
        'Real Indian courts and police do not send arrest warrants on WhatsApp. Do not pay anything.',
      source: 'fallback',
    };
  }

  return {
    ...analyzeLocally(request.transcript),
    source: 'fallback',
  };
}

let cachedClient: { apiKey: string; client: GoogleGenAI } | null = null;

function getClient(apiKey: string): GoogleGenAI {
  if (!cachedClient || cachedClient.apiKey !== apiKey) {
    cachedClient = { apiKey, client: new GoogleGenAI({ apiKey }) };
  }
  return cachedClient.client;
}

/**
 * Analyzes a call transcript (and optional screenshot) with Gemini, falling back to the local detector on timeout or error.
 */
export async function analyzeWithGeminiOrFallback(
  request: ValidatedAnalyzeRequest,
): Promise<AnalyzeApiResponse> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    return buildFallbackResponse(request);
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const ai = getClient(apiKey);
  const callerLang = getLanguageInfo(request.callerLanguage);
  const replyLang = getLanguageInfo(request.replyLanguage);

  const languageDirective = [
    `Expected caller language hint: ${callerLang.englishName} (${callerLang.code}).`,
    `Required replyLanguage for nextMove, counterLine, calmMessage, and tacticsDetected: ${replyLang.label} (${replyLang.code}).`,
  ].join('\n');

  const promptText = request.transcript
    ? `${languageDirective}\n\nCall transcript so far:\n"""\n${request.transcript}\n"""\n${
        request.image
          ? '\nThe user also uploaded a screenshot of a notice/warrant sent by the caller. Inspect it for fake stamps, fake CBI/police/court headers, or payment demands.'
          : ''
      }`
    : `${languageDirective}\n\nThe user uploaded a screenshot of a notice/warrant sent on WhatsApp during a suspicious call. Inspect it carefully for digital arrest scam signs and predict what the caller will try next.`;

  const input = request.image
    ? [
        { type: 'text' as const, text: promptText },
        {
          type: 'image' as const,
          data: request.image.data,
          mime_type: request.image.mimeType,
        },
      ]
    : promptText;

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error('Gemini analysis timed out after 10 seconds'));
    }, GEMINI_TIMEOUT_MS);
  });

  try {
    const interaction = await Promise.race([
      ai.interactions.create({
        model,
        system_instruction: SYSTEM_INSTRUCTION,
        input,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: ANALYSIS_JSON_SCHEMA,
        },
        store: false,
      }),
      timeoutPromise,
    ]);

    const parsed = parseAndValidateAnalysisResult(interaction.output_text);
    if (!parsed) {
      return buildFallbackResponse(request);
    }

    return {
      ...parsed,
      source: 'gemini',
      model,
    };
  } catch (err) {
    console.warn(
      '[twice] Gemini analyze fallback triggered:',
      err instanceof Error ? err.message : 'Unknown error',
    );
    return buildFallbackResponse(request);
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
  }
}

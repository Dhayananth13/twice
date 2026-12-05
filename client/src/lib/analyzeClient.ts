import { analyzeLocally } from '@shared/detector';
import type { LanguageCode } from '@shared/languages';
import type { AnalyzeApiResponse } from '@shared/types';
import { parseAndValidateAnalysisResult } from '@shared/validation';

const CLIENT_TIMEOUT_MS = 12_000;

export async function analyzeCall(params: {
  transcript: string;
  image?: string;
  callerLanguage?: LanguageCode;
  replyLanguage?: LanguageCode;
  signal?: AbortSignal;
}): Promise<AnalyzeApiResponse> {
  const controller = new AbortController();
  let timedOut = false;

  const onParentAbort = () => controller.abort();
  if (params.signal) {
    if (params.signal.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    params.signal.addEventListener('abort', onParentAbort, { once: true });
  }

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, CLIENT_TIMEOUT_MS);

  try {
    const response = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transcript: params.transcript,
        ...(params.image ? { image: params.image } : {}),
        ...(params.callerLanguage
          ? { callerLanguage: params.callerLanguage }
          : {}),
        ...(params.replyLanguage
          ? { replyLanguage: params.replyLanguage }
          : {}),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Analyze request failed with ${response.status}`);
    }

    const json = (await response.json()) as Record<string, unknown>;
    const validated = parseAndValidateAnalysisResult(json);
    if (!validated) {
      throw new Error('Invalid analysis payload from server');
    }

    return {
      ...validated,
      source: json.source === 'gemini' ? 'gemini' : 'fallback',
      model: typeof json.model === 'string' ? json.model : undefined,
    };
  } catch (err) {
    if (!timedOut && params.signal?.aborted) {
      throw err;
    }
    return {
      ...analyzeLocally(params.transcript),
      source: 'fallback',
    };
  } finally {
    clearTimeout(timeoutId);
    params.signal?.removeEventListener('abort', onParentAbort);
  }
}

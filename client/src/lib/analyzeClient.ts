import { analyzeLocally } from '@shared/detector';
import type { AnalyzeApiResponse } from '@shared/types';
import { parseAndValidateAnalysisResult } from '@shared/validation';

const CLIENT_TIMEOUT_MS = 8000;

export async function analyzeCall(params: {
  transcript: string;
  image?: string;
}): Promise<AnalyzeApiResponse> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

  try {
    const response = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transcript: params.transcript,
        ...(params.image ? { image: params.image } : {}),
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
  } catch {
    return {
      ...analyzeLocally(params.transcript),
      source: 'fallback',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

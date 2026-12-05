import type { LanguageCode } from './languages.js';

export type TacticCategory = 'AUTHORITY' | 'FEAR' | 'SECRECY' | 'PAYMENT';

export type ScamStage =
  | 'approach'
  | 'trust'
  | 'fear'
  | 'isolation'
  | 'payment';

export type Verdict = 'scam' | 'suspicious' | 'unclear';

export interface AnalysisResult {
  pressureScore: number;
  stage: ScamStage;
  tacticsDetected: string[];
  nextMove: string;
  counterLine: string;
  verdict: Verdict;
  calmMessage: string;
  detectedLanguage?: string;
}

export interface AnalyzeRequest {
  transcript: string;
  image?: string;
  callerLanguage?: LanguageCode;
  replyLanguage?: LanguageCode;
}

export interface AnalyzeApiResponse extends AnalysisResult {
  source: 'gemini' | 'fallback';
  model?: string;
}

export interface HighlightToken {
  text: string;
  category?: TacticCategory;
  isNew?: boolean;
}

export interface TrustedContact {
  name: string;
  phone: string;
}

export const SCAM_STAGES: readonly {
  id: ScamStage;
  label: string;
  description: string;
}[] = [
  {
    id: 'approach',
    label: 'Approach',
    description: 'Claims to be police, CBI, customs, RBI, or courier',
  },
  {
    id: 'trust',
    label: 'Trust',
    description: 'Quotes fake IDs, case numbers, or your details',
  },
  {
    id: 'fear',
    label: 'Fear',
    description: 'Threatens arrest, warrant, drugs, or crime links',
  },
  {
    id: 'isolation',
    label: 'Isolation',
    description: 'Tells you to stay on the call and tell no one',
  },
  {
    id: 'payment',
    label: 'Payment',
    description: 'Asks to transfer money for "verification" or a "safe account"',
  },
] as const;

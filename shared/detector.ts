import type {
  AnalysisResult,
  HighlightToken,
  ScamStage,
  TacticCategory,
  Verdict,
} from './types.js';

interface RulePattern {
  category: TacticCategory;
  label: string;
  phrase: string;
  regex: RegExp;
}

const RAW_RULES: readonly {
  category: TacticCategory;
  label: string;
  phrases: readonly string[];
}[] = [
  {
    category: 'AUTHORITY',
    label: 'Fake authority claim',
    phrases: [
      // English
      'enforcement directorate',
      'supreme court',
      'cyber crime',
      'cyber cell',
      'commissioner',
      'magistrate',
      'narcotics',
      'inspector',
      'customs',
      'officer',
      'police',
      'court',
      'trai',
      'rbi',
      'cbi',
      'ncb',
      'ips',
      'fedex',
      'dhl',
      // Hindi (Devanagari & romanised)
      'पुलिस',
      'सीबीआई',
      'कस्टम्स',
      'अधिकारी',
      'कोर्ट',
      'आरबीआई',
      'थानेदार',
      'adhikari',
      'thanedar',
      'pulice',
      // Tamil
      'காவல்துறை',
      'போலீஸ்',
      'சிபிஐ',
      'அதிகாரி',
      'நீதிமன்றம்',
      // Telugu
      'పోలీసు',
      'సిబిఐ',
      'అధికారి',
      'కోర్టు',
      // Kannada
      'ಪೊಲೀಸ್',
      'ಸಿಬಿಐ',
      'ಅಧಿಕಾರಿ',
      'ನ್ಯಾಯಾಲಯ',
    ],
  },
  {
    category: 'FEAR',
    label: 'Fear & threat tactics',
    phrases: [
      // English
      'money laundering',
      'digital arrest',
      'non-bailable',
      'bank account blocked',
      'linked to a crime',
      'under arrest',
      'contraband',
      'aadhaar',
      'warrant',
      'arrest',
      'seized',
      'freeze',
      'blocked',
      'illegal',
      'parcel',
      'drugs',
      'crime',
      'case',
      'sim',
      'fir',
      // Hindi (Devanagari & romanised)
      'गिरफ्तार',
      'गिरफ्तारी',
      'वारंट',
      'मुकदमा',
      'ड्रग्स',
      'पार्सल',
      'आधार',
      'मनी लॉन्ड्रिंग',
      'जुर्म',
      'केस',
      'giraftar',
      'giraftari',
      'warant',
      'mukadma',
      'apradh',
      // Tamil
      'கைது',
      'வாரண்ட்',
      'வழக்கு',
      'போதைப்பொருள்',
      'பார்சல்',
      'kaidhu',
      // Telugu
      'అరెస్టు',
      'వారెంట్',
      'కేసు',
      'డ్రగ్స్',
      'పార్శిల్',
      // Kannada
      'ಬಂಧನ',
      'ವಾರೆಂಟ್',
      'ಕೇಸ್',
      'ಡ್ರಗ್ಸ್',
      'ಪಾರ್ಸೆಲ್',
    ],
  },
  {
    category: 'SECRECY',
    label: 'Secrecy & isolation',
    phrases: [
      // English
      "don't tell anyone",
      'do not tell anyone',
      "don't tell your family",
      'do not tell your family',
      "don't tell family",
      'do not tell family',
      'not to tell family',
      'not to tell anyone',
      'stay on the call',
      'stay on this call',
      'stay on video',
      "don't disconnect",
      'do not disconnect',
      "don't hang up",
      'do not hang up',
      'keep this secret',
      'keep it confidential',
      'tell nobody',
      'no one else',
      'confidential',
      // Hindi (Devanagari & romanised)
      'किसी को मत बताना',
      'किसी को मत बोलना',
      'परिवार को मत बताना',
      'फोन मत काटना',
      'कॉल मत काटना',
      'चुप रहो',
      'kisi ko mat batana',
      'kisi ko mat bolna',
      'parivar ko mat batana',
      'ghar walon ko mat batana',
      'call mat katna',
      'phone mat katna',
      'disconnect mat karna',
      // Tamil
      'யாரிடமும் சொல்லாதே',
      'யாருக்கும் சொல்லாதீங்க',
      'போனை வைக்காதே',
      'yaaridamum sollatha',
      // Telugu
      'ఎవరికీ చెప్పకండి',
      'ఫోన్ కట్ చేయకండి',
      'evariki cheppakandi',
      // Kannada
      'ಯಾರಿಗೂ ಹೇಳಬೇಡಿ',
      'ಕರೆ ಕಟ್ ಮಾಡಬೇಡಿ',
      'yarigu helabedi',
    ],
  },
  {
    category: 'PAYMENT',
    label: 'Payment / "verification" demand',
    phrases: [
      // English
      'verification amount',
      'security deposit',
      'clear my name',
      'clear your name',
      'safe account',
      'rbi account',
      'wants money',
      'send money',
      'refundable',
      'bail amount',
      'transfer',
      'qr code',
      'deposit',
      'penalty',
      'upi',
      'neft',
      'rtgs',
      'imps',
      'fine',
      'pay',
      // Hindi (Devanagari & romanised)
      'पैसे भेजो',
      'पैसे ट्रांसफर',
      'रुपये भेजो',
      'सुरक्षित खाता',
      'वेरिफिकेशन',
      'यूपीआई',
      'जुर्माना',
      'paise bhejo',
      'paise transfer',
      'paise daalo',
      'rupaye bhejo',
      'surakshit khata',
      'jurmana',
      // Tamil
      'பணம் அனுப்பு',
      'பணம் செலுத்து',
      'அபராதம்',
      'panam anuppu',
      // Telugu
      'డబ్బులు పంపండి',
      'డబ్బు ట్రాన్స్ఫర్',
      'జరిమానా',
      'dabbulu pampandi',
      // Kannada
      'ಹಣ ಕಳುಹಿಸಿ',
      'ಹಣ ವರ್ಗಾವಣೆ',
      'ದಂಡ',
      'hana kaluhisi',
    ],
  },
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildPhraseRegex(phrase: string): RegExp {
  const escaped = escapeRegExp(phrase);
  if (/^[a-z0-9\s'-]+$/i.test(phrase)) {
    return new RegExp(`\\b${escaped}\\b`, 'gi');
  }
  return new RegExp(
    `(?<![\\p{L}\\p{M}\\p{N}])${escaped}(?![\\p{L}\\p{M}\\p{N}])`,
    'giu',
  );
}

// Sort longest phrase first so multi-word tactics match before single words.
const RULES: readonly RulePattern[] = RAW_RULES.flatMap((group) =>
  group.phrases.map((phrase) => ({
    category: group.category,
    label: group.label,
    phrase,
    regex: buildPhraseRegex(phrase),
  })),
).sort((a, b) => b.phrase.length - a.phrase.length);

interface SpanMatch {
  start: number;
  end: number;
  category: TacticCategory;
  phrase: string;
}

/**
 * Finds non-overlapping digital-arrest tactic phrase matches in transcript text.
 */
export function findTacticMatches(text: string): SpanMatch[] {
  if (!text.trim()) return [];

  const matches: SpanMatch[] = [];
  const occupied: Array<[number, number]> = [];

  for (const rule of RULES) {
    rule.regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.regex.exec(text)) !== null) {
      const start = m.index;
      const end = start + m[0].length;
      const overlaps = occupied.some(
        ([oStart, oEnd]) => start < oEnd && end > oStart,
      );
      if (!overlaps) {
        occupied.push([start, end]);
        matches.push({
          start,
          end,
          category: rule.category,
          phrase: rule.phrase,
        });
      }
    }
  }

  return matches.sort((a, b) => a.start - b.start);
}

/**
 * Splits a transcript string into plain text and tagged tactic tokens for inline highlighting.
 */
export function tokenizeTranscript(text: string): HighlightToken[] {
  if (!text) return [];
  const matches = findTacticMatches(text);
  if (matches.length === 0) return [{ text }];

  const tokens: HighlightToken[] = [];
  let cursor = 0;

  for (const match of matches) {
    if (match.start > cursor) {
      tokens.push({ text: text.slice(cursor, match.start) });
    }
    tokens.push({
      text: text.slice(match.start, match.end),
      category: match.category,
    });
    cursor = match.end;
  }

  if (cursor < text.length) {
    tokens.push({ text: text.slice(cursor) });
  }

  return tokens;
}

const TRUST_DETAIL_REGEX =
  /\b(badge|id number|case number|employee id|verification|recording|statement|aadhaar|parcel|sim)\b/i;

/**
 * Determines the current stage along the 5-step digital arrest script.
 */
export function determineStage(
  categories: ReadonlySet<TacticCategory>,
  authorityCount: number,
  transcript: string,
): ScamStage {
  if (categories.has('PAYMENT')) return 'payment';
  if (categories.has('SECRECY')) return 'isolation';
  if (categories.has('FEAR')) return 'fear';
  if (
    categories.has('AUTHORITY') &&
    (authorityCount >= 2 || TRUST_DETAIL_REGEX.test(transcript))
  ) {
    return 'trust';
  }
  return 'approach';
}

const CANNED_NEXT_MOVE: Record<ScamStage, string> = {
  approach:
    'They will quote fake IDs or claim your Aadhaar or parcel is in trouble.',
  trust: 'They will threaten an arrest warrant or drugs case to scare you.',
  fear: 'They will tell you to stay on the call and tell nobody.',
  isolation: 'They will ask for money into a "safe account" for verification.',
  payment:
    'They will push you to transfer fast before a fake warrant executes.',
};

const TACTIC_HUMAN_LABELS: Record<TacticCategory, string> = {
  AUTHORITY: 'Claiming to be police, CBI, customs, or RBI',
  FEAR: 'Using arrest, warrant, or crime threats to scare you',
  SECRECY: 'Pressuring you to stay on the call and tell no one',
  PAYMENT: 'Asking for money or "verification" transfer',
};

/**
 * Computes an instant rule-based scam analysis locally from the transcript.
 */
export function analyzeLocally(transcript: string): AnalysisResult {
  const clean = transcript.trim();
  if (!clean) {
    return {
      pressureScore: 0,
      stage: 'approach',
      tacticsDetected: [],
      nextMove: 'Listening carefully. Keep the caller on speakerphone.',
      counterLine: 'I will call the official helpline back myself. Goodbye.',
      verdict: 'unclear',
      calmMessage:
        'Take a slow breath. You are safe, and you can hang up at any time.',
    };
  }

  const matches = findTacticMatches(clean);
  const byCategory = new Map<TacticCategory, Set<string>>();

  for (const m of matches) {
    let set = byCategory.get(m.category);
    if (!set) {
      set = new Set<string>();
      byCategory.set(m.category, set);
    }
    set.add(m.phrase);
  }

  const categories = new Set(byCategory.keys());
  const authorityCount = byCategory.get('AUTHORITY')?.size ?? 0;
  const fearCount = byCategory.get('FEAR')?.size ?? 0;
  const secrecyCount = byCategory.get('SECRECY')?.size ?? 0;
  const paymentCount = byCategory.get('PAYMENT')?.size ?? 0;

  let score = 0;
  if (authorityCount > 0) score += Math.min(34, 22 + (authorityCount - 1) * 6);
  if (fearCount > 0) score += Math.min(38, 24 + (fearCount - 1) * 7);
  if (secrecyCount > 0) score += Math.min(38, 28 + (secrecyCount - 1) * 7);
  if (paymentCount > 0) score += Math.min(42, 32 + (paymentCount - 1) * 8);

  if (categories.size >= 2) score += 12;
  if (categories.size >= 3) score += 15;

  const pressureScore = Math.max(0, Math.min(100, score));
  const stage = determineStage(categories, authorityCount, clean);

  const tacticsDetected: string[] = [];
  for (const cat of ['AUTHORITY', 'FEAR', 'SECRECY', 'PAYMENT'] as const) {
    if (categories.has(cat)) {
      tacticsDetected.push(TACTIC_HUMAN_LABELS[cat]);
    }
  }

  let verdict: Verdict = 'unclear';
  if (
    pressureScore >= 70 ||
    (categories.has('PAYMENT') &&
      (categories.has('AUTHORITY') ||
        categories.has('FEAR') ||
        categories.has('SECRECY')))
  ) {
    verdict = 'scam';
  } else if (pressureScore >= 25 || categories.size >= 1) {
    verdict = 'suspicious';
  }

  const counterLine =
    verdict === 'scam' || pressureScore >= 70
      ? 'I am hanging up now and calling 1930 and my family.'
      : 'I will check with my family first and call the official number.';

  const calmMessage =
    verdict === 'scam'
      ? 'This matches the "digital arrest" scam script. No real police or CBI ever arrests you on a call or asks for money.'
      : verdict === 'suspicious'
        ? 'Stay calm. Real officials never rush you, isolate you from family, or demand transfers.'
        : 'Listening calmly. Remember: you always have the right to hang up and verify.';

  return {
    pressureScore,
    stage,
    tacticsDetected,
    nextMove: CANNED_NEXT_MOVE[stage],
    counterLine,
    verdict,
    calmMessage,
  };
}

export const STAGE_ORDER: Readonly<Record<ScamStage, number>> = {
  approach: 0,
  trust: 1,
  fear: 2,
  isolation: 3,
  payment: 4,
};

/**
 * Merges instant local analysis with an AI result, preferring whichever stage is further along the scam script.
 */
export function mergeAnalysisResults(
  local: AnalysisResult,
  ai: AnalysisResult | null,
): AnalysisResult {
  if (!ai) return local;

  const localIsFurther = STAGE_ORDER[local.stage] > STAGE_ORDER[ai.stage];
  const stage = localIsFurther ? local.stage : ai.stage;
  const nextMove = localIsFurther ? local.nextMove : ai.nextMove;
  const pressureScore = Math.max(ai.pressureScore, local.pressureScore);

  let verdict: Verdict = ai.verdict;
  if (pressureScore >= 70) {
    verdict = 'scam';
  } else if (ai.verdict === 'unclear' && local.verdict !== 'unclear') {
    verdict = local.verdict;
  }

  return {
    pressureScore,
    stage,
    tacticsDetected:
      ai.tacticsDetected.length > 0
        ? ai.tacticsDetected
        : local.tacticsDetected,
    nextMove,
    counterLine:
      localIsFurther && pressureScore >= 70
        ? local.counterLine
        : ai.counterLine,
    verdict,
    calmMessage:
      localIsFurther && pressureScore >= 70
        ? local.calmMessage
        : ai.calmMessage,
    ...(ai.detectedLanguage ? { detectedLanguage: ai.detectedLanguage } : {}),
  };
}

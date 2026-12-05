import type { AnalysisResult, TrustedContact } from '@shared/types';

const STORAGE_KEY = 'twice.trustedContact.v1';

export function loadTrustedContact(): TrustedContact | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    const rec = parsed as Record<string, unknown>;
    const name = typeof rec.name === 'string' ? rec.name.trim() : '';
    const phone = typeof rec.phone === 'string' ? rec.phone.trim() : '';
    if (!name || !phone) return null;
    return { name, phone };
  } catch {
    return null;
  }
}

export function saveTrustedContact(contact: TrustedContact): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      name: contact.name.trim(),
      phone: contact.phone.trim(),
    }),
  );
}

export function clearTrustedContact(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STORAGE_KEY);
}

export function normalizePhoneForWa(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function normalizePhoneForTel(phone: string): string {
  const trimmed = phone.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  return hasPlus ? `+${digits}` : digits;
}

export function isValidInternationalPhone(phone: string): boolean {
  const digits = normalizePhoneForWa(phone);
  return digits.length >= 10 && digits.length <= 15;
}

export function buildWhatsAppAlertMessage(
  analysis: AnalysisResult,
  transcript: string,
): string {
  const lower = transcript.toLowerCase();
  const claimedAuthority =
    lower.includes('cbi')
      ? 'CBI'
      : lower.includes('police')
        ? 'police'
        : lower.includes('customs')
          ? 'customs'
          : lower.includes('rbi')
            ? 'RBI'
            : lower.includes('trai')
              ? 'TRAI'
              : lower.includes('court')
                ? 'a court'
                : 'an official agency';

  const details: string[] = [];
  if (
    analysis.stage === 'payment' ||
    /\b(transfer|money|upi|safe account|verification amount|pay|deposit)\b/i.test(
      lower,
    )
  ) {
    details.push('they want money');
  }
  if (
    analysis.stage === 'isolation' ||
    /\b(don't tell|do not tell|not to tell|stay on|disconnect|hang up|secret)\b/i.test(
      lower,
    )
  ) {
    details.push('told me not to tell anyone');
  }
  if (
    details.length === 0 &&
    (analysis.stage === 'fear' ||
      /\b(arrest|warrant|drugs|parcel|aadhaar|laundering)\b/i.test(lower))
  ) {
    details.push('they are threatening me with arrest');
  }

  const detailSentence =
    details.length > 0
      ? `They ${details.join(' and ')}.`
      : `Twice warned me this looks suspicious (pressure ${analysis.pressureScore}/100).`;

  return `I'm on a call from someone claiming to be ${claimedAuthority}. ${detailSentence} Please call me now.`;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const waDigits = normalizePhoneForWa(phone);
  return `https://wa.me/${waDigits}?text=${encodeURIComponent(message)}`;
}

import type { AnalysisResult, TrustedContact } from '@shared/types';
import {
  buildWhatsAppAlertMessage,
  buildWhatsAppUrl,
  normalizePhoneForTel,
} from '../lib/trustedContact';

interface BreakIsolationBarProps {
  contact: TrustedContact | null;
  analysis: AnalysisResult;
  transcript: string;
  onOpenSettings: () => void;
}

export function BreakIsolationBar({
  contact,
  analysis,
  transcript,
  onOpenSettings,
}: BreakIsolationBarProps) {
  if (!contact) {
    return (
      <section
        className="card isolation-card"
        aria-labelledby="isolation-heading"
      >
        <div className="isolation-row">
          <div>
            <h2 id="isolation-heading" className="card-title">
              Break the Isolation
            </h2>
            <p className="isolation-copy">
              Scammers want you alone on the call. Save a family member or
              friend to bring them in with one tap.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onOpenSettings}
          >
            Add trusted person
          </button>
        </div>
      </section>
    );
  }

  const message = buildWhatsAppAlertMessage(analysis, transcript);
  const whatsAppUrl = buildWhatsAppUrl(contact.phone, message);
  const telUrl = `tel:${normalizePhoneForTel(contact.phone)}`;

  return (
    <section
      className="card isolation-card"
      aria-labelledby="isolation-heading"
    >
      <div className="isolation-header">
        <h2 id="isolation-heading" className="card-title">
          Break the Isolation
        </h2>
        <button
          type="button"
          className="btn btn-ghost btn-compact"
          onClick={onOpenSettings}
        >
          Change ({contact.name})
        </button>
      </div>

      <div className="isolation-actions">
        <a
          href={whatsAppUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-whatsapp"
        >
          Bring {contact.name} in (WhatsApp)
        </a>
        <a href={telUrl} className="btn btn-secondary">
          Call {contact.name}
        </a>
      </div>

      <p className="isolation-preview">
        <strong>Message preview:</strong> &ldquo;{message}&rdquo;
      </p>
    </section>
  );
}

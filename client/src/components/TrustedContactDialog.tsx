import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { TrustedContact } from '@shared/types';
import type { LanguageCode, LanguagePreferences } from '../lib/languages';
import { isValidInternationalPhone } from '../lib/trustedContact';
import { LanguagePickers } from './LanguagePickers';

interface TrustedContactDialogProps {
  open: boolean;
  initialContact: TrustedContact | null;
  languagePrefs: LanguagePreferences;
  onChangeCallerLanguage: (lang: LanguageCode) => void;
  onChangeReplyLanguage: (lang: LanguageCode) => void;
  onSave: (contact: TrustedContact) => void;
  onClear: () => void;
  onClose: () => void;
}

interface TrustedContactFormProps {
  initialContact: TrustedContact | null;
  onSave: (contact: TrustedContact) => void;
  onClear: () => void;
  onClose: () => void;
}

function TrustedContactForm({
  initialContact,
  onSave,
  onClear,
  onClose,
}: TrustedContactFormProps) {
  const nameId = useId();
  const phoneId = useId();
  const phoneHintId = useId();

  const [name, setName] = useState(initialContact?.name ?? '');
  const [phone, setPhone] = useState(initialContact?.phone ?? '+91');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanName = name.trim();
    const cleanPhone = phone.trim();

    if (!cleanName) {
      setError('Please enter your trusted person’s name.');
      return;
    }

    if (!isValidInternationalPhone(cleanPhone)) {
      setError(
        'Please enter a valid phone number with country code, for example +919876543210.',
      );
      return;
    }

    onSave({ name: cleanName, phone: cleanPhone });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="dialog-form" noValidate>
      <div className="field-group">
        <label htmlFor={nameId} className="field-label">
          Person&rsquo;s name
        </label>
        <input
          id={nameId}
          type="text"
          className="field-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Rohan"
          autoComplete="name"
          required
        />
      </div>

      <div className="field-group">
        <label htmlFor={phoneId} className="field-label">
          Phone number (with country code)
        </label>
        <p id={phoneHintId} className="field-hint">
          Include country code, e.g. +919876543210 for India. Saved only on this
          device.
        </p>
        <input
          id={phoneId}
          type="tel"
          className="field-input"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          aria-describedby={phoneHintId}
          placeholder="+919876543210"
          autoComplete="tel"
          required
        />
      </div>

      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="dialog-actions">
        <button type="submit" className="btn btn-primary">
          Save trusted person
        </button>
        {initialContact ? (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              onClear();
              onClose();
            }}
          >
            Remove saved person
          </button>
        ) : null}
      </div>
    </form>
  );
}

export function TrustedContactDialog({
  open,
  initialContact,
  languagePrefs,
  onChangeCallerLanguage,
  onChangeReplyLanguage,
  onSave,
  onClear,
  onClose,
}: TrustedContactDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="settings-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
    >
      <div className="dialog-header">
        <h2 id={titleId} className="dialog-title">
          Settings
        </h2>
        <button
          type="button"
          className="btn btn-ghost dialog-close-btn"
          onClick={onClose}
          aria-label="Close settings"
        >
          Close
        </button>
      </div>

      <div className="dialog-section">
        <h3 className="dialog-section-title">Languages</h3>
        <LanguagePickers
          value={languagePrefs}
          onChangeCallerLanguage={onChangeCallerLanguage}
          onChangeReplyLanguage={onChangeReplyLanguage}
        />
      </div>

      <div className="dialog-divider" />

      <h3 className="dialog-section-title">Trusted Person</h3>
      <p className="dialog-intro">
        Save one family member or close friend. During a scary call, one tap
        sends them a WhatsApp alert or starts a phone call so you are never
        alone.
      </p>

      {open ? (
        <TrustedContactForm
          initialContact={initialContact}
          onSave={onSave}
          onClear={onClear}
          onClose={onClose}
        />
      ) : null}
    </dialog>
  );
}

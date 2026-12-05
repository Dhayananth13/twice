import { useId } from 'react';
import {
  SUPPORTED_LANGUAGES,
  type LanguageCode,
  type LanguagePreferences,
} from '../lib/languages';

interface LanguagePickersProps {
  value: LanguagePreferences;
  onChangeCallerLanguage: (lang: LanguageCode) => void;
  onChangeReplyLanguage: (lang: LanguageCode) => void;
  compact?: boolean;
}

export function LanguagePickers({
  value,
  onChangeCallerLanguage,
  onChangeReplyLanguage,
  compact = false,
}: LanguagePickersProps) {
  const callerId = useId();
  const replyId = useId();

  return (
    <div className={`lang-pickers-grid ${compact ? 'compact' : ''}`}>
      <div className="lang-field">
        <label htmlFor={callerId} className="lang-label">
          Caller speaks
        </label>
        <select
          id={callerId}
          className="field-select"
          value={value.callerLanguage}
          onChange={(e) =>
            onChangeCallerLanguage(e.target.value as LanguageCode)
          }
        >
          {SUPPORTED_LANGUAGES.map((lang) => (
            <option key={lang.code} value={lang.code}>
              {lang.label}
            </option>
          ))}
        </select>
      </div>

      <div className="lang-field">
        <label htmlFor={replyId} className="lang-label">
          Help me in
        </label>
        <select
          id={replyId}
          className="field-select"
          value={value.replyLanguage}
          onChange={(e) =>
            onChangeReplyLanguage(e.target.value as LanguageCode)
          }
        >
          {SUPPORTED_LANGUAGES.map((lang) => (
            <option key={lang.code} value={lang.code}>
              {lang.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

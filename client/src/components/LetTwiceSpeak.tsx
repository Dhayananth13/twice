import { useEffect, useRef } from 'react';
import type { LanguageCode } from '../lib/languages';
import {
  getTwiceSpeakScript,
  isSpeechSynthesisAvailable,
} from '../lib/twiceSpeak';

export type TwiceSpeakState = 'idle' | 'speaking' | 'finished' | 'unsupported';

interface LetTwiceSpeakProps {
  speakState: TwiceSpeakState;
  replyLanguage: LanguageCode;
  onStartSpeak: () => void;
  onStopSpeak: () => void;
  onHangUp: () => void;
}

export function LetTwiceSpeak({
  speakState,
  replyLanguage,
  onStartSpeak,
  onStopSpeak,
  onHangUp,
}: LetTwiceSpeakProps) {
  const stopBtnRef = useRef<HTMLButtonElement | null>(null);
  const hangUpDoneBtnRef = useRef<HTMLButtonElement | null>(null);
  const synthAvailable = isSpeechSynthesisAvailable();

  useEffect(() => {
    if (speakState === 'speaking') {
      stopBtnRef.current?.focus();
    } else if (speakState === 'finished') {
      hangUpDoneBtnRef.current?.focus();
    }
  }, [speakState]);

  if (!synthAvailable || speakState === 'unsupported') {
    return (
      <div className="speak-fallback-box" aria-live="polite">
        <span className="speak-fallback-label">Read this out loud</span>
        <p className="speak-fallback-script">
          &ldquo;{getTwiceSpeakScript(replyLanguage)}&rdquo;
        </p>
      </div>
    );
  }

  return (
    <div className="speak-controls-wrap">
      {speakState === 'speaking' ? (
        <div className="speaking-status-box" role="status" aria-live="polite">
          <div className="speaking-indicator">
            <span className="speaking-dot" aria-hidden="true" />
            <span className="speaking-text">Twice is speaking…</span>
          </div>
          <button
            ref={stopBtnRef}
            type="button"
            className="btn btn-secondary speak-stop-btn"
            onClick={onStopSpeak}
          >
            Stop
          </button>
        </div>
      ) : (
        <div className="speak-cta-wrap">
          <button
            type="button"
            className="btn btn-speak-for-me"
            aria-label="Let Twice speak for me"
            onClick={onStartSpeak}
          >
            <span aria-hidden="true">🔊</span> Let Twice speak for me
          </button>
          <p className="speak-helper">
            Twice will tell the caller this call is a scam.
          </p>
        </div>
      )}

      {speakState === 'finished' ? (
        <div className="speak-finished-banner" role="status" aria-live="polite">
          <p className="speak-finished-text">
            Now hang up. You did the right thing.
          </p>
          <button
            ref={hangUpDoneBtnRef}
            type="button"
            className="btn btn-primary"
            onClick={onHangUp}
          >
            Hang up &amp; stay safe
          </button>
        </div>
      ) : null}
    </div>
  );
}

import { useEffect, useMemo, useRef } from 'react';
import { tokenizeTranscript } from '@shared/detector';
import type { TacticCategory } from '@shared/types';

interface TranscriptCardProps {
  finalTranscript: string;
  interimTranscript: string;
  isListening: boolean;
}

const CATEGORY_SHORT_LABEL: Record<TacticCategory, string> = {
  AUTHORITY: 'Authority',
  FEAR: 'Fear',
  SECRECY: 'Secrecy',
  PAYMENT: 'Payment',
};

export function TranscriptCard({
  finalTranscript,
  interimTranscript,
  isListening,
}: TranscriptCardProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const tokens = useMemo(
    () => tokenizeTranscript(finalTranscript),
    [finalTranscript],
  );

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [finalTranscript, interimTranscript]);

  const hasText = Boolean(finalTranscript.trim() || interimTranscript.trim());

  return (
    <section className="transcript-card" aria-labelledby="transcript-heading">
      <div className="transcript-header">
        <h2 id="transcript-heading" className="transcript-title">
          Live Call Transcript
        </h2>
        <div className="legend" aria-label="Tactic tag colour key">
          <span className="legend-pill tactic-AUTHORITY">Authority</span>
          <span className="legend-pill tactic-FEAR">Fear</span>
          <span className="legend-pill tactic-SECRECY">Secrecy</span>
          <span className="legend-pill tactic-PAYMENT">Payment</span>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="transcript-body"
        aria-live="polite"
        aria-atomic="false"
      >
        {!hasText ? (
          <p className="transcript-placeholder">
            {isListening
              ? 'Listening… Put the caller on speakerphone near your screen.'
              : 'No words captured yet.'}
          </p>
        ) : (
          <p>
            {tokens.map((token, idx) =>
              token.category ? (
                <mark
                  key={`${idx}-${token.text}`}
                  className={`tactic-tag tactic-${token.category} ${
                    idx >= tokens.length - 3 ? 'is-new' : ''
                  }`}
                >
                  {token.text}
                  <span className="tactic-badge">
                    {CATEGORY_SHORT_LABEL[token.category]}
                  </span>
                </mark>
              ) : (
                <span key={`${idx}-plain`}>{token.text}</span>
              ),
            )}
            {interimTranscript ? (
              <span className="transcript-interim">
                {finalTranscript ? ' ' : ''}
                {interimTranscript}
              </span>
            ) : null}
          </p>
        )}
      </div>
    </section>
  );
}

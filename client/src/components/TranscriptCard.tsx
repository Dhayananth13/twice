import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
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

const WAVEFORM_BAR_COUNT = 14;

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
        <div className="legend" aria-label="Tactic pill colour key">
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
                  <span className="visually-hidden">
                    {CATEGORY_SHORT_LABEL[token.category]}:{' '}
                  </span>
                  {token.text}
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

      <div className="audio-visualizer">
        <div
          className={`waveform-bars ${isListening ? 'active' : ''}`}
          aria-hidden="true"
        >
          {Array.from({ length: WAVEFORM_BAR_COUNT }, (_, idx) => (
            <span
              key={idx}
              className="waveform-bar"
              style={{ '--bar-index': idx } as CSSProperties}
            />
          ))}
        </div>

        <div className="listening-orb-wrap">
          <div
            className={`listening-orb ${isListening ? 'active' : 'paused'}`}
            aria-hidden="true"
          >
            <span className="orb-pulse-ring" />
            <span className="orb-pulse-ring orb-pulse-ring-outer" />
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 15C13.66 15 15 13.66 15 12V6C15 4.34 13.66 3 12 3C10.34 3 9 4.34 9 6V12C9 13.66 10.34 15 12 15Z"
                stroke="currentColor"
                strokeWidth="2"
              />
              <path
                d="M19 10V12C19 15.87 15.87 19 12 19C8.13 19 5 15.87 5 12V10"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M12 19V22"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <span className="listening-orb-label">
            {isListening ? 'Twice is listening' : 'Listening paused'}
          </span>
        </div>
      </div>
    </section>
  );
}

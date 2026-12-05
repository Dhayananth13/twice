import { useEffect, useState } from 'react';
import type { TrustedContact } from '@shared/types';
import { normalizePhoneForTel } from '../lib/trustedContact';

interface AfterCallScreenProps {
  trustedContact: TrustedContact | null;
  onStartNewCall: () => void;
}

const SAFETY_FACTS = [
  "No 'digital arrest' exists in Indian law",
  'Real police never ask for money on a call',
  'You can always hang up and call back on an official number',
] as const;

export function AfterCallScreen({
  trustedContact,
  onStartNewCall,
}: AfterCallScreenProps) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const speechSynthSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    return () => {
      if (speechSynthSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [speechSynthSupported]);

  const handleToggleReadAloud = () => {
    if (!speechSynthSupported) return;

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();

    const textToRead = [
      'You did the right thing by hanging up. Take a deep breath. You are safe and you are not in trouble.',
      "Remember these three facts. First: No 'digital arrest' exists in Indian law.",
      'Second: Real police never ask for money on a call.',
      'Third: You can always hang up and call back on an official number.',
      'If you shared any bank details or sent money, call 1930 right away, or report at cybercrime.gov.in and Sanchar Saathi Chakshu.',
    ].join(' ');

    const utterance = new SpeechSynthesisUtterance(textToRead);
    utterance.rate = 0.85;
    utterance.pitch = 1.0;
    utterance.lang = 'en-IN';

    const voices = window.speechSynthesis.getVoices();
    const preferredVoice =
      voices.find((v) => v.lang.toLowerCase() === 'en-in') ??
      voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      <section className="card after-hero" aria-labelledby="after-call-title">
        <h1 id="after-call-title" className="hero-title">
          Hang up &amp; stay safe
        </h1>
        <p className="after-reassure">
          You are safe. Take a slow breath — hanging up on a scary caller is
          always your right.
        </p>

        {speechSynthSupported ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleToggleReadAloud}
          >
            {isSpeaking ? 'Stop reading aloud' : 'Read aloud slowly'}
          </button>
        ) : null}
      </section>

      <section className="card" aria-labelledby="facts-heading">
        <h2 id="facts-heading" className="card-title">
          3 Things to Remember
        </h2>
        <ul className="facts-list">
          {SAFETY_FACTS.map((fact) => (
            <li key={fact} className="fact-item">
              {fact}
            </li>
          ))}
        </ul>
      </section>

      <section className="card" aria-labelledby="report-heading">
        <h2 id="report-heading" className="card-title">
          Official Help &amp; Reporting (India)
        </h2>
        <div className="after-actions">
          <a href="tel:1930" className="btn btn-danger">
            Call 1930 (Cyber Crime Helpline)
          </a>
          <a
            href="https://cybercrime.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary"
          >
            Report at cybercrime.gov.in
          </a>
          <a
            href="https://sancharsaathi.gov.in/sfc/"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary"
          >
            Report the number on Sanchar Saathi (Chakshu)
          </a>
          {trustedContact ? (
            <a
              href={`tel:${normalizePhoneForTel(trustedContact.phone)}`}
              className="btn btn-whatsapp"
            >
              Call {trustedContact.name} to talk it through
            </a>
          ) : null}
        </div>
      </section>

      <div>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={onStartNewCall}
        >
          Back to home screen
        </button>
      </div>
    </div>
  );
}

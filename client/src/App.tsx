import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { analyzeLocally } from '@shared/detector';
import type { AnalysisResult, TrustedContact } from '@shared/types';
import { analyzeCall } from './lib/analyzeClient';
import { triggerScamAlertFeedback } from './lib/audioAlert';
import { DEMO_CALL_LINES } from './lib/demoScript';
import {
  getSpeechRecognitionConstructor,
  isSpeechRecognitionSupported,
  type SpeechRecognitionLike,
} from './lib/speech';
import {
  clearTrustedContact,
  loadTrustedContact,
  saveTrustedContact,
} from './lib/trustedContact';
import { AfterCallScreen } from './components/AfterCallScreen';
import { BreakIsolationBar } from './components/BreakIsolationBar';
import { FallbacksPanel } from './components/FallbacksPanel';
import { NextMoveCard } from './components/NextMoveCard';
import { PressureGauge } from './components/PressureGauge';
import { ScamScriptBar } from './components/ScamScriptBar';
import { TranscriptCard } from './components/TranscriptCard';
import { TrustedContactDialog } from './components/TrustedContactDialog';

type Screen = 'home' | 'listen' | 'after';

const ANALYZE_INTERVAL_MS = 6000;
const DEMO_STEP_MS = 2400;

export function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [isListening, setIsListening] = useState(false);
  const [isDemoRunning, setIsDemoRunning] = useState(false);
  const [finalTranscript, setFinalTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [micMessage, setMicMessage] = useState<string | null>(null);

  const [aiAnalysis, setAiAnalysis] = useState<AnalysisResult | null>(null);
  const [analysisSource, setAnalysisSource] = useState<
    'gemini' | 'fallback' | 'local'
  >('local');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);

  const [trustedContact, setTrustedContact] = useState<TrustedContact | null>(
    () => loadTrustedContact(),
  );
  const [settingsOpen, setSettingsOpen] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const shouldKeepListeningRef = useRef(false);
  const demoTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const alertFiredRef = useRef(false);
  const lastSentTranscriptRef = useRef('');
  const inFlightRef = useRef(false);
  const sessionIdRef = useRef(0);

  const speechSupported = useMemo(() => isSpeechRecognitionSupported(), []);

  const combinedTranscript = useMemo(() => {
    return [finalTranscript, interimTranscript].filter(Boolean).join(' ').trim();
  }, [finalTranscript, interimTranscript]);

  const localAnalysis = useMemo(
    () => analyzeLocally(combinedTranscript),
    [combinedTranscript],
  );

  const activeAnalysis: AnalysisResult = useMemo(() => {
    if (!aiAnalysis) return localAnalysis;
    const score = Math.max(aiAnalysis.pressureScore, localAnalysis.pressureScore);
    return {
      ...aiAnalysis,
      pressureScore: score,
      verdict:
        score >= 70
          ? 'scam'
          : aiAnalysis.verdict === 'unclear' && localAnalysis.verdict !== 'unclear'
            ? localAnalysis.verdict
            : aiAnalysis.verdict,
    };
  }, [aiAnalysis, localAnalysis]);

  const combinedTranscriptRef = useRef(combinedTranscript);
  combinedTranscriptRef.current = combinedTranscript;

  const runServerAnalysis = useCallback(
    async (transcriptText: string, image?: string) => {
      const trimmed = transcriptText.trim();
      if (!trimmed && !image) return;
      if (!image && inFlightRef.current) return;

      const sessionAtStart = sessionIdRef.current;
      if (!image) {
        inFlightRef.current = true;
        lastSentTranscriptRef.current = trimmed;
      }
      setIsAnalyzing(true);

      try {
        const result = await analyzeCall({ transcript: trimmed, image });
        if (sessionIdRef.current !== sessionAtStart) return;
        setAiAnalysis(result);
        setAnalysisSource(result.source);
      } finally {
        if (!image) {
          inFlightRef.current = false;
        }
        setIsAnalyzing(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (screen !== 'listen') return;

    const intervalId = setInterval(() => {
      const current = combinedTranscriptRef.current.trim();
      if (current && current !== lastSentTranscriptRef.current) {
        void runServerAnalysis(current);
      }
    }, ANALYZE_INTERVAL_MS);

    return () => clearInterval(intervalId);
  }, [screen, runServerAnalysis]);

  const stopDemo = useCallback(() => {
    if (demoTimerRef.current !== null) {
      clearInterval(demoTimerRef.current);
      demoTimerRef.current = null;
    }
    setIsDemoRunning(false);
  }, []);

  const stopListening = useCallback(() => {
    shouldKeepListeningRef.current = false;
    setIsListening(false);
    setInterimTranscript('');
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already stopped
      }
      recognitionRef.current = null;
    }
  }, []);

  const startRecognition = useCallback(() => {
    stopDemo();
    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (!RecognitionCtor) {
      setMicMessage(
        'Voice listening is unavailable here. Use the text box, quick chips, or Demo call below.',
      );
      setIsListening(false);
      return;
    }

    try {
      const recognition = new RecognitionCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-IN';

      recognition.onresult = (event) => {
        let newFinal = '';
        let interim = '';

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result[0]?.transcript ?? '';
          if (result.isFinal) {
            newFinal += `${text} `;
          } else {
            interim += text;
          }
        }

        if (newFinal.trim()) {
          setFinalTranscript((prev) =>
            prev ? `${prev.trim()} ${newFinal.trim()}` : newFinal.trim(),
          );
        }
        setInterimTranscript(interim.trim());
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          shouldKeepListeningRef.current = false;
          setIsListening(false);
          setMicMessage(
            'Microphone permission was blocked. You can still type or tap the quick chips below.',
          );
        } else if (event.error === 'audio-capture') {
          shouldKeepListeningRef.current = false;
          setIsListening(false);
          setMicMessage(
            'No microphone was detected. You can type or tap the quick chips below.',
          );
        }
      };

      recognition.onend = () => {
        if (shouldKeepListeningRef.current) {
          try {
            recognition.start();
          } catch {
            setIsListening(false);
          }
        } else {
          setIsListening(false);
        }
      };

      recognitionRef.current = recognition;
      shouldKeepListeningRef.current = true;
      setMicMessage(null);
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setMicMessage(
        'Could not start microphone listening. Use the text box or quick chips below.',
      );
    }
  }, [stopDemo]);

  const handleStartListenMode = useCallback(() => {
    stopDemo();
    sessionIdRef.current += 1;
    alertFiredRef.current = false;
    lastSentTranscriptRef.current = '';
    setAiAnalysis(null);
    setAnalysisSource('local');
    setScreen('listen');
    if (speechSupported) {
      startRecognition();
    } else {
      setMicMessage(
        'Voice recognition is unavailable in this browser. Type what the caller is saying or tap the quick chips below.',
      );
    }
  }, [speechSupported, startRecognition, stopDemo]);

  const handleStartDemoCall = useCallback(() => {
    stopListening();
    stopDemo();
    sessionIdRef.current += 1;
    alertFiredRef.current = false;
    lastSentTranscriptRef.current = '';
    setAiAnalysis(null);
    setAnalysisSource('local');
    setMicMessage(null);
    setInterimTranscript('');
    setFinalTranscript(DEMO_CALL_LINES[0]);
    setScreen('listen');
    setIsDemoRunning(true);

    let lineIndex = 1;
    demoTimerRef.current = setInterval(() => {
      if (lineIndex >= DEMO_CALL_LINES.length) {
        stopDemo();
        return;
      }
      const nextLine = DEMO_CALL_LINES[lineIndex];
      lineIndex += 1;
      setFinalTranscript((prev) => (prev ? `${prev}\n${nextLine}` : nextLine));
    }, DEMO_STEP_MS);
  }, [stopDemo, stopListening]);

  const handleAddManualPhrase = useCallback(
    (phrase: string) => {
      const updated = finalTranscript
        ? `${finalTranscript.trim()} ${phrase.trim()}`
        : phrase.trim();
      setFinalTranscript(updated);
      void runServerAnalysis(updated);
    },
    [finalTranscript, runServerAnalysis],
  );

  const handleAnalyzeScreenshot = useCallback(
    async (imageDataUrl: string) => {
      setIsAnalyzingImage(true);
      try {
        await runServerAnalysis(combinedTranscriptRef.current, imageDataUrl);
      } finally {
        setIsAnalyzingImage(false);
      }
    },
    [runServerAnalysis],
  );

  const handleHangUpAndStaySafe = useCallback(() => {
    stopListening();
    stopDemo();
    setScreen('after');
  }, [stopDemo, stopListening]);

  const handleReset = useCallback(() => {
    stopListening();
    stopDemo();
    sessionIdRef.current += 1;
    alertFiredRef.current = false;
    lastSentTranscriptRef.current = '';
    setFinalTranscript('');
    setInterimTranscript('');
    setAiAnalysis(null);
    setAnalysisSource('local');
    setMicMessage(null);
    setScreen('home');
  }, [stopDemo, stopListening]);

  const handleSaveContact = useCallback((contact: TrustedContact) => {
    saveTrustedContact(contact);
    setTrustedContact(contact);
  }, []);

  const handleClearContact = useCallback(() => {
    clearTrustedContact();
    setTrustedContact(null);
  }, []);

  useEffect(() => {
    if (activeAnalysis.pressureScore >= 70 && !alertFiredRef.current) {
      alertFiredRef.current = true;
      triggerScamAlertFeedback();
    } else if (activeAnalysis.pressureScore < 50) {
      alertFiredRef.current = false;
    }
  }, [activeAnalysis.pressureScore]);

  useEffect(() => {
    return () => {
      stopListening();
      stopDemo();
    };
  }, [stopDemo, stopListening]);

  const micUnavailable = !speechSupported || Boolean(micMessage);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2L4 5.5V11.5C4 16.8 7.4 21.6 12 23C16.6 21.6 20 16.8 20 11.5V5.5L12 2Z"
                stroke="currentColor"
                strokeWidth="2"
              />
              <path
                d="M9 12L11 14L15 10"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div>
            <span className="brand-name">Twice</span>
            <span className="brand-sub">
              A second pair of ears on every scary call
            </span>
          </div>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setSettingsOpen(true)}
          >
            {trustedContact ? `Trusted: ${trustedContact.name}` : 'Trusted person'}
          </button>
        </div>
      </header>

      <main>
        {screen === 'home' ? (
          <section className="hero-card" aria-labelledby="home-title">
            <h1 id="home-title" className="hero-title">
              Got a scary call from &ldquo;Police&rdquo;, &ldquo;CBI&rdquo;, or
              &ldquo;Customs&rdquo;?
            </h1>
            <p className="hero-subtitle">
              Stay calm. Twice listens live and tells you if someone is using a
              fake &ldquo;digital arrest&rdquo; scam script.
            </p>

            <button
              type="button"
              className="btn hero-listen-btn"
              onClick={handleStartListenMode}
            >
              Listen to my call
            </button>

            <p className="hero-helper">
              Put the caller on speaker and keep the phone near this screen.
            </p>

            <div className="hero-secondary-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleStartDemoCall}
              >
                Demo call
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={handleHangUpAndStaySafe}
              >
                Already hung up? Safety steps
              </button>
            </div>

            <div className="reassurance-strip">
              <div className="reassurance-item">
                <strong>No &ldquo;digital arrest&rdquo; exists</strong> in Indian
                law.
              </div>
              <div className="reassurance-item">
                <strong>Real police never ask for money</strong> on a phone or
                video call.
              </div>
            </div>
          </section>
        ) : screen === 'after' ? (
          <AfterCallScreen
            trustedContact={trustedContact}
            onStartNewCall={handleReset}
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <h1 className="visually-hidden">Twice Live Call Shield</h1>

            {activeAnalysis.pressureScore >= 70 ? (
              <div className="scam-banner" role="alert">
                <p className="scam-banner-headline">
                  This is a SCAM. Hang up now. You are not in trouble.
                </p>
                <div className="counter-line-box">
                  <span className="counter-line-label">
                    What you can say right now
                  </span>
                  <p className="counter-line-text">
                    &ldquo;{activeAnalysis.counterLine}&rdquo;
                  </p>
                </div>
                <div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleHangUpAndStaySafe}
                  >
                    Hang up &amp; stay safe
                  </button>
                </div>
              </div>
            ) : null}

            <div className="listen-topbar">
              <div className="listen-status" aria-live="polite">
                <span
                  className={`mic-dot ${isListening || isDemoRunning ? 'active' : ''}`}
                  aria-hidden="true"
                />
                <span>
                  {isDemoRunning
                    ? 'Playing demo scam call…'
                    : isListening
                      ? 'Listening live (English - India)'
                      : 'Microphone paused'}
                </span>
              </div>

              <div className="listen-controls">
                {isDemoRunning ? (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={stopDemo}
                  >
                    Stop demo
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleStartDemoCall}
                  >
                    Demo call
                  </button>
                )}

                {isListening ? (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={stopListening}
                  >
                    Pause mic
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={startRecognition}
                  >
                    Use mic
                  </button>
                )}

                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleHangUpAndStaySafe}
                >
                  Hang up &amp; stay safe
                </button>
              </div>
            </div>

            {micMessage ? (
              <div className="mic-error-box" role="status">
                {micMessage}
              </div>
            ) : null}

            <BreakIsolationBar
              contact={trustedContact}
              analysis={activeAnalysis}
              transcript={combinedTranscript}
              onOpenSettings={() => setSettingsOpen(true)}
            />

            <div className="dashboard-grid">
              <PressureGauge
                score={activeAnalysis.pressureScore}
                verdict={activeAnalysis.verdict}
              />

              <NextMoveCard
                analysis={activeAnalysis}
                source={analysisSource}
                isAnalyzing={isAnalyzing}
              />
            </div>

            <ScamScriptBar
              currentStage={activeAnalysis.stage}
              pressureScore={activeAnalysis.pressureScore}
            />

            <TranscriptCard
              finalTranscript={finalTranscript}
              interimTranscript={interimTranscript}
              isListening={isListening || isDemoRunning}
            />

            <FallbacksPanel
              onAddPhrase={handleAddManualPhrase}
              onAnalyzeScreenshot={handleAnalyzeScreenshot}
              isAnalyzingImage={isAnalyzingImage}
              micUnavailable={micUnavailable}
            />
          </div>
        )}
      </main>

      <TrustedContactDialog
        open={settingsOpen}
        initialContact={trustedContact}
        onSave={handleSaveContact}
        onClear={handleClearContact}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}

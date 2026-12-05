import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { analyzeLocally, mergeAnalysisResults } from '@shared/detector';
import type { AnalysisResult, TrustedContact } from '@shared/types';
import { analyzeCall } from './lib/analyzeClient';
import { triggerScamAlertFeedback } from './lib/audioAlert';
import { DEMO_CALL_LINES } from './lib/demoScript';
import {
  loadLanguagePreferences,
  saveLanguagePreferences,
  TWICE_SPEAK_SCRIPTS,
  type LanguageCode,
  type LanguagePreferences,
} from './lib/languages';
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
import {
  buildUtteranceForLanguage,
  getTwiceSpeakScript,
  isSpeechSynthesisAvailable,
} from './lib/twiceSpeak';
import { AfterCallScreen } from './components/AfterCallScreen';
import { BreakIsolationBar } from './components/BreakIsolationBar';
import { FallbacksPanel } from './components/FallbacksPanel';
import { LanguagePickers } from './components/LanguagePickers';
import {
  LetTwiceSpeak,
  type TwiceSpeakState,
} from './components/LetTwiceSpeak';
import { NextMoveCard } from './components/NextMoveCard';
import { PressureGauge } from './components/PressureGauge';
import { ScamScriptBar } from './components/ScamScriptBar';
import { TranscriptCard } from './components/TranscriptCard';
import { TrustedContactDialog } from './components/TrustedContactDialog';

type Screen = 'home' | 'listen' | 'after';
type AnalysisMode = 'listen' | 'message';

interface AiSnapshot {
  result: AnalysisResult;
  source: 'gemini' | 'fallback';
  transcript: string;
  replyLanguage: LanguageCode;
  hasImage: boolean;
}

const ANALYZE_INTERVAL_MS = 6000;
const DEMO_STEP_MS = 2400;

export function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [analysisMode, setAnalysisMode] = useState<AnalysisMode>('listen');
  const [isListening, setIsListening] = useState(false);
  const [isDemoRunning, setIsDemoRunning] = useState(false);
  const [finalTranscript, setFinalTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [micMessage, setMicMessage] = useState<string | null>(null);

  const [languagePrefs, setLanguagePrefs] = useState<LanguagePreferences>(() =>
    loadLanguagePreferences(),
  );
  const languagePrefsRef = useRef(languagePrefs);
  useEffect(() => {
    languagePrefsRef.current = languagePrefs;
  }, [languagePrefs]);

  const [aiSnapshot, setAiSnapshot] = useState<AiSnapshot | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
  const [twiceSpeakState, setTwiceSpeakState] =
    useState<TwiceSpeakState>('idle');

  const [trustedContact, setTrustedContact] = useState<TrustedContact | null>(
    () => loadTrustedContact(),
  );
  const [settingsOpen, setSettingsOpen] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const shouldKeepListeningRef = useRef(false);
  const isListeningRef = useRef(false);
  useEffect(() => {
    isListeningRef.current = isListening;
  }, [isListening]);
  const wasListeningBeforeSpeakRef = useRef(false);
  const speakSessionRef = useRef(0);
  const demoTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const alertFiredRef = useRef(false);
  const lastSentTranscriptRef = useRef('');
  const inFlightControllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const sessionIdRef = useRef(0);

  const speechSupported = useMemo(() => isSpeechRecognitionSupported(), []);

  const combinedTranscript = useMemo(() => {
    return [finalTranscript, interimTranscript]
      .filter(Boolean)
      .join(' ')
      .trim();
  }, [finalTranscript, interimTranscript]);

  const localAnalysis = useMemo(
    () => analyzeLocally(combinedTranscript),
    [combinedTranscript],
  );

  // Ignore any AI result computed on an older transcript or older replyLanguage.
  const currentAiResult = useMemo(() => {
    if (!aiSnapshot) return null;
    if (aiSnapshot.transcript !== combinedTranscript) return null;
    if (aiSnapshot.replyLanguage !== languagePrefs.replyLanguage) return null;
    return aiSnapshot;
  }, [aiSnapshot, combinedTranscript, languagePrefs.replyLanguage]);

  const activeAnalysis: AnalysisResult = useMemo(() => {
    return mergeAnalysisResults(localAnalysis, currentAiResult?.result ?? null);
  }, [localAnalysis, currentAiResult]);

  const analysisSource: 'gemini' | 'fallback' | 'local' = currentAiResult
    ? currentAiResult.source
    : 'fallback';

  const combinedTranscriptRef = useRef(combinedTranscript);
  useEffect(() => {
    combinedTranscriptRef.current = combinedTranscript;
  }, [combinedTranscript]);

  const runServerAnalysis = useCallback(
    async (
      transcriptText: string,
      options?: {
        image?: string;
        force?: boolean;
        callerLanguageOverride?: LanguageCode;
        replyLanguageOverride?: LanguageCode;
      },
    ) => {
      const trimmed = transcriptText.trim();
      const hasImage = Boolean(options?.image);
      if (!trimmed && !hasImage) return;

      const callerLanguage =
        options?.callerLanguageOverride ??
        languagePrefsRef.current.callerLanguage;
      const replyLanguage =
        options?.replyLanguageOverride ??
        languagePrefsRef.current.replyLanguage;
      const requestKey = `${trimmed}::${replyLanguage}`;

      // Never send the exact same transcript+language twice unless an image was attached.
      if (!hasImage && requestKey === lastSentTranscriptRef.current) {
        return;
      }

      if (!options?.force && inFlightControllerRef.current) {
        return;
      }

      if (options?.force && inFlightControllerRef.current) {
        inFlightControllerRef.current.abort();
        inFlightControllerRef.current = null;
      }

      const controller = new AbortController();
      inFlightControllerRef.current = controller;

      const sessionAtStart = sessionIdRef.current;
      const myRequestId = ++requestIdRef.current;
      if (!hasImage) {
        lastSentTranscriptRef.current = requestKey;
      }
      setIsAnalyzing(true);

      try {
        const result = await analyzeCall({
          transcript: trimmed,
          image: options?.image,
          callerLanguage,
          replyLanguage,
          signal: controller.signal,
        });

        if (sessionIdRef.current !== sessionAtStart) return;
        if (requestIdRef.current !== myRequestId) return;

        // Ignore stale AI result if transcript or replyLanguage changed in flight.
        if (trimmed !== combinedTranscriptRef.current.trim()) return;
        if (replyLanguage !== languagePrefsRef.current.replyLanguage) return;

        setAiSnapshot({
          result,
          source: result.source,
          transcript: trimmed,
          replyLanguage,
          hasImage,
        });
      } catch (err) {
        if (!hasImage && lastSentTranscriptRef.current === requestKey) {
          lastSentTranscriptRef.current = '';
        }
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      } finally {
        if (inFlightControllerRef.current === controller) {
          inFlightControllerRef.current = null;
        }
        if (requestIdRef.current === myRequestId) {
          setIsAnalyzing(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    if (screen !== 'listen') return;

    const intervalId = setInterval(() => {
      const current = combinedTranscriptRef.current.trim();
      const currentKey = `${current}::${languagePrefsRef.current.replyLanguage}`;
      if (current && currentKey !== lastSentTranscriptRef.current) {
        void runServerAnalysis(current);
      }
    }, ANALYZE_INTERVAL_MS);

    return () => {
      clearInterval(intervalId);
      inFlightControllerRef.current?.abort();
      inFlightControllerRef.current = null;
    };
  }, [screen, runServerAnalysis]);

  const stopDemoTimerOnly = useCallback(() => {
    if (demoTimerRef.current !== null) {
      clearInterval(demoTimerRef.current);
      demoTimerRef.current = null;
    }
    setIsDemoRunning(false);
  }, []);

  const stopDemo = useCallback(
    (finalTranscriptOverride?: string) => {
      const wasRunning = demoTimerRef.current !== null;
      stopDemoTimerOnly();
      const textToAnalyze = (
        finalTranscriptOverride ?? combinedTranscriptRef.current
      ).trim();
      if ((wasRunning || finalTranscriptOverride) && textToAnalyze) {
        void runServerAnalysis(textToAnalyze, { force: true });
      }
    },
    [runServerAnalysis, stopDemoTimerOnly],
  );

  const stopListeningHardwareOnly = useCallback(() => {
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

  const stopListening = useCallback(() => {
    const mergedBeforeStop = [finalTranscript, interimTranscript]
      .filter(Boolean)
      .join(' ')
      .trim();

    if (interimTranscript.trim()) {
      setFinalTranscript(mergedBeforeStop);
    }
    stopListeningHardwareOnly();

    if (mergedBeforeStop) {
      combinedTranscriptRef.current = mergedBeforeStop;
      void runServerAnalysis(mergedBeforeStop, { force: true });
    }
  }, [
    finalTranscript,
    interimTranscript,
    runServerAnalysis,
    stopListeningHardwareOnly,
  ]);

  const startRecognition = useCallback(
    (overrideLang?: LanguageCode) => {
      stopDemoTimerOnly();
      const targetLang =
        overrideLang ?? languagePrefsRef.current.callerLanguage;
      const RecognitionCtor = getSpeechRecognitionConstructor();
      if (!RecognitionCtor) {
        setMicMessage(
          "Your browser can't listen in this language. Please type what the caller says.",
        );
        setIsListening(false);
        return;
      }

      try {
        const recognition = new RecognitionCtor();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = targetLang;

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
          if (event.error === 'language-not-supported') {
            shouldKeepListeningRef.current = false;
            setIsListening(false);
            setMicMessage(
              "Your browser can't listen in this language. Please type what the caller says.",
            );
          } else if (
            event.error === 'not-allowed' ||
            event.error === 'service-not-allowed'
          ) {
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
        shouldKeepListeningRef.current = false;
        setIsListening(false);
        setMicMessage(
          targetLang !== 'en-IN'
            ? "Your browser can't listen in this language. Please type what the caller says."
            : 'Could not start microphone listening. Use the text box or quick chips below.',
        );
      }
    },
    [stopDemoTimerOnly],
  );

  const handleChangeCallerLanguage = useCallback(
    (lang: LanguageCode) => {
      const next: LanguagePreferences = {
        ...languagePrefsRef.current,
        callerLanguage: lang,
      };
      languagePrefsRef.current = next;
      setLanguagePrefs(next);
      saveLanguagePreferences(next);

      if (isListeningRef.current) {
        stopListeningHardwareOnly();
        startRecognition(lang);
      }
    },
    [startRecognition, stopListeningHardwareOnly],
  );

  const handleChangeReplyLanguage = useCallback(
    (lang: LanguageCode) => {
      const next: LanguagePreferences = {
        ...languagePrefsRef.current,
        replyLanguage: lang,
      };
      languagePrefsRef.current = next;
      setLanguagePrefs(next);
      saveLanguagePreferences(next);

      const currentText = combinedTranscriptRef.current.trim();
      if (currentText) {
        void runServerAnalysis(currentText, {
          force: true,
          replyLanguageOverride: lang,
        });
      }
    },
    [runServerAnalysis],
  );

  const cancelTwiceSpeak = useCallback(() => {
    speakSessionRef.current += 1;
    if (isSpeechSynthesisAvailable()) {
      window.speechSynthesis.cancel();
    }
    wasListeningBeforeSpeakRef.current = false;
    setTwiceSpeakState('idle');
  }, []);

  const handleStartTwiceSpeak = useCallback(() => {
    if (!isSpeechSynthesisAvailable()) {
      setTwiceSpeakState('unsupported');
      return;
    }

    const mySpeakSession = ++speakSessionRef.current;
    window.speechSynthesis.cancel();

    // Pause speech recognition so Twice never transcribes its own voice.
    const shouldResumeMic = isListeningRef.current;
    wasListeningBeforeSpeakRef.current = shouldResumeMic;
    if (shouldResumeMic) {
      stopListeningHardwareOnly();
    }

    const replyLang = languagePrefsRef.current.replyLanguage;
    const resolved = buildUtteranceForLanguage(
      window.speechSynthesis.getVoices(),
      replyLang,
      getTwiceSpeakScript(replyLang),
      TWICE_SPEAK_SCRIPTS['en-IN'],
    );

    const utterance = new SpeechSynthesisUtterance(resolved.text);
    utterance.lang = resolved.lang;
    utterance.rate = 0.95;
    utterance.volume = 1;
    utterance.pitch = 1;
    if (resolved.voice) {
      utterance.voice = resolved.voice;
    }

    const resumeMicIfNeeded = () => {
      if (wasListeningBeforeSpeakRef.current) {
        wasListeningBeforeSpeakRef.current = false;
        startRecognition();
      }
    };

    utterance.onend = () => {
      if (speakSessionRef.current !== mySpeakSession) return;
      setTwiceSpeakState('finished');
      resumeMicIfNeeded();
    };

    utterance.onerror = () => {
      if (speakSessionRef.current !== mySpeakSession) return;
      setTwiceSpeakState('idle');
      resumeMicIfNeeded();
    };

    setTwiceSpeakState('speaking');
    window.speechSynthesis.speak(utterance);
  }, [startRecognition, stopListeningHardwareOnly]);

  const handleStopTwiceSpeak = useCallback(() => {
    speakSessionRef.current += 1;
    if (isSpeechSynthesisAvailable()) {
      window.speechSynthesis.cancel();
    }
    setTwiceSpeakState('idle');
    if (wasListeningBeforeSpeakRef.current) {
      wasListeningBeforeSpeakRef.current = false;
      startRecognition();
    }
  }, [startRecognition]);

  const handleStartListenMode = useCallback(() => {
    cancelTwiceSpeak();
    stopDemoTimerOnly();
    inFlightControllerRef.current?.abort();
    inFlightControllerRef.current = null;
    sessionIdRef.current += 1;
    alertFiredRef.current = false;
    lastSentTranscriptRef.current = '';
    setAiSnapshot(null);
    setAnalysisMode('listen');
    setScreen('listen');
    if (speechSupported) {
      startRecognition();
    } else {
      setMicMessage(
        "Your browser can't listen in this language. Please type what the caller says.",
      );
    }
  }, [cancelTwiceSpeak, speechSupported, startRecognition, stopDemoTimerOnly]);

  const handleStartMessageCheck = useCallback(() => {
    cancelTwiceSpeak();
    stopListeningHardwareOnly();
    stopDemoTimerOnly();
    inFlightControllerRef.current?.abort();
    inFlightControllerRef.current = null;
    sessionIdRef.current += 1;
    alertFiredRef.current = false;
    lastSentTranscriptRef.current = '';
    combinedTranscriptRef.current = '';
    setFinalTranscript('');
    setInterimTranscript('');
    setAiSnapshot(null);
    setMicMessage(null);
    setAnalysisMode('message');
    setScreen('listen');
  }, [cancelTwiceSpeak, stopDemoTimerOnly, stopListeningHardwareOnly]);

  const handleStartDemoCall = useCallback(() => {
    cancelTwiceSpeak();
    stopListeningHardwareOnly();
    stopDemoTimerOnly();
    inFlightControllerRef.current?.abort();
    inFlightControllerRef.current = null;
    sessionIdRef.current += 1;
    alertFiredRef.current = false;
    lastSentTranscriptRef.current = '';
    setAiSnapshot(null);
    setMicMessage(null);
    setInterimTranscript('');
    let accumulated = DEMO_CALL_LINES[0];
    combinedTranscriptRef.current = accumulated;
    setFinalTranscript(accumulated);
    setAnalysisMode('listen');
    setScreen('listen');
    setIsDemoRunning(true);

    let lineIndex = 1;
    demoTimerRef.current = setInterval(() => {
      if (lineIndex >= DEMO_CALL_LINES.length) {
        stopDemo(accumulated);
        return;
      }
      const nextLine = DEMO_CALL_LINES[lineIndex];
      lineIndex += 1;
      accumulated = `${accumulated}\n${nextLine}`;
      combinedTranscriptRef.current = accumulated;
      setFinalTranscript(accumulated);

      if (lineIndex >= DEMO_CALL_LINES.length) {
        stopDemo(accumulated);
      }
    }, DEMO_STEP_MS);
  }, [
    cancelTwiceSpeak,
    stopDemo,
    stopDemoTimerOnly,
    stopListeningHardwareOnly,
  ]);

  const handleAddManualPhrase = useCallback(
    (phrase: string) => {
      const updated = finalTranscript
        ? `${finalTranscript.trim()} ${phrase.trim()}`
        : phrase.trim();
      combinedTranscriptRef.current = updated;
      setFinalTranscript(updated);
      void runServerAnalysis(updated, { force: true });
    },
    [finalTranscript, runServerAnalysis],
  );

  const handleAnalyzeScreenshot = useCallback(
    async (imageDataUrl: string) => {
      setIsAnalyzingImage(true);
      try {
        await runServerAnalysis(combinedTranscriptRef.current, {
          image: imageDataUrl,
          force: true,
        });
      } finally {
        setIsAnalyzingImage(false);
      }
    },
    [runServerAnalysis],
  );

  const handleHangUpAndStaySafe = useCallback(() => {
    cancelTwiceSpeak();
    stopListeningHardwareOnly();
    stopDemoTimerOnly();
    inFlightControllerRef.current?.abort();
    inFlightControllerRef.current = null;
    setScreen('after');
  }, [cancelTwiceSpeak, stopDemoTimerOnly, stopListeningHardwareOnly]);

  const handleReset = useCallback(() => {
    cancelTwiceSpeak();
    stopListeningHardwareOnly();
    stopDemoTimerOnly();
    inFlightControllerRef.current?.abort();
    inFlightControllerRef.current = null;
    sessionIdRef.current += 1;
    alertFiredRef.current = false;
    lastSentTranscriptRef.current = '';
    setFinalTranscript('');
    setInterimTranscript('');
    setAiSnapshot(null);
    setMicMessage(null);
    setScreen('home');
  }, [cancelTwiceSpeak, stopDemoTimerOnly, stopListeningHardwareOnly]);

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
      cancelTwiceSpeak();
      stopListeningHardwareOnly();
      stopDemoTimerOnly();
      inFlightControllerRef.current?.abort();
    };
  }, [cancelTwiceSpeak, stopDemoTimerOnly, stopListeningHardwareOnly]);

  const micUnavailable = !speechSupported || Boolean(micMessage);
  const showAlertBanner =
    activeAnalysis.verdict === 'scam' ||
    activeAnalysis.verdict === 'suspicious' ||
    activeAnalysis.pressureScore >= 70;
  const isConfirmedScam =
    activeAnalysis.verdict === 'scam' || activeAnalysis.pressureScore >= 70;
  const detectedLanguage = currentAiResult?.result.detectedLanguage;

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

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
            aria-label={
              trustedContact
                ? `Settings, trusted person ${trustedContact.name}`
                : 'Settings'
            }
            onClick={() => setSettingsOpen(true)}
          >
            {trustedContact ? `Settings · ${trustedContact.name}` : 'Settings'}
          </button>
        </div>
      </header>

      <main id="main-content" tabIndex={-1}>
        {screen === 'home' ? (
          <section className="hero-card" aria-labelledby="home-title">
            <div className="shield-illustration" aria-hidden="true">
              <span className="shield-ring shield-ring-outer" />
              <span className="shield-ring shield-ring-inner" />
              <svg className="shield-svg" viewBox="0 0 96 96" fill="none">
                <defs>
                  <linearGradient
                    id="twiceShieldStroke"
                    x1="12"
                    y1="10"
                    x2="84"
                    y2="86"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor="#629EC3" />
                    <stop offset="55%" stopColor="#A2C5C0" />
                    <stop offset="100%" stopColor="#81C069" />
                  </linearGradient>
                  <linearGradient
                    id="twiceShieldFill"
                    x1="18"
                    y1="12"
                    x2="78"
                    y2="82"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
                    <stop offset="100%" stopColor="rgba(98,158,195,0.08)" />
                  </linearGradient>
                </defs>
                <path
                  d="M48 8L16 21V45C16 65.5 29.6 83.2 48 89C66.4 83.2 80 65.5 80 45V21L48 8Z"
                  fill="url(#twiceShieldFill)"
                  stroke="url(#twiceShieldStroke)"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <path
                  d="M48 30L51.8 40.2L62 44L51.8 47.8L48 58L44.2 47.8L34 44L44.2 40.2L48 30Z"
                  fill="#E0EBE8"
                />
              </svg>
            </div>

            <h1 id="home-title" className="hero-title">
              Your second pair of ears on every scary call
            </h1>
            <p className="hero-subtitle">
              Stay calm. Twice listens live and tells you if someone is using a
              fake &ldquo;digital arrest&rdquo; scam script.
            </p>

            <div className="hero-primary-actions">
              <button
                type="button"
                className="btn hero-listen-btn"
                onClick={handleStartListenMode}
              >
                Listen to my call
              </button>

              <button
                type="button"
                className="btn btn-secondary hero-message-btn"
                onClick={handleStartMessageCheck}
              >
                Check a message or link
              </button>
            </div>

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
                <strong>No &ldquo;digital arrest&rdquo; exists</strong> in
                Indian law.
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
            replyLanguage={languagePrefs.replyLanguage}
            onStartNewCall={handleReset}
          />
        ) : (
          <div
            style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
          >
            <h1 className="visually-hidden">
              {analysisMode === 'message'
                ? 'Twice Message and Screenshot Check'
                : 'Twice Live Call Shield'}
            </h1>

            {analysisMode === 'message' ? (
              <FallbacksPanel
                mode="message"
                focusOnMount
                onAddPhrase={handleAddManualPhrase}
                onAnalyzeScreenshot={handleAnalyzeScreenshot}
                isAnalyzingImage={isAnalyzingImage}
                micUnavailable={micUnavailable}
              />
            ) : null}

            {showAlertBanner ? (
              <div className="scam-banner" role="alert">
                <p className="scam-banner-headline">
                  {isConfirmedScam
                    ? 'This is a SCAM. Hang up now. You are not in trouble.'
                    : 'Suspicious call tactics spotted. You are not in trouble — you can end this call.'}
                </p>
                <div className="counter-line-box">
                  <span className="counter-line-label">
                    What you can say right now
                  </span>
                  <p className="counter-line-text">
                    &ldquo;{activeAnalysis.counterLine}&rdquo;
                  </p>
                </div>

                <LetTwiceSpeak
                  speakState={twiceSpeakState}
                  replyLanguage={languagePrefs.replyLanguage}
                  onStartSpeak={handleStartTwiceSpeak}
                  onStopSpeak={handleStopTwiceSpeak}
                  onHangUp={handleHangUpAndStaySafe}
                />

                {twiceSpeakState !== 'finished' ? (
                  <div>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={handleHangUpAndStaySafe}
                    >
                      Hang up &amp; stay safe
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="listen-topbar">
              <div className="listen-status" aria-live="polite">
                <span
                  className={`mic-dot ${
                    analysisMode === 'listen' && (isListening || isDemoRunning)
                      ? 'active'
                      : ''
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {analysisMode === 'message'
                    ? 'Checking a message or link (mic off)'
                    : twiceSpeakState === 'speaking'
                      ? 'Mic paused while Twice speaks…'
                      : isDemoRunning
                        ? 'Playing demo scam call…'
                        : isListening
                          ? `Listening live (${languagePrefs.callerLanguage})`
                          : 'Microphone paused'}
                </span>
              </div>

              {detectedLanguage ? (
                <span className="detected-lang-chip" aria-live="polite">
                  Language detected: {detectedLanguage}
                </span>
              ) : null}

              <LanguagePickers
                value={languagePrefs}
                onChangeCallerLanguage={handleChangeCallerLanguage}
                onChangeReplyLanguage={handleChangeReplyLanguage}
                compact
              />

              <div className="listen-controls">
                {analysisMode === 'listen' ? (
                  <>
                    {isDemoRunning ? (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => stopDemo()}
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
                        onClick={() => startRecognition()}
                      >
                        Use mic
                      </button>
                    )}
                  </>
                ) : null}

                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={handleReset}
                >
                  Back home
                </button>
              </div>
            </div>

            {analysisMode === 'listen' && micMessage ? (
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
                stage={activeAnalysis.stage}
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
              isListening={
                analysisMode === 'listen' && (isListening || isDemoRunning)
              }
            />

            {analysisMode === 'listen' ? (
              <FallbacksPanel
                mode="listen"
                onAddPhrase={handleAddManualPhrase}
                onAnalyzeScreenshot={handleAnalyzeScreenshot}
                isAnalyzingImage={isAnalyzingImage}
                micUnavailable={micUnavailable}
              />
            ) : null}
          </div>
        )}
      </main>

      <TrustedContactDialog
        open={settingsOpen}
        initialContact={trustedContact}
        languagePrefs={languagePrefs}
        onChangeCallerLanguage={handleChangeCallerLanguage}
        onChangeReplyLanguage={handleChangeReplyLanguage}
        onSave={handleSaveContact}
        onClear={handleClearContact}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}

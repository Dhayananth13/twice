# AGENTS.md — Twice

> Guide for AI agents and automated reviewers working with this repository.
> Human-facing documentation lives in [README.md](README.md).

## 1. What this project is

**Twice — a second pair of ears on every scary call.**
A web app that helps a scared, non-tech-savvy person in India recognise a fake police/CBI **"digital arrest"** scam **while the call is happening**, and stop it before any money or data is lost.

- **Event:** PromptWars x Quad AI, Bengaluru (Hack2Skill × Google for Developers), 5 December 2026
- **Theme:** Fraud Shield: Fighting AI-Powered Scams
- **Stage of the scam cycle addressed:** **The hook** (trust building, fear, isolation, pressure to pay)
- **Scam chosen:** Digital arrest / fake police or CBI calls (which also involves pressure and urgency tactics)
- **Live app:** https://twiceapp.ai.studio
- **Demo video:** https://youtu.be/j825S_Yvtfo

## 2. How the project meets the challenge brief

| Brief requirement                                                             | How Twice meets it                                                                                                                  | Where in code                                                           |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Pick one scam and go deep                                                     | Built entirely around the digital arrest script: Approach → Trust → Fear → Isolation → Payment                                      | `shared/detector.ts`, `server/src/gemini.ts`                            |
| Spot the scam                                                                 | Live transcript with tactic highlighting (Authority, Fear, Secrecy, Payment), a pressure score from 0–100 and a verdict             | `client/src/components/TranscriptCard.tsx`, `PressureGauge.tsx`         |
| Stop it before money or data is lost                                          | Predicts the scammer's next move, gives a line to say, "Let Twice speak" talks to the caller, and a clear "Hang up now" instruction | `NextMoveCard.tsx`, `LetTwiceSpeak.tsx`, `client/src/lib/twiceSpeak.ts` |
| Help in the moment, while the pressure is on                                  | Runs during the call on speakerphone; the local detector responds instantly and Gemini refines every few seconds                    | `client/src/App.tsx`, `client/src/lib/speech.ts`                        |
| Works for people who aren't tech-savvy (elderly, first-time smartphone users) | One main action per screen, large text (18px+), 56px+ tap targets, high contrast, plain English, read-aloud                         | `client/src/styles.css`                                                 |
| Breaks the isolation scammers rely on                                         | One tap sends a trusted person a pre-filled WhatsApp alert, or calls them                                                           | `BreakIsolationBar.tsx`, `client/src/lib/trustedContact.ts`             |
| What to do next and whom to contact                                           | After-call screen: Call 1930, report at cybercrime.gov.in, report the number on Sanchar Saathi (Chakshu)                            | `AfterCallScreen.tsx`                                                   |
| Build in English                                                              | All code, documentation and default UI are in English. Other Indian languages are optional extras.                                  | `shared/languages.ts`, `client/src/lib/languages.ts`                    |

## 3. Key features

1. **Live Listen mode:** live speech-to-text of a speakerphone call (Web Speech API, `en-IN` by default).
2. **Check a message or link mode:** dedicated top-focused paste, check, and screenshot upload flow with the microphone kept off, sharing the full analysis and safety actions.
3. **Tactic highlighting:** scam words tagged inline as Authority, Fear, Secrecy or Payment.
4. **Pressure meter:** an animated segmented gauge from 0–100.
5. **Scam script tracker:** shows the current stage out of 5.
6. **"Their next move":** predicts the scammer's next step so the victim is warned ahead of time.
7. **"Let Twice speak":** the app tells the caller, out loud and truthfully, that the call is being checked and is ending.
8. **Break the isolation:** a WhatsApp alert or call to one trusted person, stored only on the device.
9. **After-call safety:** the 1930 helpline, official reporting links, key facts and calm read-aloud.
10. **Fallbacks:** typed or pasted text, quick-tap chips, screenshot upload (fake warrants or messages), and a **Demo call** mode.
11. **Multi-language (optional):** the caller's language and the help language can be chosen from 11 Indian languages. English is the default.
12. **Installable PWA:** web manifest and service worker.

## 4. Architecture

```
Browser (React + Vite + TypeScript)
  ├─ Web Speech API → live transcript
  ├─ shared/detector.ts → instant local tactic and stage detection
  └─ POST /api/analyze every ~6 s (deduplicated transcript + AbortController cleanup, optional screenshot, languages)
          │
Node + Express server (server/src/app.ts + index.ts, single Cloud Run service)
  ├─ compression, CSP/HSTS/COOP/Permissions-Policy, size limits, rate limiting, cache headers
  └─ Gemini (@google/genai) → strict JSON analysis
          │
     on timeout or error → falls back to shared/detector.ts (the user always gets an answer)
```

- **Model:** `gemini-flash-latest` by default (override with the `GEMINI_MODEL` environment variable)
- **Timeouts:** 10 s on the server and 12 s on the client, so the client never aborts before the server answers
- **AI output schema:** `{ pressureScore, stage, tacticsDetected[], nextMove, counterLine, verdict, calmMessage, detectedLanguage }`
- **Merging:** the UI uses whichever of the AI or local stage is further along the script, and ignores AI results computed on an older transcript

## 5. Repository map

```
client/                     React frontend
  src/App.tsx               Screens, live analysis loop, message mode, demo mode
  src/components/           UI components (gauge, transcript, next move, speak, language pickers, after-call…)
  src/lib/                  Speech, analysis client, trusted contact, languages, image upload, audio
  public/                   PWA manifest, service worker, icons
server/src/
  app.ts                    Express app factory (security headers, compression, cache headers, API routes)
  index.ts                  HTTP server entrypoint & graceful startup
  gemini.ts                 Gemini call, system instruction, JSON schema, fallback
  rateLimit.ts              In-memory per-IP rate limiter
shared/
  detector.ts               Local rule-based scam detector (multilingual keywords)
  validation.ts             Request and response validation
  languages.ts              Supported language list
  types.ts                  Shared types
tests/                      Vitest unit, Supertest API, React Testing Library UI, and vitest-axe tests
.github/workflows/ci.yml    CI pipeline (lint, typecheck, test, build on push to main)
Dockerfile                  Single-container build for Cloud Run (PORT 8080)
```

## 6. Commands

```bash
npm install
cp .env.example .env     # then set GEMINI_API_KEY
npm run dev              # client on :5173, API server alongside
npm run lint             # ESLint (typescript-eslint, react-hooks, jsx-a11y)
npm run format           # Prettier formatting
npm test                 # Vitest unit, API, UI, and a11y tests (42 passing across 6 files)
npm run test:coverage    # Vitest coverage report (v8)
npm run typecheck        # client + server TypeScript
npm run build            # production build
npm start                # serve the built app on PORT (default 8080)
```

The app works **without** a Gemini key: it falls back to the local detector.

## 7. Quick verification path (about 2 minutes)

1. Open the live app on a phone or a narrow browser window.
2. Tap **Demo call**. A scripted digital-arrest call plays into the transcript.
3. Watch the tactic pills appear, the pressure meter rise to the red zone, the stage tracker advance to **Payment**, and the **"Their next move"** card update.
4. Tap **"Let Twice speak"** to hear the spoken warning to the caller.
5. Save a trusted person, then check the **"Bring {name} in"** WhatsApp message.
6. Tap **Hang up & stay safe** to see 1930, cybercrime.gov.in and Sanchar Saathi.
7. API check: `GET /api/health` returns `{ ok: true, geminiConfigured: boolean }`.

## 8. Security and privacy

- The Gemini API key is **server-side only** (environment variable). It is never sent to the browser or committed.
- Input validation, 6 MB JSON limit on `/api/analyze`, strict image MIME/size validation (`png`, `jpeg`, `webp` up to 10 MB raw / 5 MB base64), and per-IP rate limiting.
- Security headers: `Content-Security-Policy` (`default-src 'self'`, no inline scripts, `object-src 'none'`, `frame-ancestors 'none'`), `Permissions-Policy: microphone=(self), camera=()`, `Strict-Transport-Security`, `Cross-Origin-Opener-Policy: same-origin`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`; `x-powered-by` is disabled.
- User text is always rendered safely as JSX text nodes (never `dangerouslySetInnerHTML`).
- No accounts and no database. Transcripts are not stored. The trusted contact stays in the browser's `localStorage`.
- The app never reads SMS, WhatsApp or contacts on its own. It only analyses what the user chooses to share.
- Spoken and displayed messages are truthful: Twice never claims a call is being recorded.

## 9. Accessibility

- Semantic HTML, `"Skip to main content"` link, `aria-live` announcements for analysis updates, explicit ARIA labels on controls and pickers, and visible focus states.
- Respects `prefers-reduced-motion`.
- Large type, high contrast (`>= 4.5:1` on buttons, tactic pills, and controls), and large tap targets (`>= 56px`), designed for elderly users.
- Read-aloud for key guidance (`speechSynthesis`), with on-screen text as a fallback.
- Automated `vitest-axe` accessibility checks in `tests/a11y.test.tsx`.

## 10. Rules for agents changing this repo

- Work on the **`main` branch only**. Do not create branches.
- Keep the repo **under 10 MB**: no `node_modules`, build output, videos or large images.
- **Never commit secrets** (`.env` is git-ignored; keep `.env.example` with placeholders only).
- Keep user-facing default text in **simple English**.
- Run `npm run lint`, `npm test`, `npm run typecheck` and `npm run build` before every commit.
- Don't add features that claim certainty Twice can't verify. For example, never label a link or a caller as "safe".

## 11. Known limitations

- Live speech recognition depends on browser support. Chrome on Android or desktop works best. Typing is always available.
- Android does not let web or third-party apps capture call audio directly, so the call must be on speakerphone.
- Speech recognition in some languages (e.g. Punjabi, Urdu) depends on the browser.

## 12. Official help (India)

- **1930:** National Cyber Crime Helpline
- **cybercrime.gov.in:** National Cyber Crime Reporting Portal
- **Sanchar Saathi (Chakshu):** report suspected fraud calls and messages

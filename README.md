# Twice – Think twice before you pay

> **A second pair of ears on every scary call.**

Twice is a calm, mobile-first web app built for scared, non-tech-savvy people in India (elderly parents, first-time smartphone users) facing fake police, CBI, Customs, TRAI, or RBI **"digital arrest"** scam calls.

Put the caller on speakerphone and keep the phone near the screen. Twice listens live, exposes manipulation tactics in plain English, predicts what the scammer will try next, and helps the listener break isolation and hang up safely before any money or personal data is lost.

---

## The Problem

Across India, organized scammers run a scripted **digital arrest** playbook:

1. Impersonate **CBI, Police, Customs, RBI, or TRAI** over a phone or WhatsApp video call.
2. Claim an Aadhaar card, SIM, or parcel is **"linked to a crime"** (often drugs or money laundering) and send fake arrest warrants on WhatsApp.
3. Isolate the victim (**"stay on the call, do not tell your family"**) so nobody steps in with a reality check.
4. Demand urgent payment into a **"safe account"** or **"RBI verification account"** to clear their name.

Elderly listeners panic and comply because they have no calm second opinion in the room while the call is happening.

---

## Chosen Vertical

- **Theme:** Fraud Shield: Fighting AI-Powered Scams
- **Specific scam:** The **"digital arrest"** scam (fake Police, CBI, Customs, RBI, or TRAI calls), targeting **the hook stage**: trust building, fear, isolation, and pressure to pay.
- **Persona:** Elderly parents and first-time smartphone users in India who are scared, rushed, and not tech-savvy.

---

## Approach & Decision Logic

Twice adapts its guidance in real time based on what the caller says or sends and the user's saved context:

- **Inputs:** Live speech from a speakerphone call, typed or pasted text, quick-tap chips, or a screenshot of a notice/warrant, along with the chosen **Caller speaks** language and **Help me in** language.
- **Two-layer analysis:**
  1. **Instant local rule-based detector:** Matches multilingual keywords into manipulation tactics (`Authority`, `Fear`, `Secrecy`, `Payment`) and computes an immediate script stage and pressure score on the device.
  2. **Gemini analysis (~every 6s when new text arrives):** Evaluates full conversation context (and any uploaded screenshot) to return strict JSON with `pressureScore`, `stage`, `tacticsDetected`, `nextMove`, `counterLine`, `verdict`, `calmMessage`, and `detectedLanguage`.
- **Decision rules:**
  - `pressureScore >= 70` or `verdict: "scam"` → full-width red banner, **"Hang up now"** counter line, and **"Let Twice speak for me"** button.
  - `40–69` (`"suspicious"`) → **"Very suspicious"** warning with next-move guidance.
  - Below `40` → keep listening calmly without false alarm.
  - **Stage merge & freshness guard:** Displays whichever stage (`AI` or `local`) is further along the 5-stage script (`Approach < Trust < Fear < Isolation < Payment`), ignores stale AI responses computed on an older transcript, and always falls back to the local detector if Gemini times out or fails.
- **Context-aware actions:** The saved trusted contact's name and phone number personalise the **"Bring {name} in"** WhatsApp alert and one-tap call link; on-screen advice and spoken warnings use the user's chosen **Help me in** language.

```text
[Speakerphone / Typed Text / Chips / Screenshot] + [Caller & Help Languages]
        │
        ├──► Instant Local Detector (Keywords → Tactics → Stage & Score)
        │
        └──► Gemini API via /api/analyze (~6s) ──(timeout/error)──► Local Fallback
                    │
                    ▼
       Merge Stage (further stage wins; ignore stale transcripts)
                    │
        ┌───────────┼───────────────────┐
        ▼           ▼                   ▼
   < 40 (Calm)   40–69 (Suspicious)   ≥ 70 or "scam"
   Keep          Warning +            Red Banner + Counter Line
   listening     Next Move            + Let Twice Speak + Hang Up
                                        │
                                        ▼
                       Break Isolation ("Bring {name} in" via WhatsApp)
```

---

## Assumptions

- The scam call can be put on speakerphone, or the user can tap chips or type/paste what the caller says (mobile browsers do not let web apps capture phone call audio directly).
- Live listening requires a browser supporting the Web Speech API (Chrome works best); manual typing, pasting, quick chips, and screenshot upload are always available.
- The user (or a family member) saves a trusted contact in advance to enable the one-tap WhatsApp alert.
- Reporting guidance is tailored to Indian official channels: **1930**, **cybercrime.gov.in**, and **Sanchar Saathi (Chakshu)**.
- Twice provides scam-safety guidance, not legal advice; it never claims certainty that a call or link is "safe" and never records calls.
- No user accounts or database exist: transcripts are not stored on the server, and only the trusted contact and language preferences stay on the user's own device (`localStorage`).

## Target Users

- Elderly parents and senior citizens in India receiving intimidating calls alone at home.
- First-time smartphone users who need **large text (`>= 18px`), large tap targets (`>= 56px`), high contrast, and plain English with zero jargon**.

---

## Unique Features

### 1. Live Listen Mode + "Their Next Move" Prediction

- **Web Speech API (`en-IN`, continuous + interim)** captures what the caller on speakerphone is saying into a warm, easy-to-read live transcript.
- **Instant Local Detector** highlights manipulation phrases inline in real time:
  - `AUTHORITY` (CBI, police, customs, RBI, court, officer)
  - `FEAR` (arrest, warrant, case, drugs, money laundering)
  - `SECRECY` (don't tell anyone, stay on the call, don't disconnect)
  - `PAYMENT` (transfer, verification amount, safe account, UPI, refundable)
- **Animated Pressure Meter (`0–100`)** and **5-Stage Scam Script Progress Bar** (`Approach → Trust → Fear → Isolation → Payment`).
- **"Their Next Move" Card** warns the user what the scammer is about to try next (e.g., _"Next they will probably: Ask for money into a 'safe account' for verification."_).
- At **`pressureScore >= 70`**, a full-width red banner appears with a ready-to-read counter line, a soft alert chime, and gentle vibration.

### 2. "Let Twice speak" (Speak Out Loud to the Caller)

- When a call looks `suspicious` or `scam`, a **"🔊 Let Twice speak for me"** button inside the red banner uses `speechSynthesis` (`en-IN` voice if available, rate `0.95`, volume `1`, firm calm tone) to firmly tell the caller on speakerphone that the call is being checked by a scam safety assistant and is ending now.
- Automatically pauses live speech recognition while speaking so Twice doesn't transcribe its own voice, then resumes afterwards and prompts **"Now hang up. You did the right thing."**
- Falls back to displaying the exact script in very large text (**"Read this out loud"**) when `speechSynthesis` isn't supported.

### 3. Break the Isolation

- Save **one trusted person** (name + phone with country code) locally in `localStorage`.
- An always-visible **"Bring {name} in"** button opens WhatsApp (`https://wa.me/...`) with a prefilled plain-English message generated from the live call analysis, alongside a one-tap **"Call {name}"** `tel:` link.

### 4. After the Call ("Hang up & stay safe")

- Clear official Indian recovery & reporting links:
  - **Call `1930`** (National Cyber Crime Helpline) via `tel:1930`
  - **Report at `cybercrime.gov.in`**
  - **Report the number on Sanchar Saathi (Chakshu)**
- 3 grounding legal facts + a slow, calm **"Read aloud"** button powered by `speechSynthesis`.

### Always-Available Fallbacks

- **Manual text box + 4 quick chips** when mic/Web Speech is unavailable or in noisy rooms.
- **WhatsApp Warrant / Notice Screenshot Upload** analyzed multimodally by Gemini.
- **Scripted "Demo call"** mode for reliable live demos without a microphone.
- **10s server / 12s client timeout + local fallback** so the user always gets guidance even offline or if Gemini is slow.

---

## How It Works

```mermaid
flowchart LR
  A["Speakerphone Call<br/>(Web Speech en-IN / Chips / Screenshot)"] --> B["Instant Local Detector<br/>(Highlights + Score + Stage)"]
  A -->|"Every ~6s when new text arrives"| C["Express API<br/>POST /api/analyze"]
  C -->|"10s timeout + strict JSON"| D["Gemini API<br/>(@google/genai)"]
  D --> E["Pressure Meter, Scam Script,<br/>& 'Their Next Move'"]
  B -->|"Instant UI + 12s fallback"| E
  E --> F["Break Isolation (WhatsApp / Call)<br/>& Hang Up Safety Screen (1930)"]
```

---

## Languages

All fixed UI controls stay in clear English, while **Caller speaks** and **Help me in** pickers (available in Listen mode and Settings, saved in `localStorage`) support **11 Indian languages** defaulting to `English (India)`:

- `en-IN` — English (India)
- `hi-IN` — Hindi – हिन्दी
- `ta-IN` — Tamil – தமிழ்
- `te-IN` — Telugu – తెలుగు
- `kn-IN` — Kannada – ಕನ್ನಡ
- `ml-IN` — Malayalam – മലയാളം
- `mr-IN` — Marathi – मराठी
- `bn-IN` — Bengali – বাংলা
- `gu-IN` — Gujarati – ગુજરાતી
- `pa-IN` — Punjabi – ਪੰਜਾਬੀ
- `ur-IN` — Urdu – اردو

- **Live Listening & Fallback**: Sets `SpeechRecognition.lang` to the chosen caller language; if the browser does not support speech recognition for that language, Twice prompts the user to type what the caller says.
- **Multilingual AI & Local Backup**: Gemini detects digital arrest scripts across Indian languages, mixed speech, and transliterated text (e.g. Hinglish, Tanglish), returns `detectedLanguage` (displayed as a `"Language detected: …"` chip), and writes guidance in the chosen `replyLanguage`. The local rule-based detector includes English plus Hindi (Devanagari & romanised), Tamil, Telugu, and Kannada scam keywords.
- **Localized Voice**: **"Let Twice speak"** and After-Call **"Read aloud"** use a matching `speechSynthesis` voice for the chosen language (falling back to English if no device voice is installed), with static pre-written `"Let Twice speak"` scripts in all 11 languages.

---

## Gemini Usage

- **SDK**: Official `@google/genai` SDK (`>= 3.5.0`) using the **Interactions API** (`ai.interactions.create`) on the Node/Express backend only.
- **Model**: `gemini-flash-latest` by default (configurable via `GEMINI_MODEL`).
- **Strict Structured Output**: Enforces JSON schema (`pressureScore`, `stage`, `tacticsDetected`, `nextMove`, `counterLine`, `verdict`, `calmMessage`, `detectedLanguage`) validated on both server and client.
- **Multimodal**: Inspects uploaded WhatsApp notice/warrant screenshots alongside call transcripts.
- **Privacy & Security**: `GEMINI_API_KEY` stays strictly server-side (`process.env.GEMINI_API_KEY`), interactions set `store: false`, payloads are size-limited and validated, and `/api/analyze` is rate-limited.

---

## Security

- **Server-side Gemini API key**: `GEMINI_API_KEY` is read exclusively by the Node/Express server and never exposed to the browser or committed to Git.
- **Strict HTTP security headers**: `Content-Security-Policy` (`default-src 'self'`, `script-src 'self'` with no inline scripts, `connect-src 'self'`, `img-src 'self' data: blob:`), `Permissions-Policy: microphone=(self), camera=()`, `Strict-Transport-Security`, `Cross-Origin-Opener-Policy: same-origin`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: no-referrer`.
- **Safe rendering & upload validation**: User transcripts and AI responses are rendered as React text nodes only (never `dangerouslySetInnerHTML`); screenshot uploads strictly allow `image/png`, `image/jpeg`, and `image/webp` within size limits, and `/api/analyze` enforces JSON size limits (`6 MB`) and per-IP rate limiting (`30 req/min`).
- **Zero backend storage**: Call transcripts are never persisted on the server; trusted contacts and language settings stay in browser `localStorage`.

---

## Run Locally

### Prerequisites

- Node.js `>= 20` (tested on Node `24.16.0`)
- A Gemini API key from Google AI Studio (optional — local fallback works even without a key)

### Setup & Commands

```bash
npm install
cp .env.example .env
# Edit .env and set GEMINI_API_KEY=your_real_key
```

Start both client (`http://localhost:5173`) and Express API (`http://localhost:8080`):

```bash
npm run dev
```

Run tests, coverage, typecheck, and production build:

```bash
npm test
npm run test:coverage
npm run typecheck
npm run build
npm start
```

### Coverage Summary (`npm run test:coverage`)

`6` test files (`41` tests passing): unit tests (`detector`, `validation`, `trustedContact`, `languages`, `Let Twice speak`), API integration tests (`supertest`), React UI tests (`@testing-library/react` + `jsdom`), and accessibility audits (`vitest-axe`).

| Scope                    | Statements / Lines |   Branches |  Functions |
| ------------------------ | -----------------: | ---------: | ---------: |
| **All files**            |         **72.88%** | **70.87%** | **75.00%** |
| `shared/`                |             96.31% |     87.57% |    100.00% |
| `server/src/`            |             72.07% |     48.64% |     66.66% |
| `client/src/components/` |             71.69% |     78.50% |     68.18% |

---

## Deploy to Google Cloud Run

The repository includes a single-service [`Dockerfile`](./Dockerfile) that builds both `/client` and `/server` and serves the app on `PORT 8080`:

```bash
gcloud run deploy twice \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --port 8080 \
  --set-env-vars "GEMINI_API_KEY=YOUR_KEY,GEMINI_MODEL=gemini-flash-latest"
```

---

## Live Link

- **Live Deployment**: https://twiceapp.ai.studio
- **Demo Video**: https://youtu.be/j825S_Yvtfo

## Screenshots

![Twice overview cover showing Home, Scam Alert, and Pressure Meter](docs/screenshots/linkedin-cover.jpg)
_Twice — "A second pair of ears on every scary call" across Home, Scam Alert, and Pressure Meter screens._

|                                      Home Screen                                      |                                       Scam Detected Banner                                        |                                         Pressure Meter & Next Move                                         |
| :-----------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------------------------: |
|                    ![Twice home screen](docs/screenshots/home.jpg)                    |                 ![Twice scam detected banner](docs/screenshots/scam-detected.jpg)                 |              ![Twice pressure meter and next move card](docs/screenshots/pressure-meter.jpg)               |
| Glassmorphism shield home with **Listen to my call** and **Check a message or link**. | Unmissable scam alert with counter line, **Let Twice speak for me**, and **Hang up & stay safe**. | Segmented **Pressure Meter** (`0–100`), **Confidence**, **Script stage** (`5/5`), and **Their Next Move**. |

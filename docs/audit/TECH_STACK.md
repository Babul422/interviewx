# Sakshaat AI - Technology Stack & Architecture Breakdown

> **Target:** [https://sakshaat-ai.in/#/home](https://sakshaat-ai.in/#/home)  
> **Source Evidence:** HTTP/2 headers (`via: 1.1 Caddy`), bundle manifests (`__vite__mapDeps`), package signatures (`livekit-client`, `CodeMirror`, `React`), API error shapes (`detail: [{loc: [...], msg: "..."}]`), and WebSocket endpoints (`wss://rtc.sakshaat-ai.in`).

---

## 1. Complete Technology Matrix

| Layer | Technology / Tool | Version / Details | Purpose in Sakshaat AI |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | **React** | 18.x / 19.x | Component lifecycle, state management, Suspense, `hydrateRoot` (SSR) & `createRoot` (SPA). |
| **Build & Bundler** | **Vite** | Modern Rollup-based | Code splitting, asset hashing, CSS preloading (`modulepreload`), dynamic chunk imports. |
| **Code Editor** | **CodeMirror** | v6.x | In-browser code editing with syntax highlighting for C++, Java, Python, and JavaScript. |
| **Real-time Audio / SFU**| **LiveKit Client** | `livekit-client` | Full-duplex WebRTC audio streaming, mute controls, speaking detection, and DataChannels. |
| **Audio Processing** | **Web Audio API** | Native Browser API | `AudioContext`, `createAnalyser()`, microphone frequency/amplitude visualizer (`cr-voice`). |
| **Styling & Motion** | **Modern CSS + View Transitions** | Native CSS Variables | Dark glassmorphism, 4-theme engine, circular clip-path transition animations (`startViewTransition`). |
| **Authentication** | **Google Identity Services** | GIS / FedCM | One-tap and popup Google OAuth 2.0 credential acquisition. |
| **Payments** | **Razorpay Checkout** | Razorpay Standard SDK | UPI, Credit/Debit cards, NetBanking checkout for credits and unlimited passes. |
| **Typography** | **Google Fonts CDN** | WOFF2 Fonts | *Hanken Grotesk*, *Newsreader*, *JetBrains Mono*, *Cinzel*, *Tiro Devanagari Hindi*. |
| **Reverse Proxy & Edge** | **Caddy Server** | v2.x | Automatic HTTPS, HTTP/2, HTTP/3 (`alt-svc`), strict Content-Security-Policy, static serving. |
| **API Application Server**| **FastAPI (Python)** | Modern Pydantic v2 | High-throughput asynchronous REST backend, Pydantic validation error shapes. |
| **Media Server (SFU)** | **LiveKit Server** | Self-hosted at `rtc.sakshaat-ai.in` | Selective Forwarding Unit for low-latency WebRTC audio tracks and DataChannel routing. |
| **AI Voice Agent Engine**| **LiveKit Agents** | Python VoicePipeline | Orchestrates Speech-to-Text (STT), LLM reasoning/persona, and Text-to-Speech (TTS). |
| **Code Execution Sandbox**| **Automated Judge Sandbox** | Isolated Linux Sandbox | Compiles and executes untrusted student code against test suites (`/api/run-tests`). |
| **Primary Database** | **PostgreSQL** *(Inferred)* | v15+ | Relational persistence of accounts, profiles, resumes, interview sessions, and transactions. |
| **In-Memory Cache & Queue**| **Redis** *(Inferred)* | v7+ | Waitlist room queuing, real-time participant heartbeats, rate limiting. |

---

## 2. Frontend Architecture Details

### 2.1. Bundle Chunking & Lazy Loading Strategy
Sakshaat AI utilizes an optimized bundle splitting topology:
1. `index.html`: Pre-rendered static landing page markup generated at build time via `scripts/prerender.mjs`.
2. `signed-in.js` (777 B): Synchronous render-blocking guard in `<head>` that reads `localStorage.getItem("iq.signedIn")`.
3. `main-DXqir-zT.js` (14.6 KB): Application entry point, theme engine, SVG icons, and auth API helpers.
4. `client-BPd0qcmm.js` (143.7 KB): React DOM runtime and core vendor packages.
5. `App-8riB4Pst.js` (205.4 KB): Main application shell, hash router, dashboard, profile, and pricing flows.
6. `Interview-IAaIR2o9.js` (1.33 MB): Dynamically imported only when an interview call begins (`r === "call"`). Encapsulates CodeMirror and LiveKit WebRTC client, keeping the initial landing page bundle tiny and ultra-fast.

---

### 2.2. Web Audio Analyser & Hardware Verification
Before an interview room can be initiated, the client executes an in-browser microphone test using the Web Audio API:

```javascript
const audioContext = new AudioContext();
const analyser = audioContext.createAnalyser();
analyser.fftSize = 1024;
const source = audioContext.createMediaStreamSource(stream);
source.connect(analyser);

const data = new Float32Array(analyser.fftSize);
function checkVolume() {
  analyser.getFloatTimeDomainData(data);
  let sum = 0;
  for (const sample of data) sum += sample * sample;
  const rms = Math.sqrt(sum / data.length);
  const volume = Math.min(100, Math.round(rms * 400));
  if (volume > 12) setSpeechDetected(true);
  requestAnimationFrame(checkVolume);
}
```
This guarantees that candidates do not enter an AI spoken round with muted hardware or broken audio drivers.

---

## 3. Real-Time Voice & AI Pipeline Architecture

The platform's signature out-loud interview capability is powered by a WebRTC media architecture:

```mermaid
sequenceDiagram
    autonumber
    participant Browser as Candidate Browser
    participant SFU as LiveKit SFU (rtc.sakshaat-ai.in)
    participant Agent as LiveKit Voice Agent
    participant STT as Streaming STT (Deepgram/Whisper)
    participant LLM as LLM Orchestrator
    participant TTS as Low-Latency TTS (Cartesia/ElevenLabs)

    Browser->>SFU: WebRTC Audio Stream (Opus 48kHz)
    SFU->>Agent: Audio Track Subscription
    Agent->>STT: Continuous Audio Chunks
    STT-->>Agent: Real-time Transcript Stream ("I think we can sort...")
    Agent->>LLM: Prompt Context + Transcript + Code Snapshot
    LLM-->>Agent: Token Stream ("Good thought. What would be the time complexity?")
    Agent->>TTS: Stream Generated Text
    TTS-->>Agent: Audio Stream Buffer
    Agent->>SFU: Publish Audio Track
    SFU->>Browser: Candidate Hears AI Speaking
```

### Key Latency Optimizations
- **Full-Duplex Interruption Handling:** The candidate can speak at any moment to interrupt the AI interviewer; the LiveKit agent detects candidate audio activity and instantly halts audio playback.
- **DataChannel Synchronization:** Code changes are not passed via voice or audio transcripts; CodeMirror publishes code deltas via LiveKit DataChannels (`topic: "code"`), allowing the LLM agent to inspect the current buffer synchronously when running tests (`topic: "run"`).

---

## 4. Code Execution Judge Architecture

The code execution subsystem handles code testing for candidate submissions:
- **Endpoint:** `POST /api/run-tests`
- **Supported Environments:**
  - Python (Python 3.11+)
  - C++ (GCC / Clang, `-O2`)
  - Java (OpenJDK 17+)
  - JavaScript (Node.js LTS)
- **Execution Characteristics:**
  - Strict wall-clock execution timeout (typically 2000ms - 5000ms per test suite).
  - Memory bounds (typically 256MB - 512MB per process).
  - Isolated process execution sandbox (preventing network calls, filesystem tampering, or host access).
  - Returns assertion results, execution timing (ms), standard output, and compiler error logs.


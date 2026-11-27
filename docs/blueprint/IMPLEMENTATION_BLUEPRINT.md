# Clean-Room Implementation Blueprint: Independent AI Mock Interview Platform

> **Document Version:** 2.0.0 (Corrected & Approved Technology Stack)  
> **Status:** Implementation Planning (Zero Code Phase)  
> **Mandatory Stack:** React + Vite + TypeScript (Frontend), Node.js + Express + TypeScript (Core Backend), MongoDB + Mongoose (Database), LiveKit + WebRTC (Realtime Audio), Razorpay (Payments), Redis & Docker (Infrastructure).

---

## 1. Clean-Room Engineering Mandate & Boundaries

This blueprint establishes the technical architecture for an independently designed, functionally equivalent AI mock interview platform.

### Core Engineering Rules:
1. **Zero Proprietary Asset / Code Reuse:** No decompiled code, minified source fragments, private secrets, or internal styling assets from the target website are utilized.
2. **Dedicated Private Infrastructure:** The platform connects exclusively to our own independently deployed LiveKit SFU, database, and sandbox instances. It never connects to, relies upon, or interacts with the original target's private infrastructure (`rtc.sakshaat-ai.in` or internal servers).
3. **Strict Separation of Concerns:**
   - **Verified Facts:** Directly confirmed behaviors observable on the target client (LiveKit DataChannel topics, CodeMirror integration, Web Audio API verification).
   - **Assumptions:** Functional assumptions inferred during audit (asynchronous grading pipelines, queue hold durations).
   - **Design Decisions:** Our approved clean-room engineering choices (**React + Vite**, **Node.js + Express**, **MongoDB + Mongoose**, **Razorpay**, **Dedicated Python Voice Agent microservice**).

---

## 2. Validation & Fact Classification Matrix

| Subsystem | Observed Target Fact | Status | Our Clean-Room Design Decision |
| :--- | :--- | :---: | :--- |
| **Frontend Framework** | React SPA, Hash routing, pre-rendered landing HTML, dark theme. | **Verified Fact** | **React 18/19 + Vite + TypeScript + React Router (v6/v7) + Tailwind CSS**. Path-based routing (`/dashboard`, `/interview`, `/plans`), clean client state management, responsive dark design system. |
| **Code Editor** | In-browser CodeMirror editor supporting Python, C++, Java, JavaScript. | **Verified Fact** | **CodeMirror 6 (`@uiw/react-codemirror`)** with syntax highlighting, automatic indentation, dark theme styling, and starter templates. |
| **Realtime SFU** | LiveKit WebRTC client connected to an SFU handling full-duplex Opus audio. | **Verified Fact** | **Self-hosted / Dedicated LiveKit Server** using `@livekit/components-react` on the frontend, completely isolated from the target. |
| **Audio Gate** | Web Audio API mic test before interview room entry. | **Verified Fact** | **Calibrated Microphone Gate**: Measures ambient noise baseline for 1.5 seconds, then requires candidate speech exceeding an adaptive Signal-to-Noise Ratio (SNR) threshold, preventing issues with varying hardware volume gains. |
| **DataChannel Protocol**| LiveKit DataChannels used for `phase`, `code`, `run`, `submit`, and `closing` topics. | **Verified Fact** | Implement strictly typed JSON DataChannel events: `interview.phase`, `interview.code`, `interview.run`, `interview.submit`, and `interview.closing`. |
| **Core Backend** | Target uses Python FastAPI (evidenced by Pydantic error shapes). | **Target Fact** *(Replaced by mandate)* | **Node.js + Express.js + TypeScript** as the core API application server, organized into Controllers, Services, and Mongoose Repositories. |
| **Database** | Target uses relational query structures. | **Target Inference** *(Replaced by mandate)* | **MongoDB 7+ with Mongoose ORM**, utilizing document models, compound indexes, embedded sub-documents for transcripts/test cases, and schema validation. |
| **AI Voice Pipeline** | STT $\rightarrow$ LLM $\rightarrow$ TTS orchestrated as a streaming pipeline. | **Strong Inference** | Dedicated **Python LiveKit Voice Agent Microservice** (`livekit-agents` worker) using **Deepgram Nova-2** (STT), **Claude 3.5 Sonnet / GPT-4o** (LLM), and **Cartesia Sonic / ElevenLabs** (TTS). Works in tandem with the Express core backend. |
| **Code Sandbox** | Remote runner executing code against test suites. | **Strong Inference** | **Isolated Judge Sandbox (Judge0 / Piston)** deployed in Docker containers with non-root privileges, Linux cgroups v2 resource limits, and network isolation. **Never executed inside Express.** |
| **Payment Gateway** | Razorpay Checkout SDK for INR payments. | **Verified Fact** | **Razorpay Node.js SDK** with backend cryptographic HMAC-SHA256 signature verification (`razorpay_order_id|razorpay_payment_id`). |
| **Internal Prompts & Rubrics**| Exact grading prompts, test suites, and internal interview rubrics. | **Unknown** | Independently authored multi-criteria evaluation rubric, persona knowledge bases, and curated DSA problems. |

---

## 3. High-Level System Architecture

```mermaid
graph TD
    subgraph Client ["Client Layer (Browser)"]
        ReactApp["React + Vite + React Router (TS)"]
        CM["CodeMirror 6 Editor"]
        AudioCalib["Calibrated Web Audio Mic Gate"]
        LKClient["LiveKit WebRTC Client SDK"]
    end

    subgraph Edge ["Edge Reverse Proxy"]
        Caddy["Caddy v2 / Nginx (HTTPS / WebSockets / Compression)"]
    end

    subgraph CoreBackend ["Core Application Backend"]
        Express["Node.js + Express REST API (TypeScript)"]
        AuthMiddleware["JWT & Cookie Auth Middleware"]
        RazorpayHandler["Razorpay Payment & Webhook Verifier"]
    end

    subgraph SandboxCluster ["Secure Sandbox Infrastructure"]
        SandboxAPI["Isolated Code Runner API (Judge0 / Piston)"]
        DockerEnv["gVisor / Docker Sandboxed Containers (No Network)"]
    end

    subgraph RealTimeCluster ["Dedicated Real-Time Cluster"]
        LiveKitSFU["Dedicated LiveKit Server (SFU)"]
        VoiceAgent["LiveKit AI Voice Agent (Python Worker)"]
        STT["Deepgram Nova-2 (Streaming STT)"]
        LLM["Claude 3.5 Sonnet / GPT-4o (Reasoning & Code Evaluation)"]
        TTS["Cartesia Sonic / ElevenLabs (Streaming TTS)"]
    end

    subgraph PersistenceCluster ["Data & Cache Layer"]
        Mongo[("MongoDB 7 (Primary Document Store)")]
        Redis[("Redis 7 (Waitlists, Locks, Rate Limits)")]
        S3Storage[("S3 / MinIO (Resumes & Transcripts)")]
    end

    subgraph External ["External Services"]
        GoogleAuth["Google Identity Services (OAuth 2.0)"]
        SMS["SMS Gateway (Twilio / Gupshup)"]
        RazorpayGateway["Razorpay Payment Gateway"]
    end

    ReactApp -->|HTTPS /api/*| Caddy
    Caddy -->|Proxy HTTP| Express
    LKClient -->|WebRTC Opus & DataChannels| LiveKitSFU
    LiveKitSFU <--> VoiceAgent
    VoiceAgent <--> STT
    VoiceAgent <--> LLM
    VoiceAgent <--> TTS
    
    Express --> AuthMiddleware
    Express --> RazorpayHandler
    Express --> Mongo
    Express --> Redis
    Express -->|Internal HTTP| SandboxAPI
    SandboxAPI --> DockerEnv
    Express --> S3Storage
    Express --> GoogleAuth
    Express --> SMS
    Express --> RazorpayGateway
    
    VoiceAgent -->|Fetch Session Context| Express
    AudioCalib --> ReactApp
    CM --> LKClient
```

---

## 4. Subsystem Architectures

### 4.1. Frontend Architecture (React + Vite + TypeScript)
- **Tooling:** Vite 5+ with `@vitejs/plugin-react` for instantaneous Hot Module Replacement (HMR) and optimized Rollup production builds.
- **Routing:** **React Router v6/v7** using standard history routing (`/dashboard`, `/interview/setup`, `/interview/room`, `/plans`, `/leaderboard`, `/profile`, `/report/:id`).
- **Styling & Theming:**
  - Tailwind CSS with custom configuration for dark luxury color palettes:
    - *Crimson & Gold* (default): `#130A0A` background, `#E4B25C` accent, `#CD2D37` ambient glow.
    - *Ember Night*: `#0A0706` background, `#FF8F66` accent.
    - *Violet*: `#15122A` background, `#A98BFF` accent.
    - *Charcoal*: `#111111` background, `#D4AF5A` accent.
  - Native CSS View Transitions API (`document.startViewTransition`) for radial sweep animations on theme changes.
- **State Management:**
  - Zustand for local client session state, audio device selection, and room phase tracking.
  - TanStack React Query v5 for server data fetching, automatic caching, and background polling.
- **Code Editor Component:**
  - CodeMirror 6 with language extensions for Python, C++, Java, and JavaScript.
  - Custom line numbering, active line highlighting, tab indentation, and dark theme synchronization.
- **Calibrated Microphone Gate Hook (`useCalibratedMic`):**
  - Uses the Web Audio API (`AudioContext`, `createAnalyser`, `Float32Array`).
  - **Phase 1 (Calibration):** Samples ambient room noise for 1500ms to establish the ambient noise floor ($RMS_{ambient}$).
  - **Phase 2 (Speech Verification):** Requires candidate speech to exceed the ambient baseline by an adaptive signal-to-noise ratio:
    $$\text{Volume} > \max(12, 2.5 \times RMS_{ambient})$$
  - Only when candidate voice activity is actively detected does the "Start Interview" CTA unlock.

---

### 4.2. Core Backend Architecture (Node.js + Express + TypeScript)
- **Runtime:** Node.js 20+ LTS with TypeScript compiled via `tsc` or executed with `tsx` in development.
- **Layered Architecture:**
  - `routes/`: Express router definitions mapping paths to controllers.
  - `controllers/`: Request handling, parameter extraction, and HTTP response formatting.
  - `services/`: Business logic (AuthService, ProfileService, SessionService, BillingService, EvaluationService).
  - `models/`: Mongoose schemas and models.
  - `middlewares/`: Authentication verification, rate limiting, request validation, and centralized error handling.
- **Authentication & Security:**
  - Cryptographically signed JWT access tokens stored in `HttpOnly; Secure; SameSite=Lax` cookies.
  - Token refresh rotation mechanism managed via Redis.
  - Google ID token verification via `google-auth-library`.
  - Input validation using **Zod** schemas for every endpoint.
  - Centralized Express error handler returning RFC 7807 compliant problem details.

---

### 4.3. Real-Time Voice Agent Microservice (Python LiveKit Agent)
While the core backend is built in Express, LiveKit's official AI voice pipeline framework (`livekit-agents` VoicePipelineAgent) is written in Python. This service operates as a dedicated background worker:
- **Architecture Role:** Subscribes to WebRTC audio tracks in LiveKit rooms allocated by Express.
- **Streaming Pipeline:**
  - **STT:** Deepgram Nova-2 streaming WebSocket ($< 150\text{ms}$ latency).
  - **Voice Activity Detection (VAD):** Silero VAD for instant interruption detection ($< 200\text{ms}$ cut-off when the candidate speaks).
  - **LLM Reasoning:** Anthropic Claude 3.5 Sonnet / OpenAI GPT-4o with system persona prompts.
  - **TTS:** Cartesia Sonic / ElevenLabs Turbo v2 streaming audio generation.
- **Coordination with Express:**
  - Express creates the room and passes the `session_id` and candidate context to the LiveKit room metadata.
  - The Python Voice Agent reads the metadata, participates in the interview, and writes transcripts back to Express via internal REST endpoints (`/api/v1/internal/sessions/:id/transcript`).

---

### 4.4. Isolated Code Execution Sandbox Architecture
- **Strict Sandbox Boundary:** Candidate code is **never** evaluated on the Node.js or Express host process.
- **Sandbox Engine:** Dedicated containerized runner (Judge0 or Piston) running on an internal Docker network.
- **Security Constraints:**
  - Linux `cgroups v2` enforcement: CPU quota limited to 1 core, memory ceiling limited to 256MB.
  - Ephemeral unprivileged execution user (`sandbox_user:uid 1001`).
  - No network egress (`--network none`).
  - Strict wall-clock execution deadline of 2000ms.
- **Execution Workflow:**
  1. Frontend sends code to Express (`POST /api/v1/run-tests`).
  2. Express validates session ownership, retrieves visible and hidden test cases from MongoDB, and sends the payload to the sandbox.
  3. The sandbox runs the test suite and returns execution times, exit codes, stdout, and assertion comparisons.
  4. Express records the run in the `code_runs` collection and returns results to the frontend.

---

### 4.5. Payments & Billing Architecture (Razorpay)
- **Order Creation:** Candidate selects plan $\rightarrow$ Express calls Razorpay API to generate an order with amount in paise.
- **Signature Verification:** When payment completes, Express verifies the cryptographic signature using HMAC-SHA256:
  $$\text{Expected Signature} = \text{HMAC-SHA256}(\text{order\_id} + "|" + \text{payment\_id}, \text{RAZORPAY\_SECRET})$$
  Credits are added to candidate account **only** after timing-safe equality matches.
- **Asynchronous Webhooks:** Webhook listener (`POST /api/v1/webhooks/razorpay`) handles asynchronous confirmations with signature verification, ensuring credits are applied even if the user closes their browser early.

---

### 4.6. Evaluation & Scoring Pipeline
- **Execution Model:** Background job dispatched upon interview completion.
- **Grading Methodology:**
  1. Combines audio transcript with submitted CodeMirror code.
  2. Executes an independent LLM evaluation prompt with four rubric dimensions:
     - **Algorithmic Correctness (0–100):** Passing test cases, edge case handling.
     - **Complexity Optimality (0–100):** Measured vs. optimal Big-O notation.
     - **Communication Clarity (0–100):** Verbal articulation of algorithmic trade-offs.
     - **Code Quality (0–100):** Cleanliness, variable naming, language idioms.
  3. Updates MongoDB session report document (`session_reports`) and updates user rank points.

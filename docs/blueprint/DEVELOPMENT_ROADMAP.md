# Clean-Room Development Roadmap & Milestone Specification

> **Approved Technology Stack:** React + Vite + TypeScript (Frontend), Node.js + Express + TypeScript (Core Backend), MongoDB + Mongoose (Database), LiveKit + WebRTC (Realtime Audio), Razorpay (Payments), Redis & Docker.  
> **Methodology:** Modular Clean-Room Engineering with Test-Driven Development (TDD)  
> **Status:** Implementation Planning (Zero Code Phase)

---

## 1. Roadmap Overview & Timeline

The platform implementation is structured into six sequential phases containing twelve bite-sized, independently testable milestones.

```mermaid
gantt
    title Corrected Development Roadmap (Express + Mongo + React + Vite)
    dateFormat  YYYY-MM-DD
    section Phase 1: Foundation & Auth
    Milestone 1.1: Express REST & Mongoose Scaffold  :m11, 2026-11-01, 10d
    Milestone 1.2: Google Auth & Profile Services    :m12, after m11, 7d
    section Phase 2: Real-Time Audio & Agent
    Milestone 2.1: Dedicated LiveKit & Audio Gate   :m21, after m12, 8d
    Milestone 2.2: Python Voice Agent Microservice   :m22, after m21, 12d
    section Phase 3: Sandbox & CodeMirror
    Milestone 3.1: Isolated Sandbox API Proxy        :m31, after m12, 10d
    Milestone 3.2: CodeMirror 6 & Test Runner UI    :m32, after m31, 8d
    section Phase 4: Evaluation & Reports
    Milestone 4.1: Asynchronous LLM Grading Pipeline :m41, after m22, 10d
    Milestone 4.2: Report Card & Transcript Viewer   :m42, after m41, 7d
    section Phase 5: Billing & Social
    Milestone 5.1: Razorpay Payment Subsystem        :m51, after m12, 8d
    Milestone 5.2: Gamification & Leaderboard        :m52, after m42, 6d
    section Phase 6: Hardening & Ops
    Milestone 6.1: Admin Console & Grievances        :m61, after m51, 8d
    Milestone 6.2: Caddy Edge & E2E Verification     :m62, after m61, 7d
```

---

## Phase 1: Core Foundation, Persistence & Authentication

### Milestone 1.1: Express REST API & Mongoose Scaffold
- **Features:**
  - Node.js + Express + TypeScript backend scaffold with modular structure (`routes`, `controllers`, `services`, `models`, `middlewares`).
  - MongoDB 7 connection establishment using Mongoose with retry connection logic.
  - Initial Mongoose schemas: `User`, `Profile`, `Problem`, `InterviewSession`.
  - Redis 7 client setup via `ioredis` with connection health checks.
  - Centralized Express error handler returning RFC 7807 problem details.
  - Docker Compose file configuring MongoDB, Redis, and Express development server.
- **Files & Folders:**
  - `backend/src/server.ts`, `backend/src/app.ts`
  - `backend/src/config/env.ts`, `database.ts`, `redis.ts`
  - `backend/src/models/User.ts`, `Profile.ts`, `Problem.ts`, `InterviewSession.ts`
  - `backend/src/middlewares/errorHandler.ts`, `validate.ts`
  - `docker-compose.yml`
- **Dependencies:** `express`, `mongoose`, `ioredis`, `zod`, `dotenv`, `cors`, `helmet`, `cookie-parser`, `ts-node-dev`, `typescript`.
- **Previous Milestones:** None (Genesis Milestone).
- **Expected Outcome:**
  - `docker-compose up` launches MongoDB and Redis.
  - Express server boots on `http://localhost:5000` with passing health-check (`GET /api/v1/health`).
- **Testing Strategy:**
  - Vitest / Jest integration tests verifying MongoDB schema validation rules and error middleware.

---

### Milestone 1.2: Google Authentication & Profile Management
- **Features:**
  - Google ID token (JWT) verification service via `google-auth-library`.
  - Express session cookie issuance (`session_token` via signed JWT).
  - Phone SMS OTP verification service (`POST /api/v1/auth/phone/start` and `verify`) using Redis cache.
  - Candidate profile CRUD (`GET /api/v1/profile`, `PUT /api/v1/profile`).
  - Resume upload endpoint (`POST /api/v1/profile/resume`) using Multer (enforcing strict 2 MB limit) and S3 storage.
  - Initial React + Vite frontend scaffold with Tailwind CSS, React Router, and Login view.
- **Files & Folders:**
  - `backend/src/controllers/auth.controller.ts`, `profile.controller.ts`
  - `backend/src/services/auth.service.ts`, `profile.service.ts`, `sms.service.ts`, `s3.service.ts`
  - `backend/src/middlewares/auth.middleware.ts`
  - `frontend/src/App.tsx`, `frontend/src/pages/Login.tsx`, `frontend/src/pages/Profile.tsx`
  - `frontend/src/components/ResumeUploader.tsx`
- **Dependencies:** `google-auth-library`, `jsonwebtoken`, `multer`, `@aws-sdk/client-s3`, `pdf-parse`, `react`, `react-router-dom`, `vite`, `tailwindcss`.
- **Previous Milestones:** Milestone 1.1.
- **Expected Outcome:**
  - User can sign in via Google One-Tap, receiving a secure session cookie.
  - Resume uploads under 2 MB are stored on S3 and parsed; files $> 2\text{ MB}$ are rejected with HTTP 400.
- **Testing Strategy:**
  - Supertest tests mocking Google OAuth payload.
  - Unit tests for phone OTP generation and rate limiting.

---

## Phase 2: Real-Time Audio & AI Voice Agent

### Milestone 2.1: Dedicated LiveKit SFU & Calibrated Audio Gate
- **Features:**
  - Dedicated self-hosted LiveKit Server configuration via Docker Compose.
  - LiveKit JWT token generation in Express (`POST /api/v1/sessions/start`).
  - Calibrated microphone testing hook (`useCalibratedMic`) in React:
    - Phase 1: Measures ambient room noise for 1500ms to establish noise floor ($RMS_{ambient}$).
    - Phase 2: Dynamically enforces an adaptive Signal-to-Noise Ratio (SNR) threshold: $\text{Volume} > \max(12, 2.5 \times RMS_{ambient})$.
  - Room waitlist queue service (`/api/v1/rooms/wait` and `/api/v1/rooms/leave`) in Express using Redis Sorted Sets.
- **Files & Folders:**
  - `infra/livekit/livekit.yaml`
  - `backend/src/services/livekit.service.ts`, `queue.service.ts`
  - `backend/src/controllers/session.controller.ts`
  - `frontend/src/hooks/useCalibratedMic.ts`
  - `frontend/src/components/interview/MicCheckModal.tsx`
  - `frontend/src/components/interview/WaitlistOverlay.tsx`
- **Dependencies:** `livekit-server-sdk` (Node.js), `livekit-client`, `@livekit/components-react`.
- **Previous Milestones:** Milestone 1.2.
- **Expected Outcome:**
  - Express creates rooms on our dedicated LiveKit server and issues client tokens.
  - Mic test gate dynamically adapts to background noise rather than using a brittle hardcoded volume limit.
- **Testing Strategy:**
  - Jest tests verifying token claims and expiration.
  - React Testing Library tests verifying ambient calibration state machine transitions.

---

### Milestone 2.2: Python LiveKit Voice Agent Microservice
- **Features:**
  - Python background worker running `livekit-agents` VoicePipelineAgent.
  - Deepgram Nova-2 streaming STT with Silero VAD interruption cutoff ($< 200\text{ms}$).
  - LLM integration (Claude 3.5 Sonnet / GPT-4o) with independent system prompts for Arjun, Tanya, Samarth, Riddhi, Vivan, and Shreya.
  - Streaming TTS using Cartesia Sonic / ElevenLabs Turbo v2.
  - DataChannel communication on topics `interview.phase`, `interview.code`, `interview.run`, `interview.submit`, and `interview.closing`.
  - Internal webhook callback notifying Express of dialogue transcripts and session completion.
- **Files & Folders:**
  - `agent/main.py`
  - `agent/prompts/personas.py`
  - `agent/handlers/datachannel.py`
  - `agent/config.py`
  - `backend/src/routes/internal.routes.ts`
- **Dependencies:** Python 3.11+, `livekit-agents`, `livekit-plugins-deepgram`, `livekit-plugins-anthropic`, `livekit-plugins-cartesia`.
- **Previous Milestones:** Milestone 2.1.
- **Expected Outcome:**
  - Candidate enters room, speaks out loud, and hears conversational responses with low latency.
  - When candidate interrupts, the AI interviewer pauses immediately.
  - Voice agent transitions room phase from introduction to live coding via DataChannel.
- **Testing Strategy:**
  - Automated Python loopback tests verifying audio subscription and speech-to-text accuracy.

---

## Phase 3: Code Sandbox & CodeMirror Editor

### Milestone 3.1: Isolated Code Execution Sandbox Microservice
- **Features:**
  - Dedicated containerized sandbox (Judge0 / Piston) on an isolated Docker network.
  - Resource limits: Linux cgroups v2 enforcing 1 CPU core, 256MB RAM, and 2000ms wall-clock timeout.
  - Support for Python 3.12, C++ (GCC 13), Java 17, and Node.js 20.
  - Express endpoint `POST /api/v1/run-tests` proxying code to sandbox. **Never executed inside Node.js.**
- **Files & Folders:**
  - `sandbox/docker-compose.sandbox.yml`
  - `backend/src/services/sandbox.service.ts`
  - `backend/src/controllers/judge.controller.ts`
- **Dependencies:** `axios`, Docker Engine / gVisor sandbox.
- **Previous Milestones:** Milestone 1.1.
- **Expected Outcome:**
  - Code submissions execute in under 200ms for standard cases.
  - Infinite loops and memory exhaustion attacks time out without affecting the Express API.
- **Testing Strategy:**
  - Security penetration suite testing network access blocking, filesystem write blocking, and timeout termination.

---

### Milestone 3.2: CodeMirror 6 Editor & Interactive Test Runner UI
- **Features:**
  - In-browser CodeMirror 6 editor integrated into the live call stage (`@uiw/react-codemirror`).
  - Syntax highlighting for Python, C++, Java, and JavaScript.
  - Debounced (1200ms) code synchronization to the voice agent over LiveKit DataChannel `interview.code`.
  - Test runner dock showing "Run Tests" trigger, test case tabs (Input, Expected, Output), and pass/fail badges.
  - Pre-submission confirmation modal (`SubmissionModal`) publishing `interview.submit`.
- **Files & Folders:**
  - `frontend/src/components/editor/CodeEditor.tsx`
  - `frontend/src/components/editor/TestRunnerPanel.tsx`
  - `frontend/src/components/editor/SubmissionModal.tsx`
  - `frontend/src/hooks/useCodeSync.ts`
- **Dependencies:** `@uiw/react-codemirror`, `@codemirror/lang-python`, `@codemirror/lang-cpp`, `@codemirror/lang-java`, `@codemirror/lang-javascript`.
- **Previous Milestones:** Milestones 2.2 and 3.1.
- **Expected Outcome:**
  - Candidate writes, executes, and debugs code inside CodeMirror while talking with the AI interviewer.
  - AI voice agent receives test results and provides real-time spoken guidance.
- **Testing Strategy:**
  - Cypress / Playwright tests verifying code editor typing, test running, and result display.

---

## Phase 4: Interview Evaluation, Scoring & Report Engine

### Milestone 4.1: Asynchronous LLM Grading Pipeline
- **Features:**
  - Asynchronous grading worker in Express/Node.js using BullMQ / Redis queues.
  - Dialogue transcript formatting and candidate code diff extraction.
  - Multi-criteria LLM evaluation rubric:
    - Algorithmic Correctness (0–100)
    - Time & Space Complexity Derivation ($O(N)$)
    - Communication & Articulation (0–100)
    - Code Cleanliness & Idioms (0–100)
    - Qualitative strengths and targeted improvement areas.
  - Report document creation in MongoDB (`SessionReport`).
- **Files & Folders:**
  - `backend/src/workers/evaluation.worker.ts`
  - `backend/src/services/evaluation.service.ts`
  - `backend/src/prompts/evaluationRubric.ts`
- **Dependencies:** `@anthropic-ai/sdk`, `openai`, `bullmq`.
- **Previous Milestones:** Milestones 2.2 and 3.2.
- **Expected Outcome:**
  - Completed sessions automatically compile a structured grading dossier in MongoDB within 15–30 seconds.
- **Testing Strategy:**
  - Unit tests with mock interview transcripts verifying scoring normalization and error handling.

---

### Milestone 4.2: Report Card & Transcript Viewer UI
- **Features:**
  - Report page in React + Vite (`/sessions/:id/report`).
  - Score card display with overall score out of 100 and hire verdict pill (*Strong Hire*, *Hire*, *Lean Hire*, *No Hire*).
  - Metrics radar chart for correctness, optimality, communication, and cleanliness.
  - Syntax-highlighted submitted code viewer.
  - Verbatim conversational transcript player with speaker indicators and timestamps.
  - Candidate star rating & qualitative feedback submission (`POST /api/v1/sessions/:id/feedback`).
- **Files & Folders:**
  - `frontend/src/pages/SessionReport.tsx`
  - `frontend/src/components/report/ScoreCard.tsx`
  - `frontend/src/components/report/MetricsRadar.tsx`
  - `frontend/src/components/report/TranscriptViewer.tsx`
  - `frontend/src/components/report/FeedbackForm.tsx`
- **Dependencies:** `recharts`, `prismjs` / `shiki`.
- **Previous Milestones:** Milestone 4.1.
- **Expected Outcome:**
  - Candidate can review their complete scorecard, inspect submitted code, read transcript logs, and submit feedback.
- **Testing Strategy:**
  - Responsive layout testing across desktop and mobile viewports.
  - Polling verification test confirming seamless transition from `status: "writing"` to `status: "ready"`.

---

## Phase 5: Monetization, Community & Gamification

### Milestone 5.1: Razorpay Payment Subsystem
- **Features:**
  - Plans catalog endpoint (`GET /api/v1/plans`) in Express.
  - Order creation endpoint (`POST /api/v1/orders/checkout`) generating Razorpay orders with amounts in paise.
  - Cryptographic HMAC-SHA256 signature verification in Express (`POST /api/v1/orders/verify` and webhooks).
  - Razorpay checkout modal integration in React + Vite.
- **Files & Folders:**
  - `backend/src/controllers/billing.controller.ts`, `webhook.controller.ts`
  - `backend/src/services/billing.service.ts`
  - `frontend/src/pages/Plans.tsx`
  - `frontend/src/components/billing/PlanCard.tsx`
  - `frontend/src/components/billing/PaymentStatusModal.tsx`
- **Dependencies:** `razorpay` (Node.js SDK), `crypto`.
- **Previous Milestones:** Milestone 1.2.
- **Expected Outcome:**
  - Candidate can select a plan, pay via Razorpay modal, and receive interview credits upon signature verification.
  - Invalid payment signatures are rejected immediately with HTTP 400.
- **Testing Strategy:**
  - HMAC-SHA256 signature unit tests validating valid vs tampered payloads.
  - Webhook delivery simulation verifying idempotency on duplicate events.

---

### Milestone 5.2: Gamification, Ranks & Seasonal Leaderboard
- **Features:**
  - Rank tier calculation service: Soldier (0 pts) $\rightarrow$ Knight (200 pts) $\rightarrow$ Captain (500 pts) $\rightarrow$ General (1,000 pts) $\rightarrow$ Conqueror (2,000 pts).
  - Score-to-points delta algorithm adjusting candidate rating after each interview.
  - Leaderboard aggregation compiling seasonal Top 10 rankings (`GET /api/v1/leaderboard`).
  - Privacy enforcement: omitting candidates with `showOnLeaderboard: false`.
  - Public student profile page (`/student/:id`).
- **Files & Folders:**
  - `backend/src/services/gamification.service.ts`
  - `backend/src/controllers/leaderboard.controller.ts`
  - `frontend/src/pages/Leaderboard.tsx`
  - `frontend/src/pages/StudentProfile.tsx`
  - `frontend/src/components/gamification/RankSigil.tsx`
  - `frontend/src/components/gamification/ProgressBar.tsx`
- **Dependencies:** Lucide icons, SVG gradient assets.
- **Previous Milestones:** Milestones 4.2 and 5.1.
- **Expected Outcome:**
  - Finishing an interview recalculates points and triggers promotional rank cheers when a tier boundary is crossed.
  - Leaderboard accurately sorts by Rank tier first, then points second.
- **Testing Strategy:**
  - Unit tests for rank boundary transitions and points delta edge cases.
  - Integration tests verifying privacy exclusion logic on leaderboard queries.

---

## Phase 6: Operations, Hardening & Production Deployment

### Milestone 6.1: Admin Console & Grievance Manager
- **Features:**
  - Admin student lookup endpoint (`GET /api/v1/admin/users?q=...`) searching by email, name, or phone.
  - Candidate management: account blocking/unblocking, manual credit overrides with audit notes.
  - Grievance resolution interface: reviewing student issue submissions, adding staff notes, and triggering automated refunds.
  - Active live interview session monitor.
- **Files & Folders:**
  - `backend/src/controllers/admin.controller.ts`
  - `backend/src/services/admin.service.ts`
  - `frontend/src/pages/Admin.tsx`
  - `frontend/src/components/admin/StudentSearch.tsx`
  - `frontend/src/components/admin/GrievanceResolver.tsx`
- **Dependencies:** Role-based access control middleware (`requireAdmin`).
- **Previous Milestones:** Milestones 1.2 and 5.1.
- **Expected Outcome:**
  - Non-admin users are rejected with HTTP 403 Forbidden.
  - Admins can search candidates, grant credits with audit logs, and refund sessions seamlessly.
- **Testing Strategy:**
  - Security penetration tests validating authorization gates on all `/api/v1/admin/*` routes.

---

### Milestone 6.2: Caddy Edge Reverse Proxy, Hardening & Playwright E2E
- **Features:**
  - Caddyfile configuration for automatic Let's Encrypt TLS, HTTP/3, and gzip/brotli compression.
  - Content Security Policy (CSP), Permissions Policy, and security response headers.
  - Structured JSON logging with Pino / Winston, Prometheus metrics endpoint.
  - End-to-end Playwright test suite verifying candidate journey from landing page to post-interview report.
- **Files & Folders:**
  - `infra/caddy/Caddyfile`
  - `e2e/playwright/tests/candidate_journey.spec.ts`
  - `README.md`
- **Dependencies:** Caddy v2, `@playwright/test`.
- **Previous Milestones:** All previous milestones (1.1 through 6.1).
- **Expected Outcome:**
  - Production deployment passing all security audits, OWASP Top 10 checks, and automated E2E regressions.
- **Testing Strategy:**
  - Full headless browser Playwright scenarios simulating voice interaction, code typing, test running, and report viewing.

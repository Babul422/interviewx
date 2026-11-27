# Clean-Room Repository Architecture & Directory Structure

> **Technology Stack:** React + Vite (Frontend), Node.js + Express + TypeScript (Backend), MongoDB + Mongoose (Database), LiveKit + WebRTC (Realtime Audio), Razorpay (Billing).  
> **Repository Model:** Clean Monorepo with Explicit Service Boundaries  
> **Status:** Implementation Planning (Zero Code Phase)

---

## 1. Monorepo Root Directory Layout

```
├── .env.example                     # Unified environment template with secret placeholders
├── .gitignore                       # Git exclusion rules
├── Makefile                         # Unified developer commands (dev, test, build, lint)
├── docker-compose.yml               # Local development stack (Mongo, Redis, LiveKit, Sandbox)
├── docker-compose.prod.yml          # Production container orchestration
├── README.md                        # Project overview and quickstart instructions
│
├── frontend/                        # React + Vite + TypeScript Client Web Application
├── backend/                         # Node.js + Express + TypeScript REST API Server
├── agent/                           # LiveKit AI Voice Agent (Python Streaming Worker)
├── sandbox/                         # Isolated Code Execution Runner (Judge0 / Piston)
├── infra/                           # Edge Proxy (Caddy), Telemetry & Deployment Configs
└── e2e/                             # Playwright End-to-End System Integration Tests
```

---

## 2. Service-by-Service Directory Breakdown

### 2.1. `frontend/` (React + Vite + TypeScript + Tailwind CSS)

```
frontend/
├── package.json                     # NPM dependencies and scripts
├── tsconfig.json                    # TypeScript compiler configuration
├── vite.config.ts                   # Vite build configuration, aliases, and dev proxy
├── tailwind.config.js               # Dark luxury color tokens, gradients, and font families
├── index.html                       # Single-page application entry point HTML
│
├── public/                          # Static public web assets
│   ├── assets/                      # Rank badges (webp coins/shields), persona portraits
│   ├── favicon.ico
│   ├── icon.svg
│   └── site.webmanifest
│
└── src/
    ├── main.tsx                     # React root mount (StrictMode, QueryClientProvider, Router)
    ├── App.tsx                      # Top-level routing layout & ThemeProvider
    │
    ├── routes/                      # React Router v6/v7 Route Definitions
    │   ├── index.tsx                # AppRouter with protected & public route guards
    │   └── paths.ts                 # Type-safe route path constants
    │
    ├── pages/                       # Full-Page View Components
    │   ├── Landing.tsx              # Marketing landing page (Personas, FAQ, CTA)
    │   ├── Login.tsx                # Google Sign-In & Authentication view
    │   ├── Dashboard.tsx            # Candidate home dashboard, rank card & recent sessions
    │   ├── InterviewSetup.tsx       # 3-step wizard (Company, Round, Track, Mic check)
    │   ├── InterviewRoom.tsx        # Fullscreen interactive call stage (WebRTC call + CodeMirror)
    │   ├── Plans.tsx                # Pricing plans, credit packs & Razorpay checkout
    │   ├── Leaderboard.tsx          # Seasonal competitive leaderboard
    │   ├── Profile.tsx              # Candidate profile, skills radar & resume uploader
    │   ├── StudentProfile.tsx       # Public candidate profile view
    │   ├── SessionReport.tsx        # Post-interview evaluation scorecard & transcript
    │   ├── Help.tsx                 # Support center & grievance reporting form
    │   └── Admin.tsx                # Restricted admin & ops console
    │
    ├── components/                  # Reusable Modular UI Components
    │   ├── ui/                      # Base primitives (Button, Modal, Dropdown, Tabs)
    │   ├── layout/                  # AppShell, NavigationBar, Footer, ThemeToggle
    │   ├── interview/               # MicCheckModal, WaitlistOverlay, InterviewStage
    │   ├── editor/                  # CodeEditor (CodeMirror 6), TestRunnerPanel, SubmissionModal
    │   ├── media/                   # InterviewerTile, AudioWaveformVisualizer
    │   ├── report/                  # ScoreCard, MetricsRadar, TranscriptViewer
    │   └── gamification/            # RankSigil, ProgressBar, CheerToast
    │
    ├── hooks/                       # Custom React Hooks
    │   ├── useCalibratedMic.ts      # Web Audio API ambient noise calibration & speech gate
    │   ├── useLiveKitRoom.ts        # WebRTC connection, room events, active speakers
    │   ├── useDataChannel.ts        # Typed DataChannel publish & subscribe
    │   ├── useCodeSync.ts           # Debounced (1200ms) code synchronization
    │   └── useThemeTransition.ts    # View Transitions API radial circular sweep
    │
    ├── services/                    # Client API Services (Axios / Fetch)
    │   ├── api.ts                   # Central Axios client with auth interceptors
    │   ├── auth.service.ts          # Login, logout, session check
    │   ├── session.service.ts       # Room reservation, waitlist, test runner
    │   └── billing.service.ts       # Plan catalog, Razorpay checkout launcher
    │
    ├── store/                       # Zustand Global State Stores
    │   ├── authStore.ts             # User identity, session tokens, permissions
    │   ├── themeStore.ts            # Active theme palette ('crimson' | 'ember' | 'violet' | 'charcoal')
    │   └── interviewStore.ts        # Active call phase, CodeMirror buffer, test results
    │
    └── types/                       # Shared Client TypeScript Type Declarations
        ├── api.d.ts
        ├── interview.d.ts
        └── user.d.ts
```

---

### 2.2. `backend/` (Node.js + Express + TypeScript + Mongoose)

```
backend/
├── package.json                     # NPM dependencies and scripts
├── tsconfig.json                    # TypeScript compiler options
├── Dockerfile                       # Production container build
│
└── src/
    ├── server.ts                    # HTTP server initialization & graceful shutdown
    ├── app.ts                       # Express application bootstrap & middleware registration
    │
    ├── config/                      # Environment & Database Configurations
    │   ├── env.ts                   # Zod validated environment variables
    │   ├── database.ts              # Mongoose connection with retry logic
    │   ├── redis.ts                 # ioredis client connection pool
    │   └── livekit.ts               # LiveKit Server SDK initialization
    │
    ├── models/                      # Mongoose Models & Schemas
    │   ├── User.ts                  # User schema & rank indexes
    │   ├── Profile.ts               # Candidate profile, skills, and resume metadata
    │   ├── Problem.ts               # Problem statements & embedded test cases
    │   ├── InterviewSession.ts      # Live interview session record
    │   ├── CodeRun.ts               # Sandbox execution audit trail
    │   ├── SessionReport.ts         # Post-interview evaluation scorecard & transcript
    │   ├── Plan.ts                  # Billing plans & passes
    │   ├── Order.ts                 # Razorpay order transactions
    │   ├── Grievance.ts             # Support tickets & refunds
    │   └── LeaderboardSnapshot.ts   # Seasonal leaderboard pre-computed rankings
    │
    ├── schemas/                     # Zod Validation Schemas
    │   ├── auth.schema.ts           # Google ID token, phone OTP validation
    │   ├── profile.schema.ts        # Profile update validation
    │   ├── session.schema.ts        # Session start, test run parameters
    │   └── billing.schema.ts        # Order creation & signature validation
    │
    ├── routes/                      # Express Route Declarations
    │   ├── auth.routes.ts           # /api/v1/auth/*
    │   ├── profile.routes.ts        # /api/v1/profile/*
    │   ├── catalog.routes.ts        # /api/v1/catalog
    │   ├── session.routes.ts        # /api/v1/sessions/*
    │   ├── room.routes.ts           # /api/v1/rooms/*
    │   ├── judge.routes.ts          # /api/v1/run-tests
    │   ├── billing.routes.ts        # /api/v1/plans, /api/v1/orders/*
    │   ├── webhook.routes.ts        # /api/v1/webhooks/razorpay
    │   ├── leaderboard.routes.ts    # /api/v1/leaderboard
    │   ├── grievance.routes.ts      # /api/v1/grievances
    │   ├── admin.routes.ts          # /api/v1/admin/*
    │   └── internal.routes.ts       # /api/v1/internal/* (Secured with preshared secret)
    │
    ├── controllers/                 # Express Request Handlers
    │   ├── auth.controller.ts
    │   ├── profile.controller.ts
    │   ├── session.controller.ts
    │   ├── judge.controller.ts
    │   ├── billing.controller.ts
    │   ├── leaderboard.controller.ts
    │   └── admin.controller.ts
    │
    ├── services/                    # Business Logic Services
    │   ├── auth.service.ts          # Google token verification, JWT cookie issuance
    │   ├── profile.service.ts       # Resume extraction, S3 storage
    │   ├── livekit.service.ts       # Room allocation, token minting
    │   ├── queue.service.ts         # Room waitlist management (Redis Sorted Sets)
    │   ├── sandbox.service.ts       # Isolated code runner proxy
    │   ├── evaluation.service.ts    # LLM evaluation rubric invocation
    │   ├── billing.service.ts       # Razorpay order creation & HMAC verification
    │   └── gamification.service.ts  # Points calculation, rank promotions
    │
    ├── middlewares/                 # Express Custom Middlewares
    │   ├── auth.middleware.ts       # authenticateToken, requireAdmin
    │   ├── validate.middleware.ts   # Zod request validation
    │   ├── rateLimit.middleware.ts  # Redis sliding-window limiter
    │   ├── upload.middleware.ts     # Multer 2MB resume upload filter
    │   └── error.middleware.ts      # Centralized error formatter (RFC 7807)
    │
    └── workers/                     # Asynchronous Queue Workers (BullMQ)
        ├── evaluation.worker.ts     # Asynchronous post-interview LLM grading
        └── cleanup.worker.ts        # Sweeps stale waitlist reservations
```

---

### 2.3. `agent/` (Dedicated Python LiveKit Voice Agent Microservice)

```
agent/
├── pyproject.toml                   # Agent dependencies (livekit-agents, deepgram, anthropic, cartesia)
├── Dockerfile                       # Python agent container build
│
├── config.py                        # LiveKit URL, credentials, API keys
├── main.py                          # Worker entry point (livekit-agents CLI loop)
│
├── prompts/                         # System Prompts & Persona Knowledge
│   ├── base_interviewer.py          # Base interviewer instructions, phase progression
│   └── personas.py                  # Profiles for Arjun, Tanya, Samarth, Riddhi, Vivan, Shreya
│
├── handlers/                        # Event & DataChannel Handlers
│   ├── voice_pipeline.py            # STT -> Silero VAD -> LLM -> TTS pipeline
│   ├── datachannel_handler.py       # Publishes & receives 'interview.*' packets
│   └── code_observer.py             # Parses candidate code updates & test run outcomes
│
└── tests/                           # Agent loopback unit tests
    └── test_agent_pipeline.py
```

---

### 2.4. `sandbox/` (Isolated Code Execution Microservice)

```
sandbox/
├── docker-compose.sandbox.yml       # Standalone Judge0 / Piston deployment
├── cgroups.conf                     # Linux cgroups v2 resource quotas (CPU, RAM)
├── seccomp_profile.json             # Restricted syscall whitelist
└── test_runners/                    # Language test harnesses
    ├── python_runner.py
    ├── cpp_runner.sh
    ├── java_runner.sh
    └── node_runner.js
```

---

### 2.5. `infra/` (Deployment & Edge Infrastructure)

```
infra/
├── caddy/
│   └── Caddyfile                    # Reverse proxy, SSL, HTTP/3, and CSP policy
├── livekit/
│   └── livekit.yaml                 # LiveKit server production configuration
└── monitoring/
    ├── prometheus.yml               # Metrics scraping config
    └── grafana_dashboards/          # Voice latency, test execution, active rooms
```

---

## 3. Communication Protocols Across Service Boundaries

```mermaid
flowchart LR
    Browser["React + Vite Client"] -->|HTTPS REST| Caddy["Caddy Proxy"]
    Browser -->|WebRTC Audio & DataChannel| LiveKit["Dedicated LiveKit SFU"]
    
    Caddy -->|HTTP Proxy| Express["Node.js + Express API"]
    
    Express -->|Mongoose TCP| Mongo[("MongoDB 7")]
    Express -->|ioredis TCP| Redis[("Redis 7")]
    Express -->|Internal REST| Sandbox["Isolated Sandbox API"]
    Express -->|Enqueue Job| BullMQ["BullMQ Worker"]
    
    LiveKit <-->|WebRTC Engine| Agent["Python Voice Agent"]
    Agent -->|Internal REST with Secret| Express
    Agent -->|External WSS| Deepgram["Deepgram STT"]
    Agent -->|External HTTPS| LLM["Anthropic Claude 3.5"]
    Agent -->|External WSS| Cartesia["Cartesia TTS"]
    
    BullMQ -->|S3 Upload| S3Storage[("S3 / MinIO")]
    BullMQ -->|Mongoose| Mongo
```

### Protocol Standards:
1. **Client $\leftrightarrow$ Express Backend:** HTTPS JSON with signed HTTP-only cookies (`session_token`).
2. **Client $\leftrightarrow$ LiveKit SFU:** WebRTC over UDP (fallback to TURN/TCP 443) with SRTP media encryption.
3. **Client $\leftrightarrow$ Voice Agent:** WebRTC DataChannels over reliable SCTP (`interview.phase`, `interview.code`, `interview.run`, `interview.submit`).
4. **Express Backend $\leftrightarrow$ Sandbox Microservice:** Internal HTTP over private Docker bridge network (`sandbox:2000`). **Zero external network access for sandboxed runs.**
5. **Python Voice Agent $\leftrightarrow$ Express Backend:** Internal REST endpoints (`/api/v1/internal/*`) authenticated via a preshared `X-Internal-Secret` token.

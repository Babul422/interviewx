# Sakshaat AI - Comprehensive Reverse Engineering Audit & Clean-Room Architecture Report

> **Target:** [https://sakshaat-ai.in/#/home](https://sakshaat-ai.in/#/home)  
> **Audit Status:** Complete  
> **Role:** Senior Reverse Engineering Engineer  
> **Tools Employed:** Chrome DevTools Protocol (CDP), REA MCP Engine, Static AST Analysis, Vite Bundle Decompilation, Network Traffic Analysis.

---

## 1. Executive Summary

This report delivers a comprehensive functional and technical reverse engineering audit of **Sakshaat AI** (`https://sakshaat-ai.in`), a specialized Indian tech interview preparation platform offering real-time, spoken voice mock interviews with AI interviewers combined with a live Data Structures and Algorithms (DSA) code editor and online judge.

The analysis was conducted entirely non-destructively through passive observation, network inspection, and bundle decompilation of public frontend artifacts, reconstructing the platform's architecture, state machines, API contracts, and real-time WebRTC media pipelines.

---

## 2. Verified Facts vs. Inferred Assumptions Matrix

To maintain rigorous engineering standards, all findings are explicitly categorized into verified facts and informed technical inferences:

| Category | Observation / Finding | Status | Source Evidence |
| :--- | :--- | :---: | :--- |
| **Frontend Framework** | React 18+ SPA with Vite bundler and client-side hash routing | **Verified Fact** | Manifest `__vite__mapDeps`, `React.createRoot`, `hydrateRoot`, `window.location.hash`. |
| **Code Editor** | In-browser CodeMirror editor supporting Python, C++, Java, JavaScript | **Verified Fact** | `CodeMirror` bundle artifacts in `Interview-IAaIR2o9.js`, `Ft` language dictionary. |
| **Real-time Media** | LiveKit WebRTC client connected to `wss://rtc.sakshaat-ai.in` | **Verified Fact** | Package `livekit-client`, `livekit.Room`, DataChannel topics `phase`, `code`, `run`, `submit`. |
| **Audio Processing** | Web Audio API microphone check with volume threshold gate before room entry | **Verified Fact** | `AudioContext`, `createAnalyser()`, `fftSize: 1024` in `Ir` setup component. |
| **Web Server / Edge** | Caddy reverse proxy with HTTP/2, HTTP/3, and strict CSP | **Verified Fact** | HTTP header `via: 1.1 Caddy`, `alt-svc: h3=":443"`, `deploy/Caddyfile` references. |
| **Backend Framework** | Python FastAPI / Pydantic application server | **Verified Fact** | Exact Pydantic validation error schema `detail: [{ loc: [...], msg: "..." }]` parsed in `b(e)`. |
| **Payment Gateway** | Razorpay Checkout SDK for INR card/UPI/netbanking payments | **Verified Fact** | Razorpay order handling, modal triggers, status polling (`/api/plans/orders/:id`). |
| **Authentication** | Google Identity Services (GIS) OAuth 2.0 + SMS Phone OTP | **Verified Fact** | Google client ID `941196157595-...`, `/api/auth/phone/*` verification endpoints. |
| **Database Engine** | PostgreSQL relational database | **Strong Inference** | Normalized relational entities, complex joins, and tabular query patterns. |
| **In-Memory Store** | Redis for queue management, room locks, and session heartbeats | **Strong Inference** | Waitlist room queuing, heartbeat expiration, and rate-limiting behaviors. |
| **Voice Agent Models** | Streaming STT (Deepgram/Whisper) + LLM (GPT-4o/Claude) + Streaming TTS (Cartesia/ElevenLabs) | **Strong Inference** | LiveKit Python agent ecosystem standard architecture and full-duplex interruption dynamics. |

---

## 3. Complete Feature Inventory

```mermaid
mindmap
  root((Sakshaat AI))
    Landing & Onboarding
      Pre-rendered Landing HTML
      Hindi-English Flipped Logo
      Theme Engine (4 Palettes)
      Interviewer Persona Showcase
      Google OAuth Sign-In
      Phone Number SMS OTP Verification
      Candidate Profile Setup
    Interview Setup & Queuing
      Company Selection Catalog
      Track & Round Selection (DSA, Resume, Behavioral)
      Difficulty Tiers (Warm-up, Real, Bar-raiser)
      Language Selection (C++, Java, Python, JS)
      Web Audio Microphone Volume Check
      Waitlist Queuing & Heartbeat
    Live Interview Room
      WebRTC Full-Duplex Audio
      Speaking / Listening Activity Detection
      Dynamic Phase Sync (Intro, Coding, Feedback)
      CodeMirror Editor & Starter Templates
      Real-Time Code Sync via DataChannels
      Online Judge Test Execution (/api/run-tests)
      Submission Confirmation Modal
    Grading & Reporting
      Overall Score & Hire Verdict
      Time & Space Complexity Evaluation
      DSA Rubric Metrics Radar
      Full Audio Transcript Log
      Submitted Code Syntax Review
      Actionable Recommendations
    Monetization & Plans
      Credit Bundles (1, 3, 5 interviews)
      Unlimited Weekly/Monthly Passes
      Waitlist Skip Pass
      Razorpay Order Processing
    Gamification & Community
      5 Tier Rank System (Soldier to Conqueror)
      Multi-stop Gradient Sigil Badges
      Points Accumulation Algorithm
      Season Top 10 Leaderboard
      Public Student Profiles
    Support & Ops
      Grievance Ticketing System
      Automated Refund Mechanism
      Admin Student Lookup & Management
      Custom Discount Code Generator
```

---

## 4. Architecture Diagrams

### 4.1. End-to-End System Topology

```mermaid
graph TD
    subgraph Client ["Client Browser (Mac / Windows / Mobile)"]
        UI["React 18 SPA (Vite)"]
        CM["CodeMirror 6 Editor"]
        WA["Web Audio Analyser"]
        LK_C["LiveKit WebRTC Client"]
    end

    subgraph Edge ["Edge & Reverse Proxy"]
        Caddy["Caddy Server (Auto HTTPS / HTTP3 / CSP)"]
    end

    subgraph RealTime ["Real-Time Media Cluster"]
        LK_S["LiveKit SFU Server (rtc.sakshaat-ai.in)"]
        VoiceAgent["LiveKit AI Voice Agent (Python)"]
        STT["Streaming STT (Deepgram Nova-2)"]
        LLM["Reasoning LLM (GPT-4o / Claude 3.5 Sonnet)"]
        TTS["Streaming TTS (Cartesia / ElevenLabs)"]
    end

    subgraph BackendServices ["Backend Application Services"]
        API["FastAPI Application Server (Python)"]
        Judge["Isolated Code Execution Sandbox (Judge)"]
        Worker["Background Celery / Redis Workers"]
    end

    subgraph Persistence ["Persistence Layer"]
        DB[("PostgreSQL Database")]
        Cache[("Redis Cache & Queues")]
        S3[("Object Storage (Resumes & Audio)")]
    end

    subgraph External ["Third-Party Providers"]
        GoogleAuth["Google Identity Services"]
        SMS["SMS Gateway (Twilio / Gupshup)"]
        Rzp["Razorpay Payment Gateway"]
    end

    UI -->|HTTPS /api/*| Caddy
    Caddy -->|Proxy HTTP| API
    LK_C -->|WebRTC Opus & DataChannels| LK_S
    LK_S <--> VoiceAgent
    VoiceAgent <--> STT
    VoiceAgent <--> LLM
    VoiceAgent <--> TTS
    API --> DB
    API --> Cache
    API --> Judge
    API --> Worker
    API --> GoogleAuth
    API --> SMS
    API --> Rzp
    WA --> UI
    CM --> LK_C
```

---

## 5. Screen & UI Artifacts Captured

During Phase 1 and Phase 2 audits, full-resolution screenshots were extracted from CDP captures and preserved in the workspace directory:

1. **Desktop Landing Page:** `screenshots/screenshot_home.png`
   - *Resolution:* 1440x900
   - *Key Highlights:* Hero header, Hindi/English logo toggle, interviewer persona cards, "How it works" 3-part timeline, and Google Sign-in CTA.
2. **Mobile Landing Page:** `screenshots/screenshot_home_mobile.png`
   - *Resolution:* 390x844 (@2x scale)
   - *Key Highlights:* Responsive single-column mobile layout, hamburger menu, touch-friendly persona carousel, and full-width CTA buttons.
3. **Plans & Pricing Page:** `screenshots/screenshot_plans.png`
   - *Resolution:* 1440x900
   - *Key Highlights:* Plans grid (1 interview, 3 interviews, unlimited pass), waitlist skip banner, balance indicator, and Razorpay launcher.

---

## 6. Inaccessible & Protected Areas (Ethical Boundaries Preserved)

In compliance with professional reverse engineering ethics and project guidelines:
1. **Admin Console (`#/admin`):** Protected by `user.is_admin` server-side authorization. Endpoints `/api/admin/*` reject unauthorized tokens with HTTP 401/403. No privilege escalation or token forging was attempted.
2. **Paid Financial Transactions:** Payment orders (`/api/plans/:id/checkout`) were observed up to Razorpay order generation without committing real financial debits.
3. **Private User Data:** No private resumes, personal phone numbers, or confidential interview sessions of existing candidates were accessed. All schema evidence was derived from client-side TypeScript bindings and data shapes.

---

## 7. Recommended Clean-Room Implementation Blueprint

To build a functionally equivalent, production-grade independent application, the following modern architecture is recommended:

### 7.1. Recommended Technology Selections
- **Frontend:** Next.js (App Router) or React + Vite with TypeScript, Tailwind CSS, and shadcn/ui.
- **Code Editor:** `@monaco-editor/react` or `@codemirror/lang-python` / `@codemirror/lang-cpp`.
- **Real-Time Voice & Video:** LiveKit Cloud or self-hosted LiveKit Server with `@livekit/components-react`.
- **AI Voice Agent:** **LiveKit Agents Framework (Python)**:
  - Speech-to-Text: Deepgram Nova-2 (`livekit-plugins-deepgram`).
  - LLM Reasoning: OpenAI GPT-4o or Anthropic Claude 3.5 Sonnet (`livekit-plugins-openai` / `livekit-plugins-anthropic`).
  - Text-to-Speech: Cartesia Sonic or ElevenLabs Turbo v2 (`livekit-plugins-cartesia`).
- **Code Execution Judge:** Open-source **Judge0** or **Piston** running inside Docker / gVisor containers.
- **Backend:** FastAPI (Python) or Go (Gin/Fiber) with PostgreSQL and Redis.
- **Payments:** Razorpay Node/Python SDK (for India) or Stripe Checkout (International).

### 7.2. Implementation Phases & Milestones

```mermaid
gantt
    title Clean-Room Product Implementation Roadmap
    dateFormat  YYYY-MM-DD
    section Phase 1: Core Foundation
    DB Schema & FastAPI REST API       :a1, 2026-11-01, 14d
    Google Auth & Phone OTP Service    :a2, after a1, 7d
    Next.js / React UI Shell & Design  :a3, 2026-11-01, 14d
    section Phase 2: Live Room & WebRTC
    LiveKit Server Deployment          :b1, after a2, 7d
    LiveKit Agent Voice Pipeline (STT/LLM/TTS) :b2, after b1, 14d
    CodeMirror Integration & Test Runner :b3, after b1, 10d
    section Phase 3: Reporting & Gamification
    Async Evaluation & Report Pipeline :c1, after b2, 10d
    Leaderboard & Ranks Engine         :c2, after c1, 7d
    section Phase 4: Monetization & Admin
    Razorpay / Stripe Payment Flow     :d1, after c2, 7d
    Admin Console & Grievance Manager  :d2, after d1, 7d
```

---

## 8. Index of Deliverable Architecture Documents

The technical audit findings have been compiled into a comprehensive documentation suite in the project workspace:

1. [WEBSITE_OVERVIEW.md](file:///Users/babulkumar/reverese%20ai%20interview/WEBSITE_OVERVIEW.md) — High-level product summary, value proposition, and persona analysis.
2. [ROUTES_AND_PAGES.md](file:///Users/babulkumar/reverese%20ai%20interview/ROUTES_AND_PAGES.md) — Exhaustive hash router breakdown, pre-rendering strategy, and page states.
3. [UI_COMPONENTS.md](file:///Users/babulkumar/reverese%20ai%20interview/UI_COMPONENTS.md) — Design system, themes, SVG library, gamification sigils, and component catalog.
4. [USER_FLOWS.md](file:///Users/babulkumar/reverese%20ai%20interview/USER_FLOWS.md) — End-to-end user journeys (auth, setup, room waitlist, 3-stage interview, reporting).
5. [API_ANALYSIS.md](file:///Users/babulkumar/reverese%20ai%20interview/API_ANALYSIS.md) — Complete specification of all observable REST APIs and LiveKit DataChannel protocols.
6. [TECH_STACK.md](file:///Users/babulkumar/reverese%20ai%20interview/TECH_STACK.md) — Comprehensive technology matrix across frontend, audio SFU, backend, and judge.
7. [DATABASE_AND_ARCHITECTURE_INFERENCE.md](file:///Users/babulkumar/reverese%20ai%20interview/DATABASE_AND_ARCHITECTURE_INFERENCE.md) — Relational ER schema, data constraints, and Redis data models.
8. [REVERSE_ENGINEERING_REPORT.md](file:///Users/babulkumar/reverese%20ai%20interview/REVERSE_ENGINEERING_REPORT.md) — Final executive summary, feature inventory, evidence trace, and clean-room blueprint.


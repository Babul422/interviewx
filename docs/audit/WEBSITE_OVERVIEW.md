# Sakshaat AI - System Overview & Functional Audit

> **Target:** [https://sakshaat-ai.in/#/home](https://sakshaat-ai.in/#/home)  
> **Audit Date:** October 31, 2026  
> **Auditor Role:** Senior Reverse Engineering Engineer  
> **Evidence Sources:** Headless Chrome CDP scenarios, REA MCP static bundle analysis, extracted JavaScript bundles (`main-DXqir-zT.js`, `App-8riB4Pst.js`, `Interview-IAaIR2o9.js`, `client-BPd0qcmm.js`), DOM captures, and live network signatures.

---

## 1. Executive Summary

**Sakshaat AI** (stylized as **साक्षात् AI** with brand tag *"Face your interview before it's real"*) is an AI-powered technical mock interview platform tailored for software engineering candidates, campus placement students, and technical job seekers in India. 

Unlike traditional text-based AI chatbots or asynchronous questionnaire forms, Sakshaat AI provides a **real-time, out-loud spoken voice interview coupled with a synchronized live DSA coding editor and automated code execution judge**. The user speaks into their microphone, listens to a realistic voice interviewer persona, writes code in an online IDE (CodeMirror), runs test cases against an automated backend judge, and receives a comprehensive multi-page diagnostic scorecard upon completion.

---

## 2. Product Positioning & Value Proposition

- **Spoken AI Interviewers with Realistic Personas:** The platform offers distinct AI personas mapped to realistic difficulty tiers:
  - **Arjun & Tanya** (*Warm-up / Easy*): Friendly, patient, hint-tolerant, ideal for beginners.
  - **Samarth & Riddhi** (*Real company round / Medium*): Cross-examines algorithmic choices, probes trade-offs, expects concrete explanations without guessing.
  - **Vivan & Shreya** (*Bar-raiser / Hard*): Strict top-tier bar (FAANG/Tier-1), demands optimal asymptotic complexity before code is written, probes unhandled edge cases.
- **Three-Part Realistic Interview Structure:** Every interview round follows a structured 3-phase journey:
  1. *Introduction & Background*: Audio conversation about candidate experience, problem framing, and approach discussion.
  2. *Live Coding*: Dynamic reveal of the coding problem statement, starter code in C++, Java, Python, or JavaScript, real-time typing sync, and test case execution.
  3. *Feedback & Wrap-up*: The AI interviewer verbally reviews the candidate's performance, trade-offs, and highlights immediate impressions before the written dossier is generated.
- **Automated Diagnostic Written Report:** A detailed post-interview dossier evaluating overall score, algorithmic correctness, time/space complexity, communication clarity, transcript log, code review, and targeted improvement suggestions.
- **Gamified Rank Progression:** A seasonal progression system consisting of 5 ranks: **Soldier** (0 pts) $\rightarrow$ **Knight** (200 pts) $\rightarrow$ **Captain** (500 pts) $\rightarrow$ **General** (1000 pts) $\rightarrow$ **Conqueror** (2000 pts), complete with rank sigil badges, points, and a public competitive leaderboard.
- **Commercial & Monetization Model:**
  - First interview free (with waitlist queuing).
  - "Skip the wait" instant pass purchase.
  - Credit bundles (per-interview pricing) and unlimited time-window passes (weekly/monthly).
  - Razorpay checkout integration with automated payment verification polling.

---

## 3. High-Level System Architecture

```mermaid
graph TD
    Client["Client Browser (React 18 SPA)"] -->|HTTPS / Static Assets| Caddy["Caddy Reverse Proxy"]
    Caddy -->|API Proxy (/api/*)| FastAPI["FastAPI Backend (Python)"]
    Client -->|WebRTC Voice & Audio| LiveKit["LiveKit SFU (wss://rtc.sakshaat-ai.in)"]
    LiveKit -->|Audio Streams & DataChannel| VoiceAgent["LiveKit AI Voice Agent (LLM + STT + TTS)"]
    FastAPI -->|DB Operations| Postgres[("PostgreSQL Database")]
    FastAPI -->|Session Tokens / Queue / Cache| Redis[("Redis Cache & Queue")]
    FastAPI -->|Code Test Execution| Judge["Code Execution Sandbox (Judge)"]
    FastAPI -->|Payment Verification| Razorpay["Razorpay API"]
    VoiceAgent -->|Run Results & Code Sync| FastAPI
```

---

## 4. Primary Functional Domains

| Domain | Key Capabilities | Observable Artifacts |
| :--- | :--- | :--- |
| **Landing & Discovery** | Pre-rendered SSR/SSG HTML with search indexing, feature breakdown, persona cards, theme selector, Hindi/English logo toggle | `index.html`, `signed-in.js`, `main-CJRb5iuU.css` |
| **Authentication & Profile** | Google Sign-In (FedCM / OAuth 2.0), Phone OTP verification (`/api/auth/phone/*`), Resume upload (PDF/DOCX/TXT up to 2MB) | `main-DXqir-zT.js`, `/api/profile/*` |
| **Interview Orchestration** | Setup wizard (Company, Track, Language, Difficulty, Mic check), Room waitlist queue, LiveKit session initiation | `App-8riB4Pst.js`, `/api/session/start`, `/api/rooms/*` |
| **Live Interview Room** | Full-duplex WebRTC audio streaming, LiveKit DataChannel synchronization (`phase`, `code`, `run`, `submit`, `closing`), CodeMirror editor, Test runner | `Interview-IAaIR2o9.js`, `/api/run-tests` |
| **Report & Assessment** | Async evaluation pipeline, score generation, transcript parsing, code diffing, rating submission | `/api/session/:id/report`, `/api/session/:id/feedback` |
| **Monetization & Plans** | Plan catalog, Razorpay order generation, transaction polling, waitlist skip discounts | `/api/plans/*`, `/api/orders/*` |
| **Community & Competition**| Top 10 seasonal leaderboard, anonymous privacy toggle, public student profiles | `/api/leaderboard`, `/api/students/*` |
| **Support & Grievances** | Interview-linked issue ticketing, resolution notes, automated refund triggers | `/api/grievances`, `support@sakshaat-ai.in` |
| **Admin & Operations** | User lookup, credit grants, account blocking, custom discount generation, grievances console | `#/admin`, `/api/admin/*`, `/OperationsDashboard/` |

---

## 5. Reverse Engineering Methodology & Evidence Ledger

The audit was executed adhering strictly to passive, non-intrusive reverse engineering principles:
1. **CDP Passive Capture:** Chrome DevTools Protocol headless scenario capture of DOM trees, accessibility trees, storage entries, and console logs.
2. **Network Traffic Inspection:** Capture of all outgoing HTTP/2 requests, response headers (revealing server software Caddy, CSP directives, permissions policies), and external origins (`accounts.google.com`, `rtc.sakshaat-ai.in`, `fonts.gstatic.com`).
3. **Vite Bundle Extraction & Decompilation:** Extraction of production bundles via REA MCP tools and local beautification. Full analysis of `App-8riB4Pst.js` (10,383 formatted lines) and `Interview-IAaIR2o9.js` (1.33 MB), pinpointing React router definitions, state machines, API wrappers, and LiveKit event listeners.
4. **No Destructive Actions:** No user accounts were spoofed, no real financial transactions were submitted, and no access control mechanisms were bypassed.


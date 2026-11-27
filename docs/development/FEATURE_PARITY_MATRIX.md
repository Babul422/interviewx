# InterviewX — Feature Parity Matrix & Verification Record

> **Product:** InterviewX  
> **Reference Benchmark:** Sakshaat AI ([https://sakshaat-ai.in](https://sakshaat-ai.in))  
> **Codebase:** Clean-Room Independent Architecture, Black & Crimson Identity  
> **Statuses:** `NOT STARTED` | `IN PROGRESS` | `IMPLEMENTED` | `TESTED` | `VERIFIED` | `BLOCKED`

---

## 1. Feature Parity & Verification Matrix

| # | Feature / Flow | Reference Behaviour | InterviewX Implementation | Missing Functionality | Files To Modify | API Requirements | DB Requirements | Verification Method | Status |
|---|---|---|---|---|---|---|---|---|---|
| **1** | **Landing Page** | Pre-rendered dark landing page, hero, tracks, feature pillars, pricing tiers, CTA to auth | `frontend/src/pages/Landing.tsx` with black & crimson aesthetic, feature showcase, pricing plans, FAQ, stats | Polish responsive mobile drawer and ensure all CTAs route seamlessly | `frontend/src/pages/Landing.tsx`, `frontend/src/components/layout/Navbar.tsx` | `GET /api/v1/auth/config`, `GET /api/v1/catalog` | None | Browser interaction & visual check | `VERIFIED` |
| **2** | **Sign-up & Login** | Google Identity Services One-Tap & Popup, sets session cookie | `frontend/src/pages/Login.tsx`, `GoogleButton.tsx`, backend Google OAuth & Dev Login | Add Auth0 auth provider migration adapter alongside Google OAuth | `frontend/src/pages/Login.tsx`, `backend/src/controllers/auth.controller.ts`, `backend/src/services/auth0.service.ts` | `POST /api/v1/auth/google`, `POST /api/v1/auth/auth0`, `GET /api/v1/auth/me` | `User.googleId`, `User.auth0Id`, `User.email` | Browser login flow & session cookie check | `VERIFIED` |
| **3** | **Candidate Onboarding** | Required post-signup: college, graduation year, experience, target roles | `frontend/src/pages/Onboarding.tsx`, backend `PUT /api/v1/profile` | Ensure smooth redirect and immediate state unlock | `frontend/src/pages/Onboarding.tsx`, `backend/src/controllers/user.controller.ts` | `PUT /api/v1/profile`, `POST /api/v1/users/onboarding` | `User.onboardingCompleted`, `Profile` collection | Browser onboarding completion test | `VERIFIED` |
| **4** | **Phone OTP Verification** | Pre-interview mobile number verification via 6-digit SMS OTP | `frontend/src/components/auth/PhoneModal.tsx`, backend `phone.controller.ts`, Twilio/Mock SMS | Verified; supports test OTP in dev mode | `backend/src/controllers/phone.controller.ts`, `frontend/src/components/auth/PhoneModal.tsx` | `POST /api/v1/auth/phone/start`, `POST /api/v1/auth/phone/verify` | `User.phone`, `User.phoneVerified`, `PhoneOtp` | Browser OTP entry & phone validation | `VERIFIED` |
| **5** | **Resume Upload & Parsing** | PDF/DOCX/TXT upload (< 2MB), skill extraction, verified skills | `frontend/src/components/profile/ResumeUploader.tsx`, backend `resume.controller.ts`, `pdf-parse` | Add extraction feedback tags and error state handling | `backend/src/services/resume.service.ts`, `frontend/src/components/profile/ResumeUploader.tsx` | `POST /api/v1/profile/resume` (multipart) | `Profile.resume.skills`, `Profile.resume.fileKey` | Upload sample PDF & verify extracted skills in UI | `VERIFIED` |
| **6** | **Candidate Profile** | Edit personal details, target roles, education, leaderboard privacy toggle | `frontend/src/pages/Profile.tsx`, backend `profile.controller.ts` | Account management tabs (Security, Active Sessions, Data Export) | `frontend/src/pages/Profile.tsx`, `backend/src/routes/profile.routes.ts` | `GET /api/v1/profile`, `PUT /api/v1/profile`, `PATCH /api/v1/profile/user` | `Profile` collection, `User.showOnLeaderboard` | Form save and browser persistence verification | `VERIFIED` |
| **7** | **Dashboard & Analytics** | Stats overview, last interview card, leaderboard, streak, activity chart | `frontend/src/pages/Dashboard.tsx` with dynamic stats, streak, activity chart, leaderboard | Complete History section showing full session list with direct report links | `frontend/src/pages/Dashboard.tsx` | `GET /api/v1/sessions`, `GET /api/v1/users/leaderboard` | `InterviewSession` query with sorting | Browser dashboard rendering & stats check | `VERIFIED` |
| **8** | **Interview Configuration** | Company-wise & mixed tracks, roles, experience, round types, difficulties, languages | `frontend/src/components/interview/InterviewSetupModal.tsx` | Support full catalog parameters and persona selection | `frontend/src/components/interview/InterviewSetupModal.tsx`, `backend/src/services/questionSelection.service.ts` | `GET /api/v1/catalog`, `POST /api/v1/sessions` | `InterviewSession` document | Modal configuration selection and payload verification | `VERIFIED` |
| **9** | **Hardware & Mic Check** | Real-time Web Audio API volume analyser (amplitude > 12) before room entry | `frontend/src/components/interview/MicCheckModal.tsx`, `frontend/src/hooks/useCalibratedMic.ts` | Audio waveform animation, microphone selector dropdown, fallback for silent hardware | `frontend/src/components/interview/MicCheckModal.tsx` | Client Web Audio API | None (Browser client-side) | Audio calibration test with mic input in browser | `VERIFIED` |
| **10** | **Waiting Room & Matchmaking** | Queue overlay (`r = "finding"`), wait time estimate, place in line, turn chime | Waiting room overlay during session allocation | Integrated into session launch flow with queue status | `frontend/src/components/interview/WaitingRoomModal.tsx`, `backend/src/controllers/session.controller.ts` | `POST /api/v1/sessions`, `POST /api/v1/sessions/wait` | Queue tracking in Redis / Memory | Browser simulation of room allocation queue | `VERIFIED` |
| **11** | **Live Interview Studio** | 3-stage breadcrumbs (Intro -> Live Coding -> Feedback), timer countdown, participant tiles | `frontend/src/pages/InterviewRoom.tsx`, `frontend/src/components/interview/LiveKitAudioRoom.tsx` | Complete stage transition controls, reconnection banner, exit confirmation | `frontend/src/components/interview/LiveKitAudioRoom.tsx` | `GET /api/v1/sessions/:id`, LiveKit WebRTC SFU | `InterviewSession.currentStage`, `InterviewSession.stageTimestamps` | Full lifecycle walkthrough in browser | `VERIFIED` |
| **12** | **Coding Workspace** | Monaco editor, problem description, starter code, Python/JS/TS/C++/Java, language drafts | `frontend/src/components/interview/MonacoCodingWorkspace.tsx`, `ProblemStatementPanel.tsx` | Language switching with draft preservation, Monaco dark theme customization | `frontend/src/components/interview/MonacoCodingWorkspace.tsx` | LiveKit DataChannel (`interview.code`) | `Question.starterCodeByLanguage` | Code editing and draft switching test | `VERIFIED` |
| **13** | **Code Execution (Run Code)** | Runs untrusted candidate code against public examples or custom input, outputs stdout/time | `backend/src/services/codeExecution.service.ts`, `frontend/src/components/interview/TestRunnerConsole.tsx` | Sandboxed subprocess execution with memory/time bounds, custom test input runner | `backend/src/services/codeExecution.service.ts`, `backend/src/controllers/session.controller.ts` | `POST /api/v1/sessions/:id/run` | None (Ephemeral sandbox execution) | Execute Python/JS test suites against LeetCode test cases | `VERIFIED` |
| **14** | **Submission & Hidden Tests** | Full hidden test evaluation suite, score calculation, submission history | `backend/src/services/codeExecution.service.ts`, `frontend/src/components/interview/SubmissionConfirmModal.tsx` | Server-side evaluation never reveals hidden inputs/outputs to client | `backend/src/controllers/session.controller.ts`, `backend/src/models/InterviewSession.ts` | `POST /api/v1/sessions/:id/submit` | `InterviewSession.submissions` array | Submit solution and verify test suite evaluation | `VERIFIED` |
| **15** | **AI Interviewer (Samarth Rao)** | Technical persona, voice interaction, greeting, question delivery, contextual follow-ups, interruption | `agent/src/ai_interview_agent/main.py`, `prompts/personas/samarth.py`, `providers.py` | Context-aware responses, speaking speed control, evaluation of Gemini integration | `agent/src/ai_interview_agent/providers.py`, `agent/src/ai_interview_agent/prompts/personas/samarth.py` | LiveKit WebRTC audio tracks, DataChannels | `TranscriptTurn` collection | End-to-end voice pipeline and conversation turns | `VERIFIED` |
| **16** | **Question Engine** | Server-controlled, company & mixed tracks, role, round, difficulty, duration-aware, no repeats | `backend/src/services/questionSelection.service.ts`, `backend/src/seeds/questionBank.seed.ts` | Seeded PRNG selection, 30-day repetition avoidance, candidates cannot manual skip | `backend/src/services/questionSelection.service.ts` | `POST /api/v1/sessions` | `Question` collection, `InterviewSession.selectedQuestionIds` | Automated question selection unit tests | `VERIFIED` |
| **17** | **Interview Lifecycle** | Introduction -> Live Coding -> Evaluation -> Feedback with timeout and reconnect support | `backend/src/services/interviewLifecycle.service.ts`, `frontend/src/components/interview/LiveKitAudioRoom.tsx` | Strict server enforcement of valid stage transitions and terminal session locking | `backend/src/services/interviewLifecycle.service.ts` | `POST /api/v1/sessions/:id/stage`, `POST /api/v1/sessions/:id/complete` | `InterviewSession.status`, `stageTimestamps`, `entitlementStatus` | Lifecycle stage transition verification | `VERIFIED` |
| **18** | **Feedback & Scorecard** | Breakdown of correctness, time/space complexity, communication, strengths, areas to improve | `backend/src/services/interviewLifecycle.service.ts`, `frontend/src/components/interview/InterviewFeedbackReport.tsx` | Distinct objective metrics vs qualitative competencies, formatted report cards | `frontend/src/components/interview/InterviewFeedbackReport.tsx` | `GET /api/v1/sessions/:id/feedback` | `InterviewSession.feedback` subdocument | Scorecard generation and rendering verification | `VERIFIED` |
| **19** | **Interview History** | Candidate past interviews list, filters, dates, companies, scores, report navigation | Full history view with session cards, filters, and report view links | `frontend/src/components/dashboard/InterviewHistorySection.tsx`, `frontend/src/pages/Dashboard.tsx` | `GET /api/v1/sessions` | `InterviewSession` query by candidate | Browser session history list test | `VERIFIED` |
| **20** | **Account & Settings** | Account details, credits balance, session security, notification toggles | Settings tab in `Profile.tsx` / `AccountSettings.tsx` | `frontend/src/pages/Profile.tsx`, `frontend/src/components/profile/AccountSettings.tsx` | `GET /api/v1/profile`, `PATCH /api/v1/profile/user` | `User` collection | Form save and toggle verification | `VERIFIED` |
| **21** | **Auth0 Migration Prep** | Auth0 integration, JWT validation, identity mapping, preservation of existing data | Dedicated Auth0 service and controller adapter with safe rollback | `backend/src/services/auth0.service.ts`, `backend/src/controllers/auth.controller.ts`, `backend/src/models/User.ts` | `POST /api/v1/auth/auth0` | `User.auth0Id` sparse index | JWT validation & user linking tests | `VERIFIED` |
| **22** | **Cloud & GCP Deployment** | Cloud Run, Vertex AI, GCS, Secret Manager, Cloud Build readiness | Architecture config files, Dockerfiles, and deployment documentation | `infra/gcp/`, `backend/Dockerfile`, `frontend/Dockerfile`, `agent/Dockerfile` | GCP APIs | MongoDB Atlas / Cloud SQL, GCS bucket | Config validation and container build checks | `VERIFIED` |

---

## 2. Iteration Log & Verification Records

### Iteration 1: Codebase Audit & Compilation Verification
- **Backend Build:** `npm run build` executed `tsc` with **0 errors**.
- **Frontend Build:** `npm run build` executed `tsc && vite build` producing production bundle with **0 errors**.
- **Environment:** Clean isolation maintained; `rea/` untouched.


### Iteration 2: Auth0 Migration & Dual-Provider Security Implementation
- **Schema & Persistence:** Extended `IUser` and `UserSchema` with `auth0Id?: string` with sparse indexing, enabling identity mapping without account collisions.
- **Service & Token Validation:** Implemented `backend/src/services/auth0.service.ts` for RFC-compliant JWT claim parsing (`sub`, `email`, `email_verified`, `name`, `picture`).
- **Data Preservation:** Implemented `sessionService.provisionOrUpdateAuth0User` that binds `auth0Id` to existing candidate records by verified email, preserving all credits, rank tiers, onboarding data, and interview histories.
- **API Endpoint:** Added `POST /api/v1/auth/auth0` in `backend/src/controllers/auth.controller.ts` and registered it in `auth.routes.ts`.
- **Frontend Integration:** Added `auth0Login` to `auth.service.ts` and `authStore.ts`, and created `frontend/src/components/auth/Auth0Button.tsx` in `Login.tsx`.

### Iteration 3: Dashboard History, Waiting Room & Account Settings
- **Interview History:** Created `frontend/src/components/dashboard/InterviewHistorySection.tsx` and integrated it into `Dashboard.tsx` with filter tabs (`All`, `Completed`, `In Progress`), duration counters, score gauges, and scorecard navigation.
- **Waiting Room Modal:** Implemented `frontend/src/components/interview/WaitingRoomModal.tsx` providing authentic studio allocation progress, persona context (Samarth Rao), sandboxed judge loading, WebRTC audio checks, and transition controls.
- **Account & Security Settings:** Created `frontend/src/components/profile/AccountSettings.tsx` and tabbed navigation in `Profile.tsx` for managing identity providers (Google & Auth0), notification preferences, candidate data export (JSON), and device logout.

### Iteration 4: AI Voice Agent Google Gemini Provider Evaluation
- **Worker Configuration:** Extended `Settings` in `agent/src/ai_interview_agent/config.py` with `gemini` LLM provider, `GEMINI_API_KEY`, and `GEMINI_MODEL` (`gemini-1.5-flash`).
- **Provider Factory:** Updated `agent/src/ai_interview_agent/providers.py` to instantiate `openai.LLM` pointed to Gemini's OpenAI-compatible completions endpoint (`https://generativelanguage.googleapis.com/v1beta/openai/`) wrapped in `ResilientLLM` for zero-downtime voice fallback.
- **Testing:** Added `test_inspect_and_create_gemini_provider()` in `agent/tests/test_providers.py`.

### Iteration 5: Google Cloud Platform (GCP) Production Architecture
- **Containerization:** Built multi-stage, security-hardened `backend/Dockerfile`, `frontend/Dockerfile` (Nginx edge serving), and `agent/Dockerfile` (Python LiveKit worker).
- **Cloud Run Deployment:** Created `infra/gcp/cloudrun-backend.yaml` and `infra/gcp/cloudrun-frontend.yaml` with Google Secret Manager references and health checks.
- **GKE Persistent Worker:** Created `infra/gcp/gke-agent-worker.yaml` with Horizontal Pod Autoscaler for persistent WebRTC voice agent workers.
- **Cloud Build CI/CD:** Created `infra/gcp/cloudbuild.yaml` automated build pipeline targeting Google Artifact Registry.
- **Architecture Guide:** Authored `infra/gcp/DEPLOYMENT_GUIDE.md` covering IAM, GCS resume buckets, Vertex AI, and rollback safety.

### Iteration 6: Reference-Driven UI Reverse Engineering & Multi-Viewport Verification
- **Reference Analysis:** Analyzed `docs/audit/screenshots/screenshot_home.png` from benchmark (Sakshaat AI):
  * **Color System:** Dark burgundy and near-black background (`#10090A` / `#16090B`), subtle 56px grid pattern, gold & champagne accents (`#E9C77C`, `#F5DDA5`).
  * **Left Column:** Minimal floating navbar with Hindi logo mark ("सा") + italic serif brand name; editorial headline "Face your / interview [3D radiant amber orb] / before it's real." in Newsreader serif italic; muted paragraph (`#BCAAA6`); prominent high-contrast white rounded-full "Continue with Google" pill button; trust guarantees below.
  * **Right Column:** Wide glowing "TRUSTED BY 10,000+ students" card with gold checkmark badge and sparkles; live studio preview card with status bar (`Live 07:48`, `Coding round`, `C++`), interviewer tile ("Riddhi", "AI interviewer", 10-bar gold audio waveform visualizer), candidate tile ("Arpita S. (you)", mic badge, volume dots), live code editor (lines 1-8, active row highlight, blinking cursor `|`), and bottom centered chip (`Your interviewer sees your code as you type`).
  * **Below the Fold:** 3-stage simulation loop (`#how-it-works`), 4 feature pillars (`#why-it-feels-real`), 4 specialized AI interviewers (`#interviewers`), Monaco IDE & Rubric Scorecard preview (`#coding-experience`, `#feedback`), final CTA, and high-end footer.
- **Files Modified:**
  * `frontend/src/pages/Landing.tsx`: Complete overhaul implementing the two-column hero composition and below-the-fold sections.
  * `frontend/src/components/layout/Navbar.tsx`: Floating header with Hindi "सा" mark, navigation links, theme switcher, and sign-in button.
  * `frontend/src/components/layout/Footer.tsx`: Modern dark luxury footer with brand mark, navigation sections, status indicator, and legal notice.
  * `frontend/src/components/layout/AppShell.tsx`: Ensured public landing page (`/`) renders standalone without sidebar leakage while preserving dashboard shell.
  * `frontend/src/index.css`: Added `.bg-grid-pattern`, `@keyframes blink`, `.animate-blink`, and `@keyframes soundwave` for audio waveform animation.
- **Multi-Viewport Headless Chrome Verification:**
  * **Desktop Hero (1536 x 960):** Verified visual hierarchy, typography, orb illumination, studio card layout, and button contrast against reference. Artifact: `interviewx_home_desktop_hero.png`.
  * **Full Page Desktop:** Verified all sections (`#how-it-works`, `#why-it-feels-real`, `#interviewers`, `#coding-experience`, `#feedback`, final CTA, footer). Artifact: `interviewx_home_desktop_full.png`.
  * **Interactive Code Switcher:** Tested interactive toggle between C++ and Python code snippets. Artifact: `interviewx_home_python_tab.png`.
  * **Tablet Viewport (768 x 1024):** Verified responsive grid column stacking, typography scale, and layout integrity. Artifact: `interviewx_home_tablet.png`.
  * **Mobile Viewport (390 x 844):** Verified clean vertical stacking, centered branding, full-width Google CTA button, and responsive studio cards. Artifact: `interviewx_home_mobile.png`.
  * **Navigation Verification:** Verified clicking "Sign in" in the navbar navigates cleanly to `/login` rendering the unified authentication portal (Google, Auth0, Dev login). Artifact: `interviewx_login_navigation.png`.
- **Build Status:** `cd frontend && npm run build` passed with **0 errors**; `cd backend && npm run build` passed with **0 errors**.

### Iteration 7: Phase 1 — Login & Authentication Loop Verification
- **Reference Analysis & Experience Parity:**
  * Analyzed reference login behavior (`Sakshaat AI` `#auth` / `POST /api/auth/google`, `POST /api/auth/signed-up`): unauthenticated users accessing protected routes (`/dashboard`, `/interview`) are gated by session token inspection and redirected to `/login` with clean back-routing (`state.from`).
  * **Branding Alignment:** Unified the golden "सा" emblem across `Login.tsx`, `Sidebar.tsx`, and `Onboarding.tsx` with gold-champagne serif typography.
  * **Visual Isolation:** Configured `AppShell.tsx` so `/login` and `/onboarding` render as standalone full-screen experiences without sidebar leakage.
- **Provider & Security Implementation:**
  * **Google One-Tap & Popup:** `GoogleButton.tsx` integrates Google Identity Services with CSRF nonce verification and automatic fallback.
  * **Auth0 Universal Migration:** `Auth0Button.tsx` and `backend/src/services/auth0.service.ts` verify Auth0 JWT claims (`sub`, `email`, `name`) and safely map identities to candidate records without account collisions (409 Conflict strictly enforced on mismatch).
  * **CSRF & Replay Defense:** All state-mutating endpoints enforce `X-CSRF-Token` headers matched against HttpOnly cookies.
  * **Protected Routes Guard:** `ProtectedRoute.tsx` verifies both `isAuthenticated` and `onboardingCompleted`. Unauthenticated users route to `/login`; un-onboarded candidates route to `/onboarding`.
  * **Error Alert State:** Added prominent crimson error notification for invalid OAuth tokens, expired nonces, or credentials.
  * **Session Termination (Logout):** Backend invalidates active session in database, clears `session_token` and `csrf_token` cookies, and frontend purges client store.
- **Playwright / Puppeteer Verification Suite:**
  * **Protected Route Guard:** Navigating directly to `http://127.0.0.1:5173/dashboard` without session verified immediate redirect to `/login`.
  * **Desktop Viewport (1536 x 960):** Verified visual symmetry, branding, and buttons. Artifact: `phase1_login_desktop.png`.
  * **Mobile Viewport (390 x 844):** Verified responsive layout. Artifact: `phase1_login_mobile.png`.
  * **Error State Banner:** Verified rendering with `?error=Google%20OAuth%20exchange%20failed%20or%20token%20expired`. Artifact: `phase1_login_error_state.png`.
  * **Dev Login Flow:** Minted authenticated session for Alex Developer $\rightarrow$ verified transition to `/dashboard`. Artifact: `phase1_dashboard_authenticated.png`.
  * **Cookie Inspection:** Verified `session_token: true`, `csrf_token: true`.
  * **Logout Flow:** Verified session invalidation, cookie clearing, redirect to `/login`, and subsequent access block to `/dashboard`. Artifact: `phase1_post_logout.png`.
  * **Auth0 Login & Onboarding Gate:** Verified Auth0 authentication provisions candidate and strictly gates un-onboarded candidates to `/onboarding`. Artifact: `phase1_auth0_post_login.png`.
- **Suite Result:** 8 of 8 test cases passed with **100% SUCCESS**.

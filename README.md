# InterviewX

**InterviewX** is a full-stack, real-time AI mock interview and live coding evaluation platform built with React, Node.js/Express, MongoDB, LiveKit WebRTC, and a Python voice agent microservice.

---

## Project Overview

InterviewX simulates realistic technical interviews with an AI interviewer over real-time WebRTC audio alongside an interactive Monaco coding workspace. Candidates authenticate, complete onboarding and profile setup (including resume parsing), calibrate their microphone, enter a live interview studio with stage transitions, write and run code against test cases, and receive structured feedback scorecards.

---

## Key Features

### Implemented Features

- **Authentication & Security**
  - Google OAuth 2.0 Authorization Code flow and Google One-Tap ID token verification (`POST /api/v1/auth/google`)
  - Auth0 JWT verification adapter (`POST /api/v1/auth/auth0`) with identity mapping
  - Server-managed sessions in MongoDB (SHA-256 hashed session tokens, `HttpOnly` / `SameSite=Lax` cookies, TTL expiration)
  - Timing-safe `X-CSRF-Token` validation on state-mutating requests
  - Phone OTP verification flow (`/api/v1/auth/phone/start`, `/api/v1/auth/phone/verify`)
- **Candidate Onboarding, Profile & Dashboard**
  - Required onboarding flow (college, graduation year, experience, target roles)
  - PDF resume upload and skill extraction (`POST /api/v1/profile/resume` with `pdf-parse`)
  - Candidate profile & account settings management, including leaderboard visibility toggle
  - Dashboard with interview statistics, activity overview, leaderboard, and interview history
- **Real-Time Interview Studio & Coding Workspace**
  - Configurable interview setup (tracks, roles, difficulty, round type, language) and waiting room flow
  - Calibrated Web Audio API microphone check (`useCalibratedMic`)
  - LiveKit WebRTC audio room integration (`livekit-client`, `@livekit/components-react`, `livekit-server-sdk`)
  - Monaco Editor (`@monaco-editor/react`) supporting multiple languages with starter code and draft preservation
  - Code execution (`POST /api/v1/sessions/:id/run`) and hidden test submission (`POST /api/v1/sessions/:id/submit`)
  - Server-controlled interview lifecycle stages (Introduction -> Live Coding -> Evaluation -> Feedback) and structured scorecard rendering
- **AI Voice Agent Microservice (`agent/`)**
  - Python `livekit-agents` worker with configurable STT (`deepgram`, `openai`, `mock`), LLM (`anthropic`, `openai`, `gemini`, `mock`), TTS (`cartesia`, `elevenlabs`, `openai`, `mock`), and VAD (`silero`, `mock`)
  - Authenticated internal S2S communication with the Express backend (`X-Internal-Secret`)
- **Container & Cloud Deployment Configs**
  - Local `docker-compose.yml` for MongoDB 7 and LiveKit Server (`v1.8.3`)
  - Multi-stage Dockerfiles for `frontend`, `backend`, and `agent`
  - GCP Cloud Run, GKE, and Cloud Build manifests in `infra/gcp/`

### Planned / Roadmap Features

The following items are documented in `docs/blueprint/DEVELOPMENT_ROADMAP.md`, `sandbox/README.md`, and `infra/README.md` as future/roadmap components and are not yet implemented as standalone services:

- **Dedicated Containerized Code Sandbox (`sandbox/`)**: Ephemeral Docker/Piston/Judge0 sandbox with Linux cgroups v2 and seccomp syscall filtering (currently `sandbox/` only contains a specification `README.md`, while code execution is handled by `backend/src/services/codeExecution.service.ts`).
- **Caddy Edge Reverse Proxy (`infra/`)**: Production HTTP/3 TLS reverse proxy and Prometheus metrics stack.
- **Razorpay Billing Subsystem**: Order creation and HMAC-SHA256 webhook verification for paid plans.

---

## Technology Stack

- **Frontend:** React 18, Vite 6, TypeScript, Tailwind CSS, Zustand, React Router v7, Monaco Editor, LiveKit Client SDK
- **Backend:** Node.js (>= 20), Express 4, TypeScript, Mongoose 8, Zod, Google Auth Library, LiveKit Server SDK, Multer, `pdf-parse`, Vitest
- **Database:** MongoDB 7
- **Real-Time Media:** LiveKit Server (`v1.8.3`) over WebRTC
- **Voice Agent:** Python 3.11–3.12, `livekit-agents`, `pydantic-settings`, `aiohttp`, `pytest`
- **Infrastructure:** Docker, Docker Compose, GCP Cloud Run / GKE / Cloud Build manifests

---

## Architecture Overview

```text
+-------------------+        REST + Cookies         +------------------------+
|  Frontend Client  | <---------------------------> |   Express REST API     |
|  (React + Vite)   |        (CSRF Protected)       |   (Node + TypeScript)  |
+-------------------+                               +------------------------+
         |                                               |              |
         | WebRTC Audio & DataChannel                    | Mongoose     | S2S (X-Internal-Secret)
         v                                               v              v
+-------------------+                               +----------+  +------------------+
|  LiveKit Server   | <========== WebRTC =========> | MongoDB  |  |  Python Voice    |
|  (SFU v1.8.3)     |                               |   (v7)   |  |  Agent Worker    |
+-------------------+                               +----------+  +------------------+
```

---

## Prerequisites

- **Node.js** `>= 20.0.0` and **npm**
- **Python** `>= 3.11, < 3.13` (and `uv` or `pip` for `agent/`)
- **Docker** and **Docker Compose** (for local MongoDB and LiveKit Server)

---

## Local Setup Instructions

### 1. Start Local Infrastructure (MongoDB & LiveKit)

From the repository root:

```bash
docker compose up -d
```

This starts:
- MongoDB 7 on `localhost:27017`
- LiveKit Server (`v1.8.3`) on `localhost:7880` (HTTP/WS) and `7881`/`7882` (RTC)

### 2. Configure Environment Variables

Copy the example templates and fill in your local values (never commit real `.env` files):

```bash
cp .env.example .env
cp backend/.env.example backend/.env
cp agent/.env.example agent/.env
```

### 3. Install & Run Backend

```bash
cd backend
npm install
npm run dev
```

The backend API runs on `http://localhost:5000` (or the `PORT` configured in `backend/.env`).

### 4. Install & Run Frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend dev server runs on `http://localhost:5173`.

### 5. Install & Run Python Voice Agent (Optional for Live Voice)

```bash
cd agent
python -m venv .venv
source .venv/bin/activate
pip install -e ".[test]"
python -m ai_interview_agent.main dev
```

---

## Environment Variables

All secrets must be kept in local `.env` files (excluded by `.gitignore`). Use placeholder values when configuring templates.

### Backend (`backend/.env`)

| Variable | Description | Example / Placeholder |
| :--- | :--- | :--- |
| `NODE_ENV` | Runtime environment (`development`, `test`, `production`) | `development` |
| `PORT` | Express server port | `5000` |
| `HOST` | Express bind host | `0.0.0.0` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017/ai_interview_platform` |
| `CORS_ORIGIN` | Allowed frontend origin | `http://localhost:5173` |
| `FRONTEND_URL` | Frontend base URL for OAuth redirects | `http://localhost:5173` |
| `COOKIE_SECRET` | Cookie signing secret (min 16 chars; 32+ recommended) | `your-cookie-secret-at-least-32-chars` |
| `INTERNAL_SERVICE_SECRET` | Shared secret for backend-to-agent S2S auth | `your-internal-service-secret` |
| `GOOGLE_CLIENT_ID` | Google OAuth 2.0 Client ID | `your-google-client-id.apps.googleusercontent.com` |
| `GOOGLE_CLIENT_SECRET` | Google OAuth 2.0 Client Secret | `your-google-client-secret` |
| `GOOGLE_REDIRECT_URI` | Google OAuth callback URL | `http://localhost:5000/api/v1/auth/google/callback` |
| `AUTH0_DOMAIN` | Optional Auth0 tenant domain | `your-tenant.us.auth0.com` |
| `AUTH0_CLIENT_ID` | Optional Auth0 Client ID | `your-auth0-client-id` |
| `AUTH0_CLIENT_SECRET` | Optional Auth0 Client Secret | `your-auth0-client-secret` |
| `AUTH0_AUDIENCE` | Optional Auth0 API audience | `https://api.example.com` |
| `OTP_SECRET` | Secret for phone OTP hashing (min 16 chars) | `your-otp-secret-at-least-32-chars` |
| `UPLOAD_DIR` | Directory for uploaded resumes | `uploads/resumes` |
| `LIVEKIT_URL` | LiveKit server URL | `http://localhost:7880` |
| `LIVEKIT_API_KEY` | LiveKit API key | `your-livekit-api-key` |
| `LIVEKIT_API_SECRET` | LiveKit API secret (min 32 chars) | `your-livekit-api-secret-at-least-32-chars` |
| `LIVEKIT_WEBHOOK_URL` | Backend webhook URL for LiveKit events | `http://localhost:5000/api/v1/webhooks/livekit` |

### Voice Agent (`agent/.env`)

| Variable | Description | Example / Placeholder |
| :--- | :--- | :--- |
| `LIVEKIT_URL` | LiveKit server URL | `http://localhost:7880` |
| `LIVEKIT_API_KEY` | LiveKit API key | `your-livekit-api-key` |
| `LIVEKIT_API_SECRET` | LiveKit API secret | `your-livekit-api-secret-at-least-32-chars` |
| `AGENT_NAME` | Registered LiveKit agent name | `interview-agent` |
| `BACKEND_INTERNAL_URL` | Backend internal S2S API base URL | `http://localhost:5000/api/v1/internal` |
| `INTERNAL_SERVICE_SECRET` | Shared S2S secret matching backend | `your-internal-service-secret` |
| `STT_PROVIDER` | Speech-to-text provider (`deepgram`, `openai`, `mock`) | `deepgram` |
| `DEEPGRAM_API_KEY` | Deepgram API key | `your-deepgram-api-key` |
| `LLM_PROVIDER` | LLM provider (`anthropic`, `openai`, `gemini`, `mock`) | `anthropic` |
| `ANTHROPIC_API_KEY` | Anthropic API key | `your-anthropic-api-key` |
| `OPENAI_API_KEY` | OpenAI API key | `your-openai-api-key` |
| `GEMINI_API_KEY` | Google Gemini API key | `your-gemini-api-key` |
| `GEMINI_MODEL` | Gemini model name | `gemini-1.5-flash` |
| `TTS_PROVIDER` | Text-to-speech provider (`cartesia`, `elevenlabs`, `openai`, `mock`) | `cartesia` |
| `CARTESIA_API_KEY` | Cartesia API key | `your-cartesia-api-key` |
| `ELEVENLABS_API_KEY` | ElevenLabs API key | `your-elevenlabs-api-key` |
| `VAD_PROVIDER` | Voice activity detection (`silero`, `mock`) | `silero` |

---

## Development Commands

### Root (`Makefile` & Docker)

- `make docker-up` — Start local MongoDB container
- `make docker-down` — Stop Docker Compose containers
- `make install` — Install backend dependencies
- `make dev` — Start backend dev server
- `make test` — Run backend Vitest suite
- `make build` — Compile backend TypeScript

### Backend (`backend/`)

- `npm run dev` — Start Express server with `tsx watch`
- `npm run build` — Compile TypeScript (`tsc`)
- `npm test` — Run Vitest unit & integration tests
- `npm run test:coverage` — Run tests with coverage

### Frontend (`frontend/`)

- `npm run dev` — Start Vite dev server
- `npm run typecheck` — Run TypeScript type check (`tsc --noEmit`)
- `npm run build` — Type check and build production bundle (`tsc && vite build`)
- `npm run preview` — Preview production Vite build

### Voice Agent (`agent/`)

- `pytest` — Run agent unit tests (`agent/tests/`)

---

## Project Structure

```text
ai-interview-platform/
├── .env.example              # Root environment template
├── .gitignore                # Git exclusions (secrets, build outputs, caches, uploads)
├── Makefile                  # Developer workflow shortcuts
├── docker-compose.yml        # Local MongoDB 7 & LiveKit Server v1.8.3
├── README.md                 # Project documentation
├── agent/                    # Python LiveKit voice agent worker & pytest suite
│   ├── src/ai_interview_agent/
│   ├── tests/
│   ├── Dockerfile
│   └── pyproject.toml
├── backend/                  # Node.js + Express + TypeScript REST API & Vitest suite
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middlewares/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── schemas/
│   │   ├── seeds/
│   │   └── services/
│   ├── tests/
│   ├── Dockerfile
│   └── package.json
├── frontend/                 # React + Vite + TypeScript client application
│   ├── public/assets/
│   ├── src/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── routes/
│   │   ├── services/
│   │   └── store/
│   ├── Dockerfile
│   └── package.json
├── infra/                    # LiveKit config & GCP Cloud Run / GKE / Cloud Build manifests
├── sandbox/                  # Code execution sandbox specification (roadmap)
└── docs/                     # Architecture blueprints, audit notes & feature parity matrix
```

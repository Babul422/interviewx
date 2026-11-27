# InterviewX — Google Cloud Platform (GCP) Production Architecture & Deployment Guide

## 1. Architectural Overview

InterviewX is architected as a hybrid resilient platform on Google Cloud Platform:
- **Web Frontend (SPA):** Google Cloud Run (Containerized Nginx with HTTP/2 and asset edge caching).
- **REST Backend Engine:** Google Cloud Run (Autoscaling from 1 to 20 instances with fast startup boost).
- **Persistent Voice Agent (WebRTC Worker):** Google Kubernetes Engine (GKE Autopilot) or persistent Cloud Run with CPU always allocated, maintaining continuous WebRTC subscriptions to LiveKit SFU.
- **AI Interviewer Intelligence:** Hybrid multi-provider orchestration evaluating Google Vertex AI (Gemini 1.5/2.0 Flash) alongside Anthropic Claude 3.5 Sonnet and OpenAI GPT-4o with zero-downtime resilient fallback.
- **Resume Document Storage:** Google Cloud Storage (GCS) with bucket object versioning, encryption, and signed URLs.
- **Secrets & Configuration:** Google Cloud Secret Manager (automatic mounting into Cloud Run and GKE).
- **CI/CD Automation:** Google Cloud Build + Google Artifact Registry.
- **Observability:** Google Cloud Logging & Google Cloud Monitoring (RFC 7807 problem tracing via `X-Request-Id`).

---

## 2. GCP Services Evaluation Matrix

| GCP Service | Role in InterviewX | Evaluation & Recommendation |
| :--- | :--- | :--- |
| **Cloud Run** | Backend REST API & Frontend SPA | **Recommended:** Fully managed, scale-to-zero during quiet hours, automatic TLS, container isolation. |
| **Google Cloud Storage (GCS)** | Candidate Resume Uploads & Reports | **Recommended:** Replace local `uploads/resumes` directory with private GCS bucket (`gs://interviewx-resumes`). |
| **Secret Manager** | Database credentials, LiveKit keys, AI provider tokens | **Recommended:** Replaces plaintext `.env` files in staging and production. |
| **Artifact Registry** | Container image repository | **Recommended:** Regional repository in `us-central1` hosting `backend`, `frontend`, and `agent` tags. |
| **Cloud Build** | CI/CD Build and push automation | **Recommended:** Triggered on Git tags or branch pushes via `infra/gcp/cloudbuild.yaml`. |
| **Vertex AI / Gemini API** | Real-time AI Interviewer dialogue | **Recommended:** Gemini 1.5/2.0 Flash provides sub-500ms reasoning turns with low token cost. |
| **GKE (Autopilot)** | LiveKit Voice Agent Workers | **Recommended:** Stateful long-lived WebRTC voice pipelines run reliably as standard Kubernetes Pods. |
| **Cloud Logging & Monitoring** | S2S telemetry & error alerting | **Recommended:** Centralized search by `sessionId`, `runId`, or candidate `userId`. |

---

## 3. Secret Manager Variables Setup

```bash
# 1. MongoDB Database Connection
gcloud secrets create interviewx-mongodb-uri --data-file=- <<< "mongodb+srv://..."

# 2. Cryptographic Secrets
gcloud secrets create interviewx-cookie-secret --data-file=- <<< "prod_cookie_secret_at_least_32_chars_long"
gcloud secrets create interviewx-internal-secret --data-file=- <<< "prod_internal_shared_secret_32_chars"

# 3. Google OAuth & Auth0 Credentials
gcloud secrets create interviewx-google-client-id --data-file=- <<< "YOUR_GOOGLE_CLIENT_ID"
gcloud secrets create interviewx-google-client-secret --data-file=- <<< "YOUR_GOOGLE_CLIENT_SECRET"
gcloud secrets create interviewx-auth0-domain --data-file=- <<< "interviewx.us.auth0.com"
gcloud secrets create interviewx-auth0-client-id --data-file=- <<< "YOUR_AUTH0_CLIENT_ID"

# 4. LiveKit WebRTC SFU Credentials
gcloud secrets create interviewx-livekit-url --data-file=- <<< "wss://rtc.interviewx.ai"
gcloud secrets create interviewx-livekit-api-key --data-file=- <<< "YOUR_LIVEKIT_KEY"
gcloud secrets create interviewx-livekit-api-secret --data-file=- <<< "YOUR_LIVEKIT_SECRET"

# 5. AI Providers & Speech Engines
gcloud secrets create interviewx-anthropic-api-key --data-file=- <<< "sk-ant-..."
gcloud secrets create interviewx-deepgram-api-key --data-file=- <<< "..."
gcloud secrets create interviewx-cartesia-api-key --data-file=- <<< "..."
gcloud secrets create interviewx-gemini-api-key --data-file=- <<< "..."
```

---

## 4. Deployment Execution Steps

### 1. Build and push container images
```bash
gcloud builds submit --config=infra/gcp/cloudbuild.yaml .
```

### 2. Deploy Cloud Run services
```bash
gcloud run services replace infra/gcp/cloudrun-backend.yaml
gcloud run services replace infra/gcp/cloudrun-frontend.yaml
```

### 3. Deploy GKE Voice Agent Worker
```bash
kubectl apply -f infra/gcp/gke-agent-worker.yaml
```

---

## 5. Auth0 Production Migration Plan

1. **Dual-Provider Coexistence (Current State):** Both Google Identity Services (One-Tap/OAuth) and Auth0 Universal Login authenticate against the same MongoDB candidate database by mapping to `User.auth0Id` and `User.googleId`.
2. **Identity Linking:** Existing candidates logging in with Auth0 using their existing verified email retain their full onboarding profile, resume, rank tier, credit balance, and past interview scorecards.
3. **Rollback Safety:** If Auth0 undergoes upstream degradation, Google Identity Services and offline dev login remain active without code changes.


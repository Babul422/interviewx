# Sakshaat AI - API Specification & Network Protocol Analysis

> **Target:** [https://sakshaat-ai.in](https://sakshaat-ai.in)  
> **Source Evidence:** Decompiled API bindings from `main-DXqir-zT.js` (lines 98–168), `App-8riB4Pst.js` (lines 18–145, 9840–10080), `Interview-IAaIR2o9.js` (lines 350–435), and captured HTTP/2 network frames.

---

## 1. API Architecture Overview

- **Protocol & Base URL:** HTTPS / HTTP/2 (`https://sakshaat-ai.in/api/...`)
- **Backend Framework Signature:** Python **FastAPI / Pydantic**
  - *Evidence:* Error extraction helper `b(e)` in `main-DXqir-zT.js` parses the exact Pydantic format:
    ```javascript
    if (typeof o.detail == "string") return o.detail;
    if (Array.isArray(o.detail) && o.detail[0]?.msg) {
      const { loc, msg } = o.detail[0];
      return `${String(loc[loc.length - 1] ?? "").replace(/_/g, " ")}: ${msg}`;
    }
    ```
- **Session Authentication:** Cookie-based session (`Cookie: iq_visitor=...; iq_session=...; SameSite=Lax; Secure; HttpOnly`).
- **Real-Time Media Server:** LiveKit SFU instance running at `wss://rtc.sakshaat-ai.in`.

---

## 2. Authentication & Authorization APIs

### 2.1. `GET /api/auth/config`
- **Description:** Fetches client configuration required for initial third-party authentication.
- **Auth Required:** No.
- **Response Structure (200 OK):**
  ```json
  {
    "google_client_id": "941196157595-tebtsav0cfs7j6d80v0s2dc1smgjppd1.apps.googleusercontent.com"
  }
  ```

---

### 2.2. `POST /api/auth/google`
- **Description:** Verifies Google Identity Services (GIS) ID token (JWT) and establishes candidate session.
- **Auth Required:** No.
- **Request Body:**
  ```json
  {
    "credential": "<Google_ID_Token_JWT>"
  }
  ```
- **Response Headers:** `Set-Cookie: iq_visitor=...; Secure; HttpOnly; SameSite=Lax`
- **Response Body (200 OK):**
  ```json
  {
    "id": "usr_9a8f21c4",
    "email": "candidate@example.com",
    "name": "Vivek Sharma",
    "given_name": "Vivek",
    "picture": "https://lh3.googleusercontent.com/a/...",
    "signed_up": false,
    "phone": null,
    "phone_ready": false,
    "rank": "Soldier",
    "points": 0,
    "credits": 0,
    "free": "available",
    "unlimited_until": null,
    "first_interview": true,
    "is_admin": false
  }
  ```
- **Error Codes:**
  - `400 Bad Request`: Invalid or expired Google token.
  - `429 Too Many Requests`: Rate limited (`Retry-After` header inspected).

---

### 2.3. `GET /api/auth/me`
- **Description:** Validates active session and retrieves current candidate state, rank, and credit balances.
- **Auth Required:** Yes (via cookie).
- **Responses:**
  - `200 OK`: Returns current user object (same schema as `/api/auth/google`).
  - `401 Unauthorized`: Returns `{ "detail": "Not authenticated" }`. Triggers client redirect to public landing.

---

### 2.4. `POST /api/auth/phone/start`
- **Description:** Initiates mobile phone OTP verification.
- **Auth Required:** Yes.
- **Request Body:**
  ```json
  {
    "phone": "+919876543210"
  }
  ```
- **Response (200 OK):** `{ "sent": true, "cooldown_s": 60 }`

---

### 2.5. `POST /api/auth/phone/verify`
- **Description:** Verifies SMS OTP entered by candidate.
- **Auth Required:** Yes.
- **Request Body:**
  ```json
  {
    "phone": "+919876543210",
    "code": "729401"
  }
  ```
- **Response (200 OK):** `{ "verified": true }`

---

### 2.6. `POST /api/auth/phone/save`
- **Description:** Attaches verified phone number to the candidate's permanent user record.
- **Request Body:** `{ "phone": "+919876543210" }`
- **Response (200 OK):** `{ "saved": true, "phone_ready": true }`

---

### 2.7. `POST /api/auth/signed-up`
- **Description:** Marks the initial onboarding setup as completed (`signed_up = true`).
- **Auth Required:** Yes.
- **Request Body:** `{}`
- **Response (200 OK):** `{ "signed_up": true }`

---

### 2.8. `POST /api/auth/logout`
- **Description:** Terminates active session and clears cookies.
- **Auth Required:** Yes.
- **Client Side Side-Effect:** Calls `window.google.accounts.id.disableAutoSelect()`.
- **Response (200 OK):** `{ "logged_out": true }`

---

## 3. Candidate Profile & Resume APIs

### 3.1. `GET /api/profile`
- **Description:** Retrieves candidate's education, experience, target companies, and resume metadata.
- **Response (200 OK):**
  ```json
  {
    "college": "IIT Delhi",
    "graduation_year": 2026,
    "experience_years": 0,
    "target_roles": ["SDE-1", "Backend Engineer"],
    "show_on_leaderboard": true,
    "resume": {
      "filename": "Vivek_Sharma_Resume.pdf",
      "uploaded_at": "2026-10-25T14:30:00Z",
      "size_bytes": 142050,
      "experienced": false
    }
  }
  ```

---

### 3.2. `PUT /api/profile`
- **Description:** Updates candidate profile fields.
- **Request Body:**
  ```json
  {
    "college": "IIT Delhi",
    "graduation_year": 2026,
    "target_roles": ["SDE-1"],
    "show_on_leaderboard": true
  }
  ```

---

### 3.3. `PUT /api/profile/resume`
- **Description:** Uploads candidate resume document for resume-based mock interviews.
- **Headers:**
  - `Content-Type`: `application/pdf` / `application/vnd.openxmlformats-officedocument.wordprocessingml.document` / `text/plain`
  - `X-Filename`: URL-encoded filename (max 100 characters).
- **Payload:** Raw binary file bytes (strictly enforced max size: 2 MB / $2 \times 1024 \times 1024$ bytes).
- **Response (200 OK):**
  ```json
  {
    "status": "extracted",
    "filename": "Vivek_Sharma_Resume.pdf",
    "experienced": false,
    "skills": ["Python", "FastAPI", "Data Structures", "PostgreSQL"]
  }
  ```

---

### 3.4. `GET /api/progress`
- **Description:** Retrieves candidate's skill progress map (used for radar chart).
- **Response (200 OK):**
  ```json
  {
    "skills": [
      { "name": "Algorithms", "score": 78, "tier": "Knight" },
      { "name": "Data Structures", "score": 85, "tier": "Captain" },
      { "name": "Communication", "score": 70, "tier": "Knight" },
      { "name": "Code Cleanliness", "score": 82, "tier": "Captain" }
    ]
  }
  ```

---

## 4. Interview Orchestration & Live Judge APIs

### 4.1. `GET /api/companies`
- **Description:** Returns the active catalog of interview tracks, target companies, languages, and difficulty tiers.
- **Response (200 OK):**
  ```json
  {
    "companies": [
      { "id": "google", "name": "Google", "icon": "/assets/google.svg" },
      { "id": "amazon", "name": "Amazon", "icon": "/assets/amazon.svg" },
      { "id": "microsoft", "name": "Microsoft", "icon": "/assets/microsoft.svg" },
      { "id": "uber", "name": "Uber", "icon": "/assets/uber.svg" },
      { "id": "general", "name": "General Top Tech", "icon": null }
    ],
    "formats": [
      { "id": "easy", "name": "Warm-up (Friendly & Patient)" },
      { "id": "medium", "name": "Real company round" },
      { "id": "hard", "name": "Bar-raiser" }
    ],
    "languages": ["cpp", "java", "python", "javascript"]
  }
  ```

---

### 4.2. `POST /api/session/start`
- **Description:** Reserves an interview room and initiates a live mock session.
- **Request Body:**
  ```json
  {
    "company": "google",
    "difficulty": "medium",
    "language": "python",
    "round": "dsa",
    "track": null,
    "retry_of": null
  }
  ```
- **Responses:**
  - `200 OK`: Room allocated successfully:
    ```json
    {
      "session_id": "ses_7f2b19e0",
      "url": "wss://rtc.sakshaat-ai.in",
      "token": "<LiveKit_JWT_Token>",
      "problem": {
        "title": "Merge Intervals with Constraints",
        "description": "Given an array of time intervals...",
        "starter_code": "def merge(intervals):\n    # Write your solution here\n    pass",
        "language": "python"
      },
      "language": "python",
      "cap_s": 1500,
      "round": "dsa",
      "student_name": "Vivek"
    }
    ```
  - `402 Payment Required`: Candidate has zero credits and free interview is used.
  - `503 Service Unavailable`: All rooms currently full. Returns queue place and wait duration:
    ```json
    {
      "wait_s": 45,
      "place": 2
    }
    ```

---

### 4.3. `POST /api/rooms/wait`
- **Description:** Heartbeat and queue polling endpoint while candidate is waiting in the queue overlay (`r = "finding"`).
- **Response (200 OK):**
  ```json
  {
    "open": false,
    "place": 1,
    "wait_s": 15,
    "turn_s": 60
  }
  ```

---

### 4.4. `POST /api/rooms/leave`
- **Description:** Informing server that candidate abandoned the wait queue (called via `navigator.sendBeacon("/api/rooms/leave")` on page close).
- **Response (200 OK):** `{ "left": true }`

---

### 4.5. `POST /api/run-tests`
- **Description:** Executes candidate's current code in the sandbox against automated test cases.
- **Request Body:**
  ```json
  {
    "session_id": "ses_7f2b19e0",
    "code": "def merge(intervals):\n    intervals.sort(key=lambda x: x[0])\n    merged = []\n    for interval in intervals:\n        if not merged or merged[-1][1] < interval[0]:\n            merged.append(interval)\n        else:\n            merged[-1][1] = max(merged[-1][1], interval[1])\n    return merged"
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "run_id": "run_982c7f",
    "passed": 3,
    "total": 3,
    "all_passed": true,
    "execution_time_ms": 142,
    "cases": [
      {
        "id": 1,
        "name": "Basic overlapping intervals",
        "passed": true,
        "input": "[[1,3],[2,6],[8,10],[15,18]]",
        "expected": "[[1,6],[8,10],[15,18]]",
        "output": "[[1,6],[8,10],[15,18]]",
        "stdout": ""
      },
      {
        "id": 2,
        "name": "Adjacent intervals",
        "passed": true,
        "input": "[[1,4],[4,5]]",
        "expected": "[[1,5]]",
        "output": "[[1,5]]",
        "stdout": ""
      },
      {
        "id": 3,
        "name": "Single interval",
        "passed": true,
        "input": "[[1,4]]",
        "expected": "[[1,4]]",
        "output": "[[1,4]]",
        "stdout": ""
      }
    ]
  }
  ```

---

## 5. LiveKit WebRTC DataChannel Protocols

Communication during the live call relies on LiveKit DataChannel packets published via `room.localParticipant.publishData(encodedJson, { reliable: true, topic })`:

| Topic | Direction | Payload Schema | Purpose |
| :--- | :---: | :--- | :--- |
| `"phase"` | Agent $\rightarrow$ Client | `{ "phase": "coding" \| "feedback" }` | Orchestrates UI stage transitions (e.g. reveals CodeMirror editor or shifts to wrap-up tile). |
| `"code"` | Client $\rightarrow$ Agent | `{ "code": string, "language": string }` | Debounced (1200ms) sync of candidate code so AI agent can read candidate code in real time. |
| `"run"` | Client $\rightarrow$ Agent | `{ "run_id": string, "final": boolean }` | Notifies AI interviewer that tests were executed; agent speaks immediate contextual commentary. |
| `"submit"` | Client $\rightarrow$ Agent | `{ "final": true }` | Signals candidate has officially locked in their solution. |
| `"closing"` | Agent $\rightarrow$ Client | `{ "cta": "report" }` | Signals call countdown and provides target post-call action. |

---

## 6. Reports & Feedback APIs

### 6.1. `GET /api/session/:sessionId/report`
- **Description:** Retrieves the AI-generated evaluation report card.
- **Responses:**
  - `200 OK (In Progress)`:
    ```json
    { "status": "writing", "queued": true }
    ```
  - `200 OK (Completed)`:
    ```json
    {
      "status": "ready",
      "report": {
        "session_id": "ses_7f2b19e0",
        "round": "dsa",
        "score": 88,
        "verdict": "Strong Hire",
        "time_complexity": "O(N log N)",
        "space_complexity": "O(N)",
        "dsa_rubric": {
          "correctness": 95,
          "optimality": 90,
          "code_quality": 85,
          "communication": 82
        },
        "strengths": [
          "Identified the interval sorting prerequisite immediately.",
          "Clear spoken explanation of overlapping bounds."
        ],
        "areas_to_improve": [
          "Could have discussed in-place modification trade-offs."
        ],
        "submitted_code": "def merge(intervals): ...",
        "transcript": [
          { "speaker": "interviewer", "text": "Welcome! Let's review the problem." },
          { "speaker": "candidate", "text": "Sure, I plan to sort the intervals first." }
        ]
      }
    }
    ```

---

### 6.2. `POST /api/session/:sessionId/feedback`
- **Description:** Submits candidate star rating and qualitative review of the AI interviewer.
- **Request Body:**
  ```json
  {
    "rating": 5,
    "text": "The cross-questioning on edge cases felt exactly like my real Amazon interview."
  }
  ```

---

## 7. Monetization, Plans & Orders APIs

### 7.1. `GET /api/plans`
- **Description:** Returns purchasing plans, active user passes, and waitlist skip pricing.
- **Response (200 OK):**
  ```json
  {
    "plans": [
      { "id": "p_single", "name": "1 Interview", "credits": 1, "price_inr": 199, "list_price_inr": 299 },
      { "id": "p_three", "name": "3 Interviews", "credits": 3, "price_inr": 499, "list_price_inr": 899 },
      { "id": "p_pass_7", "name": "7-Day Unlimited Pass", "credits": null, "duration_days": 7, "price_inr": 999, "list_price_inr": 1999 }
    ],
    "active_plan": null,
    "skip": {
      "id": "p_skip",
      "price_inr": 99,
      "list_price_inr": 199,
      "offer_until": "2026-10-31T23:59:59Z"
    }
  }
  ```

---

### 7.2. `POST /api/plans/:plan_id/checkout`
- **Description:** Creates a Razorpay checkout order for plan acquisition.
- **Response (200 OK):**
  ```json
  {
    "order_id": "order_MNb762ka",
    "amount_inr": 499,
    "currency": "INR",
    "key_id": "rzp_live_..."
  }
  ```

---

### 7.3. `GET /api/plans/orders/:order_id`
- **Description:** Polls status of a pending Razorpay transaction.
- **Response (200 OK):**
  ```json
  {
    "order_id": "order_MNb762ka",
    "status": "paid",
    "cancelled": false
  }
  ```

---

## 8. Community, Support & Admin APIs

### 8.1. `GET /api/leaderboard?limit=10`
- **Response (200 OK):**
  ```json
  {
    "season": "Season 3",
    "rows": [
      { "place": 1, "user_id": "usr_1", "name": "Aarav K.", "rank": "Conqueror", "points": 2450, "is_you": false },
      { "place": 2, "user_id": "usr_2", "name": "Rohan M.", "rank": "General", "points": 1890, "is_you": false }
    ],
    "you": { "place": 42, "name": "Vivek S.", "rank": "Soldier", "points": 80 }
  }
  ```

### 8.2. `POST /api/grievances`
- **Request Body:**
  ```json
  {
    "session_id": "ses_7f2b19e0",
    "category": "technical",
    "text": "Audio disconnected during the coding phase."
  }
  ```
- **Response (200 OK):** `{ "id": "grv_101", "status": "received" }`

### 8.3. Admin Endpoints (`/api/admin/*`)
- `GET /api/admin/users?q=query`: Searches users by email, name, or phone.
- `POST /api/admin/users/:id/block`: Sets `{ "blocked": boolean }`.
- `POST /api/admin/users/:id/credits`: Adds/removes credits with `{ "count": number, "note": string }`.
- `GET /api/admin/interviews`: Real-time active and completed session monitor.
- `GET /api/admin/grievances`: Pending grievance management console.
- `POST /api/admin/offers`: Generates custom targeted discount codes.


# Clean-Room REST API Contracts & WebRTC Protocol Specification

> **Base URL:** `https://api.yourdomain.test/api/v1`  
> **Backend Engine:** Node.js + Express.js (TypeScript)  
> **Validation Engine:** Zod Schemas  
> **Auth Transport:** Signed HTTP-Only Cookies (`session_token`) / Bearer JWT  
> **Status:** Production-Ready Clean-Room Blueprint

---

## 1. Express.js Middleware Pipeline & Error Contract

All Express endpoints utilize a standardized middleware chain:
1. `cors`: Restricts allowed origins to our deployed client domains.
2. `helmet`: Sets standard security headers (HSTS, No-Sniff, XSS protection).
3. `cookieParser`: Decodes signed session cookies.
4. `rateLimiter`: Redis-backed sliding window limiter (`express-rate-limit`).
5. `validate(zodSchema)`: Zod middleware validating `req.body`, `req.query`, and `req.params`.

### Standard Error Response Envelope (RFC 7807)
```json
{
  "status": 400,
  "error": "VALIDATION_ERROR",
  "message": "Invalid input parameters",
  "timestamp": "2026-10-31T12:00:00Z",
  "path": "/api/v1/auth/phone/start",
  "issues": [
    {
      "path": ["phone"],
      "message": "String must be in international E.164 format (+91...)"
    }
  ]
}
```

---

## 2. Authentication & Authorization APIs

### 2.1. `GET /api/v1/auth/config`
- **Summary:** Returns public OAuth client ID and feature configuration.
- **Middleware:** None (Public).
- **Response `200 OK`:**
  ```json
  {
    "googleClientId": "YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com",
    "features": {
      "phoneVerificationRequired": true,
      "freeTierEnabled": true
    }
  }
  ```

---

### 2.2. `POST /api/v1/auth/google`
- **Summary:** Verifies Google ID Token credential with Google OAuth2 client and creates/updates user session.
- **Middleware:** `validate(GoogleAuthSchema)`.
- **Request Body:**
  ```json
  {
    "credential": "eyJhbGciOiJSUzI1NiIsImtpZCI6..."
  }
  ```
- **Response Headers:** `Set-Cookie: session_token=<JWT>; HttpOnly; Secure; SameSite=Lax; Max-Age=604800`
- **Response `200 OK`:**
  ```json
  {
    "user": {
      "id": "67236b92a101bcf912891a01",
      "email": "candidate@example.com",
      "fullName": "Priya Patel",
      "givenName": "Priya",
      "pictureUrl": "https://lh3.googleusercontent.com/...",
      "phone": "+919876543210",
      "phoneVerified": true,
      "signedUp": true,
      "rankTier": "Soldier",
      "points": 35,
      "credits": 1,
      "freeInterviewStatus": "available",
      "unlimitedPassUntil": null,
      "isAdmin": false
    }
  }
  ```

---

### 2.3. `GET /api/v1/auth/me`
- **Summary:** Validates active session and retrieves user object.
- **Middleware:** `authenticateToken`.
- **Responses:**
  - `200 OK`: Returns authenticated candidate document.
  - `401 Unauthorized`: Session expired or invalid.

---

### 2.4. `POST /api/v1/auth/phone/start`
- **Summary:** Dispatches 6-digit SMS OTP via SMS gateway (Twilio / Gupshup).
- **Middleware:** `authenticateToken`, `validate(PhoneStartSchema)`.
- **Request Body:**
  ```json
  {
    "phone": "+919876543210"
  }
  ```
- **Response `200 OK`:**
  ```json
  {
    "sent": true,
    "cooldownSeconds": 60
  }
  ```

---

### 2.5. `POST /api/v1/auth/phone/verify`
- **Summary:** Verifies candidate OTP against Redis cache and marks phone verified.
- **Middleware:** `authenticateToken`, `validate(PhoneVerifySchema)`.
- **Request Body:**
  ```json
  {
    "phone": "+919876543210",
    "code": "481902"
  }
  ```
- **Response `200 OK`:**
  ```json
  {
    "verified": true,
    "phoneReady": true
  }
  ```

---

### 2.6. `POST /api/v1/auth/logout`
- **Summary:** Clears `session_token` cookie and revokes token in Redis.
- **Response `200 OK`:** `{ "success": true }`

---

## 3. Candidate Profile & Resume APIs

### 3.1. `GET /api/v1/profile`
- **Middleware:** `authenticateToken`.
- **Response `200 OK`:**
  ```json
  {
    "college": "IIT Bombay",
    "graduationYear": 2026,
    "experienceYears": 0,
    "targetRoles": ["Software Development Engineer", "Backend Developer"],
    "showOnLeaderboard": true,
    "resume": {
      "filename": "Priya_Patel_Resume.pdf",
      "sizeBytes": 145000,
      "isExperienced": false,
      "extractedSkills": ["Python", "FastAPI", "TypeScript", "React", "Docker"],
      "uploadedAt": "2026-10-25T14:30:00.000Z"
    },
    "skillsProgress": [
      { "name": "Algorithms", "score": 82, "tier": "Knight" },
      { "name": "Data Structures", "score": 88, "tier": "Captain" },
      { "name": "Communication", "score": 75, "tier": "Knight" }
    ]
  }
  ```

---

### 3.2. `PUT /api/v1/profile`
- **Middleware:** `authenticateToken`, `validate(ProfileUpdateSchema)`.
- **Request Body:**
  ```json
  {
    "college": "IIT Bombay",
    "graduationYear": 2026,
    "experienceYears": 1,
    "targetRoles": ["SDE-1"],
    "showOnLeaderboard": true
  }
  ```
- **Response `200 OK`:** `{ "updated": true }`

---

### 3.3. `POST /api/v1/profile/resume`
- **Summary:** Uploads candidate resume for text extraction and S3 storage.
- **Middleware:** `authenticateToken`, `multerUpload.single('file')` (enforcing max 2MB).
- **Payload:** `multipart/form-data` with `file: <binary>`.
- **Response `200 OK`:**
  ```json
  {
    "filename": "Priya_Patel_Resume.pdf",
    "sizeBytes": 145000,
    "extractedSkills": ["Python", "TypeScript", "Node.js"],
    "isExperienced": false
  }
  ```

---

## 4. Interview Catalog & Session Orchestration

### 4.1. `GET /api/v1/catalog`
- **Summary:** Returns selectable target companies, interview round formats, difficulty levels, and coding languages.
- **Response `200 OK`:**
  ```json
  {
    "companies": [
      { "id": "google", "name": "Google", "tagline": "Algorithmic purity & edge cases" },
      { "id": "amazon", "name": "Amazon", "tagline": "DSA & Customer Obsession" },
      { "id": "microsoft", "name": "Microsoft", "tagline": "Modular code & clean decomposition" },
      { "id": "general", "name": "General Tech", "tagline": "Core algorithmic problem solving" }
    ],
    "rounds": [
      { "id": "dsa", "name": "Live DSA Coding", "requiresResume": false },
      { "id": "resume", "name": "Resume Deep-Dive", "requiresResume": true },
      { "id": "behavioral", "name": "Behavioral Leadership", "requiresResume": false }
    ],
    "difficulties": [
      { "id": "easy", "name": "Warm-up", "description": "Patient, friendly, hints available" },
      { "id": "medium", "name": "Real round", "description": "Cross-examines choices & trade-offs" },
      { "id": "hard", "name": "Bar-raiser", "description": "Demands optimal complexity before code" }
    ],
    "languages": ["python", "cpp", "java", "javascript"]
  }
  ```

---

### 4.2. `POST /api/v1/sessions/start`
- **Summary:** Allocates an interview room, creates session record, and mints signed LiveKit token.
- **Middleware:** `authenticateToken`, `validate(SessionStartSchema)`.
- **Request Body:**
  ```json
  {
    "companyId": "amazon",
    "roundType": "dsa",
    "difficulty": "medium",
    "language": "python"
  }
  ```
- **Responses:**
  - `200 OK`:
    ```json
    {
      "sessionId": "67236e10a101bcf912891a50",
      "webrtc": {
        "url": "wss://livekit.yourdomain.test",
        "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
        "roomName": "room_67236e10a101bcf912891a50"
      },
      "problem": {
        "id": "67235a90a101bcf912891001",
        "title": "Two Sum with Absolute Bounds",
        "descriptionMarkdown": "Given an array of integers...",
        "starterCode": "def twoSum(nums: list[int], target: int) -> list[int]:\n    # Write your solution here\n    pass",
        "language": "python"
      },
      "interviewer": {
        "name": "Samarth",
        "difficulty": "medium",
        "widePhotoUrl": "/assets/samarth-wide.webp"
      },
      "capSeconds": 1500
    }
    ```
  - `402 Payment Required`: No credits remaining.
  - `503 Service Unavailable`: All rooms occupied. Returns wait estimate:
    ```json
    {
      "waitSeconds": 45,
      "queuePosition": 2
    }
    ```

---

### 4.3. `GET /api/v1/sessions`
- **Summary:** Returns candidate's past interview session history for the dashboard.
- **Middleware:** `authenticateToken`.
- **Response `200 OK`:**
  ```json
  {
    "sessions": [
      {
        "id": "67236e10a101bcf912891a50",
        "companyId": "amazon",
        "roundType": "dsa",
        "difficulty": "medium",
        "problemTitle": "Two Sum with Absolute Bounds",
        "status": "completed",
        "score": 88,
        "pointsDelta": 25,
        "elapsedSeconds": 1140,
        "createdAt": "2026-10-30T16:00:00.000Z"
      }
    ]
  }
  ```

---

## 5. Code Execution Sandbox API

### 5.1. `POST /api/v1/run-tests`
- **Summary:** Proxies candidate code to the isolated Docker sandbox microservice. **Never runs inside Express.**
- **Middleware:** `authenticateToken`, `validate(RunTestsSchema)`.
- **Request Body:**
  ```json
  {
    "sessionId": "67236e10a101bcf912891a50",
    "code": "def twoSum(nums, target):\n    lookup = {}\n    for i, num in enumerate(nums):\n        if target - num in lookup:\n            return [lookup[target - num], i]\n        lookup[num] = i\n    return []",
    "language": "python"
  }
  ```
- **Response `200 OK`:**
  ```json
  {
    "runId": "67237001a101bcf912891b99",
    "passedCount": 3,
    "totalCount": 3,
    "allPassed": true,
    "executionTimeMs": 112,
    "testCases": [
      {
        "id": 1,
        "passed": true,
        "input": "nums = [2, 7, 11, 15], target = 9",
        "expected": "[0, 1]",
        "actual": "[0, 1]",
        "stdout": ""
      },
      {
        "id": 2,
        "passed": true,
        "input": "nums = [3, 2, 4], target = 6",
        "expected": "[1, 2]",
        "actual": "[1, 2]",
        "stdout": ""
      },
      {
        "id": 3,
        "passed": true,
        "input": "nums = [3, 3], target = 6",
        "expected": "[0, 1]",
        "actual": "[0, 1]",
        "stdout": ""
      }
    ]
  }
  ```

---

## 6. Evaluation, Report & Feedback APIs

### 6.1. `GET /api/v1/sessions/:id/report`
- **Summary:** Retrieves post-interview report dossier.
- **Middleware:** `authenticateToken`.
- **Responses:**
  - `200 OK (Evaluating / In Progress)`:
    ```json
    { "status": "writing", "message": "Analyzing time complexity and compiling code review..." }
    ```
  - `200 OK (Report Ready)`:
    ```json
    {
      "status": "ready",
      "report": {
        "sessionId": "67236e10a101bcf912891a50",
        "overallScore": 88,
        "hireVerdict": "Strong Hire",
        "timeComplexity": "O(N)",
        "spaceComplexity": "O(N)",
        "rubric": {
          "correctness": 95,
          "optimality": 90,
          "codeQuality": 85,
          "communication": 82
        },
        "strengths": [
          "Identified the hash map one-pass approach immediately.",
          "Clear spoken explanation of duplicate element handling."
        ],
        "areasToImprove": [
          "Consider discussing array presorting trade-offs."
        ],
        "submittedCode": "def twoSum(nums, target): ...",
        "transcript": [
          { "speaker": "interviewer", "text": "Welcome! Let's examine Two Sum.", "timestampMs": 1000 },
          { "speaker": "candidate", "text": "I will solve this in O(N) using a hash map.", "timestampMs": 5200 }
        ]
      }
    }
    ```

---

### 6.2. `POST /api/v1/sessions/:id/feedback`
- **Summary:** Submits candidate star rating and qualitative review.
- **Request Body:** `{ "rating": 5, "reviewText": "Very realistic follow-up questions." }`
- **Response `200 OK`:** `{ "submitted": true }`

---

## 7. Payments & Billing APIs (Razorpay)

### 7.1. `GET /api/v1/plans`
- **Summary:** Returns pricing plans and active passes.
- **Response `200 OK`:**
  ```json
  {
    "plans": [
      { "id": "67235001a101bcf912890001", "name": "1 Interview", "creditsCount": 1, "priceInr": 199, "listPriceInr": 299 },
      { "id": "67235001a101bcf912890002", "name": "3 Interviews", "creditsCount": 3, "priceInr": 499, "listPriceInr": 899 },
      { "id": "67235001a101bcf912890003", "name": "7-Day Unlimited Pass", "durationDays": 7, "priceInr": 999, "listPriceInr": 1999 }
    ],
    "activePass": null,
    "skipWaitlistOffer": {
      "priceInr": 99,
      "listPriceInr": 199,
      "expiresAt": "2026-10-31T23:59:59.000Z"
    }
  }
  ```

---

### 7.2. `POST /api/v1/orders/checkout`
- **Summary:** Creates a Razorpay payment order.
- **Middleware:** `authenticateToken`, `validate(OrderCheckoutSchema)`.
- **Request Body:** `{ "planId": "67235001a101bcf912890002" }`
- **Response `200 OK`:**
  ```json
  {
    "orderId": "67237890a101bcf912891f01",
    "razorpayOrderId": "order_RZP_981203",
    "amountPaise": 49900,
    "currency": "INR",
    "keyId": "rzp_live_..."
  }
  ```

---

### 7.3. `POST /api/v1/orders/verify`
- **Summary:** Client-side callback verifying HMAC-SHA256 signature and crediting user account.
- **Middleware:** `authenticateToken`, `validate(OrderVerifySchema)`.
- **Request Body:**
  ```json
  {
    "razorpayOrderId": "order_RZP_981203",
    "razorpayPaymentId": "pay_RZP_881920",
    "razorpaySignature": "4a7f019b882..."
  }
  ```
- **Backend Verification Logic:**
  ```typescript
  const hmac = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!);
  hmac.update(`${razorpayOrderId}|${razorpayPaymentId}`);
  const expectedSignature = hmac.digest('hex');
  if (crypto.timingSafeEqual(Buffer.from(expectedSignature), Buffer.from(razorpaySignature))) {
    // Deliver credits to candidate in MongoDB
  }
  ```
- **Response `200 OK`:** `{ "status": "paid", "creditsDelivered": 3 }`

---

### 7.4. `POST /api/v1/webhooks/razorpay`
- **Summary:** Server-to-server webhook endpoint verifying `x-razorpay-signature` header for asynchronous payment completion.
- **Response `200 OK`:** `{ "status": "processed" }`

---

## 8. LiveKit Real-Time WebRTC DataChannel Protocol

Communication over the WebRTC DataChannel uses reliable SCTP transport:

### Topic: `interview.phase` (Agent $\rightarrow$ Client)
```json
{
  "phase": "coding", // "intro" | "coding" | "feedback"
  "timestamp": 1730376000000
}
```

### Topic: `interview.code` (Client $\rightarrow$ Agent, Debounced 1200ms)
```json
{
  "code": "def twoSum(nums, target): ...",
  "language": "python",
  "cursorLine": 4
}
```

### Topic: `interview.run` (Client $\rightarrow$ Agent)
```json
{
  "runId": "67237001a101bcf912891b99",
  "passedCount": 2,
  "totalCount": 3,
  "hasRuntimeError": false
}
```

### Topic: `interview.submit` (Client $\rightarrow$ Agent)
```json
{
  "sessionId": "67236e10a101bcf912891a50",
  "confirmedAt": 1730376800000
}
```

### Topic: `interview.closing` (Agent $\rightarrow$ Client)
```json
{
  "cta": "report",
  "closingInSeconds": 10
}
```

---

## 9. Internal Microservice APIs (Agent $\rightarrow$ Express)

To decouple the Python Voice Agent from direct database writes, Express exposes internal authenticated endpoints protected by an internal preshared secret (`X-Internal-Secret` header):

- `POST /api/v1/internal/sessions/:id/transcript`: Appends streaming dialogue chunks to the MongoDB report record.
- `POST /api/v1/internal/sessions/:id/complete`: Informs Express that the call has terminated, triggering the asynchronous evaluation worker.

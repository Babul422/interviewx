# Sakshaat AI - User Flows & Journey Analysis

> **Target:** [https://sakshaat-ai.in/#/home](https://sakshaat-ai.in/#/home)  
> **Source Evidence:** Decompiled state machines in `App-8riB4Pst.js` (lines 4208–4350, 9879–10280) and `Interview-IAaIR2o9.js` (lines 1–435).

---

## 1. Journey 1: Visitor Discovery, Authentication & Onboarding

```mermaid
sequenceDiagram
    autonumber
    actor User as Candidate
    participant Browser as React SPA (Client)
    participant Backend as FastAPI Server
    participant Google as Google Identity (GIS)

    User->>Browser: Navigates to https://sakshaat-ai.in/#/home
    Browser->>Backend: GET /api/auth/me
    Backend-->>Browser: HTTP 401 Unauthorized (s = null)
    Browser->>Browser: Render Pre-rendered Landing Page (Gr)
    User->>Browser: Clicks "Continue with Google"
    Browser->>Google: Launch Google One-Tap / OAuth Popup
    Google-->>Browser: ID Token Credential (JWT)
    Browser->>Backend: POST /api/auth/google { credential }
    Backend-->>Browser: Set-Cookie: iq_session; User Profile { id, name, signed_up: false }
    Browser->>Browser: localStorage.setItem("iq.signedIn", "1")
    Browser->>Browser: Display Onboarding Modal (mr)
    User->>Browser: Enters target role, graduation year, college
    Browser->>Backend: PUT /api/profile { college, graduation_year, ... }
    User->>Browser: Clicks "Complete Profile"
    Browser->>Backend: POST /api/auth/signed-up
    Backend-->>Browser: HTTP 200 OK { signed_up: true }
    Browser->>Browser: Transition to Dashboard (#/home)
```

### Detailed Flow Explanation
1. **Unauthenticated Check:** The SPA boots and dispatches `GET /api/auth/me`. When it receives HTTP 401, the user state `s` remains `null`, mounting the public landing component `Gr`.
2. **Google Identity Service (GIS):** The user clicks the Google Sign-in button powered by `accounts.google.com/gsi/client`. Upon authorization, Google passes back a signed JWT credential.
3. **Session Establishment:** The SPA posts this JWT to `POST /api/auth/google`. The server sets an `HttpOnly` session cookie (`iq_visitor` / session identifier) and returns user metadata.
4. **Onboarding Gate (`ye = (u || h) && r === "check"`):** If `user.signed_up === false`, the application locks navigation and presents the modal `mr` requiring candidate name, target company goals, and education details. Calling `POST /api/auth/signed-up` unlocks the dashboard.

---

## 2. Journey 2: Phone Verification Flow (Triggered Pre-Interview)

Sakshaat AI verifies candidate mobile numbers prior to initiating an actual live interview room to mitigate spam and ensure account ownership.

```mermaid
sequenceDiagram
    autonumber
    actor User as Candidate
    participant SPA as App Component
    participant Backend as FastAPI Server
    participant SMS as SMS Gateway

    User->>SPA: Clicks "Start Interview" on #/interview
    SPA->>SPA: Check user.phone_ready
    alt Phone Not Verified (phone_ready === false)
        SPA->>SPA: Set state r = "verify" -> Render Modal (si)
        User->>SPA: Inputs 10-digit phone number
        SPA->>Backend: POST /api/auth/phone/start { phone }
        Backend->>SMS: Dispatch 6-digit OTP
        SMS-->>User: Delivers SMS
        User->>SPA: Inputs 6-digit OTP code
        SPA->>Backend: POST /api/auth/phone/verify { phone, code }
        Backend-->>SPA: HTTP 200 { verified: true }
        SPA->>Backend: POST /api/auth/phone/save { phone }
        Backend-->>SPA: HTTP 200 { phone_ready: true }
        SPA->>SPA: Set state r = "check", user.phone_ready = true
    end
    SPA->>SPA: Proceed to Room Allocation
```

---

## 3. Journey 3: Interview Setup & Hardware Check

```mermaid
flowchart TD
    Start["Candidate visits #/interview"] --> Step1["Step 1: Configuration<br/>• Select Target Company (Google, Amazon, Meta, etc.)<br/>• Select Round (DSA, Resume, Behavioral)<br/>• Select Difficulty (Warm-up, Real round, Bar-raiser)<br/>• Select Language (C++, Java, Python, JavaScript)"]
    Step1 --> Step2Check{"Resume Required?<br/>(Round == 'resume' or 'first')"}
    Step2Check -- Yes & Missing --> ResumeUpload["Upload Resume (PDF/DOCX/TXT < 2MB)<br/>PUT /api/profile/resume"]
    Step2Check -- No or Uploaded --> Step3["Step 3: Audio & Mic Check"]
    ResumeUpload --> Step3
    Step3 --> MicTest["Request mic permissions<br/>Web Audio API analyser active"]
    MicTest --> SpeakGate{"Candidate speaks out loud?<br/>(Volume amplitude > 12)"}
    SpeakGate -- No --> WaitSpeak["Button disabled: 'Speak once so we can hear you'"]
    WaitSpeak --> SpeakGate
    SpeakGate -- Yes --> Ready["Audio Confirmed: 'Working. We can hear you.'<br/>Enable 'Start Interview' Button"]
```

---

## 4. Journey 4: Room Queuing & Matchmaking Flow

```mermaid
sequenceDiagram
    autonumber
    actor User as Candidate
    participant SPA as Client App
    participant Backend as FastAPI Server
    participant LiveKit as LiveKit SFU Server

    User->>SPA: Clicks "Start Interview"
    SPA->>SPA: Set r = "finding" -> Render Overlay (cl)
    SPA->>Backend: POST /api/session/start { company, difficulty, language, round, track }
    
    alt All Rooms Full (HTTP 503)
        Backend-->>SPA: HTTP 503 { wait_s: 45, place: 2 }
        SPA->>SPA: Show Queue Banner: "All rooms full. You're 2nd in line. Estimated wait: 45s"
        loop Polling Wait Room (Interval ~3s)
            SPA->>Backend: POST /api/rooms/wait
            Backend-->>SPA: { open: false, place: 1, wait_s: 15 }
        end
        Note over SPA,Backend: Room opens for candidate!
        SPA->>Backend: POST /api/rooms/wait
        Backend-->>SPA: { open: true, place: 0, turn_s: 60 }
        SPA->>SPA: Sound chime & Update Document Title: "Your turn: start your interview"
        User->>SPA: Clicks "Start Now"
        SPA->>Backend: POST /api/session/start
    end

    Backend-->>SPA: HTTP 200 OK { session_id, url: "wss://rtc.sakshaat-ai.in", token, problem, language, cap_s: 1500 }
    SPA->>SPA: Set r = "call"
    SPA->>LiveKit: Connect WebRTC Room(url, token)
```

---

## 5. Journey 5: Live 3-Stage Interview Workflow

```mermaid
sequenceDiagram
    autonumber
    actor Candidate as Candidate
    participant Room as LiveKit Client (Browser)
    participant Agent as AI Interviewer (LiveKit Agent)
    participant Judge as Code Execution Judge (/api/run-tests)

    Note over Candidate,Agent: Phase 1: Verbal Introduction
    Agent->>Candidate: Audio Stream: "Hello! Welcome to your interview. Let's discuss your background..."
    Candidate->>Agent: Speaks into microphone (Opus WebRTC stream)
    Agent->>Candidate: "Great. Let's jump into the coding question."
    Agent-->>Room: DataChannel Publish (topic: "phase", { phase: "coding" })
    
    Note over Candidate,Agent: Phase 2: Live DSA Coding
    Room->>Room: UI switches to Coding Split View (Problem + CodeMirror)
    Candidate->>Room: Types algorithmic code in Python
    Room-->>Agent: DataChannel Publish (topic: "code", { code: "...", language: "python" }) (debounced 1200ms)
    Candidate->>Room: Clicks "Run Tests"
    Room->>Judge: POST /api/run-tests { session_id, code }
    Judge-->>Room: Test Results { passed: 2, total: 3, run_id: "run-101", results: [...] }
    Room->>Room: Update Test Console UI (Test 1 PASS, Test 2 PASS, Test 3 FAIL)
    Room-->>Agent: DataChannel Publish (topic: "run", { run_id: "run-101" })
    Agent->>Candidate: Audio: "I notice test case 3 failed on negative numbers. What edge case might that be?"
    Candidate->>Agent: Audio response & fixes code
    Candidate->>Room: Clicks "Submit Solution"
    Room->>Room: Display Confirmation Modal (x5)
    Candidate->>Room: Confirms Submission
    Room-->>Agent: DataChannel Publish (topic: "submit", { final: true })

    Note over Candidate,Agent: Phase 3: Verbal Feedback
    Agent-->>Room: DataChannel Publish (topic: "phase", { phase: "feedback" })
    Room->>Room: UI switches to Feedback Stage (cr-stage)
    Agent->>Candidate: Audio: "Good job working through that problem. Here are some observations..."
    Agent-->>Room: DataChannel Publish (topic: "closing", { cta: "report" })
    Room->>Room: Disconnect Room -> Set r = "done"
```

---

## 6. Journey 6: Post-Interview Scoring & Report Generation

1. **Session Completion:** Upon disconnect, `r = "done"`, presenting the completion card with points earned.
2. **Navigating to Report:** Candidate clicks "View written report" $\rightarrow$ `#/report/:sessionId`.
3. **Asynchronous Polling:**
   - The frontend calls `GET /api/session/:sessionId/report`.
   - If the LLM grading pipeline is still evaluating, the API returns `{ "status": "writing", "queued": true }`.
   - The UI displays an animated writing indicator: *"Reviewing your code and writing your report..."*
   - Polling recurs every 2 seconds (`dl`) up to a 60-second deadline (`ul`).
4. **Report Ready (`status === "ready"`):**
   - Renders overall score, pass/fail status, and metric radar.
   - Code Review viewer showing submitted code with syntax highlighting.
   - Algorithmic analysis: Time complexity ($O(N \log N)$), Space complexity ($O(1)$).
   - Verbatim conversation transcript.
   - "Take another interview" or "Ready for One more?" CTA button.

---

## 7. Journey 7: Payment & Plan Purchase Flow

```mermaid
sequenceDiagram
    autonumber
    actor Candidate as Candidate
    participant SPA as React App (#/plans)
    participant Backend as FastAPI Server
    participant Razorpay as Razorpay Checkout Modal

    Candidate->>SPA: Selects Plan (e.g. 3 Interviews Pack @ Rs 499)
    SPA->>Backend: POST /api/plans/:plan_id/checkout
    Backend->>Backend: Create Razorpay Order
    Backend-->>SPA: { order_id: "order_xyz", amount: 49900, key: "rzp_live_...", currency: "INR" }
    SPA->>Razorpay: Open Razorpay Popup(options)
    Candidate->>Razorpay: Completes payment via UPI / Card / NetBanking
    Razorpay-->>SPA: Payment Success Callback { razorpay_payment_id, razorpay_signature }
    SPA->>SPA: Display Banner: "Confirming your payment with Razorpay..."
    loop Polling Order Status (Interval ~2s)
        SPA->>Backend: GET /api/plans/orders/:order_id
        Backend-->>SPA: { status: "paid" }
    end
    SPA->>Backend: GET /api/auth/me
    Backend-->>SPA: Updated User Profile { credits: 3 }
    SPA->>SPA: Display Success Overlay ("Payment received! 3 interviews credited")
```


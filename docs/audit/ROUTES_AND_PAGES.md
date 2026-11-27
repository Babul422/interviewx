# Sakshaat AI - Routes and Page Structure

> **Target:** [https://sakshaat-ai.in/#/home](https://sakshaat-ai.in/#/home)  
> **Source Evidence:** Decompiled from `App-8riB4Pst.js` (lines 1131–1186, lines 10140–10300) and `main-DXqir-zT.js` (lines 456–486).

---

## 1. Routing Architecture

Sakshaat AI utilizes a custom client-side **Hash Router** (`#/route`) implemented directly on top of React hooks, listening to the window `hashchange` event.

### Routing Mechanism Code Analysis
In `App-8riB4Pst.js`, the routing table and hash parser are explicitly declared:

```typescript
const Mt = ["home", "interview", "plans", "leaderboard", "profile", "admin", "help", "report", "student"];

function on() {
  const [s, n] = window.location.hash.replace(/^#\/?/, "").split("/");
  const a = s;
  if (!Mt.includes(a)) return { view: "home", id: null };
  if (a === "report" || a === "student") {
    try {
      return n ? { view: a, id: decodeURIComponent(n) } : { view: "home", id: null };
    } catch {
      return { view: "home", id: null };
    }
  }
  return { view: a, id: null };
}

function It() {
  const [s, n] = o.useState(on);
  o.useEffect(() => {
    const a = () => {
      n(on());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", a);
    return () => window.removeEventListener("hashchange", a);
  }, []);
  return [s, (a, t) => {
    window.location.hash = t ? `/${a}/${encodeURIComponent(t)}` : `/${a}`;
  }];
}
```

### Pre-Rendering & Hydration Strategy
1. **Pre-rendered SSR Landing:** `index.html` is shipped with a fully pre-rendered static HTML landing page (via `scripts/prerender.mjs`) for fast First Contentful Paint (FCP) and SEO crawlers.
2. **Blocking Splash Prevention (`signed-in.js`):** A lightweight blocking script runs in `<head>` before the DOM paints:
   ```javascript
   if (localStorage.getItem("iq.signedIn") === "1") {
     document.documentElement.classList.add("signed-in");
   }
   ```
   If the user was previously signed in, `.signed-in` hides the landing DOM immediately so the user does not see the marketing landing page flash before React hydrates.
3. **Hydration vs. Mounting:**
   - If `!localStorage.getItem("iq.signedIn")`, React hydrates the existing static DOM with `hydrateRoot(m, t)`.
   - If `localStorage.getItem("iq.signedIn") === "1"`, React clears the container with `m.replaceChildren()` and mounts the dynamic authenticated dashboard with `createRoot(m)`.

---

## 2. Complete Routes Inventory

| Route | View ID | Auth Required | Purpose / Page Description | Sub-Components |
| :--- | :--- | :---: | :--- | :--- |
| `#/home` | `home` | **No** (Public Landing) / **Yes** (Dashboard) | • **When Signed Out:** Pre-rendered marketing landing page, persona showcase, testimonials, FAQ, Google Sign-in.<br>• **When Signed In:** Student home dashboard with user greeting, current rank card, credit balance, recent interviews list. | `Gr` (Landing), `oi` (User Dashboard), `Hn` (Past Interviews list) |
| `#/interview` | `interview` | **Yes** | 3-step interview configuration wizard: round type selection (DSA, Resume, Behavioral), company target, difficulty, language, and real-time mic volume test. | `Ir` (Interview Setup Wizard), `ik` (Audio Analyser) |
| `#/plans` | `plans` | **Yes** | Pricing and packages catalog, credits balance, active pass countdown, Razorpay checkout launcher, waitlist skip purchase. | `fi` (Plans Page), `Ol` (Payment status modals) |
| `#/leaderboard`| `leaderboard`| **Yes** | Season leaderboard showing Top 10 students ranked by tier and points, user's current ranking position, links to student profiles. | `xi` (Leaderboard Page) |
| `#/profile` | `profile` | **Yes** | User profile editor, experience/college inputs, resume upload (PDF/DOCX/TXT up to 2MB), skill progress radar, rank breakdown. | `gr` (Profile Page), `fr` (Resume Manager), `zn` (Skill Radar) |
| `#/student/:id`| `student` | **Yes** | Public profile view for any student ID, displaying their verified rank, past public interviews, and stats. | `vr` (Public Student Profile) |
| `#/report/:id` | `report` | **Yes** | Comprehensive post-interview diagnostic scorecard (score, DSA rubric, time/space complexity, code viewer, transcript). | `jl` (Report Page), `kl` (DSA Report), `gl` (Code Viewer) |
| `#/help` | `help` | **Yes** | Help center, support email (`support@sakshaat-ai.in`), and interactive grievance submission form. | `Rt` (Help Page), `Bn` (Grievance Form) |
| `#/admin` | `admin` | **Yes (Admin only)** | Restricted admin console for student search, credit grant, account block/unblock, grievances resolution, offer creation. | `Ti` (Admin Console), `Ri` (Custom Discounts), `Ii` (Grievance Resolver) |

---

## 3. Dynamic Sub-States and Overlays (State Machine)

In addition to top-level hash routes, the application renders fullscreen modal states controlled by the `r` state variable in `App.tsx`:

```mermaid
stateDiagram-v2
    [*] --> Check: Check Auth (/api/auth/me)
    Check --> PublicLanding: User is null
    Check --> OnboardingModal: User exists && !signed_up
    Check --> AppView: User signed up
    
    AppView --> PhoneVerifyModal: Phone not ready (r="verify")
    AppView --> FindingRoomOverlay: Start Interview clicked (r="finding")
    FindingRoomOverlay --> CallRoom: Room Allocated (r="call")
    FindingRoomOverlay --> AppView: User Cancels or Queue Times Out
    
    CallRoom --> DoneOverlay: Interview Finished (r="done")
    DoneOverlay --> ReportView: View Report clicked (#/report/:id)
    DoneOverlay --> HomeView: Back to Home clicked (#/home)
```

### 1. `r === "verify"`: Phone Verification Modal (`si`)
- **Trigger:** Initiated when candidate clicks "Start Interview" but has not verified their phone number (`!s.phone_ready`).
- **Functionality:** 
  - Candidate enters 10-digit Indian phone number (`POST /api/auth/phone/start`).
  - Candidate inputs 6-digit SMS OTP (`POST /api/auth/phone/verify`).
  - Upon success, phone is saved (`POST /api/auth/phone/save`), and flow returns to interview setup without losing context.

### 2. `r === "finding"`: Queue & Room Matchmaking Overlay (`cl`)
- **Trigger:** Initiated when candidate completes setup and clicks "Start Interview" (`POST /api/session/start`).
- **Functionality:**
  - If server responds with HTTP 503 (`{ "wait_s": number, "place": number }`), overlay shows queue position ("All rooms are full. You're next in line." or "You're 2nd in line.").
  - Actively polls `/api/rooms/wait` every interval.
  - Heartbeat sent via `navigator.sendBeacon("/api/rooms/leave")` on page unload.
  - When room opens, audio cue plays and button changes to "Your turn: start your interview".

### 3. `r === "call"`: Live Interview Room (`Il` / `b5`)
- **Trigger:** Server grants session credentials (`{ url, token, problem, session_id, language, cap_s, round }`).
- **Functionality:**
  - Dynamically imports `Interview-IAaIR2o9.js` via `React.lazy` / `Suspense`.
  - Mounts LiveKit WebRTC audio connection to `wss://rtc.sakshaat-ai.in`.
  - Fullscreen dark immersive stage with live clock, CodeMirror editor, and test execution panel.

### 4. `r === "done"`: Completion Summary Overlay (`el`)
- **Trigger:** LiveKit DataChannel emits wrap-up signal or room disconnects upon completion.
- **Functionality:**
  - Displays instant outcome, updated points, and rank sigil.
  - Provides two prominent primary buttons: "View written report" (`#/report/:id`) or "Back to home" (`#/home`).

---

## 4. Page-by-Page Technical Breakdown

### 4.1. Landing Page (`#/home` unauthenticated)
- **Component:** `Gr` (hydrated into SSR markup).
- **Layout:**
  - Hero header: Brand logo with Hindi/English animation (`साक्षात् AI`), navigation links (`#lp-how`, `#lp-real`, `#lp-start`), theme selector palette (`tp-btn`).
  - Hero section: Bold headline *"Face your interview before it's real."*, subtitle, primary CTA to Google Sign-in.
  - Interviewer Personas Panel: Interactive cards for Arjun, Tanya, Samarth, Riddhi, Vivan, Shreya with difficulty tags and audio previews.
  - "How it works" section: 3-step walkthrough (Introduction $\rightarrow$ Live coding $\rightarrow$ Feedback).
  - Student Reviews & Social Proof: Verified student testimonials with college tags.
  - Google Sign-In Card: One-tap button via Google Identity Services (`gsi/client`), with client ID `941196157595-tebtsav0cfs7j6d80v0s2dc1smgjppd1.apps.googleusercontent.com`.

### 4.2. Student Dashboard (`#/home` authenticated)
- **Component:** `oi` wrapped in `Ei` (AppShell).
- **Layout:**
  - Welcome Banner: Personalized greeting with candidate given name (`le(user)`).
  - Current Rank Card: Display of candidate's rank sigil, total points, points needed to reach next tier (`me(rank, points)`), progress bar.
  - Interview Status & Credit Balance: Credits count or "Unlimited until [date]".
  - Primary Action Button: "Start interview" (`#/interview`) or "Get interviews" (`#/plans`).
  - Past Interviews Section (`Hn`): Reverse-chronological table of past interviews showing date, problem title, company tag, status ("Completed", "Left early", "Refunded"), and score badge linking to `#/report/:id`.

### 4.3. Interview Setup Wizard (`#/interview`)
- **Component:** `Ir`.
- **Step 1 (Target & Round):**
  - Company selection: Dropdown populated via `GET /api/companies` (e.g. Google, Amazon, Microsoft, Uber, General).
  - Round format: Live DSA Coding (`dsa`), Resume round (`resume`), Behavioral (`behavioral`), or First diagnostic (`first`).
  - Difficulty: Warm-up (Easy), Real round (Medium), Bar-raiser (Hard).
  - Programming Language: C++, Java, Python, JavaScript.
- **Step 2 (Track & Resume Verification):**
  - For Resume rounds, verifies resume is uploaded (`POST /api/profile/resume`); prompts upload if missing.
  - For Behavioral, toggles Fresher vs Experienced track.
- **Step 3 (Hardware & Audio Check):**
  - Enumerates audio devices (`navigator.mediaDevices.enumerateDevices`).
  - Web Audio API real-time microphone test (`AudioContext` + `createAnalyser`).
  - Displays dynamic volume bar; disables "Start" until the candidate speaks out loud (`sn > 12`).

### 4.4. Live Interview Room (`r === "call"`)
- **Component:** `Interview-IAaIR2o9.js` (`I5` $\rightarrow$ `b5`).
- **Layout:**
  - Header: Timer (`Live 14:20 / 25:00`), phase indicator steps (Intro $\rightarrow$ Coding $\rightarrow$ Feedback).
  - Split View:
    - *Left Pane*: Problem title, description, constraints, sample inputs/outputs.
    - *Center Pane*: CodeMirror editor with syntax highlighting, indentation, and starter code.
    - *Bottom/Test Pane*: Test runner console with "Run Code" button, test case tabs, stdout/stderr output, and assertion diffs.
    - *Right/Side Pane*: AI interviewer avatar tile with animated speech waveform, listening/speaking status, and candidate audio tile.

### 4.5. Report Card (`#/report/:id`)
- **Component:** `jl`.
- **Layout:**
  - Overall verdict badge & score out of 100.
  - Breakdown radar: Algorithmic correctness, time complexity analysis, space complexity analysis, and communication clarity.
  - Submitted code review with syntax-highlighted code viewer (`gl`).
  - Full verbatim transcript of the audio conversation between student and AI interviewer.
  - Targeted recommendations and similar DSA practice suggestions.


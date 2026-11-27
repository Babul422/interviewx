# Sakshaat AI - UI Components & Design System

> **Target:** [https://sakshaat-ai.in/#/home](https://sakshaat-ai.in/#/home)  
> **Source Evidence:** Extracted CSS (`main-CJRb5iuU.css`, `App-YEF6L_bw.css`, `Interview-7TvvQ8eI.css`), SVG symbol tables in `main-DXqir-zT.js` (lines 171–290), and component tree analysis in `App-8riB4Pst.js`.

---

## 1. Design System & Theme Engine

### 1.1. Typography Stack
Sakshaat AI loads five distinct font families from `fonts.googleapis.com` to achieve its distinct luxury technical aesthetic:

```css
font-family: 'Hanken Grotesk', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
```

| Font Family | Weights Used | Primary Application |
| :--- | :--- | :--- |
| **Hanken Grotesk** | 400, 500, 600, 700 | Primary UI body font, form labels, buttons, navigation items. |
| **Newsreader** | 400, 500 (Italic) | Editorial headings, problem descriptions, interviewer quotes. |
| **JetBrains Mono** | 400, 500, 700 | Code editor, time stamps, complexity metrics ($O(N)$), test outputs. |
| **Cinzel** | 700, 800, 900 | High-prestige rank names ("Conqueror", "General") and season titles. |
| **Tiro Devanagari Hindi** | Regular | Hindi brand glyphs ("सा", "साक्षात्") in the logo and badges. |

---

### 1.2. Multi-Theme Engine & View Transition Sweeps
The application supports four dark luxury themes stored in `localStorage.getItem("iq.theme")` (default: `"crimson"`):

| Theme ID | Display Name | Background | Primary Accent | Glow / Ambient | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `crimson` *(Default)* | **Crimson & Gold** | `#130A0A` | `#E4B25C` (Gold) | `#CD2D37` (Crimson) | Obsidian black-red background with warm gold buttons. |
| `ember` | **Ember Night** | `#0A0706` | `#FF8F66` (Peach) | `#D9653D` (Ember) | Deep black with warm peach/amber highlights. |
| `violet` | **Violet** | `#15122A` | `#A98BFF` (Lavender)| `#7A5AE6` (Indigo) | Deep cosmic indigo with electric lavender accent. |
| `charcoal` | **Charcoal & Gold** | `#111111` | `#D4AF5A` (Gold) | `#96783C` (Bronze) | Minimalist pure black with muted gold accents. |

#### View Transition Circular Sweep Animation
When the theme changes, if the browser supports `document.startViewTransition`, a radial sweep originates from the cursor coordinates:

```javascript
const l = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
document.startViewTransition(applyTheme).ready.then(() => {
  document.documentElement.animate({
    clipPath: [
      `circle(0px at ${x}px ${y}px)`,
      `circle(${l}px at ${x}px ${y}px)`
    ]
  }, {
    duration: 800,
    easing: "cubic-bezier(.65, 0, .25, 1)",
    pseudoElement: "::view-transition-new(root)"
  });
});
```

---

### 1.3. Gamification Ranks & Sigil System
Candidate progress is tied to 5 ranks. Each rank carries a specific RGB color signature, SVG linear gradient definition, and 3D webp coin/shield badge:

```mermaid
graph LR
    R1["Soldier (0 pts)<br/>#C7D0DA"] --> R2["Knight (200 pts)<br/>#86A6FF"]
    R2 --> R3["Captain (500 pts)<br/>#FF7A70"]
    R3 --> R4["General (1,000 pts)<br/>#C29BFF"]
    R4 --> R5["Conqueror (2,000 pts)<br/>#FFD46E"]
```

| Rank Key | Name | Point Floor | Color Token | Cheer Cry | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `soldier` | **Soldier** | 0 | `#C7D0DA` | *"On Your Feet, Soldier!"* | Fresh recruit. You know the basics; learn to think out loud. |
| `knight` | **Knight** | 200 | `#86A6FF` | *"Arise, Knight!"* | You show up and work it through. Talk while you code. |
| `captain` | **Captain** | 500 | `#FF7A70` | *"Lead the Line, Captain!"* | Working solutions, explained as you build them. Close to a hire. |
| `general` | **General** | 1,000 | `#C29BFF` | *"Take Command, General!"* | Interviews at this level end in a hire. Solved, explained, clean. |
| `conqueror`| **Conqueror**| 2,000 | `#FFD46E` | *"The Crown Is Yours, Conqueror!"* | A strong hire, interview after interview. Optimal and unhurried. |

---

### 1.4. Custom SVG Iconography
The application avoids bulky external icon fonts by embedding a hand-tuned SVG path library (`ee` map in `main-DXqir-zT.js`) rendered via `<we name="..." size={20} strokeWidth={1.9} />`:

- **Communication & Voice:** `mic`, `micOff`, `phoneDown`, `headphones`, `chat`, `bell`.
- **Navigation & Controls:** `home`, `arrowRight`, `arrowLeft`, `chevronDown`, `x`, `check`.
- **Code & Tech:** `code`, `clock`, `play`, `replay`, `file`, `upload`, `target`.
- **Prestige & Security:** `shield`, `trophy`, `crown`, `gem`, `star`, `lock`, `flame`, `sparkles`, `ticket`.

---

## 2. Reusable Component Catalog

### 2.1. Navigation & Shell Components

#### `Logo` (`Me`)
- **Props:** `href: string = "#/home"`, `hindi: boolean = false`
- **Behavior:** Renders the circular Hindi emblem `<span class="logo-mark">सा</span>` followed by dual-script typography. On hover or toggle, applies `.logo-flip` to transition from English *"Sakshaat AI"* to Devanagari *"साक्षात् AI"*.

#### `ThemePicker` (`tp`)
- **Behavior:** Floating fixed circular button showing four colored quadrant dots representing the available palettes. Clicking toggles a dropdown menu allowing selection of Crimson, Ember, Violet, or Charcoal.

#### `AppShell` (`Ei`)
- **Behavior:** Persistent top navigation bar for all authenticated routes:
  - Brand Logo (left).
  - Navigation tabs (Dashboard, Leaderboard, Help).
  - Current Rank Sigil & Points counter.
  - Credits count pill / "Unlimited pass active" badge (clicking routes to `#/plans`).
  - Notification bell with unread badge counter.
  - Profile avatar dropdown menu: Balance, Profile settings, Help, and Logout.

---

### 2.2. Cards & Feedback Banners

#### `GlassCard` (`.pg-glass`, `.card`)
- Semi-transparent dark container with `backdrop-filter: blur(12px)` and subtle hairline gold/crimson borders (`border: 1px solid rgba(255, 255, 255, 0.08)`).
- Used across the Dashboard, Leaderboard, Plans, and Setup wizard.

#### `Banner` (`.banner`)
- Distinct contextual notification strips:
  - `.banner.err`: Critical alerts or connection errors (crimson accent).
  - `.banner.ok`: Success feedback, e.g. "Pass is active" (emerald accent).
  - `.banner.notice`: General updates, e.g. "Confirming your payment with Razorpay..." (amber accent).

---

### 2.3. Live Interview Room Components (`Interview-IAaIR2o9.js`)

#### `InterviewStage` (`b5`)
- Fullscreen immersive dark interface housing the entire interactive session.
- **Header Bar:**
  - Dynamic 3-stage breadcrumbs: `Introduction` $\rightarrow$ `Live coding` $\rightarrow$ `Feedback`.
  - Live clock showing elapsed seconds and cap countdown: `Live 12:45 / 25:00`.
- **Split Work Area:**
  - *Left Problem Sheet:* Displays problem title, markdown description, constraints, and examples.
  - *Center Code Editor (`s5`):* CodeMirror editor configured for C++, Java, Python, or JavaScript.
  - *Right Media Aside:* Displays both participant tiles in minimized compact format during live coding.

#### `InterviewerTile` (`cr-tile`, `T5`)
- Dedicated card for the active AI persona (Arjun, Tanya, Samarth, Riddhi, Vivan, or Shreya).
- Displays persona portrait image (`.cr-photo`), participant name, and real-time state badge:
  - `"Speaking"`: Triggered when LiveKit reports active audio transmission from remote participant.
  - `"Listening"`: Active when remote participant is silent and local candidate microphone is hot.
  - `"Joining"` / `"Reconnecting"`: Displayed during network renegotiation.

#### `AudioWaveformVisualizer` (`cr-voice`, `ik`)
- Real-time animated canvas waveform visualizer connected to the Web Audio `AudioContext` analyser node.
- Reacts instantaneously to the candidate's speech amplitude and volume thresholds.

#### `TestRunnerConsole`
- Bottom docked panel inside the code editor pane.
- "Run Code" button (triggering `POST /api/run-tests`).
- Test case tabs (Test 1, Test 2, Hidden Test cases).
- Side-by-side display of:
  - Input parameters.
  - Expected return value.
  - Actual return value.
  - Execution duration (ms).
  - Passed (green check) / Failed (red cross) status tag.

#### `SubmissionConfirmModal` (`x5`)
- Pops up when candidate clicks "Submit Solution".
- Shows summary: *"Passed 3/3 test cases in Python"*.
- Asks candidate to confirm final submission or return to refine code.
- Notifies AI agent via LiveKit DataChannel topic `submit`.

---

### 2.4. Forms & Utility Modals

#### `ResumeUploader` (`fr`)
- Drag-and-drop file upload zone supporting `.pdf`, `.docx`, and `.txt` files up to 2 MB (`Ps = 2 * 1024 * 1024`).
- Immediately shows filename, file size, upload progress, and extraction verification tag.

#### `GrievanceForm` (`Bn`)
- Form embedded in `#/help`:
  - `Which interview?` dropdown (auto-populated with user's past interview sessions).
  - `Category` dropdown (Technical failure, Unfair score, Payment / Refund, Other).
  - Problem description textarea.
  - Submits to `POST /api/grievances` and lists previous grievance resolutions with admin status tags.


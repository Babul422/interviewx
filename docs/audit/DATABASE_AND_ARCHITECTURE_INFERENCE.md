# Sakshaat AI - Database Schema & Architecture Inference

> **Target:** [https://sakshaat-ai.in/#/home](https://sakshaat-ai.in/#/home)  
> **Source Evidence:** Inferred from REST API payloads, frontend TypeScript interfaces in `App-8riB4Pst.js` and `main-DXqir-zT.js`, and real-time interaction patterns.

---

## 1. Relational Entity-Relationship (ER) Architecture

Based on frontend data binding, prop drilling, and API response structures, the backend data layer follows a normalized relational structure (typically hosted on **PostgreSQL**).

```mermaid
erDiagram
    USERS ||--|| PROFILES : has
    USERS ||--o{ INTERVIEW_SESSIONS : conducts
    USERS ||--o{ ORDERS : places
    USERS ||--o{ GRIEVANCES : submits
    USERS ||--o{ NOTIFICATIONS : receives
    PLANS ||--o{ ORDERS : purchased_in
    PROBLEMS ||--o{ INTERVIEW_SESSIONS : assigned_in
    INTERVIEW_SESSIONS ||--o| SESSION_REPORTS : generates
    INTERVIEW_SESSIONS ||--o{ CODE_RUNS : executes
    INTERVIEW_SESSIONS ||--o{ GRIEVANCES : referenced_in

    USERS {
        string id PK "usr_..."
        string email UK
        string name
        string given_name
        string picture_url
        string phone UK
        boolean phone_ready
        boolean signed_up
        string rank "Soldier | Knight | Captain | General | Conqueror"
        int points
        int credits
        string free_status "available | waitlisted | used"
        timestamp unlimited_until
        boolean show_on_leaderboard
        boolean is_admin
        boolean is_blocked
        timestamp created_at
    }

    PROFILES {
        string user_id PK, FK
        string college
        int graduation_year
        int experience_years
        jsonb target_roles
        string resume_url
        string resume_filename
        int resume_size_bytes
        boolean resume_experienced
        jsonb skills_progress
        timestamp updated_at
    }

    PROBLEMS {
        string id PK
        string title
        text description
        string difficulty "easy | medium | hard"
        jsonb company_tags
        jsonb starter_templates
        jsonb test_suite
        timestamp created_at
    }

    INTERVIEW_SESSIONS {
        string id PK "ses_..."
        string user_id FK
        string problem_id FK
        string company_id
        string round "dsa | resume | behavioral | first"
        string difficulty "easy | medium | hard"
        string language "cpp | java | python | javascript"
        string interviewer_persona "Arjun | Tanya | Samarth | Riddhi | Vivan | Shreya"
        text submitted_code
        int tests_passed
        int tests_total
        string status "created | active | completed | failed"
        string end_reason "normal | user_left | timeout | stale"
        int score "0-100"
        int points_delta
        int elapsed_seconds
        timestamp created_at
        timestamp completed_at
    }

    SESSION_REPORTS {
        string session_id PK, FK
        int overall_score
        string verdict "Strong Hire | Hire | Lean Hire | No Hire"
        string time_complexity
        string space_complexity
        jsonb rubric_metrics
        jsonb strengths
        jsonb areas_to_improve
        jsonb transcript
        text code_review
        string status "writing | ready | unavailable"
        timestamp created_at
    }

    CODE_RUNS {
        string id PK "run_..."
        string session_id FK
        text code
        int passed
        int total
        boolean all_passed
        int execution_time_ms
        jsonb case_results
        timestamp created_at
    }

    PLANS {
        string id PK "p_..."
        string name
        int credits
        int duration_days
        int price_inr
        int list_price_inr
        boolean is_active
    }

    ORDERS {
        string id PK "ord_..."
        string user_id FK
        string plan_id FK
        string razorpay_order_id UK
        string razorpay_payment_id
        string status "created | paid | failed | cancelled"
        int amount_inr
        timestamp created_at
    }

    GRIEVANCES {
        string id PK "grv_..."
        string user_id FK
        string session_id FK
        string category "technical | refund | feedback | score"
        text message
        string status "received | in_review | resolved | refunded"
        text resolution_note
        timestamp created_at
        timestamp resolved_at
    }
```

---

## 2. Inferred Table Schemas & Data Constraints

### 2.1. `users` Table
- Stores core candidate identity, authorization flags, credit counters, and gamification ranks.
- `rank`: Defaults to `'Soldier'`. Calculated dynamically or promoted when `points` cross threshold boundaries ($200 \rightarrow$ Knight, $500 \rightarrow$ Captain, $1000 \rightarrow$ General, $2000 \rightarrow$ Conqueror).
- `free_status`: Tracks eligibility for the introductory mock interview (`'available'`, `'waitlisted'`, `'used'`).
- `unlimited_until`: Timestamp indicating active subscription pass; when $t < \text{unlimited\_until}$, interviews do not deduct credits.

### 2.2. `interview_sessions` Table
- Represents an individual interview room instance.
- `end_reason`: Key forensic field observed in `Pt(s)` helper:
  - `normal`: Round completed smoothly, verdict rendered.
  - `user_left`: Candidate exited the tab or hung up early.
  - `stale`: Server timeout / room lost.
  - `misrepresentation`: Ended due to unverified resume or background discrepancy.
  - `misconduct`: Ended by AI reviewer due to inappropriate speech or conduct.

### 2.3. `session_reports` Table
- Holds the evaluation dossier produced by the LLM grading pipeline.
- `status`:
  - `'writing'`: AI evaluation job queued or running in background.
  - `'ready'`: Report compiled; candidate can inspect scores and transcript.
  - `'unavailable'`: Evaluation timeout ($> 60\text{s}$) or generation error.

---

## 3. Redis In-Memory Data Structures (Inferred)

In a high-concurrency real-time audio platform like Sakshaat AI, Redis is standardly deployed alongside FastAPI and LiveKit for ephemeral state:

1. **Waitlist Room Queue:**
   - *Key:* `queue:interview:waitlist`
   - *Data Structure:* Sorted Set (`ZADD`), scored by candidate arrival timestamp.
   - *Operation:* When an SFU room becomes free, the head candidate is popped and allocated a 60-second hold reservation (`turn_s = 60`).
2. **Active Room Session Token & Heartbeat:**
   - *Key:* `session:active:<session_id>`
   - *TTL:* 60 seconds (renewed on every LiveKit heartbeat or audio packet).
   - *Operation:* `sendBeacon("/api/rooms/leave")` removes the session lock on client disconnect.
3. **Razorpay Pending Order Cache:**
   - *Key:* `order:pending:<order_id>`
   - *Storage:* Client session storage (`iq.pendingOrder`) pairs with Redis TTL cache during payment window.
4. **Code Execution Sandbox Throttling:**
   - *Key:* `ratelimit:run-tests:<user_id>`
   - *Rate Limit:* Enforces max 1 code run every 3–5 seconds to prevent sandbox resource exhaustion.


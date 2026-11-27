# Clean-Room Database Schema: MongoDB & Mongoose Specification

> **Engine:** MongoDB 7.0+  
> **ODM:** Mongoose 8+ (TypeScript)  
> **Cache & Fast Key-Value:** Redis 7+  
> **Status:** Production-Ready Clean-Room Blueprint

---

## 1. MongoDB Architecture & Design Strategy

Unlike rigid relational tables, MongoDB provides flexible document modeling for nested test cases, multi-line transcripts, rubric scoring, and resume skill matrices, while preserving high-speed read/write performance.

### Data Modeling Principles:
1. **Embedded Sub-documents for Atomic Lifecycles:** Problem test cases and interview conversational transcripts are embedded directly into their parent documents to eliminate costly multi-document lookups during live calls.
2. **Referenced Documents for Independent Entities:** Users, Sessions, Orders, and Grievances maintain referenced ObjectIds (`ref`) with strict index coverage.
3. **Optimistic Locking & Timestamps:** Every document model includes Mongoose `timestamps: true` and optimistic concurrency keys (`__v`).

---

## 2. Mongoose TypeScript Models & Schemas

### 2.1. `User` Model (`users` Collection)

```typescript
import { Schema, model, Document, Types } from 'mongoose';

export type RankTier = 'Soldier' | 'Knight' | 'Captain' | 'General' | 'Conqueror';
export type FreeInterviewStatus = 'available' | 'waitlisted' | 'used';

export interface IUser extends Document {
  _id: Types.ObjectId;
  email: string;
  fullName: string;
  givenName?: string;
  pictureUrl?: string;
  phone?: string;
  phoneVerified: boolean;
  signedUp: boolean;
  rankTier: RankTier;
  points: number;
  credits: number;
  freeInterviewStatus: FreeInterviewStatus;
  unlimitedPassUntil?: Date;
  showOnLeaderboard: boolean;
  isAdmin: boolean;
  isBlocked: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const UserSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    fullName: { type: String, required: true, trim: true },
    givenName: { type: String, trim: true },
    pictureUrl: { type: String },
    phone: { type: String, unique: true, sparse: true, trim: true },
    phoneVerified: { type: Boolean, default: false },
    signedUp: { type: Boolean, default: false },
    rankTier: { 
      type: String, 
      enum: ['Soldier', 'Knight', 'Captain', 'General', 'Conqueror'], 
      default: 'Soldier',
      index: true
    },
    points: { type: Number, default: 0, min: 0 },
    credits: { type: Number, default: 0, min: 0 },
    freeInterviewStatus: { 
      type: String, 
      enum: ['available', 'waitlisted', 'used'], 
      default: 'available' 
    },
    unlimitedPassUntil: { type: Date },
    showOnLeaderboard: { type: Boolean, default: true },
    isAdmin: { type: Boolean, default: false },
    isBlocked: { type: Boolean, default: false }
  },
  { timestamps: true }
);

// Compound index for competitive leaderboard sorting
UserSchema.index({ rankTier: 1, points: -1 });

export const User = model<IUser>('User', UserSchema);
```

---

### 2.2. `Profile` Model (`profiles` Collection)

```typescript
export interface IProfile extends Document {
  userId: Types.ObjectId;
  college?: string;
  graduationYear?: number;
  experienceYears: number;
  targetRoles: string[];
  resume?: {
    s3Key: string;
    filename: string;
    sizeBytes: number;
    isExperienced: boolean;
    extractedSkills: string[];
    uploadedAt: Date;
  };
  skillsProgress: Array<{
    name: string;
    score: number;
    tier: string;
  }>;
  updatedAt: Date;
}

export const ProfileSchema = new Schema<IProfile>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    college: { type: String, trim: true },
    graduationYear: { type: Number, min: 2000, max: 2100 },
    experienceYears: { type: Number, default: 0, min: 0 },
    targetRoles: [{ type: String, trim: true }],
    resume: {
      s3Key: { type: String },
      filename: { type: String },
      sizeBytes: { type: Number, max: 2097152 }, // 2MB Hard Limit
      isExperienced: { type: Boolean, default: false },
      extractedSkills: [{ type: String }],
      uploadedAt: { type: Date }
    },
    skillsProgress: [
      {
        name: { type: String, required: true },
        score: { type: Number, required: true, min: 0, max: 100 },
        tier: { type: String, required: true }
      }
    ]
  },
  { timestamps: true }
);

export const Profile = model<IProfile>('Profile', ProfileSchema);
```

---

### 2.3. `Problem` Model (`problems` Collection)

```typescript
export interface ITestCase {
  orderIndex: number;
  inputData: string;
  expectedOutput: string;
  isSample: boolean;
  isHidden: boolean;
}

export interface IProblem extends Document {
  title: string;
  slug: string;
  descriptionMarkdown: string;
  difficulty: 'easy' | 'medium' | 'hard';
  companyTags: string[];
  timeLimitMs: number;
  memoryLimitMb: number;
  starterTemplates: {
    python: string;
    cpp: string;
    java: string;
    javascript: string;
  };
  testCases: ITestCase[];
  createdAt: Date;
}

export const ProblemSchema = new Schema<IProblem>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, index: true },
    descriptionMarkdown: { type: String, required: true },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], required: true, index: true },
    companyTags: [{ type: String, index: true }],
    timeLimitMs: { type: Number, default: 2000 },
    memoryLimitMb: { type: Number, default: 256 },
    starterTemplates: {
      python: { type: String, required: true },
      cpp: { type: String, required: true },
      java: { type: String, required: true },
      javascript: { type: String, required: true }
    },
    testCases: [
      {
        orderIndex: { type: Number, required: true },
        inputData: { type: String, required: true },
        expectedOutput: { type: String, required: true },
        isSample: { type: Boolean, default: false },
        isHidden: { type: Boolean, default: false }
      }
    ]
  },
  { timestamps: true }
);

export const Problem = model<IProblem>('Problem', ProblemSchema);
```

---

### 2.4. `InterviewSession` Model (`interview_sessions` Collection)

```typescript
export type RoundType = 'dsa' | 'resume' | 'behavioral' | 'first';
export type ProgrammingLanguage = 'python' | 'cpp' | 'java' | 'javascript';
export type SessionStatus = 'created' | 'active' | 'completed' | 'failed';
export type EndReason = 'normal' | 'user_left' | 'timeout' | 'stale' | 'misrepresentation' | 'misconduct';

export interface IInterviewSession extends Document {
  userId: Types.ObjectId;
  problemId?: Types.ObjectId;
  companyId?: string;
  roundType: RoundType;
  difficulty: 'easy' | 'medium' | 'hard';
  language: ProgrammingLanguage;
  interviewerPersona: string;
  starterCode: string;
  submittedCode?: string;
  testsPassed: number;
  testsTotal: number;
  status: SessionStatus;
  endReason?: EndReason;
  score?: number;
  pointsDelta: number;
  elapsedSeconds: number;
  startedAt?: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export const InterviewSessionSchema = new Schema<IInterviewSession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    problemId: { type: Schema.Types.ObjectId, ref: 'Problem' },
    companyId: { type: String, index: true },
    roundType: { type: String, enum: ['dsa', 'resume', 'behavioral', 'first'], required: true },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], required: true },
    language: { type: String, enum: ['python', 'cpp', 'java', 'javascript'], required: true },
    interviewerPersona: { type: String, required: true },
    starterCode: { type: String, required: true },
    submittedCode: { type: String },
    testsPassed: { type: Number, default: 0 },
    testsTotal: { type: Number, default: 0 },
    status: { type: String, enum: ['created', 'active', 'completed', 'failed'], default: 'created', index: true },
    endReason: { type: String, enum: ['normal', 'user_left', 'timeout', 'stale', 'misrepresentation', 'misconduct'] },
    score: { type: Number, min: 0, max: 100 },
    pointsDelta: { type: Number, default: 0 },
    elapsedSeconds: { type: Number, default: 0 },
    startedAt: { type: Date },
    completedAt: { type: Date }
  },
  { timestamps: true }
);

// Index for candidate history listing
InterviewSessionSchema.index({ userId: 1, createdAt: -1 });

export const InterviewSession = model<IInterviewSession>('InterviewSession', InterviewSessionSchema);
```

---

### 2.5. `CodeRun` Model (`code_runs` Collection)

```typescript
export interface ICodeRun extends Document {
  sessionId: Types.ObjectId;
  code: string;
  language: ProgrammingLanguage;
  passedCount: number;
  totalCount: number;
  allPassed: boolean;
  executionTimeMs: number;
  caseResults: Array<{
    id: number;
    passed: boolean;
    input: string;
    expected: string;
    actual: string;
    stdout?: string;
    stderr?: string;
  }>;
  errorMessage?: string;
  createdAt: Date;
}

export const CodeRunSchema = new Schema<ICodeRun>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: 'InterviewSession', required: true, index: true },
    code: { type: String, required: true },
    language: { type: String, enum: ['python', 'cpp', 'java', 'javascript'], required: true },
    passedCount: { type: Number, required: true },
    totalCount: { type: Number, required: true },
    allPassed: { type: Boolean, required: true },
    executionTimeMs: { type: Number, required: true },
    caseResults: [
      {
        id: Number,
        passed: Boolean,
        input: String,
        expected: String,
        actual: String,
        stdout: String,
        stderr: String
      }
    ],
    errorMessage: { type: String }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const CodeRun = model<ICodeRun>('CodeRun', CodeRunSchema);
```

---

### 2.6. `SessionReport` Model (`session_reports` Collection)

```typescript
export interface ITranscriptEntry {
  speaker: 'interviewer' | 'candidate';
  text: string;
  timestampMs: number;
}

export interface ISessionReport extends Document {
  sessionId: Types.ObjectId;
  userId: Types.ObjectId;
  overallScore: number;
  hireVerdict: 'Strong Hire' | 'Hire' | 'Lean Hire' | 'No Hire';
  timeComplexity: string;
  spaceComplexity: string;
  rubric: {
    correctness: number;
    optimality: number;
    codeQuality: number;
    communication: number;
  };
  strengths: string[];
  areasToImprove: string[];
  transcript: ITranscriptEntry[];
  codeReviewMarkdown?: string;
  status: 'writing' | 'ready' | 'unavailable';
  createdAt: Date;
  updatedAt: Date;
}

export const SessionReportSchema = new Schema<ISessionReport>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: 'InterviewSession', required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    overallScore: { type: Number, min: 0, max: 100 },
    hireVerdict: { type: String, enum: ['Strong Hire', 'Hire', 'Lean Hire', 'No Hire'] },
    timeComplexity: { type: String },
    spaceComplexity: { type: String },
    rubric: {
      correctness: { type: Number, min: 0, max: 100 },
      optimality: { type: Number, min: 0, max: 100 },
      codeQuality: { type: Number, min: 0, max: 100 },
      communication: { type: Number, min: 0, max: 100 }
    },
    strengths: [{ type: String }],
    areasToImprove: [{ type: String }],
    transcript: [
      {
        speaker: { type: String, enum: ['interviewer', 'candidate'] },
        text: String,
        timestampMs: Number
      }
    ],
    codeReviewMarkdown: { type: String },
    status: { type: String, enum: ['writing', 'ready', 'unavailable'], default: 'writing', index: true }
  },
  { timestamps: true }
);

export const SessionReport = model<ISessionReport>('SessionReport', SessionReportSchema);
```

---

### 2.7. `Plan` & `Order` Models (`plans` and `orders` Collections)

```typescript
export interface IPlan extends Document {
  name: string;
  slug: string;
  description?: string;
  creditsCount?: number;
  durationDays?: number;
  priceInrPaise: number;
  listPriceInrPaise?: number;
  isActive: boolean;
}

export const PlanSchema = new Schema<IPlan>(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String },
    creditsCount: { type: Number },
    durationDays: { type: Number },
    priceInrPaise: { type: Number, required: true, min: 100 },
    listPriceInrPaise: { type: Number },
    isActive: { type: Boolean, default: true, index: true }
  },
  { timestamps: true }
);

export const Plan = model<IPlan>('Plan', PlanSchema);

export interface IOrder extends Document {
  userId: Types.ObjectId;
  planId: Types.ObjectId;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  amountPaise: number;
  currency: string;
  status: 'created' | 'paid' | 'failed' | 'cancelled';
  idempotencyKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

export const OrderSchema = new Schema<IOrder>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    planId: { type: Schema.Types.ObjectId, ref: 'Plan', required: true },
    razorpayOrderId: { type: String, required: true, unique: true, index: true },
    razorpayPaymentId: { type: String },
    razorpaySignature: { type: String },
    amountPaise: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    status: { type: String, enum: ['created', 'paid', 'failed', 'cancelled'], default: 'created', index: true },
    idempotencyKey: { type: String, unique: true, sparse: true }
  },
  { timestamps: true }
);

export const Order = model<IOrder>('Order', OrderSchema);
```

---

### 2.8. `Grievance` Model (`grievances` Collection)

```typescript
export interface IGrievance extends Document {
  userId: Types.ObjectId;
  sessionId?: Types.ObjectId;
  category: 'technical' | 'refund' | 'feedback' | 'score' | 'other';
  message: string;
  status: 'received' | 'in_review' | 'resolved' | 'refunded';
  resolutionNote?: string;
  resolvedByUserId?: Types.ObjectId;
  createdAt: Date;
  resolvedAt?: Date;
}

export const GrievanceSchema = new Schema<IGrievance>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sessionId: { type: Schema.Types.ObjectId, ref: 'InterviewSession' },
    category: { type: String, enum: ['technical', 'refund', 'feedback', 'score', 'other'], required: true },
    message: { type: String, required: true },
    status: { type: String, enum: ['received', 'in_review', 'resolved', 'refunded'], default: 'received', index: true },
    resolutionNote: { type: String },
    resolvedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: { type: Date }
  },
  { timestamps: true }
);

export const Grievance = model<IGrievance>('Grievance', GrievanceSchema);
```

---

## 3. Redis Key Structures & TTL Configuration

| Key Name Pattern | Redis Type | Default TTL | Description / Invalidation |
| :--- | :---: | :---: | :--- |
| `queue:waitlist` | `ZSET` | Persistent | Holds waiting candidate IDs with arrival timestamp as score. |
| `hold:room:<userId>` | `STRING` | 60 sec | Holds allocated room slot for candidate before auto-passing turn. |
| `session:active:<sessionId>` | `STRING` | 60 sec | Heartbeat tracking active LiveKit sessions; updated on audio frames. |
| `ratelimit:run-tests:<userId>`| `STRING` | 5 sec | Prevents rapid spamming of the code runner sandbox. |
| `otp:phone:<phoneNumber>` | `STRING` | 300 sec (5m) | Stores bcrypt-hashed SMS verification code with attempt counter. |
| `order:pending:<razorpayOrderId>` | `STRING` | 1200 sec (20m)| Ephemeral order cache while user has Razorpay modal open. |
| `cache:user:<userId>` | `STRING` | 300 sec (5m) | Cached candidate profile and credit count. Invalidated on mutations. |

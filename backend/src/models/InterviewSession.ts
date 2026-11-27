import { Schema, model, Document, Types } from 'mongoose';

export type RoundType = 'dsa' | 'resume' | 'behavioral' | 'system_design';
export type DifficultyLevel = 'easy' | 'medium' | 'hard';
export type ProgrammingLanguage = 'python' | 'javascript' | 'typescript' | 'cpp' | 'java';
export type SessionStatus = 'created' | 'active' | 'completed' | 'abandoned' | 'failed';
export type InterviewStage = 'introduction' | 'live_coding' | 'feedback' | 'completed';
export type EntitlementType = 'free_trial' | 'credit';
export type EntitlementStatus = 'reserved' | 'settled' | 'released';
export type AgentDispatchStatus = 'unassigned' | 'pending' | 'dispatched' | 'joined' | 'failed';
export type InterviewMode = 'company' | 'mixed';
export type ExperienceLevel = 'entry' | 'mid' | 'senior' | 'staff';

export interface ICompetencyScore {
  score: number; // 0 - 100
  summary: string;
  strengths: string[];
  improvements: string[];
}

export interface IMeasuredMetrics {
  totalQuestions: number;
  completedQuestions: number;
  totalSubmissions: number;
  bestScore: number;
  totalEvaluationTests: number;
  passedTests: number;
  elapsedSeconds: number;
  totalTurns: number;
  language: string;
}

export interface IInterviewFeedback {
  recommendation: 'Strong Hire' | 'Hire' | 'Lean Hire' | 'Lean No Hire' | 'No Hire';
  overallScore: number; // 0 - 100
  summary: string;
  measuredMetrics: IMeasuredMetrics;
  competencies: {
    problemSolving: ICompetencyScore;
    codeQuality: ICompetencyScore;
    communication: ICompetencyScore;
    complexityAnalysis: ICompetencyScore;
  };
  keyStrengths: string[];
  areasForImprovement: string[];
  actionableAdvice: string[];
  generatedAt: Date;
}

export interface ITranscriptTurn {
  turnId: string;
  seq: number;
  speaker: 'candidate' | 'interviewer';
  text: string;
  timestamp: Date;
  latencyMs?: number;
}

export interface ISubmissionRecord {
  submissionId: string;
  questionId: Types.ObjectId;
  language: ProgrammingLanguage;
  code: string;
  passedCount: number;
  totalCount: number;
  allPassed: boolean;
  score: number;
  status: 'ACCEPTED' | 'WRONG_ANSWER' | 'COMPILE_ERROR' | 'RUNTIME_ERROR' | 'TIME_LIMIT_EXCEEDED';
  submittedAt: Date;
}

export interface IInterviewSession extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  roomName: string;
  companyId: string;
  roundType: RoundType;
  difficulty: DifficultyLevel;
  language: ProgrammingLanguage;
  interviewerPersona: string;
  interviewMode: InterviewMode;
  targetRole: string;
  experienceLevel: ExperienceLevel;
  selectionSeed?: string;
  selectedQuestionIds: Types.ObjectId[];
  currentQuestionIndex: number;
  capSeconds: number; // 1500 (dsa), 1800 (resume), 1200 (behavioral)
  status: SessionStatus;
  currentStage: InterviewStage;
  stageTimestamps?: {
    introductionStartedAt?: Date;
    codingStartedAt?: Date;
    feedbackStartedAt?: Date;
    completedAt?: Date;
  };
  feedback?: IInterviewFeedback;
  entitlementType: EntitlementType;
  entitlementStatus: EntitlementStatus;
  reservationExpiresAt: Date;
  livekitRoomSid?: string;
  agentDispatchId?: string;
  agentDispatchStatus: AgentDispatchStatus;
  agentDispatchedAt?: Date;
  agentDispatchAttempts: number;
  agentDispatchError?: string;
  transcriptConsent: boolean;
  transcriptConsentAt?: Date;
  turnsCount: number;
  candidateCode: Map<string, string>;
  submissions: ISubmissionRecord[];
  startedAt?: Date;
  completedAt?: Date;
  elapsedSeconds: number;
  createdAt: Date;
  updatedAt: Date;
}

export const InterviewSessionSchema = new Schema<IInterviewSession>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    roomName: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true
    },
    companyId: {
      type: String,
      required: true,
      trim: true,
      index: true
    },
    interviewMode: {
      type: String,
      enum: ['company', 'mixed'],
      default: 'company',
      index: true
    },
    targetRole: {
      type: String,
      default: 'general',
      trim: true,
      index: true
    },
    experienceLevel: {
      type: String,
      enum: ['entry', 'mid', 'senior', 'staff'],
      default: 'mid',
      index: true
    },
    selectionSeed: {
      type: String,
      trim: true
    },
    selectedQuestionIds: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Question'
      }
    ],
    currentQuestionIndex: {
      type: Number,
      default: 0,
      min: 0
    },
    roundType: {
      type: String,
      enum: {
        values: ['dsa', 'resume', 'behavioral', 'system_design'],
        message: '{VALUE} is not a valid round type'
      },
      required: true
    },
    difficulty: {
      type: String,
      enum: {
        values: ['easy', 'medium', 'hard'],
        message: '{VALUE} is not a valid difficulty level'
      },
      required: true
    },
    language: {
      type: String,
      enum: {
        values: ['python', 'javascript', 'typescript', 'cpp', 'java'],
        message: '{VALUE} is not a valid programming language'
      },
      required: true
    },
    interviewerPersona: {
      type: String,
      required: true,
      trim: true
    },
    capSeconds: {
      type: Number,
      required: true
    },
    status: {
      type: String,
      enum: {
        values: ['created', 'active', 'completed', 'abandoned', 'failed'],
        message: '{VALUE} is not a valid session status'
      },
      default: 'created',
      index: true
    },
    currentStage: {
      type: String,
      enum: {
        values: ['introduction', 'live_coding', 'feedback', 'completed'],
        message: '{VALUE} is not a valid interview stage'
      },
      default: 'introduction',
      index: true
    },
    stageTimestamps: {
      introductionStartedAt: { type: Date, default: Date.now },
      codingStartedAt: { type: Date },
      feedbackStartedAt: { type: Date },
      completedAt: { type: Date }
    },
    feedback: {
      type: Schema.Types.Mixed,
      default: null
    },
    entitlementType: {
      type: String,
      enum: ['free_trial', 'credit'],
      required: true
    },
    entitlementStatus: {
      type: String,
      enum: ['reserved', 'settled', 'released'],
      default: 'reserved',
      index: true
    },
    reservationExpiresAt: {
      type: Date,
      required: true,
      index: true
    },
    livekitRoomSid: {
      type: String,
      trim: true
    },
    agentDispatchId: {
      type: String,
      trim: true,
      index: true
    },
    agentDispatchStatus: {
      type: String,
      enum: ['unassigned', 'pending', 'dispatched', 'joined', 'failed'],
      default: 'unassigned',
      index: true
    },
    agentDispatchedAt: {
      type: Date
    },
    agentDispatchAttempts: {
      type: Number,
      default: 0
    },
    agentDispatchError: {
      type: String,
      trim: true
    },
    transcriptConsent: {
      type: Boolean,
      default: false
    },
    transcriptConsentAt: {
      type: Date
    },
    turnsCount: {
      type: Number,
      default: 0,
      min: 0
    },
    candidateCode: {
      type: Map,
      of: String,
      default: {}
    },
    submissions: [
      {
        submissionId: { type: String, required: true },
        questionId: { type: Schema.Types.ObjectId, ref: 'Question', required: true },
        language: { type: String, required: true },
        code: { type: String, required: true },
        passedCount: { type: Number, required: true },
        totalCount: { type: Number, required: true },
        allPassed: { type: Boolean, required: true },
        score: { type: Number, required: true },
        status: { type: String, required: true },
        submittedAt: { type: Date, default: Date.now }
      }
    ],
    startedAt: {
      type: Date
    },
    completedAt: {
      type: Date
    },
    elapsedSeconds: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  {
    timestamps: true
  }
);

// Compound indexes for active session query and crash reconciliation sweep
InterviewSessionSchema.index({ userId: 1, status: 1 });
InterviewSessionSchema.index({ entitlementStatus: 1, reservationExpiresAt: 1 });

export const InterviewSession = model<IInterviewSession>('InterviewSession', InterviewSessionSchema);


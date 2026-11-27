import { Schema, model, Document, Types } from 'mongoose';

export type QuestionRoundType = 'dsa' | 'resume' | 'behavioral' | 'system_design';
export type QuestionDifficulty = 'easy' | 'medium' | 'hard';
export type QuestionStatus = 'draft' | 'in_review' | 'published' | 'archived';
export type ProgrammingLanguage = 'python' | 'javascript' | 'typescript' | 'cpp' | 'java';
export type ExperienceLevel = 'entry' | 'mid' | 'senior' | 'staff';
export type EntryPointType = 'class_method' | 'function' | 'stdin_stdout';
export type ExecutionMode = 'function_call' | 'stdin_stdout';

export interface IPublicExample {
  input: string;
  output: string;
  explanation?: string;
}

export interface IHiddenTestCase {
  input: string;
  expectedOutput: string;
  isSecret?: boolean;
}

export interface IAdaptiveFollowUp {
  prompt: string;
  category?: string;
  expectedKeywords?: string[];
}

export interface IQuestion extends Document {
  _id: Types.ObjectId;
  title: string;
  slug: string;
  description: string;
  roundType: QuestionRoundType;
  difficulty: QuestionDifficulty;
  category: string;
  topics: string[];
  companies: string[];
  roles: string[];
  experienceLevels: ExperienceLevel[];
  supportedLanguages: ProgrammingLanguage[];
  starterCode: Record<string, string>;
  starterCodeByLanguage?: Record<string, string>;
  entryPoint?: string;
  entryPointType?: EntryPointType;
  className?: string;
  methodName?: string;
  parameterNames?: string[];
  parameterTypes?: string[];
  returnType?: string;
  executionMode?: ExecutionMode;
  publicExamples: IPublicExample[];
  hiddenTestCases?: IHiddenTestCase[];
  adaptiveFollowUps: IAdaptiveFollowUp[];
  source: string;
  license: string;
  status: QuestionStatus;
  timeLimitMinutes: number;
  createdAt: Date;
  updatedAt: Date;
}

const PublicExampleSchema = new Schema<IPublicExample>(
  {
    input: { type: String, required: true },
    output: { type: String, required: true },
    explanation: { type: String }
  },
  { _id: false }
);

const HiddenTestCaseSchema = new Schema<IHiddenTestCase>(
  {
    input: { type: String, required: true },
    expectedOutput: { type: String, required: true },
    isSecret: { type: Boolean, default: true }
  },
  { _id: false }
);

const AdaptiveFollowUpSchema = new Schema<IAdaptiveFollowUp>(
  {
    prompt: { type: String, required: true },
    category: { type: String },
    expectedKeywords: [{ type: String }]
  },
  { _id: false }
);

export const QuestionSchema = new Schema<IQuestion>(
  {
    title: {
      type: String,
      required: [true, 'Question title is required'],
      trim: true
    },
    slug: {
      type: String,
      required: [true, 'Slug is required'],
      unique: true,
      trim: true,
      lowercase: true,
      index: true
    },
    description: {
      type: String,
      required: [true, 'Problem description is required']
    },
    roundType: {
      type: String,
      enum: {
        values: ['dsa', 'resume', 'behavioral', 'system_design'],
        message: '{VALUE} is not a valid question round type'
      },
      required: true,
      index: true
    },
    difficulty: {
      type: String,
      enum: {
        values: ['easy', 'medium', 'hard'],
        message: '{VALUE} is not a valid difficulty level'
      },
      required: true,
      index: true
    },
    category: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true
    },
    topics: {
      type: [String],
      default: [],
      index: true
    },
    companies: {
      type: [String],
      default: ['general'],
      index: true
    },
    roles: {
      type: [String],
      default: ['general'],
      index: true
    },
    experienceLevels: {
      type: [String],
      enum: ['entry', 'mid', 'senior', 'staff'],
      default: ['entry', 'mid', 'senior', 'staff'],
      index: true
    },
    supportedLanguages: {
      type: [String],
      enum: ['python', 'javascript', 'typescript', 'cpp', 'java'],
      default: ['python', 'javascript', 'typescript', 'cpp', 'java']
    },
    starterCode: {
      type: Map,
      of: String,
      default: {}
    },
    starterCodeByLanguage: {
      type: Map,
      of: String,
      default: {}
    },
    entryPoint: {
      type: String,
      trim: true
    },
    entryPointType: {
      type: String,
      enum: ['class_method', 'function', 'stdin_stdout'],
      default: 'class_method'
    },
    className: {
      type: String,
      default: 'Solution',
      trim: true
    },
    methodName: {
      type: String,
      trim: true
    },
    parameterNames: {
      type: [String],
      default: []
    },
    parameterTypes: {
      type: [String],
      default: []
    },
    returnType: {
      type: String,
      trim: true
    },
    executionMode: {
      type: String,
      enum: ['function_call', 'stdin_stdout'],
      default: 'function_call'
    },
    publicExamples: {
      type: [PublicExampleSchema],
      default: []
    },
    hiddenTestCases: {
      type: [HiddenTestCaseSchema],
      default: [],
      // select: false ensures hidden test cases are NEVER returned in standard candidate queries
      select: false
    },
    adaptiveFollowUps: {
      type: [AdaptiveFollowUpSchema],
      default: []
    },
    source: {
      type: String,
      default: 'InterviewX Curated',
      trim: true
    },
    license: {
      type: String,
      default: 'proprietary',
      trim: true
    },
    status: {
      type: String,
      enum: {
        values: ['draft', 'in_review', 'published', 'archived'],
        message: '{VALUE} is not a valid question status'
      },
      default: 'published',
      index: true
    },
    timeLimitMinutes: {
      type: Number,
      default: 25,
      min: 5,
      max: 90
    }
  },
  {
    timestamps: true
  }
);

// Compound indexes for high-performance server-side selection queries
QuestionSchema.index({ status: 1, roundType: 1, difficulty: 1 });
QuestionSchema.index({ status: 1, roundType: 1, companies: 1 });
QuestionSchema.index({ status: 1, roundType: 1, roles: 1 });
QuestionSchema.index({ status: 1, category: 1 });

export const Question = model<IQuestion>('Question', QuestionSchema);


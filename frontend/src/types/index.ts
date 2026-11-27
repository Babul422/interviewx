export type RankTier = 'Soldier' | 'Knight' | 'Captain' | 'General' | 'Conqueror';
export type FreeInterviewStatus = 'available' | 'reserved' | 'waitlisted' | 'used';
export type RoundType = 'dsa' | 'resume' | 'behavioral' | 'system_design';
export type DifficultyLevel = 'easy' | 'medium' | 'hard';
export type ProgrammingLanguage = 'python' | 'javascript' | 'typescript' | 'cpp' | 'java';
export type SessionStatus = 'created' | 'active' | 'completed' | 'abandoned' | 'failed';
export type InterviewStage = 'introduction' | 'live_coding' | 'feedback' | 'completed';
export type EntitlementType = 'free_trial' | 'credit';
export type EntitlementStatus = 'reserved' | 'settled' | 'released';
export type InterviewMode = 'company' | 'mixed';
export type ExperienceLevel = 'entry' | 'mid' | 'senior' | 'staff';

export interface PublicExample {
  input: string;
  output: string;
  explanation?: string;
}

export interface TestCaseResult {
  id: number;
  name?: string;
  passed: boolean;
  input: string;
  expected: string;
  actual: string;
  stdout?: string;
  error?: string;
  executionTimeMs: number;
}

export interface RunCodeResponse {
  runId: string;
  passedCount: number;
  totalCount: number;
  allPassed: boolean;
  executionTimeMs: number;
  compileError?: string;
  cases: TestCaseResult[];
}

export interface SubmitCodeResponse {
  submissionId: string;
  passedCount: number;
  totalCount: number;
  allPassed: boolean;
  score: number;
  status: 'ACCEPTED' | 'WRONG_ANSWER' | 'COMPILE_ERROR' | 'RUNTIME_ERROR' | 'TIME_LIMIT_EXCEEDED';
  executionTimeMs: number;
  compileError?: string;
  message: string;
}

export interface CurrentQuestion {
  id: string;
  title: string;
  description: string;
  roundType: string;
  difficulty: string;
  category: string;
  topics: string[];
  constraints?: string[];
  publicExamples: PublicExample[];
  starterCode: string;
  starterCodeByLanguage?: Record<string, string>;
  entryPoint?: string;
  entryPointType?: 'class_method' | 'function' | 'stdin_stdout';
  className?: string;
  methodName?: string;
  parameterNames?: string[];
  parameterTypes?: string[];
  returnType?: string;
  executionMode?: 'function_call' | 'stdin_stdout';
  timeLimitMinutes: number;
}

export interface QuestionProgress {
  current: number;
  total: number;
}

export interface User {
  id: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
  givenName?: string;
  pictureUrl?: string;
  phone?: string;
  phoneVerified: boolean;
  signedUp: boolean;
  onboardingCompleted?: boolean;
  onboardingCompletedAt?: string;
  rankTier: RankTier;
  points: number;
  credits: number;
  reservedCredits?: number;
  freeInterviewStatus: FreeInterviewStatus;
  activeSessionId?: string;
  unlimitedPassUntil?: string;
  showOnLeaderboard: boolean;
  isAdmin: boolean;
  lastLoginAt?: string;
}

export interface WorkExperience {
  title: string;
  company: string;
  duration?: string;
  description?: string;
  isInternship?: boolean;
}

export interface Project {
  title: string;
  description?: string;
  techStack?: string[];
  liveUrl?: string;
  githubUrl?: string;
}

export interface Certification {
  name: string;
  issuer?: string;
  year?: number;
}

export interface ExtractedDraft {
  fullName?: string;
  college?: string;
  degree?: string;
  graduationYear?: number;
  skills?: string[];
  projects?: Project[];
  workExperience?: WorkExperience[];
  certifications?: Certification[];
  targetRoles?: string[];
  rawTextSnippet?: string;
  extractedAt?: string;
}

export interface ResumeMetadata {
  filename: string;
  sizeBytes: number;
  isExperienced: boolean;
  extractedSkills: string[];
  uploadedAt: string;
  draft?: ExtractedDraft;
}

export interface CandidateProfile {
  college?: string;
  degree?: string;
  graduationYear?: number;
  experienceYears: number;
  skills?: string[];
  workExperience?: WorkExperience[];
  projects?: Project[];
  certifications?: Certification[];
  targetRoles: string[];
  resume?: ResumeMetadata;
  extractedDraft?: ExtractedDraft;
  skillsProgress?: Array<{
    name: string;
    score: number;
    tier: string;
  }>;
  onboardingCompleted?: boolean;
  onboardingConfirmedAt?: string;
}

export interface OnboardingStatusResponse {
  onboardingCompleted: boolean;
  hasResume: boolean;
  confirmedAt?: string;
}

export interface ConfirmOnboardingRequest {
  fullName: string;
  college?: string;
  degree?: string;
  graduationYear?: number | null;
  experienceYears: number;
  skills: string[];
  workExperience: WorkExperience[];
  projects: Project[];
  certifications: Certification[];
  targetRoles: string[];
}

export interface CatalogCompany {
  id: string;
  name: string;
  tagline: string;
}

export interface CatalogRound {
  id: string;
  name: string;
  requiresResume: boolean;
}

export interface CatalogDifficulty {
  id: string;
  name: string;
  description: string;
}

export interface InterviewCatalog {
  companies: CatalogCompany[];
  rounds: CatalogRound[];
  difficulties: CatalogDifficulty[];
  languages: string[];
}

export interface ICompetencyScore {
  score: number;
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
  overallScore: number;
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
  generatedAt: string;
}

export interface InterviewSession {
  id: string;
  roomName: string;
  companyId: string;
  interviewMode?: InterviewMode;
  targetRole?: string;
  experienceLevel?: ExperienceLevel;
  roundType: RoundType;
  difficulty: DifficultyLevel;
  language: ProgrammingLanguage;
  interviewerPersona: string;
  capSeconds: number;
  status: SessionStatus;
  currentStage?: InterviewStage;
  feedback?: IInterviewFeedback | null;
  entitlementType: EntitlementType;
  entitlementStatus: EntitlementStatus;
  livekitRoomSid?: string;
  startedAt?: string;
  completedAt?: string;
  elapsedSeconds: number;
  createdAt: string;
}

export interface SessionStartRequest {
  interviewMode?: InterviewMode;
  companyId?: string;
  targetRole?: string;
  experienceLevel?: ExperienceLevel;
  roundType: RoundType;
  difficulty: DifficultyLevel;
  language: ProgrammingLanguage;
  durationMinutes?: number;
  transcriptConsent?: boolean;
}

export interface SessionStartResponse {
  sessionId: string;
  roomName?: string;
  capSeconds: number;
  isReentry: boolean;
  webrtc: {
    url?: string;
    livekitUrl?: string;
    token: string;
    roomName: string;
    participantIdentity?: string;
  };
  companyId?: string;
  interviewMode?: InterviewMode;
  targetRole?: string;
  experienceLevel?: ExperienceLevel;
  roundType?: RoundType;
  difficulty?: DifficultyLevel;
  language?: ProgrammingLanguage;
  interviewer: {
    name: string;
    role?: string;
    avatarUrl?: string;
    description?: string;
  };
  currentQuestion?: CurrentQuestion | null;
  questionProgress?: QuestionProgress;
  currentStage?: InterviewStage;
  feedback?: IInterviewFeedback | null;
}


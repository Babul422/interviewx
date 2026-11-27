import crypto from 'crypto';
import { Types } from 'mongoose';
import {
  Question,
  IQuestion,
  ProgrammingLanguage,
  ExperienceLevel,
  IPublicExample
} from '../models/Question.js';
import { InterviewSession, IInterviewSession, RoundType, DifficultyLevel, InterviewMode } from '../models/InterviewSession.js';
import { seedQuestionBank } from '../seeds/questionBank.seed.js';

export interface SelectionParams {
  userId: Types.ObjectId;
  interviewMode: InterviewMode;
  companyId?: string;
  targetRole?: string;
  experienceLevel?: ExperienceLevel;
  roundType: RoundType;
  difficulty: DifficultyLevel;
  language: ProgrammingLanguage;
  durationMinutes?: number;
  seed?: string;
}

export interface SelectionResult {
  seed: string;
  selectedQuestionIds: Types.ObjectId[];
  selectedQuestions: IQuestion[];
}

export interface SanitizedQuestionView {
  id: string;
  title: string;
  description: string;
  roundType: string;
  difficulty: string;
  category: string;
  topics: string[];
  publicExamples: IPublicExample[];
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

export interface CandidateQuestionPayload {
  currentQuestion: SanitizedQuestionView | null;
  questionProgress: {
    current: number;
    total: number;
  };
}

/**
 * Deterministic 32-bit PRNG (Mulberry32) seeded by a string hash.
 * Ensures 100% reproducible question selection for auditability and session recovery.
 */
class SeededRandom {
  private s: number;

  constructor(seedStr: string) {
    let h = 0;
    for (let i = 0; i < seedStr.length; i++) {
      h = Math.imul(31, h) + seedStr.charCodeAt(i) | 0;
    }
    this.s = h >>> 0;
    if (this.s === 0) this.s = 0x6d2b79f5;
  }

  public next(): number {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /**
   * Shuffles an array in place deterministically using Fisher-Yates
   */
  public shuffle<T>(array: T[]): T[] {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
}

export class QuestionSelectionService {
  /**
   * Computes the target number of questions based on interview round and duration.
   */
  public computeQuestionCount(roundType: RoundType, durationMinutes: number = 25): number {
    switch (roundType) {
      case 'behavioral':
        return durationMinutes >= 45 ? 4 : 3;
      case 'resume':
      case 'system_design':
        return 1;
      case 'dsa':
      default:
        if (durationMinutes <= 25) return 1;
        if (durationMinutes <= 45) return 2;
        return 3;
    }
  }

  /**
   * Retrieves IDs of questions recently encountered by this candidate
   * to prevent repetitive questioning across sessions within a 30-day window.
   */
  public async getRecentQuestionIds(userId: Types.ObjectId): Promise<Set<string>> {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const recentSessions = await InterviewSession.find({
      userId,
      createdAt: { $gte: thirtyDaysAgo },
      selectedQuestionIds: { $exists: true, $ne: [] }
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .select('selectedQuestionIds');

    const seenIds = new Set<string>();
    for (const session of recentSessions) {
      if (Array.isArray(session.selectedQuestionIds)) {
        for (const qId of session.selectedQuestionIds) {
          seenIds.add(qId.toString());
        }
      }
    }
    return seenIds;
  }

  /**
   * Selects interview questions server-side based on constrained random selection rules.
   * Candidates NEVER browse, choose, or reroll questions.
   */
  public async selectQuestionsForSession(params: SelectionParams): Promise<SelectionResult> {
    const seed = params.seed || crypto.randomBytes(16).toString('hex');
    const rng = new SeededRandom(seed);
    const durationMinutes = params.durationMinutes || (params.roundType === 'dsa' ? 25 : params.roundType === 'resume' ? 30 : 20);
    const targetCount = this.computeQuestionCount(params.roundType, durationMinutes);

    const normCompany = (params.companyId || 'google').toLowerCase().trim();
    const normRole = (params.targetRole || 'general').toLowerCase().trim();
    const expLevel = params.experienceLevel || 'mid';

    // 1. Fetch all published questions matching the round type
    const query: Record<string, any> = {
      status: 'published',
      roundType: params.roundType
    };

    // If DSA round, ensure question supports the candidate's chosen language
    if (params.roundType === 'dsa') {
      query.supportedLanguages = params.language;
    }

    let eligibleQuestions = await Question.find(query).lean();

    if (!eligibleQuestions || eligibleQuestions.length === 0) {
      // Graceful fallback: If no questions match this language, fetch any published question for the round
      let fallbackQuestions = await Question.find({
        status: 'published',
        roundType: params.roundType
      }).lean();

      if (!fallbackQuestions || fallbackQuestions.length === 0) {
        // Auto-seed question bank if empty
        await seedQuestionBank();
        fallbackQuestions = await Question.find({
          status: 'published',
          roundType: params.roundType
        }).lean();
      }

      if (!fallbackQuestions || fallbackQuestions.length === 0) {
        // Create emergency fallback question so candidate is never blocked
        const emergencyQ = await Question.create({
          title: 'Algorithmic Problem Solving',
          slug: `emergency-q-${Date.now()}`,
          description: 'Solve the technical problem assigned by the interviewer.',
          roundType: params.roundType,
          difficulty: params.difficulty,
          category: 'algorithms',
          status: 'published'
        });
        fallbackQuestions = [emergencyQ.toObject() as any];
      }

      const shuffled = rng.shuffle(fallbackQuestions);
      const selected = shuffled.slice(0, Math.min(targetCount, shuffled.length));
      return {
        seed,
        selectedQuestionIds: selected.map((q) => q._id as Types.ObjectId),
        selectedQuestions: selected as unknown as IQuestion[]
      };
    }

    // 2. Retrieve candidate's recently seen question IDs to prevent cross-session repetition
    const seenIds = await this.getRecentQuestionIds(params.userId);

    // 3. Score questions based on constrained criteria
    const scoredQuestions = eligibleQuestions.map((q) => {
      let score = 0;

      // Mode: Company-wise vs Mixed
      if (params.interviewMode === 'company') {
        const hasCompany = (q.companies || []).map((c: string) => c.toLowerCase()).includes(normCompany);
        const hasGeneral = (q.companies || []).map((c: string) => c.toLowerCase()).includes('general');
        if (hasCompany) score += 60;
        else if (hasGeneral) score += 20;
      } else {
        // Mixed mode: broad general distribution
        score += 30;
      }

      // Role alignment
      const qRoles = (q.roles || []).map((r: string) => r.toLowerCase());
      if (qRoles.includes(normRole)) score += 25;
      else if (qRoles.includes('general')) score += 10;

      // Experience level alignment
      if ((q.experienceLevels || []).includes(expLevel)) {
        score += 20;
      }

      // Difficulty alignment
      if (q.difficulty === params.difficulty) {
        score += 35;
      } else if (
        params.difficulty === 'medium' &&
        (q.difficulty === 'easy' || q.difficulty === 'hard')
      ) {
        score += 10;
      }

      // Cross-session duplicate penalty
      if (seenIds.has(q._id.toString())) {
        score -= 80;
      }

      return { question: q, score };
    });

    // 4. Group into tiers or sort by score with seeded jitter for variety
    // Add deterministic jitter so equal scores get varied picks
    const jittered = scoredQuestions.map((sq) => ({
      ...sq,
      effectiveScore: sq.score + rng.next() * 15
    }));

    jittered.sort((a, b) => b.effectiveScore - a.effectiveScore);

    // Filter out seen questions if we have enough unseen candidates with positive scores
    const unseenTier = jittered.filter((sq) => !seenIds.has(sq.question._id.toString()));
    const finalPool = unseenTier.length >= targetCount ? unseenTier : jittered;

    const selectedSlice = finalPool.slice(0, targetCount);

    return {
      seed,
      selectedQuestionIds: selectedSlice.map((sq) => sq.question._id as Types.ObjectId),
      selectedQuestions: selectedSlice.map((sq) => sq.question) as unknown as IQuestion[]
    };
  }

  /**
   * Sanitizes a question for candidate delivery.
   * Strips hidden test cases, solution keys, internal rubrics, and upcoming question IDs.
   */
  public sanitizeQuestionForCandidate(
    question: any,
    language: ProgrammingLanguage
  ): SanitizedQuestionView {
    let starterCodeStr = '';
    const starterByLang: Record<string, string> = {};

    const extractMap = (src: any) => {
      if (!src) return;
      if (typeof src.get === 'function') {
        ['python', 'javascript', 'typescript', 'cpp', 'java'].forEach((l) => {
          const v = src.get(l);
          if (v) starterByLang[l] = v;
        });
      } else if (typeof src === 'object') {
        Object.keys(src).forEach((k) => {
          if (typeof src[k] === 'string') starterByLang[k] = src[k];
        });
      }
    };

    extractMap(question.starterCode);
    extractMap(question.starterCodeByLanguage);

    starterCodeStr = starterByLang[language] || starterByLang['python'] || '';

    return {
      id: question._id ? question._id.toString() : '',
      title: question.title,
      description: question.description,
      roundType: question.roundType,
      difficulty: question.difficulty,
      category: question.category,
      topics: question.topics || [],
      publicExamples: (question.publicExamples || []).map((ex: any) => ({
        input: ex.input,
        output: ex.output,
        explanation: ex.explanation
      })),
      starterCode: starterCodeStr,
      starterCodeByLanguage: starterByLang,
      entryPoint: question.entryPoint || question.slug,
      entryPointType: question.entryPointType || 'class_method',
      className: question.className || 'Solution',
      methodName: question.methodName || question.entryPoint,
      parameterNames: question.parameterNames || [],
      parameterTypes: question.parameterTypes || [],
      returnType: question.returnType,
      executionMode: question.executionMode || 'function_call',
      timeLimitMinutes: question.timeLimitMinutes || 25
    };
  }

  /**
   * Constructs the candidate-safe question view for a session.
   * Exposes only the active/current question and progress count.
   */
  public async getCandidateQuestionPayload(
    session: IInterviewSession | any,
    languageOverride?: ProgrammingLanguage
  ): Promise<CandidateQuestionPayload> {
    const questionIds = session.selectedQuestionIds || [];
    const currentIndex = session.currentQuestionIndex || 0;
    const total = questionIds.length;

    if (total === 0 || currentIndex >= total) {
      return {
        currentQuestion: null,
        questionProgress: {
          current: Math.min(currentIndex + 1, Math.max(total, 1)),
          total
        }
      };
    }

    const activeQuestionId = questionIds[currentIndex];
    // Notice: findById does NOT select hiddenTestCases because of schema select: false
    const question = await Question.findById(activeQuestionId);

    if (!question) {
      return {
        currentQuestion: null,
        questionProgress: {
          current: currentIndex + 1,
          total
        }
      };
    }

    const language = languageOverride || session.language || 'python';
    const sanitized = this.sanitizeQuestionForCandidate(question, language);

    return {
      currentQuestion: sanitized,
      questionProgress: {
        current: currentIndex + 1,
        total
      }
    };
  }
}

export const questionSelectionService = new QuestionSelectionService();

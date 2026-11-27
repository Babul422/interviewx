import { Request, Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Profile } from '../models/Profile.js';
import { Question } from '../models/Question.js';
import { InterviewSession, RoundType, DifficultyLevel } from '../models/InterviewSession.js';
import { SessionStartInput } from '../schemas/session.schema.js';
import { livekitService } from '../services/livekit.service.js';
import { questionSelectionService } from '../services/questionSelection.service.js';
import { codeExecutionService, TestCaseInput } from '../services/codeExecution.service.js';
import { interviewLifecycleService } from '../services/interviewLifecycle.service.js';
import crypto from 'crypto';
import {
  BadRequestError,
  ForbiddenError,
  PaymentRequiredError,
  ConflictError,
  NotFoundError,
  ServiceUnavailableError
} from '../errors/AppError.js';

export class SessionController {
  /**
   * Helper: Selects specialized interviewer persona based on round type and difficulty.
   */
  private getInterviewerPersona(
    roundType: RoundType,
    difficulty?: DifficultyLevel
  ): { name: string; role: string; personaId: string } {
    if (difficulty === 'hard') {
      return { personaId: 'vivan', name: 'Vivan Singhania', role: 'Bar-Raiser & Concurrency Lead' };
    }
    if (difficulty === 'medium') {
      return { personaId: 'samarth', name: 'Samarth Rao', role: 'Engineering Director & Systems' };
    }
    switch (roundType) {
      case 'dsa':
        return { personaId: 'arjun', name: 'Arjun Verma', role: 'DSA & Algorithms Lead' };
      case 'resume':
      case 'system_design':
        return { personaId: 'tanya', name: 'Tanya Sen', role: 'Distributed Systems Architect' };
      case 'behavioral':
        return { personaId: 'samarth', name: 'Samarth Rao', role: 'Engineering Director & HR' };
      default:
        return { personaId: 'arjun', name: 'Arjun Verma', role: 'DSA & Algorithms Lead' };
    }
  }

  /**
   * POST /api/v1/sessions/start
   * Atomically reserves candidate entitlement, claims session ownership,
   * runs server-controlled question selection, allocates a LiveKit room,
   * and mints a scoped WebRTC token.
   * Handles idempotent re-entry for existing active sessions.
   */
  public async startSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    const userId = req.user!._id;
    const {
      interviewMode = 'company',
      companyId = 'google',
      targetRole = 'general',
      experienceLevel = 'mid',
      roundType,
      difficulty,
      language,
      durationMinutes,
      transcriptConsent
    } = req.body as SessionStartInput;

    try {
      // 0. Enforce mandatory onboarding completion on backend
      const user = await User.findById(userId);
      if (!user) {
        throw new NotFoundError('User account not found');
      }

      const profile = await Profile.findOne({ userId });
      const isOnboardingComplete = Boolean(user.onboardingCompleted || profile?.onboardingCompleted);

      if (!isOnboardingComplete) {
        throw new ForbiddenError('Candidate onboarding and resume verification must be completed before entering mock interview rooms.');
      }

      // Reconcile user document if profile was confirmed
      if (!user.onboardingCompleted && profile?.onboardingCompleted) {
        user.onboardingCompleted = true;
        user.onboardingCompletedAt = profile.onboardingConfirmedAt || new Date();
        await user.save();
      }

      // 1. Check for existing active session (Idempotent Re-entry)
      const existingSession = await InterviewSession.findOne({
        userId,
        status: { $in: ['created', 'active'] }
      });

      if (existingSession) {
        // Idempotent dispatch check: verify if agent is actively connected in the room. If not, re-dispatch.
        const currentParticipants = await livekitService.listParticipants(existingSession.roomName);
        const isAgentConnected = currentParticipants.some((p) => p.identity.startsWith('agent-'));

        if (!isAgentConnected) {
          try {
            const dispatch = await livekitService.createAgentDispatchWithRetry(
              existingSession.roomName,
              'interview-agent',
              {
                sessionId: existingSession._id.toString(),
                personaId: existingSession.interviewerPersona.toLowerCase().split(' ')[0],
                companyId: existingSession.companyId,
                roundType: existingSession.roundType,
                difficulty: existingSession.difficulty,
                language: existingSession.language
              }
            );
            existingSession.agentDispatchId = dispatch.id;
            existingSession.agentDispatchStatus = 'dispatched';
            existingSession.agentDispatchedAt = new Date();
            existingSession.agentDispatchAttempts = (existingSession.agentDispatchAttempts || 0) + 1;
            await existingSession.save();
          } catch (err: any) {
            console.warn('[SessionController] Re-entry agent dispatch warning:', err?.message || err);
          }
        }

        // Generate a fresh LiveKit token for the existing room without re-charging
        const token = await livekitService.generateToken(existingSession.roomName, req.user!);
        const interviewer = this.getInterviewerPersona(existingSession.roundType, existingSession.difficulty);
        const questionPayload = await questionSelectionService.getCandidateQuestionPayload(existingSession);

        res.status(200).json({
          sessionId: existingSession._id.toString(),
          webrtc: {
            url: env.LIVEKIT_URL,
            livekitUrl: env.LIVEKIT_URL,
            token,
            roomName: existingSession.roomName
          },
          companyId: existingSession.companyId,
          interviewMode: existingSession.interviewMode || 'company',
          targetRole: existingSession.targetRole || 'general',
          experienceLevel: existingSession.experienceLevel || 'mid',
          roundType: existingSession.roundType,
          difficulty: existingSession.difficulty,
          language: existingSession.language,
          interviewer,
          capSeconds: existingSession.capSeconds,
          currentQuestion: questionPayload.currentQuestion,
          questionProgress: questionPayload.questionProgress,
          isReentry: true
        });
        return;
      }

      // 2. Validate round prerequisites (Resume Deep-Dive requires parsed resume)
      if (roundType === 'resume') {
        const profile = await Profile.findOne({ userId });
        if (!profile || !profile.resume || !profile.resume.filename) {
          throw new BadRequestError('A parsed resume is required for the Resume Deep-Dive round. Please upload your resume in your profile.');
        }
      }

      // 3. Pre-generate session identity and room parameters
      const sessionId = new Types.ObjectId();
      const roomName = `room_${sessionId.toString()}`;
      const capSeconds = durationMinutes
        ? durationMinutes * 60
        : (roundType === 'dsa' ? 1500 : roundType === 'resume' ? 1800 : roundType === 'system_design' ? 2700 : 1200);
      const interviewer = this.getInterviewerPersona(roundType, difficulty);
      const now = new Date();
      const leaseExpiry = new Date(now.getTime() + 35 * 60 * 1000); // 35-minute lease

      // 4. Determine entitlement path & perform atomic reservation + ownership claim
      let entitlementType: 'free_trial' | 'credit';
      let reservedUser;

      if (user.freeInterviewStatus === 'available') {
        entitlementType = 'free_trial';

        // Atomic claim: reserve free trial AND claim activeSessionId in one operation
        reservedUser = await User.findOneAndUpdate(
          {
            _id: userId,
            freeInterviewStatus: 'available',
            $or: [
              { activeSessionId: { $exists: false } },
              { activeSessionId: null },
              { reservationExpiresAt: { $lt: now } }
            ]
          },
          {
            $set: {
              freeInterviewStatus: 'reserved',
              activeSessionId: sessionId,
              reservationExpiresAt: leaseExpiry
            }
          },
          { new: true }
        );
      } else if (user.credits > 0) {
        entitlementType = 'credit';

        // Atomic claim: decrement credit, increment reservedCredits AND claim activeSessionId
        reservedUser = await User.findOneAndUpdate(
          {
            _id: userId,
            credits: { $gt: 0 },
            $or: [
              { activeSessionId: { $exists: false } },
              { activeSessionId: null },
              { reservationExpiresAt: { $lt: now } }
            ]
          },
          {
            $inc: { credits: -1, reservedCredits: 1 },
            $set: {
              activeSessionId: sessionId,
              reservationExpiresAt: leaseExpiry
            }
          },
          { new: true }
        );
      } else {
        throw new PaymentRequiredError('No interview credits remaining. Please purchase credits to start an interview.');
      }

      if (!reservedUser) {
        throw new ConflictError('Concurrent session reservation detected or insufficient credits.');
      }

      // 5. Allocate room on dedicated LiveKit server
      try {
        await livekitService.createRoom(roomName, {
          sessionId: sessionId.toString(),
          roundType,
          difficulty,
          language,
          interviewerPersona: interviewer.name
        });
      } catch (lkErr) {
        // Compensate / Rollback entitlement reservation immediately
        if (entitlementType === 'free_trial') {
          await User.updateOne(
            { _id: userId, activeSessionId: sessionId },
            {
              $set: { freeInterviewStatus: 'available' },
              $unset: { activeSessionId: 1, reservationExpiresAt: 1 }
            }
          );
        } else {
          await User.updateOne(
            { _id: userId, activeSessionId: sessionId },
            {
              $inc: { credits: 1, reservedCredits: -1 },
              $unset: { activeSessionId: 1, reservationExpiresAt: 1 }
            }
          );
        }
        throw new ServiceUnavailableError('Failed to allocate real-time interview room. Please try again.');
      }

      // 6. Server-Side Question Selection (Interviewer Controlled) & Session Persistence
      const selection = await questionSelectionService.selectQuestionsForSession({
        userId,
        interviewMode,
        companyId,
        targetRole,
        experienceLevel,
        roundType,
        difficulty,
        language,
        durationMinutes: Math.round(capSeconds / 60)
      });

      const isConsentGranted = transcriptConsent === true;
      try {
        await InterviewSession.create({
          _id: sessionId,
          userId,
          roomName,
          companyId,
          interviewMode,
          targetRole,
          experienceLevel,
          selectionSeed: selection.seed,
          selectedQuestionIds: selection.selectedQuestionIds,
          currentQuestionIndex: 0,
          roundType,
          difficulty,
          language,
          interviewerPersona: interviewer.name,
          capSeconds,
          status: 'created',
          currentStage: 'introduction',
          stageTimestamps: {
            introductionStartedAt: new Date()
          },
          entitlementType,
          entitlementStatus: 'reserved',
          reservationExpiresAt: leaseExpiry,
          agentDispatchStatus: 'pending',
          transcriptConsent: isConsentGranted,
          transcriptConsentAt: isConsentGranted ? new Date() : undefined,
          turnsCount: 0
        });
      } catch (dbErr) {
        // Rollback LiveKit room and User reservation on database error
        await livekitService.deleteRoom(roomName);
        if (entitlementType === 'free_trial') {
          await User.updateOne(
            { _id: userId, activeSessionId: sessionId },
            {
              $set: { freeInterviewStatus: 'available' },
              $unset: { activeSessionId: 1, reservationExpiresAt: 1 }
            }
          );
        } else {
          await User.updateOne(
            { _id: userId, activeSessionId: sessionId },
            {
              $inc: { credits: 1, reservedCredits: -1 },
              $unset: { activeSessionId: 1, reservationExpiresAt: 1 }
            }
          );
        }
        throw dbErr;
      }

      // 7. Explicitly dispatch AI Voice Agent to the room with retry and rollback protection
      try {
        const dispatchMetadata = {
          sessionId: sessionId.toString(),
          personaId: interviewer.personaId,
          companyId,
          roundType,
          difficulty,
          language
        };

        const dispatch = await livekitService.createAgentDispatchWithRetry(
          roomName,
          'interview-agent',
          dispatchMetadata
        );

        await InterviewSession.updateOne(
          { _id: sessionId },
          {
            $set: {
              agentDispatchId: dispatch.id,
              agentDispatchStatus: 'dispatched',
              agentDispatchedAt: new Date(),
              agentDispatchAttempts: 1
            }
          }
        );
      } catch (dispatchErr: any) {
        console.error(
          `[SessionController] Agent dispatch failed for room ${roomName}:`,
          dispatchErr?.message || dispatchErr
        );

        // Compensate / Rollback LiveKit room, session, and user entitlement immediately!
        await livekitService.deleteRoom(roomName);
        await InterviewSession.updateOne(
          { _id: sessionId },
          {
            $set: {
              status: 'failed',
              agentDispatchStatus: 'failed',
              agentDispatchError: dispatchErr?.message || 'Failed to dispatch interview agent'
            }
          }
        );

        if (entitlementType === 'free_trial') {
          await User.updateOne(
            { _id: userId, activeSessionId: sessionId },
            {
              $set: { freeInterviewStatus: 'available' },
              $unset: { activeSessionId: 1, reservationExpiresAt: 1 }
            }
          );
        } else {
          await User.updateOne(
            { _id: userId, activeSessionId: sessionId },
            {
              $inc: { credits: 1, reservedCredits: -1 },
              $unset: { activeSessionId: 1, reservationExpiresAt: 1 }
            }
          );
        }

        throw new ServiceUnavailableError(
          'AI Interviewer could not be assigned to the session. Your credit has been preserved. Please try again.'
        );
      }

      // 8. Mint candidate LiveKit access token
      const token = await livekitService.generateToken(roomName, req.user!);

      const activeQuestion = selection.selectedQuestions[0];
      const sanitizedQuestion = activeQuestion
        ? questionSelectionService.sanitizeQuestionForCandidate(activeQuestion, language)
        : null;

      res.status(200).json({
        sessionId: sessionId.toString(),
        webrtc: {
          url: env.LIVEKIT_URL,
          livekitUrl: env.LIVEKIT_URL,
          token,
          roomName
        },
        companyId,
        interviewMode,
        targetRole,
        experienceLevel,
        roundType,
        difficulty,
        language,
        interviewer,
        capSeconds,
        currentQuestion: sanitizedQuestion,
        questionProgress: {
          current: 1,
          total: selection.selectedQuestionIds.length
        },
        currentStage: 'introduction',
        isReentry: false
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/sessions
   * Returns authenticated candidate's interview session history.
   */
  public async getSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!._id;
      const sessions = await InterviewSession.find({ userId })
        .sort({ createdAt: -1 })
        .select('_id companyId interviewMode targetRole experienceLevel roundType difficulty language interviewerPersona status capSeconds elapsedSeconds startedAt completedAt createdAt');

      res.status(200).json({ sessions });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/sessions/:id
   * Returns details for a single interview session, including current interviewer-assigned question.
   * Strips upcoming question IDs and hidden test cases to protect interview confidentiality.
   */
  public async getSessionById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!._id;
      const { id } = req.params;

      if (!Types.ObjectId.isValid(id)) {
        throw new BadRequestError('Invalid session ID format');
      }

      const session = await InterviewSession.findOne({ _id: id, userId });
      if (!session) {
        throw new NotFoundError('Interview session not found');
      }

      let webrtcToken: string | undefined;
      if (session.status === 'created' || session.status === 'active') {
        webrtcToken = await livekitService.generateToken(session.roomName, req.user!);
      }

      const questionPayload = await questionSelectionService.getCandidateQuestionPayload(session);

      // Sanitize session object: hide selectedQuestionIds and selectionSeed from candidate view
      const sessionObj: Record<string, any> = session.toObject();
      delete sessionObj.selectedQuestionIds;
      delete sessionObj.selectionSeed;
      if (session.candidateCode) {
        sessionObj.candidateCode = Object.fromEntries(session.candidateCode);
      }

      res.status(200).json({
        session: sessionObj,
        currentStage: session.currentStage || (session.status === 'completed' ? 'feedback' : 'introduction'),
        currentQuestion: questionPayload.currentQuestion,
        questionProgress: questionPayload.questionProgress,
        feedback: session.feedback || null,
        webrtc: webrtcToken
          ? {
              url: env.LIVEKIT_URL,
              token: webrtcToken,
              roomName: session.roomName
            }
          : undefined
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/sessions/:id/run-code
   * Executes candidate code against public example test cases or custom input in isolated sandbox.
   * Never executes inside Express.
   */
  public async runCode(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user!._id;
      const { code, language, customInput } = req.body;

      if (!Types.ObjectId.isValid(id)) {
        throw new BadRequestError('Invalid session ID format');
      }

      const session = await InterviewSession.findOne({ _id: id, userId });
      if (!session) {
        throw new NotFoundError('Interview session not found');
      }

      if (session.status === 'completed' || session.status === 'abandoned') {
        throw new ForbiddenError(`Cannot run code: interview session has already ended (${session.status})`);
      }

      const normLang = codeExecutionService.validateCode(code, language || session.language || 'python');

      // Fetch active question
      let testCases: TestCaseInput[] = [];
      const activeQuestionId = session.selectedQuestionIds?.[session.currentQuestionIndex];
      let question;
      if (activeQuestionId) {
        question = await Question.findById(activeQuestionId);
      }

      if (customInput && typeof customInput === 'string' && customInput.trim()) {
        testCases = [
          {
            id: 1,
            name: 'Custom Input',
            input: customInput.trim(),
            expectedOutput: ''
          }
        ];
      } else if (question && question.publicExamples && question.publicExamples.length > 0) {
        testCases = question.publicExamples.map((ex, idx) => ({
          id: idx + 1,
          name: `Example ${idx + 1}`,
          input: ex.input,
          expectedOutput: ex.output
        }));
      } else {
        // Fallback default test case if question has no public examples
        testCases = [
          {
            id: 1,
            name: 'Default Test',
            input: '',
            expectedOutput: ''
          }
        ];
      }

      const meta = question
        ? {
            entryPoint: question.entryPoint || question.slug,
            entryPointType: question.entryPointType || 'class_method',
            className: question.className || 'Solution',
            methodName: question.methodName || question.entryPoint,
            parameterNames: question.parameterNames,
            parameterTypes: question.parameterTypes,
            returnType: question.returnType,
            executionMode: question.executionMode || 'function_call'
          }
        : undefined;

      const result = await codeExecutionService.executeTestCases(code, normLang, testCases, meta);

      // Asynchronously persist candidate draft code (both per-question-lang and per-lang)
      if (!session.candidateCode) {
        session.candidateCode = new Map();
      }
      if (activeQuestionId) {
        session.candidateCode.set(`${activeQuestionId}_${normLang}`, code);
      }
      session.candidateCode.set(normLang, code);
      await session.save();

      res.status(200).json({
        runId: result.runId,
        passedCount: result.passedCount,
        totalCount: result.totalCount,
        allPassed: result.allPassed,
        executionTimeMs: result.totalExecutionTimeMs,
        compileError: result.compileError,
        cases: result.cases
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/sessions/:id/submit-code
   * Evaluates candidate code against hidden/evaluation test cases in sandbox.
   * Strictly never leaks hidden test cases, expected outputs, or secret keys to client.
   */
  public async submitCode(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user!._id;
      const { code, language } = req.body;

      if (!Types.ObjectId.isValid(id)) {
        throw new BadRequestError('Invalid session ID format');
      }

      const session = await InterviewSession.findOne({ _id: id, userId });
      if (!session) {
        throw new NotFoundError('Interview session not found');
      }

      if (session.status === 'completed' || session.status === 'abandoned') {
        throw new ForbiddenError(`Cannot submit code: interview session has already ended (${session.status})`);
      }

      const normLang = codeExecutionService.validateCode(code, language || session.language || 'python');

      // Fetch active question WITH hidden test cases (select: false in schema requires explicit selection)
      const activeQuestionId = session.selectedQuestionIds?.[session.currentQuestionIndex];
      if (!activeQuestionId) {
        throw new BadRequestError('No active question assigned for this interview session');
      }

      const question = await Question.findById(activeQuestionId).select('+hiddenTestCases');
      if (!question) {
        throw new NotFoundError('Active question not found');
      }

      // Fail closed: mandatory hidden evaluation test cases check
      if (!question.hiddenTestCases || question.hiddenTestCases.length === 0) {
        throw new ServiceUnavailableError(
          'Evaluation configuration error: This question lacks required hidden evaluation test cases. Submission cannot be evaluated.'
        );
      }

      // Prepare comprehensive evaluation suite: includes BOTH public examples AND hidden tests
      const publicCases: TestCaseInput[] = (question.publicExamples || []).map((ex, idx) => ({
        id: idx + 1,
        name: `Public Example ${idx + 1}`,
        input: ex.input,
        expectedOutput: ex.output
      }));

      const hiddenCases: TestCaseInput[] = question.hiddenTestCases.map((tc, idx) => ({
        id: publicCases.length + idx + 1,
        name: `Evaluation Test ${idx + 1}`,
        input: tc.input,
        expectedOutput: tc.expectedOutput
      }));

      const evalTestCases: TestCaseInput[] = [...publicCases, ...hiddenCases];

      const meta = {
        entryPoint: question.entryPoint || question.slug,
        entryPointType: question.entryPointType || 'class_method',
        className: question.className || 'Solution',
        methodName: question.methodName || question.entryPoint,
        parameterNames: question.parameterNames,
        parameterTypes: question.parameterTypes,
        returnType: question.returnType,
        executionMode: question.executionMode || 'function_call'
      };

      const result = await codeExecutionService.executeTestCases(code, normLang, evalTestCases, meta);

      const submissionId = `sub_${crypto.randomBytes(8).toString('hex')}`;
      const totalCount = evalTestCases.length;
      const passedCount = result.passedCount;
      const allPassed = result.allPassed && passedCount === totalCount;
      const score = totalCount > 0 ? Math.round((passedCount / totalCount) * 100) : 0;

      const status = result.compileError
        ? 'COMPILE_ERROR'
        : allPassed
        ? 'ACCEPTED'
        : 'WRONG_ANSWER';

      // Record submission record in session document
      if (!session.submissions) {
        session.submissions = [];
      }
      session.submissions.push({
        submissionId,
        questionId: activeQuestionId,
        language: normLang,
        code,
        passedCount,
        totalCount,
        allPassed,
        score,
        status,
        submittedAt: new Date()
      });

      if (!session.candidateCode) {
        session.candidateCode = new Map();
      }
      session.candidateCode.set(`${activeQuestionId}_${normLang}`, code);
      session.candidateCode.set(normLang, code);
      await session.save();

      // SECURITY GUARANTEE: Never leak hidden test cases, inputs, or expected outputs
      res.status(200).json({
        submissionId,
        passedCount,
        totalCount,
        allPassed,
        score,
        status,
        executionTimeMs: result.totalExecutionTimeMs,
        compileError: result.compileError ? 'Compilation failed. Please inspect your syntax and types.' : undefined,
        message: allPassed
          ? `Solution Accepted! All ${totalCount} evaluation test cases passed.`
          : result.compileError
          ? 'Compilation Error encountered.'
          : `Wrong Answer: Passed ${passedCount} of ${totalCount} evaluation test cases.`
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PUT /api/v1/sessions/:id/code
   * Persists candidate draft code for the session so work is not lost on reload.
   */
  public async saveDraftCode(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user!._id;
      const { code, language } = req.body;

      if (!Types.ObjectId.isValid(id)) {
        throw new BadRequestError('Invalid session ID format');
      }

      const session = await InterviewSession.findOne({ _id: id, userId });
      if (!session) {
        throw new NotFoundError('Interview session not found');
      }

      if (typeof code === 'string' && language) {
        if (!session.candidateCode) {
          session.candidateCode = new Map();
        }
        const activeQuestionId = session.selectedQuestionIds?.[session.currentQuestionIndex];
        const normLang = language.toLowerCase();
        if (activeQuestionId) {
          session.candidateCode.set(`${activeQuestionId}_${normLang}`, code);
        }
        session.candidateCode.set(normLang, code);
        await session.save();
      }

      res.status(200).json({ success: true });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/sessions/:id/stage
   * Transitions interview session to target stage (introduction -> live_coding -> feedback -> completed).
   */
  public async transitionStage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user!._id;
      const { stage } = req.body;

      if (!Types.ObjectId.isValid(id)) {
        throw new BadRequestError('Invalid session ID format');
      }

      if (!stage) {
        throw new BadRequestError('Target stage is required');
      }

      const session = await InterviewSession.findOne({ _id: id, userId });
      if (!session) {
        throw new NotFoundError('Interview session not found');
      }

      const result = await interviewLifecycleService.transitionStage(session, stage);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/sessions/:id/next-question
   * Advances interview to the next assigned question (controlled by Question Engine).
   */
  public async advanceQuestion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user!._id;

      if (!Types.ObjectId.isValid(id)) {
        throw new BadRequestError('Invalid session ID format');
      }

      const session = await InterviewSession.findOne({ _id: id, userId });
      if (!session) {
        throw new NotFoundError('Interview session not found');
      }

      const result = await interviewLifecycleService.advanceQuestion(session);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/sessions/:id/complete
   * Concludes the interview cleanly, settles entitlements, and generates structured feedback.
   */
  public async completeSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user!._id;
      const { reason } = req.body || {};

      if (!Types.ObjectId.isValid(id)) {
        throw new BadRequestError('Invalid session ID format');
      }

      const session = await InterviewSession.findOne({ _id: id, userId });
      if (!session) {
        throw new NotFoundError('Interview session not found');
      }

      const result = await interviewLifecycleService.completeInterview(session, reason);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/sessions/:id/feedback
   * Returns structured interview feedback report.
   * Only accessible once session is completed (prevents premature access).
   */
  public async getFeedback(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user!._id;

      if (!Types.ObjectId.isValid(id)) {
        throw new BadRequestError('Invalid session ID format');
      }

      const session = await InterviewSession.findOne({ _id: id, userId });
      if (!session) {
        throw new NotFoundError('Interview session not found');
      }

      if (session.status !== 'completed' && session.currentStage !== 'feedback') {
        throw new ForbiddenError('Feedback scorecard is only accessible once the interview has been concluded');
      }

      if (!session.feedback) {
        session.feedback = await interviewLifecycleService.generateFeedback(session);
        await session.save();
      }

      res.status(200).json({
        sessionId: session._id.toString(),
        feedback: session.feedback
      });
    } catch (error) {
      next(error);
    }
  }
}

export const sessionController = new SessionController();


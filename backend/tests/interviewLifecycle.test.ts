import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/database.js';
import { User } from '../src/models/User.js';
import { Session } from '../src/models/Session.js';
import { Question } from '../src/models/Question.js';
import { InterviewSession, IInterviewSession } from '../src/models/InterviewSession.js';
import { sessionService } from '../src/services/session.service.js';

describe('InterviewX — Complete Interview Lifecycle Suite (/api/v1/sessions)', () => {
  let mongoServer: MongoMemoryServer;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDB({ uri: mongoServer.getUri() });
  });

  afterAll(async () => {
    await disconnectDB();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    await User.deleteMany({});
    await Session.deleteMany({});
    await Question.deleteMany({});
    await InterviewSession.deleteMany({});
  });

  async function createCandidateAuth(overrides?: Partial<any>) {
    const email = overrides?.email || `candidate.${Date.now()}.${Math.random().toString(36).substring(7)}@test.com`;
    const user = await User.create({
      googleId: `google-${email}`,
      email,
      fullName: overrides?.fullName || 'FAANG Candidate',
      credits: overrides?.credits !== undefined ? overrides.credits : 3,
      reservedCredits: overrides?.reservedCredits || 0,
      freeInterviewStatus: overrides?.freeInterviewStatus || 'available',
      phoneVerified: true,
      onboardingCompleted: true,
      onboardingCompletedAt: new Date(),
      ...overrides
    });

    const { sessionToken, csrfToken } = await sessionService.createSession(user._id);
    const cookies = [`session_token=${sessionToken}`, `csrf_token=${csrfToken}`];

    return { user, cookies, csrfToken };
  }

  async function seedQuestions(): Promise<[any, any]> {
    const q1 = await Question.create({
      title: 'Longest Substring Without Repeating Characters',
      slug: 'longest-substring-without-repeating-characters',
      description: 'Given a string s, find the length of the longest substring without repeating characters.',
      roundType: 'dsa',
      difficulty: 'medium',
      category: 'algorithms',
      topics: ['strings', 'sliding-window'],
      companies: ['amazon', 'google'],
      roles: ['backend', 'general'],
      experienceLevels: ['mid', 'senior'],
      supportedLanguages: ['python'],
      entryPoint: 'lengthOfLongestSubstring',
      entryPointType: 'class_method',
      className: 'Solution',
      methodName: 'lengthOfLongestSubstring',
      parameterNames: ['s'],
      parameterTypes: ['string'],
      returnType: 'int',
      starterCode: {
        python: 'class Solution:\n    def lengthOfLongestSubstring(self, s: str) -> int:\n        pass\n'
      },
      starterCodeByLanguage: {
        python: 'class Solution:\n    def lengthOfLongestSubstring(self, s: str) -> int:\n        pass\n'
      },
      publicExamples: [
        { input: 's = "abcabcbb"', output: '3', explanation: 'The answer is "abc", with the length of 3.' },
        { input: 's = "bbbbb"', output: '1', explanation: 'The answer is "b", with the length of 1.' }
      ],
      hiddenTestCases: [
        { id: 1, name: 'Hidden 1', input: 's = "pwwkew"', expectedOutput: '3' },
        { id: 2, name: 'Hidden 2', input: 's = ""', expectedOutput: '0' },
        { id: 3, name: 'Hidden 3', input: 's = "abba"', expectedOutput: '2' }
      ]
    });

    const q2 = await Question.create({
      title: 'Two Sum',
      slug: 'two-sum',
      description: 'Given an array of integers nums and an integer target, return indices of the two numbers that add up to target.',
      roundType: 'dsa',
      difficulty: 'easy',
      category: 'algorithms',
      topics: ['arrays', 'hash-map'],
      companies: ['google', 'meta'],
      roles: ['backend', 'general'],
      experienceLevels: ['entry', 'mid'],
      supportedLanguages: ['python'],
      entryPoint: 'twoSum',
      entryPointType: 'class_method',
      className: 'Solution',
      methodName: 'twoSum',
      parameterNames: ['nums', 'target'],
      parameterTypes: ['list[int]', 'int'],
      returnType: 'list[int]',
      starterCode: {
        python: 'class Solution:\n    def twoSum(self, nums: List[int], target: int) -> List[int]:\n        pass\n'
      },
      starterCodeByLanguage: {
        python: 'class Solution:\n    def twoSum(self, nums: List[int], target: int) -> List[int]:\n        pass\n'
      },
      publicExamples: [
        { input: 'nums = [2,7,11,15], target = 9', output: '[0,1]', explanation: 'nums[0] + nums[1] == 9' }
      ],
      hiddenTestCases: [
        { id: 1, name: 'Hidden 1', input: 'nums = [3,2,4], target = 6', expectedOutput: '[1,2]' }
      ]
    });

    return [q1, q2];
  }

  async function createActiveSession(user: any, questions: any[], overrides?: Partial<IInterviewSession>) {
    const session = await InterviewSession.create({
      userId: user._id,
      roomName: overrides?.roomName || `room_test_${Date.now()}_${Math.random().toString(36).substring(7)}`,
      companyId: 'google',
      roundType: 'dsa',
      difficulty: 'medium',
      language: 'python',
      interviewerPersona: 'Samarth Rao',
      status: overrides?.status || 'created',
      currentStage: overrides?.currentStage || 'introduction',
      currentQuestionIndex: 0,
      selectedQuestionIds: questions.map((q) => q._id),
      capSeconds: 2700,
      elapsedSeconds: 0,
      entitlementType: 'free_trial',
      entitlementStatus: 'reserved',
      reservationExpiresAt: overrides?.reservationExpiresAt || new Date(Date.now() + 2700 * 1000),
      stageTimestamps: {
        introductionStartedAt: new Date()
      },
      ...overrides
    });

    await User.findByIdAndUpdate(user._id, {
      activeSessionId: session._id,
      reservationExpiresAt: new Date(Date.now() + 2700 * 1000)
    });

    return session;
  }

  // =========================================================================
  // 1. Stage State Machine & Transition Validation
  // =========================================================================
  describe('Stage State Machine (/api/v1/sessions/:id/stage)', () => {
    it('should start newly created session in introduction stage', async () => {
      const { user, cookies } = await createCandidateAuth();
      const [q1, q2] = await seedQuestions();
      const session = await createActiveSession(user, [q1, q2]);

      const res = await request(app)
        .get(`/api/v1/sessions/${session._id}`)
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.currentStage).toBe('introduction');
      expect(res.body.session.status).toBe('created');
    });

    it('should transition from introduction to live_coding successfully', async () => {
      const { user, cookies, csrfToken } = await createCandidateAuth();
      const [q1, q2] = await seedQuestions();
      const session = await createActiveSession(user, [q1, q2]);

      const res = await request(app)
        .post(`/api/v1/sessions/${session._id}/stage`)
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({ stage: 'live_coding' });

      expect(res.status).toBe(200);
      expect(res.body.currentStage).toBe('live_coding');

      // Verify DB persistence
      const updated = await InterviewSession.findById(session._id);
      expect(updated?.currentStage).toBe('live_coding');
      expect(updated?.status).toBe('active');
      expect(updated?.stageTimestamps?.codingStartedAt).toBeDefined();
    });

    it('should handle idempotent transition to current stage without error', async () => {
      const { user, cookies, csrfToken } = await createCandidateAuth();
      const [q1, q2] = await seedQuestions();
      const session = await createActiveSession(user, [q1, q2], {
        currentStage: 'live_coding',
        status: 'active'
      });

      const res = await request(app)
        .post(`/api/v1/sessions/${session._id}/stage`)
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({ stage: 'live_coding' });

      expect(res.status).toBe(200);
      expect(res.body.currentStage).toBe('live_coding');
    });

    it('should reject invalid stage jump (e.g. introduction -> feedback directly)', async () => {
      const { user, cookies, csrfToken } = await createCandidateAuth();
      const [q1, q2] = await seedQuestions();
      const session = await createActiveSession(user, [q1, q2], {
        currentStage: 'introduction',
        status: 'created'
      });

      const res = await request(app)
        .post(`/api/v1/sessions/${session._id}/stage`)
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({ stage: 'feedback' });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Invalid stage transition');
    });

    it('should reject transitions attempting to revert terminal state', async () => {
      const { user, cookies, csrfToken } = await createCandidateAuth();
      const [q1, q2] = await seedQuestions();
      const session = await createActiveSession(user, [q1, q2], {
        currentStage: 'completed',
        status: 'completed'
      });

      const res = await request(app)
        .post(`/api/v1/sessions/${session._id}/stage`)
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({ stage: 'introduction' });

      expect(res.status).toBe(403);
      expect(res.body.message).toContain('terminal state');
    });

    it('should reject stage transition requests missing target stage', async () => {
      const { user, cookies, csrfToken } = await createCandidateAuth();
      const [q1, q2] = await seedQuestions();
      const session = await createActiveSession(user, [q1, q2]);

      const res = await request(app)
        .post(`/api/v1/sessions/${session._id}/stage`)
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Target stage is required');
    });
  });

  // =========================================================================
  // 2. Question Progression (Interviewer Control)
  // =========================================================================
  describe('Question Progression (/api/v1/sessions/:id/next-question)', () => {
    it('should reject question advancement when session is in introduction stage', async () => {
      const { user, cookies, csrfToken } = await createCandidateAuth();
      const [q1, q2] = await seedQuestions();
      const session = await createActiveSession(user, [q1, q2], {
        currentStage: 'introduction',
        status: 'created'
      });

      const res = await request(app)
        .post(`/api/v1/sessions/${session._id}/next-question`)
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken);

      expect(res.status).toBe(403);
      expect(res.body.message).toContain('only be advanced during active live coding');
    });

    it('should advance to next question when in live_coding', async () => {
      const { user, cookies, csrfToken } = await createCandidateAuth();
      const [q1, q2] = await seedQuestions();
      const session = await createActiveSession(user, [q1, q2], {
        currentStage: 'live_coding',
        status: 'active'
      });

      const res = await request(app)
        .post(`/api/v1/sessions/${session._id}/next-question`)
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken);

      expect(res.status).toBe(200);
      expect(res.body.questionIndex).toBe(2);
      expect(res.body.totalQuestions).toBe(2);
      expect(res.body.question.title).toBe(q2.title);

      // Verify DB updated
      const updated = await InterviewSession.findById(session._id);
      expect(updated?.currentQuestionIndex).toBe(1);
    });

    it('should reject advanceQuestion when all assigned questions completed', async () => {
      const { user, cookies, csrfToken } = await createCandidateAuth();
      const [q1, q2] = await seedQuestions();
      const session = await createActiveSession(user, [q1, q2], {
        currentStage: 'live_coding',
        status: 'active',
        currentQuestionIndex: 1 // Already on final question
      });

      const res = await request(app)
        .post(`/api/v1/sessions/${session._id}/next-question`)
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken);

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('already been completed');
    });
  });

  // =========================================================================
  // 3. Complete Interview & Entitlement Settlement
  // =========================================================================
  describe('Interview Completion & Entitlement Settlement (/api/v1/sessions/:id/complete)', () => {
    it('should complete free trial interview, settle trial status to used, and generate feedback', async () => {
      const { user, cookies, csrfToken } = await createCandidateAuth({
        freeInterviewStatus: 'available'
      });
      const [q1, q2] = await seedQuestions();
      const session = await createActiveSession(user, [q1, q2], {
        currentStage: 'live_coding',
        status: 'active',
        entitlementType: 'free_trial',
        entitlementStatus: 'reserved',
        submissions: [
          {
            submissionId: 'sub-test-1',
            questionId: q1._id,
            language: 'python',
            code: 'class Solution:\n    def lengthOfLongestSubstring(self, s: str) -> int:\n        return 3',
            status: 'ACCEPTED',
            score: 100,
            passedCount: 10,
            totalCount: 10,
            allPassed: true,
            submittedAt: new Date()
          }
        ]
      });

      const res = await request(app)
        .post(`/api/v1/sessions/${session._id}/complete`)
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({ reason: 'candidate_concluded' });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('completed');
      expect(res.body.feedback).toBeDefined();
      expect(res.body.feedback.overallScore).toBeGreaterThanOrEqual(90);
      expect(res.body.feedback.recommendation).toBe('Strong Hire');
      expect(res.body.feedback.measuredMetrics.bestScore).toBe(100);

      // Verify Session DB state
      const updatedSession = await InterviewSession.findById(session._id);
      expect(updatedSession?.status).toBe('completed');
      expect(updatedSession?.currentStage).toBe('feedback');
      expect(updatedSession?.entitlementStatus).toBe('settled');

      // Verify User Entitlement settled
      const updatedUser = await User.findById(user._id);
      expect(updatedUser?.freeInterviewStatus).toBe('used');
      expect(updatedUser?.activeSessionId).toBeUndefined();
    });

    it('should settle reserved credit candidate on completion', async () => {
      const { user, cookies, csrfToken } = await createCandidateAuth({
        credits: 5,
        reservedCredits: 1,
        freeInterviewStatus: 'used'
      });
      const [q1] = await seedQuestions();
      const session = await createActiveSession(user, [q1], {
        currentStage: 'live_coding',
        status: 'active',
        entitlementType: 'credit',
        entitlementStatus: 'reserved'
      });

      const res = await request(app)
        .post(`/api/v1/sessions/${session._id}/complete`)
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken);

      expect(res.status).toBe(200);

      const updatedUser = await User.findById(user._id);
      expect(updatedUser?.reservedCredits).toBe(0);
      expect(updatedUser?.activeSessionId).toBeUndefined();
    });

    it('should be completely idempotent when called multiple times', async () => {
      const { user, cookies, csrfToken } = await createCandidateAuth({
        credits: 3,
        reservedCredits: 1,
        freeInterviewStatus: 'used'
      });
      const [q1] = await seedQuestions();
      const session = await createActiveSession(user, [q1], {
        currentStage: 'live_coding',
        status: 'active',
        entitlementType: 'credit',
        entitlementStatus: 'reserved'
      });

      // Call 1
      const res1 = await request(app)
        .post(`/api/v1/sessions/${session._id}/complete`)
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken);
      expect(res1.status).toBe(200);

      // Call 2
      const res2 = await request(app)
        .post(`/api/v1/sessions/${session._id}/complete`)
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken);
      expect(res2.status).toBe(200);
      expect(res2.body.feedback.overallScore).toBe(res1.body.feedback.overallScore);

      // Credits should not be deducted twice
      const updatedUser = await User.findById(user._id);
      expect(updatedUser?.reservedCredits).toBe(0);
    });
  });

  // =========================================================================
  // 4. Structured FAANG Feedback Report & Privacy
  // =========================================================================
  describe('Feedback Access Control & Information Leak Prevention (/api/v1/sessions/:id/feedback)', () => {
    it('should strictly reject feedback access when session is in introduction stage', async () => {
      const { user, cookies } = await createCandidateAuth();
      const [q1] = await seedQuestions();
      const session = await createActiveSession(user, [q1], {
        currentStage: 'introduction',
        status: 'created'
      });

      const res = await request(app)
        .get(`/api/v1/sessions/${session._id}/feedback`)
        .set('Cookie', cookies);

      expect(res.status).toBe(403);
      expect(res.body.message).toContain('only accessible once the interview has been concluded');
    });

    it('should strictly reject feedback access when session is in live_coding stage', async () => {
      const { user, cookies } = await createCandidateAuth();
      const [q1] = await seedQuestions();
      const session = await createActiveSession(user, [q1], {
        currentStage: 'live_coding',
        status: 'active'
      });

      const res = await request(app)
        .get(`/api/v1/sessions/${session._id}/feedback`)
        .set('Cookie', cookies);

      expect(res.status).toBe(403);
      expect(res.body.message).toContain('only accessible once the interview has been concluded');
    });

    it('should return complete structured feedback with measured metrics vs competencies once completed', async () => {
      const { user, cookies, csrfToken } = await createCandidateAuth();
      const [q1] = await seedQuestions();
      const session = await createActiveSession(user, [q1], {
        currentStage: 'live_coding',
        status: 'active',
        submissions: [
          {
            submissionId: 'sub-test-1',
            questionId: q1._id,
            language: 'python',
            code: 'class Solution:\n    def lengthOfLongestSubstring(self, s: str) -> int:\n        return 3',
            status: 'ACCEPTED',
            score: 100,
            passedCount: 10,
            totalCount: 10,
            allPassed: true,
            submittedAt: new Date()
          }
        ]
      });

      // Complete session
      await request(app)
        .post(`/api/v1/sessions/${session._id}/complete`)
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken);

      // Now query feedback
      const res = await request(app)
        .get(`/api/v1/sessions/${session._id}/feedback`)
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      const { feedback } = res.body;

      // Check top-level executive fields
      expect(feedback.overallScore).toBeGreaterThanOrEqual(90);
      expect(feedback.recommendation).toBe('Strong Hire');
      expect(feedback.summary.length).toBeGreaterThan(20);
      expect(feedback.competencies.communication.summary).toContain('Samarth Rao');

      // Check objective measured metrics
      expect(feedback.measuredMetrics).toBeDefined();
      expect(feedback.measuredMetrics.bestScore).toBe(100);
      expect(feedback.measuredMetrics.passedTests).toBe(10);
      expect(feedback.measuredMetrics.totalEvaluationTests).toBe(10);
      expect(feedback.measuredMetrics.totalSubmissions).toBe(1);

      // Check qualitative core competencies
      expect(feedback.competencies).toBeDefined();
      expect(feedback.competencies.problemSolving.score).toBeGreaterThanOrEqual(80);
      expect(feedback.competencies.codeQuality.score).toBeGreaterThanOrEqual(80);
      expect(feedback.competencies.communication.score).toBeGreaterThanOrEqual(80);
      expect(feedback.competencies.complexityAnalysis.score).toBeGreaterThanOrEqual(80);

      // Check qualitative insights
      expect(feedback.keyStrengths.length).toBeGreaterThan(0);
      expect(feedback.areasForImprovement.length).toBeGreaterThan(0);
      expect(feedback.actionableAdvice.length).toBeGreaterThan(0);

      // SECURITY AUDIT: Verify hidden test cases or raw test inputs/outputs are NEVER leaked
      const feedbackString = JSON.stringify(feedback);
      expect(feedbackString).not.toContain('hiddenTestCases');
      expect(feedbackString).not.toContain('s = "abba"');
      expect(feedbackString).not.toContain('s = "pwwkew"');
    });

    it('should reject unauthorized candidate trying to view another candidate feedback', async () => {
      const candidate1 = await createCandidateAuth({ email: 'c1@test.com' });
      const candidate2 = await createCandidateAuth({ email: 'c2@test.com' });
      const [q1] = await seedQuestions();
      const session = await createActiveSession(candidate1.user, [q1], {
        currentStage: 'feedback',
        status: 'completed'
      });

      const res = await request(app)
        .get(`/api/v1/sessions/${session._id}/feedback`)
        .set('Cookie', candidate2.cookies);

      expect(res.status).toBe(404);
      expect(res.body.message).toContain('Interview session not found');
    });
  });
});

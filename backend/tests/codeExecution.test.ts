import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Types } from 'mongoose';
import { app } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/database.js';
import { User } from '../src/models/User.js';
import { Session } from '../src/models/Session.js';
import { Question } from '../src/models/Question.js';
import { InterviewSession } from '../src/models/InterviewSession.js';
import { sessionService } from '../src/services/session.service.js';
import { codeExecutionService } from '../src/services/codeExecution.service.js';

describe('Stage 2: Secure Compiler Backend & Code Execution (/api/v1/sessions/:id/run-code & submit-code)', () => {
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

  async function createCandidateAuth() {
    const user = await User.create({
      googleId: 'google-candidate-123',
      email: 'candidate.code@test.com',
      fullName: 'Coding Candidate',
      credits: 5,
      freeInterviewStatus: 'available',
      phoneVerified: true
    });

    const { sessionToken, csrfToken } = await sessionService.createSession(user._id);
    const cookies = [`session_token=${sessionToken}`, `csrf_token=${csrfToken}`];

    return { user, cookies, csrfToken };
  }

  async function seedTestQuestion() {
    return await Question.create({
      title: 'Two Sum Problem',
      slug: 'two-sum-problem',
      description: 'Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.',
      roundType: 'dsa',
      difficulty: 'easy',
      category: 'algorithms',
      topics: ['Arrays', 'Hash Map'],
      companies: ['google', 'amazon'],
      supportedLanguages: ['python', 'javascript', 'cpp', 'java'],
      starterCode: {
        python: 'def twoSum(nums, target):\n    # write code here\n    pass',
        javascript: 'function twoSum(nums, target) {\n    // write code here\n}'
      },
      publicExamples: [
        {
          input: '[[2, 7, 11, 15], 9]',
          output: '[0, 1]',
          explanation: 'nums[0] + nums[1] == 9, return [0, 1]'
        },
        {
          input: '[[3, 2, 4], 6]',
          output: '[1, 2]',
          explanation: 'nums[1] + nums[2] == 6, return [1, 2]'
        }
      ],
      hiddenTestCases: [
        {
          input: '[[3, 3], 6]',
          expectedOutput: '[0, 1]',
          isSecret: true
        },
        {
          input: '[[1, 5, 8, 3], 11]',
          expectedOutput: '[2, 3]',
          isSecret: true
        }
      ],
      status: 'published',
      timeLimitMinutes: 25
    });
  }

  describe('codeExecutionService Unit Tests', () => {
    it('should validate code input size and language', () => {
      expect(() => codeExecutionService.validateCode('', 'python')).toThrow(/cannot be empty/);
      expect(() => codeExecutionService.validateCode('print(1)', 'ruby')).toThrow(/Unsupported language/);
      const valid = codeExecutionService.validateCode('def solve(): pass', 'python');
      expect(valid).toBe('python');
    });

    it('should execute Python code and evaluate public examples', async () => {
      const pythonSolution = `
def twoSum(nums, target):
    lookup = {}
    for i, num in enumerate(nums):
        diff = target - num
        if diff in lookup:
            return [lookup[diff], i]
        lookup[num] = i
    return []
`;
      const testCases = [
        { id: 1, name: 'Example 1', input: '[[2, 7, 11, 15], 9]', expectedOutput: '[0, 1]' },
        { id: 2, name: 'Example 2', input: '[[3, 2, 4], 6]', expectedOutput: '[1, 2]' }
      ];

      const res = await codeExecutionService.executeTestCases(pythonSolution, 'python', testCases);
      expect(res.runId).toBeDefined();
      expect(res.passedCount).toBe(2);
      expect(res.totalCount).toBe(2);
      expect(res.allPassed).toBe(true);
      expect(res.cases.length).toBe(2);
      expect(res.cases[0].passed).toBe(true);
      expect(res.cases[1].passed).toBe(true);
    });

    it('should execute JavaScript code and evaluate examples', async () => {
      const jsSolution = `
function twoSum(nums, target) {
  const map = new Map();
  for (let i = 0; i < nums.length; i++) {
    const diff = target - nums[i];
    if (map.has(diff)) {
      return [map.get(diff), i];
    }
    map.set(nums[i], i);
  }
  return [];
}
`;
      const testCases = [
        { id: 1, name: 'Test 1', input: '[[2, 7, 11, 15], 9]', expectedOutput: '[0, 1]' }
      ];

      const res = await codeExecutionService.executeTestCases(jsSolution, 'javascript', testCases);
      expect(res.passedCount).toBe(1);
      expect(res.allPassed).toBe(true);
    });

    it('should capture runtime errors cleanly without crashing process', async () => {
      const buggyPython = `
def twoSum(nums, target):
    raise ValueError("Intentional exception in user algorithm")
`;
      const testCases = [
        { id: 1, name: 'Test 1', input: '[[2, 7, 11, 15], 9]', expectedOutput: '[0, 1]' }
      ];

      const res = await codeExecutionService.executeTestCases(buggyPython, 'python', testCases);
      expect(res.passedCount).toBe(0);
      expect(res.allPassed).toBe(false);
      expect(res.cases[0].passed).toBe(false);
      expect(res.cases[0].error).toContain('Intentional exception');
    });
  });

  describe('POST /api/v1/sessions/:id/run-code', () => {
    it('should execute code against question public examples and persist draft code', async () => {
      const { user, cookies } = await createCandidateAuth();
      const question = await seedTestQuestion();

      const session = await InterviewSession.create({
        userId: user._id,
        roomName: 'room_test_code_1',
        companyId: 'google',
        roundType: 'dsa',
        difficulty: 'easy',
        language: 'python',
        interviewerPersona: 'Samarth Rao',
        selectedQuestionIds: [question._id],
        currentQuestionIndex: 0,
        capSeconds: 1500,
        status: 'active',
        entitlementType: 'credit',
        entitlementStatus: 'settled',
        reservationExpiresAt: new Date(Date.now() + 30 * 60 * 1000)
      });

      const validPython = `
def twoSum(nums, target):
    lookup = {}
    for i, num in enumerate(nums):
        diff = target - num
        if diff in lookup:
            return [lookup[diff], i]
        lookup[num] = i
    return []
`;

      const res = await request(app)
        .post(`/api/v1/sessions/${session._id}/run-code`)
        .set('Cookie', cookies)
        .send({
          code: validPython,
          language: 'python'
        });

      expect(res.status).toBe(200);
      expect(res.body.runId).toBeDefined();
      expect(res.body.passedCount).toBe(2);
      expect(res.body.totalCount).toBe(2);
      expect(res.body.allPassed).toBe(true);
      expect(res.body.cases.length).toBe(2);
      expect(res.body.cases[0].name).toBe('Example 1');
      expect(res.body.cases[0].passed).toBe(true);

      // Verify candidate draft code was persisted in database
      const updatedSession = await InterviewSession.findById(session._id);
      expect(updatedSession?.candidateCode?.get('python')).toContain('def twoSum');
    });

    it('should execute code against custom input if supplied', async () => {
      const { user, cookies } = await createCandidateAuth();
      const question = await seedTestQuestion();

      const session = await InterviewSession.create({
        userId: user._id,
        roomName: 'room_test_code_custom',
        companyId: 'google',
        roundType: 'dsa',
        difficulty: 'easy',
        language: 'python',
        interviewerPersona: 'Samarth Rao',
        selectedQuestionIds: [question._id],
        currentQuestionIndex: 0,
        capSeconds: 1500,
        status: 'active',
        entitlementType: 'credit',
        entitlementStatus: 'settled',
        reservationExpiresAt: new Date(Date.now() + 30 * 60 * 1000)
      });

      const res = await request(app)
        .post(`/api/v1/sessions/${session._id}/run-code`)
        .set('Cookie', cookies)
        .send({
          code: 'def twoSum(nums, target): return [0, 1]',
          language: 'python',
          customInput: '[[10, 20], 30]'
        });

      expect(res.status).toBe(200);
      expect(res.body.cases.length).toBe(1);
      expect(res.body.cases[0].name).toBe('Custom Input');
      expect(res.body.cases[0].actual).toBe('[0, 1]');
    });

    it('should reject run-code if session belongs to another user (Authorization)', async () => {
      const { cookies } = await createCandidateAuth();
      const otherUser = await User.create({
        googleId: 'other-user',
        email: 'other@test.com',
        fullName: 'Other Candidate',
        phoneVerified: true
      });

      const session = await InterviewSession.create({
        userId: otherUser._id,
        roomName: 'room_other_1',
        companyId: 'google',
        roundType: 'dsa',
        difficulty: 'easy',
        language: 'python',
        interviewerPersona: 'Samarth Rao',
        capSeconds: 1500,
        status: 'active',
        entitlementType: 'credit',
        entitlementStatus: 'settled',
        reservationExpiresAt: new Date(Date.now() + 30 * 60 * 1000)
      });

      const res = await request(app)
        .post(`/api/v1/sessions/${session._id}/run-code`)
        .set('Cookie', cookies)
        .send({ code: 'def solve(): pass', language: 'python' });

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('NOT_FOUND');
    });
  });

  describe('POST /api/v1/sessions/:id/submit-code & Hidden Test Protection', () => {
    it('should evaluate solution against hidden test cases without leaking them', async () => {
      const { user, cookies } = await createCandidateAuth();
      const question = await seedTestQuestion();

      const session = await InterviewSession.create({
        userId: user._id,
        roomName: 'room_test_submit_1',
        companyId: 'google',
        roundType: 'dsa',
        difficulty: 'easy',
        language: 'python',
        interviewerPersona: 'Samarth Rao',
        selectedQuestionIds: [question._id],
        currentQuestionIndex: 0,
        capSeconds: 1500,
        status: 'active',
        entitlementType: 'credit',
        entitlementStatus: 'settled',
        reservationExpiresAt: new Date(Date.now() + 30 * 60 * 1000)
      });

      const optimalPython = `
def twoSum(nums, target):
    lookup = {}
    for i, num in enumerate(nums):
        diff = target - num
        if diff in lookup:
            return [lookup[diff], i]
        lookup[num] = i
    return []
`;

      const res = await request(app)
        .post(`/api/v1/sessions/${session._id}/submit-code`)
        .set('Cookie', cookies)
        .send({
          code: optimalPython,
          language: 'python'
        });

      expect(res.status).toBe(200);
      expect(res.body.submissionId).toBeDefined();
      expect(res.body.passedCount).toBe(4);
      expect(res.body.totalCount).toBe(4);
      expect(res.body.allPassed).toBe(true);
      expect(res.body.score).toBe(100);
      expect(res.body.status).toBe('ACCEPTED');

      // CRITICAL SECURITY ASSERTION: Hidden test case inputs, expected outputs and cases array MUST NOT be in response!
      expect(res.body.cases).toBeUndefined();
      expect(res.body.hiddenTestCases).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toContain('[[1, 5, 8, 3], 11]');

      // Verify submission record in MongoDB
      const updatedSession = await InterviewSession.findById(session._id);
      expect(updatedSession?.submissions.length).toBe(1);
      expect(updatedSession?.submissions[0].status).toBe('ACCEPTED');
      expect(updatedSession?.submissions[0].score).toBe(100);
    });

    it('should correctly report partial score when some hidden tests fail', async () => {
      const { user, cookies } = await createCandidateAuth();
      const question = await seedTestQuestion();

      const session = await InterviewSession.create({
        userId: user._id,
        roomName: 'room_test_submit_partial',
        companyId: 'google',
        roundType: 'dsa',
        difficulty: 'easy',
        language: 'python',
        interviewerPersona: 'Samarth Rao',
        selectedQuestionIds: [question._id],
        currentQuestionIndex: 0,
        capSeconds: 1500,
        status: 'active',
        entitlementType: 'credit',
        entitlementStatus: 'settled',
        reservationExpiresAt: new Date(Date.now() + 30 * 60 * 1000)
      });

      // Flawed algorithm that works only on [3, 3] target 6
      const flawedPython = `
def twoSum(nums, target):
    if nums == [3, 3] and target == 6:
        return [0, 1]
    return [-1, -1]
`;

      const res = await request(app)
        .post(`/api/v1/sessions/${session._id}/submit-code`)
        .set('Cookie', cookies)
        .send({
          code: flawedPython,
          language: 'python'
        });

      expect(res.status).toBe(200);
      expect(res.body.passedCount).toBe(1);
      expect(res.body.totalCount).toBe(4);
      expect(res.body.allPassed).toBe(false);
      expect(res.body.score).toBe(25);
      expect(res.body.status).toBe('WRONG_ANSWER');
      expect(res.body.message).toContain('Passed 1 of 4');

      // Hidden test cases must remain confidential
      expect(res.body.cases).toBeUndefined();
    });
  });

  describe('PUT /api/v1/sessions/:id/code (Draft Auto-Save)', () => {
    it('should save candidate draft code without running tests', async () => {
      const { user, cookies } = await createCandidateAuth();

      const session = await InterviewSession.create({
        userId: user._id,
        roomName: 'room_draft_save',
        companyId: 'google',
        roundType: 'dsa',
        difficulty: 'easy',
        language: 'python',
        interviewerPersona: 'Samarth Rao',
        capSeconds: 1500,
        status: 'active',
        entitlementType: 'credit',
        entitlementStatus: 'settled',
        reservationExpiresAt: new Date(Date.now() + 30 * 60 * 1000)
      });

      const res = await request(app)
        .put(`/api/v1/sessions/${session._id}/code`)
        .set('Cookie', cookies)
        .send({
          code: '# draft work in progress\nx = 10',
          language: 'python'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const dbSession = await InterviewSession.findById(session._id);
      expect(dbSession?.candidateCode?.get('python')).toBe('# draft work in progress\nx = 10');
    });
  });
});

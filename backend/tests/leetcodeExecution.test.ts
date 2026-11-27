import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/database.js';
import { User } from '../src/models/User.js';
import { Session } from '../src/models/Session.js';
import { Question } from '../src/models/Question.js';
import { InterviewSession } from '../src/models/InterviewSession.js';
import { sessionService } from '../src/services/session.service.js';
import { codeExecutionService, QuestionExecutionMeta, TestCaseInput } from '../src/services/codeExecution.service.js';

describe('InterviewX — LeetCode-Style Multi-Language Execution Suite', () => {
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

  const questionMeta: QuestionExecutionMeta = {
    entryPoint: 'lengthOfLongestSubstring',
    entryPointType: 'class_method',
    className: 'Solution',
    methodName: 'lengthOfLongestSubstring',
    parameterNames: ['s'],
    parameterTypes: ['string'],
    returnType: 'int',
    executionMode: 'function_call'
  };

  const testCases: TestCaseInput[] = [
    { id: 1, name: 'Example 1', input: 's = "abcabcbb"', expectedOutput: '3' },
    { id: 2, name: 'Example 2', input: 's = "bbbbb"', expectedOutput: '1' },
    { id: 3, name: 'Hidden 1', input: 's = "pwwkew"', expectedOutput: '3' },
    { id: 4, name: 'Hidden 2', input: 's = ""', expectedOutput: '0' }
  ];

  async function createCandidateAuth() {
    const user = await User.create({
      googleId: 'google-leetcode-test-123',
      email: 'candidate.leetcode@test.com',
      fullName: 'LeetCode Candidate',
      credits: 5,
      freeInterviewStatus: 'available',
      phoneVerified: true
    });

    const { sessionToken, csrfToken } = await sessionService.createSession(user._id);
    const cookies = [`session_token=${sessionToken}`, `csrf_token=${csrfToken}`];

    return { user, cookies, csrfToken };
  }

  async function seedLongestSubstringQuestion() {
    return await Question.create({
      title: 'Longest Substring Without Repeating Characters',
      slug: 'longest-substring-without-repeating-characters',
      description: 'Given a string s, find the length of the longest substring without repeating characters.',
      roundType: 'dsa',
      difficulty: 'medium',
      category: 'algorithms',
      topics: ['strings', 'sliding-window', 'hash-map'],
      companies: ['amazon', 'google', 'microsoft'],
      roles: ['backend', 'general'],
      experienceLevels: ['mid', 'senior'],
      supportedLanguages: ['python', 'javascript', 'typescript', 'cpp', 'java'],
      entryPoint: 'lengthOfLongestSubstring',
      entryPointType: 'class_method',
      className: 'Solution',
      methodName: 'lengthOfLongestSubstring',
      parameterNames: ['s'],
      parameterTypes: ['string'],
      returnType: 'int',
      starterCode: {
        python: 'class Solution:\n    def lengthOfLongestSubstring(self, s: str) -> int:\n        pass\n',
        javascript: 'var lengthOfLongestSubstring = function(s) {\n    \n};\n',
        typescript: 'function lengthOfLongestSubstring(s: string): number {\n    \n};\n',
        cpp: 'class Solution {\npublic:\n    int lengthOfLongestSubstring(string s) {\n        \n    }\n};\n',
        java: 'class Solution {\n    public int lengthOfLongestSubstring(String s) {\n        \n    }\n}\n'
      },
      starterCodeByLanguage: {
        python: 'class Solution:\n    def lengthOfLongestSubstring(self, s: str) -> int:\n        pass\n',
        javascript: 'var lengthOfLongestSubstring = function(s) {\n    \n};\n',
        typescript: 'function lengthOfLongestSubstring(s: string): number {\n    \n};\n',
        cpp: 'class Solution {\npublic:\n    int lengthOfLongestSubstring(string s) {\n        \n    }\n};\n',
        java: 'class Solution {\n    public int lengthOfLongestSubstring(String s) {\n        \n    }\n}\n'
      },
      publicExamples: [
        { input: 's = "abcabcbb"', output: '3', explanation: 'The answer is "abc", length 3.' },
        { input: 's = "bbbbb"', output: '1', explanation: 'The answer is "b", length 1.' }
      ],
      hiddenTestCases: [
        { input: 's = "pwwkew"', expectedOutput: '3', isSecret: true },
        { input: 's = ""', expectedOutput: '0', isSecret: true },
        { input: 's = "abba"', expectedOutput: '2', isSecret: true },
        { input: 's = "dvdf"', expectedOutput: '3', isSecret: true },
        { input: 's = "tmmzuxt"', expectedOutput: '5', isSecret: true },
        { input: 's = "aab"', expectedOutput: '2', isSecret: true },
        { input: 's = "abccba"', expectedOutput: '3', isSecret: true },
        { input: 's = " "', expectedOutput: '1', isSecret: true }
      ],
      status: 'published',
      timeLimitMinutes: 25
    });
  }

  describe('Part 1 — All 5 Languages Passing All 4 Test Cases', () => {
    it('1. Python — should correctly execute Solution class method and pass all 4 cases', async () => {
      const pythonCode = `
class Solution:
    def lengthOfLongestSubstring(self, s: str) -> int:
        seen = {}
        l = 0
        res = 0
        for r, ch in enumerate(s):
            if ch in seen and seen[ch] >= l:
                l = seen[ch] + 1
            seen[ch] = r
            res = max(res, r - l + 1)
        return res
`;
      const result = await codeExecutionService.executeTestCases(pythonCode, 'python', testCases, questionMeta);
      expect(result.compileError).toBeUndefined();
      expect(result.allPassed).toBe(true);
      expect(result.passedCount).toBe(4);
      expect(result.totalCount).toBe(4);
      expect(result.cases[0].actual).toBe('3');
      expect(result.cases[1].actual).toBe('1');
      expect(result.cases[2].actual).toBe('3');
      expect(result.cases[3].actual).toBe('0');
    });

    it('2. C++ — should correctly compile with headers/namespace and pass all 4 cases', async () => {
      const cppCode = `
class Solution {
public:
    int lengthOfLongestSubstring(string s) {
        unordered_map<char, int> seen;
        int l = 0, res = 0;
        for (int r = 0; r < (int)s.length(); ++r) {
            if (seen.find(s[r]) != seen.end() && seen[s[r]] >= l) {
                l = seen[s[r]] + 1;
            }
            seen[s[r]] = r;
            res = max(res, r - l + 1);
        }
        return res;
    }
};
`;
      const result = await codeExecutionService.executeTestCases(cppCode, 'cpp', testCases, questionMeta);
      expect(result.compileError).toBeUndefined();
      expect(result.allPassed).toBe(true);
      expect(result.passedCount).toBe(4);
      expect(result.totalCount).toBe(4);
      expect(result.cases[0].actual).toBe('3');
      expect(result.cases[1].actual).toBe('1');
      expect(result.cases[2].actual).toBe('3');
      expect(result.cases[3].actual).toBe('0');
    });

    it('3. Java — should correctly instantiate Solution and pass all 4 cases', async () => {
      const javaCode = `
class Solution {
    public int lengthOfLongestSubstring(String s) {
        Map<Character, Integer> seen = new HashMap<>();
        int l = 0, res = 0;
        for (int r = 0; r < s.length(); r++) {
            char ch = s.charAt(r);
            if (seen.containsKey(ch) && seen.get(ch) >= l) {
                l = seen.get(ch) + 1;
            }
            seen.put(ch, r);
            res = Math.max(res, r - l + 1);
        }
        return res;
    }
}
`;
      const result = await codeExecutionService.executeTestCases(javaCode, 'java', testCases, questionMeta);
      expect(result.compileError).toBeUndefined();
      expect(result.allPassed).toBe(true);
      expect(result.passedCount).toBe(4);
      expect(result.totalCount).toBe(4);
      expect(result.cases[0].actual).toBe('3');
      expect(result.cases[1].actual).toBe('1');
      expect(result.cases[2].actual).toBe('3');
      expect(result.cases[3].actual).toBe('0');
    });

    it('4. JavaScript — should correctly execute function and pass all 4 cases', async () => {
      const jsCode = `
var lengthOfLongestSubstring = function(s) {
    const seen = new Map();
    let l = 0, res = 0;
    for (let r = 0; r < s.length; r++) {
        const ch = s[r];
        if (seen.has(ch) && seen.get(ch) >= l) {
            l = seen.get(ch) + 1;
        }
        seen.set(ch, r);
        res = Math.max(res, r - l + 1);
    }
    return res;
};
`;
      const result = await codeExecutionService.executeTestCases(jsCode, 'javascript', testCases, questionMeta);
      expect(result.compileError).toBeUndefined();
      expect(result.allPassed).toBe(true);
      expect(result.passedCount).toBe(4);
      expect(result.totalCount).toBe(4);
      expect(result.cases[0].actual).toBe('3');
      expect(result.cases[1].actual).toBe('1');
      expect(result.cases[2].actual).toBe('3');
      expect(result.cases[3].actual).toBe('0');
    });

    it('5. TypeScript — should compile via tsc and pass all 4 cases', async () => {
      const tsCode = `
function lengthOfLongestSubstring(s: string): number {
    const seen = new Map<string, number>();
    let l = 0;
    let res = 0;
    for (let r = 0; r < s.length; r++) {
        const ch = s[r];
        if (seen.has(ch) && (seen.get(ch) as number) >= l) {
            l = (seen.get(ch) as number) + 1;
        }
        seen.set(ch, r);
        res = Math.max(res, r - l + 1);
    }
    return res;
}
`;
      const result = await codeExecutionService.executeTestCases(tsCode, 'typescript', testCases, questionMeta);
      expect(result.compileError).toBeUndefined();
      expect(result.allPassed).toBe(true);
      expect(result.passedCount).toBe(4);
      expect(result.totalCount).toBe(4);
      expect(result.cases[0].actual).toBe('3');
      expect(result.cases[1].actual).toBe('1');
      expect(result.cases[2].actual).toBe('3');
      expect(result.cases[3].actual).toBe('0');
    });
  });

  describe('Part 2 — Error Diagnostics & Sandbox Constraints', () => {
    it('should detect WRONG_ANSWER when an incorrect algorithm is submitted', async () => {
      const wrongPython = `
class Solution:
    def lengthOfLongestSubstring(self, s: str) -> int:
        return len(s)  # Incorrect logic
`;
      const result = await codeExecutionService.executeTestCases(wrongPython, 'python', testCases, questionMeta);
      expect(result.allPassed).toBe(false);
      expect(result.passedCount).toBeLessThan(4);
      expect(result.cases[0].passed).toBe(false);
      expect(result.cases[0].actual).toBe('8');
      expect(result.cases[0].expected).toBe('3');
    });

    it('should capture COMPILE_ERROR on invalid syntax in C++', async () => {
      const badCpp = `
class Solution {
public:
    int lengthOfLongestSubstring(string s) {
        SYNTAX_ERROR_UNKNOWN_TOKEN;
        return 0;
    }
};
`;
      const result = await codeExecutionService.executeTestCases(badCpp, 'cpp', testCases, questionMeta);
      expect(result.allPassed).toBe(false);
      expect(result.compileError).toBeDefined();
      expect(result.compileError).toContain('SYNTAX_ERROR_UNKNOWN_TOKEN');
    });

    it('should capture COMPILE_ERROR on TypeScript type error', async () => {
      const badTs = `
function lengthOfLongestSubstring(s: string): number {
    const x: number = "not a number";
    return 0;
}
`;
      const result = await codeExecutionService.executeTestCases(badTs, 'typescript', testCases, questionMeta);
      expect(result.allPassed).toBe(false);
      expect(result.compileError).toBeDefined();
    });

    it('should capture RUNTIME_ERROR without crashing the runner', async () => {
      const runtimeErrorPython = `
class Solution:
    def lengthOfLongestSubstring(self, s: str) -> int:
        return 10 // 0  # ZeroDivisionError
`;
      const result = await codeExecutionService.executeTestCases(runtimeErrorPython, 'python', testCases, questionMeta);
      expect(result.allPassed).toBe(false);
      expect(result.cases[0].passed).toBe(false);
      expect(result.cases[0].actual).toBe('Runtime Error');
      expect(result.cases[0].error).toContain('division by zero');
    });

    it('should terminate infinite loops within timeout limit (5s)', async () => {
      const infiniteLoopPython = `
class Solution:
    def lengthOfLongestSubstring(self, s: str) -> int:
        while True:
            pass
        return 0
`;
      const result = await codeExecutionService.executeTestCases(infiniteLoopPython, 'python', [testCases[0]], questionMeta);
      expect(result.allPassed).toBe(false);
      expect(result.compileError || result.cases[0].error).toMatch(/timed out/i);
    }, 12000);
  });

  describe('Part 3 — End-to-End API Integration (/run-code & /submit-code)', () => {
    it('should execute custom test input via POST /api/v1/sessions/:id/run-code', async () => {
      const { cookies, csrfToken, user } = await createCandidateAuth();
      const question = await seedLongestSubstringQuestion();

      const session = await InterviewSession.create({
        userId: user._id,
        roomName: 'test-room-custom-input',
        companyId: 'google',
        roundType: 'dsa',
        difficulty: 'medium',
        language: 'python',
        interviewerPersona: 'samarth',
        interviewMode: 'company',
        targetRole: 'backend',
        experienceLevel: 'mid',
        selectedQuestionIds: [question._id],
        currentQuestionIndex: 0,
        capSeconds: 1500,
        status: 'active',
        entitlementType: 'free_trial',
        entitlementStatus: 'reserved',
        reservationExpiresAt: new Date(Date.now() + 3600000)
      });

      const solutionCode = `
class Solution:
    def lengthOfLongestSubstring(self, s: str) -> int:
        seen = {}
        l = 0
        res = 0
        for r, ch in enumerate(s):
            if ch in seen and seen[ch] >= l:
                l = seen[ch] + 1
            seen[ch] = r
            res = max(res, r - l + 1)
        return res
`;

      const res = await request(app)
        .post(`/api/v1/sessions/${session._id}/run-code`)
        .set('Cookie', cookies)
        .set('x-csrf-token', csrfToken)
        .send({
          code: solutionCode,
          language: 'python',
          customInput: 's = "au"'
        });

      expect(res.status).toBe(200);
      expect(res.body.cases).toHaveLength(1);
      expect(res.body.cases[0].actual).toBe('2');
    });

    it('should evaluate hidden test cases via POST /submit-code WITHOUT leaking inputs or secret keys', async () => {
      const { cookies, csrfToken, user } = await createCandidateAuth();
      const question = await seedLongestSubstringQuestion();

      const session = await InterviewSession.create({
        userId: user._id,
        roomName: 'test-room-submit-hidden',
        companyId: 'google',
        roundType: 'dsa',
        difficulty: 'medium',
        language: 'python',
        interviewerPersona: 'samarth',
        interviewMode: 'company',
        targetRole: 'backend',
        experienceLevel: 'mid',
        selectedQuestionIds: [question._id],
        currentQuestionIndex: 0,
        capSeconds: 1500,
        status: 'active',
        entitlementType: 'free_trial',
        entitlementStatus: 'reserved',
        reservationExpiresAt: new Date(Date.now() + 3600000)
      });

      const solutionCode = `
class Solution:
    def lengthOfLongestSubstring(self, s: str) -> int:
        seen = {}
        l = 0
        res = 0
        for r, ch in enumerate(s):
            if ch in seen and seen[ch] >= l:
                l = seen[ch] + 1
            seen[ch] = r
            res = max(res, r - l + 1)
        return res
`;

      const res = await request(app)
        .post(`/api/v1/sessions/${session._id}/submit-code`)
        .set('Cookie', cookies)
        .set('x-csrf-token', csrfToken)
        .send({
          code: solutionCode,
          language: 'python'
        });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ACCEPTED');
      expect(res.body.allPassed).toBe(true);
      expect(res.body.passedCount).toBe(10);
      expect(res.body.totalCount).toBe(10);
      expect(res.body.score).toBe(100);
      expect(res.body.message).toBe('Solution Accepted! All 10 evaluation test cases passed.');

      // SECURITY GUARANTEE: Hidden inputs, expected outputs, and secret cases MUST NOT be returned
      expect(res.body.cases).toBeUndefined();
      expect(res.body.hiddenTestCases).toBeUndefined();
      expect(res.body.expectedOutput).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toContain('pwwkew');
      expect(JSON.stringify(res.body)).not.toContain('abba');
    });

    it('CRITICAL REGRESSION: should reject buggy Python solution that omits mp[s[right]] >= left', async () => {
      const { cookies, csrfToken, user } = await createCandidateAuth();
      const question = await seedLongestSubstringQuestion();

      const session = await InterviewSession.create({
        userId: user._id,
        roomName: 'test-room-buggy-solution',
        companyId: 'google',
        roundType: 'dsa',
        difficulty: 'medium',
        language: 'python',
        interviewerPersona: 'samarth',
        interviewMode: 'company',
        targetRole: 'backend',
        experienceLevel: 'mid',
        selectedQuestionIds: [question._id],
        currentQuestionIndex: 0,
        capSeconds: 1500,
        status: 'active',
        entitlementType: 'free_trial',
        entitlementStatus: 'reserved',
        reservationExpiresAt: new Date(Date.now() + 3600000)
      });

      // The buggy candidate code reported in user request:
      // Notice: "if s[right] in mp: left = mp[s[right]] + 1" without "and mp[s[right]] >= left"
      const buggyPythonCode = `
class Solution:
    def lengthOfLongestSubstring(self, s: str) -> int:
        mp = {}
        left = 0
        ans = 0
        for right in range(len(s)):
            if s[right] in mp:
                left = mp[s[right]] + 1
            mp[s[right]] = right
            ans = max(ans, right - left + 1)
        return ans
`;

      // 1. Run Code: passes sample examples (abcabcbb -> 3, bbbbb -> 1)
      const runRes = await request(app)
        .post(`/api/v1/sessions/${session._id}/run-code`)
        .set('Cookie', cookies)
        .set('x-csrf-token', csrfToken)
        .send({
          code: buggyPythonCode,
          language: 'python'
        });

      expect(runRes.status).toBe(200);
      expect(runRes.body.passedCount).toBe(2);
      expect(runRes.body.totalCount).toBe(2);
      expect(runRes.body.allPassed).toBe(true);

      // 2. Submit Code: MUST BE REJECTED because "abba", "tmmzuxt", "abccba" fail!
      const submitRes = await request(app)
        .post(`/api/v1/sessions/${session._id}/submit-code`)
        .set('Cookie', cookies)
        .set('x-csrf-token', csrfToken)
        .send({
          code: buggyPythonCode,
          language: 'python'
        });

      expect(submitRes.status).toBe(200);
      expect(submitRes.body.status).toBe('WRONG_ANSWER');
      expect(submitRes.body.allPassed).toBe(false);
      expect(submitRes.body.passedCount).toBe(7);
      expect(submitRes.body.totalCount).toBe(10);
      expect(submitRes.body.score).toBe(70);
      expect(submitRes.body.message).toBe('Wrong Answer: Passed 7 of 10 evaluation test cases.');

      // Confidentiality check: hidden cases must never leak
      expect(submitRes.body.cases).toBeUndefined();
      expect(JSON.stringify(submitRes.body)).not.toContain('abba');
    });

    it('should fail closed with 503 when question lacks hidden test cases', async () => {
      const { cookies, csrfToken, user } = await createCandidateAuth();
      const question = await Question.create({
        title: 'Question Without Hidden Tests',
        slug: 'question-without-hidden-tests',
        description: 'Test question with no hidden tests.',
        roundType: 'dsa',
        difficulty: 'easy',
        category: 'algorithms',
        topics: ['strings'],
        companies: ['google'],
        roles: ['backend'],
        experienceLevels: ['mid'],
        supportedLanguages: ['python'],
        entryPoint: 'solve',
        entryPointType: 'class_method',
        className: 'Solution',
        methodName: 'solve',
        parameterNames: ['s'],
        parameterTypes: ['string'],
        returnType: 'int',
        starterCode: { python: 'class Solution:\n    def solve(self, s: str) -> int:\n        pass\n' },
        publicExamples: [{ input: 's = "a"', output: '1' }],
        hiddenTestCases: [], // Empty!
        status: 'published',
        timeLimitMinutes: 15
      });

      const session = await InterviewSession.create({
        userId: user._id,
        roomName: 'test-room-no-hidden',
        companyId: 'google',
        roundType: 'dsa',
        difficulty: 'easy',
        language: 'python',
        interviewerPersona: 'samarth',
        interviewMode: 'company',
        targetRole: 'backend',
        experienceLevel: 'mid',
        selectedQuestionIds: [question._id],
        currentQuestionIndex: 0,
        capSeconds: 1500,
        status: 'active',
        entitlementType: 'free_trial',
        entitlementStatus: 'reserved',
        reservationExpiresAt: new Date(Date.now() + 3600000)
      });

      const res = await request(app)
        .post(`/api/v1/sessions/${session._id}/submit-code`)
        .set('Cookie', cookies)
        .set('x-csrf-token', csrfToken)
        .send({
          code: 'class Solution:\n    def solve(self, s: str) -> int:\n        return 1\n',
          language: 'python'
        });

      expect(res.status).toBe(503);
      expect(res.body.error).toBe('SERVICE_UNAVAILABLE');
      expect(res.body.message).toContain('Evaluation configuration error: This question lacks required hidden evaluation test cases');
    });

    it('should preserve multi-language candidate drafts in session document', async () => {
      const { cookies, csrfToken, user } = await createCandidateAuth();
      const question = await seedLongestSubstringQuestion();

      const session = await InterviewSession.create({
        userId: user._id,
        roomName: 'test-room-drafts',
        companyId: 'google',
        roundType: 'dsa',
        difficulty: 'medium',
        language: 'python',
        interviewerPersona: 'samarth',
        interviewMode: 'company',
        targetRole: 'backend',
        experienceLevel: 'mid',
        selectedQuestionIds: [question._id],
        currentQuestionIndex: 0,
        capSeconds: 1500,
        status: 'active',
        entitlementType: 'free_trial',
        entitlementStatus: 'reserved',
        reservationExpiresAt: new Date(Date.now() + 3600000)
      });

      // Save Python draft
      await request(app)
        .put(`/api/v1/sessions/${session._id}/code`)
        .set('Cookie', cookies)
        .set('x-csrf-token', csrfToken)
        .send({
          code: '# Python draft in progress',
          language: 'python'
        });

      // Save C++ draft
      await request(app)
        .put(`/api/v1/sessions/${session._id}/code`)
        .set('Cookie', cookies)
        .set('x-csrf-token', csrfToken)
        .send({
          code: '// C++ draft in progress',
          language: 'cpp'
        });

      const updatedSession = await InterviewSession.findById(session._id);
      expect(updatedSession?.candidateCode.get('python')).toBe('# Python draft in progress');
      expect(updatedSession?.candidateCode.get('cpp')).toBe('// C++ draft in progress');
      expect(updatedSession?.candidateCode.get(`${question._id}_python`)).toBe('# Python draft in progress');
      expect(updatedSession?.candidateCode.get(`${question._id}_cpp`)).toBe('// C++ draft in progress');
    });
  });
});


import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import crypto from 'crypto';
import { Types } from 'mongoose';
import { app } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/database.js';
import { Question } from '../src/models/Question.js';
import { User, IUser } from '../src/models/User.js';
import { Profile } from '../src/models/Profile.js';
import { Session } from '../src/models/Session.js';
import { InterviewSession } from '../src/models/InterviewSession.js';
import { questionSelectionService } from '../src/services/questionSelection.service.js';
import { seedQuestionBank, INITIAL_QUESTIONS } from '../src/seeds/questionBank.seed.js';

describe('Phase 2: Interviewer-Controlled Random Question Selection Engine', () => {
  let mongoServer: MongoMemoryServer;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await connectDB({ uri });
    await Question.init();
    await InterviewSession.init();
    await User.init();
    await Profile.init();
    await Session.init();
  });

  afterAll(async () => {
    await disconnectDB();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    await Question.deleteMany({});
    await InterviewSession.deleteMany({});
    await User.deleteMany({});
    await Profile.deleteMany({});
    await Session.deleteMany({});
  });

  // Helper to create an authenticated candidate
  async function createCandidate(options: {
    isAdmin?: boolean;
    credits?: number;
    phoneVerified?: boolean;
    freeInterviewStatus?: 'available' | 'reserved' | 'waitlisted' | 'used';
  } = {}) {
    const user = await User.create({
      googleId: `google-${crypto.randomBytes(6).toString('hex')}`,
      email: `candidate-${crypto.randomBytes(4).toString('hex')}@example.com`,
      emailVerified: true,
      fullName: 'Test Candidate',
      phone: `+1${Math.floor(1000000000 + Math.random() * 9000000000)}`,
      phoneVerified: options.phoneVerified ?? true,
      signedUp: true,
      onboardingCompleted: true,
      onboardingCompletedAt: new Date(),
      credits: options.credits ?? 5,
      freeInterviewStatus: options.freeInterviewStatus ?? 'used',
      isAdmin: options.isAdmin ?? false
    });

    await Profile.create({
      userId: user._id,
      onboardingCompleted: true,
      onboardingConfirmedAt: new Date(),
      skills: ['TypeScript', 'Python'],
      resume: {
        filename: 'resume.pdf',
        originalName: 'resume.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1024,
        storageKey: 'resumes/resume.pdf',
        uploadedAt: new Date(),
        extractedSkills: ['TypeScript', 'Python']
      }
    });

    const sessionToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(sessionToken).digest('hex');
    const csrfToken = crypto.randomBytes(32).toString('hex');

    await Session.create({
      userId: user._id,
      tokenHash,
      csrfToken,
      isValid: true,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    });

    return { user, sessionToken, csrfToken };
  }

  describe('1. Question Bank Seed & Schema Invariants', () => {
    it('should seed question bank idempotently with rich multi-round questions', async () => {
      const res1 = await seedQuestionBank();
      expect(res1.inserted).toBe(INITIAL_QUESTIONS.length);
      expect(res1.updated).toBe(0);

      const totalCount = await Question.countDocuments();
      expect(totalCount).toBe(INITIAL_QUESTIONS.length);

      // Re-running seed updates existing instead of inserting duplicates
      const res2 = await seedQuestionBank();
      expect(res2.inserted).toBe(0);
      expect(res2.updated).toBe(INITIAL_QUESTIONS.length);
    });

    it('should enforce unique slug and reject duplicate questions', async () => {
      await Question.create({
        title: 'Original Two Sum',
        slug: 'two-sum-original',
        description: 'Solve two sum',
        roundType: 'dsa',
        difficulty: 'easy',
        category: 'algorithms',
        status: 'published'
      });

      await expect(
        Question.create({
          title: 'Duplicate Two Sum',
          slug: 'two-sum-original',
          description: 'Duplicate',
          roundType: 'dsa',
          difficulty: 'easy',
          category: 'algorithms',
          status: 'published'
        })
      ).rejects.toThrow();
    });

    it('should NOT leak hiddenTestCases in default queries due to select: false', async () => {
      await seedQuestionBank();
      const question = await Question.findOne({ slug: 'two-sum-target-index-search' });
      expect(question).toBeDefined();
      expect(question!.hiddenTestCases).toBeUndefined();

      // Only accessible when explicitly requesting +hiddenTestCases
      const withHidden = await Question.findOne({ slug: 'two-sum-target-index-search' }).select('+hiddenTestCases');
      expect(withHidden!.hiddenTestCases).toBeDefined();
      expect(withHidden!.hiddenTestCases!.length).toBeGreaterThan(0);
    });
  });

  describe('2. Question Selection Engine (Constrained Random Selection)', () => {
    beforeEach(async () => {
      await seedQuestionBank();
    });

    it('should determine appropriate question count based on round and duration', () => {
      expect(questionSelectionService.computeQuestionCount('dsa', 20)).toBe(1);
      expect(questionSelectionService.computeQuestionCount('dsa', 45)).toBe(2);
      expect(questionSelectionService.computeQuestionCount('behavioral', 20)).toBe(3);
      expect(questionSelectionService.computeQuestionCount('behavioral', 45)).toBe(4);
      expect(questionSelectionService.computeQuestionCount('system_design', 45)).toBe(1);
      expect(questionSelectionService.computeQuestionCount('resume', 30)).toBe(1);
    });

    it('should select questions deterministically with a fixed seed', async () => {
      const candidateId = new Types.ObjectId();
      const fixedSeed = 'test-deterministic-seed-12345';

      const sel1 = await questionSelectionService.selectQuestionsForSession({
        userId: candidateId,
        interviewMode: 'company',
        companyId: 'google',
        targetRole: 'backend',
        experienceLevel: 'senior',
        roundType: 'dsa',
        difficulty: 'medium',
        language: 'python',
        durationMinutes: 45,
        seed: fixedSeed
      });

      const sel2 = await questionSelectionService.selectQuestionsForSession({
        userId: candidateId,
        interviewMode: 'company',
        companyId: 'google',
        targetRole: 'backend',
        experienceLevel: 'senior',
        roundType: 'dsa',
        difficulty: 'medium',
        language: 'python',
        durationMinutes: 45,
        seed: fixedSeed
      });

      expect(sel1.selectedQuestionIds.map((id) => id.toString())).toEqual(
        sel2.selectedQuestionIds.map((id) => id.toString())
      );
    });

    it('should prioritize company questions in Company-wise mode', async () => {
      const candidateId = new Types.ObjectId();

      const sel = await questionSelectionService.selectQuestionsForSession({
        userId: candidateId,
        interviewMode: 'company',
        companyId: 'uber',
        targetRole: 'backend',
        experienceLevel: 'mid',
        roundType: 'dsa',
        difficulty: 'medium',
        language: 'python',
        durationMinutes: 25
      });

      expect(sel.selectedQuestions.length).toBe(1);
      const chosen = sel.selectedQuestions[0];
      const companies = (chosen.companies || []).map((c: string) => c.toLowerCase());
      expect(companies.includes('uber') || companies.includes('general')).toBe(true);
    });

    it('should avoid repeating questions seen in candidate recent sessions', async () => {
      const candidateId = new Types.ObjectId();

      // Run selection 1
      const sel1 = await questionSelectionService.selectQuestionsForSession({
        userId: candidateId,
        interviewMode: 'mixed',
        roundType: 'dsa',
        difficulty: 'medium',
        language: 'python',
        durationMinutes: 25
      });

      const seenId = sel1.selectedQuestionIds[0];

      // Create a prior completed session with this question
      await InterviewSession.create({
        userId: candidateId,
        roomName: 'room_prior_1',
        companyId: 'google',
        roundType: 'dsa',
        difficulty: 'medium',
        language: 'python',
        interviewerPersona: 'Samarth Rao',
        capSeconds: 1500,
        status: 'completed',
        entitlementType: 'credit',
        entitlementStatus: 'settled',
        reservationExpiresAt: new Date(),
        selectedQuestionIds: [seenId],
        currentQuestionIndex: 0
      });

      // Run selection 2
      const sel2 = await questionSelectionService.selectQuestionsForSession({
        userId: candidateId,
        interviewMode: 'mixed',
        roundType: 'dsa',
        difficulty: 'medium',
        language: 'python',
        durationMinutes: 25
      });

      // With alternatives available in the pool, the seen question should not be picked
      expect(sel2.selectedQuestionIds[0].toString()).not.toBe(seenId.toString());
    });

    it('should NEVER select unpublished or archived questions', async () => {
      await Question.create({
        title: 'Archived Mystery',
        slug: 'archived-mystery',
        description: 'Should never be selected',
        roundType: 'dsa',
        difficulty: 'easy',
        category: 'algorithms',
        status: 'archived'
      });

      const candidateId = new Types.ObjectId();
      const sel = await questionSelectionService.selectQuestionsForSession({
        userId: candidateId,
        interviewMode: 'mixed',
        roundType: 'dsa',
        difficulty: 'easy',
        language: 'python',
        durationMinutes: 25
      });

      for (const q of sel.selectedQuestions) {
        expect(q.status).toBe('published');
        expect(q.slug).not.toBe('archived-mystery');
      }
    });
  });

  describe('3. Candidate Confidentiality & Session Start Integration', () => {
    beforeEach(async () => {
      await seedQuestionBank();
    });

    it('should start session with interviewer-selected question and NEVER leak hiddenTestCases or future question list', async () => {
      const { user, sessionToken } = await createCandidate({ credits: 2 });

      const res = await request(app)
        .post('/api/v1/sessions/start')
        .set('Cookie', `session_token=${sessionToken}`)
        .send({
          interviewMode: 'company',
          companyId: 'google',
          targetRole: 'backend',
          experienceLevel: 'mid',
          roundType: 'dsa',
          difficulty: 'medium',
          language: 'python'
        });

      expect(res.status).toBe(200);
      expect(res.body.sessionId).toBeDefined();
      expect(res.body.currentQuestion).toBeDefined();

      // Candidate-safe question card
      const q = res.body.currentQuestion;
      expect(q.title).toBeDefined();
      expect(q.description).toBeDefined();
      expect(q.starterCode).toBeDefined();
      expect(q.publicExamples).toBeDefined();

      // STRICT CONFIDENTIALITY CHECKS:
      expect(q.hiddenTestCases).toBeUndefined();
      expect(res.body.hiddenTestCases).toBeUndefined();
      expect(res.body.selectedQuestionIds).toBeUndefined(); // Upcoming questions not leaked
      expect(res.body.questionProgress).toEqual({ current: 1, total: expect.any(Number) });

      // In database, session has the selected questions persisted
      const savedSession = await InterviewSession.findById(res.body.sessionId);
      expect(savedSession).toBeDefined();
      expect(savedSession!.selectedQuestionIds.length).toBeGreaterThan(0);
      expect(savedSession!.interviewMode).toBe('company');
      expect(savedSession!.targetRole).toBe('backend');
    });

    it('should maintain active question on idempotent re-entry without re-selecting or changing question', async () => {
      const { user, sessionToken } = await createCandidate({ credits: 2 });

      const res1 = await request(app)
        .post('/api/v1/sessions/start')
        .set('Cookie', `session_token=${sessionToken}`)
        .send({
          interviewMode: 'company',
          companyId: 'google',
          roundType: 'dsa',
          difficulty: 'medium',
          language: 'python'
        });

      const firstQuestionId = res1.body.currentQuestion.id;

      // Re-enter the session
      const res2 = await request(app)
        .post('/api/v1/sessions/start')
        .set('Cookie', `session_token=${sessionToken}`)
        .send({
          interviewMode: 'company',
          companyId: 'google',
          roundType: 'dsa',
          difficulty: 'medium',
          language: 'python'
        });

      expect(res2.status).toBe(200);
      expect(res2.body.isReentry).toBe(true);
      expect(res2.body.currentQuestion.id).toBe(firstQuestionId);
    });

    it('should sanitize question details in GET /api/v1/sessions/:id', async () => {
      const { user, sessionToken } = await createCandidate({ credits: 2 });

      const startRes = await request(app)
        .post('/api/v1/sessions/start')
        .set('Cookie', `session_token=${sessionToken}`)
        .send({
          interviewMode: 'mixed',
          roundType: 'dsa',
          difficulty: 'easy',
          language: 'python'
        });

      const getRes = await request(app)
        .get(`/api/v1/sessions/${startRes.body.sessionId}`)
        .set('Cookie', `session_token=${sessionToken}`);

      expect(getRes.status).toBe(200);
      expect(getRes.body.currentQuestion).toBeDefined();
      expect(getRes.body.currentQuestion.hiddenTestCases).toBeUndefined();
      expect(getRes.body.session.selectedQuestionIds).toBeUndefined();
      expect(getRes.body.session.selectionSeed).toBeUndefined();
      expect(getRes.body.questionProgress).toEqual({ current: 1, total: expect.any(Number) });
    });
  });

  describe('4. Admin Question Management & Authorization', () => {
    it('should reject non-admin users from accessing /api/v1/admin/questions with 403 Forbidden', async () => {
      const { user, sessionToken } = await createCandidate({ isAdmin: false });

      const res = await request(app)
        .get('/api/v1/admin/questions')
        .set('Cookie', `session_token=${sessionToken}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toContain('Administrator access required');
    });

    it('should allow admin user to list, create, view hidden tests, update, and archive questions', async () => {
      const { user, sessionToken } = await createCandidate({ isAdmin: true });

      // 1. Seed questions via admin route
      const seedRes = await request(app)
        .post('/api/v1/admin/questions/seed')
        .set('Cookie', `session_token=${sessionToken}`);

      expect(seedRes.status).toBe(200);
      expect(seedRes.body.message).toContain('seeded successfully');

      // 2. List questions
      const listRes = await request(app)
        .get('/api/v1/admin/questions?roundType=dsa&page=1&limit=10')
        .set('Cookie', `session_token=${sessionToken}`);

      expect(listRes.status).toBe(200);
      expect(listRes.body.questions.length).toBeGreaterThan(0);
      expect(listRes.body.pagination.total).toBeGreaterThan(0);

      // 3. Create a new question
      const createRes = await request(app)
        .post('/api/v1/admin/questions')
        .set('Cookie', `session_token=${sessionToken}`)
        .send({
          title: 'Admin Created Challenge',
          slug: 'admin-created-challenge',
          description: 'Custom internal question for testing',
          roundType: 'dsa',
          difficulty: 'hard',
          category: 'algorithms',
          status: 'published',
          hiddenTestCases: [{ input: '[1, 2]', expectedOutput: '3', isSecret: true }]
        });

      expect(createRes.status).toBe(201);
      const newId = createRes.body.question._id;

      // 4. View question as admin (includes hiddenTestCases)
      const detailRes = await request(app)
        .get(`/api/v1/admin/questions/${newId}`)
        .set('Cookie', `session_token=${sessionToken}`);

      expect(detailRes.status).toBe(200);
      expect(detailRes.body.question.hiddenTestCases).toBeDefined();
      expect(detailRes.body.question.hiddenTestCases.length).toBe(1);

      // 5. Update question
      const updateRes = await request(app)
        .put(`/api/v1/admin/questions/${newId}`)
        .set('Cookie', `session_token=${sessionToken}`)
        .send({ difficulty: 'medium' });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.question.difficulty).toBe('medium');

      // 6. Delete (Archive) question
      const delRes = await request(app)
        .delete(`/api/v1/admin/questions/${newId}`)
        .set('Cookie', `session_token=${sessionToken}`);

      expect(delRes.status).toBe(200);
      expect(delRes.body.question.status).toBe('archived');
    });
  });
});


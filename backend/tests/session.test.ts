import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/database.js';
import { googleAuthService } from '../src/services/googleAuth.service.js';
import { livekitService } from '../src/services/livekit.service.js';
import { sessionReconciliationService } from '../src/services/sessionReconciliation.service.js';
import { User } from '../src/models/User.js';
import { Session } from '../src/models/Session.js';
import { Profile } from '../src/models/Profile.js';
import { InterviewSession } from '../src/models/InterviewSession.js';

describe('Interview Session Lifecycle & WebRTC Orchestration (/api/v1/sessions)', () => {
  let mongoServer: MongoMemoryServer;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await connectDB({ uri });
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
    await Profile.deleteMany({});
    await InterviewSession.deleteMany({});
    vi.restoreAllMocks();
  });

  async function createAuthenticatedSession(customEmail?: string) {
    const email = customEmail || 'candidate.session@example.com';
    const configRes = await request(app).get('/api/v1/auth/config');
    const onetapCookie = configRes.headers['set-cookie'].find((c: string) => c.startsWith('onetap_nonce='));

    vi.spyOn(googleAuthService, 'verifyIdToken').mockResolvedValueOnce({
      googleId: `google-${email}`,
      email,
      emailVerified: true,
      fullName: 'Session Candidate',
      givenName: 'Candidate'
    });

    const loginRes = await request(app)
      .post('/api/v1/auth/google')
      .set('Cookie', [onetapCookie])
      .send({ credential: 'mock_token' });

    // Mark candidate as having completed onboarding so session-specific requirements can be tested
    await User.findByIdAndUpdate(loginRes.body.user.id, {
      onboardingCompleted: true,
      onboardingCompletedAt: new Date()
    });

    return {
      cookies: loginRes.headers['set-cookie'] as string[],
      csrfToken: loginRes.body.csrfToken as string,
      user: loginRes.body.user
    };
  }

  describe('POST /api/v1/sessions/start', () => {
    it('should reject unauthenticated requests', async () => {
      const res = await request(app)
        .post('/api/v1/sessions/start')
        .send({
          companyId: 'google',
          roundType: 'dsa',
          difficulty: 'medium',
          language: 'python'
        });

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('UNAUTHORIZED');
    });

    it('should reject requests missing CSRF token', async () => {
      const { cookies } = await createAuthenticatedSession();

      const res = await request(app)
        .post('/api/v1/sessions/start')
        .set('Cookie', cookies)
        .send({
          companyId: 'google',
          roundType: 'dsa',
          difficulty: 'medium',
          language: 'python'
        });

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('FORBIDDEN');
    });

    it('should reject invalid payload parameters via Zod validation', async () => {
      const { cookies, csrfToken } = await createAuthenticatedSession();

      const res = await request(app)
        .post('/api/v1/sessions/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          companyId: 'google',
          roundType: 'invalid_round', // Mismatched enum
          difficulty: 'impossible', // Mismatched enum
          language: 'cobol' // Unsupported language
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('VALIDATION_ERROR');
    });

    it('should allow unverified phone candidate to start session using complimentary free trial', async () => {
      const { cookies, csrfToken, user } = await createAuthenticatedSession();

      // Ensure user is NOT phone verified and has available free trial
      await User.findByIdAndUpdate(user.id, {
        phoneVerified: false,
        freeInterviewStatus: 'available',
        credits: 0
      });

      const createRoomSpy = vi.spyOn(livekitService, 'createRoom').mockResolvedValue();
      const generateTokenSpy = vi.spyOn(livekitService, 'generateToken').mockResolvedValue('mock_jwt_token');

      const res = await request(app)
        .post('/api/v1/sessions/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          companyId: 'amazon',
          roundType: 'dsa',
          difficulty: 'medium',
          language: 'python'
        });

      expect(res.status).toBe(200);
      expect(res.body.sessionId).toBeDefined();
      expect(res.body.webrtc.token).toBe('mock_jwt_token');
      expect(createRoomSpy).toHaveBeenCalled();
      expect(generateTokenSpy).toHaveBeenCalled();

      const updatedUser = await User.findById(user.id);
      expect(updatedUser!.freeInterviewStatus).toBe('reserved');
    });

    it('should reject candidate with free trial already used and 0 credits', async () => {
      const { cookies, csrfToken, user } = await createAuthenticatedSession();

      // User has verified phone but used free trial and has 0 credits
      await User.findByIdAndUpdate(user.id, {
        phoneVerified: true,
        freeInterviewStatus: 'used',
        credits: 0
      });

      const res = await request(app)
        .post('/api/v1/sessions/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          companyId: 'amazon',
          roundType: 'dsa',
          difficulty: 'medium',
          language: 'python'
        });

      expect(res.status).toBe(402);
      expect(res.body.message).toContain('No interview credits remaining');
    });

    it('should reject roundType === "resume" if candidate profile lacks a parsed resume', async () => {
      const { cookies, csrfToken, user } = await createAuthenticatedSession();

      await User.findByIdAndUpdate(user.id, {
        phoneVerified: true,
        freeInterviewStatus: 'available'
      });

      // Ensure Profile has no resume
      await Profile.updateOne({ userId: user.id }, { $unset: { resume: 1 } }, { upsert: true });

      const res = await request(app)
        .post('/api/v1/sessions/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          companyId: 'google',
          roundType: 'resume',
          difficulty: 'hard',
          language: 'python'
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('parsed resume is required');
    });

    it('should successfully start session using free trial with phone verified', async () => {
      const { cookies, csrfToken, user } = await createAuthenticatedSession();

      await User.findByIdAndUpdate(user.id, {
        phoneVerified: true,
        freeInterviewStatus: 'available'
      });

      const createRoomSpy = vi.spyOn(livekitService, 'createRoom').mockResolvedValue();
      const generateTokenSpy = vi.spyOn(livekitService, 'generateToken').mockResolvedValue('mock_jwt_token');

      const res = await request(app)
        .post('/api/v1/sessions/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          companyId: 'google',
          roundType: 'dsa',
          difficulty: 'medium',
          language: 'python'
        });

      expect(res.status).toBe(200);
      expect(res.body.sessionId).toBeDefined();
      expect(res.body.webrtc.token).toBe('mock_jwt_token');
      expect(res.body.webrtc.roomName).toContain('room_');
      expect(res.body.capSeconds).toBe(1500); // 25 mins for DSA
      expect(res.body.isReentry).toBe(false);

      expect(createRoomSpy).toHaveBeenCalledTimes(1);
      expect(generateTokenSpy).toHaveBeenCalledTimes(1);

      // Verify User entitlement was reserved and activeSessionId claimed
      const updatedUser = await User.findById(user.id);
      expect(updatedUser!.freeInterviewStatus).toBe('reserved');
      expect(updatedUser!.activeSessionId?.toString()).toBe(res.body.sessionId);

      // Verify InterviewSession created
      const sessionDoc = await InterviewSession.findById(res.body.sessionId);
      expect(sessionDoc).toBeDefined();
      expect(sessionDoc!.entitlementType).toBe('free_trial');
      expect(sessionDoc!.entitlementStatus).toBe('reserved');
      expect(sessionDoc!.status).toBe('created');
    });

    it('should successfully start session using paid credits', async () => {
      const { cookies, csrfToken, user } = await createAuthenticatedSession();

      // Free trial already used, but user has 3 paid credits
      await User.findByIdAndUpdate(user.id, {
        phoneVerified: true,
        freeInterviewStatus: 'used',
        credits: 3,
        reservedCredits: 0
      });

      vi.spyOn(livekitService, 'createRoom').mockResolvedValue();
      vi.spyOn(livekitService, 'generateToken').mockResolvedValue('mock_paid_jwt');

      const res = await request(app)
        .post('/api/v1/sessions/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          companyId: 'amazon',
          roundType: 'behavioral',
          difficulty: 'easy',
          language: 'python'
        });

      expect(res.status).toBe(200);
      expect(res.body.capSeconds).toBe(1200); // 20 mins for Behavioral

      // Verify User credits decremented by 1 and reservedCredits incremented by 1
      const updatedUser = await User.findById(user.id);
      expect(updatedUser!.credits).toBe(2);
      expect(updatedUser!.reservedCredits).toBe(1);
      expect(updatedUser!.activeSessionId?.toString()).toBe(res.body.sessionId);

      // Verify InterviewSession document
      const sessionDoc = await InterviewSession.findById(res.body.sessionId);
      expect(sessionDoc!.entitlementType).toBe('credit');
      expect(sessionDoc!.entitlementStatus).toBe('reserved');
    });

    it('should be idempotent on re-entry: return existing session without extra credit deduction', async () => {
      const { cookies, csrfToken, user } = await createAuthenticatedSession();

      await User.findByIdAndUpdate(user.id, {
        phoneVerified: true,
        freeInterviewStatus: 'used',
        credits: 5,
        reservedCredits: 0
      });

      vi.spyOn(livekitService, 'createRoom').mockResolvedValue();
      vi.spyOn(livekitService, 'generateToken').mockResolvedValue('mock_token_1');

      // 1. First start call
      const res1 = await request(app)
        .post('/api/v1/sessions/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          companyId: 'google',
          roundType: 'dsa',
          difficulty: 'medium',
          language: 'python'
        });

      expect(res1.status).toBe(200);
      expect(res1.body.isReentry).toBe(false);

      // 2. Second start call while first session is still created/active
      vi.spyOn(livekitService, 'generateToken').mockResolvedValue('mock_token_reentry');

      const res2 = await request(app)
        .post('/api/v1/sessions/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          companyId: 'google',
          roundType: 'dsa',
          difficulty: 'medium',
          language: 'python'
        });

      expect(res2.status).toBe(200);
      expect(res2.body.sessionId).toBe(res1.body.sessionId);
      expect(res2.body.webrtc.roomName).toBe(res1.body.webrtc.roomName);
      expect(res2.body.isReentry).toBe(true);

      // Verify credits were NOT deducted a second time
      const updatedUser = await User.findById(user.id);
      expect(updatedUser!.credits).toBe(4); // Only 1 credit debited total
      expect(updatedUser!.reservedCredits).toBe(1);
    });

    it('should refund reserved credit atomically if LiveKit room creation fails', async () => {
      const { cookies, csrfToken, user } = await createAuthenticatedSession();

      await User.findByIdAndUpdate(user.id, {
        phoneVerified: true,
        freeInterviewStatus: 'used',
        credits: 2,
        reservedCredits: 0
      });

      // Simulate LiveKit SFU failure
      vi.spyOn(livekitService, 'createRoom').mockRejectedValueOnce(new Error('LiveKit connection refused'));

      const res = await request(app)
        .post('/api/v1/sessions/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          companyId: 'microsoft',
          roundType: 'dsa',
          difficulty: 'hard',
          language: 'cpp'
        });

      expect(res.status).toBe(503);
      expect(res.body.message).toContain('Failed to allocate real-time interview room');

      // Verify User credit was completely restored
      const updatedUser = await User.findById(user.id);
      expect(updatedUser!.credits).toBe(2);
      expect(updatedUser!.reservedCredits).toBe(0);
      expect(updatedUser!.activeSessionId).toBeUndefined();

      // Verify no orphaned InterviewSession was created
      const sessionCount = await InterviewSession.countDocuments();
      expect(sessionCount).toBe(0);
    });
  });

  describe('Session Crash Reconciliation Service', () => {
    it('should safely reconcile expired reservations and release held entitlements', async () => {
      const { user } = await createAuthenticatedSession();

      const expiredTime = new Date(Date.now() - 40 * 60 * 1000); // 40 mins ago (expired)
      const orphanSession = await InterviewSession.create({
        userId: user.id,
        roomName: 'room_mock_reconcile',
        companyId: 'general',
        roundType: 'dsa',
        difficulty: 'medium',
        language: 'python',
        interviewerPersona: 'Arjun Verma',
        capSeconds: 1500,
        status: 'created',
        entitlementType: 'credit',
        entitlementStatus: 'reserved',
        reservationExpiresAt: expiredTime
      });

      await User.findByIdAndUpdate(user.id, {
        credits: 1,
        reservedCredits: 1,
        activeSessionId: orphanSession._id,
        reservationExpiresAt: expiredTime
      });

      // Run reconciliation sweep
      const result = await sessionReconciliationService.reconcileExpiredReservations();
      expect(result.reconciledCount).toBe(1);

      // Verify session was transitioned to 'released' and 'abandoned'
      const updatedSession = await InterviewSession.findById(orphanSession._id);
      expect(updatedSession!.entitlementStatus).toBe('released');
      expect(updatedSession!.status).toBe('abandoned');

      // Verify user entitlement was refunded
      const updatedUser = await User.findById(user.id);
      expect(updatedUser!.credits).toBe(2);
      expect(updatedUser!.reservedCredits).toBe(0);
      expect(updatedUser!.activeSessionId).toBeUndefined();
    });
  });

  describe('GET /api/v1/sessions', () => {
    it('should return past interview sessions for authenticated candidate', async () => {
      const { cookies, user } = await createAuthenticatedSession();

      await InterviewSession.create({
        userId: user.id,
        roomName: 'room_history_1',
        companyId: 'google',
        roundType: 'dsa',
        difficulty: 'medium',
        language: 'python',
        interviewerPersona: 'Arjun Verma',
        capSeconds: 1500,
        status: 'completed',
        entitlementType: 'free_trial',
        entitlementStatus: 'settled',
        reservationExpiresAt: new Date()
      });

      const res = await request(app)
        .get('/api/v1/sessions')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body.sessions).toHaveLength(1);
      expect(res.body.sessions[0].companyId).toBe('google');
      expect(res.body.sessions[0].roundType).toBe('dsa');
    });
  });
});

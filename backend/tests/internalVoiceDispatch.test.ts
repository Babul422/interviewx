import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import crypto from 'crypto';
import { Types } from 'mongoose';
import { app } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { livekitService } from '../src/services/livekit.service.js';
import { googleAuthService } from '../src/services/googleAuth.service.js';
import { User } from '../src/models/User.js';
import { Session } from '../src/models/Session.js';
import { Profile } from '../src/models/Profile.js';
import { InterviewSession } from '../src/models/InterviewSession.js';
import { TranscriptTurn } from '../src/models/TranscriptTurn.js';
import { UsedNonce } from '../src/models/UsedNonce.js';

describe('Milestone 2.2: Backend Dispatch & Internal S2S Voice APIs (Step 1 Corrections)', () => {
  let mongoServer: MongoMemoryServer;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await connectDB({ uri });
    await TranscriptTurn.init();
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
    await TranscriptTurn.deleteMany({});
    await UsedNonce.deleteMany({});
    vi.restoreAllMocks();
  });

  function generateS2SHeaders(customSecret?: string, customTimestamp?: number, customNonce?: string) {
    const secret = customSecret ?? (env.INTERNAL_SERVICE_SECRET || 'development_internal_shared_secret');
    const timestamp = customTimestamp ?? Date.now();
    const nonce = customNonce ?? crypto.randomBytes(16).toString('hex');

    return {
      'X-Internal-Secret': secret,
      'X-Internal-Timestamp': timestamp.toString(),
      'X-Internal-Nonce': nonce
    };
  }

  async function createTestCandidateWithSession(transcriptConsent = true) {
    const uniqueId = crypto.randomUUID();
    const uniquePhone = `+1555${Math.floor(1000000 + Math.random() * 9000000)}`;
    const user = await User.create({
      googleId: `test-google-id-${uniqueId}`,
      email: `candidate-${uniqueId}@test.com`,
      emailVerified: true,
      fullName: 'Alex Developer',
      givenName: 'Alex',
      phone: uniquePhone,
      phoneVerified: true,
      credits: 5,
      freeInterviewStatus: 'available',
      rankTier: 'Knight',
      signedUp: true
    });

    const profile = await Profile.create({
      userId: user._id,
      targetRoles: ['Backend Engineer', 'Full Stack Engineer'],
      experienceYears: 3,
      resume: {
        filename: 'alex_resume.pdf',
        storagePath: 'uploads/resumes/mock.pdf',
        s3Key: 'mock_key',
        sizeBytes: 1024,
        isExperienced: true,
        extractedSkills: ['TypeScript', 'Node.js', 'MongoDB', 'Docker'],
        uploadedAt: new Date()
      }
    });

    const sessionId = new Types.ObjectId();
    const session = await InterviewSession.create({
      _id: sessionId,
      userId: user._id,
      roomName: `room_${sessionId.toString()}`,
      companyId: 'google',
      roundType: 'dsa',
      difficulty: 'easy',
      language: 'python',
      interviewerPersona: 'Arjun Verma',
      capSeconds: 1500,
      status: 'created',
      entitlementType: 'free_trial',
      entitlementStatus: 'reserved',
      reservationExpiresAt: new Date(Date.now() + 35 * 60 * 1000),
      agentDispatchStatus: 'pending',
      transcriptConsent,
      transcriptConsentAt: transcriptConsent ? new Date() : undefined,
      turnsCount: 0
    });

    return { user, profile, session };
  }

  describe('Issue 1: InterviewSession TTL Data-Loss Risk Fix & Isolation', () => {
    it('should NOT have any TTL index on the InterviewSession collection', () => {
      const sessionIndexes = InterviewSession.schema.indexes();

      // Ensure no index in InterviewSession has `expireAfterSeconds` or `expires`
      const hasTTLIndex = sessionIndexes.some(([_fields, options]) => {
        return Boolean(options && (options.expires !== undefined || (options as any).expireAfterSeconds !== undefined));
      });

      expect(hasTTLIndex).toBe(false);
    });

    it('should have a safe TTL index strictly isolated to the separate TranscriptTurn collection', () => {
      const turnIndexes = TranscriptTurn.schema.indexes();

      const ttlIndexEntry = turnIndexes.find(([fields, options]) => {
        return fields && fields.expiresAt !== undefined && options && (options.expires !== undefined || (options as any).expireAfterSeconds !== undefined);
      });

      expect(ttlIndexEntry).toBeDefined();
      const expireVal = ttlIndexEntry![1].expireAfterSeconds !== undefined ? ttlIndexEntry![1].expireAfterSeconds : (ttlIndexEntry![1] as any).expires;
      expect(expireVal).toBe(0);
    });

    it('should preserve InterviewSession records completely when transcript turns are persisted or removed', async () => {
      const { session } = await createTestCandidateWithSession(true);

      // Persist a transcript turn in the separate collection
      await TranscriptTurn.create({
        sessionId: session._id,
        turnId: crypto.randomUUID(),
        seq: 0,
        speaker: 'interviewer',
        text: 'Initial greeting',
        expiresAt: new Date(Date.now() + 1000)
      });

      // Delete the turn document (simulating TTL expiration)
      await TranscriptTurn.deleteMany({ sessionId: session._id });

      // Verify the InterviewSession record remains intact
      const preservedSession = await InterviewSession.findById(session._id);
      expect(preservedSession).not.toBeNull();
      expect(preservedSession?.status).toBe('created');
    });
  });

  describe('Issue 2: Transcript Idempotency, Concurrency & Sequence Integrity', () => {
    it('should return 200 duplicate_ignored when submitting identical turnId and identical payload', async () => {
      const { session } = await createTestCandidateWithSession(true);
      const turnId = crypto.randomUUID();

      const turn = {
        turnId,
        seq: 0,
        speaker: 'interviewer' as const,
        text: 'Hello Alex, let us begin.'
      };

      // First submission
      const res1 = await request(app)
        .post(`/api/v1/internal/sessions/${session._id}/transcript`)
        .set(generateS2SHeaders())
        .send(turn);
      expect(res1.status).toBe(201);
      expect(res1.body.status).toBe('recorded');

      // Re-submission with identical payload
      const res2 = await request(app)
        .post(`/api/v1/internal/sessions/${session._id}/transcript`)
        .set(generateS2SHeaders())
        .send(turn);
      expect(res2.status).toBe(200);
      expect(res2.body.status).toBe('duplicate_ignored');

      const count = await TranscriptTurn.countDocuments({ sessionId: session._id });
      expect(count).toBe(1);
    });

    it('should return 200 duplicate_ignored when submitting identical sequence and existing identical turn', async () => {
      const { session } = await createTestCandidateWithSession(true);
      const turnId = crypto.randomUUID();

      const turn = {
        turnId,
        seq: 1,
        speaker: 'candidate' as const,
        text: 'I understand the problem statement.'
      };

      await request(app)
        .post(`/api/v1/internal/sessions/${session._id}/transcript`)
        .set(generateS2SHeaders())
        .send(turn);

      const duplicateRes = await request(app)
        .post(`/api/v1/internal/sessions/${session._id}/transcript`)
        .set(generateS2SHeaders())
        .send(turn);

      expect(duplicateRes.status).toBe(200);
      expect(duplicateRes.body.status).toBe('duplicate_ignored');
    });

    it('should reject with 409 Conflict if same sequence has a DIFFERENT turnId or different content', async () => {
      const { session } = await createTestCandidateWithSession(true);

      // Turn seq: 0
      await request(app)
        .post(`/api/v1/internal/sessions/${session._id}/transcript`)
        .set(generateS2SHeaders())
        .send({
          turnId: crypto.randomUUID(),
          seq: 0,
          speaker: 'interviewer',
          text: 'Original prompt text.'
        });

      // Conflicting turn with same seq 0 but different turnId and different text
      const conflictRes = await request(app)
        .post(`/api/v1/internal/sessions/${session._id}/transcript`)
        .set(generateS2SHeaders())
        .send({
          turnId: crypto.randomUUID(),
          seq: 0,
          speaker: 'interviewer',
          text: 'Completely different conflicting text.'
        });

      expect(conflictRes.status).toBe(409);
      expect(conflictRes.body.error).toBe('CONFLICT');
      expect(conflictRes.body.message).toContain('sequence 0');
    });

    it('should reject with 409 Conflict if same turnId is submitted with conflicting sequence or content', async () => {
      const { session } = await createTestCandidateWithSession(true);
      const fixedTurnId = crypto.randomUUID();

      // First submission
      await request(app)
        .post(`/api/v1/internal/sessions/${session._id}/transcript`)
        .set(generateS2SHeaders())
        .send({
          turnId: fixedTurnId,
          seq: 0,
          speaker: 'interviewer',
          text: 'Original message'
        });

      // Conflicting submission reusing fixedTurnId with altered seq or text
      const conflictRes = await request(app)
        .post(`/api/v1/internal/sessions/${session._id}/transcript`)
        .set(generateS2SHeaders())
        .send({
          turnId: fixedTurnId,
          seq: 1, // Mismatched sequence
          speaker: 'interviewer',
          text: 'Altered message'
        });

      expect(conflictRes.status).toBe(409);
      expect(conflictRes.body.error).toBe('CONFLICT');
      expect(conflictRes.body.message).toContain(fixedTurnId);
    });

    it('should atomically handle concurrent identical requests without duplicate entries', async () => {
      const { session } = await createTestCandidateWithSession(true);
      const turn = {
        turnId: crypto.randomUUID(),
        seq: 0,
        speaker: 'candidate' as const,
        text: 'Simultaneous message arrival.'
      };

      // Fire 3 simultaneous requests with identical payload
      const [r1, r2, r3] = await Promise.all([
        request(app).post(`/api/v1/internal/sessions/${session._id}/transcript`).set(generateS2SHeaders()).send(turn),
        request(app).post(`/api/v1/internal/sessions/${session._id}/transcript`).set(generateS2SHeaders()).send(turn),
        request(app).post(`/api/v1/internal/sessions/${session._id}/transcript`).set(generateS2SHeaders()).send(turn)
      ]);

      const statuses = [r1.status, r2.status, r3.status];
      // One succeeds with 201, the other two resolve cleanly with 200 (duplicate_ignored)
      expect(statuses.filter((s) => s === 201)).toHaveLength(1);
      expect(statuses.filter((s) => s === 200)).toHaveLength(2);

      const totalTurns = await TranscriptTurn.countDocuments({ sessionId: session._id });
      expect(totalTurns).toBe(1);
    });
  });

  describe('Issue 3: Explicit Candidate Transcript Consent Enforcement', () => {
    it('should default transcript consent to false when omitted from session start', async () => {
      const email = 'candidate.consent.default@example.com';
      const configRes = await request(app).get('/api/v1/auth/config');
      const onetapCookie = configRes.headers['set-cookie'].find((c: string) => c.startsWith('onetap_nonce='));

      vi.spyOn(googleAuthService, 'verifyIdToken').mockResolvedValueOnce({
        googleId: 'google-consent-def',
        email,
        emailVerified: true,
        fullName: 'Consent Candidate',
        givenName: 'Candidate'
      });

      const loginRes = await request(app)
        .post('/api/v1/auth/google')
        .set('Cookie', [onetapCookie])
        .send({ credential: 'mock_token' });

      await User.updateOne(
        { email },
        { phoneVerified: true, phone: '+15551239999', onboardingCompleted: true, onboardingCompletedAt: new Date() }
      );

      vi.spyOn(livekitService, 'createRoom').mockResolvedValueOnce();
      vi.spyOn(livekitService, 'createAgentDispatchWithRetry').mockResolvedValueOnce({ id: 'dispatch_def' } as any);

      // Start session without providing transcriptConsent
      const res = await request(app)
        .post('/api/v1/sessions/start')
        .set('Cookie', loginRes.headers['set-cookie'] as string[])
        .set('X-CSRF-Token', loginRes.body.csrfToken as string)
        .send({
          companyId: 'google',
          roundType: 'dsa',
          difficulty: 'easy',
          language: 'python'
        });

      expect(res.status).toBe(200);

      // Verify persisted session defaults to FALSE
      const session = await InterviewSession.findById(res.body.sessionId);
      expect(session?.transcriptConsent).toBe(false);
      expect(session?.transcriptConsentAt).toBeUndefined();
    });

    it('should persist transcript consent and timestamp when explicitly granted', async () => {
      const email = 'candidate.consent.granted@example.com';
      const configRes = await request(app).get('/api/v1/auth/config');
      const onetapCookie = configRes.headers['set-cookie'].find((c: string) => c.startsWith('onetap_nonce='));

      vi.spyOn(googleAuthService, 'verifyIdToken').mockResolvedValueOnce({
        googleId: 'google-consent-grant',
        email,
        emailVerified: true,
        fullName: 'Granted Candidate',
        givenName: 'Candidate'
      });

      const loginRes = await request(app)
        .post('/api/v1/auth/google')
        .set('Cookie', [onetapCookie])
        .send({ credential: 'mock_token' });

      await User.updateOne(
        { email },
        { phoneVerified: true, phone: '+15551238888', onboardingCompleted: true, onboardingCompletedAt: new Date() }
      );

      vi.spyOn(livekitService, 'createRoom').mockResolvedValueOnce();
      vi.spyOn(livekitService, 'createAgentDispatchWithRetry').mockResolvedValueOnce({ id: 'dispatch_granted' } as any);

      // Start session with explicit transcriptConsent = true
      const res = await request(app)
        .post('/api/v1/sessions/start')
        .set('Cookie', loginRes.headers['set-cookie'] as string[])
        .set('X-CSRF-Token', loginRes.body.csrfToken as string)
        .send({
          companyId: 'google',
          roundType: 'dsa',
          difficulty: 'easy',
          language: 'python',
          transcriptConsent: true
        });

      expect(res.status).toBe(200);

      const session = await InterviewSession.findById(res.body.sessionId);
      expect(session?.transcriptConsent).toBe(true);
      expect(session?.transcriptConsentAt).toBeInstanceOf(Date);
    });

    it('should accurately reflect consent status in GET /internal/sessions/:id/context', async () => {
      // 1. Session without consent
      const { session: noConsentSession } = await createTestCandidateWithSession(false);
      const resNoConsent = await request(app)
        .get(`/api/v1/internal/sessions/${noConsentSession._id}/context`)
        .set(generateS2SHeaders());

      expect(resNoConsent.status).toBe(200);
      expect(resNoConsent.body.transcriptConsent).toBe(false);
      expect(resNoConsent.body.transcriptConsentAt).toBeNull();

      // 2. Session with consent
      const { session: consentSession } = await createTestCandidateWithSession(true);
      const resConsent = await request(app)
        .get(`/api/v1/internal/sessions/${consentSession._id}/context`)
        .set(generateS2SHeaders());

      expect(resConsent.status).toBe(200);
      expect(resConsent.body.transcriptConsent).toBe(true);
      expect(typeof resConsent.body.transcriptConsentAt).toBe('string');
    });

    it('should reject transcript recording with 403 Forbidden when consent was not granted', async () => {
      const { session } = await createTestCandidateWithSession(false); // consent = false

      const res = await request(app)
        .post(`/api/v1/internal/sessions/${session._id}/transcript`)
        .set(generateS2SHeaders())
        .send({
          turnId: crypto.randomUUID(),
          seq: 0,
          speaker: 'candidate',
          text: 'This should not be saved.'
        });

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('FORBIDDEN');
      expect(res.body.message).toContain('consent');

      // Guarantee zero documents were created
      const turnCount = await TranscriptTurn.countDocuments({ sessionId: session._id });
      expect(turnCount).toBe(0);
    });
  });

  describe('Internal Service Authentication & Replay Protection', () => {
    it('should reject request missing X-Internal-Secret with 401', async () => {
      const { session } = await createTestCandidateWithSession();

      const res = await request(app)
        .get(`/api/v1/internal/sessions/${session._id}/context`)
        .set('X-Internal-Timestamp', Date.now().toString())
        .set('X-Internal-Nonce', crypto.randomBytes(16).toString('hex'));

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('UNAUTHORIZED');
      expect(res.body.message).toContain('Missing required X-Internal-Secret');
    });

    it('should reject request with invalid X-Internal-Secret with 401', async () => {
      const { session } = await createTestCandidateWithSession();
      const headers = generateS2SHeaders('wrong_unauthorized_secret_value');

      const res = await request(app)
        .get(`/api/v1/internal/sessions/${session._id}/context`)
        .set(headers);

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('UNAUTHORIZED');
      expect(res.body.message).toContain('Invalid internal service secret');
    });

    it('should reject stale request exceeding 5-minute replay window with 401', async () => {
      const { session } = await createTestCandidateWithSession();
      const staleTimestamp = Date.now() - 6 * 60 * 1000;
      const headers = generateS2SHeaders(undefined, staleTimestamp);

      const res = await request(app)
        .get(`/api/v1/internal/sessions/${session._id}/context`)
        .set(headers);

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('UNAUTHORIZED');
      expect(res.body.message).toContain('5-minute allowed clock drift/replay window');
    });

    it('should reject replayed nonce with 401 (Replay Attack Defense)', async () => {
      const { session } = await createTestCandidateWithSession();
      const fixedNonce = crypto.randomBytes(16).toString('hex');
      const headers1 = generateS2SHeaders(undefined, undefined, fixedNonce);
      const headers2 = generateS2SHeaders(undefined, undefined, fixedNonce);

      const res1 = await request(app)
        .get(`/api/v1/internal/sessions/${session._id}/context`)
        .set(headers1);
      expect(res1.status).toBe(200);

      const res2 = await request(app)
        .get(`/api/v1/internal/sessions/${session._id}/context`)
        .set(headers2);
      expect(res2.status).toBe(401);
      expect(res2.body.error).toBe('UNAUTHORIZED');
      expect(res2.body.message).toContain('replay attack detected');
    });
  });

  describe('LiveKit Agent Dispatch & Entitlement Safety', () => {
    async function createCandidateSessionAuth() {
      const email = 'candidate.dispatch@example.com';
      const configRes = await request(app).get('/api/v1/auth/config');
      const onetapCookie = configRes.headers['set-cookie'].find((c: string) => c.startsWith('onetap_nonce='));

      vi.spyOn(googleAuthService, 'verifyIdToken').mockResolvedValueOnce({
        googleId: 'google-dispatch-id',
        email,
        emailVerified: true,
        fullName: 'Dispatch Candidate',
        givenName: 'Candidate'
      });

      const loginRes = await request(app)
        .post('/api/v1/auth/google')
        .set('Cookie', [onetapCookie])
        .send({ credential: 'mock_token' });

      await User.updateOne(
        { email },
        { phoneVerified: true, phone: '+15559876543', onboardingCompleted: true, onboardingCompletedAt: new Date() }
      );

      return {
        cookies: loginRes.headers['set-cookie'] as string[],
        csrfToken: loginRes.body.csrfToken as string
      };
    }

    it('should explicitly dispatch interview-agent and persist dispatchId on session start', async () => {
      const { cookies, csrfToken } = await createCandidateSessionAuth();

      vi.spyOn(livekitService, 'createRoom').mockResolvedValueOnce();
      const dispatchSpy = vi.spyOn(livekitService, 'createAgentDispatchWithRetry').mockResolvedValueOnce({
        id: 'dispatch_test_123',
        agentName: 'interview-agent',
        room: 'room_mock',
        metadata: JSON.stringify({ personaId: 'arjun' })
      } as any);

      const res = await request(app)
        .post('/api/v1/sessions/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          companyId: 'google',
          roundType: 'dsa',
          difficulty: 'easy',
          language: 'python',
          transcriptConsent: true
        });

      expect(res.status).toBe(200);
      expect(dispatchSpy).toHaveBeenCalledTimes(1);

      const sessionDoc = await InterviewSession.findById(res.body.sessionId);
      expect(sessionDoc?.agentDispatchId).toBe('dispatch_test_123');
      expect(sessionDoc?.agentDispatchStatus).toBe('dispatched');
      expect(sessionDoc?.transcriptConsent).toBe(true);
    });

    it('should preserve session-level idempotency and avoid duplicate dispatch on re-entry', async () => {
      const { cookies, csrfToken } = await createCandidateSessionAuth();

      vi.spyOn(livekitService, 'createRoom').mockResolvedValueOnce();
      const dispatchSpy = vi.spyOn(livekitService, 'createAgentDispatchWithRetry').mockResolvedValueOnce({
        id: 'dispatch_existing_123',
        agentName: 'interview-agent',
        room: 'room_mock'
      } as any);

      const res1 = await request(app)
        .post('/api/v1/sessions/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          companyId: 'google',
          roundType: 'dsa',
          difficulty: 'easy',
          language: 'python'
        });
      expect(res1.status).toBe(200);
      expect(dispatchSpy).toHaveBeenCalledTimes(1);

      // Simulate agent being actively connected in room on candidate re-entry
      vi.spyOn(livekitService, 'listParticipants').mockResolvedValueOnce([
        { identity: 'agent-interview-agent-123' } as any
      ]);

      const res2 = await request(app)
        .post('/api/v1/sessions/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          companyId: 'google',
          roundType: 'dsa',
          difficulty: 'easy',
          language: 'python'
        });
      expect(res2.status).toBe(200);
      expect(res2.body.isReentry).toBe(true);
      expect(dispatchSpy).toHaveBeenCalledTimes(1);
    });

    it('should rollback entitlement and delete room when agent dispatch fails', async () => {
      const { cookies, csrfToken } = await createCandidateSessionAuth();

      vi.spyOn(livekitService, 'createRoom').mockResolvedValueOnce();
      const deleteRoomSpy = vi.spyOn(livekitService, 'deleteRoom').mockResolvedValueOnce();
      vi.spyOn(livekitService, 'createAgentDispatchWithRetry').mockRejectedValueOnce(
        new Error('LiveKit Agent Worker unreachable')
      );

      const res = await request(app)
        .post('/api/v1/sessions/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          companyId: 'google',
          roundType: 'dsa',
          difficulty: 'easy',
          language: 'python'
        });

      expect(res.status).toBe(503);
      expect(res.body.message).toContain('credit has been preserved');
      expect(deleteRoomSpy).toHaveBeenCalledTimes(1);

      const user = await User.findOne({ email: 'candidate.dispatch@example.com' });
      expect(user?.freeInterviewStatus).toBe('available');
      expect(user?.activeSessionId).toBeUndefined();
    });
  });
});

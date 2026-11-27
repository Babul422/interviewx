import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import crypto from 'crypto';
import * as jose from 'jose';
import { Types } from 'mongoose';
import { app } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { livekitService } from '../src/services/livekit.service.js';
import { User } from '../src/models/User.js';
import { InterviewSession } from '../src/models/InterviewSession.js';
import { WebhookEvent } from '../src/models/WebhookEvent.js';

describe('LiveKit Webhook Ingestion & Durable Processing (/api/v1/webhooks/livekit)', () => {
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
    await InterviewSession.deleteMany({});
    await WebhookEvent.deleteMany({});
    vi.restoreAllMocks();
  });

  async function createWebhookAuthHeader(body: string, customSecret?: string, customKey?: string): Promise<string> {
    const sha256 = crypto.createHash('sha256').update(body).digest('base64');
    const secret = new TextEncoder().encode(customSecret || env.LIVEKIT_API_SECRET);
    const apiKey = customKey || env.LIVEKIT_API_KEY;

    return new jose.SignJWT({ sha256 })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer(apiKey)
      .setExpirationTime('5m')
      .sign(secret);
  }

  it('should reject webhook requests missing Authorization header', async () => {
    const payload = JSON.stringify({ event: 'participant_joined', id: 'ev_no_auth' });

    const res = await request(app)
      .post('/api/v1/webhooks/livekit')
      .set('Content-Type', 'application/json')
      .send(payload);

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('UNAUTHORIZED');
  });

  it('should reject webhook requests with invalid signature', async () => {
    const payload = JSON.stringify({ event: 'participant_joined', id: 'ev_bad_sig' });
    const badToken = await createWebhookAuthHeader(payload, 'wrong_secret_that_does_not_match_environment');

    const res = await request(app)
      .post('/api/v1/webhooks/livekit')
      .set('Authorization', badToken)
      .set('Content-Type', 'application/json')
      .send(payload);

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('UNAUTHORIZED');
  });

  it('should reject webhook requests where payload sha256 does not match header', async () => {
    const originalPayload = JSON.stringify({ event: 'participant_joined', id: 'ev_tampered' });
    const validToken = await createWebhookAuthHeader(originalPayload);
    const tamperedPayload = JSON.stringify({ event: 'participant_joined', id: 'ev_tampered', extra: 'tampered' });

    const res = await request(app)
      .post('/api/v1/webhooks/livekit')
      .set('Authorization', validToken)
      .set('Content-Type', 'application/json')
      .send(tamperedPayload);

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('UNAUTHORIZED');
  });

  it('should process participant_joined event and transition session from created to active', async () => {
    const user = await User.create({
      googleId: 'google-join-1',
      email: 'join@example.com',
      fullName: 'Join Candidate',
      freeInterviewStatus: 'reserved'
    });

    const roomName = 'interview_join_test_room';
    const session = await InterviewSession.create({
      userId: user._id,
      companyId: 'google',
      roundType: 'dsa',
      difficulty: 'medium',
      language: 'python',
      interviewerPersona: 'Alex (Staff Engineer)',
      roomName,
      status: 'created',
      entitlementType: 'free_trial',
      entitlementStatus: 'reserved',
      reservationExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
      capSeconds: 1500
    });

    const payload = JSON.stringify({
      event: 'participant_joined',
      id: 'ev_join_001',
      room: {
        name: roomName,
        sid: 'RM_join_123'
      },
      participant: {
        identity: user._id.toString()
      },
      createdAt: Math.floor(Date.now() / 1000)
    });

    const authHeader = await createWebhookAuthHeader(payload);

    const res = await request(app)
      .post('/api/v1/webhooks/livekit')
      .set('Authorization', authHeader)
      .set('Content-Type', 'application/json')
      .send(payload);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('success');
    expect(res.body.eventId).toBe('ev_join_001');

    const updatedSession = await InterviewSession.findById(session._id);
    expect(updatedSession?.status).toBe('active');
    expect(updatedSession?.livekitRoomSid).toBe('RM_join_123');
    expect(updatedSession?.startedAt).toBeDefined();

    const eventRecord = await WebhookEvent.findOne({ eventId: 'ev_join_001' });
    expect(eventRecord?.processingStatus).toBe('processed');
    expect(eventRecord?.processedAt).toBeDefined();
  });

  it('should acknowledge duplicate events idempotently without re-executing logic', async () => {
    const roomName = 'interview_idempotent_room';
    const payload = JSON.stringify({
      event: 'participant_joined',
      id: 'ev_dup_001',
      room: { name: roomName, sid: 'RM_dup_123' },
      createdAt: Math.floor(Date.now() / 1000)
    });

    // Seed existing processed event record
    await WebhookEvent.create({
      eventId: 'ev_dup_001',
      eventType: 'participant_joined',
      roomName,
      processingStatus: 'processed',
      processedAt: new Date()
    });

    const authHeader = await createWebhookAuthHeader(payload);

    const res = await request(app)
      .post('/api/v1/webhooks/livekit')
      .set('Authorization', authHeader)
      .set('Content-Type', 'application/json')
      .send(payload);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('already_processed');
    expect(res.body.eventId).toBe('ev_dup_001');
  });

  it('should settle free-trial session and user status upon room_finished event', async () => {
    const sessionId = new Types.ObjectId();
    const user = await User.create({
      googleId: 'google-finish-1',
      email: 'finish@example.com',
      fullName: 'Finish Candidate',
      freeInterviewStatus: 'reserved',
      activeSessionId: sessionId
    });

    const roomName = 'interview_finish_free_room';
    await InterviewSession.create({
      _id: sessionId,
      userId: user._id,
      companyId: 'google',
      roundType: 'dsa',
      difficulty: 'hard',
      language: 'cpp',
      interviewerPersona: 'Alex (Staff Engineer)',
      roomName,
      status: 'active',
      entitlementType: 'free_trial',
      entitlementStatus: 'reserved',
      reservationExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
      capSeconds: 1500
    });

    const payload = JSON.stringify({
      event: 'room_finished',
      id: 'ev_finish_free_001',
      room: {
        name: roomName,
        sid: 'RM_finished_sid_1'
      },
      createdAt: Math.floor(Date.now() / 1000)
    });

    const authHeader = await createWebhookAuthHeader(payload);

    const res = await request(app)
      .post('/api/v1/webhooks/livekit')
      .set('Authorization', authHeader)
      .set('Content-Type', 'application/json')
      .send(payload);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('success');

    const updatedSession = await InterviewSession.findById(sessionId);
    expect(updatedSession?.status).toBe('completed');
    expect(updatedSession?.entitlementStatus).toBe('settled');
    expect(updatedSession?.completedAt).toBeDefined();

    const updatedUser = await User.findById(user._id);
    expect(updatedUser?.freeInterviewStatus).toBe('used');
    expect(updatedUser?.activeSessionId).toBeUndefined();
  });

  it('should settle credit session and decrement reservedCredits upon room_finished event', async () => {
    const sessionId = new Types.ObjectId();
    const user = await User.create({
      googleId: 'google-finish-credit-1',
      email: 'finishcredit@example.com',
      fullName: 'Credit Candidate',
      freeInterviewStatus: 'used',
      credits: 2,
      reservedCredits: 1,
      activeSessionId: sessionId
    });

    const roomName = 'interview_finish_credit_room';
    await InterviewSession.create({
      _id: sessionId,
      userId: user._id,
      companyId: 'amazon',
      roundType: 'behavioral',
      difficulty: 'medium',
      language: 'python',
      interviewerPersona: 'Sarah (Bar Raiser)',
      roomName,
      status: 'active',
      entitlementType: 'credit',
      entitlementStatus: 'reserved',
      reservationExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
      capSeconds: 1200
    });

    const payload = JSON.stringify({
      event: 'room_finished',
      id: 'ev_finish_credit_001',
      room: {
        name: roomName,
        sid: 'RM_credit_finish_sid'
      },
      createdAt: Math.floor(Date.now() / 1000)
    });

    const authHeader = await createWebhookAuthHeader(payload);

    const res = await request(app)
      .post('/api/v1/webhooks/livekit')
      .set('Authorization', authHeader)
      .set('Content-Type', 'application/json')
      .send(payload);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('success');

    const updatedSession = await InterviewSession.findById(sessionId);
    expect(updatedSession?.status).toBe('completed');
    expect(updatedSession?.entitlementStatus).toBe('settled');

    const updatedUser = await User.findById(user._id);
    expect(updatedUser?.reservedCredits).toBe(0);
    expect(updatedUser?.activeSessionId).toBeUndefined();
  });

  it('should enforce monotonic state protection (late participant_joined cannot overwrite completed)', async () => {
    const roomName = 'interview_monotonic_room';
    const user = await User.create({
      googleId: 'google-monotonic',
      email: 'mono@example.com',
      fullName: 'Mono Candidate',
      freeInterviewStatus: 'used'
    });

    const session = await InterviewSession.create({
      userId: user._id,
      companyId: 'meta',
      roundType: 'dsa',
      difficulty: 'medium',
      language: 'python',
      interviewerPersona: 'Alex (Staff Engineer)',
      roomName,
      status: 'completed',
      entitlementType: 'free_trial',
      entitlementStatus: 'settled',
      reservationExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
      capSeconds: 1500,
      completedAt: new Date()
    });

    // Simulate delayed or out-of-order participant_joined webhook
    const latePayload = JSON.stringify({
      event: 'participant_joined',
      id: 'ev_late_join',
      room: { name: roomName, sid: 'RM_mono' },
      createdAt: Math.floor(Date.now() / 1000)
    });

    const authHeader = await createWebhookAuthHeader(latePayload);

    const res = await request(app)
      .post('/api/v1/webhooks/livekit')
      .set('Authorization', authHeader)
      .set('Content-Type', 'application/json')
      .send(latePayload);

    expect(res.status).toBe(200);

    const checkSession = await InterviewSession.findById(session._id);
    // MUST remain completed!
    expect(checkSession?.status).toBe('completed');
  });

  it('should verify room occupancy before acting on participant_left', async () => {
    const candidateIdentity = 'candidate_occupancy_check';
    const roomName = 'interview_occupancy_room';

    // Mock livekitService.isCandidateInRoom to return true (e.g., reconnected on alternate device/tab)
    const isCandidateSpy = vi.spyOn(livekitService, 'isCandidateInRoom').mockResolvedValueOnce(true);

    const payload = JSON.stringify({
      event: 'participant_left',
      id: 'ev_left_reconnected',
      room: { name: roomName },
      participant: { identity: candidateIdentity },
      createdAt: Math.floor(Date.now() / 1000)
    });

    const authHeader = await createWebhookAuthHeader(payload);

    const res = await request(app)
      .post('/api/v1/webhooks/livekit')
      .set('Authorization', authHeader)
      .set('Content-Type', 'application/json')
      .send(payload);

    expect(res.status).toBe(200);
    expect(isCandidateSpy).toHaveBeenCalledWith(roomName, candidateIdentity);
  });

  it('should allow re-claiming and recovering a webhook event with an expired lease (>60s)', async () => {
    const eventId = 'ev_expired_lease_001';
    const ninetySecondsAgo = new Date(Date.now() - 90 * 1000);

    // Seed event stuck in 'processing' from a crashed worker 90s ago
    await WebhookEvent.create({
      eventId,
      eventType: 'room_finished',
      roomName: 'room_lease_recover',
      processingStatus: 'processing',
      processingLockedAt: ninetySecondsAgo,
      attempts: 1
    });

    const payload = JSON.stringify({
      event: 'room_finished',
      id: eventId,
      room: { name: 'room_lease_recover' },
      createdAt: Math.floor(Date.now() / 1000)
    });

    const authHeader = await createWebhookAuthHeader(payload);

    const res = await request(app)
      .post('/api/v1/webhooks/livekit')
      .set('Authorization', authHeader)
      .set('Content-Type', 'application/json')
      .send(payload);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('success');

    const eventRecord = await WebhookEvent.findOne({ eventId });
    expect(eventRecord?.processingStatus).toBe('processed');
    expect(eventRecord?.attempts).toBe(2);
  });
});

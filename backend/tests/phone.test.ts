import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/database.js';
import { googleAuthService } from '../src/services/googleAuth.service.js';
import { smsService } from '../src/services/sms.service.js';
import { User } from '../src/models/User.js';
import { Session } from '../src/models/Session.js';
import { PhoneOtp } from '../src/models/PhoneOtp.js';

describe('Phone SMS OTP Verification Subsystem (/api/v1/auth/phone)', () => {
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
    await PhoneOtp.deleteMany({});
    vi.restoreAllMocks();
  });

  async function createAuthenticatedSession(customEmail?: string) {
    const email = customEmail || 'phone.candidate@example.com';
    const configRes = await request(app).get('/api/v1/auth/config');
    const onetapCookie = configRes.headers['set-cookie'].find((c: string) => c.startsWith('onetap_nonce='));

    vi.spyOn(googleAuthService, 'verifyIdToken').mockResolvedValueOnce({
      googleId: `google-phone-${email}`,
      email,
      emailVerified: true,
      fullName: 'Phone Candidate',
      givenName: 'Candidate'
    });

    const loginRes = await request(app)
      .post('/api/v1/auth/google')
      .set('Cookie', [onetapCookie])
      .send({ credential: 'mock_token' });

    return {
      cookies: loginRes.headers['set-cookie'] as string[],
      csrfToken: loginRes.body.csrfToken as string,
      user: loginRes.body.user
    };
  }

  describe('POST /api/v1/auth/phone/start', () => {
    it('should reject unauthenticated requests', async () => {
      const res = await request(app)
        .post('/api/v1/auth/phone/start')
        .send({ phone: '+919876543210' });

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('UNAUTHORIZED');
    });

    it('should reject requests missing CSRF token', async () => {
      const { cookies } = await createAuthenticatedSession();

      const res = await request(app)
        .post('/api/v1/auth/phone/start')
        .set('Cookie', cookies)
        .send({ phone: '+919876543210' });

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('FORBIDDEN');
    });

    it('should reject invalid phone format (non-E.164)', async () => {
      const { cookies, csrfToken } = await createAuthenticatedSession();

      const res = await request(app)
        .post('/api/v1/auth/phone/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({ phone: '9876543210' }); // Missing + country code

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('VALIDATION_ERROR');
      expect(res.body.issues[0].message).toContain('E.164');
    });

    it('should dispatch OTP, store HMAC-SHA256 record and return 60-second cooldown', async () => {
      const { cookies, csrfToken } = await createAuthenticatedSession();
      const dispatchSpy = vi.spyOn(smsService, 'dispatchSms').mockResolvedValue();

      const res = await request(app)
        .post('/api/v1/auth/phone/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({ phone: '+919876543210' });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        sent: true,
        cooldownSeconds: 60
      });

      // Verify SMS dispatch call
      expect(dispatchSpy).toHaveBeenCalledTimes(1);
      const dispatchedOtp = dispatchSpy.mock.calls[0][1];
      expect(dispatchedOtp).toMatch(/^\d{6}$/);

      // Verify OTP is keyed HMAC in database and NOT plaintext
      const record = await PhoneOtp.findOne({ phone: '+919876543210' });
      expect(record).toBeDefined();
      expect(record!.otpHash).not.toBe(dispatchedOtp);
      expect(record!.otpHash.length).toBe(64); // SHA-256 length
    });

    it('should enforce 60-second cooldown per authenticated user across different phones', async () => {
      const { cookies, csrfToken } = await createAuthenticatedSession();
      vi.spyOn(smsService, 'dispatchSms').mockResolvedValue();

      // 1. First request to Phone A
      await request(app)
        .post('/api/v1/auth/phone/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({ phone: '+919876543210' });

      // 2. Immediate second request from same user to Phone B
      const immediateRes = await request(app)
        .post('/api/v1/auth/phone/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({ phone: '+919876543211' });

      expect(immediateRes.status).toBe(400);
      expect(immediateRes.body.error).toBe('BAD_REQUEST');
      expect(immediateRes.body.message).toContain('Please wait');
    });

    it('should enforce 60-second cooldown per phone number across different users', async () => {
      const userA = await createAuthenticatedSession('usera@example.com');
      const userB = await createAuthenticatedSession('userb@example.com');
      vi.spyOn(smsService, 'dispatchSms').mockResolvedValue();

      // User A requests code for Phone 1
      await request(app)
        .post('/api/v1/auth/phone/start')
        .set('Cookie', userA.cookies)
        .set('X-CSRF-Token', userA.csrfToken)
        .send({ phone: '+919876543210' });

      // User B attempts to request code for same Phone 1 immediately
      const resB = await request(app)
        .post('/api/v1/auth/phone/start')
        .set('Cookie', userB.cookies)
        .set('X-CSRF-Token', userB.csrfToken)
        .send({ phone: '+919876543210' });

      expect(resB.status).toBe(400);
      expect(resB.body.message).toContain('Please wait');
    });

    it('should enforce maximum 3 OTP dispatches per hour limit per user', async () => {
      const { cookies, csrfToken, user } = await createAuthenticatedSession();
      vi.spyOn(smsService, 'dispatchSms').mockResolvedValue();

      // Set user's otpHourlyCount to 3 in DB
      await User.findByIdAndUpdate(user.id, {
        otpHourlyCount: 3,
        otpHourWindowStart: new Date(Date.now() - 10 * 60 * 1000)
      });

      const res = await request(app)
        .post('/api/v1/auth/phone/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({ phone: '+919876543210' });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Hourly verification limit exceeded for this account');
    });

    it('should enforce maximum 3 OTP dispatches per hour limit per phone', async () => {
      const { cookies, csrfToken } = await createAuthenticatedSession();
      vi.spyOn(smsService, 'dispatchSms').mockResolvedValue();

      // Set phone's hourlyCount to 3
      await PhoneOtp.create({
        userId: (await User.findOne())!._id,
        phone: '+919876543210',
        otpHash: 'mock_hash',
        lastSentAt: new Date(Date.now() - 70 * 1000), // cooldown passed
        hourlyCount: 3,
        hourWindowStart: new Date(Date.now() - 10 * 60 * 1000),
        otpExpiresAt: new Date(Date.now() + 5 * 60 * 1000),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000)
      });

      const res = await request(app)
        .post('/api/v1/auth/phone/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({ phone: '+919876543210' });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Hourly verification limit exceeded for this phone number');
    });

    it('should enforce IP rate limiting when IP exceeds 10 requests per hour', async () => {
      const { cookies, csrfToken } = await createAuthenticatedSession();
      vi.spyOn(smsService, 'dispatchSms').mockResolvedValue();

      const testIp = '198.51.100.42';

      // Seed 10 recent OTP requests from IP '198.51.100.42'
      const mockDocs = Array.from({ length: 10 }, (_, i) => ({
        userId: (new User())._id,
        phone: `+9198765432${i.toString().padStart(2, '0')}`,
        otpHash: 'mock_hash',
        lastSentAt: new Date(Date.now() - 10 * 60 * 1000),
        hourlyCount: 1,
        hourWindowStart: new Date(Date.now() - 10 * 60 * 1000),
        otpExpiresAt: new Date(Date.now() + 5 * 60 * 1000),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        ipAddress: testIp
      }));
      await PhoneOtp.insertMany(mockDocs);

      const res = await request(app)
        .post('/api/v1/auth/phone/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .set('X-Forwarded-For', testIp)
        .send({ phone: '+919876543299' });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Hourly verification limit exceeded for this network');
    });

    it('should atomically handle concurrent requests for the same user', async () => {
      const { cookies, csrfToken } = await createAuthenticatedSession();
      vi.spyOn(smsService, 'dispatchSms').mockResolvedValue();

      // Dispatch 2 concurrent requests at the exact same time
      const [res1, res2] = await Promise.all([
        request(app)
          .post('/api/v1/auth/phone/start')
          .set('Cookie', cookies)
          .set('X-CSRF-Token', csrfToken)
          .send({ phone: '+919876543210' }),
        request(app)
          .post('/api/v1/auth/phone/start')
          .set('Cookie', cookies)
          .set('X-CSRF-Token', csrfToken)
          .send({ phone: '+919876543210' })
      ]);

      const statuses = [res1.status, res2.status];
      expect(statuses).toContain(200);
      expect(statuses).toContain(400);
    });
  });

  describe('POST /api/v1/auth/phone/verify', () => {
    it('should successfully verify code, mark phone verified on user, and delete OTP record', async () => {
      const { cookies, csrfToken, user } = await createAuthenticatedSession();

      let generatedOtp = '';
      vi.spyOn(smsService, 'dispatchSms').mockImplementation(async (_phone, otp) => {
        generatedOtp = otp;
      });

      // Dispatch OTP
      await request(app)
        .post('/api/v1/auth/phone/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({ phone: '+919876543210' });

      // Verify OTP
      const verifyRes = await request(app)
        .post('/api/v1/auth/phone/verify')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          phone: '+919876543210',
          code: generatedOtp
        });

      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body).toEqual({
        verified: true,
        phoneReady: true
      });

      // Confirm User model updated
      const updatedUser = await User.findById(user.id);
      expect(updatedUser!.phone).toBe('+919876543210');
      expect(updatedUser!.phoneVerified).toBe(true);

      // Confirm OTP record deleted
      const otpRecord = await PhoneOtp.findOne({ phone: '+919876543210' });
      expect(otpRecord).toBeNull();
    });

    it('should reject expired OTP (> 5 minutes)', async () => {
      const { cookies, csrfToken } = await createAuthenticatedSession();
      vi.spyOn(smsService, 'dispatchSms').mockResolvedValue();

      await request(app)
        .post('/api/v1/auth/phone/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({ phone: '+919876543210' });

      // Expire the OTP by setting otpExpiresAt in the past
      await PhoneOtp.updateOne({ phone: '+919876543210' }, { otpExpiresAt: new Date(Date.now() - 1000) });

      const res = await request(app)
        .post('/api/v1/auth/phone/verify')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({ phone: '+919876543210', code: '123456' });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Verification code expired');
    });

    it('should reject incorrect code, increment attempts, and throttle on 3 failures', async () => {
      const { cookies, csrfToken } = await createAuthenticatedSession();
      vi.spyOn(smsService, 'dispatchSms').mockResolvedValue();

      await request(app)
        .post('/api/v1/auth/phone/start')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({ phone: '+919876543210' });

      // Attempt 1: wrong code
      const fail1 = await request(app)
        .post('/api/v1/auth/phone/verify')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({ phone: '+919876543210', code: '000000' });

      expect(fail1.status).toBe(400);
      expect(fail1.body.message).toContain('2 attempt(s) remaining');

      // Attempt 2: wrong code
      const fail2 = await request(app)
        .post('/api/v1/auth/phone/verify')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({ phone: '+919876543210', code: '111111' });

      expect(fail2.status).toBe(400);
      expect(fail2.body.message).toContain('1 attempt(s) remaining');

      // Attempt 3: wrong code -> Invalidation
      const fail3 = await request(app)
        .post('/api/v1/auth/phone/verify')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({ phone: '+919876543210', code: '222222' });

      expect(fail3.status).toBe(400);
      expect(fail3.body.message).toContain('Maximum attempts reached');

      // Verify OTP was purged from database
      const record = await PhoneOtp.findOne({ phone: '+919876543210' });
      expect(record).toBeNull();
    });
  });
});

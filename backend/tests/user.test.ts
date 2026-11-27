import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/database.js';
import { googleAuthService } from '../src/services/googleAuth.service.js';
import { User } from '../src/models/User.js';
import { Session } from '../src/models/Session.js';
import { Profile } from '../src/models/Profile.js';

describe('User Account & Profile Management (/api/v1/users & /api/v1/profile)', () => {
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
    vi.restoreAllMocks();
  });

  async function loginTestUser() {
    const configRes = await request(app).get('/api/v1/auth/config');
    const onetapCookie = configRes.headers['set-cookie'].find((c: string) => c.startsWith('onetap_nonce='));

    vi.spyOn(googleAuthService, 'verifyIdToken').mockResolvedValueOnce({
      googleId: 'google-test-4001',
      email: 'profile.tester@example.com',
      emailVerified: true,
      fullName: 'Initial Full Name',
      givenName: 'Initial'
    });

    const loginRes = await request(app)
      .post('/api/v1/auth/google')
      .set('Cookie', [onetapCookie])
      .send({ credential: 'valid_mock_token' });

    return {
      cookies: loginRes.headers['set-cookie'] as string[],
      csrfToken: loginRes.body.csrfToken as string,
      user: loginRes.body.user
    };
  }

  describe('PATCH /api/v1/users/me', () => {
    it('should reject unauthenticated request', async () => {
      const res = await request(app)
        .patch('/api/v1/users/me')
        .send({ fullName: 'New Name' });

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('UNAUTHORIZED');
    });

    it('should reject request missing CSRF token', async () => {
      const { cookies } = await loginTestUser();

      const res = await request(app)
        .patch('/api/v1/users/me')
        .set('Cookie', cookies)
        .send({ fullName: 'New Name' });

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('FORBIDDEN');
    });

    it('should validate phone number format (E.164)', async () => {
      const { cookies, csrfToken } = await loginTestUser();

      const res = await request(app)
        .patch('/api/v1/users/me')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({ phone: '12345' }); // Invalid phone

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('VALIDATION_ERROR');
      expect(res.body.issues[0].message).toContain('E.164');
    });

    it('should successfully update permitted user attributes', async () => {
      const { cookies, csrfToken } = await loginTestUser();

      const res = await request(app)
        .patch('/api/v1/users/me')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          fullName: 'Updated Candidate Name',
          givenName: 'Updated',
          showOnLeaderboard: false,
          phone: '+919876543210'
        });

      expect(res.status).toBe(200);
      expect(res.body.user.fullName).toBe('Updated Candidate Name');
      expect(res.body.user.givenName).toBe('Updated');
      expect(res.body.user.showOnLeaderboard).toBe(false);
      expect(res.body.user.phone).toBe('+919876543210');

      // Verify in database
      const dbUser = await User.findOne({ email: 'profile.tester@example.com' });
      expect(dbUser!.fullName).toBe('Updated Candidate Name');
      expect(dbUser!.phoneVerified).toBe(false); // Reset upon phone change
    });
  });

  describe('GET & PUT /api/v1/profile', () => {
    it('should retrieve candidate profile details', async () => {
      const { cookies } = await loginTestUser();

      const res = await request(app)
        .get('/api/v1/profile')
        .set('Cookie', cookies);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('experienceYears', 0);
      expect(res.body).toHaveProperty('targetRoles');
      expect(Array.isArray(res.body.targetRoles)).toBe(true);
    });

    it('should reject invalid graduation year validation on update', async () => {
      const { cookies, csrfToken } = await loginTestUser();

      const res = await request(app)
        .put('/api/v1/profile')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          graduationYear: 1985 // Must be between 2000 and 2100
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('VALIDATION_ERROR');
    });

    it('should successfully update candidate educational and target role profile', async () => {
      const { cookies, csrfToken } = await loginTestUser();

      const res = await request(app)
        .put('/api/v1/profile')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken)
        .send({
          college: 'IIT Delhi',
          graduationYear: 2026,
          experienceYears: 1,
          targetRoles: ['Backend Engineer', 'Distributed Systems']
        });

      expect(res.status).toBe(200);
      expect(res.body.college).toBe('IIT Delhi');
      expect(res.body.graduationYear).toBe(2026);
      expect(res.body.experienceYears).toBe(1);
      expect(res.body.targetRoles).toEqual(['Backend Engineer', 'Distributed Systems']);

      // Verify database
      const profile = await Profile.findOne();
      expect(profile!.college).toBe('IIT Delhi');
    });
  });
});

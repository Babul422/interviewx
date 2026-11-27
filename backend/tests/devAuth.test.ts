import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/database.js';
import { env, validateEnv } from '../src/config/env.js';
import { User } from '../src/models/User.js';
import { Session } from '../src/models/Session.js';
import { Profile } from '../src/models/Profile.js';

describe('Development-Only Mock Authentication Strategy (/api/v1/auth/dev-login)', () => {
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

  it('should successfully mint dev candidate session in development environment', async () => {
    const res = await request(app).post('/api/v1/auth/dev-login');

    expect(res.status).toBe(200);
    expect(res.body.user).toBeDefined();
    expect(res.body.user.email).toBe('dev.candidate@ai-interview.local');
    expect(res.body.user.phoneVerified).toBe(true);
    expect(res.body.user.credits).toBe(5);
    expect(res.body.csrfToken).toBeDefined();

    // Verify session & csrf cookies were set
    const cookies = res.headers['set-cookie'] as string[];
    expect(cookies).toBeDefined();
    expect(cookies.some((c) => c.startsWith('session_token='))).toBe(true);
    expect(cookies.some((c) => c.startsWith('csrf_token='))).toBe(true);

    // Verify user & profile in database
    const dbUser = await User.findOne({ email: 'dev.candidate@ai-interview.local' });
    expect(dbUser).toBeDefined();
    const dbProfile = await Profile.findOne({ userId: dbUser?._id });
    expect(dbProfile).toBeDefined();
    expect(dbProfile?.resume?.extractedSkills.length).toBeGreaterThan(0);

    // Verify minted session can immediately access protected /auth/me
    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', cookies);

    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('dev.candidate@ai-interview.local');
  });

  it('should be idempotent on repeated dev logins and safely rotate session', async () => {
    const res1 = await request(app).post('/api/v1/auth/dev-login');
    expect(res1.status).toBe(200);

    const cookies1 = res1.headers['set-cookie'] as string[];

    const res2 = await request(app)
      .post('/api/v1/auth/dev-login')
      .set('Cookie', cookies1);

    expect(res2.status).toBe(200);
    expect(res2.body.user.email).toBe('dev.candidate@ai-interview.local');

    // Exactly one User should exist
    const count = await User.countDocuments({ email: 'dev.candidate@ai-interview.local' });
    expect(count).toBe(1);
  });

  it('should report devAuthEnabled: true in /auth/config during non-production', async () => {
    const res = await request(app).get('/api/v1/auth/config');
    expect(res.status).toBe(200);
    expect(res.body.features.devAuthEnabled).toBe(true);
  });

  it('should STRICTLY reject dev-login with 403 Forbidden when NODE_ENV is production', async () => {
    // Force NODE_ENV to production
    const originalEnv = env.NODE_ENV;
    (env as any).NODE_ENV = 'production';

    try {
      const res = await request(app).post('/api/v1/auth/dev-login');

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('FORBIDDEN');
      expect(res.body.message).toContain('strictly disabled in production');

      // No cookies should be set
      expect(res.headers['set-cookie']).toBeUndefined();

      // No dev user should be created
      const dbUser = await User.findOne({ email: 'dev.candidate@ai-interview.local' });
      expect(dbUser).toBeNull();
    } finally {
      (env as any).NODE_ENV = originalEnv;
    }
  });

  it('should report devAuthEnabled: false in /auth/config when NODE_ENV is production', async () => {
    const originalEnv = env.NODE_ENV;
    (env as any).NODE_ENV = 'production';

    try {
      const res = await request(app).get('/api/v1/auth/config');
      expect(res.status).toBe(200);
      expect(res.body.features.devAuthEnabled).toBe(false);
    } finally {
      (env as any).NODE_ENV = originalEnv;
    }
  });

  it('should STRICTLY reject dev-login when process.env.NODE_ENV is production', async () => {
    const originalProcessEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    try {
      const res = await request(app).post('/api/v1/auth/dev-login');

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('FORBIDDEN');
      expect(res.body.message).toContain('strictly disabled in production');
      expect(res.headers['set-cookie']).toBeUndefined();
    } finally {
      process.env.NODE_ENV = originalProcessEnv;
    }
  });

  it('should STRICTLY reject dev-login when NODE_ENV is staging or non-dev', async () => {
    const originalEnv = env.NODE_ENV;
    (env as any).NODE_ENV = 'staging';

    try {
      const res = await request(app).post('/api/v1/auth/dev-login');

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('FORBIDDEN');
      expect(res.headers['set-cookie']).toBeUndefined();
    } finally {
      (env as any).NODE_ENV = originalEnv;
    }
  });

  it('should reject mock credentials on real Google One-Tap endpoint (/api/v1/auth/google)', async () => {
    // Attempting to pass a mock/fake token to the real Google endpoint must fail
    const res = await request(app)
      .post('/api/v1/auth/google')
      .send({
        credential: 'mock-fake-jwt-credential-token',
        nonce: 'valid-test-nonce-1234567890abcdef1234567890abcdef'
      });

    // Google library cryptographic verification fails -> 401 Unauthorized
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('UNAUTHORIZED');

    // Ensure session_token cookie was NOT set
    const cookies = res.headers['set-cookie'] as string[] | undefined;
    if (cookies) {
      expect(cookies.some((c) => c.startsWith('session_token='))).toBe(false);
    }

    // No user created
    const count = await User.countDocuments();
    expect(count).toBe(0);
  });

  it('should safely handle Google invalid_client error on callback without exposing secrets', async () => {
    const res = await request(app)
      .get('/api/v1/auth/google/callback')
      .query({
        error: 'invalid_client',
        error_description: 'The OAuth client was not found.'
      });

    // Must redirect to frontend login with error query
    expect(res.status).toBe(302);
    expect(res.headers.location).toContain('/login?error=The%20OAuth%20client%20was%20not%20found.');

    // Must not expose client secret or internal server details
    expect(res.headers.location).not.toContain(env.GOOGLE_CLIENT_SECRET);
    expect(res.headers.location).not.toContain(env.COOKIE_SECRET);
  });

  it('should fail environment validation in production if placeholder Google credentials are used', () => {
    expect(() => {
      validateEnv({
        NODE_ENV: 'production',
        MONGODB_URI: 'mongodb://localhost:27017/prod_db',
        GOOGLE_CLIENT_ID: 'mock-google-client-id.apps.googleusercontent.com',
        GOOGLE_CLIENT_SECRET: 'real-secret-must-be-provided',
        COOKIE_SECRET: 'a_very_secure_production_cookie_secret_123456',
        OTP_SECRET: 'a_very_secure_production_otp_secret_123456789',
        LIVEKIT_API_KEY: 'prod_key',
        LIVEKIT_API_SECRET: 'prod_secret_must_be_at_least_32_characters_long'
      });
    }).toThrow(/Default placeholder GOOGLE_CLIENT_ID is not permitted in production/);

    expect(() => {
      validateEnv({
        NODE_ENV: 'production',
        MONGODB_URI: 'mongodb://localhost:27017/prod_db',
        GOOGLE_CLIENT_ID: 'real-google-id.apps.googleusercontent.com',
        GOOGLE_CLIENT_SECRET: 'mock-google-client-secret',
        COOKIE_SECRET: 'a_very_secure_production_cookie_secret_123456',
        OTP_SECRET: 'a_very_secure_production_otp_secret_123456789',
        LIVEKIT_API_KEY: 'prod_key',
        LIVEKIT_API_SECRET: 'prod_secret_must_be_at_least_32_characters_long'
      });
    }).toThrow(/Default placeholder GOOGLE_CLIENT_SECRET is not permitted in production/);
  });

  it('should enforce session expiration and immediately reject expired sessions', async () => {
    // 1. Log in via dev-login
    const loginRes = await request(app).post('/api/v1/auth/dev-login');
    expect(loginRes.status).toBe(200);
    const cookies = loginRes.headers['set-cookie'] as string[];

    // 2. Artificially expire the session in MongoDB
    await Session.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });

    // 3. Attempt to access protected endpoint
    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', cookies);

    expect(meRes.status).toBe(401);
    expect(meRes.body.error).toBe('UNAUTHORIZED');
  });

  it('should enforce CSRF protection on state-changing requests', async () => {
    // 1. Log in via dev-login
    const loginRes = await request(app).post('/api/v1/auth/dev-login');
    expect(loginRes.status).toBe(200);
    const cookies = loginRes.headers['set-cookie'] as string[];
    const csrfToken = loginRes.body.csrfToken;

    // 2. Attempt POST /auth/logout without X-CSRF-Token header -> must fail 403
    const rejectedRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', cookies);

    expect(rejectedRes.status).toBe(403);
    expect(rejectedRes.body.error).toBe('FORBIDDEN');

    // 3. Attempt POST /auth/logout with mismatched X-CSRF-Token header -> must fail 403
    const mismatchedRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', 'mismatched-csrf-token-1234567890');

    expect(mismatchedRes.status).toBe(403);
    expect(mismatchedRes.body.error).toBe('FORBIDDEN');

    // 4. Attempt POST /auth/logout with valid X-CSRF-Token header -> must succeed 200
    const successRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrfToken);

    expect(successRes.status).toBe(200);
    expect(successRes.body.success).toBe(true);

    // 5. Subsequent access to /auth/me with the same cookies must be rejected (revoked session)
    const afterLogoutRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', cookies);

    expect(afterLogoutRes.status).toBe(401);
  });
});


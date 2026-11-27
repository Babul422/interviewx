import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/database.js';
import { googleAuthService } from '../src/services/googleAuth.service.js';
import { User } from '../src/models/User.js';
import { Session } from '../src/models/Session.js';
import { UsedNonce } from '../src/models/UsedNonce.js';
import { UnauthorizedError, ForbiddenError } from '../src/errors/AppError.js';
import { sanitizeRedirect } from '../src/controllers/auth.controller.js';

describe('Google Authentication, Nonce Replay & Session Security (/api/v1/auth)', () => {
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
    await UsedNonce.deleteMany({});
    vi.restoreAllMocks();
  });

  describe('GET /api/v1/auth/config & /api/v1/auth/google/nonce', () => {
    it('should return public client configuration with generated nonce and set signed cookie', async () => {
      const res = await request(app).get('/api/v1/auth/config');

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('googleClientId');
      expect(res.body).toHaveProperty('nonce');
      expect(res.body.features).toEqual({
        phoneVerificationRequired: false,
        freeTierEnabled: true,
        auth0Enabled: true,
        devAuthEnabled: true
      });
      expect(res.body).not.toHaveProperty('googleClientSecret');

      const cookies = res.headers['set-cookie'];
      expect(cookies.find((c: string) => c.startsWith('onetap_nonce='))).toBeDefined();
    });

    it('should generate a fresh nonce on /api/v1/auth/google/nonce', async () => {
      const res = await request(app).get('/api/v1/auth/google/nonce');

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('nonce');
      expect(typeof res.body.nonce).toBe('string');
      expect(res.body.nonce.length).toBe(64); // 32 bytes hex
    });
  });

  describe('Open Redirect Defense: sanitizeRedirect helper', () => {
    it('should strictly sanitize open redirect attack vectors', () => {
      expect(sanitizeRedirect('https://evil.com')).toBe('/dashboard');
      expect(sanitizeRedirect('//evil.com')).toBe('/dashboard');
      expect(sanitizeRedirect('///evil.com')).toBe('/dashboard');
      expect(sanitizeRedirect('/\\evil.com')).toBe('/dashboard');
      expect(sanitizeRedirect('javascript:alert(1)')).toBe('/dashboard');
      expect(sanitizeRedirect('')).toBe('/dashboard');
      expect(sanitizeRedirect(null)).toBe('/dashboard');
      expect(sanitizeRedirect(undefined)).toBe('/dashboard');

      // Valid relative paths
      expect(sanitizeRedirect('/interview/setup')).toBe('/interview/setup');
      expect(sanitizeRedirect('/plans')).toBe('/plans');
    });
  });

  describe('GET /api/v1/auth/google (Initiation)', () => {
    it('should set signed oauth_state cookie and return auth URL when JSON requested', async () => {
      const res = await request(app)
        .get('/api/v1/auth/google?format=json')
        .set('Accept', 'application/json');

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('authUrl');
      expect(res.body.authUrl).toContain('accounts.google.com');

      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      const oauthCookie = cookies.find((c: string) => c.startsWith('oauth_state='));
      expect(oauthCookie).toBeDefined();
      expect(oauthCookie).toContain('HttpOnly');
    });

    it('should redirect 302 to Google when format is browser redirect', async () => {
      const res = await request(app).get('/api/v1/auth/google');

      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('accounts.google.com');
    });
  });

  describe('GET /api/v1/auth/google/callback', () => {
    it('should handle denied consent or Google error gracefully', async () => {
      const res = await request(app).get(
        '/api/v1/auth/google/callback?error=access_denied&error_description=User+denied+access'
      );

      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('/login?error=');
    });

    it('should reject callback with missing authorization code', async () => {
      const res = await request(app).get('/api/v1/auth/google/callback');

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('BAD_REQUEST');
      expect(res.body.message).toContain('Missing authorization code');
    });

    it('should reject callback when OAuth state cookie is missing', async () => {
      const res = await request(app).get(
        '/api/v1/auth/google/callback?code=mock_code&state=mock_state'
      );

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('BAD_REQUEST');
      expect(res.body.message).toContain('Missing or expired OAuth state');
    });

    it('should reject callback when state does not match cookie (CSRF attempt)', async () => {
      const initRes = await request(app).get('/api/v1/auth/google?format=json');
      const cookies = initRes.headers['set-cookie'];
      const oauthCookie = cookies.find((c: string) => c.startsWith('oauth_state='));

      const callbackRes = await request(app)
        .get('/api/v1/auth/google/callback?code=valid_code&state=forged_state_parameter')
        .set('Cookie', [oauthCookie]);

      expect(callbackRes.status).toBe(400);
      expect(callbackRes.body.error).toBe('BAD_REQUEST');
      expect(callbackRes.body.message).toContain('OAuth state mismatch');
    });

    it('should successfully complete OAuth authorization code flow and sanitize redirect', async () => {
      const initRes = await request(app).get('/api/v1/auth/google?redirect=/interview/setup&format=json');
      const cookies = initRes.headers['set-cookie'];
      const oauthCookie = cookies.find((c: string) => c.startsWith('oauth_state='));

      const url = new URL(initRes.body.authUrl);
      const stateParam = url.searchParams.get('state')!;

      vi.spyOn(googleAuthService, 'exchangeCodeAndVerify').mockResolvedValueOnce({
        googleId: 'google-sub-1001',
        email: 'alex.chen@example.com',
        emailVerified: true,
        fullName: 'Alex Chen',
        givenName: 'Alex',
        pictureUrl: 'https://lh3.googleusercontent.com/avatar.jpg'
      });

      const callbackRes = await request(app)
        .get(`/api/v1/auth/google/callback?code=valid_google_code&state=${stateParam}`)
        .set('Cookie', [oauthCookie]);

      expect(callbackRes.status).toBe(302);
      expect(callbackRes.headers.location).toContain('/interview/setup');

      // Verify Session was persisted
      const user = await User.findOne({ email: 'alex.chen@example.com' });
      expect(user).toBeDefined();

      const session = await Session.findOne({ userId: user!._id });
      expect(session).toBeDefined();
      expect(session!.isValid).toBe(true);

      // Verify cookies
      const callbackCookies = callbackRes.headers['set-cookie'];
      const sessionCookie = callbackCookies.find((c: string) => c.startsWith('session_token='));
      expect(sessionCookie).toBeDefined();
      expect(sessionCookie).toContain('HttpOnly');
      expect(sessionCookie).toContain('SameSite=Lax');
    });

    it('should reject replay attempts reusing the same OAuth state', async () => {
      const initRes = await request(app).get('/api/v1/auth/google?format=json');
      const cookies = initRes.headers['set-cookie'];
      const oauthCookie = cookies.find((c: string) => c.startsWith('oauth_state='));

      const url = new URL(initRes.body.authUrl);
      const stateParam = url.searchParams.get('state')!;

      vi.spyOn(googleAuthService, 'exchangeCodeAndVerify').mockResolvedValue({
        googleId: 'google-sub-replay',
        email: 'replay@example.com',
        emailVerified: true,
        fullName: 'Replay User'
      });

      // 1. First attempt succeeds
      const firstRes = await request(app)
        .get(`/api/v1/auth/google/callback?code=code_1&state=${stateParam}&format=json`)
        .set('Cookie', [oauthCookie]);
      expect(firstRes.status).toBe(200);

      // 2. Replay attempt with same state parameter must be rejected
      const replayRes = await request(app)
        .get(`/api/v1/auth/google/callback?code=code_2&state=${stateParam}&format=json`)
        .set('Cookie', [oauthCookie]);

      expect(replayRes.status).toBe(401);
      expect(replayRes.body.error).toBe('UNAUTHORIZED');
      expect(replayRes.body.message).toContain('replay attack detected');
    });
  });

  describe('Google One-Tap Nonce Verification (Section B)', () => {
    it('should successfully authenticate when a valid nonce is provided', async () => {
      // 1. Fetch config to acquire nonce and signed cookie
      const configRes = await request(app).get('/api/v1/auth/config');
      const nonce = configRes.body.nonce;
      const onetapCookie = configRes.headers['set-cookie'].find((c: string) => c.startsWith('onetap_nonce='));

      vi.spyOn(googleAuthService, 'verifyIdToken').mockResolvedValueOnce({
        googleId: 'google-onetap-2001',
        email: 'priya.patel@example.com',
        emailVerified: true,
        fullName: 'Priya Patel',
        givenName: 'Priya',
        nonce
      });

      const res = await request(app)
        .post('/api/v1/auth/google')
        .set('Cookie', [onetapCookie])
        .send({ credential: 'valid_jwt_id_token' });

      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe('priya.patel@example.com');
      expect(res.body.csrfToken).toBeDefined();

      const user = await User.findOne({ email: 'priya.patel@example.com' });
      expect(user).toBeDefined();
    });

    it('should reject One-Tap login when nonce cookie is missing', async () => {
      const res = await request(app)
        .post('/api/v1/auth/google')
        .send({ credential: 'token_without_nonce_cookie' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('BAD_REQUEST');
      expect(res.body.message).toContain('Missing or expired One-Tap login nonce');
    });

    it('should reject One-Tap login when Google ID token nonce does not match expected nonce', async () => {
      const configRes = await request(app).get('/api/v1/auth/config');
      const onetapCookie = configRes.headers['set-cookie'].find((c: string) => c.startsWith('onetap_nonce='));

      vi.spyOn(googleAuthService, 'verifyIdToken').mockRejectedValueOnce(
        new UnauthorizedError('Google ID token nonce mismatch (replay protection)')
      );

      const res = await request(app)
        .post('/api/v1/auth/google')
        .set('Cookie', [onetapCookie])
        .send({ credential: 'token_with_mismatched_nonce' });

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('UNAUTHORIZED');
      expect(res.body.message).toContain('nonce mismatch');
    });

    it('should reject replay attack attempting to reuse the same One-Tap nonce', async () => {
      const configRes = await request(app).get('/api/v1/auth/config');
      const nonce = configRes.body.nonce;
      const onetapCookie = configRes.headers['set-cookie'].find((c: string) => c.startsWith('onetap_nonce='));

      vi.spyOn(googleAuthService, 'verifyIdToken').mockResolvedValue({
        googleId: 'google-onetap-replay',
        email: 'onetap.replay@example.com',
        emailVerified: true,
        fullName: 'OneTap User',
        nonce
      });

      // 1. First submission succeeds
      const firstRes = await request(app)
        .post('/api/v1/auth/google')
        .set('Cookie', [onetapCookie])
        .send({ credential: 'valid_token' });

      expect(firstRes.status).toBe(200);

      // 2. Replay attempt with same nonce
      const replayRes = await request(app)
        .post('/api/v1/auth/google')
        .set('Cookie', [onetapCookie])
        .send({ credential: 'replayed_token' });

      expect(replayRes.status).toBe(401);
      expect(replayRes.body.error).toBe('UNAUTHORIZED');
      expect(replayRes.body.message).toContain('replay attack detected');
    });
  });

  describe('Account Linking Security (Section E)', () => {
    it('should REJECT silent account linking when user exists by email without googleId', async () => {
      // Existing account created without Google ID
      await User.create({
        email: 'unlinked@example.com',
        fullName: 'Existing Unlinked User',
        rankTier: 'Soldier'
      });

      const configRes = await request(app).get('/api/v1/auth/config');
      const onetapCookie = configRes.headers['set-cookie'].find((c: string) => c.startsWith('onetap_nonce='));

      vi.spyOn(googleAuthService, 'verifyIdToken').mockResolvedValueOnce({
        googleId: 'google-new-id',
        email: 'unlinked@example.com',
        emailVerified: true,
        fullName: 'Existing Unlinked User'
      });

      const res = await request(app)
        .post('/api/v1/auth/google')
        .set('Cookie', [onetapCookie])
        .send({ credential: 'linking_attempt_token' });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('CONFLICT');
      expect(res.body.message).toContain('Silent account linking is disabled for security');

      // Ensure user was NOT modified
      const user = await User.findOne({ email: 'unlinked@example.com' });
      expect(user!.googleId).toBeUndefined();
    });

    it('should REJECT account collision when email is associated with a different Google account', async () => {
      await User.create({
        googleId: 'google-account-A',
        email: 'target@example.com',
        fullName: 'Original User'
      });

      const configRes = await request(app).get('/api/v1/auth/config');
      const onetapCookie = configRes.headers['set-cookie'].find((c: string) => c.startsWith('onetap_nonce='));

      vi.spyOn(googleAuthService, 'verifyIdToken').mockResolvedValueOnce({
        googleId: 'google-account-B',
        email: 'target@example.com',
        emailVerified: true,
        fullName: 'Attacker'
      });

      const res = await request(app)
        .post('/api/v1/auth/google')
        .set('Cookie', [onetapCookie])
        .send({ credential: 'attacker_credential' });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('CONFLICT');
      expect(res.body.message).toContain('already associated with a different Google account');
    });
  });

  describe('Session Rotation, Revocation & CSRF Security (Section D)', () => {
    it('should rotate session ID when authenticating with a pre-existing session', async () => {
      // 1. Initial login
      const configRes1 = await request(app).get('/api/v1/auth/config');
      const onetapCookie1 = configRes1.headers['set-cookie'].find((c: string) => c.startsWith('onetap_nonce='));

      vi.spyOn(googleAuthService, 'verifyIdToken').mockResolvedValueOnce({
        googleId: 'google-rotate-user',
        email: 'rotate@example.com',
        emailVerified: true,
        fullName: 'Rotate User'
      });

      const login1 = await request(app)
        .post('/api/v1/auth/google')
        .set('Cookie', [onetapCookie1])
        .send({ credential: 'token_1' });

      const oldCookies = login1.headers['set-cookie'];
      const oldSessionCookie = oldCookies.find((c: string) => c.startsWith('session_token='));

      // 2. Re-authenticate while carrying the old session cookie
      const configRes2 = await request(app).get('/api/v1/auth/config');
      const onetapCookie2 = configRes2.headers['set-cookie'].find((c: string) => c.startsWith('onetap_nonce='));

      vi.spyOn(googleAuthService, 'verifyIdToken').mockResolvedValueOnce({
        googleId: 'google-rotate-user',
        email: 'rotate@example.com',
        emailVerified: true,
        fullName: 'Rotate User'
      });

      const login2 = await request(app)
        .post('/api/v1/auth/google')
        .set('Cookie', [onetapCookie2, oldSessionCookie])
        .send({ credential: 'token_2' });

      const newCookies = login2.headers['set-cookie'];
      const newSessionCookie = newCookies.find((c: string) => c.startsWith('session_token='));

      expect(newSessionCookie).not.toEqual(oldSessionCookie);

      // Verify that the old session token was revoked and can no longer access /me
      const oldAccessRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Cookie', [oldSessionCookie]);

      expect(oldAccessRes.status).toBe(401);

      // Verify new session token can access /me
      const newAccessRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Cookie', [newSessionCookie]);

      expect(newAccessRes.status).toBe(200);
    });

    it('should immediately reject revoked sessions before MongoDB TTL runs', async () => {
      const configRes = await request(app).get('/api/v1/auth/config');
      const onetapCookie = configRes.headers['set-cookie'].find((c: string) => c.startsWith('onetap_nonce='));

      vi.spyOn(googleAuthService, 'verifyIdToken').mockResolvedValueOnce({
        googleId: 'google-ttl-user',
        email: 'ttl@example.com',
        emailVerified: true,
        fullName: 'TTL User'
      });

      const loginRes = await request(app)
        .post('/api/v1/auth/google')
        .set('Cookie', [onetapCookie])
        .send({ credential: 'token' });

      const cookies = loginRes.headers['set-cookie'];

      // Manually revoke session in database
      await Session.updateMany({}, { $set: { isValid: false } });

      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Cookie', cookies);

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('UNAUTHORIZED');
    });

    it('should enforce strict CSRF header vs cookie vs session secret match', async () => {
      const configRes = await request(app).get('/api/v1/auth/config');
      const onetapCookie = configRes.headers['set-cookie'].find((c: string) => c.startsWith('onetap_nonce='));

      vi.spyOn(googleAuthService, 'verifyIdToken').mockResolvedValueOnce({
        googleId: 'google-csrf-user',
        email: 'csrf@example.com',
        emailVerified: true,
        fullName: 'CSRF User'
      });

      const loginRes = await request(app)
        .post('/api/v1/auth/google')
        .set('Cookie', [onetapCookie])
        .send({ credential: 'token' });

      const cookies = loginRes.headers['set-cookie'];
      const csrfToken = loginRes.body.csrfToken;

      // 1. Missing header -> 403
      const noHeaderRes = await request(app)
        .post('/api/v1/auth/logout')
        .set('Cookie', cookies);
      expect(noHeaderRes.status).toBe(403);
      expect(noHeaderRes.body.message).toContain('Missing CSRF token');

      // 2. Mismatched header vs cookie -> 403
      const badHeaderRes = await request(app)
        .post('/api/v1/auth/logout')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', 'tampered_csrf_token_value_not_matching_cookie');
      expect(badHeaderRes.status).toBe(403);
      expect(badHeaderRes.body.message).toContain('does not match');

      // 3. Valid matching CSRF token in header and cookie -> 200
      const validLogoutRes = await request(app)
        .post('/api/v1/auth/logout')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken);
      expect(validLogoutRes.status).toBe(200);
      expect(validLogoutRes.body.success).toBe(true);
    });
  });
});

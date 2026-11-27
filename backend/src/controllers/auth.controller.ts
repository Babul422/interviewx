import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { googleAuthService } from '../services/googleAuth.service.js';
import { auth0Service } from '../services/auth0.service.js';
import { sessionService } from '../services/session.service.js';
import { BadRequestError } from '../errors/AppError.js';
import { User } from '../models/User.js';
import { Profile } from '../models/Profile.js';

/**
 * Sanitizes redirect URLs to strictly prevent open redirect vulnerabilities.
 * Only allows relative paths starting with '/' and disallows protocol-relative '//'.
 */
export function sanitizeRedirect(target?: unknown): string {
  if (typeof target !== 'string' || target.trim().length === 0) {
    return '/dashboard';
  }
  const trimmed = target.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('\\')) {
    return trimmed;
  }
  return '/dashboard';
}

export function setAuthCookies(
  res: Response,
  sessionToken: string,
  csrfToken: string,
  expiresAt: Date
): void {
  res.cookie('session_token', sessionToken, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: expiresAt
  });

  res.cookie('csrf_token', csrfToken, {
    httpOnly: false, // Accessible by frontend JS for X-CSRF-Token header
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: expiresAt
  });
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie('session_token', { path: '/' });
  res.clearCookie('csrf_token', { path: '/' });
}

export class AuthController {
  /**
   * GET /api/v1/auth/config
   * Returns public OAuth client ID, generated One-Tap nonce, and enabled feature flags.
   */
  public getConfig(_req: Request, res: Response): void {
    const nonce = crypto.randomBytes(32).toString('hex');

    res.cookie('onetap_nonce', nonce, {
      signed: true,
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/v1/auth',
      maxAge: 10 * 60 * 1000 // 10 minutes
    });

    res.status(200).json({
      googleClientId: env.GOOGLE_CLIENT_ID,
      auth0: auth0Service.getConfig(),
      nonce,
      features: {
        phoneVerificationRequired: false,
        freeTierEnabled: true,
        auth0Enabled: true,
        devAuthEnabled:
          env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'production'
      }
    });
  }

  /**
   * POST /api/v1/auth/dev-login
   * DEVELOPMENT-ONLY: Mints a local development authenticated session for offline engineering.
   * Strictly forbidden in production environments.
   */
  public devLogin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (env.NODE_ENV === 'production' || process.env.NODE_ENV === 'production') {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'Mock development authentication is strictly disabled in production environments.'
        });
        return;
      }

      if (env.NODE_ENV !== 'development' && env.NODE_ENV !== 'test') {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'Mock development authentication is only available when NODE_ENV is development.'
        });
        return;
      }

      const devEmail = 'dev.candidate@ai-interview.local';
      let user = await User.findOne({ email: devEmail });

      if (!user) {
        user = await User.create({
          googleId: 'dev-mock-google-id',
          email: devEmail,
          emailVerified: true,
          fullName: 'Alex Developer',
          givenName: 'Alex',
          pictureUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=Alex',
          phone: '+15551234567',
          phoneVerified: true,
          credits: 5,
          freeInterviewStatus: 'available',
          rankTier: 'Knight',
          points: 350,
          signedUp: true,
          onboardingCompleted: true,
          onboardingCompletedAt: new Date()
        });
      } else if (!user.onboardingCompleted) {
        user.onboardingCompleted = true;
        user.onboardingCompletedAt = new Date();
        await user.save();
      }

      // Ensure profile with skills exists so candidate can access all mock rounds
      await Profile.findOneAndUpdate(
        { userId: user._id },
        {
          $setOnInsert: {
            userId: user._id,
            experienceYears: 3,
            targetRoles: ['Full Stack Engineer', 'Backend Engineer'],
            resume: {
              filename: 'resume_alex_dev.pdf',
              storagePath: 'uploads/resumes/mock_dev_resume.pdf',
              s3Key: 'mock_dev_key',
              sizeBytes: 10240,
              isExperienced: true,
              extractedSkills: ['TypeScript', 'Node.js', 'React', 'Python', 'WebRTC', 'MongoDB'],
              uploadedAt: new Date()
            }
          }
        },
        { upsert: true, new: true }
      );

      const oldSessionToken = req.cookies?.session_token || req.signedCookies?.session_token;
      const { session, sessionToken, csrfToken } = await sessionService.createSession(
        user._id,
        req.ip,
        req.headers['user-agent'],
        oldSessionToken
      );

      setAuthCookies(res, sessionToken, csrfToken, session.expiresAt);

      res.status(200).json({
        user: {
          id: user._id,
          email: user.email,
          fullName: user.fullName,
          givenName: user.givenName,
          pictureUrl: user.pictureUrl,
          phone: user.phone,
          phoneVerified: user.phoneVerified,
          signedUp: user.signedUp,
          onboardingCompleted: user.onboardingCompleted ?? true,
          onboardingCompletedAt: user.onboardingCompletedAt,
          rankTier: user.rankTier,
          points: user.points,
          credits: user.credits,
          freeInterviewStatus: user.freeInterviewStatus,
          unlimitedPassUntil: user.unlimitedPassUntil,
          isAdmin: user.isAdmin
        },
        csrfToken,
        expiresAt: session.expiresAt
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/v1/auth/google/nonce
   * Generates a fresh cryptographically secure nonce for Google One-Tap.
   */
  public getOneTapNonce(_req: Request, res: Response): void {
    const nonce = crypto.randomBytes(32).toString('hex');

    res.cookie('onetap_nonce', nonce, {
      signed: true,
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/v1/auth',
      maxAge: 10 * 60 * 1000 // 10 minutes
    });

    res.status(200).json({ nonce });
  }

  /**
   * GET /api/v1/auth/google
   * Generates state & nonce, sets signed cookie, and initiates OAuth code flow.
   */
  public initiateGoogleAuth(req: Request, res: Response): void {
    const state = crypto.randomBytes(32).toString('hex');
    const nonce = crypto.randomBytes(32).toString('hex');
    const sanitizedRedirect = sanitizeRedirect(req.query.redirect);

    const statePayload = JSON.stringify({
      state,
      nonce,
      redirect: sanitizedRedirect,
      createdAt: Date.now()
    });

    // Store state in signed, HttpOnly cookie with 10-minute expiry
    res.cookie('oauth_state', statePayload, {
      signed: true,
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/v1/auth/google',
      maxAge: 10 * 60 * 1000 // 10 minutes
    });

    const authUrl = googleAuthService.generateAuthUrl(state, nonce);

    // If client requested JSON (e.g. SPA fetch), return auth URL
    if (req.query.format === 'json' || req.headers.accept?.includes('application/json')) {
      res.status(200).json({ authUrl });
      return;
    }

    res.redirect(302, authUrl);
  }

  /**
   * GET /api/v1/auth/google/callback
   * Handles Google callback with authorization code, validates state, issues session.
   */
  public async handleGoogleCallback(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { code, state, error, error_description } = req.query;

      // 1. Handle user denied consent or Google error
      if (error) {
        res.clearCookie('oauth_state', { path: '/api/v1/auth/google' });
        const redirectUrl = `${env.FRONTEND_URL}/login?error=${encodeURIComponent(
          (error_description as string) || (error as string)
        )}`;
        res.redirect(302, redirectUrl);
        return;
      }

      if (!code || typeof code !== 'string') {
        res.clearCookie('oauth_state', { path: '/api/v1/auth/google' });
        throw new BadRequestError('Missing authorization code from Google callback');
      }

      // 2. Read and validate signed oauth_state cookie
      const signedCookie = req.signedCookies.oauth_state;
      if (!signedCookie) {
        res.clearCookie('oauth_state', { path: '/api/v1/auth/google' });
        throw new BadRequestError('Missing or expired OAuth state cookie');
      }

      let parsedState: { state: string; nonce: string; redirect?: string; createdAt?: number };
      try {
        parsedState = JSON.parse(signedCookie);
      } catch {
        res.clearCookie('oauth_state', { path: '/api/v1/auth/google' });
        throw new BadRequestError('Corrupt OAuth state cookie');
      }

      // 3. Enforce 10-minute maximum state lifetime
      const maxAgeMs = 10 * 60 * 1000;
      if (parsedState.createdAt && Date.now() - parsedState.createdAt > maxAgeMs) {
        res.clearCookie('oauth_state', { path: '/api/v1/auth/google' });
        throw new BadRequestError('OAuth state has expired');
      }

      // 4. Validate State Match (CSRF Protection)
      if (!state || state !== parsedState.state) {
        res.clearCookie('oauth_state', { path: '/api/v1/auth/google' });
        throw new BadRequestError('OAuth state mismatch (potential CSRF attempt)');
      }

      // 5. Replay Protection: Consume state nonce
      await sessionService.consumeNonce(parsedState.state, 'oauth_state');

      // 6. Exchange code and cryptographically verify ID token with nonce
      const verifiedGoogleUser = await googleAuthService.exchangeCodeAndVerify(
        code,
        parsedState.nonce
      );

      // 7. Provision or retrieve user (anti-takeover checks enforced)
      const user = await sessionService.provisionOrUpdateUser(verifiedGoogleUser);

      // 8. Session Rotation: Invalidate any old session token present
      const oldSessionToken = req.cookies?.session_token || req.signedCookies?.session_token;
      const { session, sessionToken, csrfToken } = await sessionService.createSession(
        user._id,
        req.ip,
        req.headers['user-agent'],
        oldSessionToken
      );

      // 9. Clear one-time OAuth state cookie
      res.clearCookie('oauth_state', { path: '/api/v1/auth/google' });

      // 10. Set fresh session and CSRF cookies
      setAuthCookies(res, sessionToken, csrfToken, session.expiresAt);

      // If client requested JSON format, return user body
      if (req.query.format === 'json' || req.headers.accept?.includes('application/json')) {
        res.status(200).json({
          user: {
            id: user._id,
            email: user.email,
            fullName: user.fullName,
            givenName: user.givenName,
            pictureUrl: user.pictureUrl,
            phone: user.phone,
            phoneVerified: user.phoneVerified,
            signedUp: user.signedUp,
            rankTier: user.rankTier,
            points: user.points,
            credits: user.credits,
            freeInterviewStatus: user.freeInterviewStatus,
            unlimitedPassUntil: user.unlimitedPassUntil,
            isAdmin: user.isAdmin
          },
          csrfToken,
          expiresAt: session.expiresAt
        });
        return;
      }

      // Redirect to sanitized relative path on frontend application
      const targetPath = sanitizeRedirect(parsedState.redirect);
      res.redirect(302, `${env.FRONTEND_URL}${targetPath}`);
    } catch (error) {
      // Ensure state cookie is cleared on failure
      res.clearCookie('oauth_state', { path: '/api/v1/auth/google' });
      next(error);
    }
  }

  /**
   * POST /api/v1/auth/google
   * Verifies Google One-Tap credential ID token with nonce replay protection.
   */
  public async verifyGoogleOneTap(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { credential, nonce: bodyNonce } = req.body;

      // Nonce must be provided via signed cookie or body
      const expectedNonce = req.signedCookies?.onetap_nonce || bodyNonce;
      if (!expectedNonce || typeof expectedNonce !== 'string') {
        throw new BadRequestError('Missing or expired One-Tap login nonce');
      }

      // 1. Verify Google ID token and enforce nonce match
      const verifiedGoogleUser = await googleAuthService.verifyIdToken(credential, expectedNonce);

      // 2. Replay Protection: Consume nonce immediately
      await sessionService.consumeNonce(expectedNonce, 'onetap_nonce');

      // 3. Clear one-time onetap_nonce cookie
      res.clearCookie('onetap_nonce', { path: '/api/v1/auth' });

      // 4. Provision or retrieve user
      const user = await sessionService.provisionOrUpdateUser(verifiedGoogleUser);

      // 5. Session Rotation: Invalidate any old session token present
      const oldSessionToken = req.cookies?.session_token || req.signedCookies?.session_token;
      const { session, sessionToken, csrfToken } = await sessionService.createSession(
        user._id,
        req.ip,
        req.headers['user-agent'],
        oldSessionToken
      );

      // 6. Set fresh session and CSRF cookies
      setAuthCookies(res, sessionToken, csrfToken, session.expiresAt);

      res.status(200).json({
        user: {
          id: user._id,
          email: user.email,
          fullName: user.fullName,
          givenName: user.givenName,
          pictureUrl: user.pictureUrl,
          phone: user.phone,
          phoneVerified: user.phoneVerified,
          signedUp: user.signedUp,
          onboardingCompleted: user.onboardingCompleted ?? true,
          onboardingCompletedAt: user.onboardingCompletedAt,
          rankTier: user.rankTier,
          points: user.points,
          credits: user.credits,
          freeInterviewStatus: user.freeInterviewStatus,
          unlimitedPassUntil: user.unlimitedPassUntil,
          isAdmin: user.isAdmin
        },
        csrfToken,
        expiresAt: session.expiresAt
      });
    } catch (error) {
      // Clear nonce cookie on error
      res.clearCookie('onetap_nonce', { path: '/api/v1/auth' });
      next(error);
    }
  }

  /**
   * POST /api/v1/auth/auth0
   * Verifies Auth0 JWT credential, provisions or binds user by email,
   * preserves all existing onboarding and interview records, and issues session cookie.
   */
  public async auth0Login(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const token = req.body?.token || req.headers.authorization?.replace(/^Bearer\s+/i, '');
      if (!token) {
        throw new BadRequestError('Missing Auth0 token credential');
      }

      // 1. Verify Auth0 token claims
      const claims = await auth0Service.verifyToken(token);

      // 2. Provision or securely link to existing user by email
      const user = await sessionService.provisionOrUpdateAuth0User(claims);

      // 3. Session Rotation: Invalidate prior session if present
      const oldSessionToken = req.cookies?.session_token || req.signedCookies?.session_token;
      const { session, sessionToken, csrfToken } = await sessionService.createSession(
        user._id,
        req.ip,
        req.headers['user-agent'],
        oldSessionToken
      );

      // 4. Set fresh session and CSRF cookies
      setAuthCookies(res, sessionToken, csrfToken, session.expiresAt);

      res.status(200).json({
        user: {
          id: user._id,
          email: user.email,
          fullName: user.fullName,
          givenName: user.givenName,
          pictureUrl: user.pictureUrl,
          phone: user.phone,
          phoneVerified: user.phoneVerified,
          signedUp: user.signedUp,
          onboardingCompleted: user.onboardingCompleted ?? true,
          onboardingCompletedAt: user.onboardingCompletedAt,
          rankTier: user.rankTier,
          points: user.points,
          credits: user.credits,
          freeInterviewStatus: user.freeInterviewStatus,
          unlimitedPassUntil: user.unlimitedPassUntil,
          isAdmin: user.isAdmin
        },
        csrfToken,
        expiresAt: session.expiresAt
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/auth/me
   * Returns current authenticated user and session info.
   */
  public getMe(req: Request, res: Response): void {
    const user = req.user!;
    const session = req.session!;

    res.status(200).json({
      user: {
        id: user._id,
        email: user.email,
        emailVerified: user.emailVerified,
        fullName: user.fullName,
        givenName: user.givenName,
        pictureUrl: user.pictureUrl,
        phone: user.phone,
        phoneVerified: user.phoneVerified,
        signedUp: user.signedUp,
        onboardingCompleted: user.onboardingCompleted ?? false,
        onboardingCompletedAt: user.onboardingCompletedAt,
        rankTier: user.rankTier,
        points: user.points,
        credits: user.credits,
        freeInterviewStatus: user.freeInterviewStatus,
        unlimitedPassUntil: user.unlimitedPassUntil,
        showOnLeaderboard: user.showOnLeaderboard,
        isAdmin: user.isAdmin,
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt
      },
      csrfToken: session.csrfToken,
      expiresAt: session.expiresAt
    });
  }

  /**
   * POST /api/v1/auth/logout
   * Invalidates active session in database and clears authentication cookies.
   */
  public async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (req.session) {
        req.session.isValid = false;
        await req.session.save();
      }

      clearAuthCookies(res);
      res.status(200).json({
        success: true,
        message: 'Logged out successfully'
      });
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();

import { Router, Request, Response, NextFunction } from 'express';
import { env } from '../config/env.js';
import { authController } from '../controllers/auth.controller.js';
import { phoneController } from '../controllers/phone.controller.js';
import { authenticateToken } from '../middlewares/auth.middleware.js';
import { verifyCsrfToken } from '../middlewares/csrf.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';
import { GoogleOneTapSchema } from '../schemas/auth.schema.js';
import { PhoneStartSchema, PhoneVerifySchema } from '../schemas/phone.schema.js';

export const authRouter = Router();

/**
 * Route-level guard ensuring development-only endpoints cannot execute in production.
 */
export function devOnlyGuard(_req: Request, res: Response, next: NextFunction): void {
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
  next();
}

// Public auth configuration & nonce dispenser
authRouter.get('/config', authController.getConfig);
authRouter.get('/google/nonce', authController.getOneTapNonce);

// Development-only mock authentication (strictly forbidden in production)
authRouter.post('/dev-login', devOnlyGuard, authController.devLogin);

// Google OAuth 2.0 Authorization Code flow
authRouter.get('/google', authController.initiateGoogleAuth);
authRouter.get('/google/callback', authController.handleGoogleCallback);

// Google One-Tap / ID Token credential verification
authRouter.post('/google', validateBody(GoogleOneTapSchema), authController.verifyGoogleOneTap);

// Auth0 migration endpoint (Dual-provider identity mapping)
authRouter.post('/auth0', authController.auth0Login);

// Authenticated session status & identity
authRouter.get('/me', authenticateToken, authController.getMe);

// Terminate active session (protected against CSRF)
authRouter.post('/logout', authenticateToken, verifyCsrfToken, authController.logout);

// Phone verification endpoints (protected by auth & CSRF)
authRouter.post(
  '/phone/start',
  authenticateToken,
  verifyCsrfToken,
  validateBody(PhoneStartSchema),
  phoneController.startVerification
);

authRouter.post(
  '/phone/verify',
  authenticateToken,
  verifyCsrfToken,
  validateBody(PhoneVerifySchema),
  phoneController.verifyCode
);

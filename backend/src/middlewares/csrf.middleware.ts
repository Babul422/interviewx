import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { ForbiddenError } from '../errors/AppError.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Compares two strings using timing-safe buffer comparison to prevent timing attacks.
 */
function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Middleware ensuring state-changing requests carry a valid CSRF token.
 * Validates header against both the client CSRF cookie and the server-stored session secret.
 */
export function verifyCsrfToken(req: Request, _res: Response, next: NextFunction): void {
  // Safe idempotent methods do not mutate state
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  // If request is authenticated via session cookie, enforce strict dual-token CSRF verification
  if (req.session) {
    const headerToken = req.headers['x-csrf-token'];
    const cookieToken = req.cookies?.csrf_token;
    const sessionSecret = req.session.csrfToken;

    if (!headerToken || typeof headerToken !== 'string') {
      return next(new ForbiddenError('Missing CSRF token in X-CSRF-Token header'));
    }

    if (!cookieToken || typeof cookieToken !== 'string') {
      return next(new ForbiddenError('Missing CSRF token in csrf_token cookie'));
    }

    if (!sessionSecret) {
      return next(new ForbiddenError('No CSRF token associated with active session'));
    }

    // 1. Verify header matches the cookie (proves caller had access to cookie domain)
    if (!timingSafeMatch(headerToken, cookieToken)) {
      return next(new ForbiddenError('CSRF token in header does not match cookie'));
    }

    // 2. Verify header matches the server-side session secret (proves token was not forged)
    if (!timingSafeMatch(headerToken, sessionSecret)) {
      return next(new ForbiddenError('CSRF token does not match server session secret'));
    }
  }

  next();
}

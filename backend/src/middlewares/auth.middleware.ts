import { Request, Response, NextFunction } from 'express';
import { sessionService } from '../services/session.service.js';
import { UnauthorizedError, ForbiddenError } from '../errors/AppError.js';
import { IUser } from '../models/User.js';
import { ISession } from '../models/Session.js';

// Extend Express Request interface
declare global {
  namespace Express {
    interface Request {
      user?: IUser;
      session?: ISession;
    }
  }
}

/**
 * Extracts session token from cookie or Authorization Bearer header.
 */
function extractToken(req: Request): string | null {
  if (req.cookies && req.cookies.session_token) {
    return req.cookies.session_token;
  }
  if (req.signedCookies && req.signedCookies.session_token) {
    return req.signedCookies.session_token;
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7).trim();
  }
  return null;
}

/**
 * Enforces valid authenticated session.
 */
export async function authenticateToken(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractToken(req);
    if (!token) {
      throw new UnauthorizedError('Authentication required');
    }

    const result = await sessionService.validateSession(token);
    if (!result) {
      // Clear invalid cookies
      res.clearCookie('session_token');
      res.clearCookie('csrf_token');
      throw new UnauthorizedError('Session expired or invalid');
    }

    req.user = result.user;
    req.session = result.session;
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Attaches user and session if available without throwing.
 */
export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractToken(req);
    if (token) {
      const result = await sessionService.validateSession(token);
      if (result) {
        req.user = result.user;
        req.session = result.session;
      }
    }
    next();
  } catch {
    next();
  }
}

/**
 * Enforces admin privileges.
 */
export function requireAdmin(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user || !req.user.isAdmin) {
    throw new ForbiddenError('Administrator access required');
  }
  next();
}


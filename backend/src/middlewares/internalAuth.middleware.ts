import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { UnauthorizedError } from '../errors/AppError.js';
import { sessionService } from '../services/session.service.js';

const S2S_VALIDITY_WINDOW_MS = 5 * 60 * 1000; // 5-minute replay window

/**
 * Authenticates internal service-to-service communication.
 * Requires:
 * 1. Cryptographic shared secret verification via timing-safe comparison.
 * 2. Monotonic timestamp verification to prevent stale replay windows.
 * 3. Single-use nonce verification via MongoDB TTL store to prevent replay attacks.
 */
export async function authenticateInternalService(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const secretHeader = req.headers['x-internal-secret'];
  const timestampHeader = req.headers['x-internal-timestamp'];
  const nonceHeader = req.headers['x-internal-nonce'];

  // 1. Verify Secret Header Presence & Timing-Safe Match
  if (!secretHeader || typeof secretHeader !== 'string') {
    return next(new UnauthorizedError('Missing required X-Internal-Secret header.'));
  }

  const expectedSecret = env.INTERNAL_SERVICE_SECRET || 'development_internal_shared_secret';
  const providedBuffer = Buffer.from(secretHeader);
  const expectedBuffer = Buffer.from(expectedSecret);

  if (providedBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(providedBuffer, expectedBuffer)) {
    return next(new UnauthorizedError('Invalid internal service secret. Access denied.'));
  }

  // 2. Verify Timestamp Freshness (Clock Drift & Stale Replay Defense)
  if (!timestampHeader || typeof timestampHeader !== 'string') {
    return next(new UnauthorizedError('Missing required X-Internal-Timestamp header.'));
  }

  const timestamp = parseInt(timestampHeader, 10);
  if (isNaN(timestamp)) {
    return next(new UnauthorizedError('X-Internal-Timestamp must be an integer millisecond timestamp.'));
  }

  const now = Date.now();
  if (Math.abs(now - timestamp) > S2S_VALIDITY_WINDOW_MS) {
    return next(new UnauthorizedError('X-Internal-Timestamp exceeds the 5-minute allowed clock drift/replay window.'));
  }

  // 3. Verify Nonce Uniqueness (Zero Replay Defense)
  if (!nonceHeader || typeof nonceHeader !== 'string' || nonceHeader.length < 16) {
    return next(new UnauthorizedError('Missing or insufficient X-Internal-Nonce header (minimum 16 characters required).'));
  }

  try {
    await sessionService.consumeNonce(nonceHeader, 'internal_s2s');
  } catch (err) {
    return next(err);
  }

  next();
}



import crypto from 'crypto';
import { Types } from 'mongoose';
import { User, IUser } from '../models/User.js';
import { Session, ISession } from '../models/Session.js';
import { Profile } from '../models/Profile.js';
import { UsedNonce, NonceContext } from '../models/UsedNonce.js';
import { VerifiedGoogleUser } from './googleAuth.service.js';
import { ConflictError, UnauthorizedError } from '../errors/AppError.js';

export interface SessionCreationResult {
  session: ISession;
  sessionToken: string;
  csrfToken: string;
}

export interface ValidatedSessionResult {
  session: ISession;
  user: IUser;
}

export class SessionService {
  /**
   * Hashes a raw token or nonce using SHA-256 for secure storage.
   */
  public hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  /**
   * Consumes a nonce to prevent replay attacks.
   * Throws UnauthorizedError if the nonce has already been consumed.
   */
  public async consumeNonce(nonce: string, context: NonceContext): Promise<void> {
    const nonceHash = this.hashToken(nonce);
    const existing = await UsedNonce.findOne({ nonceHash });
    if (existing) {
      throw new UnauthorizedError('Nonce has already been used (replay attack detected)');
    }

    await UsedNonce.create({
      nonceHash,
      context,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000) // 15-minute validity window
    });
  }

  /**
   * Finds or provisions a user matching verified Google identity.
   * STRICT SECURITY: Disallows silent account linking based purely on email match.
   */
  public async provisionOrUpdateUser(googleUser: VerifiedGoogleUser): Promise<IUser> {
    // 1. Look up by Google Provider ID (stable identity)
    let user = await User.findOne({ googleId: googleUser.googleId });

    if (user) {
      if (user.isBlocked) {
        throw new UnauthorizedError('User account has been suspended');
      }
      user.lastLoginAt = new Date();
      if (googleUser.pictureUrl && user.pictureUrl !== googleUser.pictureUrl) {
        user.pictureUrl = googleUser.pictureUrl;
      }
      if (googleUser.fullName && user.fullName !== googleUser.fullName) {
        user.fullName = googleUser.fullName;
      }
      await user.save();
      return user;
    }

    // 2. Look up by Email to verify no collision or unauthorized takeover
    const existingByEmail = await User.findOne({ email: googleUser.email });
    if (existingByEmail) {
      if (existingByEmail.isBlocked) {
        throw new UnauthorizedError('User account has been suspended');
      }

      // If tied to another Google identity, reject collision
      if (existingByEmail.googleId && existingByEmail.googleId !== googleUser.googleId) {
        throw new ConflictError('This email is already associated with a different Google account');
      }

      // Security requirement: DO NOT silently link account without explicit prior binding
      if (!existingByEmail.googleId) {
        throw new ConflictError(
          'An account with this email already exists without Google authentication. Silent account linking is disabled for security.'
        );
      }
    }

    // 3. Create New User
    user = new User({
      googleId: googleUser.googleId,
      email: googleUser.email,
      emailVerified: true,
      fullName: googleUser.fullName,
      givenName: googleUser.givenName,
      pictureUrl: googleUser.pictureUrl,
      signedUp: true,
      rankTier: 'Soldier',
      points: 0,
      credits: 1, // 1 free credit as defined in blueprint
      freeInterviewStatus: 'available',
      showOnLeaderboard: true,
      lastLoginAt: new Date()
    });

    await user.save();

    // Create associated candidate profile record
    await Profile.create({
      userId: user._id,
      experienceYears: 0,
      targetRoles: []
    });

    return user;
  }

  /**
   * Provisions or updates a user from verified Auth0 claims.
   * Maps Auth0 identity (`sub`) and seamlessly binds verified email to preserve
   * existing user records, candidate profiles, and interview histories.
   */
  public async provisionOrUpdateAuth0User(claims: {
    sub: string;
    email: string;
    email_verified?: boolean;
    name?: string;
    given_name?: string;
    picture?: string;
  }): Promise<IUser> {
    // 1. Look up by Auth0 Provider ID (stable sub)
    let user = await User.findOne({ auth0Id: claims.sub });

    if (user) {
      if (user.isBlocked) {
        throw new UnauthorizedError('User account has been suspended');
      }
      user.lastLoginAt = new Date();
      if (claims.picture && user.pictureUrl !== claims.picture) {
        user.pictureUrl = claims.picture;
      }
      if (claims.name && user.fullName !== claims.name) {
        user.fullName = claims.name;
      }
      await user.save();
      return user;
    }

    // 2. Look up by verified email for secure migration mapping
    const existingByEmail = await User.findOne({ email: claims.email.toLowerCase().trim() });
    if (existingByEmail) {
      if (existingByEmail.isBlocked) {
        throw new UnauthorizedError('User account has been suspended');
      }

      // If email is verified in Auth0, link auth0Id to the existing account
      // This preserves existing profile, credits, rank, and session history!
      if (!existingByEmail.auth0Id) {
        existingByEmail.auth0Id = claims.sub;
        existingByEmail.lastLoginAt = new Date();
        if (claims.picture && !existingByEmail.pictureUrl) {
          existingByEmail.pictureUrl = claims.picture;
        }
        await existingByEmail.save();
        return existingByEmail;
      } else if (existingByEmail.auth0Id !== claims.sub) {
        throw new ConflictError('This email is already linked to a different Auth0 account identity');
      }
      return existingByEmail;
    }

    // 3. Create fresh user
    user = new User({
      auth0Id: claims.sub,
      email: claims.email.toLowerCase().trim(),
      emailVerified: claims.email_verified ?? true,
      fullName: claims.name || claims.email.split('@')[0],
      givenName: claims.given_name || claims.name?.split(' ')[0] || claims.email.split('@')[0],
      pictureUrl: claims.picture,
      signedUp: true,
      onboardingCompleted: false,
      rankTier: 'Soldier',
      points: 0,
      credits: 1,
      freeInterviewStatus: 'available',
      showOnLeaderboard: true,
      lastLoginAt: new Date()
    });

    await user.save();

    await Profile.create({
      userId: user._id,
      experienceYears: 0,
      targetRoles: []
    });

    return user;
  }

  /**
   * Creates a new server-side session in MongoDB with hashed token and CSRF secret.
   * Performs session rotation by invalidating any previous session token provided.
   */
  public async createSession(
    userId: Types.ObjectId,
    ipAddress?: string,
    userAgent?: string,
    oldSessionToken?: string
  ): Promise<SessionCreationResult> {
    // Session Rotation: Invalidate prior session if present
    if (oldSessionToken) {
      await this.invalidateSession(oldSessionToken);
    }

    const sessionToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(sessionToken);
    const csrfToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const session = await Session.create({
      userId,
      tokenHash,
      csrfToken,
      ipAddress,
      userAgent,
      isValid: true,
      expiresAt
    });

    return {
      session,
      sessionToken,
      csrfToken
    };
  }

  /**
   * Validates an active session token and returns the session and user.
   * Enforces immediate rejection if expired or revoked, without waiting for TTL cleanup.
   */
  public async validateSession(sessionToken: string): Promise<ValidatedSessionResult | null> {
    if (!sessionToken || typeof sessionToken !== 'string') {
      return null;
    }

    const tokenHash = this.hashToken(sessionToken);
    const session = await Session.findOne({
      tokenHash,
      isValid: true,
      expiresAt: { $gt: new Date() }
    });

    if (!session || !session.isValid || session.expiresAt <= new Date()) {
      return null;
    }

    const user = await User.findById(session.userId);
    if (!user || user.isBlocked) {
      return null;
    }

    return { session, user };
  }

  /**
   * Invalidates a session server-side.
   */
  public async invalidateSession(sessionToken: string): Promise<void> {
    if (!sessionToken) return;
    const tokenHash = this.hashToken(sessionToken);
    await Session.updateOne({ tokenHash }, { $set: { isValid: false } });
  }

  /**
   * Invalidates all sessions for a user (e.g. security reset).
   */
  public async invalidateAllUserSessions(userId: Types.ObjectId): Promise<void> {
    await Session.updateMany({ userId }, { $set: { isValid: false } });
  }
}

export const sessionService = new SessionService();

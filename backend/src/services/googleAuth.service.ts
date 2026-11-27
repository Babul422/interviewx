import { OAuth2Client, TokenPayload } from 'google-auth-library';
import { env } from '../config/env.js';
import { BadRequestError, ForbiddenError, UnauthorizedError } from '../errors/AppError.js';

export interface VerifiedGoogleUser {
  googleId: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
  givenName?: string;
  pictureUrl?: string;
  nonce?: string;
}

function redactSecrets(message: string): string {
  let sanitized = message;
  if (env.GOOGLE_CLIENT_SECRET && env.GOOGLE_CLIENT_SECRET.length > 3) {
    sanitized = sanitized.split(env.GOOGLE_CLIENT_SECRET).join('[REDACTED]');
  }
  if (env.COOKIE_SECRET && env.COOKIE_SECRET.length > 3) {
    sanitized = sanitized.split(env.COOKIE_SECRET).join('[REDACTED]');
  }
  return sanitized;
}

export class GoogleAuthService {
  private client: OAuth2Client;

  constructor(client?: OAuth2Client) {
    this.client =
      client ||
      new OAuth2Client({
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        redirectUri: env.GOOGLE_REDIRECT_URI
      });
  }

  /**
   * Generates the Google OAuth 2.0 authorization URL with state and nonce.
   */
  public generateAuthUrl(state: string, nonce: string): string {
    return this.client.generateAuthUrl({
      access_type: 'offline',
      scope: ['openid', 'email', 'profile'],
      state,
      nonce,
      prompt: 'select_account'
    });
  }

  /**
   * Exchanges authorization code for tokens and verifies the returned ID token.
   */
  public async exchangeCodeAndVerify(
    code: string,
    expectedNonce: string
  ): Promise<VerifiedGoogleUser> {
    try {
      const { tokens } = await this.client.getToken(code);
      if (!tokens.id_token) {
        throw new BadRequestError('Google did not return an ID token in token response');
      }

      return await this.verifyIdToken(tokens.id_token, expectedNonce);
    } catch (error) {
      if (error instanceof BadRequestError || error instanceof ForbiddenError || error instanceof UnauthorizedError) {
        throw error;
      }
      throw new UnauthorizedError(`Google code exchange failed: ${redactSecrets((error as Error).message)}`);
    }
  }

  /**
   * Cryptographically verifies a Google ID token's signature, issuer, audience, expiration, and nonce.
   * Enforces nonce presence and equality whenever expectedNonce is passed.
   */
  public async verifyIdToken(
    idToken: string,
    expectedNonce?: string
  ): Promise<VerifiedGoogleUser> {
    try {
      const ticket = await this.client.verifyIdToken({
        idToken,
        audience: env.GOOGLE_CLIENT_ID
      });

      const payload: TokenPayload | undefined = ticket.getPayload();
      if (!payload) {
        throw new UnauthorizedError('Google ID token contains an empty payload');
      }

      // 1. Verify Audience
      if (payload.aud !== env.GOOGLE_CLIENT_ID) {
        throw new UnauthorizedError('Google ID token audience mismatch');
      }

      // 2. Verify Issuer
      if (
        payload.iss !== 'accounts.google.com' &&
        payload.iss !== 'https://accounts.google.com'
      ) {
        throw new UnauthorizedError(`Invalid Google ID token issuer: ${payload.iss}`);
      }

      // 3. Verify Expiration
      const nowSeconds = Math.floor(Date.now() / 1000);
      if (payload.exp && payload.exp < nowSeconds) {
        throw new UnauthorizedError('Google ID token has expired');
      }

      // 4. Strict Nonce Verification (Replay Protection)
      if (expectedNonce) {
        if (!payload.nonce) {
          throw new BadRequestError('Google ID token is missing required nonce claim');
        }
        if (payload.nonce !== expectedNonce) {
          throw new UnauthorizedError('Google ID token nonce mismatch (replay protection)');
        }
      }

      // 5. Enforce Email Verification Status
      if (!payload.email) {
        throw new BadRequestError('Google account does not have an associated email');
      }

      if (!payload.email_verified) {
        throw new ForbiddenError('Google account email is not verified');
      }

      return {
        googleId: payload.sub,
        email: payload.email.toLowerCase(),
        emailVerified: true,
        fullName: payload.name || payload.email.split('@')[0],
        givenName: payload.given_name,
        pictureUrl: payload.picture,
        nonce: payload.nonce
      };
    } catch (error) {
      if (error instanceof BadRequestError || error instanceof ForbiddenError || error instanceof UnauthorizedError) {
        throw error;
      }
      throw new UnauthorizedError(`Google token verification failed: ${redactSecrets((error as Error).message)}`);
    }
  }
}

// Singleton export
export const googleAuthService = new GoogleAuthService();

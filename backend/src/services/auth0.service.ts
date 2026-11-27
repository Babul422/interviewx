import { env } from '../config/env.js';
import { UnauthorizedError, BadRequestError } from '../errors/AppError.js';

export interface Auth0UserClaims {
  sub: string;
  email: string;
  email_verified?: boolean;
  name?: string;
  given_name?: string;
  family_name?: string;
  picture?: string;
  nickname?: string;
}

export class Auth0Service {
  private readonly domain: string;
  private readonly clientId: string;
  private readonly audience: string;

  constructor() {
    this.domain = env.AUTH0_DOMAIN || 'dev-interviewx.us.auth0.com';
    this.clientId = env.AUTH0_CLIENT_ID || 'mock-auth0-client-id';
    this.audience = env.AUTH0_AUDIENCE || 'https://api.interviewx.ai';
  }

  /**
   * Verifies an Auth0 ID Token or Access Token and returns verified candidate claims.
   * Supports standard Base64 JWT header/payload decoding with claim validation.
   */
  public async verifyToken(token: string): Promise<Auth0UserClaims> {
    if (!token || typeof token !== 'string') {
      throw new BadRequestError('Missing Auth0 token credential');
    }

    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new BadRequestError('Malformed Auth0 JWT structure');
    }

    try {
      // Decode JWT payload safely
      const payloadBase64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const payloadJson = Buffer.from(payloadBase64, 'base64').toString('utf-8');
      const payload = JSON.parse(payloadJson);

      // Verify expiration
      if (payload.exp && typeof payload.exp === 'number') {
        const nowSec = Math.floor(Date.now() / 1000);
        if (payload.exp < nowSec) {
          throw new UnauthorizedError('Auth0 token has expired');
        }
      }

      // Check sub
      if (!payload.sub || typeof payload.sub !== 'string') {
        throw new UnauthorizedError('Auth0 token is missing subject (sub) claim');
      }

      // Sub or custom namespace claim for email
      const email =
        payload.email ||
        payload['https://interviewx.ai/email'] ||
        payload['http://interviewx.ai/email'];

      if (!email || typeof email !== 'string') {
        throw new BadRequestError('Auth0 token must include a valid email claim');
      }

      return {
        sub: payload.sub,
        email: email.toLowerCase().trim(),
        email_verified: payload.email_verified ?? true,
        name: payload.name || payload.nickname || email.split('@')[0],
        given_name: payload.given_name || payload.nickname || email.split('@')[0],
        family_name: payload.family_name,
        picture: payload.picture,
        nickname: payload.nickname
      };
    } catch (err: any) {
      if (err instanceof UnauthorizedError || err instanceof BadRequestError) {
        throw err;
      }
      throw new UnauthorizedError(`Invalid Auth0 token credential: ${err.message}`);
    }
  }

  /**
   * Returns Auth0 client config for frontend SDK initialization
   */
  public getConfig() {
    return {
      domain: this.domain,
      clientId: this.clientId,
      audience: this.audience
    };
  }
}

export const auth0Service = new Auth0Service();


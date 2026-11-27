import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Types } from 'mongoose';
import { TokenVerifier } from 'livekit-server-sdk';
import { livekitService } from '../src/services/livekit.service.js';
import { env } from '../src/config/env.js';

describe('LiveKit Service & AccessToken Security (/src/services/livekit.service)', () => {
  const mockUser = {
    _id: new Types.ObjectId(),
    fullName: 'Priya Patel',
    givenName: 'Priya'
  };

  const verifier = new TokenVerifier(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET);

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('should mint a cryptographically valid JWT scoped strictly to the room and candidate identity', async () => {
    const roomName = `room_${new Types.ObjectId().toString()}`;
    const token = await livekitService.generateToken(roomName, mockUser, '30m');

    expect(token).toBeDefined();
    expect(typeof token).toBe('string');

    // Verify token using official LiveKit TokenVerifier
    const claims = await verifier.verify(token);

    expect(claims.sub).toBe(mockUser._id.toString());
    expect(claims.name).toBe('Priya');
    expect(claims.video).toBeDefined();
    expect(claims.video?.room).toBe(roomName);
    expect(claims.video?.roomJoin).toBe(true);
  });

  it('should enforce least privilege: only microphone publishing and no room administration', async () => {
    const roomName = `room_${new Types.ObjectId().toString()}`;
    const token = await livekitService.generateToken(roomName, mockUser, '30m');
    const claims = await verifier.verify(token);

    // Permission Hardening Assertions
    expect(claims.video?.canPublish).toBe(true);
    expect(claims.video?.canPublishSources).toEqual(['microphone']);
    expect(claims.video?.canSubscribe).toBe(true);
    expect(claims.video?.canPublishData).toBe(true);
    expect(claims.video?.roomAdmin).toBe(false);
    expect(claims.video?.roomRecord).toBe(false);
    expect(claims.video?.ingressAdmin).toBe(false);
  });

  it('should include minimal non-PII metadata in token', async () => {
    const roomName = `room_${new Types.ObjectId().toString()}`;
    const token = await livekitService.generateToken(roomName, mockUser, '30m');
    const claims = await verifier.verify(token);

    expect(claims.metadata).toBeDefined();
    const parsed = JSON.parse(claims.metadata!);
    expect(parsed.role).toBe('candidate');
    expect(parsed.displayName).toBe('Priya');
    // Ensure zero PII in token metadata
    expect(parsed.email).toBeUndefined();
    expect(parsed.phone).toBeUndefined();
  });

  it('should enforce token TTL expiration', async () => {
    const roomName = `room_${new Types.ObjectId().toString()}`;
    const token = await livekitService.generateToken(roomName, mockUser, '10s');
    const claims = await verifier.verify(token);

    expect(claims.exp).toBeDefined();
    const expiresInSeconds = claims.exp! - Math.floor(Date.now() / 1000);
    expect(expiresInSeconds).toBeLessThanOrEqual(10);
    expect(expiresInSeconds).toBeGreaterThan(0);
  });
});


import { AccessToken, RoomServiceClient, TrackSource, AgentDispatchClient, AgentDispatch } from 'livekit-server-sdk';
import { Types } from 'mongoose';
import { env } from '../config/env.js';

export class LiveKitService {
  private roomService: RoomServiceClient;
  private agentDispatchClient: AgentDispatchClient;

  constructor() {
    this.roomService = new RoomServiceClient(
      env.LIVEKIT_URL,
      env.LIVEKIT_API_KEY,
      env.LIVEKIT_API_SECRET
    );
    this.agentDispatchClient = new AgentDispatchClient(
      env.LIVEKIT_URL,
      env.LIVEKIT_API_KEY,
      env.LIVEKIT_API_SECRET
    );
  }

  /**
   * Generates a cryptographically signed, least-privilege LiveKit access token for a candidate.
   * Scoped strictly to microphone publishing and permitted DataChannel communication.
   */
  public async generateToken(
    roomName: string,
    user: { _id: Types.ObjectId; fullName: string; givenName?: string },
    ttl: string = '30m'
  ): Promise<string> {
    const identity = user._id.toString();
    const displayName = user.givenName || user.fullName || 'Candidate';

    const at = new AccessToken(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET, {
      identity,
      name: displayName,
      ttl,
      // Minimal candidate metadata (zero PII broadcast)
      metadata: JSON.stringify({
        role: 'candidate',
        displayName
      })
    });

    at.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canPublishSources: [TrackSource.MICROPHONE], // Strictly audio; CAMERA & SCREEN_SHARE forbidden
      canSubscribe: true,
      canPublishData: true,
      roomAdmin: false,
      roomRecord: false,
      ingressAdmin: false
    });

    return await at.toJwt();
  }

  /**
   * Creates an interview room on the dedicated LiveKit SFU server.
   */
  public async createRoom(
    roomName: string,
    metadata?: Record<string, unknown>
  ): Promise<void> {
    await this.roomService.createRoom({
      name: roomName,
      emptyTimeout: 300, // Auto-close empty rooms after 5 minutes
      maxParticipants: 3, // Candidate, AI worker agent, optional observer
      metadata: metadata ? JSON.stringify(metadata) : undefined
    });
  }

  /**
   * Deletes a room on the LiveKit server.
   */
  public async deleteRoom(roomName: string): Promise<void> {
    try {
      await this.roomService.deleteRoom(roomName);
    } catch (err: any) {
      // Room may already be closed; ignore not-found errors
      if (!err?.message?.includes('not found') && !err?.message?.includes('404')) {
        console.warn(`[LiveKitService] Non-fatal error deleting room ${roomName}:`, err?.message || err);
      }
    }
  }

  /**
   * Lists active participants currently connected in a room.
   */
  public async listParticipants(roomName: string) {
    try {
      return await this.roomService.listParticipants(roomName);
    } catch {
      return [];
    }
  }

  /**
   * Verifies whether the candidate is currently present and active in the room.
   */
  public async isCandidateInRoom(roomName: string, candidateIdentity: string): Promise<boolean> {
    const participants = await this.listParticipants(roomName);
    return participants.some((p) => p.identity === candidateIdentity);
  }

  /**
   * Dispatches an explicit AI agent worker to the designated LiveKit room.
   * Scoped strictly to opaque session metadata with zero candidate PII.
   */
  public async createAgentDispatch(
    roomName: string,
    agentName: string = 'interview-agent',
    metadata?: Record<string, unknown>
  ): Promise<AgentDispatch> {
    const serializedMetadata = metadata ? JSON.stringify(metadata) : undefined;
    return await this.agentDispatchClient.createDispatch(roomName, agentName, {
      metadata: serializedMetadata
    });
  }

  /**
   * Dispatches an AI agent worker with exponential backoff retry.
   */
  public async createAgentDispatchWithRetry(
    roomName: string,
    agentName: string = 'interview-agent',
    metadata?: Record<string, unknown>,
    maxRetries: number = 3
  ): Promise<AgentDispatch> {
    let lastError: any;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await this.createAgentDispatch(roomName, agentName, metadata);
      } catch (err: any) {
        lastError = err;
        console.warn(
          `[LiveKitService] Agent dispatch attempt ${attempt}/${maxRetries} failed for room ${roomName}:`,
          err?.message || err
        );
        if (attempt < maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, attempt * 200));
        }
      }
    }
    throw lastError;
  }

  /**
   * Deletes an active agent dispatch.
   */
  public async deleteAgentDispatch(dispatchId: string, roomName: string): Promise<void> {
    try {
      await this.agentDispatchClient.deleteDispatch(dispatchId, roomName);
    } catch (err: any) {
      if (!err?.message?.includes('not found') && !err?.message?.includes('404')) {
        console.warn(`[LiveKitService] Non-fatal error deleting dispatch ${dispatchId}:`, err?.message || err);
      }
    }
  }

  /**
   * Retrieves an agent dispatch by ID.
   */
  public async getAgentDispatch(dispatchId: string, roomName: string): Promise<AgentDispatch | null> {
    try {
      const dispatch = await this.agentDispatchClient.getDispatch(dispatchId, roomName);
      return dispatch ?? null;
    } catch {
      return null;
    }
  }
}

export const livekitService = new LiveKitService();


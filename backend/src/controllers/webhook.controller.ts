import { Request, Response } from 'express';
import crypto from 'crypto';
import { WebhookReceiver } from 'livekit-server-sdk';
import { env } from '../config/env.js';
import { WebhookEvent } from '../models/WebhookEvent.js';
import { InterviewSession } from '../models/InterviewSession.js';
import { User } from '../models/User.js';
import { livekitService } from '../services/livekit.service.js';

export class WebhookController {
  private receiver: WebhookReceiver;

  constructor() {
    this.receiver = new WebhookReceiver(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET);
  }

  /**
   * POST /api/v1/webhooks/livekit
   * Receives, verifies, deduplicates, and idempotently applies LiveKit lifecycle webhooks.
   */
  public handleLiveKitWebhook = async (req: Request, res: Response): Promise<void> => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Missing Authorization header' });
        return;
      }

      // 1. Raw Body Handling & Signature Verification
      const rawBody = Buffer.isBuffer(req.body)
        ? req.body.toString('utf-8')
        : typeof req.body === 'string'
        ? req.body
        : JSON.stringify(req.body);

      let event;
      try {
        event = await this.receiver.receive(rawBody, authHeader);
      } catch (err: any) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Invalid LiveKit webhook signature' });
        return;
      }

      const eventType = event.event;
      const roomName = event.room?.name || '';
      const eventId =
        event.id ||
        (event as any).sid ||
        crypto.createHash('sha256').update(`${eventType}:${roomName}:${event.createdAt}`).digest('hex');

      const now = new Date();
      const sixtySecondsAgo = new Date(now.getTime() - 60 * 1000);

      // 2. Durable Deduplication: Persist or Query WebhookEvent
      let webhookRecord = await WebhookEvent.findOne({ eventId });

      if (!webhookRecord) {
        try {
          webhookRecord = await WebhookEvent.create({
            eventId,
            eventType,
            roomName,
            processingStatus: 'received',
            createdAt: now
          });
        } catch (insertErr: any) {
          if (insertErr.code === 11000) {
            webhookRecord = await WebhookEvent.findOne({ eventId });
          } else {
            throw insertErr;
          }
        }
      }

      // If already processed, acknowledge HTTP 200 immediately (Idempotent replay)
      if (webhookRecord && webhookRecord.processingStatus === 'processed') {
        res.status(200).json({ status: 'already_processed', eventId });
        return;
      }

      // 3. Concurrency-Safe Claim with 60s Lease
      const claimed = await WebhookEvent.findOneAndUpdate(
        {
          eventId,
          $or: [
            { processingStatus: 'received' },
            { processingStatus: 'failed' },
            { processingStatus: 'processing', processingLockedAt: { $lt: sixtySecondsAgo } }
          ]
        },
        {
          $set: {
            processingStatus: 'processing',
            processingLockedAt: now
          },
          $inc: { attempts: 1 }
        },
        { new: true }
      );

      if (!claimed) {
        // Event currently being processed by another worker within lease
        res.status(200).json({ status: 'processing_in_progress', eventId });
        return;
      }

      // 4. Execute Monotonic Idempotent Side Effects
      try {
        switch (eventType) {
          case 'participant_joined': {
            if (roomName) {
              await InterviewSession.updateOne(
                { roomName, status: 'created' }, // Only advance if strictly in 'created' state
                {
                  $set: {
                    status: 'active',
                    startedAt: now,
                    livekitRoomSid: event.room?.sid
                  }
                }
              );
            }
            break;
          }

          case 'participant_left': {
            if (roomName) {
              // Verify actual room occupancy before deciding to mark abandoned
              const candidateIdentity = event.participant?.identity;
              if (candidateIdentity) {
                const isStillInRoom = await livekitService.isCandidateInRoom(roomName, candidateIdentity);
                if (isStillInRoom) {
                  // Candidate reconnected on alternate connection; do not abandon
                  break;
                }
              }
            }
            break;
          }

          case 'room_finished': {
            if (roomName) {
              // Settle session atomically while preserving terminal states
              const session = await InterviewSession.findOneAndUpdate(
                { roomName, status: { $nin: ['completed', 'abandoned', 'failed'] } },
                {
                  $set: {
                    status: 'completed',
                    completedAt: now,
                    entitlementStatus: 'settled',
                    livekitRoomSid: event.room?.sid
                  }
                },
                { new: true }
              );

              if (session) {
                // Settle user entitlement
                if (session.entitlementType === 'free_trial') {
                  await User.updateOne(
                    { _id: session.userId, activeSessionId: session._id },
                    {
                      $set: { freeInterviewStatus: 'used' },
                      $unset: { activeSessionId: 1, reservationExpiresAt: 1 }
                    }
                  );
                } else if (session.entitlementType === 'credit') {
                  await User.updateOne(
                    { _id: session.userId, activeSessionId: session._id },
                    {
                      $inc: { reservedCredits: -1 },
                      $unset: { activeSessionId: 1, reservationExpiresAt: 1 }
                    }
                  );
                }
              }
            }
            break;
          }

          default:
            // Unhandled event types acknowledged safely
            break;
        }

        // 5. Mark Event Processed Successfully
        await WebhookEvent.updateOne(
          { eventId },
          {
            $set: {
              processingStatus: 'processed',
              processedAt: new Date()
            },
            $unset: { processingLockedAt: 1 }
          }
        );

        res.status(200).json({ status: 'success', eventId });
      } catch (processingErr: any) {
        // Mark Event Failed on unexpected error
        await WebhookEvent.updateOne(
          { eventId },
          {
            $set: {
              processingStatus: 'failed',
              lastError: processingErr?.message || 'Unknown processing error'
            },
            $unset: { processingLockedAt: 1 }
          }
        );
        res.status(500).json({ error: 'INTERNAL_ERROR', message: processingErr?.message });
      }
    } catch (err: any) {
      res.status(500).json({ error: 'INTERNAL_ERROR', message: err?.message });
    }
  };
}

export const webhookController = new WebhookController();


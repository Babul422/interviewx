import { Schema, model, Document } from 'mongoose';

export type WebhookProcessingStatus = 'received' | 'processing' | 'processed' | 'failed';

export interface IWebhookEvent extends Document {
  eventId: string; // LiveKit event.id / event.sid
  eventType: string; // participant_joined, participant_left, room_finished
  roomName: string;
  processingStatus: WebhookProcessingStatus;
  processingLockedAt?: Date; // 60s lease for crash detection & recovery
  attempts: number;
  lastError?: string;
  processedAt?: Date;
  createdAt: Date; // 48-hour TTL index
}

export const WebhookEventSchema = new Schema<IWebhookEvent>(
  {
    eventId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true
    },
    eventType: {
      type: String,
      required: true,
      trim: true
    },
    roomName: {
      type: String,
      required: true,
      index: true,
      trim: true
    },
    processingStatus: {
      type: String,
      enum: ['received', 'processing', 'processed', 'failed'],
      default: 'received',
      index: true
    },
    processingLockedAt: {
      type: Date
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0
    },
    lastError: {
      type: String
    },
    processedAt: {
      type: Date
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: { expires: 172800 } // Automatic MongoDB TTL deletion after 48 hours
    }
  },
  {
    timestamps: true
  }
);

// Compound index for lease recovery sweep
WebhookEventSchema.index({ processingStatus: 1, processingLockedAt: 1 });

export const WebhookEvent = model<IWebhookEvent>('WebhookEvent', WebhookEventSchema);


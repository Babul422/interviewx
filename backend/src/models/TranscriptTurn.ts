import { Schema, model, Document, Types } from 'mongoose';

export interface ITranscriptTurnDoc extends Document {
  _id: Types.ObjectId;
  sessionId: Types.ObjectId;
  turnId: string;
  seq: number;
  speaker: 'candidate' | 'interviewer';
  text: string;
  timestamp: Date;
  latencyMs?: number;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export const TranscriptTurnSchema = new Schema<ITranscriptTurnDoc>(
  {
    sessionId: {
      type: Schema.Types.ObjectId,
      ref: 'InterviewSession',
      required: true,
      index: true
    },
    turnId: {
      type: String,
      required: true,
      trim: true
    },
    seq: {
      type: Number,
      required: true,
      min: 0
    },
    speaker: {
      type: String,
      enum: ['candidate', 'interviewer'],
      required: true
    },
    text: {
      type: String,
      required: true,
      trim: true
    },
    timestamp: {
      type: Date,
      default: Date.now,
      required: true
    },
    latencyMs: {
      type: Number,
      min: 0
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 } // Safe TTL: Deletes ONLY individual transcript turn records after retention
    }
  },
  {
    timestamps: true
  }
);

// Compound Unique Indexes for Strict Sequence Integrity and Atomic Idempotency
TranscriptTurnSchema.index({ sessionId: 1, turnId: 1 }, { unique: true });
TranscriptTurnSchema.index({ sessionId: 1, seq: 1 }, { unique: true });

export const TranscriptTurn = model<ITranscriptTurnDoc>('TranscriptTurn', TranscriptTurnSchema);


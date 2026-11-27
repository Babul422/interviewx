import { Schema, model, Document, Types } from 'mongoose';

export interface IPhoneOtp extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  phone: string;
  otpHash: string; // HMAC-SHA256 hash
  attempts: number; // Max 3 failed attempts
  lastSentAt: Date; // For 60-second cooldown
  hourlyCount: number; // For max 3 per hour limit
  hourWindowStart: Date;
  ipAddress?: string;
  otpExpiresAt: Date; // 5-minute code validity
  expiresAt: Date; // TTL document expiry (1 hour for rate-limiting persistence)
  createdAt: Date;
  updatedAt: Date;
}

export const PhoneOtpSchema = new Schema<IPhoneOtp>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    phone: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true
    },
    otpHash: {
      type: String,
      required: true
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
      max: 3
    },
    lastSentAt: {
      type: Date,
      default: Date.now,
      required: true
    },
    hourlyCount: {
      type: Number,
      default: 1,
      min: 0
    },
    hourWindowStart: {
      type: Date,
      default: Date.now,
      required: true
    },
    ipAddress: {
      type: String,
      index: true
    },
    otpExpiresAt: {
      type: Date,
      required: true
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 } // Automatic MongoDB TTL deletion after 1-hour rate limit window
    }
  },
  {
    timestamps: true
  }
);

export const PhoneOtp = model<IPhoneOtp>('PhoneOtp', PhoneOtpSchema);

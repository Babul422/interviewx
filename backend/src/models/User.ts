import { Schema, model, Document, Types } from 'mongoose';

export type RankTier = 'Soldier' | 'Knight' | 'Captain' | 'General' | 'Conqueror';
export type FreeInterviewStatus = 'available' | 'reserved' | 'waitlisted' | 'used';

export interface IUser extends Document {
  _id: Types.ObjectId;
  googleId?: string;
  auth0Id?: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
  givenName?: string;
  pictureUrl?: string;
  phone?: string;
  phoneVerified: boolean;
  signedUp: boolean;
  onboardingCompleted: boolean;
  onboardingCompletedAt?: Date;
  rankTier: RankTier;
  points: number;
  credits: number;
  reservedCredits: number;
  freeInterviewStatus: FreeInterviewStatus;
  activeSessionId?: Types.ObjectId;
  reservationExpiresAt?: Date;
  unlimitedPassUntil?: Date;
  showOnLeaderboard: boolean;
  isAdmin: boolean;
  isBlocked: boolean;
  lastLoginAt?: Date;
  lastOtpSentAt?: Date;
  otpHourlyCount?: number;
  otpHourWindowStart?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export const UserSchema = new Schema<IUser>(
  {
    googleId: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
      trim: true
    },
    auth0Id: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
      trim: true
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true
    },
    emailVerified: {
      type: Boolean,
      default: false
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true
    },
    givenName: {
      type: String,
      trim: true
    },
    pictureUrl: {
      type: String
    },
    phone: {
      type: String,
      unique: true,
      sparse: true,
      trim: true
    },
    phoneVerified: {
      type: Boolean,
      default: false
    },
    signedUp: {
      type: Boolean,
      default: false
    },
    onboardingCompleted: {
      type: Boolean,
      default: false,
      index: true
    },
    onboardingCompletedAt: {
      type: Date
    },
    rankTier: {
      type: String,
      enum: {
        values: ['Soldier', 'Knight', 'Captain', 'General', 'Conqueror'],
        message: '{VALUE} is not a valid rank tier'
      },
      default: 'Soldier',
      index: true
    },
    points: {
      type: Number,
      default: 0,
      min: [0, 'Points cannot be negative']
    },
    credits: {
      type: Number,
      default: 0,
      min: [0, 'Credits cannot be negative']
    },
    reservedCredits: {
      type: Number,
      default: 0,
      min: [0, 'Reserved credits cannot be negative']
    },
    freeInterviewStatus: {
      type: String,
      enum: {
        values: ['available', 'reserved', 'waitlisted', 'used'],
        message: '{VALUE} is not a valid free interview status'
      },
      default: 'available'
    },
    activeSessionId: {
      type: Schema.Types.ObjectId,
      ref: 'InterviewSession'
    },
    reservationExpiresAt: {
      type: Date
    },
    unlimitedPassUntil: {
      type: Date
    },
    showOnLeaderboard: {
      type: Boolean,
      default: true
    },
    isAdmin: {
      type: Boolean,
      default: false
    },
    isBlocked: {
      type: Boolean,
      default: false
    },
    lastLoginAt: {
      type: Date
    },
    lastOtpSentAt: {
      type: Date
    },
    otpHourlyCount: {
      type: Number,
      default: 0
    },
    otpHourWindowStart: {
      type: Date
    }
  },
  {
    timestamps: true
  }
);

// Compound index for competitive leaderboard sorting
UserSchema.index({ rankTier: 1, points: -1 });

export const User = model<IUser>('User', UserSchema);

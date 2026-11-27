import { Schema, model, Document } from 'mongoose';

export type NonceContext = 'oauth_state' | 'onetap_nonce' | 'internal_s2s';

export interface IUsedNonce extends Document {
  nonceHash: string;
  context: NonceContext;
  expiresAt: Date;
  createdAt: Date;
}

export const UsedNonceSchema = new Schema<IUsedNonce>(
  {
    nonceHash: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    context: {
      type: String,
      enum: ['oauth_state', 'onetap_nonce', 'internal_s2s'],
      required: true
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 } // Automatic MongoDB TTL cleanup
    }
  },
  {
    timestamps: true
  }
);

export const UsedNonce = model<IUsedNonce>('UsedNonce', UsedNonceSchema);


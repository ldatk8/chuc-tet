import mongoose, { Schema, type Model } from 'mongoose';

export interface IRateLimit {
  key: string;
  count: number;
  expiresAt: Date;
}

const RateLimitSchema = new Schema<IRateLimit>(
  {
    key: { type: String, required: true, unique: true },
    count: { type: Number, required: true, default: 1 },
    expiresAt: { type: Date, required: true },
  },
  {
    versionKey: false,
  }
);

RateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const existingModel = mongoose.models.RateLimit as Model<IRateLimit> | undefined;

export const RateLimit: Model<IRateLimit> =
  existingModel ?? mongoose.model<IRateLimit>('RateLimit', RateLimitSchema);

export default RateLimit;

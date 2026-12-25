import mongoose, { Schema, type Model } from 'mongoose';
import { DEFAULT_GIAO_THUA_DATE } from '@/lib/constants';
import type { HouseTheme } from '@/types/house';

export interface IHouse {
  slug: string;
  ownerName: string;
  title: string;
  theme: HouseTheme;
  ownerGoogleSub: string | null;
  ownerEmail: string | null;
  ownerCodeHash: string | null;
  lockUntilGiaoThua: boolean;
  unlockAt: Date;
  isAcceptingWishes: boolean;
  wishCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const HOUSE_THEMES: readonly HouseTheme[] = ['bac', 'nam', 'xua'];

const HouseSchema = new Schema<IHouse>(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    ownerName: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    theme: {
      type: String,
      enum: HOUSE_THEMES,
      required: true,
      default: 'bac',
    },
    ownerGoogleSub: {
      type: String,
      default: null,
      index: true,
    },
    ownerEmail: {
      type: String,
      default: null,
      trim: true,
      lowercase: true,
    },
    ownerCodeHash: {
      type: String,
      default: null,
    },
    lockUntilGiaoThua: {
      type: Boolean,
      default: false,
    },
    unlockAt: {
      type: Date,
      default: () => new Date(DEFAULT_GIAO_THUA_DATE.getTime()),
    },
    isAcceptingWishes: {
      type: Boolean,
      default: true,
    },
    wishCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    strict: 'throw',
  }
);

export const House: Model<IHouse> =
  (mongoose.models.House as Model<IHouse> | undefined) ??
  mongoose.model<IHouse>('House', HouseSchema);

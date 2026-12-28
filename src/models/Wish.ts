import mongoose, { Schema, type Model, type Types } from 'mongoose';
import {
  MAX_ITEMS_PER_WISH,
  MIN_ITEMS_PER_WISH,
  SLOTS_PER_PAGE,
} from '@/lib/constants';
import { ALL_CARD_TEMPLATE_IDS } from '@/lib/card-templates';
import { TET_ITEM_IDS, type TetItemId } from '@/lib/tet-items';
import type { CardTemplate } from '@/types/house';

export interface IWishPlacement {
  itemType: TetItemId;
  pageIndex: number;
  slotIndex: number;
  isTreeOrnament: boolean;
}

export interface IWish {
  houseId: Types.ObjectId;
  senderName: string;
  isAnonymous: boolean;
  placements: IWishPlacement[];
  slotKeys: string[];
  cardTemplate: CardTemplate;
  message: string;
  isPublic: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CARD_TEMPLATES: readonly CardTemplate[] = ALL_CARD_TEMPLATE_IDS;

const SLOT_KEY_REGEX = /^\d+:\d+$/;

const WishPlacementSchema = new Schema<IWishPlacement>(
  {
    itemType: {
      type: String,
      enum: TET_ITEM_IDS,
      required: true,
    },
    pageIndex: {
      type: Number,
      required: true,
      min: 0,
    },
    slotIndex: {
      type: Number,
      required: true,
      min: 0,
      max: SLOTS_PER_PAGE - 1,
    },
    isTreeOrnament: {
      type: Boolean,
      default: false,
    },
  },
  {
    _id: false,
    strict: 'throw',
  }
);

const WishSchema = new Schema<IWish>(
  {
    houseId: {
      type: Schema.Types.ObjectId,
      ref: 'House',
      required: true,
      index: true,
    },
    senderName: {
      type: String,
      required: true,
      trim: true,
    },
    isAnonymous: {
      type: Boolean,
      default: false,
    },
    placements: {
      type: [WishPlacementSchema],
      required: true,
      validate: {
        validator: (value: IWishPlacement[]) =>
          Array.isArray(value) &&
          value.length >= MIN_ITEMS_PER_WISH &&
          value.length <= MAX_ITEMS_PER_WISH,
        message:
          MIN_ITEMS_PER_WISH === MAX_ITEMS_PER_WISH
            ? `Mỗi lời chúc cần đúng ${MAX_ITEMS_PER_WISH} vật phẩm.`
            : `Mỗi lời chúc cần từ ${MIN_ITEMS_PER_WISH} đến ${MAX_ITEMS_PER_WISH} vật phẩm.`,
      },
    },
    slotKeys: {
      type: [String],
      required: true,
      validate: {
        validator: (value: string[]) =>
          Array.isArray(value) &&
          value.length >= MIN_ITEMS_PER_WISH &&
          value.length <= MAX_ITEMS_PER_WISH &&
          value.every((key) => SLOT_KEY_REGEX.test(key)),
        message: 'Danh sách vị trí slotKeys không hợp lệ.',
      },
    },
    cardTemplate: {
      type: String,
      enum: CARD_TEMPLATES,
      required: true,
      default: 'thiep-01',
    },
    message: {
      type: String,
      required: true,
    },
    isPublic: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    strict: 'throw',
  }
);

// Multikey unique index guarantees no two wishes in the same house share a `${pageIndex}:${slotIndex}` slot.
WishSchema.index({ houseId: 1, slotKeys: 1 }, { unique: true });

export const Wish: Model<IWish> =
  (mongoose.models.Wish as Model<IWish> | undefined) ??
  mongoose.model<IWish>('Wish', WishSchema);

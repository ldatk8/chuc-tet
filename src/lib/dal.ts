import { ANONYMOUS_SENDER_LABEL, COZY_THRESHOLDS } from '@/lib/constants';
import type {
  CardTemplate,
  CozyLevel,
  HouseTheme,
  PublicHouseDTO,
  PublicWishDTO,
  WishPlacementDTO,
} from '@/types/house';

export interface WishLike {
  _id?: { toString(): string } | string;
  id?: string;
  senderName: string;
  isAnonymous: boolean;
  placements: readonly WishPlacementDTO[];
  cardTemplate: CardTemplate;
  message: string;
  isPublic: boolean;
  createdAt: Date | string;
}

export interface HouseLike {
  slug: string;
  ownerName: string;
  title: string;
  theme: HouseTheme;
  lockUntilGiaoThua: boolean;
  unlockAt: Date | string;
  isAcceptingWishes: boolean;
  wishCount: number;
  createdAt: Date | string;
}

export interface SerializeWishOptions {
  isOwner: boolean;
  lockUntilGiaoThua: boolean;
  unlockAt: Date;
  now?: Date;
}

export interface SerializeHouseOptions {
  isOwner: boolean;
  totalPages: number;
  googleAuthEnabled?: boolean;
}

function toIsoString(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function computeCozyLevel(wishCount: number): CozyLevel {
  if (wishCount >= COZY_THRESHOLDS.LEVEL_3) {
    return 3;
  }
  if (wishCount >= COZY_THRESHOLDS.LEVEL_2) {
    return 2;
  }
  if (wishCount >= COZY_THRESHOLDS.LEVEL_1) {
    return 1;
  }
  return 0;
}

export function serializeWishForViewer(
  wish: WishLike,
  opts: SerializeWishOptions
): PublicWishDTO {
  const now = opts.now ?? new Date();
  const isTimeLocked =
    opts.lockUntilGiaoThua && now.getTime() < opts.unlockAt.getTime();
  const canRead = !isTimeLocked && (opts.isOwner || wish.isPublic);

  const id =
    typeof wish.id === 'string'
      ? wish.id
      : wish._id !== undefined
        ? wish._id.toString()
        : '';

  const placements: WishPlacementDTO[] = wish.placements.map((placement) => ({
    itemType: placement.itemType,
    pageIndex: placement.pageIndex,
    slotIndex: placement.slotIndex,
    isTreeOrnament: placement.isTreeOrnament,
  }));

  return {
    id,
    senderName: wish.isAnonymous ? ANONYMOUS_SENDER_LABEL : wish.senderName,
    placements,
    cardTemplate: wish.cardTemplate,
    isPublic: wish.isPublic,
    createdAt: toIsoString(wish.createdAt),
    isTimeLocked,
    canRead,
    message: canRead ? wish.message : null,
  };
}

export function serializeHouseForViewer(
  house: HouseLike,
  opts: SerializeHouseOptions
): PublicHouseDTO {
  const googleAuthEnabled =
    opts.googleAuthEnabled ??
    Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

  return {
    slug: house.slug,
    ownerName: house.ownerName,
    title: house.title,
    theme: house.theme,
    lockUntilGiaoThua: house.lockUntilGiaoThua,
    unlockAt: toIsoString(house.unlockAt),
    isAcceptingWishes: house.isAcceptingWishes,
    wishCount: house.wishCount,
    cozyLevel: computeCozyLevel(house.wishCount),
    totalPages: opts.totalPages,
    isOwner: opts.isOwner,
    googleAuthEnabled,
    createdAt: toIsoString(house.createdAt),
  };
}

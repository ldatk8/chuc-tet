import type { CardTemplateId } from '@/lib/card-templates';
import type { TetItemId } from '@/lib/tet-items';

export type HouseTheme = 'bac' | 'nam' | 'xua';

export type CardTemplate = CardTemplateId;

export type CozyLevel = 0 | 1 | 2 | 3;

export type SlotGroup = 'family' | 'table' | 'shelf' | 'wall' | 'tree';

export interface WishPlacementDTO {
  itemType: TetItemId;
  pageIndex: number;
  slotIndex: number;
  isTreeOrnament: boolean;
}

export interface PublicWishDTO {
  id: string;
  senderName: string;
  placements: WishPlacementDTO[];
  cardTemplate: CardTemplate;
  isPublic: boolean;
  createdAt: string;
  isTimeLocked: boolean;
  canRead: boolean;
  message: string | null;
}

export interface PublicHouseDTO {
  slug: string;
  ownerName: string;
  title: string;
  theme: HouseTheme;
  lockUntilGiaoThua: boolean;
  unlockAt: string;
  isAcceptingWishes: boolean;
  wishCount: number;
  cozyLevel: CozyLevel;
  totalPages: number;
  isOwner: boolean;
  googleAuthEnabled: boolean;
  createdAt: string;
}

export interface LuckyMoneyResult {
  amount: number;
  formattedAmount: string;
  title: string;
  fortune: string;
  rarity: 'vui-ve' | 'loc-phat' | 'dai-cat';
}

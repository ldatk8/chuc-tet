import type { CozyLevel, HouseTheme, PublicWishDTO } from '@/types/house';

export interface Room3DProps {
  theme: HouseTheme;
  cozyLevel: CozyLevel;
  wishes: PublicWishDTO[];
  activePage: number;
  replayVisibleCount?: number | null;
  selectedWishId?: string | null;
  onSelectWish?: (wish: PublicWishDTO) => void;
  previewMode?: boolean;
}

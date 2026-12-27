import type { CozyLevel, HouseTheme, PublicWishDTO } from '@/types/house';

export interface Room3DProps {
  theme: HouseTheme;
  cozyLevel: CozyLevel;
  wishes: PublicWishDTO[];
  activePage: number;
  replayVisibleCount?: number | null;
  selectedWishId?: string | null;
  recentWishId?: string | null;
  onSelectWish?: (wish: PublicWishDTO) => void;
  previewMode?: boolean;
  /** Pauses 3D frameloop & staged streaming while typing or modal is open */
  paused?: boolean;
  /** Defers mounting Three.js bundle until main UI hydrates and goes idle */
  deferMountMs?: number;
  /** Instant lightweight poster image displayed softly behind loading state */
  posterSrc?: string;
}

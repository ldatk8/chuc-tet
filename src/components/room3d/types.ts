import type { CozyLevel, HouseTheme, PublicWishDTO, SlotGroup } from '@/types/house';

export type CameraPresetId = 'overview' | 'family' | 'shelf' | 'tree';

export interface CameraPresetOption {
  id: CameraPresetId;
  label: string;
  shortLabel: string;
  emoji: string;
}

export const CAMERA_PRESET_OPTIONS: readonly CameraPresetOption[] = [
  { id: 'overview', label: 'Toàn cảnh', shortLabel: 'Toàn cảnh', emoji: '🏠' },
  { id: 'family', label: 'Gia đình & Bàn trà', shortLabel: 'Gia đình', emoji: '👨‍👩‍👧' },
  { id: 'shelf', label: 'Tủ chè & Ngũ quả', shortLabel: 'Tủ chè', emoji: '🍊' },
  { id: 'tree', label: 'Cây Đào / Mai', shortLabel: 'Cây xuân', emoji: '🌸' },
] as const;

export interface ProjectedWishMarker {
  wishId: string;
  senderName: string;
  isPublic: boolean;
  /** Normalized [0..1] X coordinate on captured 3D canvas */
  x: number;
  /** Normalized [0..1] Y coordinate on captured 3D canvas (top of item) */
  y: number;
  slotGroup: SlotGroup;
}

export interface RoomSnapshotResult {
  dataUrl: string;
  width: number;
  height: number;
  markers: ProjectedWishMarker[];
  pageIndex: number;
}

export type RoomSnapshotCaptureFn = () => RoomSnapshotResult | null;

export interface Room3DProps {
  theme: HouseTheme;
  cozyLevel: CozyLevel;
  wishes: PublicWishDTO[];
  activePage: number;
  replayVisibleCount?: number | null;
  selectedWishId?: string | null;
  recentWishId?: string | null;
  onSelectWish?: (wish: PublicWishDTO) => void;
  /** Fires on hover or touch-down before click completes to pre-load card modal & artwork */
  onIntentWish?: (wish: PublicWishDTO) => void;
  /** Registers imperative snapshot + 3D->2D marker projection callback once WebGL mounts */
  onSnapshotReady?: (capture: RoomSnapshotCaptureFn | null) => void;
  previewMode?: boolean;
  /** Controlled camera angle preset (mobile-friendly quick zoom) */
  cameraPreset?: CameraPresetId;
  /** Callback when camera preset changes (e.g. via double-tap or reset) */
  onCameraPresetChange?: (preset: CameraPresetId) => void;
  /** Enables bounded 1-finger orbit & 2-finger pinch zoom (default true) */
  interactiveCamera?: boolean;
  /** Enables desktop mouse-wheel zoom (disable inside scrollable landing cards) */
  allowWheelZoom?: boolean;
  /** Pauses 3D frameloop & staged streaming while typing or modal is open */
  paused?: boolean;
  /** Defers mounting Three.js bundle until main UI hydrates and goes idle */
  deferMountMs?: number;
  /** Instant lightweight poster image displayed softly behind loading state */
  posterSrc?: string;
}

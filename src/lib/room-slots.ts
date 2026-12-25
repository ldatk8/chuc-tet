import { INTERIOR_SLOTS_COUNT, TREE_SLOTS_COUNT } from '@/lib/constants';
import { TET_ITEM_MAP, type TetItemId } from '@/lib/tet-items';
import type { SlotGroup, WishPlacementDTO } from '@/types/house';

export interface RoomSlot {
  index: number;
  group: SlotGroup;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
}

export interface OccupiedSlotRef {
  pageIndex: number;
  slotIndex: number;
}

export interface SlotAllocation {
  pageIndex: number;
  slotIndex: number;
  isTreeOrnament: boolean;
}

// Spacious corner isometric living room (~9.6 x 9.6):
// - Back walls at z = -4.6 and x = -4.6, floor at y = 0
// - Tea table centered around [0.65, 0, 0.65] (tabletop y = 0.62)
// - Family seating surrounding the tea table facing inward toward [0.65, 0, 0.65]
// - Wide sideboard cabinet along right-back wall at z = -3.65, x = 0.25..3.35 (top y = 1.12)
// - Large Đào / Mai tree in left corner centered at [-2.95, 0, -2.85] (canopy y = 1.55..3.75, radius 1.15..1.65)

const TABLE_CENTER_X = 0.65;
const TABLE_CENTER_Z = 0.65;

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function yawTowardTable(x: number, z: number): number {
  return round3(Math.atan2(TABLE_CENTER_X - x, TABLE_CENTER_Z - z));
}

const FAMILY_SLOTS: readonly RoomSlot[] = [
  {
    index: 0,
    group: 'family',
    position: [-0.4, 0, 1.85],
    rotation: [0, yawTowardTable(-0.4, 1.85), 0],
    scale: 1,
  },
  {
    index: 1,
    group: 'family',
    position: [1.85, 0, 1.75],
    rotation: [0, yawTowardTable(1.85, 1.75), 0],
    scale: 1,
  },
  {
    index: 2,
    group: 'family',
    position: [2.15, 0, -0.35],
    rotation: [0, yawTowardTable(2.15, -0.35), 0],
    scale: 1,
  },
  {
    index: 3,
    group: 'family',
    position: [-0.85, 0, 0.35],
    rotation: [0, yawTowardTable(-0.85, 0.35), 0],
    scale: 1,
  },
];

const TABLE_SLOTS: readonly RoomSlot[] = [
  { index: 4, group: 'table', position: [0.05, 0.62, 0.35], rotation: [0, -0.25, 0], scale: 0.92 },
  { index: 5, group: 'table', position: [0.65, 0.62, 0.32], rotation: [0, 0.08, 0], scale: 0.94 },
  { index: 6, group: 'table', position: [1.25, 0.62, 0.35], rotation: [0, 0.32, 0], scale: 0.92 },
  { index: 7, group: 'table', position: [0.08, 0.62, 0.96], rotation: [0, -0.18, 0], scale: 0.9 },
  { index: 8, group: 'table', position: [0.65, 0.62, 0.98], rotation: [0, 0.14, 0], scale: 0.9 },
  { index: 9, group: 'table', position: [1.22, 0.62, 0.96], rotation: [0, 0.24, 0], scale: 0.9 },
];

const SHELF_SLOTS: readonly RoomSlot[] = [
  { index: 10, group: 'shelf', position: [0.25, 1.12, -3.65], rotation: [0, 0.14, 0], scale: 0.96 },
  { index: 11, group: 'shelf', position: [1.02, 1.12, -3.68], rotation: [0, -0.06, 0], scale: 0.96 },
  { index: 12, group: 'shelf', position: [1.8, 1.12, -3.62], rotation: [0, 0.08, 0], scale: 0.98 },
  { index: 13, group: 'shelf', position: [2.58, 1.12, -3.68], rotation: [0, -0.1, 0], scale: 0.96 },
  { index: 14, group: 'shelf', position: [3.35, 1.12, -3.64], rotation: [0, -0.18, 0], scale: 0.96 },
];

const WALL_SLOTS: readonly RoomSlot[] = [
  { index: 15, group: 'wall', position: [-0.35, 2.55, -4.42], rotation: [0, 0, 0], scale: 1 },
  { index: 16, group: 'wall', position: [1.8, 2.75, -4.42], rotation: [0, 0, 0], scale: 1 },
  { index: 17, group: 'wall', position: [3.55, 2.45, -4.42], rotation: [0, 0, 0], scale: 1 },
  { index: 18, group: 'wall', position: [-4.42, 2.6, -0.35], rotation: [0, Math.PI / 2, 0], scale: 1 },
  { index: 19, group: 'wall', position: [-4.42, 2.38, 1.65], rotation: [0, Math.PI / 2, 0], scale: 1 },
];

const TREE_CENTER_X = -2.95;
const TREE_CENTER_Z = -2.85;
const TREE_MIN_Y = 1.55;
const TREE_MAX_Y = 3.75;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

function buildTreeSlots(): RoomSlot[] {
  const slots: RoomSlot[] = [];

  for (let i = 0; i < TREE_SLOTS_COUNT; i += 1) {
    const t = i / (TREE_SLOTS_COUNT - 1);
    const y = TREE_MIN_Y + t * (TREE_MAX_Y - TREE_MIN_Y);

    // Fuller canopy in the middle, gently tapering toward lower/upper crown (radius 1.15..1.65)
    const crownProfile = Math.sin(t * Math.PI);
    const radius = 1.15 + crownProfile * 0.5;

    const angle = i * GOLDEN_ANGLE + 0.55;
    const x = TREE_CENTER_X + Math.cos(angle) * radius;
    const z = TREE_CENTER_Z + Math.sin(angle) * radius;

    // Face radially outward from the trunk
    const yaw = Math.atan2(x - TREE_CENTER_X, z - TREE_CENTER_Z);
    const scale = round3(0.78 - t * 0.08);

    slots.push({
      index: INTERIOR_SLOTS_COUNT + i,
      group: 'tree',
      position: [round3(x), round3(y), round3(z)],
      rotation: [0, round3(yaw), 0],
      scale,
    });
  }

  return slots;
}

const TREE_SLOTS: readonly RoomSlot[] = buildTreeSlots();

export const ROOM_SLOTS: readonly RoomSlot[] = [
  ...FAMILY_SLOTS,
  ...TABLE_SLOTS,
  ...SHELF_SLOTS,
  ...WALL_SLOTS,
  ...TREE_SLOTS,
];

const SLOT_INDICES_BY_GROUP: Record<SlotGroup, readonly number[]> = {
  family: FAMILY_SLOTS.map((slot) => slot.index),
  table: TABLE_SLOTS.map((slot) => slot.index),
  shelf: SHELF_SLOTS.map((slot) => slot.index),
  wall: WALL_SLOTS.map((slot) => slot.index),
  tree: TREE_SLOTS.map((slot) => slot.index),
};

export function allocateWishSlot(
  itemType: TetItemId,
  occupied: readonly OccupiedSlotRef[]
): SlotAllocation {
  const occupiedByPage = new Map<number, Set<number>>();

  for (const ref of occupied) {
    let pageSet = occupiedByPage.get(ref.pageIndex);
    if (!pageSet) {
      pageSet = new Set<number>();
      occupiedByPage.set(ref.pageIndex, pageSet);
    }
    pageSet.add(ref.slotIndex);
  }

  const primaryGroup = TET_ITEM_MAP[itemType].primaryGroup;
  const primaryIndices = SLOT_INDICES_BY_GROUP[primaryGroup];
  const treeIndices = SLOT_INDICES_BY_GROUP.tree;

  let pageIndex = 0;
  while (true) {
    const used = occupiedByPage.get(pageIndex);

    for (const slotIndex of primaryIndices) {
      if (!used || !used.has(slotIndex)) {
        return {
          pageIndex,
          slotIndex,
          isTreeOrnament: primaryGroup === 'tree',
        };
      }
    }

    if (primaryGroup !== 'tree') {
      for (const slotIndex of treeIndices) {
        if (!used || !used.has(slotIndex)) {
          return {
            pageIndex,
            slotIndex,
            isTreeOrnament: true,
          };
        }
      }
    }

    pageIndex += 1;
  }
}

export function allocateWishSlots(
  itemTypes: readonly TetItemId[],
  occupied: readonly OccupiedSlotRef[]
): WishPlacementDTO[] {
  const workingOccupied: OccupiedSlotRef[] = [...occupied];
  const placements: WishPlacementDTO[] = [];

  for (const itemType of itemTypes) {
    const allocation = allocateWishSlot(itemType, workingOccupied);
    workingOccupied.push({
      pageIndex: allocation.pageIndex,
      slotIndex: allocation.slotIndex,
    });
    placements.push({
      itemType,
      pageIndex: allocation.pageIndex,
      slotIndex: allocation.slotIndex,
      isTreeOrnament: allocation.isTreeOrnament,
    });
  }

  return placements;
}

export function computeTotalPages(
  wishes: readonly { placements: readonly { pageIndex: number }[] }[]
): number {
  let maxPageIndex = -1;

  for (const wish of wishes) {
    for (const placement of wish.placements) {
      if (placement.pageIndex > maxPageIndex) {
        maxPageIndex = placement.pageIndex;
      }
    }
  }

  return maxPageIndex < 0 ? 1 : maxPageIndex + 1;
}

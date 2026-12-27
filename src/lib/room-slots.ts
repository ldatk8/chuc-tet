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

// Compact harmonious Mockup-v2 isometric living room (8.2 x 8.2):
// - Back walls at z = -4.1 and x = -4.1, floor top at y = 0
// - Tea table centered at [0.42, 0, 1.18] (tabletop exact y = 0.64)
// - Family seating: two angled trường kỷ settees (slots 0 & 1) facing viewer/table
//   + two low cushioned rear spots (slots 2 & 3) so NO chair backs ever block the table
// - Wide tủ chè sideboard along right-back wall at z = -3.36 (top exact y = 1.08)
// - Large Đào / Mai tree in front-left corner centered at [-2.68, 0, 2.08]

export const TREE_CENTER_X = -2.68;
export const TREE_CENTER_Z = 2.08;
export const TREE_MIN_Y = 1.38;
export const TREE_MAX_Y = 3.52;

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

const FAMILY_SLOTS: readonly RoomSlot[] = [
  {
    index: 0,
    group: 'family',
    position: [-1.22, 0, 0.76],
    rotation: [0, 0.95, 0],
    scale: 1,
  },
  {
    index: 1,
    group: 'family',
    position: [1.24, 0, -0.32],
    rotation: [0, 0.08, 0],
    scale: 1,
  },
  {
    index: 2,
    group: 'family',
    position: [-0.14, 0, -0.28],
    rotation: [0, 0.42, 0],
    scale: 1,
  },
  {
    index: 3,
    group: 'family',
    position: [-1.18, 0, -0.95],
    rotation: [0, 0.68, 0],
    scale: 0.96,
  },
];

const TABLE_SLOTS: readonly RoomSlot[] = [
  { index: 4, group: 'table', position: [-0.32, 0.64, 0.88], rotation: [0, -0.18, 0], scale: 1.4 },
  { index: 5, group: 'table', position: [0.42, 0.64, 0.84], rotation: [0, 0.06, 0], scale: 1.44 },
  { index: 6, group: 'table', position: [1.16, 0.64, 0.88], rotation: [0, 0.2, 0], scale: 1.4 },
  { index: 7, group: 'table', position: [-0.28, 0.64, 1.48], rotation: [0, -0.14, 0], scale: 1.38 },
  { index: 8, group: 'table', position: [0.42, 0.64, 1.52], rotation: [0, 0.1, 0], scale: 1.44 },
  { index: 9, group: 'table', position: [1.14, 0.64, 1.48], rotation: [0, 0.16, 0], scale: 1.4 },
];

const SHELF_SLOTS: readonly RoomSlot[] = [
  { index: 10, group: 'shelf', position: [0.42, 1.08, -3.36], rotation: [0, 0.12, 0], scale: 1.38 },
  { index: 11, group: 'shelf', position: [1.04, 1.08, -3.38], rotation: [0, -0.04, 0], scale: 1.3 },
  { index: 12, group: 'shelf', position: [1.82, 1.08, -3.32], rotation: [0, 0.04, 0], scale: 1.42 },
  { index: 13, group: 'shelf', position: [2.56, 1.08, -3.34], rotation: [0, -0.08, 0], scale: 1.32 },
  { index: 14, group: 'shelf', position: [3.16, 1.08, -3.36], rotation: [0, -0.14, 0], scale: 1.24 },
];

const WALL_SLOTS: readonly RoomSlot[] = [
  { index: 15, group: 'wall', position: [-3.92, 2.52, -2.55], rotation: [0, Math.PI / 2, 0], scale: 1.58 },
  { index: 16, group: 'wall', position: [-3.05, 2.52, -3.92], rotation: [0, 0, 0], scale: 1.56 },
  { index: 17, group: 'wall', position: [-1.85, 2.48, -3.92], rotation: [0, 0, 0], scale: 1.65 },
  { index: 18, group: 'wall', position: [-0.68, 2.52, -3.92], rotation: [0, 0, 0], scale: 1.56 },
  { index: 19, group: 'wall', position: [-3.92, 2.58, 0.85], rotation: [0, Math.PI / 2, 0], scale: 1.55 },
];

function buildTreeSlots(): RoomSlot[] {
  const slots: RoomSlot[] = [];

  for (let i = 0; i < TREE_SLOTS_COUNT; i += 1) {
    const t = i / (TREE_SLOTS_COUNT - 1);
    const y = TREE_MIN_Y + t * (TREE_MAX_Y - TREE_MIN_Y);

    // Fuller canopy in the middle, gently tapering toward lower/upper crown (radius 0.95..1.40)
    const crownProfile = Math.sin(t * Math.PI);
    const radius = 0.95 + crownProfile * 0.45;

    const angle = i * GOLDEN_ANGLE + 0.55;
    const x = TREE_CENTER_X + Math.cos(angle) * radius;
    const z = TREE_CENTER_Z + Math.sin(angle) * radius;

    // Face radially outward from the trunk
    const yaw = Math.atan2(x - TREE_CENTER_X, z - TREE_CENTER_Z);
    const scale = round3(1.24 - t * 0.08);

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

/**
 * Collects all unique fixed interior room decorations already placed in a house.
 * Repeatable tree ornaments (`isFixedUnique: false`) are excluded.
 */
export function getTakenFixedItems(
  wishes: readonly { placements: readonly { itemType: TetItemId }[] }[]
): Set<TetItemId> {
  const taken = new Set<TetItemId>();
  for (const wish of wishes) {
    for (const placement of wish.placements) {
      const meta = TET_ITEM_MAP[placement.itemType];
      if (meta?.isFixedUnique) {
        taken.add(placement.itemType);
      }
    }
  }
  return taken;
}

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

  const meta = TET_ITEM_MAP[itemType];
  const primaryGroup = meta.primaryGroup;
  const primaryIndices = SLOT_INDICES_BY_GROUP[primaryGroup];
  const treeIndices = SLOT_INDICES_BY_GROUP.tree;

  // Fixed interior decorations always stay on Page 0 at their curated canonical slot
  // and never overflow onto the Peach/Apricot tree.
  if (meta.isFixedUnique) {
    const page0Used = occupiedByPage.get(0);
    if (
      meta.fixedSlotIndex !== undefined &&
      (!page0Used || !page0Used.has(meta.fixedSlotIndex))
    ) {
      return {
        pageIndex: 0,
        slotIndex: meta.fixedSlotIndex,
        isTreeOrnament: false,
      };
    }

    for (const slotIndex of primaryIndices) {
      if (!page0Used || !page0Used.has(slotIndex)) {
        return {
          pageIndex: 0,
          slotIndex,
          isTreeOrnament: false,
        };
      }
    }

    // Legacy fallback if every primary slot on page 0 was already occupied before uniqueness enforcement
    let fallbackPage = 1;
    while (true) {
      const used = occupiedByPage.get(fallbackPage);
      for (const slotIndex of primaryIndices) {
        if (!used || !used.has(slotIndex)) {
          return {
            pageIndex: fallbackPage,
            slotIndex,
            isTreeOrnament: false,
          };
        }
      }
      fallbackPage += 1;
    }
  }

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

    if (meta.canOverflowToTree && primaryGroup !== 'tree') {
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

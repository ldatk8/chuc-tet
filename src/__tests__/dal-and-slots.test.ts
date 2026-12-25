import { describe, expect, it } from 'vitest';
import {
  ANONYMOUS_SENDER_LABEL,
  FAMILY_SLOTS_COUNT,
  INTERIOR_SLOTS_COUNT,
  SHELF_SLOTS_COUNT,
  SLOTS_PER_PAGE,
  TABLE_SLOTS_COUNT,
  TREE_SLOTS_COUNT,
  WALL_SLOTS_COUNT,
} from '@/lib/constants';
import {
  computeCozyLevel,
  serializeHouseForViewer,
  serializeWishForViewer,
  type WishLike,
} from '@/lib/dal';
import { drawFunLuckyMoney } from '@/lib/lucky-money';
import {
  ROOM_SLOTS,
  allocateWishSlot,
  allocateWishSlots,
  computeTotalPages,
  type OccupiedSlotRef,
} from '@/lib/room-slots';
import type { TetItemId } from '@/lib/tet-items';

const UNLOCK_AT = new Date('2027-02-06T00:00:00+07:00');
const BEFORE_UNLOCK = new Date('2027-02-05T23:59:59+07:00');
const AFTER_UNLOCK = new Date('2027-02-06T00:00:00+07:00');

function makeWish(overrides: Partial<WishLike> = {}): WishLike {
  return {
    id: '507f1f77bcf86cd799439011',
    senderName: 'Minh Anh',
    isAnonymous: false,
    placements: [
      {
        itemType: 'banh-chung',
        pageIndex: 0,
        slotIndex: 4,
        isTreeOrnament: false,
      },
      {
        itemType: 'mam-ngu-qua-bac',
        pageIndex: 0,
        slotIndex: 10,
        isTreeOrnament: false,
      },
    ],
    cardTemplate: 'do-truyen-thong',
    message: 'Chúc gia đình năm mới an khang thịnh vượng!',
    isPublic: false,
    createdAt: new Date('2027-01-20T10:00:00+07:00'),
    ...overrides,
  };
}

describe('computeCozyLevel', () => {
  it('maps wish counts across Phase 1.5 cozy thresholds accurately', () => {
    expect(computeCozyLevel(0)).toBe(0);
    expect(computeCozyLevel(3)).toBe(0);
    expect(computeCozyLevel(4)).toBe(1);
    expect(computeCozyLevel(9)).toBe(1);
    expect(computeCozyLevel(10)).toBe(2);
    expect(computeCozyLevel(17)).toBe(2);
    expect(computeCozyLevel(18)).toBe(3);
    expect(computeCozyLevel(50)).toBe(3);
  });
});

describe('serializeWishForViewer (Zero-Leak DAL)', () => {
  it('hides private wish message from guest while preserving placements', () => {
    const wish = makeWish({ isPublic: false });
    const dto = serializeWishForViewer(wish, {
      isOwner: false,
      lockUntilGiaoThua: false,
      unlockAt: UNLOCK_AT,
      now: AFTER_UNLOCK,
    });

    expect(dto.canRead).toBe(false);
    expect(dto.isTimeLocked).toBe(false);
    expect(dto.message).toBeNull();
    expect(dto.placements).toEqual(wish.placements);
    expect(dto.placements).not.toBe(wish.placements);
  });

  it('shows private wish message to owner when unlocked', () => {
    const wish = makeWish({ isPublic: false });
    const dto = serializeWishForViewer(wish, {
      isOwner: true,
      lockUntilGiaoThua: false,
      unlockAt: UNLOCK_AT,
      now: BEFORE_UNLOCK,
    });

    expect(dto.canRead).toBe(true);
    expect(dto.isTimeLocked).toBe(false);
    expect(dto.message).toBe(wish.message);
  });

  it('hides time-locked wish from BOTH guest and owner before unlockAt', () => {
    const wish = makeWish({ isPublic: true });

    const guestDto = serializeWishForViewer(wish, {
      isOwner: false,
      lockUntilGiaoThua: true,
      unlockAt: UNLOCK_AT,
      now: BEFORE_UNLOCK,
    });
    expect(guestDto.isTimeLocked).toBe(true);
    expect(guestDto.canRead).toBe(false);
    expect(guestDto.message).toBeNull();

    const ownerDto = serializeWishForViewer(wish, {
      isOwner: true,
      lockUntilGiaoThua: true,
      unlockAt: UNLOCK_AT,
      now: BEFORE_UNLOCK,
    });
    expect(ownerDto.isTimeLocked).toBe(true);
    expect(ownerDto.canRead).toBe(false);
    expect(ownerDto.message).toBeNull();
  });

  it('reveals public wish once unlockAt is reached', () => {
    const wish = makeWish({ isPublic: true });
    const dto = serializeWishForViewer(wish, {
      isOwner: false,
      lockUntilGiaoThua: true,
      unlockAt: UNLOCK_AT,
      now: AFTER_UNLOCK,
    });

    expect(dto.isTimeLocked).toBe(false);
    expect(dto.canRead).toBe(true);
    expect(dto.message).toBe(wish.message);
  });

  it('masks senderName when isAnonymous is true', () => {
    const dto = serializeWishForViewer(
      makeWish({ isAnonymous: true, senderName: 'Bí Mật' }),
      {
        isOwner: true,
        lockUntilGiaoThua: false,
        unlockAt: UNLOCK_AT,
        now: AFTER_UNLOCK,
      }
    );

    expect(dto.senderName).toBe(ANONYMOUS_SENDER_LABEL);
  });
});

describe('serializeHouseForViewer', () => {
  it('never leaks owner secrets in serialized house DTO', () => {
    const rawHouse = {
      slug: 'abc1234567',
      ownerName: 'Lan',
      title: 'Nhà Tết của Lan',
      theme: 'bac' as const,
      lockUntilGiaoThua: true,
      unlockAt: UNLOCK_AT,
      isAcceptingWishes: true,
      wishCount: 10,
      createdAt: new Date('2027-01-15T00:00:00Z'),
      ownerCodeHash: 'secret-hash',
      ownerGoogleSub: 'google-sub-123',
      ownerEmail: 'lan@example.com',
    };

    const dto = serializeHouseForViewer(rawHouse, {
      isOwner: false,
      totalPages: 2,
      googleAuthEnabled: false,
    });

    expect(dto.cozyLevel).toBe(2);
    expect(dto.totalPages).toBe(2);
    expect('ownerCodeHash' in dto).toBe(false);
    expect('ownerGoogleSub' in dto).toBe(false);
    expect('ownerEmail' in dto).toBe(false);
  });
});

describe('ROOM_SLOTS, allocateWishSlot, allocateWishSlots & computeTotalPages', () => {
  it('defines 36 unique slots across family/table/shelf/wall/tree layout', () => {
    expect(ROOM_SLOTS).toHaveLength(SLOTS_PER_PAGE);
    expect(ROOM_SLOTS.filter((s) => s.group === 'family')).toHaveLength(
      FAMILY_SLOTS_COUNT
    );
    expect(ROOM_SLOTS.filter((s) => s.group === 'table')).toHaveLength(
      TABLE_SLOTS_COUNT
    );
    expect(ROOM_SLOTS.filter((s) => s.group === 'shelf')).toHaveLength(
      SHELF_SLOTS_COUNT
    );
    expect(ROOM_SLOTS.filter((s) => s.group === 'wall')).toHaveLength(
      WALL_SLOTS_COUNT
    );
    expect(ROOM_SLOTS.filter((s) => s.group === 'tree')).toHaveLength(
      TREE_SLOTS_COUNT
    );

    const treeSlots = ROOM_SLOTS.filter((s) => s.group === 'tree');
    for (const slot of treeSlots) {
      expect(slot.index).toBeGreaterThanOrEqual(INTERIOR_SLOTS_COUNT);
      expect(slot.index).toBeLessThan(SLOTS_PER_PAGE);
      expect(slot.position[1]).toBeGreaterThanOrEqual(1.55);
      expect(slot.position[1]).toBeLessThanOrEqual(3.75);
      const dx = slot.position[0] - -2.95;
      const dz = slot.position[2] - -2.85;
      const radius = Math.hypot(dx, dz);
      expect(radius).toBeGreaterThanOrEqual(1.14);
      expect(radius).toBeLessThanOrEqual(1.66);
    }
  });

  it('allocates multi-item wish [mam-ngu-qua-bac, ong-ba-quay-quan] onto shelf and family without colliding', () => {
    const placements = allocateWishSlots(
      ['mam-ngu-qua-bac', 'ong-ba-quay-quan'],
      []
    );

    expect(placements).toEqual([
      {
        itemType: 'mam-ngu-qua-bac',
        pageIndex: 0,
        slotIndex: 10,
        isTreeOrnament: false,
      },
      {
        itemType: 'ong-ba-quay-quan',
        pageIndex: 0,
        slotIndex: 0,
        isTreeOrnament: false,
      },
    ]);
  });

  it('places 6 banh-chung on table slots (4..9) then overflows onto tree (20..35)', () => {
    const occupied: OccupiedSlotRef[] = [];

    for (let expected = 4; expected <= 9; expected += 1) {
      const slot = allocateWishSlot('banh-chung', occupied);
      expect(slot).toEqual({
        pageIndex: 0,
        slotIndex: expected,
        isTreeOrnament: false,
      });
      occupied.push({ pageIndex: slot.pageIndex, slotIndex: slot.slotIndex });
    }

    const overflow = allocateWishSlot('banh-chung', occupied);
    expect(overflow.pageIndex).toBe(0);
    expect(overflow.slotIndex).toBeGreaterThanOrEqual(20);
    expect(overflow.slotIndex).toBeLessThanOrEqual(35);
    expect(overflow.isTreeOrnament).toBe(true);
  });

  it('places 5 cau-doi-do on wall slots (15..19) then overflows onto tree (20..35)', () => {
    const occupied: OccupiedSlotRef[] = [];

    for (let expected = 15; expected <= 19; expected += 1) {
      const slot = allocateWishSlot('cau-doi-do', occupied);
      expect(slot).toEqual({
        pageIndex: 0,
        slotIndex: expected,
        isTreeOrnament: false,
      });
      occupied.push({ pageIndex: slot.pageIndex, slotIndex: slot.slotIndex });
    }

    const overflow = allocateWishSlot('cau-doi-do', occupied);
    expect(overflow.pageIndex).toBe(0);
    expect(overflow.slotIndex).toBeGreaterThanOrEqual(20);
    expect(overflow.slotIndex).toBeLessThanOrEqual(35);
    expect(overflow.isTreeOrnament).toBe(true);
  });

  it('fits ~20 wishers (36 items) cleanly on page 0 and rolls over to page 1 only when page 0 is full', () => {
    // 18 wishers * 2 items = 36 items matching the exact room capacity across all 5 groups
    const wisherItemPairs: Array<[TetItemId, TetItemId]> = [
      ['ong-ba-quay-quan', 'banh-chung'],
      ['bo-me-don-xuan', 'banh-tet'],
      ['em-be-ao-dai', 'bo-am-tra'],
      ['ong-ba-quay-quan', 'dua-hau-do'],
      ['mam-ngu-qua-bac', 'hop-mut-tet'],
      ['mam-ngu-qua-nam', 'banh-chung'],
      ['binh-hoa-loc', 'cau-doi-do'],
      ['thoi-vang-tai-loc', 'long-den-tron'],
      ['meo-than-tai', 'day-phao-tet'],
      ['quat-giay-do', 'cau-doi-do'],
      ['bao-li-xi', 'li-xi-vang'],
      ['long-den-hoi-an', 'bao-li-xi'],
      ['li-xi-vang', 'long-den-hoi-an'],
      ['bao-li-xi', 'li-xi-vang'],
      ['long-den-hoi-an', 'bao-li-xi'],
      ['li-xi-vang', 'long-den-hoi-an'],
      ['bao-li-xi', 'li-xi-vang'],
      ['long-den-hoi-an', 'bao-li-xi'],
    ];

    const occupied: OccupiedSlotRef[] = [];
    const wishes: Array<{ placements: ReturnType<typeof allocateWishSlots> }> = [];
    const uniqueSlotKeys = new Set<string>();

    for (const pair of wisherItemPairs) {
      const placements = allocateWishSlots(pair, occupied);
      wishes.push({ placements });
      for (const placement of placements) {
        expect(placement.pageIndex).toBe(0);
        const key = `${placement.pageIndex}:${placement.slotIndex}`;
        expect(uniqueSlotKeys.has(key)).toBe(false);
        uniqueSlotKeys.add(key);
        occupied.push({
          pageIndex: placement.pageIndex,
          slotIndex: placement.slotIndex,
        });
      }
    }

    expect(uniqueSlotKeys.size).toBe(SLOTS_PER_PAGE);
    expect(computeTotalPages(wishes)).toBe(1);

    // 19th wisher must roll over to pageIndex 1
    const overflowPlacements = allocateWishSlots(
      ['mam-ngu-qua-bac', 'banh-chung'],
      occupied
    );
    expect(overflowPlacements[0]).toEqual({
      itemType: 'mam-ngu-qua-bac',
      pageIndex: 1,
      slotIndex: 10,
      isTreeOrnament: false,
    });
    expect(overflowPlacements[1]).toEqual({
      itemType: 'banh-chung',
      pageIndex: 1,
      slotIndex: 4,
      isTreeOrnament: false,
    });
    expect(computeTotalPages([...wishes, { placements: overflowPlacements }])).toBe(2);
    expect(computeTotalPages([])).toBe(1);
  });
});

describe('drawFunLuckyMoney', () => {
  const validAmounts = new Set([
    36, 67, 68, 88, 168, 999, 2027, 6868, 9999, 68686, 99999,
  ]);
  const validRarities = new Set(['vui-ve', 'loc-phat', 'dai-cat']);

  it('returns valid formatted Vietnamese lucky money results', () => {
    for (let i = 0; i < 40; i += 1) {
      const result = drawFunLuckyMoney();
      expect(validAmounts.has(result.amount)).toBe(true);
      expect(validRarities.has(result.rarity)).toBe(true);
      expect(result.formattedAmount.endsWith('đ')).toBe(true);
      expect(result.title.length).toBeGreaterThan(0);
      expect(result.fortune.length).toBeGreaterThan(0);
    }
  });
});

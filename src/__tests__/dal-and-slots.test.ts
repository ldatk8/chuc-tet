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
  TREE_CENTER_X,
  TREE_CENTER_Z,
  TREE_MAX_Y,
  TREE_MIN_Y,
  allocateWishSlot,
  allocateWishSlots,
  computeTotalPages,
  getTakenFixedItems,
  type OccupiedSlotRef,
} from '@/lib/room-slots';
import { TET_LOADING_BLESSINGS } from '@/lib/tet-blessings';
import {
  DEFAULT_TET_VOLUME,
  FALLBACK_TET_AUDIO_TRACKS,
  formatTrackMetaFromFilename,
  pickRandomTrackIndex,
} from '@/lib/tet-audio';
import { TET_ITEMS, type TetItemId } from '@/lib/tet-items';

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
      ownerCodeLookup: 'secret-lookup',
      ownerCodeRecovery: 'v1.sealed.iv.tag.ciphertext',
      ownerCodeVersion: 2,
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
    expect('ownerCodeLookup' in dto).toBe(false);
    expect('ownerCodeRecovery' in dto).toBe(false);
    expect('ownerCodeVersion' in dto).toBe(false);
    expect('ownerGoogleSub' in dto).toBe(false);
    expect('ownerEmail' in dto).toBe(false);
  });

  it('always enforces lockUntilGiaoThua: true even for legacy houses stored as false', () => {
    const legacyHouse = {
      slug: 'legacy1234',
      ownerName: 'Minh',
      title: 'Nhà Tết cũ',
      theme: 'nam' as const,
      lockUntilGiaoThua: false,
      unlockAt: UNLOCK_AT,
      isAcceptingWishes: true,
      wishCount: 2,
      createdAt: new Date('2027-01-10T00:00:00Z'),
    };

    const dto = serializeHouseForViewer(legacyHouse, {
      isOwner: true,
      totalPages: 1,
      googleAuthEnabled: false,
    });

    expect(dto.lockUntilGiaoThua).toBe(true);
  });
});

describe('tet-blessings and tet-audio helpers', () => {
  it('includes all newly requested Tết wishes verbatim', () => {
    const texts = new Set(TET_LOADING_BLESSINGS.map((b) => b.text));
    const required = [
      'Năm mới chúc bạn mạnh khỏe, làm đâu thắng đó, đi đâu cũng gặp quý nhân.',
      'Xuân về chúc gia đình đủ đầy: sức khỏe đủ dư, tiền tài đủ tiêu, niềm vui đủ lớn.',
      'Chúc năm 2027 ít deadline, tăng lương đều đều, ngủ đủ giấc và ví lúc nào cũng rủng rỉnh.',
      'Vạn sự hanh thông – Tâm an trí sáng.',
      'Công thành danh toại – Gia đạo an yên.',
      'Chúc cả năm "trộm vía" mọi đường: tình duyên hanh thông, tài lộc thênh thang, kẹt xe né bạn ra.',
      'Chúc bạn 2027 dám làm điều từng chần chừ và gặp được người khiến bạn mỉm cười thật lâu.',
    ];
    for (const wish of required) {
      expect(texts.has(wish)).toBe(true);
    }
  });

  it('formats audio metadata with encoded public/audio URLs and soft default volume', () => {
    expect(DEFAULT_TET_VOLUME).toBeGreaterThan(0);
    expect(DEFAULT_TET_VOLUME).toBeLessThanOrEqual(0.3);
    expect(FALLBACK_TET_AUDIO_TRACKS.length).toBeGreaterThanOrEqual(3);
    for (const track of FALLBACK_TET_AUDIO_TRACKS) {
      expect(track.src.startsWith('/audio/')).toBe(true);
      expect(track.src).not.toContain(' ');
    }
    const custom = formatTrackMetaFromFilename('Xuân Mới An Khang - YouTube.mp3');
    expect(custom.title).toBe('Xuân Mới An Khang');
    expect(custom.src).toBe('/audio/Xu%C3%A2n%20M%E1%BB%9Bi%20An%20Khang%20-%20YouTube.mp3');
    expect(pickRandomTrackIndex(3, 1)).not.toBe(1);
    expect(pickRandomTrackIndex(1, 0)).toBe(0);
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
      expect(slot.position[1]).toBeGreaterThanOrEqual(TREE_MIN_Y);
      expect(slot.position[1]).toBeLessThanOrEqual(TREE_MAX_Y);
      const dx = slot.position[0] - TREE_CENTER_X;
      const dz = slot.position[2] - TREE_CENTER_Z;
      const radius = Math.hypot(dx, dz);
      expect(radius).toBeGreaterThanOrEqual(0.94);
      expect(radius).toBeLessThanOrEqual(1.45);
    }
  });

  it('allocates multi-item wish [mam-ngu-qua-bac, ong-ba-quay-quan] onto their curated fixed slots', () => {
    const placements = allocateWishSlots(
      ['mam-ngu-qua-bac', 'ong-ba-quay-quan'],
      []
    );

    expect(placements).toEqual([
      {
        itemType: 'mam-ngu-qua-bac',
        pageIndex: 0,
        slotIndex: 12,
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

  it('places all 17 fixed interior decorations on unique Page 0 slots without overflowing onto the tree', () => {
    const fixedItems = TET_ITEMS.filter((item) => item.isFixedUnique);
    expect(fixedItems).toHaveLength(17);

    const occupied: OccupiedSlotRef[] = [];
    const placements = allocateWishSlots(
      fixedItems.map((item) => item.id),
      occupied
    );

    const usedSlots = new Set<number>();
    for (let i = 0; i < fixedItems.length; i += 1) {
      const item = fixedItems[i];
      const placement = placements[i];
      expect(placement.pageIndex).toBe(0);
      expect(placement.slotIndex).toBe(item.fixedSlotIndex);
      expect(placement.isTreeOrnament).toBe(false);
      expect(usedSlots.has(placement.slotIndex)).toBe(false);
      usedSlots.add(placement.slotIndex);
    }
  });

  it('tracks taken fixed items while keeping tree ornaments repeatable across pages', () => {
    const taken = getTakenFixedItems([
      {
        placements: [
          { itemType: 'ong-ba-quay-quan' },
          { itemType: 'mam-ngu-qua-bac' },
          { itemType: 'bao-li-xi' },
          { itemType: 'li-xi-vang' },
          { itemType: 'long-den-hoi-an' },
        ],
      },
    ]);

    expect(taken.has('ong-ba-quay-quan')).toBe(true);
    expect(taken.has('mam-ngu-qua-bac')).toBe(true);
    expect(taken.has('bao-li-xi')).toBe(false);
    expect(taken.has('li-xi-vang')).toBe(false);
    expect(taken.has('long-den-hoi-an')).toBe(false);
    expect(taken.size).toBe(2);

    const occupied: OccupiedSlotRef[] = [];
    const wishes: Array<{ placements: ReturnType<typeof allocateWishSlots> }> = [];

    // 16 tree ornaments fill page 0 slots 20..35 cleanly
    for (let i = 0; i < TREE_SLOTS_COUNT; i += 1) {
      const itemType: TetItemId =
        i % 3 === 0 ? 'bao-li-xi' : i % 3 === 1 ? 'li-xi-vang' : 'long-den-hoi-an';
      const slot = allocateWishSlot(itemType, occupied);
      expect(slot).toEqual({
        pageIndex: 0,
        slotIndex: INTERIOR_SLOTS_COUNT + i,
        isTreeOrnament: true,
      });
      occupied.push({ pageIndex: slot.pageIndex, slotIndex: slot.slotIndex });
      wishes.push({
        placements: [{ itemType, ...slot }],
      });
    }

    expect(computeTotalPages(wishes)).toBe(1);

    // 17th tree ornament rolls cleanly onto page 1 slot 20
    const page1Tree = allocateWishSlot('bao-li-xi', occupied);
    expect(page1Tree).toEqual({
      pageIndex: 1,
      slotIndex: INTERIOR_SLOTS_COUNT,
      isTreeOrnament: true,
    });
    expect(
      computeTotalPages([
        ...wishes,
        { placements: [{ itemType: 'bao-li-xi' as const, ...page1Tree }] },
      ])
    ).toBe(2);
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

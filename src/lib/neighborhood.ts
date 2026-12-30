import type { HouseTheme } from '@/types/house';

export type HouseExteriorTier = 1 | 2 | 3 | 4 | 5 | 6;

export type DistrictFilterId = 'all' | 'dai-lo' | 'xom-moi' | 'cua-toi';

export type StreetAmbience = 'dem-den-long' | 'chieu-xuan';

export const VISITED_HOUSES_STORAGE_KEY = 'tet_visited_house_slugs_v1';

export interface ExteriorTierMeta {
  tier: HouseExteriorTier;
  tierName: string;
  minWishes: number;
  nextAt: number | null;
  cozySummary: string;
  accentHex: string;
}

export const EXTERIOR_TIERS: readonly ExteriorTierMeta[] = [
  {
    tier: 1,
    tierName: 'Nhà tranh đơn sơ',
    minWishes: 0,
    nextAt: 2,
    cozySummary:
      'Nhà tranh vách đất mộc mạc, nhóm đèn lồng đỏ & treo cờ Tổ quốc đón xuân.',
    accentHex: '#d8b48a',
  },
  {
    tier: 2,
    tierName: 'Nhà ngói đơn sơ',
    minWishes: 2,
    nextAt: 5,
    cozySummary:
      'Nhà ngói đỏ sân gạch ấm cúng, treo câu đối đỏ, chậu quất & cúc vàng trước hiên.',
    accentHex: '#e89a5a',
  },
  {
    tier: 3,
    tierName: 'Nhà truyền thống 1 tầng',
    minWishes: 5,
    nextAt: 9,
    cozySummary:
      'Nhà 3 gian mái ngói cong đầu đao, bày bàn trà đón khách cùng đào mai khoe sắc.',
    accentHex: '#f4b95a',
  },
  {
    tier: 4,
    tierName: 'Nhà gác lửng truyền thống',
    minWishes: 9,
    nextAt: 15,
    cozySummary:
      'Nhà cổ gác lửng ban công gỗ, giăng dây đèn vàng ấm rực sáng cả góc phố.',
    accentHex: '#f99445',
  },
  {
    tier: 5,
    tierName: 'Nhà lầu 2 tầng truyền thống',
    minWishes: 15,
    nextAt: 24,
    cozySummary:
      'Nhà lầu 2 tầng hai lớp mái đao cong, hành lang gỗ chạm & cờ hội rộn ràng.',
    accentHex: '#ff823a',
  },
  {
    tier: 6,
    tierName: 'Biệt phủ phố cổ',
    minWishes: 24,
    nextAt: null,
    cozySummary:
      'Biệt phủ 2 tầng tường bao & cổng Tam Quan mái ngói, sân hoa đào rực rỡ nhất phố.',
    accentHex: '#ffd166',
  },
] as const;

export const EXTERIOR_TIER_MAP: Record<HouseExteriorTier, ExteriorTierMeta> = {
  1: EXTERIOR_TIERS[0],
  2: EXTERIOR_TIERS[1],
  3: EXTERIOR_TIERS[2],
  4: EXTERIOR_TIERS[3],
  5: EXTERIOR_TIERS[4],
  6: EXTERIOR_TIERS[5],
};

export interface NeighborhoodHouseDTO {
  slug: string;
  ownerName: string;
  title: string;
  theme: HouseTheme;
  wishCount: number;
  isOwnHouse: boolean;
  isVisitedFriend?: boolean;
  updatedAt: string;
}

export interface StreetPlotTransform {
  index: number;
  side: 'left' | 'right';
  x: number;
  z: number;
  rotationY: number;
}

export function computeHouseExteriorTier(wishCount: number): HouseExteriorTier {
  if (wishCount >= 24) return 6;
  if (wishCount >= 15) return 5;
  if (wishCount >= 9) return 4;
  if (wishCount >= 5) return 3;
  if (wishCount >= 2) return 2;
  return 1;
}

export interface TierProgressInfo {
  tier: HouseExteriorTier;
  meta: ExteriorTierMeta;
  nextMeta: ExteriorTierMeta | null;
  progressPercent: number;
  wishesToNext: number;
}

export function getExteriorTierProgress(wishCount: number): TierProgressInfo {
  const safeCount = Math.max(0, Math.floor(wishCount));
  const tier = computeHouseExteriorTier(safeCount);
  const meta = EXTERIOR_TIER_MAP[tier];
  const nextMeta =
    tier < 6 ? EXTERIOR_TIER_MAP[(tier + 1) as HouseExteriorTier] : null;

  if (!nextMeta || meta.nextAt === null) {
    return {
      tier,
      meta,
      nextMeta: null,
      progressPercent: 100,
      wishesToNext: 0,
    };
  }

  const span = Math.max(1, meta.nextAt - meta.minWishes);
  const gained = Math.min(span, Math.max(0, safeCount - meta.minWishes));
  const progressPercent = Math.round((gained / span) * 100);

  return {
    tier,
    meta,
    nextMeta,
    progressPercent,
    wishesToNext: Math.max(0, meta.nextAt - safeCount),
  };
}

// ============================================================================
// RESERVED LANDMARK FOOTPRINTS (Shared Single Source of Truth with Scenery)
// ============================================================================
export const FESTIVAL_SQUARE_CENTER = { x: 0, z: 6.4 } as const;
export const DINH_LANG_CENTER = { x: -16.7, z: -23.4 } as const;

// ============================================================================
// WIDE 2D MULTI-BLOCK TET TOWN LAYOUT (Around Central Market Square & Đình Làng)
// ============================================================================
const TOWN_COLUMNS_X = [
  -35.4, -28.6, -20.2, -13.2, -3.5, 3.5, 13.2, 20.2, 28.6, 35.4,
] as const;

const TOWN_ROWS_Z = [
  6.6,   // Row 0: Front Promenade flanking Central Festival Market Square (|x| > 10.5)
  -3.8,  // Row 1: Immediately behind Central Square
  -11.0, // Row 2: Back of first inner block
  -19.8, // Row 3: Across 1st East-West Lantern Avenue (z = -15.4); left inner block reserved for Đình Làng
  -27.0, // Row 4: Back of 2nd block; left inner block reserved for Đình Làng
  -35.8, // Row 5: Across 2nd East-West Lantern Avenue (z = -31.4)
  -43.0, // Row 6
  -51.8, // Row 7: Across 3rd East-West Lantern Avenue (z = -47.4)
  -59.0, // Row 8
  -67.8, // Row 9
  -75.0, // Row 10
  -83.8, // Row 11
  -91.0, // Row 12
  -99.8, // Row 13
  -107.0,// Row 14
  -115.8,// Row 15
  -123.0,// Row 16
  -131.8,// Row 17
  -139.0,// Row 18
  -147.8,// Row 19
] as const;

interface RawTownSlot {
  x: number;
  z: number;
  rotationY: number;
  priority: number;
}

function buildSortedTownSlots(): RawTownSlot[] {
  const slots: RawTownSlot[] = [];

  for (let r = 0; r < TOWN_ROWS_Z.length; r += 1) {
    const baseZ = TOWN_ROWS_Z[r];
    for (let c = 0; c < TOWN_COLUMNS_X.length; c += 1) {
      const baseX = TOWN_COLUMNS_X[c];

      // Reserve Central Festival Square (Chợ Tết & Nồi Bánh Chưng)
      if (r === 0 && Math.abs(baseX) < 10.5) {
        continue;
      }

      // Reserve Đình Làng + Cổng Tam Quan landmark block in upper-left block
      if ((r === 3 || r === 4) && baseX >= -21 && baseX <= -12) {
        continue;
      }

      const hash = ((r * 31 + c * 17 + 7) % 19) / 19 - 0.5;
      const hash2 = ((r * 13 + c * 29 + 3) % 17) / 17 - 0.5;
      const x = Number((baseX + hash * 0.34).toFixed(2));
      const z = Number((baseZ + hash2 * 0.38).toFixed(2));

      let rot = hash * 0.04;
      if (r === 0 && Math.abs(baseX) < 16) {
        rot = baseX < 0 ? 0.09 : -0.09;
      }

      const dx = x * 0.56;
      const dz = (z - 2.0) * 1.12;
      const priority = Math.hypot(dx, dz);

      slots.push({ x, z, rotationY: rot, priority });
    }
  }

  slots.sort((a, b) => a.priority - b.priority);
  return slots;
}

const PRECOMPUTED_TOWN_SLOTS: readonly RawTownSlot[] = buildSortedTownSlots();

export function computeStreetPlot(index: number): StreetPlotTransform {
  const slot =
    PRECOMPUTED_TOWN_SLOTS[index] ??
    ({
      x: ((index % 10) - 4.5) * 7.2,
      z: -156 - Math.floor(index / 10) * 7.8,
      rotationY: 0,
    } satisfies Omit<RawTownSlot, 'priority'>);

  return {
    index,
    side: slot.x < 0 ? 'left' : 'right',
    x: slot.x,
    z: slot.z,
    rotationY: slot.rotationY,
  };
}

export const DISTRICT_FILTERS: readonly {
  id: DistrictFilterId;
  shortLabel: string;
  badge: string;
}[] = [
  { id: 'all', shortLabel: 'Tất cả', badge: '🏮' },
  { id: 'dai-lo', shortLabel: 'Ấm cúng nhất', badge: '🔥' },
  { id: 'xom-moi', shortLabel: 'Nhà mới', badge: '🌱' },
  { id: 'cua-toi', shortLabel: 'Của tôi & Đã ghé', badge: '⭐' },
] as const;

export function filterNeighborhoodHouses(
  houses: readonly NeighborhoodHouseDTO[],
  district: DistrictFilterId,
  searchQuery: string
): NeighborhoodHouseDTO[] {
  const cleanedQuery = searchQuery.trim().toLowerCase();
  let list = [...houses];

  if (district === 'dai-lo') {
    list.sort((a, b) => b.wishCount - a.wishCount);
  } else if (district === 'xom-moi') {
    list = list
      .filter((h) => h.wishCount < 5)
      .sort((a, b) => a.wishCount - b.wishCount);
  } else if (district === 'cua-toi') {
    list = list
      .filter((h) => h.isOwnHouse || h.isVisitedFriend)
      .sort(
        (a, b) =>
          Number(b.isOwnHouse) - Number(a.isOwnHouse) ||
          b.wishCount - a.wishCount
      );
  }

  if (cleanedQuery) {
    list = list.filter(
      (h) =>
        h.title.toLowerCase().includes(cleanedQuery) ||
        h.ownerName.toLowerCase().includes(cleanedQuery)
    );
  }

  return list;
}

export function readVisitedHouseSlugs(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(VISITED_HOUSES_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((s): s is string => typeof s === 'string'));
  } catch {
    return new Set();
  }
}

export function recordVisitedHouseSlug(slug: string): void {
  if (typeof window === 'undefined' || !slug) return;
  try {
    const current = Array.from(readVisitedHouseSlugs());
    const deduped = [slug, ...current.filter((s) => s !== slug)].slice(0, 40);
    window.localStorage.setItem(
      VISITED_HOUSES_STORAGE_KEY,
      JSON.stringify(deduped)
    );
  } catch {
    // Ignore private-browsing storage quota errors
  }
}
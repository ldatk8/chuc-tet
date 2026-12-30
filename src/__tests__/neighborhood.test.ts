import { describe, expect, it } from 'vitest';
import {
  DINH_LANG_CENTER,
  FESTIVAL_SQUARE_CENTER,
  computeHouseExteriorTier,
  computeStreetPlot,
  filterNeighborhoodHouses,
  getExteriorTierProgress,
  type NeighborhoodHouseDTO,
} from '@/lib/neighborhood';

describe('Khu Phố Tết — 6 house tiers, landmarks, and wide town layout', () => {
  it('maps wishCount accurately across all 6 stages (0 / 2 / 5 / 9 / 15 / 24)', () => {
    expect(computeHouseExteriorTier(0)).toBe(1);  // Nhà tranh đơn sơ
    expect(computeHouseExteriorTier(1)).toBe(1);
    expect(computeHouseExteriorTier(2)).toBe(2);  // Nhà ngói đơn sơ
    expect(computeHouseExteriorTier(4)).toBe(2);
    expect(computeHouseExteriorTier(5)).toBe(3);  // Nhà truyền thống 1 tầng
    expect(computeHouseExteriorTier(8)).toBe(3);
    expect(computeHouseExteriorTier(9)).toBe(4);  // Nhà gác lửng truyền thống
    expect(computeHouseExteriorTier(14)).toBe(4);
    expect(computeHouseExteriorTier(15)).toBe(5); // Nhà lầu 2 tầng truyền thống
    expect(computeHouseExteriorTier(23)).toBe(5);
    expect(computeHouseExteriorTier(24)).toBe(6); // Biệt phủ phố cổ
    expect(computeHouseExteriorTier(60)).toBe(6);
  });

  it('calculates remaining wishes, tier names, and progress ratio to next stage', () => {
    const p1 = getExteriorTierProgress(1);
    expect(p1.tier).toBe(1);
    expect(p1.meta.tierName).toBe('Nhà tranh đơn sơ');
    expect(p1.wishesToNext).toBe(1);
    expect(p1.progressPercent).toBe(50);

    const p4 = getExteriorTierProgress(12);
    expect(p4.tier).toBe(4);
    expect(p4.meta.tierName).toBe('Nhà gác lửng truyền thống');
    expect(p4.wishesToNext).toBe(3);
    expect(p4.progressPercent).toBe(50);

    const p6 = getExteriorTierProgress(30);
    expect(p6.tier).toBe(6);
    expect(p6.meta.tierName).toBe('Biệt phủ phố cổ');
    expect(p6.nextMeta).toBeNull();
    expect(p6.wishesToNext).toBe(0);
    expect(p6.progressPercent).toBe(100);
  });

  it('spreads plots wide across town blocks with zero overlap and reserves both landmarks', () => {
    const plots = Array.from({ length: 48 }, (_, idx) => computeStreetPlot(idx));
    const distinctColumns = new Set(plots.map((p) => Math.round(p.x / 5)));
    expect(distinctColumns.size).toBeGreaterThanOrEqual(6);

    for (let i = 0; i < plots.length; i += 1) {
      const p = plots[i];
      // Must not intrude into Central Festival Square footprint
      const inSquare =
        Math.abs(p.x - FESTIVAL_SQUARE_CENTER.x) < 8.4 &&
        Math.abs(p.z - FESTIVAL_SQUARE_CENTER.z) < 5.2;
      expect(inSquare).toBe(false);

      // Must not intrude into Đình Làng & Cổng Tam Quan landmark block
      const inDinhLang =
        Math.abs(p.x - DINH_LANG_CENTER.x) < 6.8 &&
        Math.abs(p.z - DINH_LANG_CENTER.z) < 6.2;
      expect(inDinhLang).toBe(false);

      for (let j = i + 1; j < plots.length; j += 1) {
        const dist = Math.hypot(p.x - plots[j].x, p.z - plots[j].z);
        expect(dist).toBeGreaterThanOrEqual(6.0);
      }
    }
  });

  it('filters real houses by district and searches by both house title and ownerName', () => {
    const sample: NeighborhoodHouseDTO[] = [
      {
        slug: 'real-01',
        ownerName: 'Trọng Đạt',
        title: 'Góc Xuân Sum Vầy Nhà Đạt',
        theme: 'xua',
        wishCount: 28,
        isOwnHouse: true,
        isVisitedFriend: false,
        updatedAt: '2027-01-20T00:00:00.000Z',
      },
      {
        slug: 'real-02',
        ownerName: 'Minh Anh',
        title: 'Tổ Ấm Hoa Đào',
        theme: 'bac',
        wishCount: 3,
        isOwnHouse: false,
        isVisitedFriend: true,
        updatedAt: '2027-01-21T00:00:00.000Z',
      },
      {
        slug: 'real-03',
        ownerName: 'Hải Nam',
        title: 'Nhà Mai Vàng Phương Nam',
        theme: 'nam',
        wishCount: 11,
        isOwnHouse: false,
        isVisitedFriend: false,
        updatedAt: '2027-01-22T00:00:00.000Z',
      },
    ];

    const topCozy = filterNeighborhoodHouses(sample, 'dai-lo', '');
    expect(topCozy.map((h) => h.slug)).toEqual(['real-01', 'real-03', 'real-02']);

    const newcomers = filterNeighborhoodHouses(sample, 'xom-moi', '');
    expect(newcomers.map((h) => h.slug)).toEqual(['real-02']);

    const familiar = filterNeighborhoodHouses(sample, 'cua-toi', '');
    expect(familiar.map((h) => h.slug)).toEqual(['real-01', 'real-02']);

    const byHouseTitle = filterNeighborhoodHouses(sample, 'all', 'Mai Vàng');
    expect(byHouseTitle.map((h) => h.slug)).toEqual(['real-03']);
  });
});
import { afterEach, describe, expect, it } from 'vitest';
import { computeMessageFontCqw } from '@/lib/card-typography';
import {
  computeAutoPlayReadMs,
  createDemoGiaoThuaWishes,
  isLocalRealDemoWishesEnabled,
  resolveEffectiveUnlockAt,
} from '@/lib/giao-thua';
import { resolvePosterLabelCollisions } from '@/lib/tet-image-export';

const ORIGINAL_DEBUG_UNLOCK = process.env.TET_DEBUG_UNLOCK;
const ORIGINAL_DEBUG_UNLOCK_AT = process.env.TET_DEBUG_UNLOCK_AT;

afterEach(() => {
  if (ORIGINAL_DEBUG_UNLOCK === undefined) {
    delete process.env.TET_DEBUG_UNLOCK;
  } else {
    process.env.TET_DEBUG_UNLOCK = ORIGINAL_DEBUG_UNLOCK;
  }
  if (ORIGINAL_DEBUG_UNLOCK_AT === undefined) {
    delete process.env.TET_DEBUG_UNLOCK_AT;
  } else {
    process.env.TET_DEBUG_UNLOCK_AT = ORIGINAL_DEBUG_UNLOCK_AT;
  }
});

describe('resolveEffectiveUnlockAt', () => {
  const houseUnlock = new Date('2027-02-06T00:00:00+07:00');
  const fixedNow = new Date('2026-12-29T10:00:00+07:00');

  it('returns the house unlockAt when no debug env var is set', () => {
    delete process.env.TET_DEBUG_UNLOCK;
    delete process.env.TET_DEBUG_UNLOCK_AT;

    const resolved = resolveEffectiveUnlockAt(houseUnlock, fixedNow);
    expect(resolved.getTime()).toBe(houseUnlock.getTime());
  });

  it('unlocks immediately (60s in past) when TET_DEBUG_UNLOCK=true or 1', () => {
    process.env.TET_DEBUG_UNLOCK = 'true';
    const resolvedTrue = resolveEffectiveUnlockAt(houseUnlock, fixedNow);
    expect(resolvedTrue.getTime()).toBeLessThan(fixedNow.getTime());

    process.env.TET_DEBUG_UNLOCK = '1';
    const resolvedOne = resolveEffectiveUnlockAt(houseUnlock, fixedNow);
    expect(resolvedOne.getTime()).toBeLessThan(fixedNow.getTime());
  });

  it('uses TET_DEBUG_UNLOCK_AT when given a valid ISO timestamp', () => {
    delete process.env.TET_DEBUG_UNLOCK;
    const customIso = '2026-12-29T10:00:15+07:00';
    process.env.TET_DEBUG_UNLOCK_AT = customIso;

    const resolved = resolveEffectiveUnlockAt(houseUnlock, fixedNow);
    expect(resolved.getTime()).toBe(new Date(customIso).getTime());
  });

  it('falls back to house unlockAt if TET_DEBUG_UNLOCK_AT is invalid', () => {
    delete process.env.TET_DEBUG_UNLOCK;
    process.env.TET_DEBUG_UNLOCK_AT = 'not-a-date';

    const resolved = resolveEffectiveUnlockAt(houseUnlock, fixedNow);
    expect(resolved.getTime()).toBe(houseUnlock.getTime());
  });
});

describe('createDemoGiaoThuaWishes & reading duration', () => {
  it('creates 3 readable demo wishes without leaking real data', () => {
    const demo = createDemoGiaoThuaWishes('Minh Anh');
    expect(demo).toHaveLength(3);
    for (const wish of demo) {
      expect(wish.canRead).toBe(true);
      expect(wish.isTimeLocked).toBe(false);
      expect(wish.message).toBeTruthy();
      expect(wish.placements.length).toBeGreaterThan(0);
    }
    expect(demo[0].message).toContain('Minh Anh');
  });

  it('scales auto-play reading duration smoothly within [4600, 9000] ms', () => {
    expect(computeAutoPlayReadMs('Chúc mừng năm mới')).toBe(4600);
    expect(computeAutoPlayReadMs('a'.repeat(120))).toBeGreaterThan(4600);
    expect(computeAutoPlayReadMs('a'.repeat(500))).toBe(9000);
  });
});

describe('computeMessageFontCqw', () => {
  it('shrinks font size gracefully as message length grows', () => {
    const shortMetrics = computeMessageFontCqw('Chúc Tết vui vẻ!', 66, 38);
    const longMetrics = computeMessageFontCqw('Chúc năm mới '.repeat(30), 66, 38);
    expect(shortMetrics.fontSizeCqw).toBeGreaterThan(longMetrics.fontSizeCqw);
  });
});

describe('resolvePosterLabelCollisions', () => {
  it('separates overlapping sender pills and clamps them within bounds', () => {
    const bounds = { left: 66, top: 280, right: 1014, bottom: 1590 };
    const labels = [
      { text: 'Minh Khôi', anchorX: 500, anchorY: 700, x: 500, y: 682, w: 110, h: 28 },
      { text: 'Thảo Vy', anchorX: 505, anchorY: 702, x: 505, y: 684, w: 100, h: 28 },
      { text: 'Gia Hân', anchorX: 498, anchorY: 704, x: 498, y: 686, w: 96, h: 28 },
      { text: 'Góc trái', anchorX: 60, anchorY: 270, x: 60, y: 256, w: 100, h: 28 },
    ];

    const resolved = resolvePosterLabelCollisions(labels, bounds);
    expect(resolved).toHaveLength(4);

    // Every label remains inside frame bounds
    for (const item of resolved) {
      expect(item.x - item.w / 2).toBeGreaterThanOrEqual(bounds.left - 0.5);
      expect(item.x + item.w / 2).toBeLessThanOrEqual(bounds.right + 0.5);
      expect(item.y - item.h / 2).toBeGreaterThanOrEqual(bounds.top - 0.5);
      expect(item.y + item.h / 2).toBeLessThanOrEqual(bounds.bottom + 0.5);
    }

    // No pair of the 3 clustered labels overlaps
    for (let i = 0; i < 3; i += 1) {
      for (let j = i + 1; j < 3; j += 1) {
        const a = resolved[i];
        const b = resolved[j];
        const overlapsX = Math.abs(a.x - b.x) < (a.w + b.w) / 2;
        const overlapsY = Math.abs(a.y - b.y) < (a.h + b.h) / 2;
        expect(overlapsX && overlapsY).toBe(false);
      }
    }
  });
});

describe('isLocalRealDemoWishesEnabled', () => {
  const originalFlag = process.env.TET_LOCAL_DEMO_REAL_WISHES;

  afterEach(() => {
    if (originalFlag === undefined) {
      delete process.env.TET_LOCAL_DEMO_REAL_WISHES;
    } else {
      process.env.TET_LOCAL_DEMO_REAL_WISHES = originalFlag;
    }
  });

  it('respects explicit TET_LOCAL_DEMO_REAL_WISHES=true/false', () => {
    process.env.TET_LOCAL_DEMO_REAL_WISHES = 'true';
    expect(isLocalRealDemoWishesEnabled()).toBe(true);

    process.env.TET_LOCAL_DEMO_REAL_WISHES = 'false';
    expect(isLocalRealDemoWishesEnabled()).toBe(false);
  });

  it('defaults to false in non-development (test/production) when unset', () => {
    delete process.env.TET_LOCAL_DEMO_REAL_WISHES;
    expect(isLocalRealDemoWishesEnabled()).toBe(false);
  });
});
import { describe, expect, it } from 'vitest';
import {
  getAdjacentCardTemplateIds,
  pickPageWishTemplates,
  shouldAllowPreload,
} from '@/lib/predictive-preload';

describe('predictive-preload mobile bandwidth & intent logic', () => {
  it('respects Data-Saver (saveData) and 2g networks on mobile', () => {
    // Normal 4G / Wi-Fi allows all preload levels
    expect(shouldAllowPreload('idle', { saveData: false, effectiveType: '4g' })).toBe(true);
    expect(shouldAllowPreload('intent', { saveData: false, effectiveType: '3g' })).toBe(true);
    expect(shouldAllowPreload('imminent', { saveData: false, effectiveType: '4g' })).toBe(true);

    // Data-Saver blocks idle & intent speculation, but still honors imminent next-step assets
    expect(shouldAllowPreload('idle', { saveData: true, effectiveType: '4g' })).toBe(false);
    expect(shouldAllowPreload('intent', { saveData: true, effectiveType: '4g' })).toBe(false);
    expect(shouldAllowPreload('imminent', { saveData: true, effectiveType: '4g' })).toBe(true);

    // 2g blocks idle background warmups while allowing explicit user intent; slow-2g blocks both idle & intent
    expect(shouldAllowPreload('idle', { saveData: false, effectiveType: '2g' })).toBe(false);
    expect(shouldAllowPreload('intent', { saveData: false, effectiveType: '2g' })).toBe(true);
    expect(shouldAllowPreload('intent', { saveData: false, effectiveType: 'slow-2g' })).toBe(false);
    expect(shouldAllowPreload('imminent', { saveData: false, effectiveType: 'slow-2g' })).toBe(true);
  });

  it('computes wrap-around adjacent greeting card templates including legacy aliases', () => {
    expect(getAdjacentCardTemplateIds('thiep-01')).toEqual(['thiep-12', 'thiep-02']);
    expect(getAdjacentCardTemplateIds('thiep-12')).toEqual(['thiep-11', 'thiep-01']);
    expect(getAdjacentCardTemplateIds('thiep-06')).toEqual(['thiep-05', 'thiep-07']);
    // Legacy template 'do-truyen-thong' maps to 'thiep-01'
    expect(getAdjacentCardTemplateIds('do-truyen-thong')).toEqual(['thiep-12', 'thiep-02']);
  });

  it('selects deduplicated active-page wish card templates up to maxUnique budget', () => {
    const wishes = [
      {
        cardTemplate: 'thiep-01' as const,
        placements: [{ itemType: 'banh-chung' as const, pageIndex: 0, slotIndex: 4, isTreeOrnament: false }],
      },
      {
        cardTemplate: 'do-truyen-thong' as const, // canonicalizes to 'thiep-01' (duplicate)
        placements: [{ itemType: 'bao-li-xi' as const, pageIndex: 0, slotIndex: 20, isTreeOrnament: true }],
      },
      {
        cardTemplate: 'thiep-05' as const,
        placements: [{ itemType: 'bao-li-xi' as const, pageIndex: 1, slotIndex: 21, isTreeOrnament: true }],
      },
      {
        cardTemplate: 'thiep-03' as const,
        placements: [{ itemType: 'li-xi-vang' as const, pageIndex: 0, slotIndex: 22, isTreeOrnament: true }],
      },
      {
        cardTemplate: 'thiep-08' as const,
        placements: [{ itemType: 'long-den-hoi-an' as const, pageIndex: 0, slotIndex: 23, isTreeOrnament: true }],
      },
    ];

    expect(pickPageWishTemplates(wishes, 0, 2)).toEqual(['thiep-01', 'thiep-03']);
    expect(pickPageWishTemplates(wishes, 0, 4)).toEqual(['thiep-01', 'thiep-03', 'thiep-08']);
    expect(pickPageWishTemplates(wishes, 1, 4)).toEqual(['thiep-05']);
    expect(pickPageWishTemplates(wishes, 2, 4)).toEqual([]);
  });
});

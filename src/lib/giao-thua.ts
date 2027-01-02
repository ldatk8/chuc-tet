import { getCardTemplateMeta, type CardTemplateId } from '@/lib/card-templates';
import type { PublicWishDTO } from '@/types/house';

/**
 * Server-side debug unlock resolver so the developer can test the real
 * Giao thừa experience and image exports with real DB wishes before 06/02/2027.
 *
 * Supported env vars (server-only, never exposed to client):
 * - `TET_DEBUG_UNLOCK=true` (or `1`): unlocks immediately (sets effective unlockAt 60s in the past).
 * - `TET_DEBUG_UNLOCK_AT=<ISO-8601>`: overrides unlock timestamp (useful to test the live 10s countdown).
 */
/**
 * Enables previewing real DB wishes inside the Owner's "Xem thử Giao thừa"
 * mode on local development (or when `TET_LOCAL_DEMO_REAL_WISHES=true` is set).
 * Always false in production unless explicitly opted-in via server env.
 */
export function isLocalRealDemoWishesEnabled(): boolean {
  const explicit = process.env.TET_LOCAL_DEMO_REAL_WISHES?.trim().toLowerCase();
  if (explicit === 'true' || explicit === '1') {
    return true;
  }
  if (explicit === 'false' || explicit === '0') {
    return false;
  }
  return process.env.NODE_ENV === 'development';
}
export function resolveEffectiveUnlockAt(
  houseUnlockAt: Date | string,
  now: Date = new Date()
): Date {
  const debugUnlockRaw = process.env.TET_DEBUG_UNLOCK?.trim().toLowerCase();
  if (debugUnlockRaw === 'true' || debugUnlockRaw === '1') {
    return new Date(now.getTime() - 60_000);
  }

  const customIso = process.env.TET_DEBUG_UNLOCK_AT?.trim();
  if (customIso) {
    const parsed = new Date(customIso);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  return houseUnlockAt instanceof Date
    ? new Date(houseUnlockAt.getTime())
    : new Date(houseUnlockAt);
}

/**
 * Sample demo wishes used strictly in "Xem thử Giao thừa" (Pre-midnight preview mode).
 * Keeps real locked wishes 100% secret on the server while letting the owner experience
 * the full fireworks, envelope unwrap ritual, and 9:16 card/poster exports anytime.
 */
export function createDemoGiaoThuaWishes(ownerName: string): PublicWishDTO[] {
  const safeOwner = ownerName.trim() || 'gia chủ';
  const baseIso = '2027-02-05T23:55:00+07:00';

  return [
    {
      id: 'demo-wish-1',
      senderName: 'Minh Khôi (Mẫu)',
      placements: [
        {
          itemType: 'banh-chung',
          pageIndex: 0,
          slotIndex: 5,
          isTreeOrnament: false,
        },
      ],
      cardTemplate: 'thiep-01',
      isPublic: true,
      createdAt: baseIso,
      isTimeLocked: false,
      canRead: true,
      message: `Chúc ${safeOwner} và cả nhà năm mới Đinh Mùi 2027 luôn bình an, mạnh khỏe, vạn sự hanh thông và mỗi ngày đều rộn ràng tiếng cười sum vầy!`,
    },
    {
      id: 'demo-wish-2',
      senderName: 'Thảo Vy (Mẫu)',
      placements: [
        {
          itemType: 'bao-li-xi',
          pageIndex: 0,
          slotIndex: 20,
          isTreeOrnament: true,
        },
      ],
      cardTemplate: 'thiep-10',
      isPublic: true,
      createdAt: baseIso,
      isTimeLocked: false,
      canRead: true,
      message:
        'Pháo hoa Giao thừa rực sáng! Chúc năm 2027 công việc thăng hoa, tiền vào như nước, ít deadline và gặp thật nhiều điều dịu dàng bất ngờ nhé!',
    },
    {
      id: 'demo-wish-3',
      senderName: 'Gia đình nhỏ (Mẫu)',
      placements: [
        {
          itemType: 'mam-ngu-qua-bac',
          pageIndex: 0,
          slotIndex: 12,
          isTreeOrnament: false,
        },
      ],
      cardTemplate: 'thiep-05',
      isPublic: true,
      createdAt: baseIso,
      isTimeLocked: false,
      canRead: true,
      message:
        'Xuân về chúc gia đình đủ đầy: sức khỏe đủ dư, tiền tài đủ tiêu, niềm vui đủ lớn. Mong năm mới luôn giữ trọn ấm áp bên nhau!',
    },
  ];
}

const preloadedImageUrls = new Set<string>();
const imageLoadPromises = new Map<string, Promise<HTMLImageElement>>();

/**
 * Loads and decodes a same-origin image once and caches the promise so
 * card reveals and Canvas PNG exports never stall or re-download at 00:00.
 */
export function loadCachedImage(src: string): Promise<HTMLImageElement> {
  const existing = imageLoadPromises.get(src);
  if (existing) {
    return existing;
  }

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    if (typeof Image === 'undefined') {
      reject(new Error('Image API unavailable'));
      return;
    }

    const img = new Image();
    img.decoding = 'async';
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      preloadedImageUrls.add(src);
      if (typeof img.decode === 'function') {
        img
          .decode()
          .then(() => resolve(img))
          .catch(() => resolve(img));
      } else {
        resolve(img);
      }
    };

    img.onerror = () => {
      imageLoadPromises.delete(src);
      reject(new Error(`Không thể tải ảnh: ${src}`));
    };

    img.src = src;
  });

  imageLoadPromises.set(src, promise);
  return promise;
}

/**
 * Warms browser cache for all unique card artwork templates referenced by wishes,
 * plus web fonts, before midnight hits so zero asset waterfall occurs at 00:00.
 */
export function preloadGiaoThuaAssets(
  templateIds: readonly CardTemplateId[]
): void {
  if (typeof window === 'undefined') {
    return;
  }

  const uniqueSrcs = new Set<string>();
  for (const id of templateIds) {
    const src = getCardTemplateMeta(id).imageSrc;
    if (!preloadedImageUrls.has(src)) {
      uniqueSrcs.add(src);
    }
  }

  for (const src of uniqueSrcs) {
    void loadCachedImage(src).catch(() => {
      // Non-fatal preload failure; retried on demand.
    });
  }

  if (document.fonts?.ready) {
    void document.fonts.ready.catch(() => {});
  }
}

/**
 * Computes comfortable auto-play reading duration (ms) for a wish based on text length.
 */
export function computeAutoPlayReadMs(message: string | null): number {
  const len = (message ?? '').trim().length;
  return Math.min(9000, Math.max(4600, 3800 + len * 22));
}
import { getImageProps } from 'next/image';
import {
  CARD_TEMPLATES,
  NEW_CARD_TEMPLATE_IDS,
  getCardTemplateMeta,
  type CardTemplateId,
  type NewCardTemplateId,
} from '@/lib/card-templates';
import type { HouseTheme, PublicWishDTO } from '@/types/house';

export type PreloadIntent = 'idle' | 'intent' | 'imminent';

export interface NetworkConnectionLike {
  saveData?: boolean;
  effectiveType?: string;
}

interface SchedulerLike {
  postTask?: (
    callback: () => void,
    options?: { priority?: 'user-blocking' | 'user-visible' | 'background'; delay?: number }
  ) => Promise<unknown>;
}

/** Shared Next.js <Image sizes> constants to guarantee 100% browser cache-key parity */
export const SEND_CARD_PREVIEW_SIZES = '(max-width: 640px) 72vw, 300px';
export const SEND_CARD_ZOOM_SIZES = '(max-width: 640px) 92vw, 400px';
export const SEND_CARD_THUMB_SIZES = '64px';
export const READ_CARD_SIZES = '(max-width: 640px) 86vw, 360px';

export function getBrowserConnection(): NetworkConnectionLike | null {
  if (typeof navigator === 'undefined') {
    return null;
  }
  const nav = navigator as Navigator & {
    connection?: NetworkConnectionLike;
    mozConnection?: NetworkConnectionLike;
    webkitConnection?: NetworkConnectionLike;
  };
  return nav.connection ?? nav.mozConnection ?? nav.webkitConnection ?? null;
}

/**
 * Mobile-first bandwidth gate:
 * - 'imminent': user already committed or is 1 tap away -> always preload
 * - 'intent': user focused/hovered/touched a trigger -> skip only on Data-Saver or slow-2g
 * - 'idle': background speculation -> skip on Data-Saver, slow-2g, or 2g
 */
export function shouldAllowPreload(
  intent: PreloadIntent,
  conn: NetworkConnectionLike | null = getBrowserConnection()
): boolean {
  if (intent === 'imminent') {
    return true;
  }
  if (!conn) {
    return true;
  }
  if (conn.saveData) {
    return false;
  }
  const effective = conn.effectiveType?.toLowerCase();
  if (effective === 'slow-2g') {
    return false;
  }
  if (intent === 'idle' && effective === '2g') {
    return false;
  }
  return true;
}

/**
 * Schedules non-blocking work using Prioritized Task Scheduling API ('background')
 * with graceful fallback to requestIdleCallback and setTimeout (iOS Safari).
 */
export function scheduleBackgroundTask(
  task: () => void,
  delayMs = 0
): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  let cancelled = false;
  let idleId: number | undefined;

  const run = () => {
    if (cancelled) return;
    const win = window as Window & { scheduler?: SchedulerLike };
    if (typeof win.scheduler?.postTask === 'function') {
      void win.scheduler
        .postTask(
          () => {
            if (!cancelled) task();
          },
          { priority: 'background' }
        )
        .catch(() => {});
      return;
    }
    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(
        () => {
          if (!cancelled) task();
        },
        { timeout: 1200 }
      );
      return;
    }
    task();
  };

  const timerId = window.setTimeout(run, Math.max(0, delayMs));

  return () => {
    cancelled = true;
    window.clearTimeout(timerId);
    if (idleId !== undefined && typeof window.cancelIdleCallback === 'function') {
      window.cancelIdleCallback(idleId);
    }
  };
}

/**
 * Executes an array of micro-tasks across separate idle turns so main-thread
 * frame budget and mobile touch INP remain < 16ms.
 */
export function scheduleChunkedTasks(
  tasks: ReadonlyArray<() => void>,
  gapMs = 16
): () => void {
  if (typeof window === 'undefined' || tasks.length === 0) {
    return () => {};
  }

  let index = 0;
  let cancelled = false;
  let cancelCurrent: (() => void) | null = null;

  const step = () => {
    if (cancelled || index >= tasks.length) {
      return;
    }
    const fn = tasks[index];
    index += 1;
    try {
      fn();
    } catch {
      // Speculative warmup errors must never surface to users.
    }
    if (!cancelled && index < tasks.length) {
      cancelCurrent = scheduleBackgroundTask(step, gapMs);
    }
  };

  cancelCurrent = scheduleBackgroundTask(step, 0);

  return () => {
    cancelled = true;
    cancelCurrent?.();
  };
}

// ============================================================================
// DEDUPLICATED DYNAMIC CHUNK PRELOADERS
// ============================================================================
let livingRoomCanvasPromise: Promise<unknown> | null = null;
let livingRoomCanvasLoaded = false;

const modalPreloadCache = new Map<string, Promise<unknown>>();
const themeWarmStarted = new Set<HouseTheme>();

function preloadOnce(key: string, loader: () => Promise<unknown>): void {
  if (typeof window === 'undefined' || modalPreloadCache.has(key)) {
    return;
  }
  const p = loader().catch(() => {
    modalPreloadCache.delete(key);
  });
  modalPreloadCache.set(key, p);
}

export function isLivingRoomCanvasReady(): boolean {
  return livingRoomCanvasLoaded;
}

export function preloadLivingRoomCanvas(
  intent: PreloadIntent = 'intent'
): Promise<unknown> | null {
  if (typeof window === 'undefined') {
    return null;
  }
  if (livingRoomCanvasPromise) {
    return livingRoomCanvasPromise;
  }
  if (!shouldAllowPreload(intent)) {
    return null;
  }
  livingRoomCanvasPromise = import('@/components/room3d/LivingRoomCanvas')
    .then((mod) => {
      livingRoomCanvasLoaded = true;
      return mod;
    })
    .catch(() => {
      livingRoomCanvasPromise = null;
    });
  return livingRoomCanvasPromise;
}

/**
 * Loads the 3D chunk and pre-generates procedural PBR Canvas textures & sculpted
 * Lathe/Extrude geometries for `theme` across idle slices before the user enters the room.
 */
export function warmRoomAssetsForTheme(
  theme: HouseTheme,
  intent: PreloadIntent = 'intent'
): void {
  if (typeof window === 'undefined' || !shouldAllowPreload(intent)) {
    return;
  }
  void preloadLivingRoomCanvas(intent);

  if (themeWarmStarted.has(theme)) {
    return;
  }
  themeWarmStarted.add(theme);

  void import('@/components/room3d/RoomStructure')
    .then((mod) => {
      if (mod.isRoomThemeWarmed(theme)) {
        return;
      }
      const tasks = mod.getRoomThemeWarmupTasks(theme);
      scheduleChunkedTasks(tasks, intent === 'imminent' ? 4 : 18);
    })
    .catch(() => {
      themeWarmStarted.delete(theme);
    });
}

export function preloadOwnerSecretModal(intent: PreloadIntent = 'intent'): void {
  if (!shouldAllowPreload(intent)) return;
  preloadOnce('OwnerSecretModal', () => import('@/components/house/OwnerSecretModal'));
}

export function preloadOwnerLoginModal(intent: PreloadIntent = 'intent'): void {
  if (!shouldAllowPreload(intent)) return;
  preloadOnce('OwnerLoginModal', () => import('@/components/house/OwnerLoginModal'));
}

export function preloadOwnerSettingsModal(intent: PreloadIntent = 'intent'): void {
  if (!shouldAllowPreload(intent)) return;
  preloadOnce('OwnerSettingsModal', () => import('@/components/house/OwnerSettingsModal'));
}

export function preloadSendWishModal(intent: PreloadIntent = 'intent'): void {
  if (!shouldAllowPreload(intent)) return;
  preloadOnce('SendWishModal', () => import('@/components/house/SendWishModal'));
}

export function preloadReadWishModal(intent: PreloadIntent = 'intent'): void {
  if (!shouldAllowPreload(intent)) return;
  preloadOnce('ReadWishModal', () => import('@/components/house/ReadWishModal'));
}

export function preloadLuckyEnvelopeModal(intent: PreloadIntent = 'intent'): void {
  if (!shouldAllowPreload(intent)) return;
  preloadOnce('LuckyEnvelopeModal', () => import('@/components/house/LuckyEnvelopeModal'));
}

export function preloadShareModal(intent: PreloadIntent = 'intent'): void {
  if (!shouldAllowPreload(intent)) return;
  preloadOnce('ShareModal', () => import('@/components/house/ShareModal'));
}

export function preloadGiaoThuaCinemaModal(intent: PreloadIntent = 'intent'): void {
  if (!shouldAllowPreload(intent)) return;
  preloadOnce(
    'GiaoThuaCinemaModal',
    () => import('@/components/house/GiaoThuaCinemaModal')
  );
}

// ============================================================================
// RESPONSIVE NEXT/IMAGE GREETING CARD PRELOADERS (EXACT CACHE-KEY PARITY)
// ============================================================================
const preloadedImageKeys = new Set<string>();
let thumbnailsWarmStarted = false;

export function getAdjacentCardTemplateIds(
  templateId: CardTemplateId
): [NewCardTemplateId, NewCardTemplateId] {
  const resolvedId = getCardTemplateMeta(templateId).id as NewCardTemplateId;
  const idx = Math.max(0, NEW_CARD_TEMPLATE_IDS.indexOf(resolvedId));
  const total = NEW_CARD_TEMPLATE_IDS.length;
  const prev = NEW_CARD_TEMPLATE_IDS[(idx - 1 + total) % total];
  const next = NEW_CARD_TEMPLATE_IDS[(idx + 1) % total];
  return [prev, next];
}

export function pickPageWishTemplates(
  wishes: ReadonlyArray<Pick<PublicWishDTO, 'cardTemplate' | 'placements'>>,
  pageIndex: number,
  maxUnique = 4
): CardTemplateId[] {
  const result: CardTemplateId[] = [];
  const seen = new Set<string>();

  for (const wish of wishes) {
    if (result.length >= maxUnique) {
      break;
    }
    const onPage = wish.placements.some((p) => p.pageIndex === pageIndex);
    if (!onPage) {
      continue;
    }
    const canonicalId = getCardTemplateMeta(wish.cardTemplate).id;
    if (!seen.has(canonicalId)) {
      seen.add(canonicalId);
      result.push(canonicalId);
    }
  }

  return result;
}

export function preloadCardTemplateImage(
  templateId: CardTemplateId,
  sizes: string = SEND_CARD_PREVIEW_SIZES,
  intent: PreloadIntent = 'intent'
): void {
  if (typeof window === 'undefined' || !shouldAllowPreload(intent)) {
    return;
  }

  const meta = getCardTemplateMeta(templateId);
  const cacheKey = `${meta.imageSrc}|${sizes}`;
  if (preloadedImageKeys.has(cacheKey)) {
    return;
  }
  preloadedImageKeys.add(cacheKey);

  try {
    const { props } = getImageProps({
      src: meta.imageSrc,
      alt: '',
      fill: true,
      sizes,
    });

    const img = new window.Image();
    img.decoding = 'async';
    if ('fetchPriority' in img) {
      (img as HTMLImageElement & { fetchPriority: string }).fetchPriority =
        intent === 'imminent' ? 'auto' : 'low';
    }
    // CRITICAL ORDER: assign sizes & srcset BEFORE src so browsers never fetch the 3840w fallback!
    if (props.sizes) {
      img.sizes = props.sizes;
    }
    if (props.srcSet) {
      img.srcset = props.srcSet;
    }
    img.src = props.src;
    if (typeof img.decode === 'function') {
      void img.decode().catch(() => {});
    }
  } catch {
    preloadedImageKeys.delete(cacheKey);
  }
}

export function preloadAdjacentCardTemplates(
  templateId: CardTemplateId,
  sizes: string = SEND_CARD_PREVIEW_SIZES,
  intent: PreloadIntent = 'intent'
): void {
  const [prevId, nextId] = getAdjacentCardTemplateIds(templateId);
  preloadCardTemplateImage(nextId, sizes, intent);
  preloadCardTemplateImage(prevId, sizes, intent);
}

export function preloadAllCardThumbnails(
  intent: PreloadIntent = 'idle'
): void {
  if (
    typeof window === 'undefined' ||
    thumbnailsWarmStarted ||
    !shouldAllowPreload(intent)
  ) {
    return;
  }
  thumbnailsWarmStarted = true;

  const tasks = CARD_TEMPLATES.map(
    (tpl) => () => preloadCardTemplateImage(tpl.id, SEND_CARD_THUMB_SIZES, intent)
  );
  scheduleChunkedTasks(tasks, 28);
}

export function preloadWishCardsForPage(
  wishes: ReadonlyArray<Pick<PublicWishDTO, 'cardTemplate' | 'placements'>>,
  pageIndex: number,
  intent: PreloadIntent = 'idle'
): void {
  if (typeof window === 'undefined' || !shouldAllowPreload(intent)) {
    return;
  }
  const templates = pickPageWishTemplates(wishes, pageIndex, 4);
  if (templates.length === 0) {
    return;
  }
  const tasks = templates.map(
    (tplId) => () => preloadCardTemplateImage(tplId, READ_CARD_SIZES, intent)
  );
  scheduleChunkedTasks(tasks, 24);
}

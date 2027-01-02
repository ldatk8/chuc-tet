import type { Metadata } from 'next';
import { getHousePath } from '@/lib/house-url';

export const SITE_NAME = 'Nhà Tết Sum Vầy';
export const DEFAULT_SOCIAL_TITLE = 'Vào chúc Tết ngay';
export const DEFAULT_SOCIAL_DESCRIPTION =
  'Ghé thăm phòng khách 3D Nhà Tết Sum Vầy, gửi lời chúc đầu xuân và nhận lì xì may mắn Xuân Đinh Mùi 2027.';
export const OG_IMAGE_PATH = '/preview-room-v2.jpg';
export const OG_IMAGE_WIDTH = 1344;
export const OG_IMAGE_HEIGHT = 756;

function normalizeMetadataOrigin(raw: string): string {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function resolveSiteOrigin(): URL {
  const candidates = [
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
    'http://localhost:3000',
  ];

  for (const raw of candidates) {
    if (!raw?.trim()) continue;
    try {
      return new URL(normalizeMetadataOrigin(raw));
    } catch {
      continue;
    }
  }

  return new URL('http://localhost:3000');
}

export function buildAbsoluteUrl(path: string): string {
  return new URL(path, resolveSiteOrigin()).toString();
}

export function buildOpenGraphImage(alt: string) {
  const url = buildAbsoluteUrl(OG_IMAGE_PATH);
  return {
    url,
    ...(url.startsWith('https://') ? { secureUrl: url } : {}),
    width: OG_IMAGE_WIDTH,
    height: OG_IMAGE_HEIGHT,
    alt,
    type: 'image/jpeg',
  };
}

export function buildHouseMetadata(options: {
  houseId?: string;
  requestedSlug?: string | null;
  ownerName?: string | null;
}): Metadata {
  const cleanOwner = options.ownerName?.trim() || null;
  const title = cleanOwner
    ? `Vào chúc Tết cho ${cleanOwner} ngay`
    : DEFAULT_SOCIAL_TITLE;
  const description = cleanOwner
    ? `Ghé thăm phòng khách 3D Nhà Tết của ${cleanOwner}, gửi lời chúc đầu xuân và nhận lì xì may mắn Xuân Đinh Mùi 2027.`
    : DEFAULT_SOCIAL_DESCRIPTION;

  const image = buildOpenGraphImage(title);

  let canonicalUrl: string | undefined;
  if (options.houseId) {
    const cleanRequestedSlug = options.requestedSlug?.trim();
    const canonicalPath = cleanOwner
      ? getHousePath(options.houseId, cleanOwner)
      : cleanRequestedSlug
        ? `/nha/${encodeURIComponent(cleanRequestedSlug)}/${encodeURIComponent(options.houseId)}`
        : getHousePath(options.houseId, null);
    canonicalUrl = buildAbsoluteUrl(canonicalPath);
  }

  return {
    title,
    description,
    ...(canonicalUrl ? { alternates: { canonical: canonicalUrl } } : {}),
    openGraph: {
      title,
      description,
      ...(canonicalUrl ? { url: canonicalUrl } : {}),
      siteName: SITE_NAME,
      locale: 'vi_VN',
      type: 'website',
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image.url],
    },
  };
}

function isNextInternalControlFlowError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const digest = (error as { digest?: unknown }).digest;
  if (typeof digest === 'string') {
    if (
      digest === 'HANGING_PROMISE_REJECTION' ||
      digest === 'NEXT_PRERENDER_INTERRUPTED' ||
      digest === 'DYNAMIC_SERVER_USAGE' ||
      digest === 'BAILOUT_TO_CLIENT_SIDE_RENDERING' ||
      digest.startsWith('NEXT_REDIRECT;') ||
      digest.startsWith('NEXT_HTTP_ERROR_FALLBACK;')
    ) {
      return true;
    }
  }
  if ('cause' in error && (error as { cause?: unknown }).cause !== error) {
    return isNextInternalControlFlowError((error as { cause?: unknown }).cause);
  }
  return false;
}

export async function withMetadataTimeout<T>(
  promise: Promise<T>,
  timeoutMs = 2500
): Promise<T | null> {
  // Prevent late unhandledRejection if timeout resolves first and promise rejects later.
  promise.catch(() => {});

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race<T | null>([
      promise,
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), timeoutMs);
      }),
    ]);
  } catch (error) {
    if (isNextInternalControlFlowError(error)) {
      throw error;
    }
    return null;
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

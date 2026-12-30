export const HOUSE_SLUG_REGEX = /^[A-Za-z0-9_-]{6,24}$/;

const DEFAULT_OWNER_SLUG = 'gia-chu';
const MAX_OWNER_SLUG_LENGTH = 40;

/**
 * Converts a Vietnamese owner name into a clean, URL-safe path segment.
 * Example: "L Đạt" -> "l-dat", "Nguyễn Văn An" -> "nguyen-van-an".
 */
export function slugifyOwnerName(ownerName?: string | null): string {
  const raw = (ownerName ?? '').trim();
  if (!raw) {
    return DEFAULT_OWNER_SLUG;
  }

  const ascii = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();

  const slug = ascii
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_OWNER_SLUG_LENGTH)
    .replace(/-+$/g, '');

  return slug || DEFAULT_OWNER_SLUG;
}

/**
 * Builds the canonical app path for a house: `/nha/{owner-slug}/{id}`.
 */
export function getHousePath(slug: string, ownerName?: string | null): string {
  const ownerSegment = slugifyOwnerName(ownerName);
  return `/nha/${ownerSegment}/${encodeURIComponent(slug)}`;
}

/**
 * Builds the full canonical share URL for a house: `{origin}/nha/{owner-slug}/{id}`.
 */
export function getHouseUrl(
  origin: string,
  slug: string,
  ownerName?: string | null
): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return `${cleanOrigin}${getHousePath(slug, ownerName)}`;
}

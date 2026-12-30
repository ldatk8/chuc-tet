import { cacheLife, cacheTag, revalidateTag } from 'next/cache';
import { connectDB } from '@/lib/db';
import { House } from '@/models/House';
import { Wish } from '@/models/Wish';
import type { TetItemId } from '@/lib/tet-items';
import type { CardTemplate, HouseTheme, WishPlacementDTO } from '@/types/house';

export interface CachedHouseRecord {
  id: string;
  slug: string;
  ownerName: string;
  title: string;
  theme: HouseTheme;
  ownerGoogleSub: string | null;
  ownerCodeVersion: number;
  lockUntilGiaoThua: boolean;
  unlockAt: string;
  isAcceptingWishes: boolean;
  wishCount: number;
  createdAt: string;
}

export interface CachedWishRecord {
  id: string;
  senderName: string;
  isAnonymous: boolean;
  placements: WishPlacementDTO[];
  cardTemplate: CardTemplate;
  message: string;
  isPublic: boolean;
  createdAt: string;
}

export interface CachedHouseSnapshot {
  house: CachedHouseRecord;
  wishes: CachedWishRecord[];
}

export function getHouseCacheTag(slug: string): string {
  return `house-${slug}`;
}

/**
 * Server-only cached snapshot using Next.js 16 `'use cache'`.
 * Collapses concurrent 00:00 Giao thừa reads into ~1 MongoDB query per cache window.
 *
 * SECURITY: Never return this snapshot directly to clients.
 * Always pass records through `checkIsHouseOwner` + `serializeHouseForViewer`
 * + `serializeWishForViewer` (Zero-Leak DAL) on every request.
 */
export async function getCachedHouseSnapshot(
  slug: string
): Promise<CachedHouseSnapshot | null> {
  'use cache';
  cacheTag(getHouseCacheTag(slug));
  cacheLife({ stale: 15, revalidate: 20, expire: 300 });

  await connectDB();

  const house = await House.findOne({ slug }).lean();
  if (!house) {
    return null;
  }

  const wishes = await Wish.find({ houseId: house._id })
    .sort({ createdAt: 1 })
    .lean();

  const ownerCodeVersion =
    typeof house.ownerCodeVersion === 'number' &&
    Number.isInteger(house.ownerCodeVersion) &&
    house.ownerCodeVersion >= 1
      ? house.ownerCodeVersion
      : 1;

  return {
    house: {
      id: house._id.toString(),
      slug: house.slug,
      ownerName: house.ownerName,
      title: house.title,
      theme: house.theme as HouseTheme,
      ownerGoogleSub: house.ownerGoogleSub ?? null,
      ownerCodeVersion,
      lockUntilGiaoThua: true,
      unlockAt: new Date(house.unlockAt).toISOString(),
      isAcceptingWishes: house.isAcceptingWishes,
      wishCount: house.wishCount,
      createdAt: new Date(house.createdAt).toISOString(),
    },
    wishes: wishes.map((wish) => ({
      id: wish._id.toString(),
      senderName: wish.senderName,
      isAnonymous: wish.isAnonymous,
      placements: wish.placements.map((placement) => ({
        itemType: placement.itemType as TetItemId,
        pageIndex: placement.pageIndex,
        slotIndex: placement.slotIndex,
        isTreeOrnament: placement.isTreeOrnament,
      })),
      cardTemplate: wish.cardTemplate as CardTemplate,
      message: wish.message,
      isPublic: wish.isPublic,
      createdAt: new Date(wish.createdAt).toISOString(),
    })),
  };
}

/**
 * Stale-while-revalidate invalidation: concurrent guests keep receiving the
 * warm cached snapshot while a single background refresh updates it.
 */
export function invalidateHouseCache(slug: string): void {
  revalidateTag(getHouseCacheTag(slug), 'max');
  revalidateTag(NEIGHBORHOOD_CACHE_TAG, 'max');
}

export const NEIGHBORHOOD_CACHE_TAG = 'neighborhood-houses-v2';

export interface CachedNeighborhoodHouseItem {
  slug: string;
  ownerName: string;
  title: string;
  theme: HouseTheme;
  wishCount: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * Cached public neighborhood listing of real user houses (Zero-Leak projection:
 * excludes all owner codes, emails, Google subs, and recovery ciphertexts).
 */
export async function getCachedNeighborhoodHouses(): Promise<
  CachedNeighborhoodHouseItem[]
> {
  'use cache';
  cacheTag(NEIGHBORHOOD_CACHE_TAG);
  cacheLife({ stale: 15, revalidate: 25, expire: 300 });

  await connectDB();

  const docs = await House.find({})
    .select({
      _id: 0,
      slug: 1,
      ownerName: 1,
      title: 1,
      theme: 1,
      wishCount: 1,
      createdAt: 1,
      updatedAt: 1,
    })
    .sort({ wishCount: -1, updatedAt: -1 })
    .limit(200)
    .lean();

  return docs.map((doc) => ({
    slug: doc.slug,
    ownerName: doc.ownerName,
    title: doc.title,
    theme: doc.theme as HouseTheme,
    wishCount: typeof doc.wishCount === 'number' ? Math.max(0, doc.wishCount) : 0,
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt ?? doc.createdAt).toISOString(),
  }));
}

export function invalidateNeighborhoodCache(): void {
  revalidateTag(NEIGHBORHOOD_CACHE_TAG, 'max');
}
export interface CachedHouseMetadata {
  slug: string;
  ownerName: string;
  title: string;
}

/**
 * Lightweight cached metadata projection for Open Graph / social link previews.
 * Avoids loading wishes and stays warm longer so crawlers and E2EE previewers
 * resolve `<head>` tags quickly without timing out.
 */
export async function getCachedHouseMetadata(
  slug: string
): Promise<CachedHouseMetadata | null> {
  'use cache';
  cacheTag(getHouseCacheTag(slug));
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });

  await connectDB();

  const house = await House.findOne({ slug })
    .select({ _id: 0, slug: 1, ownerName: 1, title: 1 })
    .lean();
  if (!house) {
    return null;
  }

  return {
    slug: house.slug,
    ownerName: house.ownerName,
    title: house.title,
  };
}

import { Suspense } from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { HouseExperience } from '@/components/house/HouseExperience';
import { CuteTetLoader } from '@/components/ui/CuteTetLoader';
import { checkIsHouseOwnerWithCookie, isGoogleAuthConfigured } from '@/lib/auth';
import { serializeHouseForViewer, serializeWishForViewer } from '@/lib/dal';
import { isLocalRealDemoWishesEnabled, resolveEffectiveUnlockAt } from '@/lib/giao-thua';
import {
  getCachedHouseMetadata,
  getCachedHouseSnapshot,
} from '@/lib/house-cache';
import { HOUSE_SLUG_REGEX } from '@/lib/house-url';
import { computeTotalPages } from '@/lib/room-slots';
import { getOwnerSessionFromCookie } from '@/lib/security';
import { buildHouseMetadata, withMetadataTimeout } from '@/lib/site-metadata';

// Blocking generateMetadata (via htmlLimitedBots: /.*/ for E2EE/social OG tags)
// intentionally defers <head> on dynamic params, so opt out of instant static-shell validation.
export const instant = false;

interface HouseRouteParams {
  slug: string;
  houseId: string;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<HouseRouteParams>;
}): Promise<Metadata> {
  const { slug, houseId } = await params;

  if (!HOUSE_SLUG_REGEX.test(houseId)) {
    return buildHouseMetadata({});
  }

  const houseMeta = await withMetadataTimeout(getCachedHouseMetadata(houseId), 2500);

  return buildHouseMetadata({
    houseId,
    requestedSlug: slug,
    ownerName: houseMeta?.ownerName ?? null,
  });
}

function HousePageSkeleton() {
  return (
    <div className="relative flex h-dvh w-full flex-col items-center justify-center overflow-hidden bg-[#1c0d14] px-6 text-center">
      <Image
        src="/preview-room-bac.jpg"
        alt=""
        fill
        preload
        fetchPriority="high"
        sizes="100vw"
        className="pointer-events-none object-contain opacity-45 blur-[2px]"
        aria-hidden="true"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#16080e]/90 via-[#1c0d14]/55 to-[#16080e]/75"
      />
      <CuteTetLoader
        title="Đang mở cửa đón khách xông đất..."
        subtitle="Pha ấm trà sen, bày mâm ngũ quả và thắp sáng đèn lồng xuân..."
      />
    </div>
  );
}

async function HouseLoader({
  params,
}: {
  params: Promise<HouseRouteParams>;
}) {
  const { houseId } = await params;
  if (!HOUSE_SLUG_REGEX.test(houseId)) {
    notFound();
  }

  const [snapshot, ownerCookie] = await Promise.all([
    getCachedHouseSnapshot(houseId),
    getOwnerSessionFromCookie(),
  ]);
  if (!snapshot) {
    notFound();
  }

  const { house, wishes } = snapshot;
  const isOwner = await checkIsHouseOwnerWithCookie(
    {
      slug: house.slug,
      ownerGoogleSub: house.ownerGoogleSub,
      ownerCodeVersion: house.ownerCodeVersion,
    },
    ownerCookie
  );

  const totalPages = computeTotalPages(wishes);
  const now = new Date();
  const unlockAt = resolveEffectiveUnlockAt(house.unlockAt, now);

  const initialHouse = serializeHouseForViewer({ ...house, unlockAt }, {
    isOwner,
    totalPages,
    googleAuthEnabled: isGoogleAuthConfigured(),
  });

  const initialWishes = wishes.map((wish) =>
    serializeWishForViewer(wish, {
      isOwner,
      lockUntilGiaoThua: true,
      unlockAt,
      now,
    })
  );

  const initialPreviewWishes =
    isOwner && isLocalRealDemoWishesEnabled()
      ? wishes.map((wish) =>
          serializeWishForViewer(wish, {
            isOwner: true,
            lockUntilGiaoThua: false,
            unlockAt,
            now,
          })
        )
      : undefined;

  return (
    <HouseExperience
      key={`${initialHouse.slug}:${initialHouse.isOwner ? 'owner' : 'guest'}`}
      initialHouse={initialHouse}
      initialWishes={initialWishes}
      initialPreviewWishes={initialPreviewWishes}
    />
  );
}

export default function HousePage({
  params,
}: {
  params: Promise<HouseRouteParams>;
}) {
  return (
    <Suspense fallback={<HousePageSkeleton />}>
      <HouseLoader params={params} />
    </Suspense>
  );
}

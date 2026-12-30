import { Suspense } from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { HouseExperience } from '@/components/house/HouseExperience';
import { CuteTetLoader } from '@/components/ui/CuteTetLoader';
import { checkIsHouseOwnerWithCookie, isGoogleAuthConfigured } from '@/lib/auth';
import { serializeHouseForViewer, serializeWishForViewer } from '@/lib/dal';
import { resolveEffectiveUnlockAt } from '@/lib/giao-thua';
import { getCachedHouseSnapshot } from '@/lib/house-cache';
import { getHousePath, HOUSE_SLUG_REGEX } from '@/lib/house-url';
import { computeTotalPages } from '@/lib/room-slots';
import { getOwnerSessionFromCookie } from '@/lib/security';

interface HouseRouteParams {
  slug: string;
  houseId: string;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<HouseRouteParams>;
}): Promise<Metadata> {
  const { houseId } = await params;

  const fallbackText = 'Vào chúc Tết ngay';
  const previewImages = [
    {
      url: '/preview-room-v2.jpg',
      width: 1344,
      height: 756,
      alt: fallbackText,
      type: 'image/jpeg',
    },
  ];

  if (!HOUSE_SLUG_REGEX.test(houseId)) {
    return {
      title: fallbackText,
      description: fallbackText,
      openGraph: {
        title: fallbackText,
        description: fallbackText,
        siteName: 'Nhà Tết Sum Vầy',
        locale: 'vi_VN',
        type: 'website',
        images: previewImages,
      },
      twitter: {
        card: 'summary_large_image',
        title: fallbackText,
        description: fallbackText,
        images: ['/preview-room-v2.jpg'],
      },
    };
  }

  let ownerName: string | null = null;

  try {
    const snapshot = await getCachedHouseSnapshot(houseId);
    if (snapshot?.house?.ownerName) {
      ownerName = snapshot.house.ownerName.trim();
    }
  } catch {
    // Safe fallback if DB is temporarily unreachable.
  }

  const canonicalPath = getHousePath(houseId, ownerName);
  const socialText = ownerName
    ? `Vào chúc Tết cho ${ownerName} ngay`
    : fallbackText;

  return {
    title: socialText,
    description: socialText,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      title: socialText,
      description: socialText,
      url: canonicalPath,
      siteName: 'Nhà Tết Sum Vầy',
      locale: 'vi_VN',
      type: 'website',
      images: [
        {
          url: '/preview-room-v2.jpg',
          width: 1344,
          height: 756,
          alt: socialText,
          type: 'image/jpeg',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: socialText,
      description: socialText,
      images: ['/preview-room-v2.jpg'],
    },
  };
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

  return (
    <HouseExperience
      key={`${initialHouse.slug}:${initialHouse.isOwner ? 'owner' : 'guest'}`}
      initialHouse={initialHouse}
      initialWishes={initialWishes}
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

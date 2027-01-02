import { Suspense } from 'react';
import type { Metadata } from 'next';
import { unstable_rethrow } from 'next/navigation';
import { NeighborhoodExperience } from '@/components/neighborhood/NeighborhoodExperience';
import { CuteTetLoader } from '@/components/ui/CuteTetLoader';
import { getCachedNeighborhoodHouses } from '@/lib/house-cache';
import type { NeighborhoodHouseDTO } from '@/lib/neighborhood';
import { getOwnerSessionFromCookie } from '@/lib/security';
import {
  buildAbsoluteUrl,
  buildOpenGraphImage,
  SITE_NAME,
} from '@/lib/site-metadata';

const KHU_PHO_TITLE = 'Khu Phố Tết 3D — Nhà Tết Sum Vầy';
const KHU_PHO_DESCRIPTION =
  'Dạo bước giữa khu phố Tết lát gạch đỏ ấm áp với quảng trường chợ Tết, nồi bánh chưng đỏ lửa, đình làng và 6 cấp nâng cấp nhà cổ theo từng lời chúc xuân.';
const khuPhoOgImage = buildOpenGraphImage(KHU_PHO_TITLE);

export const metadata: Metadata = {
  title: KHU_PHO_TITLE,
  description: KHU_PHO_DESCRIPTION,
  alternates: {
    canonical: buildAbsoluteUrl('/khu-pho'),
  },
  openGraph: {
    title: KHU_PHO_TITLE,
    description: KHU_PHO_DESCRIPTION,
    url: buildAbsoluteUrl('/khu-pho'),
    siteName: SITE_NAME,
    locale: 'vi_VN',
    type: 'website',
    images: [khuPhoOgImage],
  },
  twitter: {
    card: 'summary_large_image',
    title: KHU_PHO_TITLE,
    description: KHU_PHO_DESCRIPTION,
    images: [khuPhoOgImage.url],
  },
};

function NeighborhoodLoadingSkeleton() {
  return (
    <div className="flex h-dvh w-full flex-col items-center justify-center bg-[#4a3628] px-6 text-center">
      <CuteTetLoader
        title="Đang mở lối vào khu phố..."
        subtitle="Thắp đèn lồng dọc phố gạch, nhóm bếp bánh chưng và mở hội xuân..."
      />
    </div>
  );
}

async function NeighborhoodLoader() {
  let rawHouses: Awaited<ReturnType<typeof getCachedNeighborhoodHouses>> = [];
  let ownedSlugs = new Set<string>();

  try {
    const [houses, ownerSession] = await Promise.all([
      getCachedNeighborhoodHouses(),
      getOwnerSessionFromCookie(),
    ]);
    rawHouses = houses;
    ownedSlugs = new Set(ownerSession.slugs);
  } catch (error) {
    unstable_rethrow(error);
    console.error('[/khu-pho NeighborhoodLoader]', error);
  }

  const initialHouses: NeighborhoodHouseDTO[] = rawHouses.map((h) => ({
    slug: h.slug,
    ownerName: h.ownerName,
    title: h.title,
    theme: h.theme,
    wishCount: h.wishCount,
    isOwnHouse: ownedSlugs.has(h.slug),
    updatedAt: h.updatedAt,
  }));

  return <NeighborhoodExperience initialHouses={initialHouses} />;
}

export default function KhuPhoPage() {
  return (
    <Suspense fallback={<NeighborhoodLoadingSkeleton />}>
      <NeighborhoodLoader />
    </Suspense>
  );
}

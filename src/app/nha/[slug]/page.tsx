import { Suspense } from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { HouseExperience } from '@/components/house/HouseExperience';
import { CuteTetLoader } from '@/components/ui/CuteTetLoader';
import { checkIsHouseOwner, isGoogleAuthConfigured } from '@/lib/auth';
import { serializeHouseForViewer, serializeWishForViewer } from '@/lib/dal';
import { getCachedHouseSnapshot } from '@/lib/house-cache';
import { computeTotalPages } from '@/lib/room-slots';

const SLUG_REGEX = /^[A-Za-z0-9_-]{6,24}$/;

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Ghé thăm Nhà Tết Sum Vầy — Gửi lời chúc Tết 3D',
    description:
      'Bước vào gian phòng khách Tết 3D ấm áp, đặt món đồ Tết, treo lì xì lên cây đào/mai và rút bao lì xì nhân phẩm đầu năm.',
    openGraph: {
      title: 'Ghé thăm Nhà Tết Sum Vầy — Gửi lời chúc Tết 3D',
      description:
        'Nhấn để gửi lời chúc Tết ấm áp và nhận bao lì xì nhân phẩm đầu năm mới!',
      locale: 'vi_VN',
      type: 'website',
    },
  };
}

function HousePageSkeleton() {
  return (
    <div className="relative flex h-dvh w-full flex-col items-center justify-center overflow-hidden bg-[#1c0d14] px-6 text-center">
      <Image
        src="/preview-room-v2.jpg"
        alt=""
        fill
        priority
        sizes="100vw"
        className="pointer-events-none scale-105 object-cover opacity-35 blur-[3px]"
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
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!SLUG_REGEX.test(slug)) {
    notFound();
  }

  const snapshot = await getCachedHouseSnapshot(slug);
  if (!snapshot) {
    notFound();
  }

  const { house, wishes } = snapshot;
  const isOwner = await checkIsHouseOwner({
    slug: house.slug,
    ownerGoogleSub: house.ownerGoogleSub,
  });

  const totalPages = computeTotalPages(wishes);
  const now = new Date();
  const unlockAt = new Date(house.unlockAt);

  const initialHouse = serializeHouseForViewer(house, {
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
      initialHouse={initialHouse}
      initialWishes={initialWishes}
    />
  );
}

export default function HousePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<HousePageSkeleton />}>
      <HouseLoader params={params} />
    </Suspense>
  );
}

import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { HouseExperience } from '@/components/house/HouseExperience';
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
    <div className="flex h-dvh w-full flex-col items-center justify-center bg-[#1c0d14] px-6 text-center">
      <div className="tet-glass animate-fade-up flex max-w-sm flex-col items-center rounded-3xl px-8 py-9">
        <div className="animate-float mb-4 text-5xl" aria-hidden="true">
          🏮
        </div>
        <h1 className="font-serif text-xl font-bold text-[#ffd98a]">
          Đang mở cửa đón khách xông đất...
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-[#d8bfc4]">
          Phòng khách Tết đang được bài trí từ từ: pha ấm trà sen, bày mâm ngũ quả và thắp sáng đèn lồng xuân.
        </p>
        <div className="mt-5 h-1.5 w-44 overflow-hidden rounded-full bg-[#3a1624]">
          <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-r from-[#d62828] via-[#f5c16c] to-[#d62828]" />
        </div>
        <p className="mt-3 text-[11px] text-[#c7a7ae]">
          Nếu đang sát giờ Giao thừa, xin chờ chút nhé — không khí xuân sắp hiện ra ✨
        </p>
      </div>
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
      lockUntilGiaoThua: house.lockUntilGiaoThua,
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

'use client';

import { Suspense, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { LivingRoomCanvas } from '@/components/room3d/LivingRoomCanvas';
import type { CameraPresetId } from '@/components/room3d/types';
import { allocateWishSlots } from '@/lib/room-slots';
import { TET_ITEMS, type TetItemId } from '@/lib/tet-items';
import type { CozyLevel, HouseTheme, PublicWishDTO } from '@/types/house';

const ALL_ITEMS: TetItemId[] = [
  ...TET_ITEMS.filter((i) => i.isFixedUnique).map((i) => i.id),
  'bao-li-xi',
  'li-xi-vang',
  'long-den-hoi-an',
  'bao-li-xi',
  'li-xi-vang',
  'long-den-hoi-an',
  'bao-li-xi',
  'long-den-hoi-an',
];

function InnerPreview() {
  const params = useSearchParams();
  const theme = (params.get('theme') as HouseTheme) || 'bac';
  const cozy = Number(params.get('cozy') ?? '3') as CozyLevel;
  const preset = (params.get('preset') as CameraPresetId) || 'overview';

  const wishes = useMemo<PublicWishDTO[]>(() => {
    const placements = allocateWishSlots(ALL_ITEMS, []);
    return placements.map((p, idx) => ({
      id: `demo-${idx}`,
      senderName: `Khách ${idx + 1}`,
      isAnonymous: false,
      placements: [p],
      cardTemplate: 'thiep-01',
      message: 'Chúc mừng năm mới!',
      isPublic: true,
      canRead: true,
      isTimeLocked: false,
      createdAt: '2027-01-20T00:00:00.000Z',
    }));
  }, []);

  return (
    <div className="h-screen w-screen overflow-hidden bg-[radial-gradient(ellipse_at_center,#2d1522_0%,#1b0c15_68%,#13070e_100%)]">
      <LivingRoomCanvas
        theme={theme}
        cozyLevel={cozy}
        wishes={wishes}
        activePage={0}
        replayVisibleCount={wishes.length}
        previewMode={true}
        cameraPreset={preset}
        interactiveCamera={false}
      />
    </div>
  );
}

export default function Dev3DPreviewPage() {
  return (
    <Suspense fallback={<div className="h-screen w-screen bg-[#1b0c15]" />}>
      <InnerPreview />
    </Suspense>
  );
}
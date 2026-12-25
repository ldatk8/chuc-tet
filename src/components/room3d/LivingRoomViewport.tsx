'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import type { Room3DProps } from './types';

const LOADING_STAGES = [
  'Đang mở cửa đón khách xông đất...',
  'Pha ấm trà sen nóng hổi...',
  'Sắp xếp mâm ngũ quả & thắp sáng đèn lồng...',
  'Treo bao lì xì lên cành đào xuân...',
] as const;

function RoomLoadingSkeleton() {
  const [stageIndex, setStageIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStageIndex((prev) => (prev + 1) % LOADING_STAGES.length);
    }, 1400);
    return () => window.clearInterval(timer);
  }, []);

  const progressPercent = 28 + stageIndex * 21;

  return (
    <div className="flex h-full min-h-[360px] w-full flex-col items-center justify-center rounded-3xl border border-amber-300/35 bg-gradient-to-br from-[#2d121d]/95 via-[#3f1823]/90 to-[#241019]/95 p-6 text-center backdrop-blur-sm">
      <div className="relative mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-300/40 bg-red-800/35 shadow-lg">
        <span className="animate-bounce text-3xl" aria-hidden="true">
          🏮
        </span>
      </div>
      <p className="text-sm font-semibold text-[#ffd98a] transition-opacity duration-300">
        {LOADING_STAGES[stageIndex]}
      </p>
      <p className="mt-1.5 text-xs text-[#e0c7cc]">
        Không gian 3D đang được bày biện nhẹ nhàng để máy chạy mượt nhất
      </p>
      <div className="mt-4 h-1.5 w-48 overflow-hidden rounded-full bg-[#1a0a10]">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#d62828] via-[#f5c16c] to-[#d62828] transition-all duration-700"
          style={{ width: `${Math.min(progressPercent, 92)}%` }}
        />
      </div>
    </div>
  );
}

const LivingRoomCanvasDynamic = dynamic(() => import('./LivingRoomCanvas'), {
  ssr: false,
  loading: () => <RoomLoadingSkeleton />,
});

export function LivingRoomViewport(props: Room3DProps) {
  return <LivingRoomCanvasDynamic {...props} />;
}

export default LivingRoomViewport;

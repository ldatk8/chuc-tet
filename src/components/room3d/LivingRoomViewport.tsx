'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { CuteTetLoader } from '@/components/ui/CuteTetLoader';
import type { Room3DProps } from './types';

const LOADING_STAGES = [
  'Đang mở cửa đón khách xông đất...',
  'Đang kê bàn trà & tủ chè gỗ...',
  'Đang bày mâm ngũ quả & cây đào...',
  'Đang treo bao lì xì từng món một...',
] as const;

function RoomLoadingSkeleton({ posterSrc }: { posterSrc?: string }) {
  const [stageIndex, setStageIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStageIndex((prev) => (prev + 1) % LOADING_STAGES.length);
    }, 1500);
    return () => window.clearInterval(timer);
  }, []);

  const progressPercent = 24 + stageIndex * 22;

  return (
    <div className="relative flex h-full min-h-[310px] w-full flex-col items-center justify-center overflow-hidden rounded-3xl border border-amber-300/35 bg-gradient-to-br from-[#2d121d]/95 via-[#3f1823]/90 to-[#241019]/95 p-4 text-center">
      {posterSrc ? (
        <Image
          src={posterSrc}
          alt=""
          fill
          priority
          sizes="100vw"
          className="pointer-events-none scale-105 object-cover opacity-55 blur-[2px]"
          aria-hidden="true"
        />
      ) : (
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          aria-hidden="true"
        >
          <div className="absolute -bottom-10 left-1/2 h-52 w-80 -translate-x-1/2 rounded-full bg-[#b83a2d]/25 blur-3xl" />
          <div className="absolute top-1/4 left-1/4 h-36 w-36 rounded-full bg-[#f48fa8]/25 blur-3xl" />
          <div className="absolute top-1/3 right-1/4 h-32 w-32 rounded-full bg-[#f5c16c]/22 blur-3xl" />
        </div>
      )}

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1a0a11]/75 via-[#1a0a11]/25 to-[#1a0a11]/45" />

      <CuteTetLoader
        title={LOADING_STAGES[stageIndex]}
        progressPercent={Math.min(progressPercent, 92)}
      />
    </div>
  );
}

const LivingRoomCanvasDynamic = dynamic(() => import('./LivingRoomCanvas'), {
  ssr: false,
  loading: () => <RoomLoadingSkeleton posterSrc="/preview-room-v2.jpg" />,
});

export function LivingRoomViewport(props: Room3DProps) {
  const { deferMountMs = 0, paused = false, posterSrc } = props;
  const [shouldMount, setShouldMount] = useState(deferMountMs <= 0);

  useEffect(() => {
    if (shouldMount || paused) {
      return;
    }

    let cancelled = false;
    let idleId: number | undefined;

    const mount = () => {
      if (!cancelled) {
        setShouldMount(true);
      }
    };

    const timeoutId = window.setTimeout(() => {
      if (cancelled) return;
      if (typeof window.requestIdleCallback === 'function') {
        idleId = window.requestIdleCallback(mount, { timeout: 900 });
      } else {
        mount();
      }
    }, deferMountMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      if (idleId !== undefined && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
      }
    };
  }, [shouldMount, paused, deferMountMs]);

  if (!shouldMount) {
    return <RoomLoadingSkeleton posterSrc={posterSrc} />;
  }

  return <LivingRoomCanvasDynamic {...props} />;
}

export default LivingRoomViewport;

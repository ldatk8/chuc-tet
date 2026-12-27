'use client';

import { useEffect, useState } from 'react';
import {
  pickNextBlessingIndex,
  TET_LOADING_BLESSINGS,
} from '@/lib/tet-blessings';

interface CuteTetLoaderProps {
  title?: string;
  subtitle?: string;
  progressPercent?: number;
  compact?: boolean;
}

export function CuteTetLoader({
  title = 'Đang mở cửa đón khách xông đất...',
  subtitle,
  progressPercent,
  compact = false,
}: CuteTetLoaderProps) {
  // Always start at 0 during SSR/initial render so React 19 never sees hydration mismatch.
  const [blessingIndex, setBlessingIndex] = useState(0);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      setBlessingIndex((prev) => pickNextBlessingIndex(prev));
    }, 60);

    const intervalId = window.setInterval(() => {
      setBlessingIndex((prev) => pickNextBlessingIndex(prev));
    }, 2800);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
    };
  }, []);

  const blessing = TET_LOADING_BLESSINGS[blessingIndex] ?? TET_LOADING_BLESSINGS[0];
  const clampedProgress =
    typeof progressPercent === 'number'
      ? Math.max(8, Math.min(100, progressPercent))
      : null;

  if (compact) {
    return (
      <div className="rounded-2xl border border-[#f5c16c]/35 bg-[#1b0b13]/85 px-4 py-3 text-center backdrop-blur-md">
        <div className="flex items-center justify-center gap-2.5">
          <span
            className="animate-cute-bounce inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#ffd98a]/60 bg-gradient-to-br from-[#d62828] to-[#8e141c] text-base shadow-[0_0_14px_rgba(245,193,108,0.35)]"
            aria-hidden="true"
          >
            🧧
          </span>
          <p className="text-xs font-semibold text-[#ffd98a] sm:text-sm">
            {title}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setBlessingIndex((prev) => pickNextBlessingIndex(prev))}
          className="mt-2.5 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#f5c16c]/20 bg-[#2a111a]/75 px-3 py-2 text-[11px] leading-snug text-[#ffe8bd] transition hover:border-[#f5c16c]/55"
        >
          <span aria-hidden="true">{blessing.emoji}</span>
          <span key={blessingIndex} className="animate-fade-up">
            {blessing.text}
          </span>
        </button>

        <div className="relative mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#3a1624]">
          {clampedProgress !== null ? (
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#d62828] via-[#f5c16c] to-[#d62828] transition-all duration-700"
              style={{ width: `${clampedProgress}%` }}
            />
          ) : (
            <div className="animate-shimmer-sweep h-full w-1/2 rounded-full bg-gradient-to-r from-transparent via-[#ffd98a] to-transparent" />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="tet-glass animate-fade-up relative z-10 flex w-full max-w-sm flex-col items-center rounded-[2rem] border-[#f5c16c]/40 px-6 py-7 text-center shadow-[0_24px_70px_rgba(0,0,0,0.58)] sm:px-8 sm:py-8">
      {/* Ambient golden glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 left-1/2 h-32 w-48 -translate-x-1/2 rounded-full bg-[#f5c16c]/18 blur-3xl"
      />

      {/* Cute bouncing mascot emblem */}
      <div className="relative mb-4 flex h-20 w-24 items-center justify-center">
        <span
          aria-hidden="true"
          className="animate-float absolute top-0 left-1 text-base drop-shadow"
          style={{ animationDelay: '0.2s' }}
        >
          🌸
        </span>
        <span
          aria-hidden="true"
          className="animate-float absolute top-1 right-0 text-base drop-shadow"
          style={{ animationDelay: '0.9s' }}
        >
          ✨
        </span>
        <span
          aria-hidden="true"
          className="animate-float absolute bottom-0 right-2 text-sm drop-shadow"
          style={{ animationDelay: '1.4s' }}
        >
          🧧
        </span>

        <div className="animate-cute-bounce relative flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#ffd98a]/80 bg-gradient-to-br from-[#e03131] via-[#b81b22] to-[#7a0e14] text-3xl shadow-[0_12px_28px_rgba(214,40,40,0.45)]">
          <span aria-hidden="true">🏮</span>
          <span
            aria-hidden="true"
            className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border border-[#fff2c2] bg-[#ffd98a] text-xs shadow"
          >
            {blessing.emoji}
          </span>
        </div>
      </div>

      <h2 className="font-serif text-lg font-bold text-[#ffd98a] sm:text-xl">
        {title}
      </h2>

      {subtitle && (
        <p className="mt-1.5 text-xs leading-relaxed text-[#dfc4ca]">
          {subtitle}
        </p>
      )}

      {/* Progress bar */}
      <div className="relative mt-4 h-1.5 w-48 overflow-hidden rounded-full bg-[#3a1624]">
        {clampedProgress !== null ? (
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#d62828] via-[#ffd98a] to-[#d62828] transition-all duration-700"
            style={{ width: `${clampedProgress}%` }}
          />
        ) : (
          <div className="animate-shimmer-sweep h-full w-1/2 rounded-full bg-gradient-to-r from-transparent via-[#ffd98a] to-transparent" />
        )}
      </div>

      {/* Interactive random Tết wish card */}
      <button
        type="button"
        onClick={() => setBlessingIndex((prev) => pickNextBlessingIndex(prev))}
        className="mt-4 w-full cursor-pointer rounded-2xl border border-[#f5c16c]/30 bg-[#1c0a12]/80 px-4 py-3 text-center transition hover:border-[#f5c16c]/65 hover:bg-[#28101a]/85"
      >
        <div
          key={blessingIndex}
          className="animate-fade-up flex flex-col items-center gap-1"
        >
          <span className="inline-flex items-center gap-1 rounded-full bg-[#f5c16c]/15 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-[#ffd98a] uppercase">
            <span>{blessing.emoji}</span>
            <span>Lời chúc • {blessing.tag}</span>
          </span>
          <p className="text-xs leading-relaxed font-medium text-[#fff4e3]">
            “{blessing.text}”
          </p>
        </div>
        <p className="mt-1.5 text-[10px] text-[#bda0a6]">
          Chạm để đổi câu chúc khác ✨
        </p>
      </button>
    </div>
  );
}

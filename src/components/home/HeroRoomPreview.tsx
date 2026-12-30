'use client';

import Image from 'next/image';
import { THEME_MAP, THEME_OPTIONS } from '@/components/house/ui-meta';
import type { HouseTheme } from '@/types/house';

export const HERO_PREVIEW_SIZES = '(max-width: 1024px) 100vw, 60vw';
export const HERO_PREVIEW_QUALITY = 95;

export const THEME_PREVIEW_SRC: Record<HouseTheme, string> = {
  bac: '/preview-room-v2.jpg',
  nam: '/preview-room-nam.jpg',
  xua: '/preview-room-xua.jpg',
};

interface HeroRoomPreviewProps {
  theme: HouseTheme;
  onSelectTheme?: (theme: HouseTheme) => void;
  onAnticipateTheme?: (theme: HouseTheme) => void;
  warmedThemes?: ReadonlySet<HouseTheme>;
  compact?: boolean;
}

export function HeroRoomPreview({
  theme,
  onSelectTheme,
  onAnticipateTheme,
  warmedThemes,
  compact = false,
}: HeroRoomPreviewProps) {
  const activeMeta = THEME_MAP[theme];

  return (
    <div
      className={
        compact
          ? 'relative overflow-hidden rounded-2xl border border-[#f5c16c]/30 bg-[#16070f] p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.42)]'
          : 'tet-glass animate-fade-up relative overflow-hidden rounded-[1.75rem] border-[#f5c16c]/35 p-2 shadow-[0_24px_70px_rgba(0,0,0,0.52)] sm:rounded-[2rem]'
      }
    >
      {/* Balanced 1280x900 frame: zooms in on room & family for preview-room-v2.jpg and matches nam/xua exactly */}
      <div
        className={
          compact
            ? 'relative aspect-[1280/900] w-full overflow-hidden rounded-xl bg-[#16070f]'
            : 'relative aspect-[1280/900] w-full overflow-hidden rounded-[1.35rem] bg-[#16070f] sm:rounded-[1.5rem]'
        }
      >
        {THEME_OPTIONS.map((opt) => {
          const isActive = opt.id === theme;
          const isPrimaryLcp = !compact && opt.id === 'bac';
          const isWarmed = isActive || Boolean(warmedThemes?.has(opt.id));

          return (
            <Image
              key={opt.id}
              src={THEME_PREVIEW_SRC[opt.id]}
              alt={
                isActive
                  ? `Minh họa gian phòng khách Tết 3D — ${opt.label}`
                  : ''
              }
              aria-hidden={!isActive || undefined}
              fill
              quality={HERO_PREVIEW_QUALITY}
              preload={isPrimaryLcp}
              loading={
                isPrimaryLcp ? undefined : isWarmed ? 'eager' : 'lazy'
              }
              fetchPriority={
                isPrimaryLcp ? 'high' : isWarmed ? undefined : 'low'
              }
              sizes={HERO_PREVIEW_SIZES}
              className={`object-cover object-center transition-opacity duration-300 ease-out motion-reduce:transition-none ${
                isActive
                  ? 'z-10 opacity-100'
                  : 'pointer-events-none z-0 opacity-0'
              }`}
            />
          );
        })}

        {/* Active theme caption pill in bottom-left dark corner */}
        <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-20 flex max-w-[calc(100%-1.25rem)] items-center gap-1.5 rounded-full border border-[#f5c16c]/35 bg-[#14070d]/80 px-3 py-1 text-[11px] font-semibold text-[#ffe8bd] backdrop-blur-sm sm:text-xs">
          <span aria-hidden="true">{activeMeta.blossomEmoji}</span>
          <span className="truncate">{activeMeta.label}</span>
        </div>
      </div>

      {/* Synced quick theme switcher right under hero preview (phone-friendly 40px+ touch targets) */}
      {!compact && onSelectTheme && (
        <div
          role="group"
          aria-label="Xem trước sắc xuân gian phòng"
          className="mt-2 grid grid-cols-3 gap-1.5"
        >
          {THEME_OPTIONS.map((opt) => {
            const active = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onPointerEnter={() => onAnticipateTheme?.(opt.id)}
                onTouchStart={() => onAnticipateTheme?.(opt.id)}
                onFocus={() => onAnticipateTheme?.(opt.id)}
                onClick={() => onSelectTheme(opt.id)}
                className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-2xl border px-2 py-2 text-[11px] font-semibold transition active:scale-97 sm:gap-1.5 sm:px-2.5 sm:text-xs ${
                  active
                    ? 'border-[#f5c16c] bg-[#f5c16c]/20 text-[#fff8eb] shadow-[0_0_16px_rgba(245,193,108,0.22)]'
                    : 'border-[#f5c16c]/18 bg-[#180910]/70 text-[#d8bfc4] hover:border-[#f5c16c]/45 hover:text-[#fff6e5]'
                }`}
              >
                <span aria-hidden="true" className="text-sm">
                  {opt.blossomEmoji}
                </span>
                <span>{opt.shortLabel}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

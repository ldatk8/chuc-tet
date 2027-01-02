'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Home,
  Moon,
  Plus,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { TetMusicControl } from '@/components/audio/TetMusicControl';
import { THEME_MAP } from '@/components/house/ui-meta';
import { getHousePath } from '@/lib/house-url';
import { CuteTetLoader } from '@/components/ui/CuteTetLoader';
import {
  DISTRICT_FILTERS,
  filterNeighborhoodHouses,
  getExteriorTierProgress,
  VISITED_HOUSES_STORAGE_KEY,
  type DistrictFilterId,
  type NeighborhoodHouseDTO,
  type StreetAmbience,
} from '@/lib/neighborhood';
import type { StreetCameraMode } from './NeighborhoodCanvas';

const NeighborhoodCanvasDynamic = dynamic(
  () => import('./NeighborhoodCanvas'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#4a3628] px-6 text-center">
        <CuteTetLoader
          title="Đang lên đèn khu phố..."
          subtitle="Thắp sáng từng hiên nhà và ngõ nhỏ ấm cúng..."
        />
      </div>
    ),
  }
);

interface NeighborhoodExperienceProps {
  initialHouses: NeighborhoodHouseDTO[];
}

export function NeighborhoodExperience({
  initialHouses,
}: NeighborhoodExperienceProps) {
  const rawVisitedJson = useSyncExternalStore(
    (onStoreChange) => {
      window.addEventListener('storage', onStoreChange);
      return () => window.removeEventListener('storage', onStoreChange);
    },
    () => {
      try {
        return window.localStorage.getItem(VISITED_HOUSES_STORAGE_KEY) ?? '';
      } catch {
        return '';
      }
    },
    () => ''
  );

  const visitedSlugs = useMemo<Set<string>>(() => {
    if (!rawVisitedJson) return new Set();
    try {
      const parsed = JSON.parse(rawVisitedJson) as unknown;
      if (!Array.isArray(parsed)) return new Set();
      return new Set(parsed.filter((s): s is string => typeof s === 'string'));
    } catch {
      return new Set();
    }
  }, [rawVisitedJson]);

  const [district, setDistrict] = useState<DistrictFilterId>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [ambience, setAmbience] = useState<StreetAmbience>('chieu-xuan');
  const [cameraMode, setCameraMode] = useState<StreetCameraMode>('overview');

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const searchButtonRef = useRef<HTMLButtonElement | null>(null);

  const enrichedHouses = useMemo<NeighborhoodHouseDTO[]>(
    () =>
      initialHouses.map((h) => ({
        ...h,
        isVisitedFriend: visitedSlugs.has(h.slug),
      })),
    [initialHouses, visitedSlugs]
  );

  const visibleHouses = useMemo(
    () => filterNeighborhoodHouses(enrichedHouses, district, searchQuery),
    [enrichedHouses, district, searchQuery]
  );

  const [selectedSlug, setSelectedSlug] = useState<string | null>(
    () => initialHouses[0]?.slug ?? null
  );

  const effectiveSelectedSlug = useMemo(() => {
    if (
      selectedSlug &&
      visibleHouses.some((item) => item.slug === selectedSlug)
    ) {
      return selectedSlug;
    }
    return visibleHouses[0]?.slug ?? null;
  }, [selectedSlug, visibleHouses]);

  const selectedIndex = useMemo(
    () =>
      visibleHouses.findIndex((item) => item.slug === effectiveSelectedSlug),
    [visibleHouses, effectiveSelectedSlug]
  );

  const selectedHouse =
    selectedIndex >= 0 ? visibleHouses[selectedIndex] : null;

  const selectedProgress = useMemo(
    () =>
      selectedHouse ? getExteriorTierProgress(selectedHouse.wishCount) : null,
    [selectedHouse]
  );

  const handleStepHouse = useCallback(
    (dir: -1 | 1) => {
      if (visibleHouses.length === 0) return;
      const baseIdx = selectedIndex >= 0 ? selectedIndex : 0;
      const nextIdx =
        (baseIdx + dir + visibleHouses.length) % visibleHouses.length;
      setSelectedSlug(visibleHouses[nextIdx].slug);
    },
    [visibleHouses, selectedIndex]
  );

  useEffect(() => {
    if (!searchOpen) return;

    const focusTimer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 40);

    const handlePointerDownOutside = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (
        searchContainerRef.current?.contains(target) ||
        searchButtonRef.current?.contains(target)
      ) {
        return;
      }
      searchInputRef.current?.blur();
      setSearchOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        searchInputRef.current?.blur();
        setSearchOpen(false);
        searchButtonRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDownOutside, true);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('pointerdown', handlePointerDownOutside, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [searchOpen]);

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#4a3628] text-[#fdf4e7]">
      {/* Full-Viewport Wide 3D Heritage Neighborhood (Real Houses Only) */}
      <div className="absolute inset-0 z-0">
        <NeighborhoodCanvasDynamic
          houses={visibleHouses}
          selectedSlug={effectiveSelectedSlug}
          onSelectHouse={setSelectedSlug}
          ambience={ambience}
          cameraMode={cameraMode}
        />
      </div>

      {/* Subtle Edge Vignettes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-28 bg-gradient-to-b from-[#261812]/75 to-transparent sm:h-20 sm:from-[#261812]/40"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-32 bg-gradient-to-t from-[#1a1118]/55 to-transparent"
      />

      {/* MINIMAL TOP CONTROLS */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 mx-auto max-w-6xl px-3 pt-[max(0.6rem,env(safe-area-inset-top))] sm:px-5">
        <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 sm:flex-nowrap">
          <Link
            href="/"
            aria-label="Về trang chủ"
            className="order-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-[#f5c16c]/35 bg-[#1a141c]/85 text-[#ffd98a] shadow-lg backdrop-blur-md transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd98a] sm:h-10 sm:w-auto sm:px-3"
          >
            <Home className="h-4 w-4" />
            <span className="ml-1.5 hidden text-xs font-semibold sm:inline">
              Trang chủ
            </span>
          </Link>

          <div
            role="region"
            aria-label="Bộ lọc nhà"
            className="order-3 -mx-3 flex w-[calc(100%+1.5rem)] shrink-0 snap-x snap-mandatory scroll-px-3 gap-1.5 overflow-x-auto px-3 py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:order-2 sm:mx-0 sm:w-auto sm:min-w-0 sm:flex-1 sm:shrink sm:scroll-px-0 sm:px-0"
          >
              {DISTRICT_FILTERS.map((tab) => {
                const active = district === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setDistrict(tab.id);
                      setSearchQuery('');
                    }}
                    className={`shrink-0 snap-start cursor-pointer whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur-md transition active:scale-96 ${
                      active
                        ? 'border-[#ffd98a] bg-[#c83e26] text-[#fff8eb] shadow-[0_4px_16px_rgba(200,62,38,0.45)]'
                        : 'border-[#f5c16c]/25 bg-[#161822]/78 text-[#e8d9cc] hover:border-[#f5c16c]/55'
                    }`}
                  >
                    <span aria-hidden="true" className="mr-1">
                      {tab.badge}
                    </span>
                    <span>
                      {tab.shortLabel}
                      {tab.id === 'all' ? ` (${enrichedHouses.length})` : ''}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() =>
                  setCameraMode((m) =>
                    m === 'overview' ? 'inspect' : 'overview'
                  )
                }
                className="shrink-0 snap-start cursor-pointer whitespace-nowrap rounded-full border border-[#f5c16c]/30 bg-[#161822]/78 px-3 py-1.5 text-xs font-medium text-[#ffd98a] backdrop-blur-md transition active:scale-96"
              >
                <Eye className="mr-1 inline h-3.5 w-3.5" />
                {cameraMode === 'overview' ? 'Toàn cảnh' : 'Gần nhà'}
              </button>
          </div>

          <div className="order-2 flex shrink-0 items-center gap-1.5 sm:order-3">
            <button
              ref={searchButtonRef}
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-expanded={searchOpen}
              aria-label="Tìm tên gia chủ"
              className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-2xl border backdrop-blur-md transition active:scale-95 sm:h-10 sm:w-10 ${
                searchOpen || searchQuery
                  ? 'border-[#ffd98a] bg-[#c83e26] text-[#fff8eb]'
                  : 'border-[#f5c16c]/35 bg-[#1a141c]/85 text-[#ffd98a]'
              }`}
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() =>
                setAmbience((a) =>
                  a === 'dem-den-long' ? 'chieu-xuan' : 'dem-den-long'
                )
              }
              aria-label="Đổi ánh sáng chạng vạng / hoàng hôn"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-2xl border border-[#f5c16c]/35 bg-[#1a141c]/85 text-[#ffd98a] backdrop-blur-md transition active:scale-95 sm:h-10 sm:w-10"
            >
              {ambience === 'dem-den-long' ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </button>

            <Link
              href="/#tao-phong-tet"
              className="tet-btn-primary inline-flex h-9 shrink-0 items-center gap-1 rounded-2xl px-3 text-xs font-bold sm:h-10 sm:px-3.5"
            >
              <Plus className="h-3.5 w-3.5 text-[#ffd98a]" />
              <span className="hidden sm:inline">Tạo nhà Tết</span>
              <span className="sm:hidden">Tạo nhà</span>
            </Link>

            <div className="hidden sm:block">
              <TetMusicControl />
            </div>
          </div>
        </div>

        {searchOpen && (
          <div
            ref={searchContainerRef}
            className="pointer-events-auto mt-2 flex max-w-md items-center gap-2 rounded-2xl border border-[#f5c16c]/40 bg-[#18141e]/94 p-2 shadow-xl backdrop-blur-lg"
          >
            <Search className="ml-1.5 h-4 w-4 shrink-0 text-[#ffd98a]" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên gia chủ..."
              className="min-w-0 flex-1 bg-transparent text-base text-[#fff8eb] placeholder:text-[#b0a2aa] focus:outline-none sm:text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Xóa tìm kiếm"
                className="rounded-xl p-1.5 text-[#d8bfc4] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </header>

      {/* BOTTOM SELECTED REAL HOUSE CARD */}
      <section
        aria-label="Ngôi nhà đang xem"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-30 mx-auto max-w-lg px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))] sm:px-5"
      >
        {enrichedHouses.length === 0 ? (
          <div className="tet-glass pointer-events-auto flex flex-col items-center gap-2.5 rounded-3xl p-4 text-center">
            <p className="font-serif text-base font-bold text-[#ffd98a]">
              Khu phố đang chờ ngôi nhà đầu tiên thắp đèn đón xuân
            </p>
            <p className="text-xs text-[#d8bfc4]">
              Hãy dựng gian phòng Tết của bạn để thắp sáng góc phố đầu tiên và nhận lời chúc từ mọi người.
            </p>
            <Link
              href="/#tao-phong-tet"
              className="tet-btn-primary inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-bold"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#ffd98a]" />
              <span>Tạo nhà Tết của tôi ngay</span>
            </Link>
          </div>
        ) : selectedHouse && selectedProgress ? (
          <div className="tet-glass pointer-events-auto rounded-3xl p-3">
            <div className="flex items-center justify-between gap-2">
              {visibleHouses.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleStepHouse(-1)}
                  aria-label="Nhà trước"
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-2xl border border-[#f5c16c]/30 bg-[#180d13]/80 text-[#ffd98a] transition active:scale-95"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="truncate font-serif text-[15px] font-bold text-[#fff6e5] sm:text-base">
                    Nhà của {selectedHouse.ownerName}{' '}
                    <span className="text-xs font-normal">
                      {THEME_MAP[selectedHouse.theme].blossomEmoji}
                    </span>
                  </h2>
                  <span className="shrink-0 whitespace-nowrap rounded-full border border-[#f5c16c]/40 bg-[#c83e26]/35 px-2.5 py-0.5 text-[11px] font-bold text-[#ffd98a]">
                    🧧 {selectedHouse.wishCount} lời chúc
                  </span>
                </div>

                <p className="mt-0.5 truncate text-[11px] text-[#d8bfc4]">
                  {selectedHouse.isOwnHouse ? (
                    <>
                      <strong className="text-[#ffe6b3]">Nhà của bạn</strong> •{' '}
                    </>
                  ) : null}
                  Cấp {selectedProgress.tier}: {selectedProgress.meta.tierName}
                </p>
              </div>

              {visibleHouses.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleStepHouse(1)}
                  aria-label="Nhà kế tiếp"
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-2xl border border-[#f5c16c]/30 bg-[#180d13]/80 text-[#ffd98a] transition active:scale-95"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="mt-2 flex items-center gap-2.5">
              <div className="min-w-0 flex-1">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#140a10]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#d9481e] via-[#ff9838] to-[#ffd98a] transition-all duration-300"
                    style={{ width: `${selectedProgress.progressPercent}%` }}
                  />
                </div>
                <p className="mt-1 truncate text-[10.5px] text-[#cbb6bc]">
                  {selectedProgress.nextMeta
                    ? `Thêm ${selectedProgress.wishesToNext} lời chúc để lên Cấp ${selectedProgress.nextMeta.tier} (${selectedProgress.nextMeta.tierName})`
                    : 'Cấp 6 tối đa — Biệt phủ phố cổ bề thế & rực rỡ nhất khu phố'}
                </p>
              </div>

              <Link
                href={getHousePath(selectedHouse.slug, selectedHouse.ownerName)}
                className="tet-btn-primary inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl px-4 py-2 text-xs font-bold"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#ffd98a]" />
                <span>
                  {selectedHouse.isOwnHouse ? 'Vào nhà của tôi' : 'Ghé chúc Tết'}
                </span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="tet-glass pointer-events-auto rounded-3xl p-3.5 text-center text-xs text-[#e6cfd4]">
            Không có ngôi nhà nào khớp bộ lọc này.{' '}
            <button
              type="button"
              onClick={() => {
                setDistrict('all');
                setSearchQuery('');
              }}
              className="ml-1 cursor-pointer font-bold text-[#ffd98a] underline"
            >
              Xem tất cả ({enrichedHouses.length})
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

export default NeighborhoodExperience;
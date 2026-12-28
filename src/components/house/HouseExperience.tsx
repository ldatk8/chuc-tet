'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  Gift,
  Globe,
  Home,
  KeyRound,
  List,
  Lock,
  Play,
  Settings,
  Share2,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { TetMusicControl } from '@/components/audio/TetMusicControl';
import { LivingRoomViewport } from '@/components/room3d/LivingRoomViewport';
import { TET_ITEM_MAP } from '@/lib/tet-items';
import { computeTotalPages, getTakenFixedItems } from '@/lib/room-slots';
import type {
  CozyLevel,
  LuckyMoneyResult,
  PublicHouseDTO,
  PublicWishDTO,
} from '@/types/house';
import { LuckyEnvelopeModal } from './LuckyEnvelopeModal';
import { OwnerLoginModal, OwnerSettingsModal } from './OwnerModals';
import { ReadWishModal } from './ReadWishModal';
import { SendWishModal } from './SendWishModal';
import { ShareModal } from './ShareModal';
import { COZY_META, formatVietnameseDate, THEME_MAP } from './ui-meta';

interface HouseExperienceProps {
  initialHouse: PublicHouseDTO;
  initialWishes: PublicWishDTO[];
}

export function HouseExperience({
  initialHouse,
  initialWishes,
}: HouseExperienceProps) {
  const [house, setHouse] = useState<PublicHouseDTO>(initialHouse);
  const [wishes, setWishes] = useState<PublicWishDTO[]>(initialWishes);
  const [activePage, setActivePage] = useState<number>(0);

  // Modals & drawers
  const [sendOpen, setSendOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [selectedWishId, setSelectedWishId] = useState<string | null>(null);
  const [luckyMoney, setLuckyMoney] = useState<LuckyMoneyResult | null>(null);
  const [recentWish, setRecentWish] = useState<PublicWishDTO | null>(null);
  const [luckyOpen, setLuckyOpen] = useState(false);

  // Replay mode
  const [replayVisibleCount, setReplayVisibleCount] = useState<number | null>(
    null
  );
  const replayTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Track whether Giao thừa has passed (hydration-safe)
  const [isAfterGiaoThua, setIsAfterGiaoThua] = useState(false);

  useEffect(() => {
    const unlockMs = new Date(house.unlockAt).getTime();
    if (Number.isNaN(unlockMs)) {
      return;
    }

    const checkUnlock = () => {
      const unlocked = Date.now() >= unlockMs;
      setIsAfterGiaoThua(unlocked);
      return unlocked;
    };

    const initialTimer = window.setTimeout(() => {
      if (checkUnlock()) {
        window.clearInterval(intervalId);
      }
    }, 0);

    const remainingMs = Math.max(0, unlockMs - Date.now());
    const exactTimer =
      remainingMs > 0 && remainingMs <= 2_147_483_647
        ? window.setTimeout(checkUnlock, remainingMs + 50)
        : null;

    const intervalId = window.setInterval(() => {
      if (checkUnlock()) {
        window.clearInterval(intervalId);
      }
    }, 30_000);

    return () => {
      window.clearTimeout(initialTimer);
      if (exactTimer !== null) {
        window.clearTimeout(exactTimer);
      }
      window.clearInterval(intervalId);
    };
  }, [house.unlockAt]);

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);

  const totalPages = useMemo(() => {
    const computed = computeTotalPages(wishes);
    return Math.max(1, computed, house.totalPages);
  }, [wishes, house.totalPages]);

  const takenFixedItems = useMemo(() => getTakenFixedItems(wishes), [wishes]);

  const safeActivePage = Math.min(activePage, Math.max(0, totalPages - 1));

  const selectedWish = useMemo(
    () => wishes.find((wish) => wish.id === selectedWishId) ?? null,
    [wishes, selectedWishId]
  );

  const cozyMeta = COZY_META[house.cozyLevel];
  const themeMeta = THEME_MAP[house.theme];

  const showToast = useCallback((text: string) => {
    setToast(text);
    setTimeout(() => {
      setToast((current) => (current === text ? null : current));
    }, 3200);
  }, []);

  // Cleanup replay interval on unmount
  useEffect(() => {
    return () => {
      if (replayTimerRef.current !== null) {
        clearInterval(replayTimerRef.current);
      }
    };
  }, []);

  const stopReplay = useCallback(() => {
    if (replayTimerRef.current !== null) {
      clearInterval(replayTimerRef.current);
      replayTimerRef.current = null;
    }
    setReplayVisibleCount(null);
  }, []);

  const startReplay = useCallback(() => {
    if (!isAfterGiaoThua) {
      return;
    }
    if (wishes.length === 0) {
      showToast('Chưa có lời chúc nào để phát lại. Hãy gửi lời chúc đầu tiên!');
      return;
    }
    stopReplay();
    setSelectedWishId(null);
    setReplayVisibleCount(0);

    const firstWishPage = wishes[0]?.placements[0]?.pageIndex ?? 0;
    setActivePage(firstWishPage);

    let count = 0;
    replayTimerRef.current = setInterval(() => {
      count += 1;
      if (count > wishes.length) {
        stopReplay();
        showToast('Đã phát lại trọn vẹn mọi lời chúc Tết!');
        return;
      }

      const arrivingWish = wishes[count - 1];
      const arrivingPage = arrivingWish?.placements[0]?.pageIndex ?? 0;
      setActivePage(arrivingPage);
      setReplayVisibleCount(count);
    }, 650);
  }, [isAfterGiaoThua, wishes, stopReplay, showToast]);

  const refreshHouseFromServer = useCallback(
    async (toastMessage?: string) => {
      try {
        const response = await fetch(
          `/api/houses/${encodeURIComponent(house.slug)}`,
          { cache: 'no-store' }
        );
        if (!response.ok) {
          return;
        }
        const data = (await response.json()) as {
          house?: PublicHouseDTO;
          wishes?: PublicWishDTO[];
        };
        if (data.house) {
          setHouse(data.house);
        }
        if (data.wishes) {
          setWishes(data.wishes);
        }
        if (toastMessage) {
          showToast(toastMessage);
        }
      } catch {
        // Keep current state gracefully.
      }
    },
    [house.slug, showToast]
  );

  const handleWishCreated = useCallback(
    (payload: {
      wish: PublicWishDTO;
      luckyMoney: LuckyMoneyResult;
      wishCount: number;
      cozyLevel: CozyLevel;
    }) => {
      stopReplay();
      setWishes((prev) => {
        const next = [...prev, payload.wish];
        const nextTotalPages = computeTotalPages(next);
        setHouse((prevHouse) => ({
          ...prevHouse,
          wishCount: payload.wishCount,
          cozyLevel: payload.cozyLevel,
          totalPages: Math.max(1, nextTotalPages),
        }));
        return next;
      });
      const targetPage = payload.wish.placements[0]?.pageIndex ?? 0;
      setActivePage(targetPage);
      setSendOpen(false);
      setRecentWish(payload.wish);
      setLuckyMoney(payload.luckyMoney);
      setLuckyOpen(true);
    },
    [stopReplay]
  );

  const handleWishDeleted = useCallback(
    (wishId: string, wishCount: number, cozyLevel: CozyLevel) => {
      stopReplay();
      setWishes((prev) => {
        const next = prev.filter((item) => item.id !== wishId);
        const nextTotalPages = computeTotalPages(next);
        setHouse((prevHouse) => ({
          ...prevHouse,
          wishCount,
          cozyLevel,
          totalPages: Math.max(1, nextTotalPages),
        }));
        return next;
      });
      setSelectedWishId(null);
      showToast('Đã xóa lời chúc khỏi gian phòng.');
    },
    [stopReplay, showToast]
  );

  const handleSelectWish = useCallback((wish: PublicWishDTO) => {
    setSelectedWishId(wish.id);
    const wishPage = wish.placements[0]?.pageIndex ?? 0;
    setActivePage(wishPage);
    setListOpen(false);
  }, []);

  const isReplaying = replayVisibleCount !== null;

  return (
    <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-[#1c0d14]">
      {/* Ambient backdrop glow behind 3D canvas */}
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_0%,rgba(245,193,108,0.16),transparent_65%),radial-gradient(ellipse_60%_50%_at_80%_90%,rgba(214,40,40,0.16),transparent_65%)]"
        aria-hidden="true"
      />

      {/* Full-screen 3D Living Room Stage */}
      <div className="absolute inset-0 z-0">
        <LivingRoomViewport
          theme={house.theme}
          cozyLevel={house.cozyLevel}
          wishes={wishes}
          activePage={safeActivePage}
          replayVisibleCount={replayVisibleCount}
          selectedWishId={selectedWishId}
          recentWishId={recentWish?.id ?? null}
          onSelectWish={handleSelectWish}
          deferMountMs={120}
          posterSrc="/preview-room-v2.jpg"
          paused={
            sendOpen ||
            luckyOpen ||
            Boolean(selectedWish) ||
            shareOpen ||
            loginOpen ||
            settingsOpen ||
            listOpen
          }
        />
      </div>

      {/* Top Navigation Bar */}
      <header className="pointer-events-none relative z-20 flex items-center justify-between gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5 sm:pt-4">
        <Link
          href="/"
          className="tet-glass pointer-events-auto inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold text-[#ffd98a] transition hover:border-[#f5c16c]/55 sm:text-sm"
        >
          <span aria-hidden="true" className="text-base leading-none">
            🏮
          </span>
          <span className="hidden sm:inline">Nhà Tết Sum Vầy</span>
          <span className="sm:hidden">Trang chủ</span>
        </Link>

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <TetMusicControl />

          {house.isOwner ? (
            <>
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="tet-glass inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-[#f7e7d8] transition hover:border-[#f5c16c]/55"
              >
                <Share2 className="h-3.5 w-3.5 text-[#ffd98a]" />
                <span className="hidden sm:inline">Chia sẻ & QR</span>
              </button>

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="tet-glass inline-flex cursor-pointer items-center gap-1.5 rounded-full border-[#f5c16c]/50 px-3 py-2 text-xs font-semibold text-[#ffd98a] transition hover:border-[#f5c16c]"
              >
                <Settings className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Cài đặt phòng</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/#tao-phong-tet"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#f5c16c]/55 bg-[#a61921]/85 px-3 py-2 text-xs font-semibold text-[#fff6e5] shadow-[0_6px_18px_rgba(166,25,33,0.35)] backdrop-blur-md transition hover:bg-[#c21e28]"
              >
                <Home className="h-3.5 w-3.5 text-[#ffd98a]" />
                <span className="whitespace-nowrap">Tạo nhà riêng</span>
              </Link>

              <button
                type="button"
                onClick={() => setLoginOpen(true)}
                className="tet-glass inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-[#f7e7d8] transition hover:border-[#f5c16c]/55"
              >
                <KeyRound className="h-3.5 w-3.5 text-[#ffd98a]" />
                <span className="hidden sm:inline">Đăng nhập chủ nhà</span>
              </button>
            </>
          )}
        </div>
      </header>

      {/* Center Floating Title & Cozy Badge */}
      <div className="pointer-events-none relative z-10 mx-auto mt-2 flex max-w-xl flex-col items-center px-4 text-center sm:mt-3">
        <div className="pointer-events-auto inline-flex flex-wrap items-center justify-center gap-1.5 rounded-full border border-[#f5c16c]/35 bg-[#200d15]/75 px-3 py-1 text-[11px] font-medium text-[#ffe3a3] backdrop-blur-md">
          <span>{themeMeta.blossomEmoji}</span>
          <span>{cozyMeta.label}</span>
          {!isAfterGiaoThua && (
            <>
              <span className="opacity-50">•</span>
              <span className="inline-flex items-center gap-1 text-[#ffc8d7]">
                <Lock className="h-3 w-3" />
                Mở lúc Giao thừa
              </span>
            </>
          )}
          {house.isOwner && (
            <>
              <span className="opacity-50">•</span>
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                <span aria-hidden="true">👑</span>
                Chủ nhà
              </span>
            </>
          )}
        </div>

        <h1 className="mt-1.5 font-serif text-2xl font-bold tracking-tight text-[#fff6e5] drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)] sm:text-4xl">
          {house.title}
        </h1>

        <div className="pointer-events-auto mt-2 flex flex-wrap items-center justify-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f5c16c]/25 bg-[#1d0b13]/75 px-3 py-1 text-xs font-medium text-[#f7e7d8] backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-[#ffd98a]" />
            <span>{house.wishCount} lời chúc</span>
          </span>

          {house.isOwner && (
            <>
              {isAfterGiaoThua &&
                (!isReplaying ? (
                  <button
                    type="button"
                    onClick={startReplay}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#f5c16c]/40 bg-[#2a111a]/80 px-3 py-1 text-xs font-semibold text-[#ffd98a] backdrop-blur-md transition hover:border-[#f5c16c] hover:bg-[#3a1624]"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    <span>Phát lại</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopReplay}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rose-300/60 bg-[#9e141c]/90 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-[#b81d24]"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    <span>
                      Đang phát lại ({replayVisibleCount}/{wishes.length}) • Dừng
                    </span>
                  </button>
                ))}

              <button
                type="button"
                onClick={() => setListOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#f5c16c]/30 bg-[#1d0b13]/75 px-3 py-1 text-xs font-medium text-[#f7e7d8] backdrop-blur-md transition hover:border-[#f5c16c]/60"
              >
                <List className="h-3.5 w-3.5 text-[#ffd98a]" />
                <span>Danh sách</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Spacer allowing open interaction with 3D diorama */}
      <div className="pointer-events-none flex-1" />

      {/* Bottom Controls: Pagination + Primary CTA */}
      <footer className="pointer-events-none relative z-20 flex flex-col items-center gap-2.5 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-5">
        {totalPages > 1 && (
          <div className="tet-glass pointer-events-auto inline-flex items-center gap-2 rounded-full px-2 py-1">
            <button
              type="button"
              disabled={safeActivePage <= 0}
              onClick={() => setActivePage((p) => Math.max(0, Math.min(p, totalPages - 1) - 1))}
              aria-label="Trang trước"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#ffd98a] transition hover:bg-[#f5c16c]/15 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[82px] text-center text-xs font-semibold text-[#fff6e5]">
              Trang {safeActivePage + 1} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safeActivePage >= totalPages - 1}
              onClick={() =>
                setActivePage((p) => Math.min(totalPages - 1, p + 1))
              }
              aria-label="Trang sau"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#ffd98a] transition hover:bg-[#f5c16c]/15 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="pointer-events-auto flex flex-col items-center gap-1.5">
          {house.isOwner ? (
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="tet-btn-primary animate-glow-pulse inline-flex cursor-pointer items-center gap-2.5 rounded-full px-7 py-3.5 text-sm font-bold shadow-2xl sm:px-9 sm:py-4 sm:text-base"
            >
              <Share2 className="h-5 w-5 text-[#ffd98a]" />
              <span>Chia sẻ link mời chúc Tết</span>
              <span aria-hidden="true">→</span>
            </button>
          ) : (
            <>
              {house.isAcceptingWishes ? (
                <button
                  type="button"
                  onClick={() => setSendOpen(true)}
                  className="tet-btn-primary animate-glow-pulse inline-flex cursor-pointer items-center gap-2.5 rounded-full px-7 py-3.5 text-sm font-bold shadow-2xl sm:px-9 sm:py-4 sm:text-base"
                >
                  <Gift className="h-5 w-5 text-[#ffd98a]" />
                  <span>Gửi lời chúc Tết</span>
                  <span aria-hidden="true">→</span>
                </button>
              ) : (
                <div className="flex flex-col items-center gap-1.5">
                  <button
                    type="button"
                    disabled
                    className="inline-flex cursor-not-allowed items-center gap-2 rounded-full border border-[#f5c16c]/25 bg-[#2a111a]/85 px-7 py-3.5 text-sm font-semibold text-[#d8bfc4] opacity-80"
                  >
                    <Lock className="h-4 w-4" />
                    <span>Gia chủ tạm đóng sổ lời chúc</span>
                  </button>
                </div>
              )}

              <Link
                href="/#tao-phong-tet"
                className="tet-glass inline-flex items-center gap-1.5 rounded-full border-[#f5c16c]/45 px-4 py-1.5 text-xs font-semibold text-[#ffd98a] transition hover:border-[#ffd98a] hover:bg-[#3a1624]/90"
              >
                <Home className="h-3.5 w-3.5" />
                <span>Tạo nhà của riêng mình</span>
              </Link>
            </>
          )}
        </div>
      </footer>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="tet-glass animate-fade-up pointer-events-none fixed top-20 left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-2 text-center text-xs font-medium text-[#ffe6b0] shadow-xl sm:text-sm"
        >
          {toast}
        </div>
      )}

      {/* Collapsible Wish List Drawer (Owner only) */}
      {house.isOwner && listOpen && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-black/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Danh sách lời chúc"
          onClick={() => setListOpen(false)}
        >
          <aside
            className="tet-glass flex h-full w-full max-w-sm flex-col rounded-l-3xl border-r-0 p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-[#f5c16c]/20 pb-3">
              <div>
                <h2 className="font-serif text-lg font-bold text-[#ffd98a]">
                  Danh sách lời chúc
                </h2>
                <p className="text-xs text-[#d8bfc4]">
                  {wishes.length} lời chúc đã đặt vào gian phòng
                </p>
              </div>
              <button
                type="button"
                onClick={() => setListOpen(false)}
                aria-label="Đóng danh sách"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#f5c16c]/25 bg-[#2a111a]/70 text-[#f5dec9] hover:border-[#f5c16c]/60"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {wishes.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center px-4 text-center">
                <p className="mb-2 text-3xl" aria-hidden="true">
                  🧧
                </p>
                <p className="mb-1 text-sm font-semibold text-[#fff6e5]">
                  Chưa có lời chúc nào
                </p>
                <p className="mb-4 text-xs leading-relaxed text-[#cbb0b6]">
                  Chia sẻ link hoặc mã QR gian phòng để bạn bè và người thân
                  ghé thăm gửi lời chúc Tết nhé!
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setListOpen(false);
                    setShareOpen(true);
                  }}
                  className="tet-btn-primary inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold"
                >
                  <Share2 className="h-3.5 w-3.5 text-[#ffd98a]" />
                  <span>Chia sẻ & lấy mã QR</span>
                </button>
              </div>
            ) : (
              <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
                {wishes.map((wish) => {
                  const firstPlacement = wish.placements[0];
                  const isSelected = wish.id === selectedWishId;
                  return (
                    <button
                      key={wish.id}
                      type="button"
                      onClick={() => handleSelectWish(wish)}
                      className={`w-full cursor-pointer rounded-2xl border p-3.5 text-left transition ${
                        isSelected
                          ? 'border-[#f5c16c] bg-[#f5c16c]/15'
                          : 'border-[#f5c16c]/18 bg-[#1a0a11]/70 hover:border-[#f5c16c]/50'
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-[#fff6e5]">
                          {wish.senderName}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 text-[10px] text-[#d8bfc4]">
                          {wish.isPublic ? (
                            <Globe className="h-3 w-3 text-[#ffd98a]" />
                          ) : (
                            <Lock className="h-3 w-3 text-[#f6b2c5]" />
                          )}
                          Trang {(firstPlacement?.pageIndex ?? 0) + 1}
                        </span>
                      </div>

                      <div className="mb-1.5 flex flex-wrap gap-1.5">
                        {wish.placements.map((placement, index) => {
                          const meta = TET_ITEM_MAP[placement.itemType];
                          return (
                            <span
                              key={`${wish.id}-${index}`}
                              className="inline-flex items-center gap-1 rounded-full bg-[#2c121c] px-2 py-0.5 text-[11px] text-[#ffe3a3]"
                            >
                              <span aria-hidden="true">{meta.emoji}</span>
                              <span>{meta.name}</span>
                            </span>
                          );
                        })}
                      </div>

                      <p className="line-clamp-2 text-xs leading-relaxed text-[#d9c1c6]">
                        {wish.canRead && wish.message !== null
                          ? wish.message
                          : wish.isTimeLocked
                            ? '🔒 Đang chờ khoảnh khắc Giao thừa để mở'
                            : '🔒 Lời chúc riêng tư dành cho gia chủ'}
                      </p>
                      <p className="mt-1.5 text-[10px] text-[#b4969d]">
                        {formatVietnameseDate(wish.createdAt)}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Modals */}
      {!house.isOwner && (
        <SendWishModal
          open={sendOpen}
          slug={house.slug}
          ownerName={house.ownerName}
          takenFixedItems={takenFixedItems}
          onClose={() => setSendOpen(false)}
          onSuccess={handleWishCreated}
        />
      )}

      <LuckyEnvelopeModal
        open={luckyOpen}
        luckyMoney={luckyMoney}
        houseTitle={house.title}
        ownerName={house.ownerName}
        recentWish={recentWish}
        onClose={() => setLuckyOpen(false)}
      />

      <ReadWishModal
        wish={selectedWish}
        house={house}
        onClose={() => setSelectedWishId(null)}
        onOpenOwnerLogin={() => setLoginOpen(true)}
        onDeleted={handleWishDeleted}
      />

      {house.isOwner && (
        <ShareModal
          open={shareOpen}
          slug={house.slug}
          houseTitle={house.title}
          onClose={() => setShareOpen(false)}
        />
      )}

      <OwnerLoginModal
        open={loginOpen}
        slug={house.slug}
        googleAuthEnabled={house.googleAuthEnabled}
        onClose={() => setLoginOpen(false)}
        onSuccess={() => {
          setSendOpen(false);
          return refreshHouseFromServer(
            'Đã mở khóa quyền chủ nhà! Bạn có thể đọc lời chúc riêng tư.'
          );
        }}
      />

      <OwnerSettingsModal
        open={settingsOpen}
        house={house}
        onClose={() => setSettingsOpen(false)}
        onUpdated={(updatedHouse) => {
          setHouse(updatedHouse);
          showToast('Đã cập nhật cài đặt gian phòng Tết!');
        }}
        onLoggedOut={() => {
          stopReplay();
          setListOpen(false);
          setShareOpen(false);
          return refreshHouseFromServer(
            'Đã thoát quyền chủ nhà — bạn đang xem phòng với vai trò khách.'
          );
        }}
      />
    </div>
  );
}

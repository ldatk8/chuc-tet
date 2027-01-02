'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Gift,
  Globe,
  Home,
  KeyRound,
  List,
  Lock,
  Settings,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import { TetMusicControl } from '@/components/audio/TetMusicControl';
import { LivingRoomViewport } from '@/components/room3d/LivingRoomViewport';
import {
  CAMERA_PRESET_OPTIONS,
  type CameraPresetId,
  type RoomSnapshotCaptureFn,
  type RoomSnapshotResult,
} from '@/components/room3d/types';
import {
  createDemoGiaoThuaWishes,
  preloadGiaoThuaAssets,
} from '@/lib/giao-thua';
import { setGiaoThuaSfxMuted, unlockGiaoThuaSfx } from '@/lib/giao-thua-sfx';
import { recordVisitedHouseSlug } from '@/lib/neighborhood';
import { TET_ITEM_MAP } from '@/lib/tet-items';
import { computeTotalPages, getTakenFixedItems } from '@/lib/room-slots';
import type {
  CozyLevel,
  LuckyMoneyResult,
  PublicHouseDTO,
  PublicWishDTO,
} from '@/types/house';
import type {
  CinemaInitialPhase,
  CinemaMode,
} from './GiaoThuaCinemaModal';
import {
  READ_CARD_SIZES,
  SEND_CARD_PREVIEW_SIZES,
  preloadCardTemplateImage,
  preloadGiaoThuaCinemaModal,
  preloadOwnerLoginModal,
  preloadOwnerSettingsModal,
  preloadReadWishModal,
  preloadSendWishModal,
  preloadShareModal,
  preloadWishCardsForPage,
  scheduleBackgroundTask,
} from '@/lib/predictive-preload';

const SendWishModal = dynamic(() => import('./SendWishModal'), { ssr: false });
const LuckyEnvelopeModal = dynamic(() => import('./LuckyEnvelopeModal'), {
  ssr: false,
});
const ReadWishModal = dynamic(() => import('./ReadWishModal'), { ssr: false });
const ShareModal = dynamic(() => import('./ShareModal'), { ssr: false });
const OwnerLoginModal = dynamic(() => import('./OwnerLoginModal'), {
  ssr: false,
});
const OwnerSettingsModal = dynamic(() => import('./OwnerSettingsModal'), {
  ssr: false,
});
const GiaoThuaCinemaModal = dynamic(() => import('./GiaoThuaCinemaModal'), {
  ssr: false,
});
import { formatVietnameseDate } from './ui-meta';

interface HouseExperienceProps {
  initialHouse: PublicHouseDTO;
  initialWishes: PublicWishDTO[];
  initialPreviewWishes?: PublicWishDTO[];
}

export function HouseExperience({
  initialHouse,
  initialWishes,
  initialPreviewWishes,
}: HouseExperienceProps) {
  const [house, setHouse] = useState<PublicHouseDTO>(initialHouse);
  const [wishes, setWishes] = useState<PublicWishDTO[]>(initialWishes);
  const [previewWishes, setPreviewWishes] = useState<PublicWishDTO[] | null>(
    initialPreviewWishes ?? null
  );
  const [activePage, setActivePage] = useState<number>(0);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('overview');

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

  // Giao thừa Cinema & Poster Studio state
  const [cinemaOpen, setCinemaOpen] = useState(false);
  const [cinemaMode, setCinemaMode] = useState<CinemaMode>('live');
  const [cinemaInitialPhase, setCinemaInitialPhase] =
    useState<CinemaInitialPhase>('countdown');
  const [cinemaLiveTargetMs, setCinemaLiveTargetMs] = useState<number | null>(
    null
  );
  const [roomSnapshot, setRoomSnapshot] = useState<RoomSnapshotResult | null>(
    null
  );
  const [isSyncingUnlockedData, setIsSyncingUnlockedData] = useState(false);
  const [approachingSeconds, setApproachingSeconds] = useState<number | null>(
    null
  );

  const captureSnapshotRef = useRef<RoomSnapshotCaptureFn | null>(null);
  const autoOpenedUnlockRef = useRef<string | null>(null);
  const midnightSyncedUnlockRef = useRef<string | null>(null);
  const wishesRef = useRef<PublicWishDTO[]>(wishes);

  useEffect(() => {
    wishesRef.current = wishes;
  }, [wishes]);

  useEffect(() => {
    recordVisitedHouseSlug(house.slug);
  }, [house.slug]);

  const handleSnapshotReady = useCallback(
    (capture: RoomSnapshotCaptureFn | null) => {
      captureSnapshotRef.current = capture;
    },
    []
  );

  // Track whether Giao thừa has passed (hydration-safe) + approaching 15s window
  const [isAfterGiaoThua, setIsAfterGiaoThua] = useState(false);

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);

  useLayoutEffect(() => {
    return () => {
      setListOpen(false);
      setToast(null);
    };
  }, []);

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


  const showToast = useCallback((text: string) => {
    setToast(text);
    setTimeout(() => {
      setToast((current) => (current === text ? null : current));
    }, 3200);
  }, []);

  const stopReplay = useCallback(() => {
    setCinemaOpen(false);
  }, []);

  const demoWishes = useMemo(() => {
    if (previewWishes && previewWishes.length > 0) {
      return previewWishes;
    }
    return createDemoGiaoThuaWishes(house.ownerName);
  }, [previewWishes, house.ownerName]);

  const launchGiaoThuaCinema = useCallback(
    (opts: {
      mode: CinemaMode;
      initialPhase: CinemaInitialPhase;
      liveTargetMs?: number | null;
    }) => {
      setGiaoThuaSfxMuted(false);
      void unlockGiaoThuaSfx();
      preloadGiaoThuaCinemaModal('imminent');
      const captured = captureSnapshotRef.current?.() ?? null;
      setRoomSnapshot(captured);
      setSelectedWishId(null);
      setListOpen(false);
      setCinemaMode(opts.mode);
      setCinemaInitialPhase(opts.initialPhase);
      setCinemaLiveTargetMs(opts.liveTargetMs ?? null);
      setCinemaOpen(true);
    },
    []
  );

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
          previewWishes?: PublicWishDTO[];
        };
        if (data.house) {
          setHouse(data.house);
        }
        if (data.wishes) {
          setWishes(data.wishes);
        }
        setPreviewWishes(data.previewWishes ?? null);
        if (toastMessage) {
          showToast(toastMessage);
        }
        return data.wishes ?? null;
      } catch {
        // Keep current state gracefully.
        return null;
      }
    },
    [house.slug, showToast]
  );

  // Synchronized midnight clock + approaching countdown + jittered anti-thundering-herd unlock fetch
  useEffect(() => {
    const unlockMs = new Date(house.unlockAt).getTime();
    if (Number.isNaN(unlockMs)) {
      return;
    }

    let jitterTimerId: number | null = null;
    let retryTimerId: number | null = null;
    let fastCountdownIntervalId: number | null = null;

    const triggerJitteredUnlockSync = () => {
      if (midnightSyncedUnlockRef.current === house.unlockAt) {
        return;
      }
      const hasLockedWishes = wishesRef.current.some(
        (wish) => wish.isTimeLocked || (house.isOwner && wish.message === null)
      );
      if (!hasLockedWishes) {
        midnightSyncedUnlockRef.current = house.unlockAt;
        return;
      }

      midnightSyncedUnlockRef.current = house.unlockAt;
      setIsSyncingUnlockedData(true);

      // Spread requests smoothly across 250ms..2200ms during the 3.4s fireworks climax
      const jitterMs = 250 + Math.floor(Math.random() * 1950);
      jitterTimerId = window.setTimeout(() => {
        void refreshHouseFromServer().then((freshWishes) => {
          const stillLocked =
            freshWishes?.some((wish) => wish.isTimeLocked) ?? false;
          if (stillLocked) {
            // Minor client/server clock skew guard: single retry 1.8s later
            retryTimerId = window.setTimeout(() => {
              void refreshHouseFromServer().finally(() => {
                setIsSyncingUnlockedData(false);
              });
            }, 1800);
          } else {
            setIsSyncingUnlockedData(false);
          }
        });
      }, jitterMs);
    };

    const checkUnlock = () => {
      const remainingMs = unlockMs - Date.now();
      if (remainingMs <= 0) {
        setIsAfterGiaoThua(true);
        setApproachingSeconds(null);
        if (fastCountdownIntervalId !== null) {
          window.clearInterval(fastCountdownIntervalId);
          fastCountdownIntervalId = null;
        }
        triggerJitteredUnlockSync();
        return true;
      }

      setIsAfterGiaoThua(false);

      if (remainingMs <= 15_000) {
        const secs = Math.ceil(remainingMs / 1000);
        setApproachingSeconds(secs);

        // Pre-warm chunk & assets before 00:00
        if (house.isOwner) {
          preloadGiaoThuaCinemaModal('imminent');
          preloadGiaoThuaAssets(wishesRef.current.map((w) => w.cardTemplate));
        }

        // Auto-open live countdown Cinema for owner in the final 10 seconds (once)
        if (
          house.isOwner &&
          secs <= 10 &&
          autoOpenedUnlockRef.current !== house.unlockAt
        ) {
          autoOpenedUnlockRef.current = house.unlockAt;
          launchGiaoThuaCinema({
            mode: 'live',
            initialPhase: 'countdown',
            liveTargetMs: unlockMs,
          });
        }

        if (fastCountdownIntervalId === null) {
          fastCountdownIntervalId = window.setInterval(checkUnlock, 500);
        }
      } else {
        setApproachingSeconds(null);
      }

      return false;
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
    const approachTimer =
      remainingMs > 15_000 && remainingMs - 15_000 <= 2_147_483_647
        ? window.setTimeout(checkUnlock, remainingMs - 14_800)
        : null;

    const intervalId = window.setInterval(() => {
      if (checkUnlock()) {
        window.clearInterval(intervalId);
      }
    }, 10_000);

    return () => {
      window.clearTimeout(initialTimer);
      if (exactTimer !== null) window.clearTimeout(exactTimer);
      if (approachTimer !== null) window.clearTimeout(approachTimer);
      if (jitterTimerId !== null) window.clearTimeout(jitterTimerId);
      if (retryTimerId !== null) window.clearTimeout(retryTimerId);
      if (fastCountdownIntervalId !== null) {
        window.clearInterval(fastCountdownIntervalId);
      }
      window.clearInterval(intervalId);
    };
  }, [house.unlockAt, house.isOwner, refreshHouseFromServer, launchGiaoThuaCinema]);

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
      setPreviewWishes((prev) => (prev ? prev.filter((item) => item.id !== wishId) : prev));
      setSelectedWishId(null);
      showToast('Đã xóa lời chúc khỏi gian phòng.');
    },
    [stopReplay, showToast]
  );

  const handleIntentWish = useCallback((wish: PublicWishDTO) => {
    preloadReadWishModal('imminent');
    preloadCardTemplateImage(wish.cardTemplate, READ_CARD_SIZES, 'imminent');
  }, []);

  const handleSelectWish = useCallback((wish: PublicWishDTO) => {
    preloadReadWishModal('imminent');
    preloadCardTemplateImage(wish.cardTemplate, READ_CARD_SIZES, 'imminent');
    setSelectedWishId(wish.id);
    const wishPage = wish.placements[0]?.pageIndex ?? 0;
    setActivePage(wishPage);
    setListOpen(false);
  }, []);

  const anticipateSendWish = useCallback(() => {
    preloadSendWishModal('imminent');
    preloadCardTemplateImage('thiep-01', SEND_CARD_PREVIEW_SIZES, 'intent');
  }, []);

  const anticipateShare = useCallback(() => {
    preloadShareModal('imminent');
  }, []);

  const anticipateSettings = useCallback(() => {
    preloadOwnerSettingsModal('imminent');
  }, []);

  const anticipateOwnerLogin = useCallback(() => {
    preloadOwnerLoginModal('imminent');
  }, []);

  const anticipateWishList = useCallback(() => {
    preloadReadWishModal('intent');
    preloadWishCardsForPage(wishes, safeActivePage, 'intent');
  }, [wishes, safeActivePage]);

  const anticipateGiaoThuaCinema = useCallback(() => {
    preloadGiaoThuaCinemaModal('imminent');
    const templates = isAfterGiaoThua
      ? wishes.map((w) => w.cardTemplate)
      : demoWishes.map((w) => w.cardTemplate);
    preloadGiaoThuaAssets(templates);
  }, [isAfterGiaoThua, wishes, demoWishes]);

  // Idle background preload of modals, card artwork & fonts so 00:00 opens with zero bottleneck
  useEffect(() => {
    return scheduleBackgroundTask(() => {
      if (house.isOwner) {
        preloadShareModal('idle');
        preloadGiaoThuaCinemaModal('idle');
        const templates =
          wishes.length > 0
            ? wishes.map((w) => w.cardTemplate)
            : demoWishes.map((w) => w.cardTemplate);
        preloadGiaoThuaAssets(templates);
      } else if (house.isAcceptingWishes) {
        preloadSendWishModal('idle');
      }
      if (wishes.length > 0) {
        preloadReadWishModal('idle');
        preloadWishCardsForPage(wishes, safeActivePage, 'idle');
      }
    }, 1100);
  }, [house.isOwner, house.isAcceptingWishes, wishes, demoWishes, safeActivePage]);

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
          selectedWishId={selectedWishId}
          recentWishId={recentWish?.id ?? null}
          onSelectWish={handleSelectWish}
          onIntentWish={handleIntentWish}
          onSnapshotReady={handleSnapshotReady}
          cameraPreset={cameraPreset}
          onCameraPresetChange={setCameraPreset}
          interactiveCamera={true}
          allowWheelZoom={true}
          deferMountMs={48}
          posterSrc={`/preview-room-${house.theme}.jpg`}
          paused={
            cinemaOpen ||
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
      <header className="pointer-events-none relative z-30 flex items-center justify-between gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5 sm:pt-4">
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <Link
            href="/"
            className="tet-glass inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-[#ffd98a] transition hover:border-[#f5c16c]/55 sm:px-3.5 sm:text-sm"
          >
            <Image
              src="/logo.jpg"
              alt=""
              width={20}
              height={20}
              className="h-5 w-5 shrink-0 rounded-full object-cover ring-1 ring-[#f5c16c]/50"
            />
            <span className="hidden sm:inline">Trang chủ</span>
          </Link>

          <Link
            href="/khu-pho"
            className="tet-glass inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-xs font-semibold text-[#f7e7d8] transition hover:border-[#f5c16c]/55 hover:text-[#ffd98a] sm:px-3.5"
          >
            <span aria-hidden="true" className="text-sm leading-none">
              🏘️
            </span>
            <span>Khu phố</span>
          </Link>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <TetMusicControl />

          {house.isOwner ? (
            <>
              <button
                type="button"
                onPointerEnter={anticipateShare}
                onTouchStart={anticipateShare}
                onFocus={anticipateShare}
                onClick={() => setShareOpen(true)}
                className="tet-glass inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-[#f7e7d8] transition hover:border-[#f5c16c]/55"
              >
                <Share2 className="h-3.5 w-3.5 text-[#ffd98a]" />
                <span className="hidden sm:inline">Chia sẻ & QR</span>
              </button>

              <button
                type="button"
                onPointerEnter={anticipateSettings}
                onTouchStart={anticipateSettings}
                onFocus={anticipateSettings}
                onClick={() => setSettingsOpen(true)}
                className="tet-glass inline-flex cursor-pointer items-center gap-1.5 rounded-full border-[#f5c16c]/50 px-3 py-2 text-xs font-semibold text-[#ffd98a] transition hover:border-[#f5c16c]"
              >
                <Settings className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Cài đặt phòng</span>
              </button>
            </>
          ) : (
            <>
<button
                type="button"
                onPointerEnter={anticipateOwnerLogin}
                onTouchStart={anticipateOwnerLogin}
                onFocus={anticipateOwnerLogin}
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

      {/* Center Floating Title */}
      <div className="pointer-events-none relative z-10 mx-auto mt-2 flex max-w-xl flex-col items-center px-4 text-center sm:mt-3">
        <h1 className="font-serif text-2xl font-bold tracking-tight text-[#fff6e5] drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)] sm:text-4xl">
          Nhà của {house.ownerName}
        </h1>

        <div className="pointer-events-auto mt-2 flex flex-wrap items-center justify-center gap-2">
          <span className="inline-flex items-center rounded-full border border-[#f5c16c]/25 bg-[#1d0b13]/75 px-3 py-1 text-xs font-medium text-[#f7e7d8] backdrop-blur-md">
            <span>{house.wishCount} lời chúc</span>
          </span>

          {house.isOwner && (
            <>
              {isAfterGiaoThua ? (
                <>
                  <button
                    type="button"
                    onPointerEnter={anticipateGiaoThuaCinema}
                    onTouchStart={anticipateGiaoThuaCinema}
                    onFocus={anticipateGiaoThuaCinema}
                    onClick={() => {
                      if (wishes.length === 0) {
                        showToast(
                          'Chưa có lời chúc nào — đang mở bản xem thử để bạn trải nghiệm!'
                        );
                        launchGiaoThuaCinema({
                          mode: 'demo',
                          initialPhase: 'countdown',
                        });
                        return;
                      }
                      launchGiaoThuaCinema({
                        mode: 'live',
                        initialPhase: 'countdown',
                      });
                    }}
                    className="tet-btn-primary inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-lg"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#ffd98a]" />
                    <span>Mở tiệc Giao thừa</span>
                  </button>

                  <button
                    type="button"
                    onPointerEnter={anticipateGiaoThuaCinema}
                    onTouchStart={anticipateGiaoThuaCinema}
                    onFocus={anticipateGiaoThuaCinema}
                    onClick={() =>
                      launchGiaoThuaCinema({
                        mode: 'live',
                        initialPhase: 'outro',
                      })
                    }
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#f5c16c]/45 bg-[#2a111a]/82 px-3 py-1.5 text-xs font-semibold text-[#ffd98a] backdrop-blur-md transition hover:border-[#f5c16c] hover:bg-[#3a1624]"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <span>Ảnh kỷ niệm</span>
                  </button>
                </>
              ) : approachingSeconds !== null ? (
                <button
                  type="button"
                  onPointerEnter={anticipateGiaoThuaCinema}
                  onTouchStart={anticipateGiaoThuaCinema}
                  onFocus={anticipateGiaoThuaCinema}
                  onClick={() =>
                    launchGiaoThuaCinema({
                      mode: 'live',
                      initialPhase: 'countdown',
                      liveTargetMs: new Date(house.unlockAt).getTime(),
                    })
                  }
                  className="tet-btn-primary animate-glow-pulse inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#ffd98a]" />
                  <span>Giao thừa sau {approachingSeconds}s</span>
                </button>
              ) : process.env.NODE_ENV !== 'production' ? (
                <button
                  type="button"
                  onPointerEnter={anticipateGiaoThuaCinema}
                  onTouchStart={anticipateGiaoThuaCinema}
                  onFocus={anticipateGiaoThuaCinema}
                  onClick={() =>
                    launchGiaoThuaCinema({
                      mode: 'demo',
                      initialPhase: 'countdown',
                    })
                  }
                  className="inline-flex cursor-pointer items-center rounded-full border border-[#f5c16c]/45 bg-[#2a111a]/82 px-3 py-1.5 text-xs font-semibold text-[#ffd98a] backdrop-blur-md transition hover:border-[#f5c16c] hover:bg-[#3a1624]"
                >
                  <span>Xem thử Giao thừa</span>
                </button>
              ) : null}

              <button
                type="button"
                onPointerEnter={anticipateWishList}
                onTouchStart={anticipateWishList}
                onFocus={anticipateWishList}
                onClick={() => setListOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#f5c16c]/30 bg-[#1d0b13]/75 px-3 py-1.5 text-xs font-medium text-[#f7e7d8] backdrop-blur-md transition hover:border-[#f5c16c]/60"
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

      {/* Bottom Controls: Mobile Camera Presets + Pagination + Primary CTA */}
      <footer className="pointer-events-none relative z-20 flex flex-col items-center gap-2 px-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] sm:gap-2.5 sm:px-4 sm:pb-5">
        {/* Compact mobile-first camera focus pills for quick close-up inspection */}
        <div
          role="group"
          aria-label="Chọn góc nhìn phòng khách 3D"
          className="tet-glass pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full p-1"
        >
          {CAMERA_PRESET_OPTIONS.map((opt) => {
            const active = cameraPreset === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCameraPreset(opt.id)}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition sm:px-3 sm:text-xs ${
                  active
                    ? 'bg-[#b51c24] text-[#fff8eb] shadow-[0_0_12px_rgba(245,193,108,0.3)]'
                    : 'text-[#ecd7db] hover:bg-[#f5c16c]/12 hover:text-[#ffe3a3]'
                }`}
              >
                <span aria-hidden="true">{opt.emoji}</span>
                <span>{opt.shortLabel}</span>
              </button>
            );
          })}
        </div>
        {totalPages > 1 && (
          <div className="tet-glass pointer-events-auto inline-flex items-center gap-2 rounded-full px-2 py-1">
            <button
              type="button"
              disabled={safeActivePage <= 0}
              onPointerEnter={() =>
                preloadWishCardsForPage(wishes, Math.max(0, safeActivePage - 1), 'intent')
              }
              onTouchStart={() =>
                preloadWishCardsForPage(wishes, Math.max(0, safeActivePage - 1), 'intent')
              }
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
              onPointerEnter={() =>
                preloadWishCardsForPage(
                  wishes,
                  Math.min(totalPages - 1, safeActivePage + 1),
                  'intent'
                )
              }
              onTouchStart={() =>
                preloadWishCardsForPage(
                  wishes,
                  Math.min(totalPages - 1, safeActivePage + 1),
                  'intent'
                )
              }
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
              onPointerEnter={anticipateShare}
              onTouchStart={anticipateShare}
              onFocus={anticipateShare}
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
                  onPointerEnter={anticipateSendWish}
                  onTouchStart={anticipateSendWish}
                  onFocus={anticipateSendWish}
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
                      onPointerEnter={() => handleIntentWish(wish)}
                      onTouchStart={() => handleIntentWish(wish)}
                      onFocus={() => handleIntentWish(wish)}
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

      {/* Lazy-loaded Modals (mounted on demand, predictively preloaded on user intent) */}
      {!house.isOwner && sendOpen && (
        <SendWishModal
          open={sendOpen}
          slug={house.slug}
          ownerName={house.ownerName}
          takenFixedItems={takenFixedItems}
          onClose={() => setSendOpen(false)}
          onSuccess={handleWishCreated}
        />
      )}

      {luckyOpen && luckyMoney && (
        <LuckyEnvelopeModal
          open={luckyOpen}
          luckyMoney={luckyMoney}
          houseTitle={house.title}
          ownerName={house.ownerName}
          recentWish={recentWish}
          onClose={() => setLuckyOpen(false)}
        />
      )}

      {selectedWish && (
        <ReadWishModal
          wish={selectedWish}
          house={house}
          onClose={() => setSelectedWishId(null)}
          onOpenOwnerLogin={() => {
            anticipateOwnerLogin();
            setLoginOpen(true);
          }}
          onDeleted={handleWishDeleted}
        />
      )}

      {house.isOwner && shareOpen && (
        <ShareModal
          open={shareOpen}
          slug={house.slug}
          houseTitle={house.title}
          ownerName={house.ownerName}
          onClose={() => setShareOpen(false)}
        />
      )}

      {loginOpen && (
        <OwnerLoginModal
          open={loginOpen}
          slug={house.slug}
          ownerName={house.ownerName}
          googleAuthEnabled={house.googleAuthEnabled}
          onClose={() => setLoginOpen(false)}
          onSuccess={async () => {
            setSendOpen(false);
            await refreshHouseFromServer(
              'Đã mở khóa quyền chủ nhà! Bạn có thể đọc lời chúc riêng tư.'
            );
          }}
        />
      )}

      {settingsOpen && (
        <OwnerSettingsModal
          open={settingsOpen}
          house={house}
          onClose={() => setSettingsOpen(false)}
          onUpdated={(updatedHouse) => {
            setHouse(updatedHouse);
            showToast('Đã cập nhật cài đặt gian phòng Tết!');
          }}
          onLoggedOut={async () => {
            stopReplay();
            setPreviewWishes(null);
            setListOpen(false);
            setShareOpen(false);
            await refreshHouseFromServer(
              'Đã thoát quyền chủ nhà — bạn đang xem phòng với vai trò khách.'
            );
          }}
        />
      )}

      {house.isOwner && cinemaOpen && (
        <GiaoThuaCinemaModal
          open={cinemaOpen}
          mode={cinemaMode}
          initialPhase={cinemaInitialPhase}
          liveTargetUnlockMs={cinemaLiveTargetMs}
          house={house}
          wishes={cinemaMode === 'demo' ? demoWishes : wishes}
          roomSnapshot={roomSnapshot}
          activePage={safeActivePage}
          totalPages={totalPages}
          isSyncingUnlockedData={isSyncingUnlockedData}
          onClose={() => setCinemaOpen(false)}
        />
      )}
    </div>
  );
}

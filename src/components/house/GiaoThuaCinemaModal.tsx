'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  EyeOff,
  ImageDown,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  Share2,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useTetMusic } from '@/components/audio/TetMusicProvider';
import type { RoomSnapshotResult } from '@/components/room3d/types';
import { computeAutoPlayReadMs, preloadGiaoThuaAssets } from '@/lib/giao-thua';
import { getHousePath, getHouseUrl } from '@/lib/house-url';
import {
  playCountdownTick,
  playEnvelopeUnseal,
  playMidnightGong,
  unlockGiaoThuaSfx,
} from '@/lib/giao-thua-sfx';
import {
  canUseNativeFileShare,
  downloadImageFile,
  renderGiaoThuaPosterPng,
  renderGreetingCardPng,
  shareImageFileNative,
  type ExportedImageResult,
} from '@/lib/tet-image-export';
import { TET_ITEM_MAP } from '@/lib/tet-items';
import type { PublicHouseDTO, PublicWishDTO } from '@/types/house';
import {
  GiaoThuaFireworksCanvas,
  type FireworksIntensity,
  type GiaoThuaFireworksHandle,
} from './GiaoThuaFireworksCanvas';
import { ImageExportDialog } from './ImageExportDialog';
import { TetGreetingCard } from './TetGreetingCard';

export type CinemaMode = 'live' | 'demo';
export type CinemaInitialPhase = 'countdown' | 'celebration' | 'wishes' | 'outro';

interface GiaoThuaCinemaModalProps {
  open: boolean;
  mode: CinemaMode;
  initialPhase?: CinemaInitialPhase;
  /** If > Date.now(), runs live synchronized countdown to exact midnight */
  liveTargetUnlockMs?: number | null;
  house: PublicHouseDTO;
  wishes: PublicWishDTO[];
  roomSnapshot: RoomSnapshotResult | null;
  activePage: number;
  totalPages: number;
  isSyncingUnlockedData?: boolean;
  onClose: () => void;
}

type CinemaPhase = 'countdown' | 'celebration' | 'wishes' | 'outro';

const DEMO_COUNTDOWN_SECONDS = 3;
const CELEBRATION_DURATION_MS = 3400;

function subscribeNoop(): () => void {
  return () => {};
}

function getServerFalse(): boolean {
  return false;
}

export function GiaoThuaCinemaModal(props: GiaoThuaCinemaModalProps) {
  if (!props.open) {
    return null;
  }
  return <GiaoThuaCinemaSession {...props} />;
}

function GiaoThuaCinemaSession({
  mode,
  initialPhase = 'countdown',
  liveTargetUnlockMs = null,
  house,
  wishes,
  roomSnapshot,
  activePage,
  totalPages,
  isSyncingUnlockedData = false,
  onClose,
}: GiaoThuaCinemaModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const fireworksRef = useRef<GiaoThuaFireworksHandle | null>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const { isPlaying: musicIsPlaying } = useTetMusic();

  const [phase, setPhase] = useState<CinemaPhase>(initialPhase);
  const [countdownNum, setCountdownNum] = useState<number>(() => {
    if (liveTargetUnlockMs && liveTargetUnlockMs > Date.now()) {
      return Math.max(
        1,
        Math.min(15, Math.ceil((liveTargetUnlockMs - Date.now()) / 1000))
      );
    }
    return DEMO_COUNTDOWN_SECONDS;
  });

  const [currentIndex, setCurrentIndex] = useState(0);
  const [openedIds, setOpenedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [autoPlay, setAutoPlay] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [hintKey, setHintKey] = useState<string | null>(null);

  const [cardExportOpen, setCardExportOpen] = useState(false);
  const [cardExportImage, setCardExportImage] = useState<ExportedImageResult | null>(null);
  const [cardExportLoading, setCardExportLoading] = useState(false);
  const [cardExportError, setCardExportError] = useState<string | null>(null);

  const [hidePrivate, setHidePrivate] = useState(false);
  const [includeQr, setIncludeQr] = useState(false);
  const [posterImage, setPosterImage] = useState<ExportedImageResult | null>(null);
  const [posterLoading, setPosterLoading] = useState(false);
  const [posterError, setPosterError] = useState<string | null>(null);
  const [posterFeedback, setPosterFeedback] = useState<string | null>(null);
  const [posterDownloaded, setPosterDownloaded] = useState(false);
  const [posterSharing, setPosterSharing] = useState(false);
  const supportsNativeShare = useSyncExternalStore(
    subscribeNoop,
    canUseNativeFileShare,
    getServerFalse
  );

  const safeWishes = useMemo(
    () => wishes.filter((w) => w.canRead && w.message !== null),
    [wishes]
  );

  const safeIndex = Math.min(currentIndex, Math.max(0, safeWishes.length - 1));
  const currentWish = safeWishes[safeIndex] ?? null;
  const isCurrentOpened = currentWish ? openedIds.has(currentWish.id) : false;

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') {
      return getHousePath(house.slug, house.ownerName);
    }
    return getHouseUrl(window.location.origin, house.slug, house.ownerName);
  }, [house.slug, house.ownerName]);

  useEffect(() => {
    unlockGiaoThuaSfx();
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
    return () => {
      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  useEffect(() => {
    preloadGiaoThuaAssets(wishes.map((w) => w.cardTemplate));
  }, [wishes]);

  const enterCelebration = useCallback(() => {
    setPhase('celebration');
    if (soundEnabled) {
      playMidnightGong();
    }
    window.setTimeout(() => fireworksRef.current?.triggerBurst(0.28, 0.28, true), 60);
    window.setTimeout(() => fireworksRef.current?.triggerBurst(0.72, 0.24, true), 340);
    window.setTimeout(() => fireworksRef.current?.triggerBurst(0.5, 0.34, true), 680);
  }, [soundEnabled]);

  useEffect(() => {
    if (phase !== 'countdown') {
      return;
    }

    if (liveTargetUnlockMs && liveTargetUnlockMs > Date.now()) {
      let lastSpoken = -1;
      const tick = () => {
        const remainingMs = liveTargetUnlockMs - Date.now();
        if (remainingMs <= 0) {
          enterCelebration();
          return;
        }
        const secs = Math.ceil(remainingMs / 1000);
        setCountdownNum(secs);
        if (secs !== lastSpoken && secs <= 10) {
          lastSpoken = secs;
          if (soundEnabled) {
            playCountdownTick(secs);
          }
          if (secs <= 3) {
            fireworksRef.current?.triggerBurst(
              0.25 + Math.random() * 0.5,
              0.22 + Math.random() * 0.18,
              false
            );
          }
        }
      };

      const startTimer = window.setTimeout(tick, 0);
      const id = window.setInterval(tick, 180);
      return () => {
        window.clearTimeout(startTimer);
        window.clearInterval(id);
      };
    }

    if (soundEnabled) {
      playCountdownTick(countdownNum);
    }

    const timer = window.setTimeout(() => {
      if (countdownNum <= 1) {
        enterCelebration();
      } else {
        setCountdownNum((n) => n - 1);
      }
    }, 880);

    return () => window.clearTimeout(timer);
  }, [phase, countdownNum, liveTargetUnlockMs, soundEnabled, enterCelebration]);

  const celebrationStartedAtRef = useRef<number>(0);

  useEffect(() => {
    if (phase !== 'celebration') {
      celebrationStartedAtRef.current = 0;
      return;
    }

    if (celebrationStartedAtRef.current === 0) {
      celebrationStartedAtRef.current = Date.now();
    }

    const elapsed = Date.now() - celebrationStartedAtRef.current;
    const waitMs = Math.max(250, CELEBRATION_DURATION_MS - elapsed);

    const timer = window.setTimeout(() => {
      if (safeWishes.length > 0) {
        setPhase('wishes');
      } else if (!isSyncingUnlockedData) {
        setPhase('outro');
      }
    }, waitMs);

    return () => window.clearTimeout(timer);
  }, [phase, safeWishes.length, isSyncingUnlockedData]);
  const handleUnsealCurrent = useCallback(() => {
    if (!currentWish) return;
    unlockGiaoThuaSfx();
    setOpenedIds((prev) => {
      if (prev.has(currentWish.id)) return prev;
      const next = new Set(prev);
      next.add(currentWish.id);
      return next;
    });
    if (soundEnabled) {
      playEnvelopeUnseal();
    }
    fireworksRef.current?.triggerBurst(0.5, 0.46, true);
    window.setTimeout(
      () => fireworksRef.current?.triggerBurst(0.26, 0.34, false),
      180
    );
    window.setTimeout(
      () => fireworksRef.current?.triggerBurst(0.74, 0.34, false),
      260
    );
  }, [currentWish, soundEnabled]);

  const handleNextWish = useCallback(() => {
    if (safeIndex >= safeWishes.length - 1) {
      setAutoPlay(false);
      setPhase('outro');
      fireworksRef.current?.triggerBurst(0.5, 0.28, true);
      return;
    }
    setCurrentIndex((idx) => Math.min(safeWishes.length - 1, idx + 1));
  }, [safeIndex, safeWishes.length]);

  const handlePrevWish = useCallback(() => {
    setCurrentIndex((idx) => Math.max(0, idx - 1));
  }, []);

  const activeHintKey =
    phase === 'wishes' && currentWish && !autoPlay && !cardExportOpen
      ? `${currentWish.id}-${isCurrentOpened ? 'open' : 'sealed'}`
      : null;
  const showTapHint = activeHintKey !== null && hintKey === activeHintKey;

  // Show subtle "Bấm để tiếp tục" hint if user pauses for 10s on a wish/envelope
  useEffect(() => {
    if (!activeHintKey) {
      return;
    }
    const timer = window.setTimeout(() => {
      setHintKey(activeHintKey);
    }, 10_000);
    return () => window.clearTimeout(timer);
  }, [activeHintKey]);

  useEffect(() => {
    if (phase !== 'wishes' || !autoPlay || !currentWish || cardExportOpen) {
      return;
    }

    if (!isCurrentOpened) {
      const openTimer = window.setTimeout(() => {
        handleUnsealCurrent();
      }, 1350);
      return () => window.clearTimeout(openTimer);
    }

    const readDuration = computeAutoPlayReadMs(currentWish.message);
    const nextTimer = window.setTimeout(() => {
      handleNextWish();
    }, readDuration);

    return () => window.clearTimeout(nextTimer);
  }, [
    phase,
    autoPlay,
    currentWish,
    isCurrentOpened,
    cardExportOpen,
    handleUnsealCurrent,
    handleNextWish,
  ]);

  useEffect(() => {
    if (phase !== 'wishes' || cardExportOpen) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        handleNextWish();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        handlePrevWish();
      } else if ((event.key === ' ' || event.key === 'Enter') && !isCurrentOpened) {
        event.preventDefault();
        handleUnsealCurrent();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    cardExportOpen,
    isCurrentOpened,
    handleNextWish,
    handlePrevWish,
    handleUnsealCurrent,
  ]);

  useEffect(() => {
    if (phase !== 'outro') {
      return;
    }

    let cancelled = false;

    const rafId = window.requestAnimationFrame(() => {
      if (cancelled) return;
      setPosterLoading(true);
      setPosterError(null);
      setPosterFeedback(null);
      void renderGiaoThuaPosterPng({
        ownerName: house.ownerName,
        snapshot: roomSnapshot,
        fallbackRoomSrc: '/preview-room-v2.jpg',
        hidePrivate,
        includeQr,
        qrCanvas: includeQr ? qrCanvasRef.current : null,
      })
        .then((result) => {
          if (!cancelled) {
            setPosterImage(result);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setPosterError('Không thể tạo ảnh kỷ niệm lúc này. Vui lòng thử lại.');
          }
        })
        .finally(() => {
          if (!cancelled) {
            setPosterLoading(false);
          }
        });
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [phase, house.ownerName, roomSnapshot, hidePrivate, includeQr]);
  async function handleExportCurrentCard() {
    if (!currentWish || currentWish.message === null) return;
    setAutoPlay(false);
    setCardExportOpen(true);
    setCardExportLoading(true);
    setCardExportError(null);
    setCardExportImage(null);

    try {
      const result = await renderGreetingCardPng({
        templateId: currentWish.cardTemplate,
        recipient: house.ownerName,
        message: currentWish.message,
        senderName: currentWish.senderName,
      });
      setCardExportImage(result);
    } catch {
      setCardExportError('Không thể xuất ảnh thiệp lúc này. Vui lòng thử lại.');
    } finally {
      setCardExportLoading(false);
    }
  }

  async function handleSharePoster() {
    if (!posterImage || posterSharing) return;
    setPosterSharing(true);
    setPosterFeedback(null);
    try {
      const outcome = await shareImageFileNative(
        posterImage,
        `Xuân Đinh Mùi 2027 — ${house.ownerName}`
      );
      if (outcome === 'shared') {
        setPosterFeedback('Đã mở bảng chia sẻ! Bạn có thể lưu vào Ảnh hoặc đăng Story.');
      } else if (outcome === 'unsupported') {
        downloadImageFile(posterImage);
        setPosterDownloaded(true);
        setPosterFeedback('Đã tải ảnh kỷ niệm PNG (1080×1920)!');
      }
    } finally {
      setPosterSharing(false);
    }
  }

  function handleDownloadPoster() {
    if (!posterImage) return;
    downloadImageFile(posterImage);
    setPosterDownloaded(true);
    setPosterFeedback('Đã tải ảnh kỷ niệm PNG sắc nét (1080×1920)!');
    window.setTimeout(() => setPosterDownloaded(false), 2400);
  }

  function handleTouchStart(event: React.TouchEvent<HTMLDivElement>) {
    const touch = event.touches[0];
    if (!touch) return;
    swipeStartRef.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchEnd(event: React.TouchEvent<HTMLDivElement>) {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;
    const touch = event.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      if (dx < 0) {
        handleNextWish();
      } else {
        handlePrevWish();
      }
    }
  }

  const fireworksIntensity: FireworksIntensity =
    phase === 'celebration'
      ? 'celebration'
      : phase === 'countdown'
        ? 'countdown'
        : 'ambient';

  const firstPlacement = currentWish?.placements[0];
  const itemMeta = firstPlacement ? TET_ITEM_MAP[firstPlacement.itemType] : null;
  const backdropSrc = roomSnapshot?.dataUrl ?? '/preview-room-v2.jpg';

  const privateMarkersCount = useMemo(
    () => (roomSnapshot?.markers ?? []).filter((m) => !m.isPublic).length,
    [roomSnapshot]
  );

  return (
    <>
      <dialog
        ref={dialogRef}
        aria-label="Trình chiếu lời chúc Đêm Giao Thừa"
        onCancel={(event) => {
          event.preventDefault();
          onClose();
        }}
        className="fixed inset-0 m-0 flex h-dvh w-screen max-h-none max-w-none flex-col overflow-hidden border-0 bg-[#14080e] p-0 text-[#fdf4e7] backdrop:bg-[#0c0408]"
      >
        {/* Hybrid 3D Room Snapshot Backdrop */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={backdropSrc}
            alt=""
            aria-hidden="true"
            className={`h-full w-full object-cover transition-all duration-700 ${
              phase === 'countdown' || phase === 'celebration'
                ? 'scale-105 opacity-45 blur-[2px]'
                : 'scale-110 opacity-22 blur-[10px]'
            }`}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(ellipse_75%_55%_at_50%_18%,rgba(245,193,108,0.16),transparent_65%),linear-gradient(180deg,rgba(18,7,13,0.72)_0%,rgba(20,8,14,0.86)_52%,rgba(14,5,10,0.95)_100%)]"
          />
        </div>

        {/* 60fps Fireworks & Blossom Petals Canvas */}
        <GiaoThuaFireworksCanvas
          ref={fireworksRef}
          theme={house.theme}
          intensity={fireworksIntensity}
          soundEnabled={soundEnabled}
        />

        {/* Hidden high-resolution QRCodeCanvas for Poster synthesis */}
        <div className="pointer-events-none fixed -left-[9999px] top-0 opacity-0" aria-hidden="true">
          <QRCodeCanvas
            ref={qrCanvasRef}
            value={shareUrl}
            size={220}
            level="M"
            bgColor="#fffaf0"
            fgColor="#6b0f16"
          />
        </div>

        {/* TOP BAR (Ultra-compact so 9:16 card/poster gets maximum screen height) */}
        <header className="relative z-20 flex flex-col gap-1.5 px-3 pt-[max(0.45rem,env(safe-area-inset-top))] sm:px-5 sm:pt-2.5">
          {phase === 'wishes' && safeWishes.length > 0 && (
            <div
              className="mx-auto flex w-full max-w-md items-center gap-1"
              role="tablist"
              aria-label="Tiến trình mở lời chúc"
            >
              {safeWishes.map((wish, index) => {
                const isActive = index === safeIndex;
                const isDone = openedIds.has(wish.id);
                return (
                  <button
                    key={wish.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Lời chúc ${index + 1} của ${wish.senderName}`}
                    onClick={() => setCurrentIndex(index)}
                    className="group relative flex h-3.5 flex-1 cursor-pointer items-center"
                  >
                    <span
                      className={`block h-[3px] w-full rounded-full transition-all duration-300 ${
                        isActive
                          ? 'bg-[#ffd98a] shadow-[0_0_8px_rgba(255,217,138,0.85)]'
                          : isDone
                            ? 'bg-[#f5c16c]/65'
                            : 'bg-white/22 group-hover:bg-white/40'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          )}

          <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              {mode === 'demo' && (
                <span className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border border-[#f5c16c]/40 bg-[#351320]/85 px-2 text-[10px] font-semibold text-[#ffd98a] backdrop-blur-md">
                  <Sparkles className="h-2.5 w-2.5" />
                  <span>Xem thử</span>
                </span>
              )}

              {phase === 'wishes' && safeWishes.length > 0 && (
                <span className="inline-flex h-7 shrink-0 items-center whitespace-nowrap rounded-full border border-white/15 bg-black/35 px-2.5 text-[11px] font-semibold text-[#ffe8b6] backdrop-blur-md">
                  {safeIndex + 1} / {safeWishes.length}
                </span>
              )}

              {phase === 'outro' && (
                <span className="truncate font-serif text-xs font-bold text-[#ffd98a] sm:text-sm">
                  Ảnh Kỷ Niệm Giao Thừa
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {phase === 'wishes' && safeWishes.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    unlockGiaoThuaSfx();
                    setAutoPlay((prev) => !prev);
                  }}
                  className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border px-2.5 text-[11px] font-semibold backdrop-blur-md transition ${
                    autoPlay
                      ? 'border-[#ffd98a]/70 bg-[#b51b22]/85 text-[#fff6e5]'
                      : 'border-[#f5c16c]/30 bg-[#240e17]/80 text-[#ffe3a3] hover:border-[#f5c16c]/65'
                  }`}
                >
                  {autoPlay ? (
                    <>
                      <Pause className="h-3 w-3" />
                      <span>Dừng</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3 w-3 fill-current" />
                      <span>Tự phát</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  unlockGiaoThuaSfx();
                  setSoundEnabled((prev) => !prev);
                }}
                aria-label={soundEnabled ? 'Tắt hiệu ứng âm thanh' : 'Bật hiệu ứng âm thanh'}
                title={
                  musicIsPlaying
                    ? 'Bật/tắt tiếng pháo hoa & mở thiệp'
                    : 'Bật/tắt hiệu ứng âm thanh Giao thừa'
                }
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#f5c16c]/30 bg-[#240e17]/80 text-[#ffd98a] backdrop-blur-md transition hover:border-[#f5c16c]/65"
              >
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 text-[#b79ba2]" />
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng trình chiếu Giao thừa"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#f5c16c]/30 bg-[#240e17]/80 text-[#fff6e5] backdrop-blur-md transition hover:border-[#f5c16c]/70"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        {/* MAIN STAGE */}
        <main className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center px-2.5 sm:px-4">
          {phase === 'countdown' && (
            <div className="flex flex-col items-center text-center">
              <p className="mb-4 font-serif text-base font-semibold text-[#ffd98a] sm:text-lg">
                Đếm ngược khoảnh khắc Giao thừa
              </p>

              <div className="relative flex h-44 w-44 items-center justify-center sm:h-52 sm:w-52">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full border-2 border-[#f5c16c]/55 bg-[#260d17]/65 shadow-[0_0_70px_rgba(245,193,108,0.28)] backdrop-blur-md"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-3 rounded-full border border-[#ffd98a]/30"
                />
                <span
                  key={countdownNum}
                  className="giao-thua-countdown-pop relative font-serif text-7xl font-bold text-[#fff6e5] drop-shadow-[0_6px_26px_rgba(245,193,108,0.55)] sm:text-8xl"
                >
                  {countdownNum}
                </span>
              </div>

              <p className="mt-6 max-w-xs text-sm text-[#e9d4d9]">
                Xuân Đinh Mùi 2027 đang gõ cửa gian nhà của{' '}
                <strong className="text-[#ffd98a]">{house.ownerName}</strong>
              </p>

              {!liveTargetUnlockMs && (
                <button
                  type="button"
                  onClick={enterCelebration}
                  className="mt-6 h-9 cursor-pointer rounded-full border border-[#f5c16c]/35 bg-[#260e18]/75 px-4 text-xs font-semibold text-[#ffe3a3] backdrop-blur-md transition hover:border-[#f5c16c]/70"
                >
                  Bỏ qua đếm ngược
                </button>
              )}
            </div>
          )}

          {phase === 'celebration' && (
            <div
              onClick={() => {
                if (safeWishes.length > 0) {
                  setPhase('wishes');
                }
              }}
              className="giao-thua-banner-rise flex cursor-pointer flex-col items-center px-4 text-center"
            >
              <span className="mb-3 text-4xl sm:text-5xl" aria-hidden="true">
                🎆
              </span>
              <h1 className="font-serif text-3xl font-bold tracking-tight text-[#ffd98a] drop-shadow-[0_6px_30px_rgba(245,193,108,0.5)] sm:text-5xl">
                Chúc Mừng Năm Mới
              </h1>
              <p className="mt-2 font-serif text-xl font-semibold italic text-[#fff6e5] sm:text-2xl">
                Xuân Đinh Mùi 2027
              </p>
              <div
                aria-hidden="true"
                className="my-4 h-px w-28 bg-gradient-to-r from-transparent via-[#f5c16c] to-transparent"
              />
              <p className="max-w-sm text-sm leading-relaxed text-[#f1dce0]">
                {safeWishes.length > 0
                  ? `${safeWishes.length} tấm thiệp chúc Tết đã sẵn sàng khai mở dành riêng cho ${house.ownerName}.`
                  : isSyncingUnlockedData
                    ? 'Đang mở niêm phong các lời chúc Giao thừa...'
                    : `Chúc ${house.ownerName} một năm mới bình an & vạn sự như ý!`}
              </p>

              {safeWishes.length > 0 && (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setPhase('wishes');
                  }}
                  className="tet-btn-primary mt-6 inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-6 text-xs font-bold sm:text-sm"
                >
                  <Sparkles className="h-4 w-4 text-[#ffd98a]" />
                  <span>Bắt đầu bóc thiệp</span>
                </button>
              )}
            </div>
          )}

          {phase === 'wishes' && currentWish && (
            <div
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="flex min-h-0 w-full flex-1 items-center justify-center py-1"
            >
              <div
                key={currentWish.id}
                className="relative w-full"
                style={{ maxWidth: 'min(480px, 92vw, calc(81dvh * 9 / 16))' }}
              >
                {!isCurrentOpened ? (
                  <button
                    type="button"
                    onClick={handleUnsealCurrent}
                    aria-label={`Chạm để mở thiệp chúc Tết của ${currentWish.senderName}`}
                    className="giao-thua-envelope-enter group relative flex aspect-[9/16] w-full cursor-pointer flex-col items-center justify-between overflow-hidden rounded-3xl border-2 border-[#f5c16c]/75 bg-[linear-gradient(158deg,#a81822_0%,#861018_52%,#5c080f_100%)] p-6 text-center shadow-[0_26px_70px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,227,163,0.45)] transition-transform duration-200 active:scale-[0.985]"
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-3 rounded-2xl border border-[#ffd98a]/35"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-[36%] border-b border-[#f5c16c]/35 bg-[linear-gradient(180deg,rgba(255,217,138,0.12)_0%,rgba(68,6,11,0.38)_100%)]"
                      style={{ clipPath: 'polygon(0 0, 100% 0, 50% 100%)' }}
                    />

                    <div className="relative z-10 mt-2 flex flex-col items-center">
                      <span className="text-3xl" aria-hidden="true">
                        {itemMeta?.emoji ?? '🧧'}
                      </span>
                    </div>

                    <div className="relative z-10 flex flex-col items-center">
                      <div className="giao-thua-seal-pulse flex h-24 w-24 items-center justify-center rounded-full border-2 border-[#fff0c4]/90 bg-[radial-gradient(circle_at_32%_28%,#fff0be_0%,#f5c16c_48%,#c68627_100%)] text-[#5c1210] transition-transform duration-300 group-hover:scale-105">
                        <span className="font-serif text-2xl font-extrabold leading-none">
                          Mở
                        </span>
                      </div>
                    </div>

                    <div className="relative z-10 mb-2 w-full">
                      <div
                        aria-hidden="true"
                        className="mx-auto mb-2.5 h-px w-16 bg-[#f5c16c]/45"
                      />
                      <p className="text-[11px] text-[#ffd98a]/85">Người gửi chúc</p>
                      <p className="mt-0.5 truncate font-serif text-xl font-bold text-[#fff6e5]">
                        {currentWish.senderName}
                      </p>
                    </div>
                  </button>
                ) : (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={handleNextWish}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        handleNextWish();
                      }
                    }}
                    aria-label={
                      safeIndex < safeWishes.length - 1
                        ? 'Bấm vào thiệp để xem lời chúc tiếp theo'
                        : 'Bấm vào thiệp để xem ảnh kỷ niệm'
                    }
                    className="giao-thua-card-unfold w-full cursor-pointer select-none transition-transform duration-150 active:scale-[0.99]"
                  >
                    <TetGreetingCard
                      templateId={currentWish.cardTemplate}
                      recipient={house.ownerName}
                      message={currentWish.message ?? ''}
                      senderName={currentWish.senderName}
                      priority
                      sizes="(max-width: 640px) 92vw, 480px"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {phase === 'outro' && (
            <div className="flex min-h-0 w-full max-w-md flex-1 flex-col items-center justify-center py-1">
              <div className="mb-1.5 flex flex-wrap items-center justify-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setHidePrivate((prev) => !prev)}
                  className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border px-2.5 text-[11px] font-semibold backdrop-blur-md transition ${
                    hidePrivate
                      ? 'border-[#ffd98a]/70 bg-[#f5c16c]/20 text-[#ffe8b6]'
                      : 'border-white/20 bg-[#230e17]/80 text-[#d8bfc4]'
                  }`}
                >
                  <EyeOff className="h-3 w-3" />
                  <span>
                    Ẩn riêng tư
                    {privateMarkersCount > 0 ? ` (${privateMarkersCount})` : ''}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setIncludeQr((prev) => !prev)}
                  className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border px-2.5 text-[11px] font-semibold backdrop-blur-md transition ${
                    includeQr
                      ? 'border-[#ffd98a]/70 bg-[#f5c16c]/20 text-[#ffe8b6]'
                      : 'border-white/20 bg-[#230e17]/80 text-[#d8bfc4]'
                  }`}
                >
                  <QrCode className="h-3 w-3" />
                  <span>Kèm QR</span>
                </button>
              </div>

              {posterError ? (
                <div className="rounded-2xl border border-rose-400/35 bg-rose-950/60 px-4 py-3 text-center text-xs text-rose-100">
                  {posterError}
                </div>
              ) : (
                <div
                  className="relative aspect-[9/16] w-full overflow-hidden rounded-2xl border border-[#f5c16c]/40 bg-[#14080e] shadow-[0_22px_60px_rgba(0,0,0,0.65)]"
                  style={{ maxWidth: 'min(420px, 86vw, calc(71dvh * 9 / 16))' }}
                >
                  {posterImage && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={posterImage.dataUrl}
                      alt={`Ảnh kỷ niệm Xuân Đinh Mùi 2027 — ${house.ownerName}`}
                      className={`h-full w-full object-contain transition-opacity duration-300 ${
                        posterLoading ? 'opacity-45' : 'opacity-100'
                      }`}
                    />
                  )}
                  {posterLoading && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#14080e]/60 backdrop-blur-[2px]">
                      <Sparkles className="h-5 w-5 text-[#ffd98a]" />
                      <span className="text-xs font-medium text-[#ffe6b0]">
                        Đang tạo ảnh phòng 3D...
                      </span>
                    </div>
                  )}
                </div>
              )}

              {posterFeedback ? (
                <p
                  role="status"
                  className="mt-1.5 rounded-full border border-emerald-300/35 bg-emerald-950/60 px-3 py-0.5 text-center text-[11px] font-medium text-emerald-200"
                >
                  {posterFeedback}
                </p>
              ) : (
                <p className="mt-1.5 text-center text-[10px] text-[#cbb0b6]">
                  {totalPages > 1
                    ? `Trang ${activePage + 1}/${totalPages} • `
                    : ''}
                  Nhấn giữ trực tiếp vào ảnh để lưu nếu dùng Zalo / Messenger.
                </p>
              )}
            </div>
          )}
        </main>

        {/* COMPACT BOTTOM CONTROLS */}
        {phase === 'wishes' && currentWish && (
          <footer className="relative z-20 px-3 pt-1 pb-[max(0.6rem,env(safe-area-inset-bottom))] sm:pb-3">
            {showTapHint && (
              <p className="animate-fade-up mb-1.5 text-center text-[11px] font-medium text-[#ffe3a3]/80">
                Bấm để tiếp tục
              </p>
            )}
            <div className="mx-auto flex w-full max-w-[330px] items-center justify-center gap-2">
              <button
                type="button"
                disabled={safeIndex <= 0}
                onClick={handlePrevWish}
                aria-label="Lời chúc trước"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#f5c16c]/30 bg-[#250e17]/85 text-[#ffe3a3] backdrop-blur-md transition hover:border-[#f5c16c]/70 disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              {isCurrentOpened && (
                <button
                  type="button"
                  onClick={handleExportCurrentCard}
                  className="tet-btn-gold flex h-9 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-5 text-xs font-bold"
                >
                  <ImageDown className="h-3.5 w-3.5" />
                  <span>Lưu ảnh thiệp</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleNextWish}
                aria-label={
                  safeIndex < safeWishes.length - 1
                    ? 'Lời chúc tiếp theo'
                    : 'Xem ảnh kỷ niệm'
                }
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#f5c16c]/30 bg-[#250e17]/85 text-[#ffe3a3] backdrop-blur-md transition hover:border-[#f5c16c]/70"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </footer>
        )}

        {phase === 'outro' && (
          <footer className="relative z-20 px-3 pt-1 pb-[max(0.55rem,env(safe-area-inset-bottom))] sm:pb-2.5">
            <div className="mx-auto flex w-full max-w-[340px] flex-col gap-1">
              <div className="flex items-center gap-2">
                {supportsNativeShare && (
                  <button
                    type="button"
                    disabled={!posterImage || posterLoading || posterSharing}
                    onClick={handleSharePoster}
                    className="tet-btn-primary flex h-9 flex-[1.2] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-bold disabled:opacity-50"
                  >
                    <Share2 className="h-3.5 w-3.5 text-[#ffd98a]" />
                    <span>{posterSharing ? 'Đang mở...' : 'Lưu / Chia sẻ'}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={!posterImage || posterLoading}
                  onClick={handleDownloadPoster}
                  className={`${
                    supportsNativeShare
                      ? 'flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#f5c16c]/40 bg-[#2a111a]/90 px-3 text-xs font-semibold text-[#ffe3a3] transition hover:border-[#f5c16c]/75 disabled:opacity-50'
                      : 'tet-btn-gold flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-bold disabled:opacity-50'
                  }`}
                >
                  {posterDownloaded ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Đã tải PNG</span>
                    </>
                  ) : (
                    <>
                      <Download className="h-3.5 w-3.5" />
                      <span>{supportsNativeShare ? 'Tải PNG' : 'Tải ảnh PNG'}</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center justify-center gap-4 text-[11px] text-[#d8bfc4]">
                {safeWishes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentIndex(0);
                      setPhase('wishes');
                    }}
                    className="inline-flex h-7 cursor-pointer items-center gap-1 px-1.5 font-medium text-[#ffe3a3] transition hover:text-white"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Xem lại thiệp</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-7 cursor-pointer items-center px-1.5 font-medium text-[#cbb0b6] transition hover:text-white"
                >
                  Quay về phòng 3D
                </button>
              </div>
            </div>
          </footer>
        )}
      </dialog>

      <ImageExportDialog
        open={cardExportOpen}
        title={
          currentWish ? `Thiệp của ${currentWish.senderName}` : 'Xuất ảnh thiệp Tết'
        }
        image={cardExportImage}
        loading={cardExportLoading}
        error={cardExportError}
        onClose={() => setCardExportOpen(false)}
      />
    </>
  );
}

export default GiaoThuaCinemaModal;

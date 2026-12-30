'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  KeyRound,
  Lock,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { TetMusicControl } from '@/components/audio/TetMusicControl';
import { HeroRoomPreview } from './HeroRoomPreview';
import {
  preloadOwnerSecretModal,
  preloadShareModal,
  scheduleBackgroundTask,
  warmRoomAssetsForTheme,
} from '@/lib/predictive-preload';

const OwnerSecretModal = dynamic(
  () => import('@/components/house/OwnerSecretModal'),
  { ssr: false }
);
import { THEME_OPTIONS } from '@/components/house/ui-meta';
import { CuteTetLoader } from '@/components/ui/CuteTetLoader';
import { MAX_HOUSE_TITLE_LENGTH, MAX_OWNER_NAME_LENGTH } from '@/lib/constants';
import { getHousePath } from '@/lib/house-url';
import type { HouseTheme, PublicHouseDTO } from '@/types/house';

interface LandingExperienceProps {
  googleAuthEnabled: boolean;
}

interface FloatingPetal {
  id: number;
  left: string;
  size: number;
  delay: string;
  duration: string;
  driftX: string;
  driftRot: string;
  color: string;
}

const PETALS: readonly FloatingPetal[] = [
  { id: 1, left: '6%', size: 11, delay: '0s', duration: '15s', driftX: '48px', driftRot: '310deg', color: '#f7a8b8' },
  { id: 2, left: '16%', size: 9, delay: '2.5s', duration: '18s', driftX: '-36px', driftRot: '-280deg', color: '#ffd98a' },
  { id: 3, left: '28%', size: 12, delay: '5s', duration: '16s', driftX: '60px', driftRot: '340deg', color: '#f48fb1' },
  { id: 4, left: '42%', size: 8, delay: '1.2s', duration: '19s', driftX: '-44px', driftRot: '260deg', color: '#ffe5a3' },
  { id: 5, left: '58%', size: 11, delay: '4s', duration: '14s', driftX: '52px', driftRot: '-310deg', color: '#f7a8b8' },
  { id: 6, left: '72%', size: 9, delay: '6.5s', duration: '17s', driftX: '-58px', driftRot: '320deg', color: '#ffd166' },
  { id: 7, left: '84%', size: 12, delay: '0.8s', duration: '15.5s', driftX: '40px', driftRot: '-270deg', color: '#f48fb1' },
  { id: 8, left: '93%', size: 10, delay: '3.2s', duration: '20s', driftX: '-48px', driftRot: '290deg', color: '#ffe0a3' },
];

export function LandingExperience({
  googleAuthEnabled,
}: LandingExperienceProps) {
  const router = useRouter();

  // Create house form state
  const [ownerName, setOwnerName] = useState('');
  const [title, setTitle] = useState('');
  const [theme, setTheme] = useState<HouseTheme>('bac');
  const [warmedThemes, setWarmedThemes] = useState<ReadonlySet<HouseTheme>>(
    () => new Set<HouseTheme>(['bac'])
  );

  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // One-time owner secret modal state
  const [createdHouse, setCreatedHouse] = useState<PublicHouseDTO | null>(null);
  const [createdOwnerCode, setCreatedOwnerCode] = useState<string | null>(null);
  const [navigatingToRoom, setNavigatingToRoom] = useState(false);

  // Track which flow triggered navigation so Activity hide cleanup resets only completed flows
  const pendingResetFlowRef = useRef<'create' | 'return' | null>(null);

  // Create form input ref for focus on quick-jump CTA
  const ownerNameInputRef = useRef<HTMLInputElement | null>(null);

  // Return to my house by code
  const returnCodeInputRef = useRef<HTMLInputElement | null>(null);
  const [returnCode, setReturnCode] = useState('');
  const [returning, setReturning] = useState(false);
  const [returnError, setReturnError] = useState<string | null>(null);

  const warmThemePreview = useCallback((targetTheme: HouseTheme) => {
    setWarmedThemes((prev) => {
      if (prev.has(targetTheme)) {
        return prev;
      }
      const next = new Set(prev);
      next.add(targetTheme);
      return next;
    });
  }, []);

  const anticipateCreateFlow = useCallback(
    (targetTheme: HouseTheme = theme) => {
      warmThemePreview(targetTheme);
      preloadOwnerSecretModal('intent');
      warmRoomAssetsForTheme(targetTheme, 'intent');
    },
    [theme, warmThemePreview]
  );

  const handleSelectTheme = useCallback(
    (targetTheme: HouseTheme) => {
      setTheme(targetTheme);
      anticipateCreateFlow(targetTheme);
    },
    [anticipateCreateFlow]
  );

  const anticipateReturnFlow = useCallback(() => {
    warmRoomAssetsForTheme(theme, 'intent');
  }, [theme]);

  // Reset transient loading overlay and completed-flow state when Next.js Cache Components
  // hides `/` inside React <Activity mode="hidden"> during client-side navigation.
  useLayoutEffect(() => {
    return () => {
      setNavigatingToRoom(false);
      setCreating(false);
      setReturning(false);

      const completedFlow = pendingResetFlowRef.current;
      if (completedFlow === 'create') {
        pendingResetFlowRef.current = null;
        setCreatedHouse(null);
        setCreatedOwnerCode(null);
        setOwnerName('');
        setTitle('');
        setCreateError(null);
      } else if (completedFlow === 'return') {
        pendingResetFlowRef.current = null;
        setReturnCode('');
        setReturnError(null);
      }
    };
  }, []);

  // Safety fallback: if client navigation stalls or fails while `/` stays visible,
  // dismiss the blocking overlay so the user can retry instead of spinning forever.
  useEffect(() => {
    if (!navigatingToRoom) {
      return;
    }
    const timeoutId = window.setTimeout(() => {
      const stalledFlow = pendingResetFlowRef.current;
      pendingResetFlowRef.current = null;
      setNavigatingToRoom(false);
      const message =
        'Không thể mở gian phòng lúc này. Vui lòng kiểm tra kết nối và thử lại.';
      if (stalledFlow === 'return') {
        setReturnError(message);
      } else {
        setCreateError(message);
      }
    }, 12_000);
    return () => window.clearTimeout(timeoutId);
  }, [navigatingToRoom]);

  // Idle background warmup on fast networks so 3D bundle begins caching after LCP settles
  useEffect(() => {
    return scheduleBackgroundTask(() => {
      warmRoomAssetsForTheme('bac', 'idle');
    }, 2200);
  }, []);

  // Once house is created & OwnerSecretModal is open (user spends 3-15s saving code):
  // prefetch exact /nha/[slug] route RSC + warm 3D textures for chosen theme + ShareModal!
  useEffect(() => {
    if (!createdHouse) {
      return;
    }
    router.prefetch(getHousePath(createdHouse.slug, createdHouse.ownerName), { kind: 'navigation' });
    warmRoomAssetsForTheme(createdHouse.theme, 'imminent');
    preloadShareModal('intent');
  }, [createdHouse, router]);

  async function handleCreateHouse(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError(null);

    const cleanedOwner = ownerName.trim();
    if (!cleanedOwner) {
      setCreateError('Vui lòng nhập tên gia chủ để khởi tạo gian phòng Tết.');
      return;
    }

    setCreating(true);
    try {
      const response = await fetch('/api/houses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerName: cleanedOwner,
          title: title.trim() || undefined,
          theme,
          lockUntilGiaoThua: true,
        }),
      });

      const data = (await response.json()) as {
        house?: PublicHouseDTO;
        ownerCode?: string;
        error?: string;
      };

      if (!response.ok || !data.house || !data.ownerCode) {
        setCreateError(
          data.error ?? 'Không thể tạo gian phòng lúc này. Vui lòng thử lại.'
        );
        return;
      }

      setCreatedHouse(data.house);
      setCreatedOwnerCode(data.ownerCode);
    } catch {
      setCreateError('Không thể kết nối máy chủ lúc này. Vui lòng thử lại.');
    } finally {
      setCreating(false);
    }
  }

  async function handleReturnToHouse(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReturnError(null);

    const code = returnCode.trim();
    const compactCode = code.replace(/[^A-Za-z0-9]/g, '');
    if (code.length < 8 || compactCode.length < 8) {
      setReturnError('Vui lòng nhập đầy đủ mã chủ nhà (TET-XXXX-XXXX-XXXX).');
      returnCodeInputRef.current?.focus();
      return;
    }

    setReturning(true);
    try {
      const response = await fetch('/api/houses/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ownerCode: code }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        isOwner?: boolean;
        slug?: string;
        ownerName?: string;
        error?: string;
      };

      if (!response.ok || !data.isOwner || !data.slug) {
        setReturnError(
          data.error ?? 'Mã chủ nhà không chính xác hoặc không tìm thấy nhà.'
        );
        returnCodeInputRef.current?.focus();
        return;
      }

      const housePath = getHousePath(data.slug, data.ownerName);
      router.prefetch(housePath, { kind: 'navigation' });
      pendingResetFlowRef.current = 'return';
      setNavigatingToRoom(true);
      router.push(housePath);
    } catch {
      setReturnError('Không thể kết nối máy chủ lúc này. Vui lòng thử lại.');
    } finally {
      setReturning(false);
    }
  }

  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden pb-16">
      {/* Decorative CSS floating peach/apricot petals */}
      <div
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        aria-hidden="true"
      >
        {PETALS.map((petal) => (
          <span
            key={petal.id}
            className="animate-petal absolute -top-6 block rounded-full opacity-0 blur-[0.4px]"
            style={
              {
                left: petal.left,
                width: `${petal.size}px`,
                height: `${petal.size * 0.72}px`,
                backgroundColor: petal.color,
                '--petal-dur': petal.duration,
                '--petal-delay': petal.delay,
                '--drift-x': petal.driftX,
                '--drift-rot': petal.driftRot,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Top minimal brand bar */}
      <header className="relative z-30 mx-auto flex max-w-7xl items-center justify-between px-4 pt-5 pb-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-2xl border border-[#f5c16c]/55 bg-[#3b1218] shadow-[0_0_24px_rgba(214,40,40,0.3)]">
            <Image
              src="/logo.jpg"
              alt="Logo Nhà Tết Sum Vầy"
              width={40}
              height={40}
              priority
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <p className="whitespace-nowrap font-serif text-lg font-bold leading-none text-[#ffd98a]">
              Tết sum vầy
            </p>
            <p className="mt-0.5 whitespace-nowrap text-[11px] text-[#d8bfc4]">
              Xuân Đinh Mùi 2027
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/khu-pho"
            className="hidden h-10 items-center gap-1.5 rounded-2xl border border-[#f5c16c]/45 bg-[#2a111d]/85 px-3 text-xs font-bold text-[#ffd98a] shadow-[0_0_20px_rgba(245,193,108,0.16)] transition hover:border-[#ffd98a] active:scale-96 sm:inline-flex"
          >
            <span aria-hidden="true">🏘️</span>
            <span>Khu Phố</span>
          </Link>
          <TetMusicControl />
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl px-4 pt-4 sm:px-6 lg:px-8 lg:pt-6">
        {/* Hero Grid: Left 3D Diorama Preview + Right Create House Form */}
        <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12 lg:gap-8">
          {/* Left column: Headline + Interactive 3D Diorama */}
          <section className="space-y-5 lg:col-span-7">
            <div className="animate-fade-up space-y-3 text-center lg:text-left">
 
              <h1 className="font-serif text-3xl font-extrabold leading-[1.16] tracking-tight text-[#fff6e5] sm:text-5xl">
                Dựng <span className="text-[#ffd98a]">Gian Phòng Tết 3D</span>{' '}
                để nhận lời chúc sum vầy
              </h1>

 

              {/* Mobile quick-jump CTA + Khu Phố link side-by-side */}
              <div className="flex items-center justify-center gap-2 pt-1 lg:hidden">
                <button
                  type="button"
                  onPointerEnter={() => anticipateCreateFlow()}
                  onTouchStart={() => anticipateCreateFlow()}
                  onClick={() => {
                    document
                      .getElementById('tao-phong-tet')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    window.setTimeout(() => {
                      ownerNameInputRef.current?.focus({ preventScroll: true });
                    }, 350);
                  }}
                  className="tet-btn-primary inline-flex h-11 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13.5px] font-bold shadow-lg sm:flex-none sm:gap-2 sm:px-5 sm:text-sm"
                >
                  <Sparkles className="h-4 w-4 shrink-0 text-[#ffd98a]" />
                  <span className="sm:hidden">Tạo phòng Tết</span>
                  <span className="hidden sm:inline">Tạo phòng Tết của tôi ngay</span>
                  <span aria-hidden="true">↓</span>
                </button>

                <Link
                  href="/khu-pho"
                  aria-label="Vào khu phố Tết 3D"
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#f5c16c]/55 bg-[#2a111d]/90 px-4 text-[13.5px] font-bold text-[#ffd98a] shadow-[0_6px_20px_rgba(0,0,0,0.3)] backdrop-blur-md transition hover:border-[#ffd98a] active:scale-96 sm:hidden"
                >
                  <span aria-hidden="true">🏘️</span>
                  <span>Khu Phố</span>
                </Link>
              </div>
            </div>

            {/* Mobile-First Crisp Static Room Preview synced with selected theme */}
            <HeroRoomPreview
              theme={theme}
              warmedThemes={warmedThemes}
            />

            {/* Compact Return To My House Panel placed directly between preview image and create form */}
            <div
              id="vao-lai-nha"
              className="tet-glass animate-fade-up rounded-3xl p-4 sm:p-5"
            >
              <div className="mb-2.5 flex items-center gap-2">
                <KeyRound className="h-4 w-4 shrink-0 text-[#ffd98a]" />
                <h3
                  id="return-house-heading"
                  className="font-serif text-sm font-bold text-[#ffd98a] sm:text-base"
                >
                  Vào lại nhà của tôi bằng Mã chủ nhà
                </h3>
              </div>

              <form
                onSubmit={handleReturnToHouse}
                aria-labelledby="return-house-heading"
                noValidate
                className="space-y-2.5"
              >
                <div className="flex gap-2">
                  <label htmlFor="return-owner-code" className="sr-only">
                    Mã bí mật chủ nhà
                  </label>
                  <input
                    ref={returnCodeInputRef}
                    id="return-owner-code"
                    onFocus={anticipateReturnFlow}
                    name="ownerCode"
                    type="text"
                    required
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    enterKeyHint="go"
                    value={returnCode}
                    onChange={(event) => {
                      setReturnCode(event.target.value);
                      if (returnError) {
                        setReturnError(null);
                      }
                    }}
                    placeholder="TET-XXXX-XXXX-XXXX"
                    aria-invalid={Boolean(returnError)}
                    aria-describedby={
                      returnError ? 'return-owner-code-error' : undefined
                    }
                    className="min-w-0 flex-1 rounded-xl border border-[#f5c16c]/25 bg-[#180910]/85 px-3 py-2.5 font-mono text-[11px] tracking-wider text-[#fff6e5] placeholder:text-[#a88a91] focus:border-[#f5c16c] focus:outline-none focus:ring-2 focus:ring-[#f5c16c]/20 sm:px-3.5 sm:text-xs"
                  />
                  <button
                    type="submit"
                    disabled={returning}
                    className="tet-btn-gold shrink-0 cursor-pointer rounded-xl px-4 py-2.5 text-xs font-bold"
                  >
                    {returning ? 'Đang mở...' : 'Vào nhà'}
                  </button>
                </div>

                {returnError && (
                  <p
                    id="return-owner-code-error"
                    role="alert"
                    className="rounded-xl border border-rose-400/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-100"
                  >
                    {returnError}
                  </p>
                )}
              </form>
            </div>
          </section>

          {/* Right column: Create House Card + Return By Owner Code */}
          <section
            id="tao-phong-tet"
            className="scroll-mt-4 space-y-5 lg:col-span-5 lg:pt-8"
          >
            <div className="tet-glass animate-fade-up rounded-3xl p-6 sm:p-7">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#f5c16c]/45 bg-[#d62828]/25 text-[#ffd98a]">
                  <Wand2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-serif text-xl font-bold text-[#ffd98a]">
                    Tạo Gian Phòng Tết Của Tôi
                  </h2>
                  <p className="text-xs text-[#d8bfc4]">
                    Miễn phí • Nhận link chia sẻ & mã QR sau 5 giây
                  </p>
                </div>
              </div>

              <form onSubmit={handleCreateHouse} className="space-y-4">
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="create-owner-name"
                      className="text-sm font-medium text-[#f7e7d8]"
                    >
                      Tên gia chủ <span className="text-rose-300">*</span>
                    </label>
                    <span className="text-xs text-[#c7a9b0]">
                      {ownerName.length}/{MAX_OWNER_NAME_LENGTH}
                    </span>
                  </div>
                  <input
                    ref={ownerNameInputRef}
                    id="create-owner-name"
                    onFocus={() => anticipateCreateFlow()}
                    type="text"
                    required
                    maxLength={MAX_OWNER_NAME_LENGTH}
                    value={ownerName}
                    onChange={(event) => setOwnerName(event.target.value)}
                    placeholder="Ví dụ: Minh Anh, Gia đình nhà Bơ..."
                    className="w-full rounded-xl border border-[#f5c16c]/30 bg-[#180910]/85 px-4 py-3 text-sm text-[#fff6e5] placeholder:text-[#a88a91] focus:border-[#f5c16c] focus:outline-none focus:ring-2 focus:ring-[#f5c16c]/25"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="create-house-title"
                      className="text-sm font-medium text-[#f7e7d8]"
                    >
                      Tên gian phòng{' '}
                      <span className="text-xs font-normal text-[#c7a9b0]">
                        (không bắt buộc)
                      </span>
                    </label>
                    <span className="text-xs text-[#c7a9b0]">
                      {title.length}/{MAX_HOUSE_TITLE_LENGTH}
                    </span>
                  </div>
                  <input
                    id="create-house-title"
                    onFocus={() => anticipateCreateFlow()}
                    type="text"
                    maxLength={MAX_HOUSE_TITLE_LENGTH}
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder={
                      ownerName.trim()
                        ? `Nhà Tết của ${ownerName.trim()}`
                        : 'Ví dụ: Phòng khách Tết Đinh Mùi ấm áp'
                    }
                    className="w-full rounded-xl border border-[#f5c16c]/30 bg-[#180910]/85 px-4 py-3 text-sm text-[#fff6e5] placeholder:text-[#a88a91] focus:border-[#f5c16c] focus:outline-none focus:ring-2 focus:ring-[#f5c16c]/25"
                  />
                </div>

                <div>
                  <p className="mb-2 text-sm font-medium text-[#f7e7d8]">
                    Chọn sắc xuân gian phòng
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {THEME_OPTIONS.map((opt) => {
                      const active = theme === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onPointerEnter={() => anticipateCreateFlow(opt.id)}
                          onTouchStart={() => anticipateCreateFlow(opt.id)}
                          onFocus={() => anticipateCreateFlow(opt.id)}
                          onClick={() => handleSelectTheme(opt.id)}
                          className={`cursor-pointer rounded-2xl border px-2.5 py-2.5 text-center transition ${
                            active
                              ? 'border-[#f5c16c] bg-[#f5c16c]/18 text-[#fff8eb] shadow-[0_0_18px_rgba(245,193,108,0.2)]'
                              : 'border-[#f5c16c]/20 bg-[#1a0a11]/65 text-[#dfc7cc] hover:border-[#f5c16c]/45'
                          }`}
                        >
                          <div className="text-lg" aria-hidden="true">
                            {opt.blossomEmoji}
                          </div>
                          <div className="mt-1 text-[11px] font-semibold leading-tight">
                            {opt.shortLabel}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Mobile-only live preview right under theme picker so phone users see changes without scrolling up */}
                  <div className="mt-2.5 lg:hidden">
                    <HeroRoomPreview
                      theme={theme}
                      warmedThemes={warmedThemes}
                      compact
                    />
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl border border-[#f5c16c]/25 bg-[#1a0a11]/65 p-3.5">
                  <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[#f5c16c]/40 bg-[#d62828]/25 text-[#ffd98a]">
                    <Lock className="h-3.5 w-3.5" />
                  </div>
                  <span>
                    <span className="block text-xs font-semibold text-[#fff6e5] sm:text-sm">
                      Mặc định chờ đến Giao thừa (06/02/2027) mới mở lời chúc
                    </span>
                    <span className="mt-0.5 block text-[11px] text-[#c7a9b0]">
                      Tất cả lời chúc sẽ được giữ bí mật bất ngờ đến đúng 00:00
                      Mùng 1 Tết Đinh Mùi!
                    </span>
                  </span>
                </div>

                {createError && (
                  <p
                    role="alert"
                    className="rounded-xl border border-rose-400/40 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-100"
                  >
                    {createError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={creating}
                  onPointerEnter={() => anticipateCreateFlow()}
                  onTouchStart={() => anticipateCreateFlow()}
                  className="tet-btn-primary w-full cursor-pointer rounded-2xl px-6 py-3.5 text-sm font-bold sm:text-base"
                >
                  {creating
                    ? 'Đang dựng gian phòng Tết...'
                    : 'Tạo Gian Phòng Tết Ngay →'}
                </button>
              </form>

              {googleAuthEnabled && (
                <div className="mt-4 border-t border-[#f5c16c]/15 pt-4 text-center">
                  <Link
                    href="/api/auth/signin?callbackUrl=/"
                    prefetch={false}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-[#f5c16c]/30 bg-[#2a111a]/80 px-4 py-2.5 text-xs font-semibold text-[#fff6e5] transition hover:border-[#f5c16c]/60 hover:bg-[#3d1927]"
                  >
                    <Sparkles className="h-4 w-4 text-[#ffd98a]" />
                    <span>Đăng nhập bằng Google để tự lưu nhà</span>
                  </Link>
                </div>
              )}
            </div>

          </section>
        </div>
      </main>

      {/* One-time owner secret modal right after house creation */}
      {createdHouse && createdOwnerCode && !navigatingToRoom && (
        <OwnerSecretModal
          open={true}
          slug={createdHouse.slug}
          houseTitle={createdHouse.title}
          ownerName={createdHouse.ownerName}
          ownerCode={createdOwnerCode}
          onContinue={() => {
            pendingResetFlowRef.current = 'create';
            setNavigatingToRoom(true);
            router.push(getHousePath(createdHouse.slug, createdHouse.ownerName));
          }}
        />
      )}

      {/* Cute waiting overlay with random Tết wishes while creating or entering room */}
      {(creating || navigatingToRoom) && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#14070d]/82 p-4 backdrop-blur-md"
        >
          <CuteTetLoader
            title={
              creating
                ? 'Đang dựng gian phòng Tết ấm cúng cho bạn...'
                : 'Đang mở cửa bước vào gian phòng Tết...'
            }
            subtitle="Vui lòng chờ chút xíu, hoa đào đang nở và đèn lồng đang thắp sáng..."
          />
        </div>
      )}
    </div>
  );
}

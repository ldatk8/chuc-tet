'use client';

import { useRef, useState } from 'react';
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
import { OwnerSecretModal } from '@/components/house/OwnerModals';
import { THEME_OPTIONS } from '@/components/house/ui-meta';
import { CuteTetLoader } from '@/components/ui/CuteTetLoader';
import { MAX_HOUSE_TITLE_LENGTH, MAX_OWNER_NAME_LENGTH } from '@/lib/constants';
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

  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // One-time owner secret modal state
  const [createdHouse, setCreatedHouse] = useState<PublicHouseDTO | null>(null);
  const [createdOwnerCode, setCreatedOwnerCode] = useState<string | null>(null);
  const [navigatingToRoom, setNavigatingToRoom] = useState(false);

  // Return to my house by code
  const returnCodeInputRef = useRef<HTMLInputElement | null>(null);
  const [returnCode, setReturnCode] = useState('');
  const [returning, setReturning] = useState(false);
  const [returnError, setReturnError] = useState<string | null>(null);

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
        error?: string;
      };

      if (!response.ok || !data.isOwner || !data.slug) {
        setReturnError(
          data.error ?? 'Mã chủ nhà không chính xác hoặc không tìm thấy nhà.'
        );
        returnCodeInputRef.current?.focus();
        return;
      }

      setNavigatingToRoom(true);
      router.push(`/nha/${data.slug}`);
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
      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-4 pt-5 pb-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#f5c16c]/55 bg-[#d62828]/35 text-xl shadow-[0_0_24px_rgba(214,40,40,0.3)]">
            🏮
          </div>
          <div>
            <p className="font-serif text-lg font-bold leading-none text-[#ffd98a]">
              Tết sum vầy
            </p>
            <p className="mt-0.5 text-[11px] text-[#d8bfc4]">
              Xuân Đinh Mùi 2027
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <TetMusicControl />
          <a
            href="#vao-lai-nha"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#f5c16c]/30 bg-[#2a111a]/75 px-3.5 py-2 text-xs font-medium text-[#ffe3a3] backdrop-blur-md transition hover:border-[#f5c16c]/65"
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Vào lại nhà của tôi</span>
            <span className="sm:hidden">Mã chủ nhà</span>
          </a>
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

 

              {/* Mobile quick-jump CTA so phone visitors reach the creation form immediately */}
              <div className="pt-1 lg:hidden">
                <a
                  href="#tao-phong-tet"
                  className="tet-btn-primary inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold shadow-lg"
                >
                  <Sparkles className="h-4 w-4 text-[#ffd98a]" />
                  <span>Tạo phòng Tết của tôi ngay</span>
                  <span aria-hidden="true">↓</span>
                </a>
              </div>
            </div>

            {/* Static Instant Preview Illustration Frame (0 KB WebGL on landing) */}
            <div className="tet-glass animate-fade-up relative overflow-hidden rounded-[2rem] border-[#f5c16c]/35 p-2 shadow-[0_28px_80px_rgba(0,0,0,0.55)]">
              <div className="relative h-[310px] w-full overflow-hidden rounded-[1.5rem] bg-[#190b11] sm:h-[420px] lg:h-[480px]">
                <Image
                  src="/preview-room-v2.jpg"
                  alt="Minh họa gian phòng khách Tết Sum Vầy ấm cúng khi đầy ắp lời chúc"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover object-center transition-all duration-500"
                />

                {/* Subtle theme-aware ambient tint overlay */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 transition-colors duration-300 ${
                    theme === 'nam'
                      ? 'bg-amber-400/10 mix-blend-soft-light'
                      : theme === 'xua'
                        ? 'bg-orange-500/15 mix-blend-soft-light'
                        : 'bg-transparent'
                  }`}
                />

                {/* Bottom legibility gradient */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#16080e]/85 via-[#16080e]/30 to-transparent"
                />

                {/* Corner preview badges */}


  

                {/* Theme quick preview pills */}
                {/* <div className="absolute right-3 bottom-3 left-3 flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
                  {THEME_OPTIONS.map((opt) => {
                    const active = theme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTheme(opt.id)}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur-md transition ${
                          active
                            ? 'border-[#ffd98a] bg-[#a61921]/90 text-[#fff8eb] shadow-[0_0_18px_rgba(245,193,108,0.3)]'
                            : 'border-[#f5c16c]/30 bg-[#1a0a11]/80 text-[#f2dfe3] hover:border-[#f5c16c]/65'
                        }`}
                      >
                        <span aria-hidden="true">{opt.blossomEmoji}</span>
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div> */}
              </div>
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
                    id="create-owner-name"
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
                          onClick={() => setTheme(opt.id)}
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

            {/* Compact Return To My House Panel */}
            <div
              id="vao-lai-nha"
              className="tet-glass animate-fade-up rounded-3xl p-5"
            >
              <div className="mb-3 flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#ffd98a]" />
                <h3
                  id="return-house-heading"
                  className="font-serif text-base font-bold text-[#ffd98a]"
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
                    className="min-w-0 flex-1 rounded-xl border border-[#f5c16c]/25 bg-[#180910]/85 px-3.5 py-2.5 font-mono text-xs tracking-wider text-[#fff6e5] placeholder:text-[#a88a91] focus:border-[#f5c16c] focus:outline-none focus:ring-2 focus:ring-[#f5c16c]/20"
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
        </div>
      </main>

      {/* One-time owner secret modal right after house creation */}
      {createdHouse && createdOwnerCode && !navigatingToRoom && (
        <OwnerSecretModal
          open={true}
          slug={createdHouse.slug}
          houseTitle={createdHouse.title}
          ownerCode={createdOwnerCode}
          onContinue={() => {
            setNavigatingToRoom(true);
            router.push(`/nha/${createdHouse.slug}`);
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

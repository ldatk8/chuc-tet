'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  KeyRound,
  Lock,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { OwnerSecretModal } from '@/components/house/OwnerModals';
import { extractHouseSlug, THEME_OPTIONS } from '@/components/house/ui-meta';
import { LivingRoomViewport } from '@/components/room3d/LivingRoomViewport';
import { MAX_HOUSE_TITLE_LENGTH, MAX_OWNER_NAME_LENGTH } from '@/lib/constants';
import type { HouseTheme, PublicHouseDTO, PublicWishDTO } from '@/types/house';

interface LandingExperienceProps {
  googleAuthEnabled: boolean;
}

const PREVIEW_SAMPLE_WISHES: PublicWishDTO[] = [
  {
    id: 'sample-1',
    senderName: 'Con cháu nội ngoại',
    placements: [
      { itemType: 'ong-ba-quay-quan', pageIndex: 0, slotIndex: 0, isTreeOrnament: false },
      { itemType: 'bo-me-don-xuan', pageIndex: 0, slotIndex: 1, isTreeOrnament: false },
    ],
    cardTemplate: 'do-truyen-thong',
    isPublic: true,
    createdAt: '2026-12-25T05:00:00.000Z',
    isTimeLocked: false,
    canRead: true,
    message: 'Kính chúc ông bà và bố mẹ năm mới dồi dào sức khỏe, bình an sum vầy.',
  },
  {
    id: 'sample-2',
    senderName: 'Cô Út',
    placements: [
      { itemType: 'em-be-ao-dai', pageIndex: 0, slotIndex: 2, isTreeOrnament: false },
      { itemType: 'banh-chung', pageIndex: 0, slotIndex: 4, isTreeOrnament: false },
    ],
    cardTemplate: 'vang-hoang-gia',
    isPublic: true,
    createdAt: '2026-12-25T05:01:00.000Z',
    isTimeLocked: false,
    canRead: true,
    message: 'Chúc cả nhà bánh chưng xanh đầy đủ, tiếng cười trẻ thơ rộn ràng!',
  },
  {
    id: 'sample-3',
    senderName: 'Anh Hải',
    placements: [
      { itemType: 'bo-am-tra', pageIndex: 0, slotIndex: 5, isTreeOrnament: false },
      { itemType: 'banh-tet', pageIndex: 0, slotIndex: 6, isTreeOrnament: false },
    ],
    cardTemplate: 'xuan-hoi-hoa',
    isPublic: true,
    createdAt: '2026-12-25T05:02:00.000Z',
    isTimeLocked: false,
    canRead: true,
    message: 'Mời cả nhà chén trà nóng đầu xuân, chúc năm mới vạn sự hanh thông.',
  },
  {
    id: 'sample-4',
    senderName: 'Chị Lan',
    placements: [
      { itemType: 'hop-mut-tet', pageIndex: 0, slotIndex: 7, isTreeOrnament: false },
      { itemType: 'dua-hau-do', pageIndex: 0, slotIndex: 8, isTreeOrnament: false },
    ],
    cardTemplate: 'do-truyen-thong',
    isPublic: true,
    createdAt: '2026-12-25T05:03:00.000Z',
    isTimeLocked: false,
    canRead: true,
    message: 'Chúc gia đình ngọt ngào như khay mứt Tết và đỏ thắm may mắn!',
  },
  {
    id: 'sample-5',
    senderName: 'Minh Thư',
    placements: [
      { itemType: 'mam-ngu-qua-bac', pageIndex: 0, slotIndex: 10, isTreeOrnament: false },
      { itemType: 'binh-hoa-loc', pageIndex: 0, slotIndex: 11, isTreeOrnament: false },
    ],
    cardTemplate: 'vang-hoang-gia',
    isPublic: true,
    createdAt: '2026-12-25T05:04:00.000Z',
    isTimeLocked: false,
    canRead: true,
    message: 'Mâm ngũ quả bưởi đỏ chữ Lộc cầu chúc gia đạo an khang thịnh vượng.',
  },
  {
    id: 'sample-6',
    senderName: 'Hội bạn đại học',
    placements: [
      { itemType: 'thoi-vang-tai-loc', pageIndex: 0, slotIndex: 12, isTreeOrnament: false },
      { itemType: 'meo-than-tai', pageIndex: 0, slotIndex: 13, isTreeOrnament: false },
    ],
    cardTemplate: 'vang-hoang-gia',
    isPublic: true,
    createdAt: '2026-12-25T05:05:00.000Z',
    isTimeLocked: false,
    canRead: true,
    message: 'Chúc sự nghiệp phất lên như diều gặp gió, tiền vô như nước!',
  },
  {
    id: 'sample-7',
    senderName: 'Bác Ba',
    placements: [
      { itemType: 'cau-doi-do', pageIndex: 0, slotIndex: 15, isTreeOrnament: false },
      { itemType: 'long-den-tron', pageIndex: 0, slotIndex: 16, isTreeOrnament: false },
    ],
    cardTemplate: 'do-truyen-thong',
    isPublic: true,
    createdAt: '2026-12-25T05:06:00.000Z',
    isTimeLocked: false,
    canRead: true,
    message: 'Xuân an khang đức tài như ý — Niên thịnh vượng phúc thọ vô biên.',
  },
  {
    id: 'sample-8',
    senderName: 'Nhóm đồng nghiệp',
    placements: [
      { itemType: 'quat-giay-do', pageIndex: 0, slotIndex: 17, isTreeOrnament: false },
      { itemType: 'day-phao-tet', pageIndex: 0, slotIndex: 18, isTreeOrnament: false },
    ],
    cardTemplate: 'xuan-hoi-hoa',
    isPublic: true,
    createdAt: '2026-12-25T05:07:00.000Z',
    isTimeLocked: false,
    canRead: true,
    message: 'Rộn ràng pháo nổ mừng năm mới, chúc mọi dự định đều thành công!',
  },
  {
    id: 'sample-9',
    senderName: 'Em Nam',
    placements: [
      { itemType: 'bao-li-xi', pageIndex: 0, slotIndex: 20, isTreeOrnament: true },
      { itemType: 'li-xi-vang', pageIndex: 0, slotIndex: 21, isTreeOrnament: true },
    ],
    cardTemplate: 'do-truyen-thong',
    isPublic: true,
    createdAt: '2026-12-25T05:08:00.000Z',
    isTimeLocked: false,
    canRead: true,
    message: 'Gửi bao lì xì treo đầy cành đào, chúc cả năm đỏ son may mắn!',
  },
  {
    id: 'sample-10',
    senderName: 'Phương Thảo',
    placements: [
      { itemType: 'long-den-hoi-an', pageIndex: 0, slotIndex: 22, isTreeOrnament: true },
      { itemType: 'bao-li-xi', pageIndex: 0, slotIndex: 23, isTreeOrnament: true },
    ],
    cardTemplate: 'xuan-hoi-hoa',
    isPublic: true,
    createdAt: '2026-12-25T05:09:00.000Z',
    isTimeLocked: false,
    canRead: true,
    message: 'Xuân Đinh Mùi bình yên, lung linh như đèn lồng Hội An đêm giao thừa.',
  },
  {
    id: 'sample-11',
    senderName: 'Gia đình chú Tuấn',
    placements: [
      { itemType: 'li-xi-vang', pageIndex: 0, slotIndex: 24, isTreeOrnament: true },
      { itemType: 'long-den-hoi-an', pageIndex: 0, slotIndex: 25, isTreeOrnament: true },
    ],
    cardTemplate: 'vang-hoang-gia',
    isPublic: true,
    createdAt: '2026-12-25T05:10:00.000Z',
    isTimeLocked: false,
    canRead: true,
    message: 'Chúc mừng năm mới vạn sự cát tường, tấn tài tấn lộc!',
  },
];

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

  // Preview theme
  const [previewTheme, setPreviewTheme] = useState<HouseTheme>('bac');

  // Create house form state
  const [ownerName, setOwnerName] = useState('');
  const [title, setTitle] = useState('');
  const [theme, setTheme] = useState<HouseTheme>('bac');
  const [lockUntilGiaoThua, setLockUntilGiaoThua] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // One-time owner secret modal state
  const [createdHouse, setCreatedHouse] = useState<PublicHouseDTO | null>(null);
  const [createdOwnerCode, setCreatedOwnerCode] = useState<string | null>(null);

  // Return to my house by code
  const [returnSlugInput, setReturnSlugInput] = useState('');
  const [returnCode, setReturnCode] = useState('');
  const [returning, setReturning] = useState(false);
  const [returnError, setReturnError] = useState<string | null>(null);

  function handleSelectPreviewTheme(next: HouseTheme) {
    setPreviewTheme(next);
    setTheme(next);
  }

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
          lockUntilGiaoThua,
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

    const slug = extractHouseSlug(returnSlugInput);
    if (!slug) {
      setReturnError(
        'Vui lòng dán đúng link phòng (ví dụ .../nha/abc1234567) hoặc mã nhà.'
      );
      return;
    }

    const code = returnCode.trim();
    if (code.length < 8) {
      setReturnError('Vui lòng nhập đầy đủ mã chủ nhà (TET-XXXX-XXXX-XXXX).');
      return;
    }

    setReturning(true);
    try {
      const response = await fetch(
        `/api/houses/${encodeURIComponent(slug)}/verify-code`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ownerCode: code }),
        }
      );

      const data = (await response.json()) as {
        ok?: boolean;
        isOwner?: boolean;
        error?: string;
      };

      if (!response.ok || !data.isOwner) {
        setReturnError(
          data.error ?? 'Mã chủ nhà không chính xác hoặc không tìm thấy nhà.'
        );
        return;
      }

      router.push(`/nha/${slug}`);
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
              Nhà Tết Sum Vầy
            </p>
            <p className="mt-0.5 text-[11px] text-[#d8bfc4]">
              Xuân Đinh Mùi 2027 • 3D Interactive
            </p>
          </div>
        </div>

        <a
          href="#vao-lai-nha"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#f5c16c]/30 bg-[#2a111a]/75 px-3.5 py-2 text-xs font-medium text-[#ffe3a3] backdrop-blur-md transition hover:border-[#f5c16c]/65"
        >
          <KeyRound className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Vào lại nhà của tôi</span>
          <span className="sm:hidden">Mã chủ nhà</span>
        </a>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl px-4 pt-4 sm:px-6 lg:px-8 lg:pt-6">
        {/* Hero Grid: Left 3D Diorama Preview + Right Create House Form */}
        <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12 lg:gap-8">
          {/* Left column: Headline + Interactive 3D Diorama */}
          <section className="space-y-5 lg:col-span-7">
            <div className="animate-fade-up space-y-3 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#f5c16c]/40 bg-[#d62828]/20 px-3.5 py-1 text-xs font-semibold text-[#ffd98a]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Không cần đăng ký • Chia sẻ link & QR ngay</span>
              </div>

              <h1 className="font-serif text-3xl font-extrabold leading-[1.16] tracking-tight text-[#fff6e5] sm:text-5xl">
                Dựng <span className="text-[#ffd98a]">Gian Phòng Tết 3D</span>{' '}
                để nhận lời chúc sum vầy
              </h1>

              <p className="mx-auto max-w-2xl text-sm leading-relaxed text-[#e5cdd2] sm:text-base lg:mx-0">
                Người thân và bạn bè ghé link sẽ mang theo Ông Bà, Bánh Chưng,
                Mâm Ngũ Quả, Câu Đối, treo Lì Xì lên cây Đào/Mai và rút bao lì
                xì nhân phẩm vui vẻ!
              </p>
            </div>

            {/* Live Interactive 3D Diorama Frame */}
            <div className="tet-glass animate-fade-up relative overflow-hidden rounded-[2rem] border-[#f5c16c]/35 p-2 shadow-[0_28px_80px_rgba(0,0,0,0.55)]">
              <div className="relative h-[360px] w-full overflow-hidden rounded-[1.5rem] bg-[#190b11] sm:h-[430px] lg:h-[480px]">
                <LivingRoomViewport
                  theme={previewTheme}
                  cozyLevel={3}
                  wishes={PREVIEW_SAMPLE_WISHES}
                  activePage={0}
                  previewMode={true}
                />

                {/* Corner live badge */}
                <div className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-[#f5c16c]/45 bg-[#1d0b13]/80 px-3 py-1 text-[11px] font-semibold text-[#ffe3a3] backdrop-blur-md">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                  <span>Xem trước 3D • Kéo để xoay</span>
                </div>

                {/* Theme quick preview pills */}
                <div className="absolute right-3 bottom-3 left-3 flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
                  {THEME_OPTIONS.map((opt) => {
                    const active = previewTheme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectPreviewTheme(opt.id)}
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
                </div>
              </div>
            </div>
          </section>

          {/* Right column: Create House Card + Return By Owner Code */}
          <section className="space-y-5 lg:col-span-5 lg:pt-8">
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
                          onClick={() => handleSelectPreviewTheme(opt.id)}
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

                <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#f5c16c]/20 bg-[#1a0a11]/65 p-3.5 transition hover:border-[#f5c16c]/40">
                  <input
                    type="checkbox"
                    checked={lockUntilGiaoThua}
                    onChange={(event) =>
                      setLockUntilGiaoThua(event.target.checked)
                    }
                    className="mt-0.5 h-4 w-4 rounded accent-[#d62828]"
                  />
                  <span>
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-[#fff6e5] sm:text-sm">
                      <Lock className="h-3.5 w-3.5 text-[#ffd98a]" />
                      Chờ đến Giao thừa Tết Đinh Mùi (06/02/2027) mới mở lời chúc
                    </span>
                    <span className="mt-0.5 block text-[11px] text-[#c7a9b0]">
                      Bí mật bất ngờ đến đúng 00:00 Mùng 1 Tết!
                    </span>
                  </span>
                </label>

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
                <h3 className="font-serif text-base font-bold text-[#ffd98a]">
                  Vào lại nhà của tôi bằng Mã chủ nhà
                </h3>
              </div>

              <form onSubmit={handleReturnToHouse} className="space-y-2.5">
                <input
                  type="text"
                  value={returnSlugInput}
                  onChange={(event) => setReturnSlugInput(event.target.value)}
                  placeholder="Dán link phòng (.../nha/abc1234567) hoặc mã nhà"
                  aria-label="Link hoặc mã gian phòng"
                  className="w-full rounded-xl border border-[#f5c16c]/25 bg-[#180910]/85 px-3.5 py-2.5 text-xs text-[#fff6e5] placeholder:text-[#a88a91] focus:border-[#f5c16c] focus:outline-none focus:ring-2 focus:ring-[#f5c16c]/20"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    value={returnCode}
                    onChange={(event) => setReturnCode(event.target.value)}
                    placeholder="TET-XXXX-XXXX-XXXX"
                    aria-label="Mã bí mật chủ nhà"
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
      {createdHouse && createdOwnerCode && (
        <OwnerSecretModal
          open={true}
          slug={createdHouse.slug}
          houseTitle={createdHouse.title}
          ownerCode={createdOwnerCode}
          onContinue={() => router.push(`/nha/${createdHouse.slug}`)}
        />
      )}
    </div>
  );
}

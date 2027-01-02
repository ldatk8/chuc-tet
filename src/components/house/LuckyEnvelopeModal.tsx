'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Home, Sparkles, X } from 'lucide-react';
import { TET_ITEM_MAP } from '@/lib/tet-items';
import type { LuckyMoneyResult, PublicWishDTO } from '@/types/house';
import { CARD_TEMPLATE_MAP, RARITY_META } from './ui-meta';

interface LuckyEnvelopeModalProps {
  open: boolean;
  luckyMoney: LuckyMoneyResult | null;
  houseTitle?: string;
  ownerName?: string;
  recentWish?: PublicWishDTO | null;
  onClose: () => void;
}

interface ConfettiPiece {
  id: number;
  tx: string;
  ty: string;
  rot: string;
  color: string;
  size: number;
}

const CONFETTI_PIECES: readonly ConfettiPiece[] = [
  { id: 1, tx: '-115px', ty: '-125px', rot: '220deg', color: '#ffd98a', size: 10 },
  { id: 2, tx: '120px', ty: '-120px', rot: '-260deg', color: '#ff6b6b', size: 9 },
  { id: 3, tx: '-70px', ty: '-150px', rot: '180deg', color: '#ffe599', size: 8 },
  { id: 4, tx: '64px', ty: '-155px', rot: '-190deg', color: '#f5c16c', size: 11 },
  { id: 5, tx: '-145px', ty: '-45px', rot: '310deg', color: '#ff99aa', size: 8 },
  { id: 6, tx: '148px', ty: '-40px', rot: '-300deg', color: '#ffd166', size: 10 },
  { id: 7, tx: '-22px', ty: '-165px', rot: '280deg', color: '#ff595e', size: 9 },
  { id: 8, tx: '26px', ty: '-135px', rot: '-160deg', color: '#fff3b0', size: 8 },
  { id: 9, tx: '-98px', ty: '25px', rot: '240deg', color: '#f4a261', size: 9 },
  { id: 10, tx: '104px', ty: '30px', rot: '-210deg', color: '#ffd98a', size: 8 },
  { id: 11, tx: '-138px', ty: '-95px', rot: '160deg', color: '#ffcad4', size: 7 },
  { id: 12, tx: '136px', ty: '-90px', rot: '-240deg', color: '#f77f00', size: 8 },
];

export function LuckyEnvelopeModal({
  open,
  luckyMoney,
  houseTitle,
  ownerName,
  recentWish,
  onClose,
}: LuckyEnvelopeModalProps) {
  if (!open || !luckyMoney) {
    return null;
  }

  return (
    <LuckyEnvelopeModalBody
      key={`${luckyMoney.amount}-${luckyMoney.title}-${recentWish?.id ?? 'new'}`}
      luckyMoney={luckyMoney}
      houseTitle={houseTitle}
      ownerName={ownerName}
      recentWish={recentWish}
      onClose={onClose}
    />
  );
}

function LuckyEnvelopeModalBody({
  luckyMoney,
  houseTitle,
  ownerName,
  recentWish,
  onClose,
}: {
  luckyMoney: LuckyMoneyResult;
  houseTitle?: string;
  ownerName?: string;
  recentWish?: PublicWishDTO | null;
  onClose: () => void;
}) {
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const rarityMeta = RARITY_META[luckyMoney.rarity];
  const cardMeta =
    CARD_TEMPLATE_MAP[recentWish?.cardTemplate ?? 'thiep-01'] ??
    CARD_TEMPLATE_MAP['thiep-01'];
  const isLightGoldCard = false;
  const recipientLabel = ownerName?.trim() || houseTitle;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/78 p-2 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lucky-envelope-title"
      onClick={onClose}
    >
      <div
        className={`animate-fade-up relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl pb-[max(1.25rem,env(safe-area-inset-bottom))] text-center sm:pb-0 ${
          opened ? '' : 'tet-glass p-6 sm:p-7'
        }`}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-3.5 right-3.5 z-20 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#f5c16c]/35 bg-[#2a111a]/80 text-[#f5dec9] backdrop-blur transition hover:border-[#f5c16c] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {!opened ? (
          <div className="py-2">
            <p className="mb-1 text-xs font-semibold tracking-[0.2em] text-[#ffd98a] uppercase">
              Lời chúc đã vào phòng!
            </p>
            <h2
              id="lucky-envelope-title"
              className="mb-6 font-serif text-2xl font-bold text-[#fff6e5]"
            >
              Bấm mở bao lì xì & nhận Thiệp Xuân!
            </h2>

            <button
              type="button"
              onClick={() => setOpened(true)}
              aria-label="Mở bao lì xì"
              className="animate-shake-envelope animate-glow-pulse group relative mx-auto mb-6 flex h-56 w-40 cursor-pointer flex-col items-center justify-between overflow-hidden rounded-2xl border-2 border-[#f5c16c] bg-gradient-to-b from-[#d62828] via-[#b81b22] to-[#871117] p-4 shadow-2xl transition hover:scale-105"
            >
              {/* Decorative top flap */}
              <div className="absolute inset-x-0 top-0 h-20 rounded-b-[100%] border-b-2 border-[#f5c16c]/80 bg-gradient-to-b from-[#e63946] to-[#be1c23]" />
              <div className="relative z-10 mt-10 flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#fff2c2] bg-gradient-to-br from-[#ffd98a] to-[#d99b26] font-serif text-xl font-extrabold text-[#7d1117] shadow-lg transition group-hover:scale-110">
                Lộc
              </div>
              <div className="relative z-10 space-y-0.5 text-center">
                <p className="font-serif text-xs font-semibold tracking-wider text-[#ffe3a3]">
                  XUÂN ĐINH MÙI
                </p>
                <p className="text-[11px] text-[#fff2d6]/90">Chạm để mở ✨</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setOpened(true)}
              className="tet-btn-gold inline-flex cursor-pointer items-center gap-2 rounded-2xl px-6 py-3 text-sm font-bold"
            >
              <Sparkles className="h-4 w-4" />
              <span>Rút lộc & mở thiệp ngay</span>
            </button>
          </div>
        ) : (
          <div className="relative p-1.5 sm:p-2">
            {/* Pure CSS confetti burst */}
            <div
              className="pointer-events-none fixed top-1/2 left-1/2 z-30 h-0 w-0"
              aria-hidden="true"
            >
              {CONFETTI_PIECES.map((piece) => (
                <span
                  key={piece.id}
                  className="animate-confetti absolute block rounded-sm"
                  style={
                    {
                      width: `${piece.size}px`,
                      height: `${piece.size * 0.6}px`,
                      backgroundColor: piece.color,
                      '--tx': piece.tx,
                      '--ty': piece.ty,
                      '--rot': piece.rot,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>

            {/* Traditional Vietnamese Tết Greeting Card */}
            <div
              className={`relative overflow-hidden rounded-[1.75rem] border-2 p-5 shadow-[0_24px_70px_rgba(0,0,0,0.65)] sm:p-6 ${cardMeta.cardClass}`}
            >
              {/* Inner ornate double gold border */}
              <div
                className="pointer-events-none absolute inset-2.5 rounded-[1.25rem] border border-current/35"
                aria-hidden="true"
              />
              {/* Four festive corner motifs */}
              <span
                className="pointer-events-none absolute top-4 left-4 text-lg opacity-85"
                aria-hidden="true"
              >
                🏮
              </span>
              <span
                className="pointer-events-none absolute top-4 right-11 text-lg opacity-85"
                aria-hidden="true"
              >
                🌸
              </span>
              <span
                className="pointer-events-none absolute bottom-4 left-4 text-base opacity-80"
                aria-hidden="true"
              >
                🧧
              </span>
              <span
                className="pointer-events-none absolute right-4 bottom-4 text-base opacity-80"
                aria-hidden="true"
              >
                🌼
              </span>

              <div className="relative z-10 px-1 pt-2 pb-1">
                <p
                  className={`text-[10px] font-bold tracking-[0.22em] uppercase ${
                    isLightGoldCard ? 'text-[#7c221f]/80' : 'text-[#ffe3a3]/90'
                  }`}
                >
                  Chúc Mừng Năm Mới • Xuân Đinh Mùi 2027
                </p>

                <h2
                  id="lucky-envelope-title"
                  className="mt-1.5 font-serif text-2xl font-extrabold tracking-tight sm:text-3xl"
                >
                  Thiệp Chúc Tết Sum Vầy
                </h2>

                {/* Greeting recipient & sender */}
                <div
                  className={`mt-3 rounded-2xl border px-3.5 py-2.5 text-left text-xs leading-relaxed ${
                    isLightGoldCard
                      ? 'border-[#8e141c]/25 bg-white/45 text-[#4a1a17]'
                      : 'border-[#ffd98a]/30 bg-black/22 text-[#fff4e4]'
                  }`}
                >
                  {recipientLabel && (
                    <p>
                      <span className="opacity-75">Thân gửi: </span>
                      <strong className="font-semibold">{recipientLabel}</strong>
                    </p>
                  )}
                  {recentWish && (
                    <p className="mt-0.5">
                      <span className="opacity-75">Người chúc: </span>
                      <strong className="font-semibold">
                        {recentWish.senderName}
                      </strong>
                    </p>
                  )}
                  {recentWish && recentWish.placements.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {recentWish.placements.map((placement, idx) => {
                        const meta = TET_ITEM_MAP[placement.itemType];
                        return (
                          <span
                            key={`${recentWish.id}-card-${idx}`}
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                              isLightGoldCard
                                ? 'border-[#8e141c]/30 bg-[#8e141c]/10 text-[#6e1718]'
                                : 'border-[#ffd98a]/40 bg-black/25 text-[#ffe3a3]'
                            }`}
                          >
                            <span aria-hidden="true">{meta.emoji}</span>
                            <span>{meta.name}</span>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Golden-rimmed Lucky Money Medallion */}
                <div className="mt-4 rounded-2xl border-2 border-[#f5c16c] bg-gradient-to-b from-[#b81b22] via-[#961219] to-[#6b0d12] px-4 py-4 text-[#fff6e5] shadow-[0_12px_28px_rgba(0,0,0,0.3)]">
                  <div className="mb-1.5 flex items-center justify-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${rarityMeta.badgeClass}`}
                    >
                      <Sparkles className="h-3 w-3" />
                      {rarityMeta.label}
                    </span>
                  </div>
                  <p className="text-[10px] font-medium tracking-[0.2em] text-[#ffd98a]/85 uppercase">
                    Lộc đầu năm • Lì xì vui vẻ
                  </p>
                  <p className="mt-0.5 font-serif text-4xl font-extrabold tracking-tight text-[#ffd98a] drop-shadow">
                    {luckyMoney.formattedAmount}
                  </p>
                  <p className="mt-1 font-serif text-sm font-semibold text-[#ffe8bd]">
                    {luckyMoney.title}
                  </p>
                  <p className="mt-2 rounded-xl bg-black/22 px-3 py-2 text-xs leading-relaxed text-[#fdf0d8]">
                    “{luckyMoney.fortune}”
                  </p>
                </div>

                {/* Actions: Create Own House CTA + Close */}
                <div className="mt-4 space-y-2.5">
                  <Link
                    href="/#tao-phong-tet"
                    className="tet-btn-gold flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold shadow-lg"
                  >
                    <Home className="h-4 w-4" />
                    <span>Tạo Gian Phòng Tết Của Riêng Bạn</span>
                    <span aria-hidden="true">→</span>
                  </Link>

                  <button
                    type="button"
                    onClick={onClose}
                    className={`w-full cursor-pointer rounded-2xl border px-4 py-2.5 text-xs font-semibold transition ${
                      isLightGoldCard
                        ? 'border-[#8e141c]/30 bg-white/40 text-[#6e1718] hover:bg-white/65'
                        : 'border-[#ffd98a]/35 bg-black/25 text-[#fff4e4] hover:bg-black/40'
                    }`}
                  >
                    Ngắm lại phòng của {ownerName ?? 'gia chủ'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default LuckyEnvelopeModal;

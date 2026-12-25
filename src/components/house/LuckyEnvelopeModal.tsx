'use client';

import { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import type { LuckyMoneyResult } from '@/types/house';
import { RARITY_META } from './ui-meta';

interface LuckyEnvelopeModalProps {
  open: boolean;
  luckyMoney: LuckyMoneyResult | null;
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
  { id: 1, tx: '-110px', ty: '-120px', rot: '220deg', color: '#ffd98a', size: 10 },
  { id: 2, tx: '115px', ty: '-115px', rot: '-260deg', color: '#ff6b6b', size: 9 },
  { id: 3, tx: '-65px', ty: '-145px', rot: '180deg', color: '#ffe599', size: 8 },
  { id: 4, tx: '60px', ty: '-150px', rot: '-190deg', color: '#f5c16c', size: 11 },
  { id: 5, tx: '-140px', ty: '-45px', rot: '310deg', color: '#ff99aa', size: 8 },
  { id: 6, tx: '145px', ty: '-40px', rot: '-300deg', color: '#ffd166', size: 10 },
  { id: 7, tx: '-20px', ty: '-160px', rot: '280deg', color: '#ff595e', size: 9 },
  { id: 8, tx: '24px', ty: '-130px', rot: '-160deg', color: '#fff3b0', size: 8 },
  { id: 9, tx: '-95px', ty: '25px', rot: '240deg', color: '#f4a261', size: 9 },
  { id: 10, tx: '100px', ty: '30px', rot: '-210deg', color: '#ffd98a', size: 8 },
  { id: 11, tx: '-135px', ty: '-95px', rot: '160deg', color: '#ffcad4', size: 7 },
  { id: 12, tx: '132px', ty: '-90px', rot: '-240deg', color: '#f77f00', size: 8 },
];

export function LuckyEnvelopeModal({
  open,
  luckyMoney,
  onClose,
}: LuckyEnvelopeModalProps) {
  if (!open || !luckyMoney) {
    return null;
  }

  return (
    <LuckyEnvelopeModalBody
      key={`${luckyMoney.amount}-${luckyMoney.title}`}
      luckyMoney={luckyMoney}
      onClose={onClose}
    />
  );
}

function LuckyEnvelopeModalBody({
  luckyMoney,
  onClose,
}: {
  luckyMoney: LuckyMoneyResult;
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lucky-envelope-title"
      onClick={onClose}
    >
      <div
        className="tet-glass animate-fade-up relative w-full max-w-sm overflow-hidden rounded-3xl p-6 text-center sm:p-7"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-4 right-4 z-10 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#f5c16c]/25 bg-[#2a111a]/70 text-[#f5dec9] transition hover:border-[#f5c16c]/60 hover:text-white"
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
              Bấm mở bao lì xì nhân phẩm!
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
              <span>Rút lộc ngay</span>
            </button>
          </div>
        ) : (
          <div className="relative py-2">
            {/* Pure CSS confetti burst */}
            <div
              className="pointer-events-none absolute top-1/2 left-1/2 h-0 w-0"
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

            <div className="animate-fade-up relative z-10">
              <span
                className={`mb-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${rarityMeta.badgeClass}`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {rarityMeta.label}
              </span>

              <h2
                id="lucky-envelope-title"
                className="mb-1 font-serif text-lg font-semibold text-[#ffe8bd]"
              >
                {luckyMoney.title}
              </h2>

              <div className="my-4 rounded-2xl border border-[#f5c16c]/55 bg-gradient-to-b from-[#a61921] to-[#690e14] px-4 py-6 shadow-[0_14px_32px_rgba(214,40,40,0.35)]">
                <p className="mb-1 text-[11px] font-medium tracking-[0.22em] text-[#ffd98a]/85 uppercase">
                  Lì xì nhân phẩm (tượng trưng vui vẻ)
                </p>
                <p className="font-serif text-4xl font-extrabold tracking-tight text-[#ffd98a] drop-shadow sm:text-5xl">
                  {luckyMoney.formattedAmount}
                </p>
              </div>

              <p className="mb-6 rounded-2xl border border-[#f5c16c]/20 bg-[#1a0a11]/70 px-4 py-3 text-sm leading-relaxed text-[#f7e7d8]">
                “{luckyMoney.fortune}”
              </p>

              <button
                type="button"
                onClick={onClose}
                className="tet-btn-primary w-full cursor-pointer rounded-2xl px-5 py-3 text-sm font-semibold"
              >
                Tuyệt vời! Ngắm lại gian phòng
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

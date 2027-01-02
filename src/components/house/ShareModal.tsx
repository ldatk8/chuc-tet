'use client';

import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, QrCode, Share2, X } from 'lucide-react';
import { getHousePath, getHouseUrl } from '@/lib/house-url';

interface ShareModalProps {
  open: boolean;
  slug: string;
  houseTitle: string;
  ownerName?: string;
  onClose: () => void;
}

export function ShareModal({
  open,
  slug,
  houseTitle,
  ownerName,
  onClose,
}: ShareModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const displayHouseName = ownerName?.trim()
    ? `Nhà của ${ownerName.trim()}`
    : houseTitle;

  const shareUrl =
    typeof window !== 'undefined'
      ? getHouseUrl(window.location.origin, slug, ownerName)
      : getHousePath(slug, ownerName);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  async function handleNativeShare() {
    const shareText = ownerName?.trim()
      ? `Vào chúc Tết cho ${ownerName.trim()} ngay`
      : `Vào chúc Tết cho ${houseTitle} ngay`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareText,
          text: shareText,
          url: shareUrl,
        });
      } catch {
        // User cancelled share sheet.
      }
    } else {
      await handleCopy();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={onClose}
    >
      <div
        className="tet-glass animate-fade-up relative w-full max-w-md rounded-3xl p-6 sm:p-7"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-4 right-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#f5c16c]/25 bg-[#2a111a]/70 text-[#f5dec9] transition hover:border-[#f5c16c]/60 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#f5c16c]/45 bg-[#d62828]/25 text-[#ffd98a]">
            <QrCode className="h-5 w-5" />
          </div>
          <div>
            <h2
              id="share-modal-title"
              className="font-serif text-xl font-bold text-[#ffd98a]"
            >
              Mời khách ghé Nhà Tết
            </h2>
            <p className="text-xs text-[#d8bfc4]">
              Chia sẻ đường dẫn hoặc đưa mã QR cho người thân quét
            </p>
          </div>
        </div>

        {/* Festive printable red-gold QR frame */}
        <div className="mx-auto mb-5 max-w-[260px] rounded-3xl border-2 border-[#f5c16c]/75 bg-gradient-to-b from-[#9e141c] via-[#7c0f16] to-[#5e0b10] p-4 text-center shadow-[0_16px_40px_rgba(0,0,0,0.4)]">
          <p className="mb-1 text-[11px] font-semibold tracking-[0.18em] text-[#ffd98a] uppercase">
            Xuân Đinh Mùi 2027
          </p>
          <p className="mb-3 truncate font-serif text-sm font-bold text-[#fff6e5]">
            {displayHouseName}
          </p>
          <div className="mx-auto inline-flex rounded-2xl border-4 border-[#f5c16c]/60 bg-white p-3 shadow-inner">
            <QRCodeSVG
              value={shareUrl}
              size={168}
              level="M"
              bgColor="#ffffff"
              fgColor="#6b0f16"
            />
          </div>
          <p className="mt-3 text-[11px] text-[#ffe5b4]">
            Quét mã để gửi lời chúc & nhận lì xì ✨
          </p>
        </div>

        <div className="mb-4 flex items-center gap-2 rounded-2xl border border-[#f5c16c]/30 bg-[#180910]/85 p-1.5 pl-3.5">
          <span className="min-w-0 flex-1 truncate font-mono text-xs text-[#f7e7d8]">
            {shareUrl}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="tet-btn-gold flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Đã copy</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={handleNativeShare}
          className="tet-btn-primary flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold"
        >
          <Share2 className="h-4 w-4" />
          <span>Chia sẻ ngay</span>
        </button>
      </div>
    </div>
  );
}

export default ShareModal;

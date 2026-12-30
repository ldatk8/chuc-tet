'use client';

import { useState, useSyncExternalStore } from 'react';
import {
  Check,
  Copy,
  Download,
  KeyRound,
  Link2,
  MessageCircle,
  Share2,
  ShieldAlert,
} from 'lucide-react';
import { getHousePath, getHouseUrl } from '@/lib/house-url';
import {
  buildOwnerCodeBackupText,
  downloadOwnerCodeBackup,
} from './ui-meta';

interface OwnerSecretModalProps {
  open: boolean;
  slug: string;
  houseTitle: string;
  ownerName?: string;
  ownerCode: string;
  onContinue: () => void;
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below for WebViews / non-secure contexts
    }
  }
  if (typeof document === 'undefined') {
    return false;
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function subscribeNoop(): () => void {
  return () => {};
}

function getIsMobileDeviceSnapshot(): boolean {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') {
    return false;
  }
  return (
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    window.innerWidth < 640
  );
}

function getIsMobileDeviceServerSnapshot(): boolean {
  return false;
}

export function OwnerSecretModal({
  open,
  slug,
  houseTitle,
  ownerName,
  ownerCode,
  onContinue,
}: OwnerSecretModalProps) {
  const isMobile = useSyncExternalStore(
    subscribeNoop,
    getIsMobileDeviceSnapshot,
    getIsMobileDeviceServerSnapshot
  );
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [zaloSaved, setZaloSaved] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [hasSavedCode, setHasSavedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  if (!open) {
    return null;
  }

  const shareUrl =
    typeof window !== 'undefined'
      ? getHouseUrl(window.location.origin, slug, ownerName)
      : getHousePath(slug, ownerName);

  async function handleCopy() {
    const ok = await copyTextWithFallback(ownerCode);
    setHasSavedCode(true);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  }

  function handleDownload() {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : '';
    downloadOwnerCodeBackup({ slug, houseTitle, ownerCode, origin, ownerName });
    setDownloaded(true);
    setHasSavedCode(true);
  }

  async function handleSaveToZalo() {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : '';
    const backupText = buildOwnerCodeBackupText({
      slug,
      houseTitle,
      ownerCode,
      origin,
      ownerName,
    });

    await copyTextWithFallback(backupText);
    setZaloSaved(true);
    setHasSavedCode(true);

    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function'
    ) {
      try {
        await navigator.share({
          title: `Mã chủ nhà — ${houseTitle}`,
          text: backupText,
        });
        setSaveFeedback(
          'Đã mở menu chia sẻ! Chọn Zalo → Cloud của tôi (My Documents) để lưu lại nhé.'
        );
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          setSaveFeedback(
            'Đã sao chép mã & link. Bạn có thể mở Zalo và dán vào Cloud của tôi (My Documents).'
          );
          return;
        }
      }
    }

    if (typeof window !== 'undefined') {
      window.open('https://zalo.me', '_blank', 'noopener,noreferrer');
    }
    setSaveFeedback(
      'Đã sao chép mã & link! Dán vào Cloud của tôi (My Documents) trong Zalo để lưu lại.'
    );
  }

  async function handleCopyLink() {
    setShareFeedback(null);
    const ok = await copyTextWithFallback(shareUrl);
    if (ok) {
      setCopiedLink(true);
      setShareFeedback('Đã sao chép đường dẫn gian phòng Tết!');
      setTimeout(() => setCopiedLink(false), 2200);
    } else {
      setShareFeedback('Vui lòng nhấn giữ đường dẫn để sao chép nhé.');
    }
  }

  async function handleNativeShare() {
    setShareFeedback(null);
    const shareText = ownerName?.trim()
      ? `Vào chúc Tết cho ${ownerName.trim()} ngay`
      : `Vào chúc Tết cho ${houseTitle} ngay`;
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function'
    ) {
      try {
        await navigator.share({
          title: shareText,
          text: shareText,
          url: shareUrl,
        });
        setShareFeedback('Đã mở hộp chia sẻ thành công!');
      } catch {
        // User cancelled native share sheet.
      }
    } else {
      await handleCopyLink();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-2 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-secret-title"
    >
      <div className="tet-glass animate-fade-up relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl p-6 sm:p-7">
        <div className="pointer-events-none absolute -top-20 -right-20 h-44 w-44 rounded-full bg-[#f5c16c]/15 blur-3xl" />

        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#f5c16c]/45 bg-[#d62828]/25 text-[#ffd98a]">
            <KeyRound className="h-6 w-6" />
          </div>
          <div>
            <h2
              id="owner-secret-title"
              className="font-serif text-xl font-bold text-[#ffd98a]"
            >
              Lưu Mã Chủ Nhà Ngay Nhé!
            </h2>
            <p className="text-xs text-[#d8bfc4]">
              Mã chỉ hiển thị đúng một lần duy nhất
            </p>
          </div>
        </div>

        <p className="mb-4 text-sm leading-relaxed text-[#f7e7d8]">
          Gian phòng <strong className="text-[#ffd98a]">{houseTitle}</strong> đã
          sẵn sàng đón khách! Bạn đã được đăng nhập sẵn trên trình duyệt này.
          Hãy lưu mã bí mật dưới đây để mở lại quyền chủ nhà trên thiết bị khác:
        </p>

        <div className="mb-4 rounded-2xl border border-[#f5c16c]/55 bg-[#1a0a11]/90 p-4 text-center">
          <p className="mb-1 text-[11px] font-semibold tracking-[0.2em] text-[#f5c16c]/80 uppercase">
            Mã bí mật chủ nhà
          </p>
          <p className="font-mono text-xl font-bold tracking-[0.14em] text-[#fff6e5] select-all sm:text-2xl">
            {ownerCode}
          </p>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#f5c16c]/35 bg-[#3a1624]/80 px-3 py-2.5 text-sm font-medium text-[#fff6e5] transition hover:border-[#f5c16c]/70 hover:bg-[#491b2d]"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-300" />
                <span>Đã sao chép</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-[#ffd98a]" />
                <span>Sao chép mã</span>
              </>
            )}
          </button>

          {isMobile ? (
            <button
              type="button"
              onClick={handleSaveToZalo}
              className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#f5c16c]/35 bg-[#3a1624]/80 px-3 py-2.5 text-sm font-medium text-[#fff6e5] transition hover:border-[#f5c16c]/70 hover:bg-[#491b2d]"
            >
              {zaloSaved ? (
                <>
                  <Check className="h-4 w-4 text-emerald-300" />
                  <span>Đã mở Zalo</span>
                </>
              ) : (
                <>
                  <MessageCircle className="h-4 w-4 text-[#ffd98a]" />
                  <span>Lưu vào Zalo</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleDownload}
              className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#f5c16c]/35 bg-[#3a1624]/80 px-3 py-2.5 text-sm font-medium text-[#fff6e5] transition hover:border-[#f5c16c]/70 hover:bg-[#491b2d]"
            >
              {downloaded ? (
                <>
                  <Check className="h-4 w-4 text-emerald-300" />
                  <span>Đã tải .txt</span>
                </>
              ) : (
                <>
                  <Download className="h-4 w-4 text-[#ffd98a]" />
                  <span>Tải file .txt</span>
                </>
              )}
            </button>
          )}
        </div>

        {saveFeedback && (
          <p
            role="status"
            className="mb-4 rounded-xl border border-sky-300/30 bg-sky-950/50 px-3 py-2 text-center text-[11px] leading-relaxed font-medium text-sky-100"
          >
            {saveFeedback}
          </p>
        )}

        {hasSavedCode && (
          <div className="animate-fade-up mb-4 rounded-2xl border border-[#ffd98a]/55 bg-gradient-to-br from-[#3b1520]/90 to-[#230c14]/90 p-4">
            <div className="mb-2.5 flex items-center gap-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#ffd98a]/20 text-[#ffd98a]">
                <Link2 className="h-3.5 w-3.5" />
              </div>
              <p className="text-xs font-bold text-[#ffd98a] sm:text-sm">
                Mời bạn bè & người thân chúc Tết ngay!
              </p>
            </div>

            <div className="mb-2.5 flex items-center gap-2 rounded-xl border border-[#f5c16c]/30 bg-[#14070c]/90 p-1.5 pl-3">
              <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-[#f7e7d8] select-all sm:text-xs">
                {shareUrl}
              </span>
              <button
                type="button"
                onClick={handleCopyLink}
                className="tet-btn-gold flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Đã copy link</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Sao chép link</span>
                  </>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={handleNativeShare}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#ffd98a]/45 bg-[#8f1d24]/85 px-4 py-2.5 text-xs font-semibold text-[#fff8eb] transition hover:bg-[#aa232b] sm:text-sm"
            >
              <Share2 className="h-4 w-4 text-[#ffd98a]" />
              <span>Chia sẻ link ngay</span>
            </button>

            {shareFeedback && (
              <p
                role="status"
                className="mt-2 text-center text-[11px] font-medium text-emerald-300"
              >
                {shareFeedback}
              </p>
            )}
          </div>
        )}

        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-300/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-[#ffe7b8]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#ffd98a]" />
          <span>
            Hãy lưu lại mã này cẩn thận để vào lại nhà của bạn.
            Vì bảo mật, hệ thống không lưu bản rõ và không hỗ trợ tự lấy lại
            mã nếu bị mất (chỉ quản trị viên mới có thể hỗ trợ khôi phục).
          </span>
        </div>

        {!hasSavedCode ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-[#f5c16c]/45 bg-[#2a111a]/65 px-4 py-3.5 text-center text-xs font-medium text-[#ffe3a3] sm:text-sm">
            <Copy className="h-4 w-4 shrink-0 text-[#ffd98a]" />
            <span>
              Bấm <strong className="text-[#fff6e5]">Sao chép mã</strong> hoặc{' '}
              <strong className="text-[#fff6e5]">
                {isMobile ? 'Lưu vào Zalo' : 'Tải file .txt'}
              </strong>{' '}
              để mở
              link chia sẻ &amp; vào phòng
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={onContinue}
            className="tet-btn-primary animate-fade-up flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-semibold sm:text-base"
          >
            <span>Vào Gian Phòng Tết Của Tôi</span>
            <span aria-hidden="true">→</span>
          </button>
        )}
      </div>
    </div>
  );
}

export default OwnerSecretModal;

'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  Check,
  Copy,
  Download,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  MessageCircle,
  Settings,
  Share2,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { MAX_HOUSE_TITLE_LENGTH } from '@/lib/constants';
import type { HouseTheme, PublicHouseDTO } from '@/types/house';
import {
  buildOwnerCodeBackupText,
  downloadOwnerCodeBackup,
  THEME_OPTIONS,
} from './ui-meta';

interface OwnerSecretModalProps {
  open: boolean;
  slug: string;
  houseTitle: string;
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
      ? `${window.location.origin}/nha/${slug}`
      : `/nha/${slug}`;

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
    downloadOwnerCodeBackup({ slug, houseTitle, ownerCode, origin });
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
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function'
    ) {
      try {
        await navigator.share({
          title: houseTitle,
          text: `Ghé thăm "${houseTitle}" và gửi lời chúc Tết kèm bao lì xì nhân phẩm nhé!`,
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
            Hãy lưu lại mã này để vào lại nhà của bạn.
            Vì bảo mật, hệ thống không lưu bản gốc mã này và không thể cấp lại
            nếu bị mất.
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

interface OwnerLoginModalProps {
  open: boolean;
  slug: string;
  googleAuthEnabled: boolean;
  onClose: () => void;
  onSuccess: () => Promise<void> | void;
}

export function OwnerLoginModal({
  open,
  slug,
  googleAuthEnabled,
  onClose,
  onSuccess,
}: OwnerLoginModalProps) {
  const [ownerCode, setOwnerCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = ownerCode.trim();
    if (cleaned.length < 8) {
      setError('Vui lòng nhập đầy đủ mã chủ nhà (ví dụ: TET-XXXX-XXXX-XXXX).');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/houses/${encodeURIComponent(slug)}/verify-code`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ownerCode: cleaned }),
        }
      );

      const data = (await response.json()) as {
        ok?: boolean;
        isOwner?: boolean;
        error?: string;
      };

      if (!response.ok || !data.isOwner) {
        setError(data.error ?? 'Mã chủ nhà không chính xác. Vui lòng thử lại.');
        return;
      }

      setOwnerCode('');
      await onSuccess();
      onClose();
    } catch {
      setError('Không thể kết nối máy chủ lúc này. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  }

  const googleSignInUrl = `/api/auth/signin?callbackUrl=${encodeURIComponent(
    `/nha/${slug}`
  )}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-2 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-login-title"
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
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#f5c16c]/40 bg-[#d62828]/25 text-[#ffd98a]">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h2
              id="owner-login-title"
              className="font-serif text-xl font-bold text-[#ffd98a]"
            >
              Đăng nhập chủ nhà
            </h2>
            <p className="text-xs text-[#d8bfc4]">
              Mở khóa lời chúc riêng tư & quản lý gian phòng
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="owner-code-input"
              className="mb-1.5 block text-sm font-medium text-[#f7e7d8]"
            >
              Mã bí mật chủ nhà
            </label>
            <input
              id="owner-code-input"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={ownerCode}
              onChange={(event) => setOwnerCode(event.target.value)}
              placeholder="TET-XXXX-XXXX-XXXX"
              className="w-full rounded-xl border border-[#f5c16c]/30 bg-[#180910]/85 px-4 py-3 font-mono text-sm tracking-wider text-[#fff6e5] placeholder:text-[#a88a91] focus:border-[#f5c16c] focus:outline-none focus:ring-2 focus:ring-[#f5c16c]/25"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-400/40 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-100"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="tet-btn-primary w-full cursor-pointer rounded-2xl px-5 py-3 text-sm font-semibold"
          >
            {submitting ? 'Đang xác thực...' : 'Mở khóa quyền chủ nhà'}
          </button>
        </form>

        {googleAuthEnabled && (
          <div className="mt-5 border-t border-[#f5c16c]/15 pt-4">
            <a
              href={googleSignInUrl}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#f5c16c]/30 bg-[#2e131e]/80 px-4 py-2.5 text-sm font-medium text-[#fff6e5] transition hover:border-[#f5c16c]/60 hover:bg-[#3f1a29]"
            >
              <Sparkles className="h-4 w-4 text-[#ffd98a]" />
              <span>Đăng nhập bằng Google</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

interface OwnerSettingsModalProps {
  open: boolean;
  house: PublicHouseDTO;
  onClose: () => void;
  onUpdated: (house: PublicHouseDTO) => void;
  onLoggedOut?: () => Promise<void> | void;
}

export function OwnerSettingsModal({
  open,
  house,
  onClose,
  onUpdated,
  onLoggedOut,
}: OwnerSettingsModalProps) {
  if (!open) {
    return null;
  }

  return (
    <OwnerSettingsModalBody
      key={`${house.slug}-${house.title}-${house.theme}-${house.isAcceptingWishes}`}
      house={house}
      onClose={onClose}
      onUpdated={onUpdated}
      onLoggedOut={onLoggedOut}
    />
  );
}

function OwnerSettingsModalBody({
  house,
  onClose,
  onUpdated,
  onLoggedOut,
}: Omit<OwnerSettingsModalProps, 'open'>) {
  const [title, setTitle] = useState(house.title);
  const [theme, setTheme] = useState<HouseTheme>(house.theme);
  const [isAcceptingWishes, setIsAcceptingWishes] = useState(
    house.isAcceptingWishes
  );
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  async function handleLogoutOwner() {
    setLoggingOut(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/houses/${encodeURIComponent(house.slug)}/logout`,
        { method: 'POST' }
      );
      if (!response.ok) {
        setError('Không thể thoát quyền chủ nhà lúc này.');
        return;
      }
      onClose();
      await onLoggedOut?.();
    } catch {
      setError('Không thể kết nối máy chủ lúc này.');
    } finally {
      setLoggingOut(false);
    }
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSavedNotice(false);

    try {
      const response = await fetch(
        `/api/houses/${encodeURIComponent(house.slug)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.trim() || undefined,
            theme,
            isAcceptingWishes,
          }),
        }
      );

      const data = (await response.json()) as {
        house?: PublicHouseDTO;
        error?: string;
      };

      if (!response.ok || !data.house) {
        setError(data.error ?? 'Không thể lưu cài đặt. Vui lòng thử lại.');
        return;
      }

      onUpdated(data.house);
      setSavedNotice(true);
      setTimeout(() => onClose(), 650);
    } catch {
      setError('Không thể kết nối máy chủ lúc này.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-2 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-settings-title"
      onClick={onClose}
    >
      <div
        className="tet-glass animate-fade-up relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-7"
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
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#f5c16c]/40 bg-[#d62828]/25 text-[#ffd98a]">
            <Settings className="h-5 w-5" />
          </div>
          <div>
            <h2
              id="owner-settings-title"
              className="font-serif text-xl font-bold text-[#ffd98a]"
            >
              Cài đặt gian phòng Tết
            </h2>
            <p className="text-xs text-[#d8bfc4]">
              Gia chủ: {house.ownerName} • {house.wishCount} lời chúc
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="settings-title-input"
                className="text-sm font-medium text-[#f7e7d8]"
              >
                Tên gian phòng
              </label>
              <span className="text-xs text-[#c7a9b0]">
                {title.length}/{MAX_HOUSE_TITLE_LENGTH}
              </span>
            </div>
            <input
              id="settings-title-input"
              type="text"
              maxLength={MAX_HOUSE_TITLE_LENGTH}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="w-full rounded-xl border border-[#f5c16c]/30 bg-[#180910]/85 px-4 py-2.5 text-sm text-[#fff6e5] placeholder:text-[#a88a91] focus:border-[#f5c16c] focus:outline-none focus:ring-2 focus:ring-[#f5c16c]/25"
            />
          </div>

          <div>
            <p className="mb-2 text-sm font-medium text-[#f7e7d8]">
              Phong cách phòng khách Tết
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {THEME_OPTIONS.map((opt) => {
                const active = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTheme(opt.id)}
                    className={`cursor-pointer rounded-2xl border px-3 py-3 text-left transition ${
                      active
                        ? 'border-[#f5c16c] bg-[#f5c16c]/18 text-[#fff6e5] shadow-[0_0_20px_rgba(245,193,108,0.18)]'
                        : 'border-[#f5c16c]/20 bg-[#1a0a11]/70 text-[#e4ced3] hover:border-[#f5c16c]/45'
                    }`}
                  >
                    <div className="mb-1 text-lg">{opt.blossomEmoji}</div>
                    <div className="text-xs font-semibold leading-snug">
                      {opt.label}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-[#f5c16c]/20 bg-[#1a0a11]/65 p-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[#f5c16c]/45 bg-[#d62828]/25 text-[#ffd98a]">
                <Lock className="h-3 w-3" />
              </div>
              <span>
                <span className="block text-sm font-medium text-[#fff6e5]">
                  Mặc định mở lúc Giao thừa Đinh Mùi (06/02/2027)
                </span>
                <span className="block text-xs text-[#cbb0b6]">
                  Tất cả lời chúc luôn được giữ bí mật và tự động mở vào đúng
                  00:00 mùng 1 Tết.
                </span>
              </span>
            </div>

            <label className="flex cursor-pointer items-start gap-3 border-t border-[#f5c16c]/12 pt-3">
              <input
                type="checkbox"
                checked={isAcceptingWishes}
                onChange={(event) => setIsAcceptingWishes(event.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#f5c16c]/50 accent-[#d62828]"
              />
              <span>
                <span className="block text-sm font-medium text-[#fff6e5]">
                  Đang mở sổ đón lời chúc mới
                </span>
                <span className="block text-xs text-[#cbb0b6]">
                  Tắt tùy chọn này nếu bạn muốn tạm dừng nhận thêm lời chúc.
                </span>
              </span>
            </label>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-400/40 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-100"
            >
              {error}
            </p>
          )}

          {savedNotice && (
            <p className="flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-950/50 px-3.5 py-2.5 text-xs text-emerald-100">
              <Check className="h-4 w-4" />
              <span>Đã lưu cài đặt gian phòng!</span>
            </p>
          )}

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 cursor-pointer rounded-2xl border border-[#f5c16c]/25 bg-[#2a111a]/70 px-4 py-3 text-sm font-medium text-[#f5dec9] transition hover:border-[#f5c16c]/50"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={saving}
              className="tet-btn-primary flex-[1.6] cursor-pointer rounded-2xl px-5 py-3 text-sm font-semibold"
            >
              {saving ? 'Đang lưu...' : 'Lưu cài đặt'}
            </button>
          </div>
        </form>

        {onLoggedOut && (
          <div className="mt-4 border-t border-[#f5c16c]/15 pt-4">
            <button
              type="button"
              disabled={loggingOut}
              onClick={handleLogoutOwner}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-rose-400/30 bg-rose-950/35 px-4 py-2.5 text-xs font-medium text-rose-100 transition hover:border-rose-300/60 hover:bg-rose-950/55 disabled:opacity-55"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>
                {loggingOut
                  ? 'Đang thoát...'
                  : 'Thoát quyền chủ nhà (xem như khách)'}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

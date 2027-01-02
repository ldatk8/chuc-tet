'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  Camera,
  Check,
  Copy,
  Download,
  Eye,
  KeyRound,
  Link2,
  Share2,
  ShieldAlert,
  X,
} from 'lucide-react';
import { getHousePath, getHouseUrl } from '@/lib/house-url';
import {
  canShareOwnerScreenshotFile,
  downloadOwnerScreenshot,
  isInAppWebViewUserAgent,
  isIosUserAgent,
  renderOwnerSecretScreenshotPng,
  shareOwnerScreenshotNative,
  type OwnerSecretScreenshotResult,
} from '@/lib/owner-secret-screenshot';
import { downloadOwnerCodeBackup } from './ui-meta';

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

function subscribeViewportResize(callback: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }
  window.addEventListener('resize', callback);
  return () => window.removeEventListener('resize', callback);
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

function getIsIosDeviceSnapshot(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  return isIosUserAgent(navigator.userAgent);
}

function getServerFalse(): boolean {
  return false;
}

interface OwnerScreenshotPreviewDialogProps {
  image: OwnerSecretScreenshotResult;
  displayHouseName: string;
  onClose: () => void;
}

function OwnerScreenshotPreviewDialog({
  image,
  displayHouseName,
  onClose,
}: OwnerScreenshotPreviewDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [downloadedAgain, setDownloadedAgain] = useState(false);
  const [savingToPhotos, setSavingToPhotos] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const supportsFileShare = useSyncExternalStore(
    subscribeNoop,
    canShareOwnerScreenshotFile,
    getServerFalse
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!dialog.open) {
      dialog.showModal();
    }

    // Progressive light-dismiss fallback when <dialog closedby="any"> is unsupported (e.g., Safari)
    let cleanupOutside: (() => void) | undefined;
    if (
      typeof HTMLDialogElement !== 'undefined' &&
      !('closedBy' in HTMLDialogElement.prototype)
    ) {
      let pressedOutside = false;
      const isOutside = (event: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        );
      };
      const onPointerDown = (event: PointerEvent) => {
        pressedOutside = isOutside(event);
      };
      const onPointerUp = (event: PointerEvent) => {
        if (pressedOutside && isOutside(event)) {
          dialog.close();
        }
        pressedOutside = false;
      };
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      cleanupOutside = () => {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      cleanupOutside?.();
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  function handleDownloadAgain() {
    downloadOwnerScreenshot(image);
    setDownloadedAgain(true);
    setActionFeedback('Đã tải lại ảnh PNG mã chủ nhà!');
    window.setTimeout(() => setDownloadedAgain(false), 2200);
  }

  async function handleSaveToPhotos() {
    if (savingToPhotos) return;
    setSavingToPhotos(true);
    setActionFeedback(null);
    try {
      const outcome = await shareOwnerScreenshotNative(
        image,
        `Mã chủ nhà — ${displayHouseName}`
      );
      if (outcome === 'shared') {
        setActionFeedback('Đã mở bảng lưu ảnh! Chọn "Lưu hình ảnh" để lưu vào Thư viện ảnh.');
      } else if (outcome === 'unsupported') {
        downloadOwnerScreenshot(image);
        setDownloadedAgain(true);
        setActionFeedback('Đã tải ảnh PNG về máy!');
      }
    } finally {
      setSavingToPhotos(false);
    }
  }

  const closedByProps = { closedby: 'any' } as Record<string, string>;

  return (
    <dialog
      ref={dialogRef}
      {...closedByProps}
      aria-labelledby="owner-screenshot-preview-title"
      onClose={onClose}
      className="m-auto max-h-[94dvh] w-[min(94vw,420px)] flex-col overflow-hidden rounded-3xl border border-[#f5c16c]/35 bg-[#1b0b12]/98 p-0 text-[#fdf4e7] shadow-[0_28px_80px_rgba(0,0,0,0.8)] backdrop:bg-black/80 backdrop:backdrop-blur-sm [&[open]]:flex"
    >
      <div className="flex items-center justify-between gap-3 border-b border-[#f5c16c]/18 px-4 py-3">
        <div className="min-w-0">
          <h1
            id="owner-screenshot-preview-title"
            className="truncate font-serif text-lg font-bold text-[#ffd98a]"
          >
            Ảnh Chụp Mã Chủ Nhà
          </h1>
          <p className="mt-0.5 text-xs text-[#d8bfc4]">
            Nhấn giữ trực tiếp vào ảnh để lưu vào Thư viện ảnh
          </p>
        </div>

        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Đóng xem trước ảnh chụp"
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#f5c16c]/25 bg-[#2a111a]/80 text-[#f5dec9] transition hover:border-[#f5c16c]/60 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-3.5">
        <div className="w-full max-w-[300px] overflow-hidden rounded-2xl border border-[#f5c16c]/35 bg-[#14080e] shadow-[0_18px_48px_rgba(0,0,0,0.55)]">
          {/* Real <img> so mobile Safari / Android / Zalo / Messenger users can long-press to save */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image.dataUrl}
            alt="Ảnh chụp màn hình mã bí mật chủ nhà"
            className="block h-auto w-full select-none"
          />
        </div>

        {actionFeedback && (
          <p
            role="status"
            className="mt-3 text-center text-xs font-medium text-emerald-300"
          >
            {actionFeedback}
          </p>
        )}
      </div>

      <div className="border-t border-[#f5c16c]/18 bg-[#180a10]/95 px-4 pt-3 pb-[max(0.9rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadAgain}
            className={`${
              supportsFileShare
                ? 'flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border border-[#f5c16c]/40 bg-[#2d121d] px-3 py-2.5 text-sm font-semibold text-[#ffe3a3] transition hover:border-[#f5c16c]/75'
                : 'tet-btn-gold flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold'
            }`}
          >
            {downloadedAgain ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" />
                <span>Đã tải PNG</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                <span>Tải ảnh PNG</span>
              </>
            )}
          </button>

          {supportsFileShare && (
            <button
              type="button"
              disabled={savingToPhotos}
              onClick={handleSaveToPhotos}
              className="tet-btn-primary flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl px-3 py-2.5 text-sm font-semibold disabled:opacity-50"
            >
              <Share2 className="h-4 w-4 text-[#ffd98a]" />
              <span>{savingToPhotos ? 'Đang mở...' : 'Lưu vào Ảnh'}</span>
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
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
    subscribeViewportResize,
    getIsMobileDeviceSnapshot,
    getServerFalse
  );
  const isIos = useSyncExternalStore(
    subscribeNoop,
    getIsIosDeviceSnapshot,
    getServerFalse
  );

  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [capturingScreenshot, setCapturingScreenshot] = useState(false);
  const [screenshotSaved, setScreenshotSaved] = useState(false);
  const [capturedShot, setCapturedShot] =
    useState<OwnerSecretScreenshotResult | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [shutterActive, setShutterActive] = useState(false);
  const [screenshotError, setScreenshotError] = useState<string | null>(null);
  const [hasSavedCode, setHasSavedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const shutterTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (shutterTimerRef.current !== null) {
        window.clearTimeout(shutterTimerRef.current);
      }
    };
  }, []);

  if (!open) {
    return null;
  }

  const cleanOwnerName = ownerName?.trim() || '';
  const displayHouseName = cleanOwnerName
    ? `Nhà của ${cleanOwnerName}`
    : houseTitle;

  const shareUrl =
    typeof window !== 'undefined'
      ? getHouseUrl(window.location.origin, slug, ownerName)
      : getHousePath(slug, ownerName);

  async function handleCopy() {
    const ok = await copyTextWithFallback(ownerCode);
    setHasSavedCode(true);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  }

  function handleDownload() {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : '';
    downloadOwnerCodeBackup({ slug, houseTitle, ownerCode, origin, ownerName });
    setDownloaded(true);
    setHasSavedCode(true);
  }

  function triggerShutterFlash() {
    setShutterActive(true);
    if (shutterTimerRef.current !== null) {
      window.clearTimeout(shutterTimerRef.current);
    }
    shutterTimerRef.current = window.setTimeout(() => {
      setShutterActive(false);
      shutterTimerRef.current = null;
    }, 300);
  }

  async function handleCaptureScreenshot() {
    if (capturingScreenshot) return;

    // If already captured, tapping again opens the crisp fullscreen preview directly
    if (capturedShot) {
      setPreviewOpen(true);
      return;
    }

    setCapturingScreenshot(true);
    setScreenshotError(null);
    triggerShutterFlash();

    try {
      const origin =
        typeof window !== 'undefined' ? window.location.origin : '';
      const result = await renderOwnerSecretScreenshotPng({
        slug,
        houseTitle,
        ownerName,
        ownerCode,
        origin,
      });

      setCapturedShot(result);
      setScreenshotSaved(true);
      setHasSavedCode(true);

      // Direct PNG download (no unwanted share sheet popup!)
      downloadOwnerScreenshot(result);

      // In-app WebViews (Zalo / Messenger / Facebook) often suppress <a download>,
      // so open the preview dialog right away for instant long-press saving.
      if (
        typeof navigator !== 'undefined' &&
        isInAppWebViewUserAgent(navigator.userAgent)
      ) {
        setPreviewOpen(true);
      }
    } catch {
      await copyTextWithFallback(ownerCode);
      setHasSavedCode(true);
      setScreenshotError(
        'Trình duyệt chưa hỗ trợ tự chụp ảnh. Bạn hãy bấm phím chụp màn hình của điện thoại nhé (mã cũng đã được sao chép sẵn)!'
      );
    } finally {
      setCapturingScreenshot(false);
    }
  }

  async function handleCopyLink() {
    setShareFeedback(null);
    const ok = await copyTextWithFallback(shareUrl);
    if (ok) {
      setCopiedLink(true);
      setShareFeedback('Đã sao chép đường dẫn gian phòng Tết!');
      window.setTimeout(() => setCopiedLink(false), 2200);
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
    <>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-2 backdrop-blur-sm sm:items-center sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="owner-secret-title"
      >
        <div className="tet-glass animate-fade-up relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-7">
          {shutterActive && (
            <div
              aria-hidden="true"
              className="owner-shutter-flash pointer-events-none absolute inset-0 z-20 rounded-3xl bg-white"
            />
          )}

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
            {cleanOwnerName ? (
              <>
                Nhà Tết của{' '}
                <strong className="text-[#ffd98a]">{cleanOwnerName}</strong>
              </>
            ) : (
              <>
                Gian phòng{' '}
                <strong className="text-[#ffd98a]">{houseTitle}</strong>
              </>
            )}{' '}
            đã sẵn sàng đón khách! Bạn đã được đăng nhập sẵn trên trình duyệt này.
            Hãy lưu mã bí mật dưới đây để mở lại quyền chủ nhà trên thiết bị khác:
          </p>

          <div className="mb-4 rounded-2xl border border-[#f5c16c]/55 bg-[#1a0a11]/90 px-3 py-4 text-center sm:p-4">
            <p className="mb-1 text-[11px] font-semibold tracking-[0.2em] text-[#f5c16c]/80 uppercase">
              Mã bí mật chủ nhà
            </p>
            <p className="font-mono text-[clamp(1.05rem,4.7vw,1.5rem)] font-bold tracking-[0.07em] text-[#fff6e5] select-all sm:tracking-[0.14em]">
              {ownerCode}
            </p>
          </div>

          <div className="mb-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#f5c16c]/35 bg-[#3a1624]/80 px-2.5 py-2.5 text-[13px] leading-tight font-medium text-[#fff6e5] transition hover:border-[#f5c16c]/70 hover:bg-[#491b2d] sm:gap-2 sm:px-3 sm:text-sm"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 shrink-0 text-emerald-300" />
                  <span>Đã sao chép</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 shrink-0 text-[#ffd98a]" />
                  <span>Sao chép mã</span>
                </>
              )}
            </button>

            {isMobile ? (
              <button
                type="button"
                disabled={capturingScreenshot}
                onClick={handleCaptureScreenshot}
                className="flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#f5c16c]/35 bg-[#3a1624]/80 px-2.5 py-2.5 text-[13px] leading-tight font-medium text-[#fff6e5] transition hover:border-[#f5c16c]/70 hover:bg-[#491b2d] disabled:opacity-60 sm:gap-2 sm:px-3 sm:text-sm"
              >
                {capturingScreenshot ? (
                  <>
                    <Camera className="h-4 w-4 shrink-0 text-[#ffd98a]" />
                    <span>Đang chụp...</span>
                  </>
                ) : screenshotSaved ? (
                  <>
                    <Check className="h-4 w-4 shrink-0 text-emerald-300" />
                    <span>Đã chụp ảnh</span>
                  </>
                ) : (
                  <>
                    <Camera className="h-4 w-4 shrink-0 text-[#ffd98a]" />
                    <span>Chụp màn hình</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDownload}
                className="flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#f5c16c]/35 bg-[#3a1624]/80 px-2.5 py-2.5 text-[13px] leading-tight font-medium text-[#fff6e5] transition hover:border-[#f5c16c]/70 hover:bg-[#491b2d] sm:gap-2 sm:px-3 sm:text-sm"
              >
                {downloaded ? (
                  <>
                    <Check className="h-4 w-4 shrink-0 text-emerald-300" />
                    <span>Đã tải .txt</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4 shrink-0 text-[#ffd98a]" />
                    <span>Tải file .txt</span>
                  </>
                )}
              </button>
            )}
          </div>

          {isMobile && capturedShot && (
            <div
              role="status"
              className="animate-fade-up mb-4 flex items-center gap-2.5 rounded-2xl border border-emerald-300/30 bg-emerald-950/35 p-2.5"
            >
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                aria-label="Mở ảnh chụp màn hình mã chủ nhà"
                className="h-14 w-11 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[#f5c16c]/50 bg-[#14070c]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={capturedShot.dataUrl}
                  alt="Ảnh chụp màn hình mã chủ nhà"
                  className="h-full w-full object-cover"
                />
              </button>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-emerald-200">
                  Đã chụp ảnh mã chủ nhà!
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-[#e2d4d8]">
                  {isIos
                    ? 'Bấm Xem ảnh rồi nhấn giữ ảnh để lưu vào Thư viện ảnh.'
                    : 'Ảnh PNG đã tải về máy. Bấm Xem ảnh để xem rõ hoặc lưu lại.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="flex min-h-9 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-[#f5c16c]/45 bg-[#3a1624]/90 px-2.5 py-1.5 text-xs font-semibold text-[#ffd98a] transition hover:border-[#f5c16c]/75 hover:bg-[#491b2d]"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Xem ảnh</span>
              </button>
            </div>
          )}

          {screenshotError && (
            <p
              role="status"
              className="mb-4 rounded-xl border border-amber-300/35 bg-amber-950/45 px-3 py-2 text-center text-[11px] leading-relaxed font-medium text-amber-100"
            >
              {screenshotError}
            </p>
          )}

          {hasSavedCode && (
            <div className="animate-fade-up mb-4 rounded-2xl border border-[#ffd98a]/55 bg-gradient-to-br from-[#3b1520]/90 to-[#230c14]/90 p-4">
              <div className="mb-2.5 flex items-center gap-2">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#ffd98a]/20 text-[#ffd98a]">
                  <Link2 className="h-3.5 w-3.5" />
                </div>
                <p className="text-xs font-bold text-[#ffd98a] sm:text-sm">
                  Mời bạn bè &amp; người thân chúc Tết ngay!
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
                className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#ffd98a]/45 bg-[#8f1d24]/85 px-4 py-2.5 text-xs font-semibold text-[#fff8eb] transition hover:bg-[#aa232b] sm:text-sm"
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
              Hãy lưu lại mã này cẩn thận để vào lại nhà của bạn. Vì bảo mật,
              hệ thống không lưu bản rõ và không hỗ trợ tự lấy lại mã nếu bị
              mất (chỉ quản trị viên mới có thể hỗ trợ khôi phục).
            </span>
          </div>

          {!hasSavedCode ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-[#f5c16c]/45 bg-[#2a111a]/65 px-4 py-3.5 text-center text-xs font-medium text-[#ffe3a3] sm:text-sm">
              <Copy className="h-4 w-4 shrink-0 text-[#ffd98a]" />
              <span>
                Bấm <strong className="text-[#fff6e5]">Sao chép mã</strong> hoặc{' '}
                <strong className="text-[#fff6e5]">
                  {isMobile ? 'Chụp màn hình' : 'Tải file .txt'}
                </strong>{' '}
                để mở link chia sẻ &amp; vào phòng
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={onContinue}
              className="tet-btn-primary animate-fade-up flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-semibold sm:text-base"
            >
              <span>Vào Gian Phòng Tết Của Tôi</span>
              <span aria-hidden="true">→</span>
            </button>
          )}
        </div>
      </div>

      {previewOpen && capturedShot && (
        <OwnerScreenshotPreviewDialog
          image={capturedShot}
          displayHouseName={displayHouseName}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </>
  );
}

export default OwnerSecretModal;
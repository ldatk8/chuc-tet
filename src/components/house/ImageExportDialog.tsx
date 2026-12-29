'use client';

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { Check, Download, Share2, Sparkles, X } from 'lucide-react';
import {
  canUseNativeFileShare,
  downloadImageFile,
  shareImageFileNative,
  type ExportedImageResult,
} from '@/lib/tet-image-export';

interface ImageExportDialogProps {
  open: boolean;
  title: string;
  subtitle?: string;
  image: ExportedImageResult | null;
  loading: boolean;
  error?: string | null;
  controls?: ReactNode;
  onClose: () => void;
}

function subscribeNoop(): () => void {
  return () => {};
}

function getServerFalse(): boolean {
  return false;
}

/**
 * Mobile-first native <dialog> for previewing and saving 9:16 HD PNG exports.
 * Supports Web Share API (`files`), direct PNG download, and long-press save on <img>
 * for Zalo / Messenger in-app WebViews.
 */
export function ImageExportDialog(props: ImageExportDialogProps) {
  if (!props.open) {
    return null;
  }
  return <ImageExportDialogBody {...props} />;
}

function ImageExportDialogBody({
  title,
  subtitle,
  image,
  loading,
  error,
  controls,
  onClose,
}: ImageExportDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [sharing, setSharing] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  const supportsNativeShare = useSyncExternalStore(
    subscribeNoop,
    canUseNativeFileShare,
    getServerFalse
  );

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

  function handleBackdropClick(event: React.MouseEvent<HTMLDialogElement>) {
    if (event.target === dialogRef.current) {
      onClose();
    }
  }

  async function handleShare() {
    if (!image || sharing) return;
    setSharing(true);
    try {
      const outcome = await shareImageFileNative(image, title);
      if (outcome === 'unsupported') {
        downloadImageFile(image);
        setDownloaded(true);
      }
    } finally {
      setSharing(false);
    }
  }

  function handleDownload() {
    if (!image) return;
    downloadImageFile(image);
    setDownloaded(true);
    window.setTimeout(() => setDownloaded(false), 2400);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="image-export-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={handleBackdropClick}
      className="m-auto flex max-h-[94dvh] w-[min(94vw,430px)] flex-col overflow-hidden rounded-3xl border border-[#f5c16c]/35 bg-[#1b0b12]/96 p-0 text-[#fdf4e7] shadow-[0_28px_80px_rgba(0,0,0,0.75)] backdrop:bg-black/80 backdrop:backdrop-blur-sm"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-[#f5c16c]/18 px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h1
            id="image-export-dialog-title"
            className="truncate font-serif text-lg font-bold text-[#ffd98a]"
          >
            {title}
          </h1>
          {subtitle && (
            <p className="mt-0.5 text-xs text-[#d8bfc4]">{subtitle}</p>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng cửa sổ xuất ảnh"
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#f5c16c]/25 bg-[#2a111a]/80 text-[#f5dec9] transition hover:border-[#f5c16c]/60 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Optional Poster Toggles */}
      {controls && (
        <div className="border-b border-[#f5c16c]/14 bg-[#220e17]/75 px-4 py-2.5 sm:px-5">
          {controls}
        </div>
      )}

      {/* 9:16 Rendered Image Preview (supports native mobile long-press save!) */}
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-3.5">
        {error ? (
          <div className="rounded-2xl border border-rose-400/35 bg-rose-950/60 px-4 py-3 text-center text-xs text-rose-100">
            {error}
          </div>
        ) : (
          <div
            className="relative aspect-[9/16] w-full overflow-hidden rounded-2xl border border-[#f5c16c]/30 bg-[#14080e] shadow-[0_18px_48px_rgba(0,0,0,0.55)]"
            style={{ maxWidth: 'min(290px, 76vw, calc(52dvh * 9 / 16))' }}
          >
            {image && (
              // Real <img> so mobile Safari / Zalo / Messenger users can also long-press to save
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={image.dataUrl}
                alt={title}
                className={`h-full w-full object-contain transition-opacity duration-300 ${
                  loading ? 'opacity-45' : 'opacity-100'
                }`}
              />
            )}

            {loading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#14080e]/65 px-4 text-center backdrop-blur-[2px]">
                <Sparkles className="h-6 w-6 text-[#ffd98a]" />
                <span className="text-xs font-medium text-[#ffe6b0]">
                  Đang vẽ ảnh 9:16 sắc nét...
                </span>
              </div>
            )}
          </div>
        )}

      </div>

      {/* Thumb-friendly Mobile Footer Actions */}
      <div className="border-t border-[#f5c16c]/18 bg-[#180a10]/95 px-4 pt-3 pb-[max(0.9rem,env(safe-area-inset-bottom))] sm:px-5 sm:pb-4">
        <div className="flex items-center gap-2.5">
          {supportsNativeShare && (
            <button
              type="button"
              disabled={!image || loading || sharing}
              onClick={handleShare}
              className="tet-btn-primary flex min-h-11 flex-[1.2] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl px-3.5 py-2.5 text-sm font-semibold disabled:opacity-50"
            >
              <Share2 className="h-4 w-4 text-[#ffd98a]" />
              <span>{sharing ? 'Đang mở...' : 'Lưu / Chia sẻ'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={!image || loading}
            onClick={handleDownload}
            className={`${
              supportsNativeShare
                ? 'flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border border-[#f5c16c]/40 bg-[#2d121d] px-3 py-2.5 text-sm font-semibold text-[#ffe3a3] transition hover:border-[#f5c16c]/75 disabled:opacity-50'
                : 'tet-btn-gold flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold disabled:opacity-50'
            }`}
          >
            {downloaded ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" />
                <span>Đã tải PNG</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                <span>{supportsNativeShare ? 'Tải PNG' : 'Tải ảnh PNG'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </dialog>
  );
}

export default ImageExportDialog;

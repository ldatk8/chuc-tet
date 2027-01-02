'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Clock,
  Globe,
  ImageDown,
  KeyRound,
  Lock,
  Trash2,
  X,
} from 'lucide-react';
import { DEFAULT_GIAO_THUA_DATE } from '@/lib/constants';
import { loadCachedImage } from '@/lib/giao-thua';
import { READ_CARD_SIZES, shouldAllowPreload } from '@/lib/predictive-preload';
import {
  renderGreetingCardPng,
  type ExportedImageResult,
} from '@/lib/tet-image-export';
import { TET_ITEM_MAP } from '@/lib/tet-items';
import type { PublicHouseDTO, PublicWishDTO } from '@/types/house';
import { TetGreetingCard } from './TetGreetingCard';
import {
  CARD_TEMPLATE_MAP,
  formatVietnameseDate,
  getCountdownParts,
} from './ui-meta';

const ImageExportDialog = dynamic(() => import('./ImageExportDialog'), {
  ssr: false,
});

let exportDialogPreloaded = false;
function preloadExportDialogChunk(): void {
  if (exportDialogPreloaded || typeof window === 'undefined') return;
  exportDialogPreloaded = true;
  void import('./ImageExportDialog').catch(() => {
    exportDialogPreloaded = false;
  });
}

interface ReadWishModalProps {
  wish: PublicWishDTO | null;
  house: PublicHouseDTO;
  onClose: () => void;
  onOpenOwnerLogin: () => void;
  onDeleted: (
    wishId: string,
    wishCount: number,
    cozyLevel: PublicHouseDTO['cozyLevel']
  ) => void;
}

export function ReadWishModal({
  wish,
  house,
  onClose,
  onOpenOwnerLogin,
  onDeleted,
}: ReadWishModalProps) {
  if (!wish) {
    return null;
  }

  return (
    <ReadWishModalBody
      key={wish.id}
      wish={wish}
      house={house}
      onClose={onClose}
      onOpenOwnerLogin={onOpenOwnerLogin}
      onDeleted={onDeleted}
    />
  );
}

function ReadWishModalBody({
  wish,
  house,
  onClose,
  onOpenOwnerLogin,
  onDeleted,
}: Omit<ReadWishModalProps, 'wish'> & { wish: PublicWishDTO }) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportImage, setExportImage] = useState<ExportedImageResult | null>(
    null
  );
  const [exportLoading, setExportLoading] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    if (!wish.isTimeLocked) {
      return;
    }
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [wish.isTimeLocked]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !exportOpen) {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, exportOpen]);

  const templateMeta =
    CARD_TEMPLATE_MAP[wish.cardTemplate] ?? CARD_TEMPLATE_MAP['thiep-01'];
  const countdown = getCountdownParts(house.unlockAt, nowMs);
  const formattedDate = formatVietnameseDate(wish.createdAt);
  const activeWish = wish;

  const canExportCard = activeWish.canRead && activeWish.message !== null;

  const anticipateExportCard = useCallback(() => {
    if (!canExportCard || !shouldAllowPreload('imminent')) {
      return;
    }
    preloadExportDialogChunk();
    void loadCachedImage(templateMeta.imageSrc).catch(() => {});
  }, [canExportCard, templateMeta.imageSrc]);

  async function handleExportCard() {
    if (!canExportCard || activeWish.message === null) {
      return;
    }
    preloadExportDialogChunk();
    setExportOpen(true);
    setExportLoading(true);
    setExportError(null);
    setExportImage(null);
    try {
      const rendered = await renderGreetingCardPng({
        templateId: activeWish.cardTemplate,
        recipient: house.ownerName,
        message: activeWish.message,
        senderName: activeWish.senderName,
      });
      setExportImage(rendered);
    } catch {
      setExportError('Không thể tạo ảnh thiệp lúc này. Vui lòng thử lại.');
    } finally {
      setExportLoading(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setDeleteError(null);
    try {
      const response = await fetch(
        `/api/houses/${encodeURIComponent(house.slug)}/wishes/${encodeURIComponent(activeWish.id)}`,
        {
          method: 'DELETE',
        }
      );
      const data = (await response.json()) as {
        ok?: boolean;
        wishCount?: number;
        cozyLevel?: PublicHouseDTO['cozyLevel'];
        error?: string;
      };
      if (!response.ok || !data.ok) {
        setDeleteError(data.error ?? 'Không thể xóa lời chúc lúc này.');
        return;
      }
      onDeleted(
        activeWish.id,
        data.wishCount ?? Math.max(0, house.wishCount - 1),
        data.cozyLevel ?? house.cozyLevel
      );
      onClose();
    } catch {
      setDeleteError('Không thể kết nối máy chủ.');
    } finally {
      setDeleting(false);
    }
  }

  const lockedOverlay = wish.isTimeLocked ? (
    <div className="flex w-full flex-col items-center px-[3%] text-center">
      <Clock
        className="mb-[2.5%] h-[11cqw] w-[11cqw] max-h-8 max-w-8"
        style={{ color: templateMeta.inkAccent }}
      />
      <h3
        className="font-serif font-bold leading-tight"
        style={{ color: templateMeta.inkAccent, fontSize: '4.6cqw' }}
      >
        Chờ khoảnh khắc Giao thừa!
      </h3>
      <p
        className="mt-[2%] leading-relaxed opacity-85"
        style={{ color: templateMeta.inkColor, fontSize: '3.1cqw' }}
      >
        {new Date(house.unlockAt).getTime() === DEFAULT_GIAO_THUA_DATE.getTime()
          ? 'Mở lời chúc đúng 00:00 Mùng 1 Tết Đinh Mùi (06/02/2027).'
          : `Mở lời chúc vào lúc ${formatVietnameseDate(house.unlockAt)}.`}
      </p>
      {!countdown.isUnlocked ? (
        <div className="mt-[4%] grid w-full grid-cols-4 gap-[2%]">
          {[
            { label: 'Ngày', value: countdown.days },
            { label: 'Giờ', value: countdown.hours },
            { label: 'Phút', value: countdown.minutes },
            { label: 'Giây', value: countdown.seconds },
          ].map((unit) => (
            <div
              key={unit.label}
              className="rounded-lg border px-1 py-[8%]"
              style={{
                borderColor: templateMeta.inkDivider,
                backgroundColor: 'rgba(155, 28, 28, 0.08)',
              }}
            >
              <p
                className="font-mono font-bold leading-none"
                style={{ color: templateMeta.inkAccent, fontSize: '4.2cqw' }}
              >
                {String(unit.value).padStart(2, '0')}
              </p>
              <p
                className="mt-0.5 uppercase opacity-80"
                style={{ color: templateMeta.inkColor, fontSize: '2.3cqw' }}
              >
                {unit.label}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p
          className="mt-[3%] font-semibold"
          style={{ color: templateMeta.inkAccent, fontSize: '3.2cqw' }}
        >
          Đã đến Giao thừa! Hãy tải lại trang để mở thiệp 🎉
        </p>
      )}
    </div>
  ) : !wish.canRead || wish.message === null ? (
    <div className="flex w-full flex-col items-center px-[4%] text-center">
      <Lock
        className="mb-[2.5%] h-[11cqw] w-[11cqw] max-h-8 max-w-8"
        style={{ color: templateMeta.inkAccent }}
      />
      <h3
        className="font-serif font-bold leading-tight"
        style={{ color: templateMeta.inkAccent, fontSize: '4.7cqw' }}
      >
        Lời chúc riêng tư
      </h3>
      <p
        className="mt-[2%] leading-relaxed opacity-85"
        style={{ color: templateMeta.inkColor, fontSize: '3.2cqw' }}
      >
        Chỉ gia chủ mới có thể mở đọc lời chúc này.
      </p>
      <button
        type="button"
        onClick={() => {
          onClose();
          onOpenOwnerLogin();
        }}
        className="mt-[4.5%] inline-flex cursor-pointer items-center gap-1.5 rounded-full px-[5%] py-[2.5%] font-semibold text-[#fff8eb] shadow transition hover:brightness-110"
        style={{
          backgroundColor: templateMeta.inkAccent,
          fontSize: '3.0cqw',
        }}
      >
        <KeyRound className="h-3 w-3 shrink-0" />
        <span>Nhập mã chủ nhà</span>
      </button>
    </div>
  ) : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/78 p-2 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="read-wish-title"
      onClick={onClose}
    >
      <div
        className="tet-glass animate-fade-up relative flex max-h-[94dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl pb-[env(safe-area-inset-bottom)] sm:pb-0"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Compact Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#f5c16c]/18 px-4 py-3.5 sm:px-5">
          <div className="min-w-0 flex-1">
            <h2
              id="read-wish-title"
              className="truncate font-serif text-lg font-bold text-[#ffd98a]"
            >
              {wish.senderName}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#d8bfc4]">
              <span className="inline-flex items-center gap-1">
                {wish.isPublic ? (
                  <>
                    <Globe className="h-3 w-3 text-[#ffd98a]" /> Công khai
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3 text-[#f6b2c5]" /> Riêng tư
                  </>
                )}
              </span>
              {formattedDate && (
                <>
                  <span className="opacity-50">•</span>
                  <span>{formattedDate}</span>
                </>
              )}
              {wish.placements.map((placement, index) => {
                const meta = TET_ITEM_MAP[placement.itemType];
                return (
                  <span
                    key={`${placement.pageIndex}-${placement.slotIndex}-${index}`}
                    className="inline-flex items-center gap-1 rounded-full border border-[#f5c16c]/30 bg-[#f5c16c]/10 px-2 py-0.5 text-[10px] font-medium text-[#ffe3a3]"
                  >
                    <span aria-hidden="true">{meta.emoji}</span>
                    <span>{meta.name}</span>
                  </span>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#f5c16c]/25 bg-[#2a111a]/75 text-[#f5dec9] transition hover:border-[#f5c16c]/60 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Full Card Display */}
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-4 py-4">
          <div
            className="mx-auto w-full"
            style={{ maxWidth: 'min(360px, 86vw, calc(66dvh * 9 / 16))' }}
          >
            <TetGreetingCard
              templateId={wish.cardTemplate}
              recipient={house.ownerName}
              message={wish.message ?? ''}
              senderName={wish.senderName}
              overlay={lockedOverlay}
              priority
              sizes={READ_CARD_SIZES}
            />
          </div>
        </div>

        {/* Card Export (Owner + Guest for public unlocked cards) & Owner Delete */}
        {(canExportCard || house.isOwner) && (
          <div className="space-y-2 border-t border-[#f5c16c]/18 bg-[#1c0c13]/92 px-4 py-3 sm:px-5">
            {deleteError && (
              <p className="rounded-xl bg-rose-950/70 px-3 py-2 text-xs text-rose-200">
                {deleteError}
              </p>
            )}

            {!confirmDelete ? (
              <div className="flex items-center gap-2">
                {canExportCard && (
                  <button
                    type="button"
                    onPointerEnter={anticipateExportCard}
                    onTouchStart={anticipateExportCard}
                    onFocus={anticipateExportCard}
                    onClick={handleExportCard}
                    className="tet-btn-gold flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold sm:text-sm"
                  >
                    <ImageDown className="h-4 w-4" />
                    <span>Lưu ảnh thiệp</span>
                  </button>
                )}

                {house.isOwner && (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-400/30 bg-rose-950/40 px-4 py-2.5 text-xs font-semibold text-rose-100 transition hover:bg-rose-900/55 ${
                      canExportCard ? '' : 'w-full'
                    }`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{canExportCard ? 'Xóa' : 'Xóa lời chúc'}</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  disabled={deleting}
                  className="min-h-11 flex-1 cursor-pointer rounded-xl border border-[#f5c16c]/25 px-3 py-2.5 text-xs font-semibold text-[#f5dec9] hover:border-[#f5c16c]/55"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="min-h-11 flex-[1.4] cursor-pointer rounded-xl bg-[#d62828] px-3 py-2.5 text-xs font-bold text-white shadow hover:brightness-110 disabled:opacity-60"
                >
                  {deleting ? 'Đang xóa...' : 'Xác nhận xóa vĩnh viễn'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {exportOpen && (
        <ImageExportDialog
          open={exportOpen}
          title={`Thiệp của ${wish.senderName}`}
          subtitle="Ảnh thiệp 9:16 sắc nét (1080×1920)"
          image={exportImage}
          loading={exportLoading}
          error={exportError}
          onClose={() => setExportOpen(false)}
        />
      )}
    </div>
  );
}

export default ReadWishModal;

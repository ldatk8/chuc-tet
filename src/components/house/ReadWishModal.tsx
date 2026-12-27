'use client';

import { useEffect, useState } from 'react';
import {
  Clock,
  Globe,
  KeyRound,
  Lock,
  Trash2,
  X,
} from 'lucide-react';
import { TET_ITEM_MAP } from '@/lib/tet-items';
import type { PublicHouseDTO, PublicWishDTO } from '@/types/house';
import {
  CARD_TEMPLATE_MAP,
  formatVietnameseDate,
  getCountdownParts,
} from './ui-meta';

interface ReadWishModalProps {
  wish: PublicWishDTO | null;
  house: PublicHouseDTO;
  onClose: () => void;
  onOpenOwnerLogin: () => void;
  onDeleted: (wishId: string, wishCount: number, cozyLevel: PublicHouseDTO['cozyLevel']) => void;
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
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const templateMeta = CARD_TEMPLATE_MAP[wish.cardTemplate];
  const countdown = getCountdownParts(house.unlockAt, nowMs);
  const formattedDate = formatVietnameseDate(wish.createdAt);
  const activeWish = wish;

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-2 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="read-wish-title"
      onClick={onClose}
    >
      <div
        className={`animate-fade-up relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border-2 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-[0_24px_70px_rgba(0,0,0,0.55)] sm:p-7 ${templateMeta.cardClass}`}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-4 right-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-current/25 bg-black/20 transition hover:bg-black/35"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 pr-10">
          <p
            className={`mb-1 text-[11px] font-semibold tracking-[0.2em] uppercase opacity-90 ${templateMeta.accentText}`}
          >
            Thiệp chúc xuân • {templateMeta.name}
          </p>
          <h2
            id="read-wish-title"
            className="font-serif text-2xl font-bold leading-tight"
          >
            {wish.senderName}
          </h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs opacity-85">
            {formattedDate && <span>{formattedDate}</span>}
            <span>•</span>
            <span className="inline-flex items-center gap-1">
              {wish.isPublic ? (
                <>
                  <Globe className="h-3.5 w-3.5" /> Công khai
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" /> Riêng tư
                </>
              )}
            </span>
          </div>
        </div>

        {/* Gifted Tết items badges */}
        <div className={`mb-5 flex flex-wrap gap-2 border-b pb-4 ${templateMeta.dividerClass}`}>
          {wish.placements.map((placement, index) => {
            const meta = TET_ITEM_MAP[placement.itemType];
            return (
              <span
                key={`${placement.pageIndex}-${placement.slotIndex}-${index}`}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${templateMeta.badgeClass}`}
              >
                <span aria-hidden="true">{meta.emoji}</span>
                <span>{meta.name}</span>
                {placement.isTreeOrnament && meta.primaryGroup !== 'tree' && (
                  <span className="opacity-75">(trên cây)</span>
                )}
              </span>
            );
          })}
        </div>

        {/* Card message area */}
        {wish.canRead && wish.message !== null ? (
          <div className="min-h-[120px] rounded-2xl border border-current/15 bg-black/10 p-4">
            <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">
              {wish.message}
            </p>
          </div>
        ) : wish.isTimeLocked ? (
          <div className="rounded-2xl border border-current/25 bg-black/20 p-5 text-center">
            <Clock className={`mx-auto mb-2.5 h-8 w-8 ${templateMeta.accentText}`} />
            <h3 className="mb-1 font-serif text-lg font-bold">
              Chờ khoảnh khắc Giao thừa!
            </h3>
            <p className="mb-4 text-xs leading-relaxed opacity-90">
              Gia chủ đã hẹn mở toàn bộ lời chúc đúng 00:00 Mùng 1 Tết Đinh Mùi
              (06/02/2027).
            </p>
            {!countdown.isUnlocked ? (
              <div className="grid grid-cols-4 gap-2 text-center">
                {[
                  { label: 'Ngày', value: countdown.days },
                  { label: 'Giờ', value: countdown.hours },
                  { label: 'Phút', value: countdown.minutes },
                  { label: 'Giây', value: countdown.seconds },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className="rounded-xl border border-current/20 bg-black/25 px-1.5 py-2"
                  >
                    <p className="font-mono text-lg font-bold leading-none">
                      {String(unit.value).padStart(2, '0')}
                    </p>
                    <p className="mt-1 text-[10px] uppercase opacity-80">
                      {unit.label}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs font-semibold">
                Đã đến Giao thừa! Vui lòng tải lại trang để mở lời chúc 🎉
              </p>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-current/25 bg-black/20 p-5 text-center">
            <Lock className={`mx-auto mb-2.5 h-8 w-8 ${templateMeta.accentText}`} />
            <h3 className="mb-1 font-serif text-lg font-bold">
              Lời chúc riêng tư
            </h3>
            <p className="mb-4 text-xs leading-relaxed opacity-90">
              Người gửi chỉ dành lời chúc này cho gia chủ đọc.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenOwnerLogin();
              }}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-current/40 bg-black/30 px-4 py-2.5 text-xs font-semibold transition hover:bg-black/45"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>Tôi là chủ nhà — Nhập mã mở khóa</span>
            </button>
          </div>
        )}

        {/* Owner delete action with inline confirm */}
        {house.isOwner && (
          <div className={`mt-5 border-t pt-4 ${templateMeta.dividerClass}`}>
            {deleteError && (
              <p className="mb-2.5 rounded-xl bg-black/35 px-3 py-2 text-xs text-rose-200">
                {deleteError}
              </p>
            )}
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-current/30 bg-black/20 px-4 py-2.5 text-xs font-semibold transition hover:bg-black/35"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Xóa lời chúc</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  disabled={deleting}
                  className="flex-1 cursor-pointer rounded-xl border border-current/30 bg-black/15 px-3 py-2.5 text-xs font-semibold hover:bg-black/30"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="flex-[1.4] cursor-pointer rounded-xl bg-[#d62828] px-3 py-2.5 text-xs font-bold text-white shadow hover:brightness-110 disabled:opacity-60"
                >
                  {deleting ? 'Đang xóa...' : 'Xác nhận xóa vĩnh viễn'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { Check, Lock, LogOut, Settings, X } from 'lucide-react';
import { MAX_HOUSE_TITLE_LENGTH } from '@/lib/constants';
import { warmRoomAssetsForTheme } from '@/lib/predictive-preload';
import type { HouseTheme, PublicHouseDTO } from '@/types/house';
import { THEME_OPTIONS } from './ui-meta';

interface OwnerSettingsModalProps {
  open: boolean;
  house: PublicHouseDTO;
  onClose: () => void;
  onUpdated: (house: PublicHouseDTO) => void;
  onLoggedOut?: () => Promise<unknown> | void;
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
                    onPointerEnter={() => warmRoomAssetsForTheme(opt.id, 'imminent')}
                    onTouchStart={() => warmRoomAssetsForTheme(opt.id, 'imminent')}
                    onFocus={() => warmRoomAssetsForTheme(opt.id, 'imminent')}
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

export default OwnerSettingsModal;

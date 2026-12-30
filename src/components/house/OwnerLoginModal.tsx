'use client';

import { useEffect, useState } from 'react';
import { Lock, Sparkles, X } from 'lucide-react';
import { getHousePath } from '@/lib/house-url';

interface OwnerLoginModalProps {
  open: boolean;
  slug: string;
  ownerName?: string;
  googleAuthEnabled: boolean;
  onClose: () => void;
  onSuccess: () => Promise<unknown> | void;
}

export function OwnerLoginModal({
  open,
  slug,
  ownerName,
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
    getHousePath(slug, ownerName)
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

export default OwnerLoginModal;

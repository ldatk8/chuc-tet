'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Gift,
  Globe,
  Lock,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  MAX_ITEMS_PER_WISH,
  MAX_SENDER_NAME_LENGTH,
  MAX_WISH_MESSAGE_LENGTH,
  MIN_ITEMS_PER_WISH,
} from '@/lib/constants';
import { TET_ITEM_MAP, TET_ITEMS, type TetItemId } from '@/lib/tet-items';
import type {
  CardTemplate,
  CozyLevel,
  LuckyMoneyResult,
  PublicWishDTO,
} from '@/types/house';
import { CARD_TEMPLATES, SLOT_GROUP_ORDER } from './ui-meta';
import { CuteTetLoader } from '@/components/ui/CuteTetLoader';

interface SendWishModalProps {
  open: boolean;
  slug: string;
  houseTitle: string;
  takenFixedItems: ReadonlySet<TetItemId>;
  onClose: () => void;
  onSuccess: (payload: {
    wish: PublicWishDTO;
    luckyMoney: LuckyMoneyResult;
    wishCount: number;
    cozyLevel: CozyLevel;
  }) => void;
}

export function SendWishModal({
  open,
  slug,
  houseTitle,
  takenFixedItems,
  onClose,
  onSuccess,
}: SendWishModalProps) {
  if (!open) {
    return null;
  }

  return (
    <SendWishModalBody
      slug={slug}
      houseTitle={houseTitle}
      takenFixedItems={takenFixedItems}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}

function SendWishModalBody({
  slug,
  houseTitle,
  takenFixedItems,
  onClose,
  onSuccess,
}: Omit<SendWishModalProps, 'open'>) {
  const [step, setStep] = useState<1 | 2>(1);
  const [selectedItems, setSelectedItems] = useState<TetItemId[]>([]);
  const [extraTakenItems, setExtraTakenItems] = useState<TetItemId[]>([]);
  const [showTakenItems, setShowTakenItems] = useState(false);
  const [cardTemplate, setCardTemplate] =
    useState<CardTemplate>('do-truyen-thong');
  const [senderName, setSenderName] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [message, setMessage] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [formLoadedAt] = useState<number>(() => Date.now());
  const [submitting, setSubmitting] = useState(false);
  const [retryStatus, setRetryStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const effectiveTakenItems = useMemo(() => {
    const merged = new Set<TetItemId>(takenFixedItems);
    for (const id of extraTakenItems) {
      merged.add(id);
    }
    return merged;
  }, [takenFixedItems, extraTakenItems]);

  const { availableGroups, takenItems } = useMemo(() => {
    const groups = SLOT_GROUP_ORDER.map((meta) => ({
      ...meta,
      items: TET_ITEMS.filter(
        (item) =>
          item.primaryGroup === meta.group &&
          !(item.isFixedUnique && effectiveTakenItems.has(item.id))
      ),
    })).filter((group) => group.items.length > 0);

    const taken = TET_ITEMS.filter(
      (item) => item.isFixedUnique && effectiveTakenItems.has(item.id)
    );

    return { availableGroups: groups, takenItems: taken };
  }, [effectiveTakenItems]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  function toggleItem(itemId: TetItemId) {
    const meta = TET_ITEM_MAP[itemId];
    if (meta?.isFixedUnique && effectiveTakenItems.has(itemId)) {
      return;
    }
    setError(null);
    setSelectedItems((prev) => {
      if (prev.includes(itemId)) {
        return prev.filter((id) => id !== itemId);
      }
      if (prev.length >= MAX_ITEMS_PER_WISH) {
        return prev;
      }
      return [...prev, itemId];
    });
  }

  function handleNextStep() {
    if (selectedItems.length < MIN_ITEMS_PER_WISH) {
      setError('Vui lòng chọn ít nhất 1 món đồ Tết để gửi tặng gia chủ.');
      return;
    }
    setError(null);
    setStep(2);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!isAnonymous && senderName.trim().length === 0) {
      setError('Vui lòng nhập tên người gửi hoặc bật "Gửi ẩn danh".');
      return;
    }

    if (message.trim().length < 2) {
      setError('Vui lòng viết vài lời chúc ấm áp nhé (tối thiểu 2 ký tự).');
      return;
    }

    setSubmitting(true);
    setRetryStatus(null);
    const payload = JSON.stringify({
      senderName: isAnonymous ? '' : senderName.trim(),
      isAnonymous,
      itemTypes: selectedItems,
      cardTemplate,
      message: message.trim(),
      isPublic,
      honeypot,
      formLoadedAt,
    });
    const maxAttempts = 3;
    const retryableStatuses = new Set([409, 502, 503, 504]);

    try {
      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        try {
          const response = await fetch(
            `/api/houses/${encodeURIComponent(slug)}/wishes`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: payload,
            }
          );

          const data = (await response.json()) as {
            wish?: PublicWishDTO;
            luckyMoney?: LuckyMoneyResult;
            wishCount?: number;
            cozyLevel?: CozyLevel;
            code?: string;
            takenFixedItems?: TetItemId[];
            error?: string;
          };

          if (response.ok && data.wish && data.luckyMoney) {
            onSuccess({
              wish: data.wish,
              luckyMoney: data.luckyMoney,
              wishCount: data.wishCount ?? 0,
              cozyLevel: data.cozyLevel ?? 0,
            });
            return;
          }

          // A fixed decoration was just placed by someone else: update disabled state and let user pick another item
          if (response.status === 409 && data.code === 'FIXED_ITEM_TAKEN') {
            const serverTaken = new Set<TetItemId>(data.takenFixedItems ?? []);
            if (serverTaken.size > 0) {
              setExtraTakenItems((prev) =>
                Array.from(new Set([...prev, ...serverTaken]))
              );
              setSelectedItems((prev) =>
                prev.filter(
                  (id) => !(TET_ITEM_MAP[id]?.isFixedUnique && serverTaken.has(id))
                )
              );
            }
            setStep(1);
            setError(
              data.error ??
                'Món đồ cố định này đã có người đặt rồi. Hãy chọn món khác nhé!'
            );
            return;
          }

          if (retryableStatuses.has(response.status) && attempt < maxAttempts) {
            setRetryStatus(
              'Giao thừa đang đông vui quá, đang xếp chỗ đẹp cho món quà của bạn...'
            );
            await new Promise((resolve) =>
              window.setTimeout(resolve, 450 * attempt)
            );
            continue;
          }

          setError(
            data.error ?? 'Không thể gửi lời chúc lúc này. Vui lòng thử lại.'
          );
          return;
        } catch {
          if (attempt < maxAttempts) {
            setRetryStatus(
              'Giao thừa đang đông vui quá, đang thử gửi lại lời chúc của bạn...'
            );
            await new Promise((resolve) =>
              window.setTimeout(resolve, 500 * attempt)
            );
            continue;
          }
          setError('Không thể kết nối máy chủ lúc này. Vui lòng thử lại.');
          return;
        }
      }
    } finally {
      setSubmitting(false);
      setRetryStatus(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-2 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="send-wish-title"
      onClick={onClose}
    >
      <div
        className="tet-glass animate-fade-up relative flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl pb-[env(safe-area-inset-bottom)] sm:pb-0"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#f5c16c]/18 px-5 pt-5 pb-4 sm:px-7">
          <div className="flex items-center gap-3 pr-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#f5c16c]/45 bg-[#d62828]/25 text-[#ffd98a]">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="send-wish-title"
                className="font-serif text-xl font-bold text-[#ffd98a]"
              >
                Gửi lời chúc Tết
              </h2>
              <p className="text-xs text-[#d8bfc4]">
                Bước {step} / 2 • Tới {houseTitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#f5c16c]/25 bg-[#2a111a]/70 text-[#f5dec9] transition hover:border-[#f5c16c]/60 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        {step === 1 ? (
          <>
            <div className="flex items-center justify-between gap-3 border-b border-[#f5c16c]/12 bg-[#1a0a11]/55 px-5 py-3 sm:px-7">
              {/* <p className="text-xs leading-relaxed text-[#e6cfd4]">
                Đồ cố định chỉ đặt{' '}
                <strong className="text-[#ffd98a]">1 lần duy nhất</strong> trong
                phòng • Lì xì & Đèn lồng Hội An có thể{' '}
                <strong className="text-[#ffd98a]">treo nhiều lần</strong> lên
                Cây Đào/Mai!
              </p> */}
              <span
                className={`shrink-0 rounded-full border px-3 py-1 text-xs font-bold ${
                  selectedItems.length > 0
                    ? 'border-[#f5c16c]/70 bg-[#f5c16c]/20 text-[#ffe3a3]'
                    : 'border-[#f5c16c]/25 bg-[#2a111a]/70 text-[#d8bfc4]'
                }`}
              >
                Đã chọn {selectedItems.length} / {MAX_ITEMS_PER_WISH}
              </span>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 sm:px-7">
              {availableGroups.map(({ group, label, emoji, items }) => (
                <section key={group}>
                  <h3 className="mb-2.5 flex items-center gap-2 text-xs font-bold tracking-[0.12em] text-[#ffd98a] uppercase">
                    <span aria-hidden="true">{emoji}</span>
                    <span>{label}</span>
                  </h3>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {items.map((item) => {
                      const isSelected = selectedItems.includes(item.id);
                      const isDisabled =
                        !isSelected &&
                        selectedItems.length >= MAX_ITEMS_PER_WISH;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={isDisabled}
                          aria-disabled={isDisabled}
                          onClick={() => toggleItem(item.id)}
                          className={`relative flex items-start gap-3 rounded-2xl border p-3 text-left transition ${
                            isSelected
                              ? 'cursor-pointer border-[#f5c16c] bg-gradient-to-br from-[#d62828]/30 to-[#f5c16c]/15 text-[#fff8eb] shadow-[0_0_20px_rgba(245,193,108,0.18)]'
                              : isDisabled
                                ? 'cursor-not-allowed border-[#f5c16c]/10 bg-[#180910]/40 text-[#9c8187] opacity-50'
                                : 'cursor-pointer border-[#f5c16c]/18 bg-[#1a0a11]/65 text-[#f2dfe3] hover:border-[#f5c16c]/50 hover:bg-[#2d121d]/80'
                          }`}
                        >
                          <div
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 text-xl"
                            style={{ backgroundColor: `${item.accentColor}26` }}
                            aria-hidden="true"
                          >
                            {item.emoji}
                          </div>
                          <div
                            className={`min-w-0 flex-1 ${isSelected ? 'pr-7' : 'pr-1'}`}
                          >
                            <p className="text-sm font-semibold leading-snug">
                              {item.name}
                            </p>
                            <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed opacity-80">
                              {item.description}
                            </p>
                          </div>
                          {isSelected && (
                            <span className="absolute top-2.5 right-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#ffd98a] text-[#2b1118]">
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}

              {takenItems.length > 0 && (
                <section className="border-t border-[#f5c16c]/12 pt-3">
                  <button
                    type="button"
                    aria-expanded={showTakenItems}
                    onClick={() => setShowTakenItems((prev) => !prev)}
                    className="flex w-full cursor-pointer items-center justify-between rounded-xl px-2 py-2 text-xs font-medium text-[#b99ca2] transition hover:bg-[#261119]/60 hover:text-[#e6cfd4]"
                  >
                    <span>
                      Đã có người đặt trong phòng ({takenItems.length} món)
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 transition-transform duration-200 ${showTakenItems ? 'rotate-180' : ''}`}
                    />
                  </button>

                  {showTakenItems && (
                    <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {takenItems.map((item) => (
                        <div
                          key={item.id}
                          aria-disabled="true"
                          className="relative flex cursor-not-allowed items-start gap-3 rounded-2xl border border-emerald-400/18 bg-[#140a0e]/55 p-3 text-left text-[#8f7b80] opacity-65"
                        >
                          <div
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 text-xl grayscale-[40%]"
                            style={{ backgroundColor: `${item.accentColor}26` }}
                            aria-hidden="true"
                          >
                            {item.emoji}
                          </div>
                          <div className="min-w-0 flex-1 pr-16">
                            <p className="text-sm font-semibold leading-snug">
                              {item.name}
                            </p>
                            <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed opacity-80">
                              {item.description}
                            </p>
                          </div>
                          <span className="absolute top-2.5 right-2.5 rounded-full border border-emerald-400/35 bg-emerald-950/75 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                            Đã đặt ✓
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>

            <div className="border-t border-[#f5c16c]/18 bg-[#1c0c13]/90 px-5 py-4 sm:px-7">
              {submitting ? (
                <div className="mb-3">
                  <CuteTetLoader
                    compact
                    title={
                      retryStatus ??
                      'Đang bày món quà & gửi lời chúc vào phòng...'
                    }
                  />
                </div>
              ) : (
                retryStatus && (
                  <p
                    role="status"
                    className="mb-3 rounded-xl border border-amber-300/40 bg-amber-950/60 px-3.5 py-2 text-xs text-amber-100"
                  >
                    {retryStatus}
                  </p>
                )
              )}
              {error && (
                <p
                  role="alert"
                  className="mb-3 rounded-xl border border-rose-400/40 bg-rose-950/60 px-3.5 py-2 text-xs text-rose-100"
                >
                  {error}
                </p>
              )}
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="cursor-pointer rounded-2xl border border-[#f5c16c]/25 px-4 py-3 text-sm font-medium text-[#f5dec9] transition hover:border-[#f5c16c]/55"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleNextStep}
                  disabled={selectedItems.length < MIN_ITEMS_PER_WISH}
                  className="tet-btn-primary inline-flex cursor-pointer items-center gap-2 rounded-2xl px-6 py-3 text-sm font-semibold"
                >
                  <span>Viết lời chúc</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        ) : (
          <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-7">
              {/* Hidden honeypot */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
              >
                <label htmlFor="wish-website-honeypot">Để trống trường này</label>
                <input
                  id="wish-website-honeypot"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(event) => setHoneypot(event.target.value)}
                />
              </div>

              {/* Card Template */}
              <div>
                <p className="mb-2 text-sm font-medium text-[#f7e7d8]">
                  Chọn mẫu thiệp Tết
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {CARD_TEMPLATES.map((tpl) => {
                    const active = cardTemplate === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setCardTemplate(tpl.id)}
                        className={`cursor-pointer rounded-2xl border-2 p-3 text-left transition ${tpl.cardClass} ${
                          active
                            ? 'ring-2 ring-[#ffd98a] ring-offset-2 ring-offset-[#1c0d14]'
                            : 'opacity-75 hover:opacity-100'
                        }`}
                      >
                        <p className="font-serif text-sm font-bold leading-snug">
                          {tpl.name}
                        </p>
                        <p className="mt-0.5 text-[11px] opacity-85">
                          {tpl.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sender Name */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="wish-sender-input"
                    className="text-sm font-medium text-[#f7e7d8]"
                  >
                    Tên của bạn
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#e6cfd4]">
                    <input
                      type="checkbox"
                      checked={isAnonymous}
                      onChange={(event) => setIsAnonymous(event.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-[#d62828]"
                    />
                    <span>Gửi ẩn danh</span>
                  </label>
                </div>
                <input
                  id="wish-sender-input"
                  type="text"
                  maxLength={MAX_SENDER_NAME_LENGTH}
                  disabled={isAnonymous}
                  value={isAnonymous ? 'Người chúc ẩn danh' : senderName}
                  onChange={(event) => setSenderName(event.target.value)}
                  placeholder="Ví dụ: Em Minh, Cô Lan, Hội bạn cấp 3..."
                  className="w-full rounded-xl border border-[#f5c16c]/30 bg-[#180910]/85 px-4 py-2.5 text-sm text-[#fff6e5] placeholder:text-[#a88a91] focus:border-[#f5c16c] focus:outline-none focus:ring-2 focus:ring-[#f5c16c]/25 disabled:opacity-60"
                />
              </div>

              {/* Message */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="wish-message-input"
                    className="text-sm font-medium text-[#f7e7d8]"
                  >
                    Lời chúc Tết
                  </label>
                  <span className="text-xs text-[#c7a9b0]">
                    {message.length}/{MAX_WISH_MESSAGE_LENGTH}
                  </span>
                </div>
                <textarea
                  id="wish-message-input"
                  rows={4}
                  maxLength={MAX_WISH_MESSAGE_LENGTH}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="Chúc gia đình năm mới Đinh Mùi an khang thịnh vượng, vạn sự như ý, luôn rộn ràng tiếng cười sum vầy!"
                  className="w-full resize-none rounded-xl border border-[#f5c16c]/30 bg-[#180910]/85 px-4 py-3 text-sm leading-relaxed text-[#fff6e5] placeholder:text-[#a88a91] focus:border-[#f5c16c] focus:outline-none focus:ring-2 focus:ring-[#f5c16c]/25"
                />
                <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#cbb0b6]">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#f5c16c]/80" />
                  <span>
                    Không chèn link hoặc ảnh để bảo vệ phòng khách khỏi tin nhắn
                    rác.
                  </span>
                </p>
              </div>

              {/* Visibility Toggle */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setIsPublic(false)}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-2xl border p-3 text-left transition ${
                    !isPublic
                      ? 'border-[#f5c16c] bg-[#f5c16c]/15 text-[#fff6e5]'
                      : 'border-[#f5c16c]/20 bg-[#1a0a11]/60 text-[#d8bfc4] hover:border-[#f5c16c]/45'
                  }`}
                >
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#ffd98a]" />
                  <span>
                    <span className="block text-xs font-semibold">
                      Chỉ chủ nhà đọc được
                    </span>
                    <span className="block text-[11px] opacity-80">
                      Riêng tư & ấm áp nhất
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsPublic(true)}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-2xl border p-3 text-left transition ${
                    isPublic
                      ? 'border-[#f5c16c] bg-[#f5c16c]/15 text-[#fff6e5]'
                      : 'border-[#f5c16c]/20 bg-[#1a0a11]/60 text-[#d8bfc4] hover:border-[#f5c16c]/45'
                  }`}
                >
                  <Globe className="mt-0.5 h-4 w-4 shrink-0 text-[#ffd98a]" />
                  <span>
                    <span className="block text-xs font-semibold">
                      Công khai cho mọi người
                    </span>
                    <span className="block text-[11px] opacity-80">
                      Mọi vị khách đều đọc được
                    </span>
                  </span>
                </button>
              </div>
            </div>

            <div className="border-t border-[#f5c16c]/18 bg-[#1c0c13]/90 px-5 py-4 sm:px-7">
              {submitting ? (
                <div className="mb-3">
                  <CuteTetLoader
                    compact
                    title={
                      retryStatus ??
                      'Đang bày món quà & gửi lời chúc vào phòng...'
                    }
                  />
                </div>
              ) : (
                retryStatus && (
                  <p
                    role="status"
                    className="mb-3 rounded-xl border border-amber-300/40 bg-amber-950/60 px-3.5 py-2 text-xs text-amber-100"
                  >
                    {retryStatus}
                  </p>
                )
              )}
              {error && (
                <p
                  role="alert"
                  className="mb-3 rounded-xl border border-rose-400/40 bg-rose-950/60 px-3.5 py-2 text-xs text-rose-100"
                >
                  {error}
                </p>
              )}
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep(1);
                  }}
                  disabled={submitting}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-[#f5c16c]/25 px-4 py-3 text-sm font-medium text-[#f5dec9] transition hover:border-[#f5c16c]/55"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Chọn lại đồ</span>
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="tet-btn-primary inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-3 text-sm font-semibold sm:flex-none"
                >
                  <Send className="h-4 w-4" />
                  <span>
                    {submitting ? 'Đang gửi lời chúc...' : 'Gửi lời chúc & rút lì xì'}
                  </span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

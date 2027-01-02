import { getHouseUrl, HOUSE_SLUG_REGEX } from '@/lib/house-url';
import type {
  CozyLevel,
  HouseTheme,
  LuckyMoneyResult,
  SlotGroup,
} from '@/types/house';
export {
  CARD_TEMPLATES,
  CARD_TEMPLATE_MAP,
  type CardTemplateMeta,
} from '@/lib/card-templates';

export interface ThemeMeta {
  id: HouseTheme;
  label: string;
  shortLabel: string;
  description: string;
  accentHex: string;
  blossomEmoji: string;
}

export const THEME_OPTIONS: readonly ThemeMeta[] = [
  {
    id: 'bac',
    label: 'Miền Bắc • Hoa Đào',
    shortLabel: 'Hoa Đào',
    description: 'Sắc hồng phấn ấm áp bên chén trà nóng ngày se lạnh.',
    accentHex: '#f48fb1',
    blossomEmoji: '🌸',
  },
  {
    id: 'nam',
    label: 'Miền Nam • Hoa Mai',
    shortLabel: 'Hoa Mai',
    description: 'Nắng xuân vàng rực rỡ, mai nở năm cánh đón tài lộc.',
    accentHex: '#ffd166',
    blossomEmoji: '🌼',
  },
  {
    id: 'xua',
    label: 'Tết Xưa',
    shortLabel: 'Tết Xưa',
    description: 'Nét hoài niệm gỗ gụ, đèn lồng đỏ và hương trầm ấm.',
    accentHex: '#e07a5f',
    blossomEmoji: '🏮',
  },
];

export const THEME_MAP: Record<HouseTheme, ThemeMeta> = {
  bac: THEME_OPTIONS[0],
  nam: THEME_OPTIONS[1],
  xua: THEME_OPTIONS[2],
};

export interface CozyMeta {
  level: CozyLevel;
  label: string;
  shortLabel: string;
  hint: string;
}

export const COZY_META: Record<CozyLevel, CozyMeta> = {
  0: {
    level: 0,
    label: 'Cấp 0: Mới dọn đón Tết',
    shortLabel: 'Mới dọn đón Tết',
    hint: 'Thêm 4 lời chúc để gian phòng ấm áp hơn!',
  },
  1: {
    level: 1,
    label: 'Cấp 1: Hơi ấm đầu xuân',
    shortLabel: 'Hơi ấm đầu xuân',
    hint: 'Đạt 10 lời chúc để phòng rộn ràng sắc xuân!',
  },
  2: {
    level: 2,
    label: 'Cấp 2: Xuân về rộn ràng',
    shortLabel: 'Xuân về rộn ràng',
    hint: 'Đạt 18 lời chúc để thắp sáng đại gia đình sum vầy!',
  },
  3: {
    level: 3,
    label: 'Cấp 3: Đại gia đình sum vầy',
    shortLabel: 'Đại gia đình sum vầy',
    hint: 'Gian phòng đã đầy ắp hơi ấm và tiếng cười Tết!',
  },
};

export interface SlotGroupMeta {
  group: SlotGroup;
  label: string;
  emoji: string;
}

export const SLOT_GROUP_ORDER: readonly SlotGroupMeta[] = [
  { group: 'family', label: 'Gia đình sum vầy', emoji: '👨‍👩‍👧‍👦' },
  { group: 'table', label: 'Bàn trà Tết', emoji: '🍵' },
  { group: 'shelf', label: 'Tủ chè & Mâm ngũ quả', emoji: '🍊' },
  { group: 'wall', label: 'Trang trí tường', emoji: '🏮' },
  { group: 'tree', label: 'Cây Đào / Mai', emoji: '🧧' },
];

export const RARITY_META: Record<
  LuckyMoneyResult['rarity'],
  { label: string; badgeClass: string }
> = {
  'vui-ve': {
    label: 'Lộc Vui Vẻ',
    badgeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/45',
  },
  'loc-phat': {
    label: 'Lộc Phát Tài',
    badgeClass: 'bg-amber-400/20 text-amber-200 border-amber-300/50',
  },
  'dai-cat': {
    label: 'Đại Cát Đại Lợi',
    badgeClass: 'bg-rose-400/25 text-rose-100 border-yellow-300/65',
  },
};

export { HOUSE_SLUG_REGEX };

/**
 * Extracts a safe house slug from a bare slug or a house URL like
 * `https://example.com/nha/nguyen-van-an/abc1234567` or
 * `https://example.com/nha/abc1234567`.
 */
export function extractHouseSlug(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  if (HOUSE_SLUG_REGEX.test(trimmed)) {
    return trimmed;
  }

  const nestedMatch = trimmed.match(
    /\/nha\/[^/?#]+\/([A-Za-z0-9_-]{6,24})(?:[/?#]|$)/
  );
  if (nestedMatch && nestedMatch[1]) {
    return nestedMatch[1];
  }

  const legacyMatch = trimmed.match(/\/nha\/([A-Za-z0-9_-]{6,24})(?:[/?#]|$)/);
  if (legacyMatch && legacyMatch[1]) {
    return legacyMatch[1];
  }

  return null;
}

export function formatVietnameseDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isUnlocked: boolean;
}

export function getCountdownParts(targetIso: string, nowMs: number): CountdownParts {
  const targetMs = new Date(targetIso).getTime();
  if (Number.isNaN(targetMs) || nowMs >= targetMs) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isUnlocked: true };
  }

  const totalSec = Math.floor((targetMs - nowMs) / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  return { days, hours, minutes, seconds, isUnlocked: false };
}

export function buildOwnerCodeBackupText(params: {
  slug: string;
  houseTitle: string;
  ownerCode: string;
  origin: string;
  ownerName?: string;
}): string {
  const url = getHouseUrl(params.origin, params.slug, params.ownerName);
  return [
    '=== NHÀ TẾT SUM VẦY — MÃ QUẢN LÝ CHỦ NHÀ ===',
    '',
    params.ownerName?.trim()
      ? `Gia chủ: ${params.ownerName.trim()}`
      : `Nhà Tết: ${params.houseTitle}`,
    `Link chia sẻ phòng: ${url}`,
    `Mã nhà (slug): ${params.slug}`,
    `Mã bí mật chủ nhà: ${params.ownerCode}`,
    '',
    'Lưu ý quan trọng:',
    '- Chỉ mình bạn biết mã này. Trong trường hợp làm mất, hãy liên hệ mình qua mail langtrongdat2008@gmail.com để được hỗ trợ.',
    '- Dùng mã này để đăng nhập lại trên thiết bị khác, đọc lời chúc riêng tư hoặc đổi cài đặt phòng.',
    '',
    'Chúc bạn và gia đình một năm mới An Khang Thịnh Vượng!',
  ].join('\n');
}

export function downloadOwnerCodeBackup(params: {
  slug: string;
  houseTitle: string;
  ownerCode: string;
  origin: string;
  ownerName?: string;
}): void {
  const content = buildOwnerCodeBackupText(params);

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `ma-chu-nha-tet-${params.slug}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}

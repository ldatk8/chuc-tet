import type {
  CardTemplate,
  CozyLevel,
  HouseTheme,
  LuckyMoneyResult,
  SlotGroup,
} from '@/types/house';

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

export interface CardTemplateMeta {
  id: CardTemplate;
  name: string;
  subtitle: string;
  cardClass: string;
  accentText: string;
  dividerClass: string;
  badgeClass: string;
}

export const CARD_TEMPLATES: readonly CardTemplateMeta[] = [
  {
    id: 'do-truyen-thong',
    name: 'Đỏ truyền thống',
    subtitle: 'Son đỏ viền vàng cát tường',
    cardClass:
      'bg-gradient-to-br from-[#7e1118] via-[#a31921] to-[#590b10] border-[#f5c16c]/70 text-[#fff6e5]',
    accentText: 'text-[#ffd98a]',
    dividerClass: 'border-[#f5c16c]/35',
    badgeClass: 'bg-[#f5c16c]/15 text-[#ffe3a3] border-[#f5c16c]/40',
  },
  {
    id: 'vang-hoang-gia',
    name: 'Vàng hoàng gia',
    subtitle: 'Ánh kim lộng lẫy chúc phát tài',
    cardClass:
      'bg-gradient-to-br from-[#fff3cf] via-[#f6df9d] to-[#e6c26c] border-[#9e6618]/55 text-[#3a1d11]',
    accentText: 'text-[#8c1d1e]',
    dividerClass: 'border-[#9e6618]/30',
    badgeClass: 'bg-[#8c1d1e]/10 text-[#7d1519] border-[#8c1d1e]/30',
  },
  {
    id: 'xuan-hoi-hoa',
    name: 'Xuân hội họa',
    subtitle: 'Hồng đào thanh tao dịu mắt',
    cardClass:
      'bg-gradient-to-br from-[#3c192b] via-[#5c233a] to-[#2e1422] border-[#f6b2c5]/60 text-[#fff2f6]',
    accentText: 'text-[#ffc8d7]',
    dividerClass: 'border-[#f6b2c5]/30',
    badgeClass: 'bg-[#f6b2c5]/15 text-[#ffdce6] border-[#f6b2c5]/40',
  },
];

export const CARD_TEMPLATE_MAP: Record<CardTemplate, CardTemplateMeta> = {
  'do-truyen-thong': CARD_TEMPLATES[0],
  'vang-hoang-gia': CARD_TEMPLATES[1],
  'xuan-hoi-hoa': CARD_TEMPLATES[2],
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

export const HOUSE_SLUG_REGEX = /^[A-Za-z0-9_-]{6,24}$/;

/**
 * Extracts a safe house slug from either a bare slug or a full URL like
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

  const match = trimmed.match(/\/nha\/([A-Za-z0-9_-]{6,24})(?:[/?#]|$)/);
  if (match && match[1]) {
    return match[1];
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

export function downloadOwnerCodeBackup(params: {
  slug: string;
  houseTitle: string;
  ownerCode: string;
  origin: string;
}): void {
  const url = `${params.origin}/nha/${params.slug}`;
  const content = [
    '=== NHÀ TẾT SUM VẦY — MÃ QUẢN LÝ CHỦ NHÀ ===',
    '',
    `Tên gian phòng: ${params.houseTitle}`,
    `Link chia sẻ phòng: ${url}`,
    `Mã nhà (slug): ${params.slug}`,
    `Mã bí mật chủ nhà: ${params.ownerCode}`,
    '',
    'Lưu ý quan trọng:',
    '- Chỉ mình bạn biết mã này. Hệ thống chỉ lưu bản băm bảo mật và KHÔNG thể hiển thị lại mã.',
    '- Dùng mã này để đăng nhập lại trên thiết bị khác, đọc lời chúc riêng tư hoặc đổi cài đặt phòng.',
    '',
    'Chúc bạn và gia đình một năm mới An Khang Thịnh Vượng!',
  ].join('\n');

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

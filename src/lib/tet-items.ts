import type { SlotGroup } from '@/types/house';

export type TetItemId =
  | 'ong-ba-quay-quan'
  | 'bo-me-don-xuan'
  | 'em-be-ao-dai'
  | 'banh-chung'
  | 'banh-tet'
  | 'bo-am-tra'
  | 'dua-hau-do'
  | 'hop-mut-tet'
  | 'mam-ngu-qua-bac'
  | 'mam-ngu-qua-nam'
  | 'binh-hoa-loc'
  | 'thoi-vang-tai-loc'
  | 'meo-than-tai'
  | 'cau-doi-do'
  | 'long-den-tron'
  | 'day-phao-tet'
  | 'quat-giay-do'
  | 'bao-li-xi'
  | 'li-xi-vang'
  | 'long-den-hoi-an';

export interface TetItemMeta {
  id: TetItemId;
  name: string;
  emoji: string;
  description: string;
  primaryGroup: SlotGroup;
  /** Fixed interior items can only be placed once per house and never overflow onto the tree. */
  isFixedUnique: boolean;
  canOverflowToTree: boolean;
  /** Curated canonical slot index on Page 0 for fixed room decorations. */
  fixedSlotIndex?: number;
  accentColor: string;
  glbPath?: string;
}

export const TET_ITEMS: TetItemMeta[] = [
  // Family figures ('family', slots 0..3 — unique fixed decorations)
  {
    id: 'ong-ba-quay-quan',
    name: 'Ông Bà Sum Vầy',
    emoji: '👴👵',
    description: 'Mái nhà ấm áp nhất khi có tiếng cười hiền hòa của ông bà.',
    primaryGroup: 'family',
    isFixedUnique: true,
    canOverflowToTree: false,
    fixedSlotIndex: 0,
    accentColor: '#9b2226',
  },
  {
    id: 'bo-me-don-xuan',
    name: 'Bố Mẹ Đón Xuân',
    emoji: '👨‍👩‍👧',
    description: 'Bố mẹ diện áo dài Tết, chúc gia đình an khang thuận hòa.',
    primaryGroup: 'family',
    isFixedUnique: true,
    canOverflowToTree: false,
    fixedSlotIndex: 1,
    accentColor: '#c1121f',
  },
  {
    id: 'em-be-ao-dai',
    name: 'Các Bé Áo Dài',
    emoji: '🧒',
    description: 'Rộn ràng tiếng trẻ thơ chúc Tết, nhận lì xì đầu năm.',
    primaryGroup: 'family',
    isFixedUnique: true,
    canOverflowToTree: false,
    fixedSlotIndex: 2,
    accentColor: '#e76f51',
  },

  // Tea table ('table', slots 4..9 — unique fixed decorations)
  {
    id: 'banh-chung',
    name: 'Bánh Chưng Xanh',
    emoji: '🟩',
    description: 'Vuông vức đủ đầy, gói trọn đất trời và tình thân sum vầy.',
    primaryGroup: 'table',
    isFixedUnique: true,
    canOverflowToTree: false,
    fixedSlotIndex: 4,
    accentColor: '#2d6a4f',
  },
  {
    id: 'banh-tet',
    name: 'Đòn Bánh Tét',
    emoji: '🎋',
    description: 'Gắn kết bền lâu, năm mới ấm no viên mãn.',
    primaryGroup: 'table',
    isFixedUnique: true,
    canOverflowToTree: false,
    fixedSlotIndex: 6,
    accentColor: '#40916c',
  },
  {
    id: 'bo-am-tra',
    name: 'Bộ Ấm Trà Xuân',
    emoji: '🍵',
    description: 'Chén trà nóng đầu năm mở lời chúc sức khỏe an khang.',
    primaryGroup: 'table',
    isFixedUnique: true,
    canOverflowToTree: false,
    fixedSlotIndex: 5,
    accentColor: '#5c4033',
  },
  {
    id: 'dua-hau-do',
    name: 'Dưa Hấu Khắc Phúc',
    emoji: '🍉',
    description: 'Vỏ xanh ruột đỏ tượng trưng cho năm mới phát tài đỏ thắm.',
    primaryGroup: 'table',
    isFixedUnique: true,
    canOverflowToTree: false,
    fixedSlotIndex: 8,
    accentColor: '#386641',
  },
  {
    id: 'hop-mut-tet',
    name: 'Khay Mứt Tết',
    emoji: '🍬',
    description: 'Vị ngọt ngào sum họp, chúc một năm đầy ắp niềm vui.',
    primaryGroup: 'table',
    isFixedUnique: true,
    canOverflowToTree: false,
    fixedSlotIndex: 7,
    accentColor: '#9b2226',
  },

  // Sideboard shelf ('shelf', slots 10..14 — unique fixed decorations)
  {
    id: 'mam-ngu-qua-bac',
    name: 'Mâm Ngũ Quả Bưởi Đỏ',
    emoji: '🍊',
    description: 'Nải chuối xanh ôm bưởi đỏ chữ Lộc, quýt, lê vàng, hoa mai và thẻ Phúc Lộc.',
    primaryGroup: 'shelf',
    isFixedUnique: true,
    canOverflowToTree: false,
    fixedSlotIndex: 12,
    accentColor: '#c1121f',
  },
  {
    id: 'mam-ngu-qua-nam',
    name: 'Mâm Ngũ Quả Miền Nam',
    emoji: '🥭',
    description: 'Cầu dừa đủ xoài sung tròn đầy, năm mới dư dả sung túc.',
    primaryGroup: 'shelf',
    isFixedUnique: true,
    canOverflowToTree: false,
    fixedSlotIndex: 14,
    accentColor: '#f77f00',
  },
  {
    id: 'binh-hoa-loc',
    name: 'Bình Gốm Hoa Lộc',
    emoji: '🏺',
    description: 'Rước sinh khí mùa xuân và niềm vui tươi mới vào nhà.',
    primaryGroup: 'shelf',
    isFixedUnique: true,
    canOverflowToTree: false,
    fixedSlotIndex: 10,
    accentColor: '#1d3557',
  },
  {
    id: 'thoi-vang-tai-loc',
    name: 'Thỏi Vàng Tài Lộc',
    emoji: '🪙',
    description: 'Phú quý cát tường, công việc thuận buồm xuôi gió.',
    primaryGroup: 'shelf',
    isFixedUnique: true,
    canOverflowToTree: false,
    fixedSlotIndex: 11,
    accentColor: '#ffb703',
  },
  {
    id: 'meo-than-tai',
    name: 'Linh Vật Chiêu Tài',
    emoji: '🐱',
    description: 'Vẫy gọi may mắn, bạn bè quý nhân tề tựu suốt năm.',
    primaryGroup: 'shelf',
    isFixedUnique: true,
    canOverflowToTree: false,
    fixedSlotIndex: 13,
    accentColor: '#f5ebe0',
  },

  // Walls ('wall', slots 15..19 — unique fixed decorations)
  {
    id: 'cau-doi-do',
    name: 'Đôi Câu Đối Đỏ',
    emoji: '📜',
    description: 'Nét bút xuân chúc gia đạo bình an, vạn sự cát tường.',
    primaryGroup: 'wall',
    isFixedUnique: true,
    canOverflowToTree: false,
    fixedSlotIndex: 15,
    accentColor: '#b5171e',
  },
  {
    id: 'long-den-tron',
    name: 'Lồng Đèn Đỏ',
    emoji: '🏮',
    description: 'Thắp sáng gian phòng ấm áp, xua đi điều cũ đón bình minh.',
    primaryGroup: 'wall',
    isFixedUnique: true,
    canOverflowToTree: false,
    fixedSlotIndex: 18,
    accentColor: '#c1121f',
  },
  {
    id: 'day-phao-tet',
    name: 'Dây Pháo Tết',
    emoji: '🧨',
    description: 'Rộn ràng tiếng cười, chào đón năm mới tưng bừng khởi sắc.',
    primaryGroup: 'wall',
    isFixedUnique: true,
    canOverflowToTree: false,
    fixedSlotIndex: 16,
    accentColor: '#e63946',
  },
  {
    id: 'quat-giay-do',
    name: 'Quạt Giấy Cát Tường',
    emoji: '🪭',
    description: 'Nét đẹp cổ truyền thanh tao, đón gió xuân mát lành.',
    primaryGroup: 'wall',
    isFixedUnique: true,
    canOverflowToTree: false,
    fixedSlotIndex: 17,
    accentColor: '#ae2012',
  },

  // Tree ornaments ('tree', slots 20..35 — repeatable / unlimited on Peach & Apricot tree)
  {
    id: 'bao-li-xi',
    name: 'Bao Lì Xì Đỏ',
    emoji: '🧧',
    description: 'Gửi trao may mắn, bình an và khởi đầu hanh thông.',
    primaryGroup: 'tree',
    isFixedUnique: false,
    canOverflowToTree: true,
    accentColor: '#d62828',
  },
  {
    id: 'li-xi-vang',
    name: 'Lì Xì Kim Bảo',
    emoji: '✨',
    description: 'Phong bao vàng son cầu chúc tài lộc dồi dào.',
    primaryGroup: 'tree',
    isFixedUnique: false,
    canOverflowToTree: true,
    accentColor: '#e9c46a',
  },
  {
    id: 'long-den-hoi-an',
    name: 'Đèn Lồng Hội An',
    emoji: '🪅',
    description: 'Sắc lụa lung linh mang nét thơ mộng phố cổ vào nhà.',
    primaryGroup: 'tree',
    isFixedUnique: false,
    canOverflowToTree: true,
    accentColor: '#f4a261',
  },
];

export const TET_ITEM_IDS = TET_ITEMS.map((item) => item.id) as [
  TetItemId,
  ...TetItemId[],
];

export const TET_ITEM_MAP: Record<TetItemId, TetItemMeta> = TET_ITEMS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<TetItemId, TetItemMeta>
);

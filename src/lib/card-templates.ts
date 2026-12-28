export type NewCardTemplateId =
  | 'thiep-01'
  | 'thiep-02'
  | 'thiep-03'
  | 'thiep-04'
  | 'thiep-05'
  | 'thiep-06'
  | 'thiep-07'
  | 'thiep-08'
  | 'thiep-09'
  | 'thiep-10'
  | 'thiep-11'
  | 'thiep-12';

export type LegacyCardTemplateId =
  | 'do-truyen-thong'
  | 'vang-hoang-gia'
  | 'xuan-hoi-hoa';

export type CardTemplateId = NewCardTemplateId | LegacyCardTemplateId;

export const NEW_CARD_TEMPLATE_IDS: readonly NewCardTemplateId[] = [
  'thiep-01',
  'thiep-02',
  'thiep-03',
  'thiep-04',
  'thiep-05',
  'thiep-06',
  'thiep-07',
  'thiep-08',
  'thiep-09',
  'thiep-10',
  'thiep-11',
  'thiep-12',
];

export const ALL_CARD_TEMPLATE_IDS: readonly [CardTemplateId, ...CardTemplateId[]] = [
  'thiep-01',
  'thiep-02',
  'thiep-03',
  'thiep-04',
  'thiep-05',
  'thiep-06',
  'thiep-07',
  'thiep-08',
  'thiep-09',
  'thiep-10',
  'thiep-11',
  'thiep-12',
  'do-truyen-thong',
  'vang-hoang-gia',
  'xuan-hoi-hoa',
];

export interface CardTextBox {
  /** Left offset in % of card width (756px base) */
  left: number;
  /** Top offset in % of card height (1344px base) */
  top: number;
  /** Box width in % of card width */
  width: number;
  /** Box height in % of card height */
  height: number;
}

export interface CardTemplateMeta {
  id: CardTemplateId;
  name: string;
  subtitle: string;
  imageSrc: string;
  /** Percentage coordinates anchored to exact 9:16 (756x1344) card artwork */
  textBox: CardTextBox;
  /** High-contrast ink color for wish message on the parchment area */
  inkColor: string;
  /** Secondary festive color for greeting header & sender signature */
  inkAccent: string;
  /** Subtle divider line color inside parchment box */
  inkDivider: string;
  /** Surface styling for modal chrome & lucky-money wrapper */
  cardClass: string;
  accentText: string;
  dividerClass: string;
  badgeClass: string;
}

const DEFAULT_CRIMSON_CHROME = {
  cardClass:
    'bg-gradient-to-br from-[#7e1118] via-[#a31921] to-[#590b10] border-[#f5c16c]/70 text-[#fff6e5]',
  accentText: 'text-[#ffd98a]',
  dividerClass: 'border-[#f5c16c]/35',
  badgeClass: 'bg-[#f5c16c]/15 text-[#ffe3a3] border-[#f5c16c]/40',
};

export const CARD_TEMPLATES: readonly CardTemplateMeta[] = [
  {
    id: 'thiep-01',
    name: 'Cuốn Thư Đỏ',
    subtitle: 'Cổ điển son đỏ & cuốn thư vàng',
    imageSrc: '/thiep/thiep-01.jpg',
    textBox: { left: 17, top: 43.5, width: 66, height: 38 },
    inkColor: '#4a1c14',
    inkAccent: '#9b1c1c',
    inkDivider: 'rgba(155, 28, 28, 0.25)',
    ...DEFAULT_CRIMSON_CHROME,
  },
  {
    id: 'thiep-02',
    name: 'Sắc Xuân Pastel',
    subtitle: 'Dễ thương, nhẹ nhàng & rạng rỡ',
    imageSrc: '/thiep/thiep-02.jpg',
    textBox: { left: 13, top: 44.5, width: 74, height: 37 },
    inkColor: '#4a2520',
    inkAccent: '#c2414d',
    inkDivider: 'rgba(194, 65, 77, 0.22)',
    ...DEFAULT_CRIMSON_CHROME,
  },
  {
    id: 'thiep-03',
    name: 'Cắt Giấy Đỏ Son',
    subtitle: 'Nghệ thuật cắt giấy hoa mai vàng',
    imageSrc: '/thiep/thiep-03.jpg',
    textBox: { left: 17, top: 44.5, width: 66, height: 38 },
    inkColor: '#4b1912',
    inkAccent: '#a61b1b',
    inkDivider: 'rgba(166, 27, 27, 0.25)',
    ...DEFAULT_CRIMSON_CHROME,
  },
  {
    id: 'thiep-04',
    name: 'Thủy Mặc Dịu Êm',
    subtitle: 'Nét vẽ nhẹ nhàng, én bay đón xuân',
    imageSrc: '/thiep/thiep-04.jpg',
    textBox: { left: 17.5, top: 46.5, width: 65, height: 32.5 },
    inkColor: '#46271d',
    inkAccent: '#9e2420',
    inkDivider: 'rgba(158, 36, 32, 0.24)',
    ...DEFAULT_CRIMSON_CHROME,
  },
  {
    id: 'thiep-05',
    name: 'Nổi 3D Đỏ Vàng',
    subtitle: 'Bé chúc Tết 3D ấm áp & sinh động',
    imageSrc: '/thiep/thiep-05.jpg',
    textBox: { left: 14.5, top: 44.5, width: 71, height: 39 },
    inkColor: '#4f1f17',
    inkAccent: '#b52222',
    inkDivider: 'rgba(181, 34, 34, 0.24)',
    ...DEFAULT_CRIMSON_CHROME,
  },
  {
    id: 'thiep-06',
    name: 'An Khang Thịnh Vượng',
    subtitle: 'Cuốn thư viền đỏ mây vàng cát tường',
    imageSrc: '/thiep/thiep-06.jpg',
    textBox: { left: 13.5, top: 46.5, width: 73, height: 33 },
    inkColor: '#4b1d14',
    inkAccent: '#b01f24',
    inkDivider: 'rgba(176, 31, 36, 0.24)',
    ...DEFAULT_CRIMSON_CHROME,
  },
  {
    id: 'thiep-07',
    name: 'Chúc Mừng Năm Mới',
    subtitle: 'Khung giấy kem rộng rãi, trang trí tinh tế',
    imageSrc: '/thiep/thiep-07.jpg',
    textBox: { left: 13.5, top: 44.5, width: 73, height: 41.5 },
    inkColor: '#4c2017',
    inkAccent: '#b52222',
    inkDivider: 'rgba(181, 34, 34, 0.22)',
    ...DEFAULT_CRIMSON_CHROME,
  },
  {
    id: 'thiep-08',
    name: 'Cung Chúc Tân Xuân',
    subtitle: 'Múa lân rộn ràng, trống hội đầu năm',
    imageSrc: '/thiep/thiep-08.jpg',
    textBox: { left: 14.5, top: 53.5, width: 71, height: 27 },
    inkColor: '#4a1c14',
    inkAccent: '#a61b1b',
    inkDivider: 'rgba(166, 27, 27, 0.24)',
    ...DEFAULT_CRIMSON_CHROME,
  },
  {
    id: 'thiep-09',
    name: 'Chợ Tết Vạn Sự',
    subtitle: 'Phố hoa xuân nhộn nhịp & đèn lồng',
    imageSrc: '/thiep/thiep-09.jpg',
    textBox: { left: 20.5, top: 53.5, width: 59, height: 28.5 },
    inkColor: '#491f16',
    inkAccent: '#a82020',
    inkDivider: 'rgba(168, 32, 32, 0.24)',
    ...DEFAULT_CRIMSON_CHROME,
  },
  {
    id: 'thiep-10',
    name: 'Đêm Hội Pháo Hoa',
    subtitle: 'Rồng vàng & pháo hoa đêm giao thừa',
    imageSrc: '/thiep/thiep-10.jpg',
    textBox: { left: 19.5, top: 58.5, width: 61, height: 21.5 },
    inkColor: '#4b1d14',
    inkAccent: '#a61b1b',
    inkDivider: 'rgba(166, 27, 27, 0.25)',
    ...DEFAULT_CRIMSON_CHROME,
  },
  {
    id: 'thiep-11',
    name: 'Tết Sum Vầy',
    subtitle: 'Cả nhà quây quần gói bánh chưng',
    imageSrc: '/thiep/thiep-11.jpg',
    textBox: { left: 13.5, top: 52, width: 73, height: 30.5 },
    inkColor: '#4c2419',
    inkAccent: '#a82820',
    inkDivider: 'rgba(168, 40, 32, 0.22)',
    ...DEFAULT_CRIMSON_CHROME,
  },
  {
    id: 'thiep-12',
    name: 'Phát Tài Phát Lộc',
    subtitle: 'Đèn lồng lung linh dưới bầu trời sao',
    imageSrc: '/thiep/thiep-12.jpg',
    textBox: { left: 19.5, top: 56, width: 61, height: 24.5 },
    inkColor: '#491b14',
    inkAccent: '#aa1f22',
    inkDivider: 'rgba(170, 31, 34, 0.24)',
    ...DEFAULT_CRIMSON_CHROME,
  },
];

export const CARD_TEMPLATE_MAP: Record<CardTemplateId, CardTemplateMeta> = {
  'thiep-01': CARD_TEMPLATES[0],
  'thiep-02': CARD_TEMPLATES[1],
  'thiep-03': CARD_TEMPLATES[2],
  'thiep-04': CARD_TEMPLATES[3],
  'thiep-05': CARD_TEMPLATES[4],
  'thiep-06': CARD_TEMPLATES[5],
  'thiep-07': CARD_TEMPLATES[6],
  'thiep-08': CARD_TEMPLATES[7],
  'thiep-09': CARD_TEMPLATES[8],
  'thiep-10': CARD_TEMPLATES[9],
  'thiep-11': CARD_TEMPLATES[10],
  'thiep-12': CARD_TEMPLATES[11],
  // Backwards-compatible mapping for wishes created before image cards
  'do-truyen-thong': CARD_TEMPLATES[0],
  'vang-hoang-gia': CARD_TEMPLATES[5],
  'xuan-hoi-hoa': CARD_TEMPLATES[1],
};

export function getCardTemplateMeta(id: string): CardTemplateMeta {
  return (
    (CARD_TEMPLATE_MAP as Record<string, CardTemplateMeta | undefined>)[id] ??
    CARD_TEMPLATES[0]
  );
}

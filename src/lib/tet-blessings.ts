export interface TetBlessing {
  emoji: string;
  text: string;
  tag: string;
}

export const TET_LOADING_BLESSINGS: readonly TetBlessing[] = [
  {
    emoji: '🌸',
    text: 'Chúc bạn năm mới tiền vô như nước, ví dày hơn bánh chưng!',
    tag: 'Tài lộc',
  },
  {
    emoji: '🧧',
    text: 'Tấn tài tấn lộc, vạn sự hanh thông, cả năm đỏ son như bao lì xì!',
    tag: 'May mắn',
  },
  {
    emoji: '🍵',
    text: 'Gia đình sum vầy, bình an khỏe mạnh, tối nào cũng cười rộn rã!',
    tag: 'Sum vầy',
  },
  {
    emoji: '🌼',
    text: 'Xuân Đinh Mùi 2027 rực rỡ, làm đâu thắng đó, đi đâu cũng gặp quý nhân!',
    tag: 'Sự nghiệp',
  },
  {
    emoji: '🐱',
    text: 'Cầu cho deadline tự né, sếp dễ thương, lương thưởng tăng vèo vèo!',
    tag: 'Vui vẻ',
  },
  {
    emoji: '🍊',
    text: 'Mâm ngũ quả đủ đầy, phúc lộc thọ song toàn, an khang thịnh vượng!',
    tag: 'Truyền thống',
  },
  {
    emoji: '✨',
    text: 'Mọi muộn phiền năm cũ gửi gió bay đi, đón điều ngọt ngào gõ cửa!',
    tag: 'Bình an',
  },
  {
    emoji: '💖',
    text: 'Ai đang độc thân sớm gặp ý trung nhân, ai có đôi càng thêm gắn bó!',
    tag: 'Tình duyên',
  },
  {
    emoji: '🎓',
    text: 'Học hành tấn tới, thi đâu đỗ đó, điểm số đẹp như hoa đào nở rộ!',
    tag: 'Học tập',
  },
  {
    emoji: '🏮',
    text: 'Đèn lồng treo cao, niềm vui ngập nhà, quanh năm ấm no sung túc!',
    tag: 'An khang',
  },
  {
    emoji: '🥟',
    text: 'Ăn Tết thả ga mà vẫn giữ dáng, ngủ ngon sâu giấc, da dẻ hồng hào!',
    tag: 'Sức khỏe',
  },
  {
    emoji: '🌟',
    text: 'Ước gì được nấy, cầu gì đắc nấy, 365 ngày đều dịu dàng và rực rỡ!',
    tag: 'Như ý',
  },
  {
    emoji: '🎉',
    text: 'Chúc mọi chuyến đi đầu xuân bình an, chụp tấm nào cũng lung linh!',
    tag: 'Du xuân',
  },
  {
    emoji: '🍀',
    text: 'Rút bao lì xì nhân phẩm cao vút, mở bát đầu năm hên không tưởng!',
    tag: 'Nhân phẩm',
  },
  {
    emoji: '🪭',
    text: 'Thuận buồm xuôi gió, gia đạo yên vui, tiếng cười vang khắp phòng khách!',
    tag: 'Gia đạo',
  },
  {
    emoji: '🥂',
    text: 'Năm mới khởi đầu nhẹ nhàng, tâm an trí sáng, cơ hội vàng tìm tới!',
    tag: 'Khởi đầu',
  },
  {
    emoji: '💪',
    text: 'Năm mới chúc bạn mạnh khỏe, làm đâu thắng đó, đi đâu cũng gặp quý nhân.',
    tag: 'Thành công',
  },
  {
    emoji: '🏡',
    text: 'Xuân về chúc gia đình đủ đầy: sức khỏe đủ dư, tiền tài đủ tiêu, niềm vui đủ lớn.',
    tag: 'Đủ đầy',
  },
  {
    emoji: '💸',
    text: 'Chúc năm 2027 ít deadline, tăng lương đều đều, ngủ đủ giấc và ví lúc nào cũng rủng rỉnh.',
    tag: 'Đời thường',
  },
  {
    emoji: '🪷',
    text: 'Vạn sự hanh thông – Tâm an trí sáng.',
    tag: 'Bình an',
  },
  {
    emoji: '🏆',
    text: 'Công thành danh toại – Gia đạo an yên.',
    tag: 'Viễn mãn',
  },
  {
    emoji: '🌈',
    text: 'Chúc cả năm "trộm vía" mọi đường: tình duyên hanh thông, tài lộc thênh thang, kẹt xe né bạn ra.',
    tag: 'Trộm vía',
  },
  {
    emoji: '💌',
    text: 'Chúc bạn 2027 dám làm điều từng chần chừ và gặp được người khiến bạn mỉm cười thật lâu.',
    tag: 'Tuổi trẻ',
  },
];

export function pickNextBlessingIndex(currentIndex: number): number {
  const total = TET_LOADING_BLESSINGS.length;
  if (total <= 1) {
    return 0;
  }
  const offset = 1 + Math.floor(Math.random() * (total - 1));
  return (currentIndex + offset) % total;
}

import type { LuckyMoneyResult } from '@/types/house';

interface LuckyMoneyEntry {
  amount: number;
  weight: number;
  title: string;
  fortune: string;
  rarity: LuckyMoneyResult['rarity'];
}

const LUCKY_MONEY_POOL: readonly LuckyMoneyEntry[] = [
  {
    amount: 36,
    weight: 10,
    title: 'Lộc Nhỏ Đầu Xuân',
    fortune: 'Ba mươi sáu kế, kế vui nhất là ăn Tết ngon và ngủ thật sâu!',
    rarity: 'vui-ve',
  },
  {
    amount: 67,
    weight: 10,
    title: 'Lộc Cười Tươi Rói',
    fortune: 'Năm mới cười thả ga, deadline tự động né xa bạn cả năm!',
    rarity: 'vui-ve',
  },
  {
    amount: 68,
    weight: 14,
    title: 'Lộc Phát Mini',
    fortune: 'Nhỏ mà có võ, khởi đầu năm mới trơn tru từ việc nhỏ nhất.',
    rarity: 'vui-ve',
  },
  {
    amount: 88,
    weight: 12,
    title: 'Song Phát May Mắn',
    fortune: 'Tiền vào như nước nhỏ giọt… nhưng chảy mãi không ngừng nghỉ!',
    rarity: 'vui-ve',
  },
  {
    amount: 168,
    weight: 14,
    title: 'Nhất Lộc Phát',
    fortune: 'Một năm mới vạn sự hanh thông, làm đâu thắng đó.',
    rarity: 'loc-phat',
  },
  {
    amount: 999,
    weight: 11,
    title: 'Trường Cửu Bình An',
    fortune: 'Sức khỏe bền lâu, niềm vui nối dài từ mùng Một đến tận giao thừa sau.',
    rarity: 'loc-phat',
  },
  {
    amount: 2027,
    weight: 10,
    title: 'Con Số Năm Mới',
    fortune: 'Đúng chất năm 2027: rực rỡ, vững vàng và đầy bất ngờ thú vị!',
    rarity: 'loc-phat',
  },
  {
    amount: 6868,
    weight: 8,
    title: 'Lộc Phát Nhân Đôi',
    fortune: 'Vận may gõ cửa hai lần, tình duyên và sự nghiệp cùng thăng hoa.',
    rarity: 'loc-phat',
  },
  {
    amount: 9999,
    weight: 6,
    title: 'Vạn Sự Viên Mãn',
    fortune: 'Cầu gì được nấy, mọi kế hoạch năm mới đều về đích rực rỡ.',
    rarity: 'dai-cat',
  },
  {
    amount: 68686,
    weight: 3,
    title: 'Đại Phát Tài Lộc',
    fortune: 'Hào quang lộc phát bừng sáng, quý nhân sẵn sàng nâng bước bạn!',
    rarity: 'dai-cat',
  },
  {
    amount: 99999,
    weight: 2,
    title: 'Kim Bảo Đại Cát',
    fortune: 'Siêu hiếm! Cả năm tràn ngập tin vui, lộc trời ban đến bất ngờ!',
    rarity: 'dai-cat',
  },
];

const TOTAL_WEIGHT = LUCKY_MONEY_POOL.reduce(
  (sum, entry) => sum + entry.weight,
  0
);

function formatVnd(amount: number): string {
  const digits = Math.trunc(Math.abs(amount)).toString();
  const formatted = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${amount < 0 ? '-' : ''}${formatted}đ`;
}

export function drawFunLuckyMoney(): LuckyMoneyResult {
  let cursor = Math.random() * TOTAL_WEIGHT;
  let picked = LUCKY_MONEY_POOL[0];

  for (const entry of LUCKY_MONEY_POOL) {
    cursor -= entry.weight;
    if (cursor <= 0) {
      picked = entry;
      break;
    }
  }

  return {
    amount: picked.amount,
    formattedAmount: formatVnd(picked.amount),
    title: picked.title,
    fortune: picked.fortune,
    rarity: picked.rarity,
  };
}

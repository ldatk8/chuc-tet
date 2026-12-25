import { describe, expect, it } from 'vitest';
import {
  containsBlockedUrl,
  generateOwnerCode,
  hashOwnerCode,
  sanitizePlainText,
  signOwnerSlugsToken,
  verifyOwnerCode,
  verifyOwnerSlugsToken,
} from '@/lib/security';
import { createWishSchema } from '@/lib/validators';

describe('security utilities', () => {
  it('generateOwnerCode produces valid unique codes', () => {
    const pattern = /^TET-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
    const codes = new Set<string>();

    for (let i = 0; i < 50; i += 1) {
      const code = generateOwnerCode();
      expect(code).toMatch(pattern);
      expect(code).not.toMatch(/[OI01]/);
      codes.add(code);
    }

    expect(codes.size).toBe(50);
  });

  it('hashOwnerCode and verifyOwnerCode validate codes with normalization', () => {
    const code = generateOwnerCode();
    const storedHash = hashOwnerCode(code);

    expect(storedHash).toContain(':');
    expect(verifyOwnerCode(code, storedHash)).toBe(true);

    const loweredAndSpaced = code.toLowerCase().replace(/-/g, ' ');
    expect(verifyOwnerCode(loweredAndSpaced, storedHash)).toBe(true);

    const wrongCode = generateOwnerCode();
    expect(verifyOwnerCode(wrongCode, storedHash)).toBe(false);

    expect(verifyOwnerCode(code, 'malformed-hash')).toBe(false);
    expect(verifyOwnerCode(code, 'abc:def')).toBe(false);
    expect(verifyOwnerCode('', storedHash)).toBe(false);
  });

  it('signOwnerSlugsToken and verifyOwnerSlugsToken round-trip and reject tampering', async () => {
    const slugs = ['nha-minh', 'nha-hoa', 'nha-minh'];
    const token = await signOwnerSlugsToken(slugs);

    const verified = await verifyOwnerSlugsToken(token);
    expect(verified).toEqual(['nha-hoa', 'nha-minh']);

    const tampered = `${token.slice(0, -1)}${token.endsWith('a') ? 'b' : 'a'}`;
    expect(await verifyOwnerSlugsToken(tampered)).toEqual([]);
    expect(await verifyOwnerSlugsToken('not.a.jwt')).toEqual([]);
  });

  it('sanitizePlainText strips HTML and scripts while preserving Vietnamese and emojis', () => {
    const raw =
      '  <script>alert("xss")</script>Chúc mừng năm mới <b>an khang</b>! 🧧\nVạn sự như ý ✨  ';
    expect(sanitizePlainText(raw)).toBe(
      'Chúc mừng năm mới an khang! 🧧\nVạn sự như ý ✨'
    );
  });

  it('containsBlockedUrl blocks links and domains without false positives on Vietnamese wishes', () => {
    expect(containsBlockedUrl('Xem tại https://example.com')).toBe(true);
    expect(containsBlockedUrl('Click http://evil.test')).toBe(true);
    expect(containsBlockedUrl('Vào www.google.com ngay')).toBe(true);
    expect(containsBlockedUrl('Nhận quà bit.ly/abc')).toBe(true);
    expect(containsBlockedUrl('Chơi tại nhacai.xyz')).toBe(true);
    expect(containsBlockedUrl('Inbox zalo.me/123')).toBe(true);
    expect(containsBlockedUrl('Mua ở shopee.vn')).toBe(true);
    expect(containsBlockedUrl('javascript:alert(1)')).toBe(true);

    expect(containsBlockedUrl('Chúc bạn năm mới an khang thịnh vượng!')).toBe(
      false
    );
    expect(containsBlockedUrl('2027 rực rỡ nha.')).toBe(false);
    expect(containsBlockedUrl('Chúc gia đình sức khỏe dồi dào, vạn sự như ý.')).toBe(
      false
    );
  });
});

describe('createWishSchema', () => {
  const baseValidWish = () => ({
    senderName: 'An',
    isAnonymous: false,
    itemTypes: ['banh-chung'] as const,
    cardTemplate: 'do-truyen-thong' as const,
    message: 'Chúc gia đình năm mới bình an và hạnh phúc! 🧧',
    isPublic: true,
    honeypot: '',
    formLoadedAt: Date.now() - 5000,
  });

  it('accepts a valid wish and sanitizes plain text fields', () => {
    const result = createWishSchema.safeParse({
      ...baseValidWish(),
      senderName: '  <b>Lan Anh</b>  ',
      message: '  Chúc năm mới <i>rực rỡ</i> nha!  ',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.senderName).toBe('Lan Anh');
      expect(result.data.message).toBe('Chúc năm mới rực rỡ nha!');
    }
  });

  it('accepts 1 or 2 valid Tết items and rejects 0 or 3 items', () => {
    const oneItem = createWishSchema.safeParse({
      ...baseValidWish(),
      itemTypes: ['banh-chung'],
    });
    expect(oneItem.success).toBe(true);

    const twoItems = createWishSchema.safeParse({
      ...baseValidWish(),
      itemTypes: ['mam-ngu-qua-bac', 'ong-ba-quay-quan'],
    });
    expect(twoItems.success).toBe(true);

    const zeroItems = createWishSchema.safeParse({
      ...baseValidWish(),
      itemTypes: [],
    });
    expect(zeroItems.success).toBe(false);

    const threeItems = createWishSchema.safeParse({
      ...baseValidWish(),
      itemTypes: ['banh-chung', 'banh-tet', 'dua-hau-do'],
    });
    expect(threeItems.success).toBe(false);
  });

  it('rejects wishes containing blocked phishing URLs', () => {
    const result = createWishSchema.safeParse({
      ...baseValidWish(),
      message: 'Nhận lì xì miễn phí tại https://phish.xyz ngay nhé!',
    });

    expect(result.success).toBe(false);
  });

  it('rejects submissions with a filled honeypot field', () => {
    const result = createWishSchema.safeParse({
      ...baseValidWish(),
      honeypot: 'spam-bot',
    });

    expect(result.success).toBe(false);
  });

  it('rejects submissions filled too quickly', () => {
    const result = createWishSchema.safeParse({
      ...baseValidWish(),
      formLoadedAt: Date.now() - 500,
    });

    expect(result.success).toBe(false);
  });

  it('rejects empty senderName when not anonymous and accepts when anonymous', () => {
    const nonAnon = createWishSchema.safeParse({
      ...baseValidWish(),
      senderName: '   ',
      isAnonymous: false,
    });
    expect(nonAnon.success).toBe(false);

    const anon = createWishSchema.safeParse({
      ...baseValidWish(),
      senderName: '',
      isAnonymous: true,
    });
    expect(anon.success).toBe(true);
  });
});

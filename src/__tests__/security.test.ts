import crypto from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import {
  deriveRecoveryPublicKey,
  exportRecoveryPublicKey,
  formatOwnerCode,
  generateRecoveryKeyPair,
  getRecoveryPublicKeyFingerprint,
  isEncryptedPrivateKeyPem,
  openOwnerCodeRecovery,
  parseRecoveryPublicKey,
  sealOwnerCodeForRecovery,
} from '@/lib/owner-recovery-crypto.mjs';
import {
  computeOwnerCodeLookup,
  containsBlockedUrl,
  generateOwnerCode,
  hashOwnerCode,
  sanitizePlainText,
  sealOwnerCodeIfConfigured,
  signOwnerSlugsToken,
  verifyOwnerCode,
  verifyOwnerSessionToken,
  verifyOwnerSlugsToken,
} from '@/lib/security';
import {
  createHouseSchema,
  createWishSchema,
  updateHouseSchema,
  verifyOwnerCodeSchema,
} from '@/lib/validators';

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

  it('computeOwnerCodeLookup is deterministic with normalization and rejects empty codes', () => {
    const code = generateOwnerCode();
    const lookupA = computeOwnerCodeLookup(code);
    const lookupB = computeOwnerCodeLookup(
      code.toLowerCase().replace(/-/g, ' ')
    );
    const otherLookup = computeOwnerCodeLookup(generateOwnerCode());

    expect(lookupA).toMatch(/^[0-9a-f]{64}$/);
    expect(lookupA).toBe(lookupB);
    expect(lookupA).not.toBe(otherLookup);
    expect(computeOwnerCodeLookup('')).toBe('');
    expect(computeOwnerCodeLookup('---   ---')).toBe('');
  });

  it('verifyOwnerCodeSchema validates formatted and normalized owner codes', () => {
    expect(
      verifyOwnerCodeSchema.safeParse({ ownerCode: 'TET-NHWH-GZXF-J7KJ' })
        .success
    ).toBe(true);
    expect(
      verifyOwnerCodeSchema.safeParse({ ownerCode: '  tetnhwhgzxfj7kj  ' })
        .success
    ).toBe(true);
    expect(
      verifyOwnerCodeSchema.safeParse({ ownerCode: '--------' }).success
    ).toBe(false);
    expect(
      verifyOwnerCodeSchema.safeParse({ ownerCode: 'TET-123' }).success
    ).toBe(false);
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

  it('accepts exactly 1 valid Tết item and rejects 0 or 2+ items', () => {
    const oneItem = createWishSchema.safeParse({
      ...baseValidWish(),
      itemTypes: ['banh-chung'],
    });
    expect(oneItem.success).toBe(true);

    const oneTreeItem = createWishSchema.safeParse({
      ...baseValidWish(),
      itemTypes: ['bao-li-xi'],
    });
    expect(oneTreeItem.success).toBe(true);

    const zeroItems = createWishSchema.safeParse({
      ...baseValidWish(),
      itemTypes: [],
    });
    expect(zeroItems.success).toBe(false);

    const twoItems = createWishSchema.safeParse({
      ...baseValidWish(),
      itemTypes: ['mam-ngu-qua-bac', 'ong-ba-quay-quan'],
    });
    expect(twoItems.success).toBe(false);

    const dupTree = createWishSchema.safeParse({
      ...baseValidWish(),
      itemTypes: ['bao-li-xi', 'bao-li-xi'],
    });
    expect(dupTree.success).toBe(false);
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

describe('mongoose.sanitizeFilter with mongoose.trusted', () => {
  it('preserves trusted server operators while neutralizing untrusted user operators', () => {
    mongoose.set('sanitizeFilter', true);
    const now = new Date('2026-12-25T06:00:00.000Z');

    const trustedFilter = mongoose.sanitizeFilter({
      key: 'create-house:abc',
      expiresAt: mongoose.trusted({ $gt: now }),
    });
    expect(trustedFilter.expiresAt).toMatchObject({ $gt: now });
    expect('$eq' in (trustedFilter.expiresAt as object)).toBe(false);

    const legacyLookupFilter = mongoose.sanitizeFilter({
      ownerCodeLookup: null,
      ownerCodeHash: mongoose.trusted({ $type: 'string' }),
    });
    expect(legacyLookupFilter.ownerCodeLookup).toBeNull();
    expect(legacyLookupFilter.ownerCodeHash).toMatchObject({ $type: 'string' });
    expect('$eq' in (legacyLookupFilter.ownerCodeHash as object)).toBe(false);

    const untrustedFilter = mongoose.sanitizeFilter({
      slug: { $ne: 'admin' },
    });
    expect(untrustedFilter.slug).toEqual({ $eq: { $ne: 'admin' } });
  });
});

describe('house Giao thừa lock enforcement', () => {
  it('forces lockUntilGiaoThua to true in createHouseSchema and rejects disabling it in updateHouseSchema', () => {
    const omitted = createHouseSchema.safeParse({
      ownerName: 'Lan',
      theme: 'bac',
    });
    expect(omitted.success).toBe(true);
    if (omitted.success) {
      expect(omitted.data.lockUntilGiaoThua).toBe(true);
    }

    const attemptedFalse = createHouseSchema.safeParse({
      ownerName: 'Lan',
      theme: 'bac',
      lockUntilGiaoThua: false,
    });
    expect(attemptedFalse.success).toBe(true);
    if (attemptedFalse.success) {
      expect(attemptedFalse.data.lockUntilGiaoThua).toBe(true);
    }

    const patchDisable = updateHouseSchema.safeParse({
      lockUntilGiaoThua: false,
    });
    expect(patchDisable.success).toBe(false);
  });
});

describe('asymmetric owner code recovery escrow', () => {
  it('seals with public key and opens with matching private key (plain & passphrase PEM)', () => {
    const plainPair = generateRecoveryKeyPair();
    expect(isEncryptedPrivateKeyPem(plainPair.privateKeyPem)).toBe(false);
    expect(deriveRecoveryPublicKey(plainPair.privateKeyPem)).toBe(
      plainPair.publicKey
    );
    expect(getRecoveryPublicKeyFingerprint(plainPair.publicKey)).toBe(
      plainPair.fingerprint
    );

    const code = generateOwnerCode();
    const slug = 'nhaTest001';
    const sealedA = sealOwnerCodeForRecovery(
      code.toLowerCase().replace(/-/g, ' '),
      slug,
      plainPair.publicKey
    );
    const sealedB = sealOwnerCodeForRecovery(code, slug, plainPair.publicKey);

    expect(sealedA.startsWith('v1.')).toBe(true);
    expect(sealedA).not.toBe(sealedB);
    expect(openOwnerCodeRecovery(sealedA, slug, plainPair.privateKeyPem)).toBe(
      formatOwnerCode(code)
    );
    expect(openOwnerCodeRecovery(sealedB, slug, plainPair.privateKeyPem)).toBe(
      code
    );

    const passphrase = 'tet-admin-secret-passphrase';
    const encPair = generateRecoveryKeyPair({ passphrase });
    expect(encPair.encrypted).toBe(true);
    expect(isEncryptedPrivateKeyPem(encPair.privateKeyPem)).toBe(true);
    expect(deriveRecoveryPublicKey(encPair.privateKeyPem, passphrase)).toBe(
      encPair.publicKey
    );

    const sealedEnc = sealOwnerCodeForRecovery(code, slug, encPair.publicKey);
    expect(
      openOwnerCodeRecovery(sealedEnc, slug, encPair.privateKeyPem, passphrase)
    ).toBe(code);
    expect(() =>
      openOwnerCodeRecovery(sealedEnc, slug, encPair.privateKeyPem, 'wrong-pass')
    ).toThrow();
  });

  it('accepts PEM, escaped-newline PEM, standard base64, and raw 32-byte public keys while rejecting private keys', () => {
    const pair = generateRecoveryKeyPair();
    const pubKeyObj = parseRecoveryPublicKey(pair.publicKey);
    const pem = pubKeyObj.export({ type: 'spki', format: 'pem' }).toString();
    const escapedPem = pem.replace(/\n/g, '\\n');
    const spkiDer = pubKeyObj.export({ type: 'spki', format: 'der' });
    const stdB64 = Buffer.from(spkiDer).toString('base64');
    const raw32B64Url = Buffer.from(spkiDer).subarray(12).toString('base64url');

    for (const candidate of [pair.publicKey, pem, escapedPem, stdB64, raw32B64Url]) {
      expect(exportRecoveryPublicKey(candidate)).toBe(pair.publicKey);
    }

    expect(() => parseRecoveryPublicKey(pair.privateKeyPem)).toThrow();
    expect(() => parseRecoveryPublicKey('not-a-valid-key')).toThrow();
    const rsaPair = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    expect(() => parseRecoveryPublicKey(rsaPair.publicKey)).toThrow();
  });

  it('rejects wrong slug AAD, wrong private key, and tampered ciphertext segments', () => {
    const pairA = generateRecoveryKeyPair();
    const pairB = generateRecoveryKeyPair();
    const code = generateOwnerCode();
    const sealed = sealOwnerCodeForRecovery(code, 'houseAlpha1', pairA.publicKey);

    // Cross-house swap attack (wrong slug AAD) must fail
    expect(() =>
      openOwnerCodeRecovery(sealed, 'houseBeta02', pairA.privateKeyPem)
    ).toThrow();

    // Wrong private key must fail
    expect(() =>
      openOwnerCodeRecovery(sealed, 'houseAlpha1', pairB.privateKeyPem)
    ).toThrow();

    // Flipping a byte in each cryptographic segment (ephemPub, iv, authTag, ciphertext) must fail
    const parts = sealed.split('.');
    for (let idx = 1; idx < parts.length; idx += 1) {
      const tamperedParts = [...parts];
      const buf = Buffer.from(tamperedParts[idx], 'base64url');
      buf[0] ^= 0xff;
      tamperedParts[idx] = buf.toString('base64url');
      expect(() =>
        openOwnerCodeRecovery(
          tamperedParts.join('.'),
          'houseAlpha1',
          pairA.privateKeyPem
        )
      ).toThrow();
    }
  });

  it('sealOwnerCodeIfConfigured returns null when unset or invalid and seals when valid', () => {
    const prev = process.env.OWNER_RECOVERY_PUBLIC_KEY;
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      delete process.env.OWNER_RECOVERY_PUBLIC_KEY;
      expect(sealOwnerCodeIfConfigured('TET-ABCD-EFGH-2345', 'slug0001')).toBeNull();

      process.env.OWNER_RECOVERY_PUBLIC_KEY = 'malformed-key';
      expect(sealOwnerCodeIfConfigured('TET-ABCD-EFGH-2345', 'slug0001')).toBeNull();
      expect(errorSpy).toHaveBeenCalledTimes(1);

      const pair = generateRecoveryKeyPair();
      process.env.OWNER_RECOVERY_PUBLIC_KEY = pair.publicKey;
      const sealed = sealOwnerCodeIfConfigured('TET-ABCD-EFGH-2345', 'slug0001');
      expect(sealed).not.toBeNull();
      expect(
        openOwnerCodeRecovery(sealed!, 'slug0001', pair.privateKeyPem)
      ).toBe('TET-ABCD-EFGH-2345');
    } finally {
      errorSpy.mockRestore();
      if (prev === undefined) {
        delete process.env.OWNER_RECOVERY_PUBLIC_KEY;
      } else {
        process.env.OWNER_RECOVERY_PUBLIC_KEY = prev;
      }
    }
  });

  it('supports per-slug ownerCodeVersion in owner session cookies with legacy backwards compatibility', async () => {
    const legacyToken = await signOwnerSlugsToken(['nha-cu', 'nha-moi']);
    const legacySession = await verifyOwnerSessionToken(legacyToken);
    expect(legacySession).toEqual({
      slugs: ['nha-cu', 'nha-moi'],
      versions: {},
    });

    const versionedToken = await signOwnerSlugsToken(['nha-cu', 'nha-moi'], {
      'nha-cu': 1,
      'nha-moi': 3,
      'nha-khac': 5,
    });
    const versionedSession = await verifyOwnerSessionToken(versionedToken);
    expect(versionedSession).toEqual({
      slugs: ['nha-cu', 'nha-moi'],
      versions: { 'nha-moi': 3 },
    });

    const tampered = `${versionedToken.slice(0, -1)}${versionedToken.endsWith('a') ? 'b' : 'a'}`;
    expect(await verifyOwnerSessionToken(tampered)).toEqual({
      slugs: [],
      versions: {},
    });
  });
});

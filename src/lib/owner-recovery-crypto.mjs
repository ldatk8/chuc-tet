import crypto from 'node:crypto';

export const OWNER_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const OWNER_CODE_RANDOM_LENGTH = 12;
export const RECOVERY_ENVELOPE_VERSION = 'v1';

const SCRYPT_SALT_BYTES = 16;
const SCRYPT_KEY_BYTES = 64;
const HEX_REGEX = /^[0-9a-f]+$/i;
const BASE64URL_REGEX = /^[A-Za-z0-9_-]+$/;
const STANDARD_OWNER_CODE_REGEX = /^TET[A-Z0-9]{12}$/;

// Fixed ASN.1 DER SubjectPublicKeyInfo prefix for raw 32-byte X25519 public keys.
const X25519_SPKI_PREFIX = Buffer.from('302a300506032b656e032100', 'hex');
const X25519_RAW_KEY_BYTES = 32;
const X25519_SPKI_DER_BYTES = X25519_SPKI_PREFIX.length + X25519_RAW_KEY_BYTES; // 44
const AES_256_KEY_BYTES = 32;
const GCM_IV_BYTES = 12;
const GCM_AUTH_TAG_BYTES = 16;
const MAX_CIPHERTEXT_BYTES = 256;
const HKDF_INFO = Buffer.from('chuc-tet:owner-code-recovery:v1', 'utf8');

function normalizeKeyInputText(raw) {
  return raw.trim().replace(/^["']|["']$/g, '').replace(/\\n/g, '\n').trim();
}

function decodeBase64Flexible(encoded) {
  const compact = encoded.replace(/\s+/g, '');
  if (!compact || !/^[A-Za-z0-9+/_-]+={0,2}$/.test(compact)) {
    throw new Error('Invalid base64/base64url key encoding.');
  }
  const normalized = compact.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLength), 'base64');
}

function isAllZeroBuffer(buf) {
  let acc = 0;
  for (let i = 0; i < buf.length; i += 1) {
    acc |= buf[i];
  }
  return acc === 0;
}

function extractX25519RawPublicKey(publicKeyObject) {
  const spkiDer = publicKeyObject.export({ type: 'spki', format: 'der' });
  if (
    !Buffer.isBuffer(spkiDer) ||
    spkiDer.length !== X25519_SPKI_DER_BYTES ||
    !spkiDer.subarray(0, X25519_SPKI_PREFIX.length).equals(X25519_SPKI_PREFIX)
  ) {
    throw new Error('Expected a valid X25519 SPKI public key.');
  }
  return Buffer.from(spkiDer.subarray(X25519_SPKI_PREFIX.length));
}

function buildRecoveryAad(slug) {
  return Buffer.from(`chuc-tet:owner-code-recovery:${RECOVERY_ENVELOPE_VERSION}:${slug}`, 'utf8');
}

export function generateOwnerCode() {
  const bytes = crypto.randomBytes(OWNER_CODE_RANDOM_LENGTH);
  let raw = '';

  for (let i = 0; i < bytes.length; i += 1) {
    // 256 is an exact multiple of 32 (alphabet length), avoiding modulo bias.
    raw += OWNER_CODE_ALPHABET[bytes[i] % OWNER_CODE_ALPHABET.length];
  }

  return `TET-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

export function normalizeOwnerCode(code) {
  return String(code).trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function formatOwnerCode(code) {
  const normalized = normalizeOwnerCode(code);
  if (STANDARD_OWNER_CODE_REGEX.test(normalized)) {
    return `TET-${normalized.slice(3, 7)}-${normalized.slice(7, 11)}-${normalized.slice(11, 15)}`;
  }
  return normalized;
}

export function computeOwnerCodeLookupWithSecret(code, secret) {
  const normalized = normalizeOwnerCode(code);
  if (!normalized || !secret) {
    return '';
  }
  return crypto
    .createHmac('sha256', secret)
    .update(`owner-code-lookup:v1:${normalized}`)
    .digest('hex');
}

export function hashOwnerCode(code) {
  const normalized = normalizeOwnerCode(code);
  const salt = crypto.randomBytes(SCRYPT_SALT_BYTES);
  const derived = crypto.scryptSync(normalized, salt, SCRYPT_KEY_BYTES);
  return `${salt.toString('hex')}:${derived.toString('hex')}`;
}

export function verifyOwnerCode(code, storedHash) {
  try {
    const normalized = normalizeOwnerCode(code);
    if (!normalized || typeof storedHash !== 'string') {
      return false;
    }

    const parts = storedHash.split(':');
    if (parts.length !== 2) {
      return false;
    }

    const [saltHex, expectedHashHex] = parts;
    if (
      !saltHex ||
      !expectedHashHex ||
      saltHex.length !== SCRYPT_SALT_BYTES * 2 ||
      expectedHashHex.length !== SCRYPT_KEY_BYTES * 2 ||
      !HEX_REGEX.test(saltHex) ||
      !HEX_REGEX.test(expectedHashHex)
    ) {
      return false;
    }

    const salt = Buffer.from(saltHex, 'hex');
    const expectedHash = Buffer.from(expectedHashHex, 'hex');
    const derivedHash = crypto.scryptSync(normalized, salt, expectedHash.length);

    if (derivedHash.length !== expectedHash.length) {
      return false;
    }

    return crypto.timingSafeEqual(derivedHash, expectedHash);
  } catch {
    return false;
  }
}

export function isEncryptedPrivateKeyPem(pemText) {
  if (typeof pemText !== 'string') {
    return false;
  }
  const normalized = normalizeKeyInputText(pemText);
  return (
    normalized.includes('-----BEGIN ENCRYPTED PRIVATE KEY-----') ||
    normalized.includes('Proc-Type: 4,ENCRYPTED')
  );
}

export function parseRecoveryPublicKey(input) {
  let keyObj;

  if (input instanceof crypto.KeyObject) {
    keyObj = input;
  } else if (typeof input === 'string') {
    const normalized = normalizeKeyInputText(input);
    if (!normalized) {
      throw new Error('Recovery public key is empty.');
    }

    if (normalized.includes('PRIVATE KEY')) {
      throw new Error(
        'Refusing to accept a PRIVATE key where OWNER_RECOVERY_PUBLIC_KEY is expected.'
      );
    }

    if (normalized.startsWith('-----BEGIN')) {
      keyObj = crypto.createPublicKey({ key: normalized, format: 'pem' });
    } else {
      const decoded = decodeBase64Flexible(normalized);
      if (decoded.length === X25519_RAW_KEY_BYTES) {
        keyObj = crypto.createPublicKey({
          key: Buffer.concat([X25519_SPKI_PREFIX, decoded]),
          format: 'der',
          type: 'spki',
        });
      } else if (decoded.length === X25519_SPKI_DER_BYTES) {
        keyObj = crypto.createPublicKey({
          key: decoded,
          format: 'der',
          type: 'spki',
        });
      } else {
        throw new Error(
          'Invalid recovery public key length. Expected X25519 SPKI base64url/PEM.'
        );
      }
    }
  } else {
    throw new Error('Recovery public key must be a string or KeyObject.');
  }

  if (keyObj.type !== 'public' || keyObj.asymmetricKeyType !== 'x25519') {
    throw new Error('Recovery public key must be an X25519 public key.');
  }

  // Validate SPKI structure eagerly.
  extractX25519RawPublicKey(keyObj);
  return keyObj;
}

export function parseRecoveryPrivateKey(input, passphrase) {
  let keyObj;

  if (input instanceof crypto.KeyObject) {
    keyObj = input;
  } else if (typeof input === 'string') {
    const normalized = normalizeKeyInputText(input);
    if (!normalized) {
      throw new Error('Recovery private key is empty.');
    }

    if (normalized.startsWith('-----BEGIN')) {
      keyObj = crypto.createPrivateKey({
        key: normalized,
        format: 'pem',
        ...(passphrase !== undefined && passphrase !== '' ? { passphrase } : {}),
      });
    } else {
      const decoded = decodeBase64Flexible(normalized);
      keyObj = crypto.createPrivateKey({
        key: decoded,
        format: 'der',
        type: 'pkcs8',
      });
    }
  } else {
    throw new Error('Recovery private key must be a string or KeyObject.');
  }

  if (keyObj.type !== 'private' || keyObj.asymmetricKeyType !== 'x25519') {
    throw new Error('Recovery private key must be an X25519 private key.');
  }

  return keyObj;
}

export function exportRecoveryPublicKey(publicKeyInput) {
  const keyObj = parseRecoveryPublicKey(publicKeyInput);
  const spkiDer = keyObj.export({ type: 'spki', format: 'der' });
  return Buffer.from(spkiDer).toString('base64url');
}

export function deriveRecoveryPublicKey(privateKeyInput, passphrase) {
  const privateKey = parseRecoveryPrivateKey(privateKeyInput, passphrase);
  const publicKey = crypto.createPublicKey(privateKey);
  return exportRecoveryPublicKey(publicKey);
}

export function getRecoveryPublicKeyFingerprint(publicKeyInput) {
  const keyObj = parseRecoveryPublicKey(publicKeyInput);
  const rawPub = extractX25519RawPublicKey(keyObj);
  return crypto.createHash('sha256').update(rawPub).digest('hex').slice(0, 16);
}

export function generateRecoveryKeyPair(options = {}) {
  const passphrase =
    typeof options.passphrase === 'string' && options.passphrase.length > 0
      ? options.passphrase
      : undefined;

  const privateKeyEncoding = passphrase
    ? {
        type: 'pkcs8',
        format: 'pem',
        cipher: 'aes-256-cbc',
        passphrase,
      }
    : {
        type: 'pkcs8',
        format: 'pem',
      };

  const { publicKey, privateKey } = crypto.generateKeyPairSync('x25519', {
    publicKeyEncoding: { type: 'spki', format: 'der' },
    privateKeyEncoding,
  });

  const publicKeyString = Buffer.from(publicKey).toString('base64url');
  const fingerprint = getRecoveryPublicKeyFingerprint(publicKeyString);

  return {
    publicKey: publicKeyString,
    privateKeyPem: String(privateKey),
    fingerprint,
    encrypted: Boolean(passphrase),
  };
}

export function sealOwnerCodeForRecovery(ownerCode, slug, publicKeyInput) {
  const trimmedSlug = typeof slug === 'string' ? slug.trim() : '';
  if (!trimmedSlug) {
    throw new Error('House slug is required to seal owner recovery code.');
  }

  const formattedCode = formatOwnerCode(ownerCode);
  if (!formattedCode) {
    throw new Error('Owner code cannot be empty.');
  }

  const recipientPub = parseRecoveryPublicKey(publicKeyInput);
  const recipientRawPub = extractX25519RawPublicKey(recipientPub);

  const ephemeral = crypto.generateKeyPairSync('x25519');
  const ephemeralRawPub = extractX25519RawPublicKey(ephemeral.publicKey);

  const sharedSecret = crypto.diffieHellman({
    privateKey: ephemeral.privateKey,
    publicKey: recipientPub,
  });

  let aesKey;
  try {
    if (sharedSecret.length !== X25519_RAW_KEY_BYTES || isAllZeroBuffer(sharedSecret)) {
      throw new Error('Derived invalid X25519 shared secret.');
    }

    const salt = Buffer.concat([ephemeralRawPub, recipientRawPub]);
    aesKey = Buffer.from(
      crypto.hkdfSync('sha256', sharedSecret, salt, HKDF_INFO, AES_256_KEY_BYTES)
    );

    const iv = crypto.randomBytes(GCM_IV_BYTES);
    const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv);
    cipher.setAAD(buildRecoveryAad(trimmedSlug));

    const ciphertext = Buffer.concat([
      cipher.update(Buffer.from(formattedCode, 'utf8')),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();

    return [
      RECOVERY_ENVELOPE_VERSION,
      ephemeralRawPub.toString('base64url'),
      iv.toString('base64url'),
      authTag.toString('base64url'),
      ciphertext.toString('base64url'),
    ].join('.');
  } finally {
    sharedSecret.fill(0);
    if (aesKey) {
      aesKey.fill(0);
    }
  }
}

export function openOwnerCodeRecovery(
  sealedPayload,
  slug,
  privateKeyInput,
  passphrase
) {
  const trimmedSlug = typeof slug === 'string' ? slug.trim() : '';
  if (!trimmedSlug) {
    throw new Error('House slug is required to decrypt owner recovery code.');
  }

  if (typeof sealedPayload !== 'string' || !sealedPayload.trim()) {
    throw new Error('Sealed recovery payload is empty.');
  }

  const parts = sealedPayload.trim().split('.');
  if (parts.length !== 5 || parts[0] !== RECOVERY_ENVELOPE_VERSION) {
    throw new Error('Unsupported or malformed recovery payload format.');
  }

  const [, ephemB64, ivB64, tagB64, ctB64] = parts;
  if (
    !BASE64URL_REGEX.test(ephemB64) ||
    !BASE64URL_REGEX.test(ivB64) ||
    !BASE64URL_REGEX.test(tagB64) ||
    !BASE64URL_REGEX.test(ctB64)
  ) {
    throw new Error('Malformed base64url segment in recovery payload.');
  }

  const ephemeralRawPub = Buffer.from(ephemB64, 'base64url');
  const iv = Buffer.from(ivB64, 'base64url');
  const authTag = Buffer.from(tagB64, 'base64url');
  const ciphertext = Buffer.from(ctB64, 'base64url');

  if (
    ephemeralRawPub.length !== X25519_RAW_KEY_BYTES ||
    iv.length !== GCM_IV_BYTES ||
    authTag.length !== GCM_AUTH_TAG_BYTES ||
    ciphertext.length === 0 ||
    ciphertext.length > MAX_CIPHERTEXT_BYTES
  ) {
    throw new Error('Invalid cryptographic field lengths in recovery payload.');
  }

  const privateKey = parseRecoveryPrivateKey(privateKeyInput, passphrase);
  const recipientPub = crypto.createPublicKey(privateKey);
  const recipientRawPub = extractX25519RawPublicKey(recipientPub);

  const ephemeralPub = crypto.createPublicKey({
    key: Buffer.concat([X25519_SPKI_PREFIX, ephemeralRawPub]),
    format: 'der',
    type: 'spki',
  });

  const sharedSecret = crypto.diffieHellman({
    privateKey,
    publicKey: ephemeralPub,
  });

  let aesKey;
  try {
    if (sharedSecret.length !== X25519_RAW_KEY_BYTES || isAllZeroBuffer(sharedSecret)) {
      throw new Error('Derived invalid X25519 shared secret.');
    }

    const salt = Buffer.concat([ephemeralRawPub, recipientRawPub]);
    aesKey = Buffer.from(
      crypto.hkdfSync('sha256', sharedSecret, salt, HKDF_INFO, AES_256_KEY_BYTES)
    );

    const decipher = crypto.createDecipheriv('aes-256-gcm', aesKey, iv);
    decipher.setAAD(buildRecoveryAad(trimmedSlug));
    decipher.setAuthTag(authTag);

    const plaintext = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString('utf8');

    const formatted = formatOwnerCode(plaintext);
    if (!formatted) {
      throw new Error('Decrypted recovery payload did not contain a valid owner code.');
    }

    return formatted;
  } finally {
    sharedSecret.fill(0);
    if (aesKey) {
      aesKey.fill(0);
    }
  }
}

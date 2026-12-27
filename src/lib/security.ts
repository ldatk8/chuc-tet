import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';
import {
  MAX_OWNED_SLUGS_IN_COOKIE,
  OWNER_COOKIE_MAX_AGE_SEC,
  OWNER_COOKIE_NAME,
} from '@/lib/constants';

const DEFAULT_FALLBACK_SECRET = 'dev-insecure-fallback-secret-change-me';
const OWNER_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const OWNER_CODE_RANDOM_LENGTH = 12;
const SCRYPT_SALT_BYTES = 16;
const SCRYPT_KEY_BYTES = 64;

const HEX_REGEX = /^[0-9a-f]+$/i;
const ZERO_WIDTH_REGEX = /[\u200B-\u200D\uFEFF]/g;
const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const SCRIPT_OR_STYLE_BLOCK_REGEX =
  /<(?:script|style)\b[^>]*>[\s\S]*?<\/(?:script|style)>/gi;
const HTML_TAG_REGEX = /<[^>]*>/g;
const URL_SCHEME_REGEX = /(?:https?|hxxps?|ftp|javascript|data|vbscript)\s*:/i;
const WWW_REGEX = /\bwww\.[a-z0-9-]+/i;
const BLOCKED_DOMAIN_REGEX =
  /\b[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:com|vn|net|org|xyz|info|io|me|ly|gg|app|dev|shop|online|site|club|link|click|vip|top|cc|co|edu|gov|tv|ai)(?=$|[^a-z0-9\p{L}])/iu;

function getAuthSecret(): string {
  return process.env.AUTH_SECRET || DEFAULT_FALLBACK_SECRET;
}

function getJwtSecretKey(): Uint8Array {
  return new TextEncoder().encode(getAuthSecret());
}

function dedupeRecentSlugs(slugs: string[]): string[] {
  const seen = new Set<string>();
  const reversed: string[] = [];

  for (let i = slugs.length - 1; i >= 0; i -= 1) {
    const slug = slugs[i];
    if (typeof slug !== 'string') {
      continue;
    }
    const trimmed = slug.trim();
    if (!trimmed || seen.has(trimmed)) {
      continue;
    }
    seen.add(trimmed);
    reversed.push(trimmed);
    if (reversed.length >= MAX_OWNED_SLUGS_IN_COOKIE) {
      break;
    }
  }

  return reversed.reverse();
}

export function generateOwnerCode(): string {
  const bytes = crypto.randomBytes(OWNER_CODE_RANDOM_LENGTH);
  let raw = '';

  for (let i = 0; i < bytes.length; i += 1) {
    // 256 is an exact multiple of 32 (alphabet length), avoiding modulo bias.
    raw += OWNER_CODE_ALPHABET[bytes[i] % OWNER_CODE_ALPHABET.length];
  }

  return `TET-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

export function normalizeOwnerCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function computeOwnerCodeLookup(code: string): string {
  const normalized = normalizeOwnerCode(code);
  if (!normalized) {
    return '';
  }
  return crypto
    .createHmac('sha256', getAuthSecret())
    .update(`owner-code-lookup:v1:${normalized}`)
    .digest('hex');
}

export function hashOwnerCode(code: string): string {
  const normalized = normalizeOwnerCode(code);
  const salt = crypto.randomBytes(SCRYPT_SALT_BYTES);
  const derived = crypto.scryptSync(normalized, salt, SCRYPT_KEY_BYTES);
  return `${salt.toString('hex')}:${derived.toString('hex')}`;
}

export function verifyOwnerCode(code: string, storedHash: string): boolean {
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

export async function signOwnerSlugsToken(slugs: string[]): Promise<string> {
  const uniqueSlugs = dedupeRecentSlugs(slugs);
  return new SignJWT({ slugs: uniqueSlugs })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('90d')
    .sign(getJwtSecretKey());
}

export async function verifyOwnerSlugsToken(token: string): Promise<string[]> {
  if (!token || typeof token !== 'string') {
    return [];
  }

  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey(), {
      algorithms: ['HS256'],
    });

    const rawSlugs = payload.slugs;
    if (!Array.isArray(rawSlugs)) {
      return [];
    }

    const validSlugs = rawSlugs.filter(
      (item): item is string => typeof item === 'string' && item.trim().length > 0
    );

    return dedupeRecentSlugs(validSlugs);
  } catch {
    return [];
  }
}

export async function getOwnedSlugsFromCookie(): Promise<string[]> {
  const cookieStore = await cookies();
  const value = cookieStore.get(OWNER_COOKIE_NAME)?.value;
  if (!value) {
    return [];
  }
  return verifyOwnerSlugsToken(value);
}

export async function grantOwnerCookieForSlug(slug: string): Promise<void> {
  const trimmedSlug = slug.trim();
  if (!trimmedSlug) {
    return;
  }

  const cookieStore = await cookies();
  const currentValue = cookieStore.get(OWNER_COOKIE_NAME)?.value;
  const existingSlugs = currentValue
    ? await verifyOwnerSlugsToken(currentValue)
    : [];

  const updatedSlugs = dedupeRecentSlugs([...existingSlugs, trimmedSlug]);
  const token = await signOwnerSlugsToken(updatedSlugs);

  cookieStore.set(OWNER_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: OWNER_COOKIE_MAX_AGE_SEC,
  });
}

export async function revokeOwnerCookieForSlug(slug: string): Promise<void> {
  const trimmedSlug = slug.trim();
  if (!trimmedSlug) {
    return;
  }

  const cookieStore = await cookies();
  const currentValue = cookieStore.get(OWNER_COOKIE_NAME)?.value;
  if (!currentValue) {
    return;
  }

  const existingSlugs = await verifyOwnerSlugsToken(currentValue);
  const remainingSlugs = existingSlugs.filter((item) => item !== trimmedSlug);

  if (remainingSlugs.length === 0) {
    cookieStore.delete(OWNER_COOKIE_NAME);
    return;
  }

  const token = await signOwnerSlugsToken(remainingSlugs);
  cookieStore.set(OWNER_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: OWNER_COOKIE_MAX_AGE_SEC,
  });
}

export function verifyCsrfOrigin(req: Request): boolean {
  const originHeader = req.headers.get('origin');
  if (!originHeader) {
    const secFetchSite = req.headers.get('sec-fetch-site');
    return secFetchSite !== 'cross-site';
  }

  let originUrl: URL;
  try {
    originUrl = new URL(originHeader);
  } catch {
    return false;
  }

  if (originUrl.protocol !== 'http:' && originUrl.protocol !== 'https:') {
    return false;
  }

  const originHost = originUrl.host.toLowerCase();
  const allowedHosts = new Set<string>();

  const hostHeader = req.headers.get('host')?.trim().toLowerCase();
  if (hostHeader) {
    allowedHosts.add(hostHeader);
  }

  const forwardedHost = req.headers
    .get('x-forwarded-host')
    ?.split(',')[0]
    ?.trim()
    .toLowerCase();
  if (forwardedHost) {
    allowedHosts.add(forwardedHost);
  }

  const appUrlEnv = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (appUrlEnv) {
    try {
      allowedHosts.add(new URL(appUrlEnv).host.toLowerCase());
    } catch {
      // Ignore malformed env value when computing allowlist.
    }
  }

  return allowedHosts.has(originHost);
}

export function sanitizePlainText(input: string): string {
  return input
    .replace(/\r\n?/g, '\n')
    .replace(CONTROL_CHARS_REGEX, '')
    .replace(SCRIPT_OR_STYLE_BLOCK_REGEX, '')
    .replace(HTML_TAG_REGEX, '')
    .trim();
}

export function containsBlockedUrl(input: string): boolean {
  const cleaned = input.replace(ZERO_WIDTH_REGEX, '');
  if (
    URL_SCHEME_REGEX.test(cleaned) ||
    WWW_REGEX.test(cleaned) ||
    BLOCKED_DOMAIN_REGEX.test(cleaned)
  ) {
    return true;
  }
  return false;
}

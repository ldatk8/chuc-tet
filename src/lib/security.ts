import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';
import {
  MAX_OWNED_SLUGS_IN_COOKIE,
  OWNER_COOKIE_MAX_AGE_SEC,
  OWNER_COOKIE_NAME,
} from '@/lib/constants';
import {
  computeOwnerCodeLookupWithSecret,
  formatOwnerCode,
  generateOwnerCode,
  hashOwnerCode,
  normalizeOwnerCode,
  sealOwnerCodeForRecovery,
  verifyOwnerCode,
} from '@/lib/owner-recovery-crypto.mjs';

export {
  formatOwnerCode,
  generateOwnerCode,
  hashOwnerCode,
  normalizeOwnerCode,
  verifyOwnerCode,
};

export interface OwnerCookieSession {
  slugs: string[];
  versions: Record<string, number>;
}

const DEFAULT_FALLBACK_SECRET = 'dev-insecure-fallback-secret-change-me';

const ZERO_WIDTH_REGEX = /[\u200B-\u200D\uFEFF]/g;
const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const SCRIPT_OR_STYLE_BLOCK_REGEX =
  /<(?:script|style)\b[^>]*>[\s\S]*?<\/(?:script|style)>/gi;
const HTML_TAG_REGEX = /<[^>]*>/g;
const URL_SCHEME_REGEX = /(?:https?|hxxps?|ftp|javascript|data|vbscript)\s*:/i;
const WWW_REGEX = /\bwww\.[a-z0-9-]+/i;
const BLOCKED_DOMAIN_REGEX =
  /\b[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:com|vn|net|org|xyz|info|io|me|ly|gg|app|dev|shop|online|site|club|link|click|vip|top|cc|co|edu|gov|tv|ai)(?=$|[^a-z0-9\p{L}])/iu;

let lastWarnedInvalidRecoveryKey: string | null = null;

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

function normalizeSlugVersions(
  slugs: readonly string[],
  rawVersions?: Record<string, unknown> | null
): Record<string, number> {
  if (!rawVersions || typeof rawVersions !== 'object') {
    return {};
  }

  const allowed = new Set(slugs);
  const cleaned: Record<string, number> = {};

  for (const [slug, value] of Object.entries(rawVersions)) {
    if (
      allowed.has(slug) &&
      typeof value === 'number' &&
      Number.isInteger(value) &&
      value >= 2
    ) {
      cleaned[slug] = value;
    }
  }

  return cleaned;
}

export function computeOwnerCodeLookup(code: string): string {
  return computeOwnerCodeLookupWithSecret(code, getAuthSecret());
}

/**
 * Encrypts the owner secret code using ONLY the admin's asymmetric X25519
 * public key (`OWNER_RECOVERY_PUBLIC_KEY`), bound to the house `slug` via AAD.
 *
 * The web server never holds the private key and cannot decrypt this value.
 * Returns `null` when recovery escrow is not configured.
 */
export function sealOwnerCodeIfConfigured(
  ownerCode: string,
  slug: string
): string | null {
  const publicKey = process.env.OWNER_RECOVERY_PUBLIC_KEY?.trim();
  if (!publicKey) {
    return null;
  }

  try {
    return sealOwnerCodeForRecovery(ownerCode, slug, publicKey);
  } catch (error) {
    if (lastWarnedInvalidRecoveryKey !== publicKey) {
      lastWarnedInvalidRecoveryKey = publicKey;
      console.error(
        '[security] Invalid OWNER_RECOVERY_PUBLIC_KEY; skipping recovery escrow:',
        error instanceof Error ? error.message : error
      );
    }
    return null;
  }
}

export async function signOwnerSlugsToken(
  slugs: string[],
  versions?: Record<string, number>
): Promise<string> {
  const uniqueSlugs = dedupeRecentSlugs(slugs);
  const normalizedVersions = normalizeSlugVersions(uniqueSlugs, versions);
  const payload =
    Object.keys(normalizedVersions).length > 0
      ? { slugs: uniqueSlugs, v: normalizedVersions }
      : { slugs: uniqueSlugs };

  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('90d')
    .sign(getJwtSecretKey());
}

export async function verifyOwnerSessionToken(
  token: string
): Promise<OwnerCookieSession> {
  if (!token || typeof token !== 'string') {
    return { slugs: [], versions: {} };
  }

  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey(), {
      algorithms: ['HS256'],
    });

    const rawSlugs = payload.slugs;
    if (!Array.isArray(rawSlugs)) {
      return { slugs: [], versions: {} };
    }

    const validSlugs = dedupeRecentSlugs(
      rawSlugs.filter(
        (item): item is string =>
          typeof item === 'string' && item.trim().length > 0
      )
    );

    const rawVersions =
      payload.v && typeof payload.v === 'object' && !Array.isArray(payload.v)
        ? (payload.v as Record<string, unknown>)
        : undefined;

    return {
      slugs: validSlugs,
      versions: normalizeSlugVersions(validSlugs, rawVersions),
    };
  } catch {
    return { slugs: [], versions: {} };
  }
}

export async function verifyOwnerSlugsToken(token: string): Promise<string[]> {
  const session = await verifyOwnerSessionToken(token);
  return session.slugs;
}

export async function getOwnerSessionFromCookie(): Promise<OwnerCookieSession> {
  const cookieStore = await cookies();
  const value = cookieStore.get(OWNER_COOKIE_NAME)?.value;
  if (!value) {
    return { slugs: [], versions: {} };
  }
  return verifyOwnerSessionToken(value);
}

export async function getOwnedSlugsFromCookie(): Promise<string[]> {
  const session = await getOwnerSessionFromCookie();
  return session.slugs;
}

export async function grantOwnerCookieForSlug(
  slug: string,
  ownerCodeVersion = 1
): Promise<void> {
  const trimmedSlug = slug.trim();
  if (!trimmedSlug) {
    return;
  }

  const cookieStore = await cookies();
  const currentValue = cookieStore.get(OWNER_COOKIE_NAME)?.value;
  const existing = currentValue
    ? await verifyOwnerSessionToken(currentValue)
    : { slugs: [], versions: {} };

  const updatedSlugs = dedupeRecentSlugs([...existing.slugs, trimmedSlug]);
  const updatedVersions: Record<string, number> = { ...existing.versions };

  if (Number.isInteger(ownerCodeVersion) && ownerCodeVersion >= 2) {
    updatedVersions[trimmedSlug] = ownerCodeVersion;
  } else {
    delete updatedVersions[trimmedSlug];
  }

  const token = await signOwnerSlugsToken(updatedSlugs, updatedVersions);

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

  const existing = await verifyOwnerSessionToken(currentValue);
  const remainingSlugs = existing.slugs.filter((item) => item !== trimmedSlug);

  if (remainingSlugs.length === 0) {
    cookieStore.delete(OWNER_COOKIE_NAME);
    return;
  }

  const remainingVersions: Record<string, number> = { ...existing.versions };
  delete remainingVersions[trimmedSlug];

  const token = await signOwnerSlugsToken(remainingSlugs, remainingVersions);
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

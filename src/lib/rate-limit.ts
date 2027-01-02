import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { RateLimit } from '@/models/RateLimit';

const DEFAULT_FALLBACK_SECRET = 'dev-insecure-fallback-secret-change-me';

export interface RateLimitOptions {
  req: Request;
  action: string;
  limit: number;
  windowMs: number;
  scope?: string;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

function getRateLimitSecret(): string {
  return process.env.AUTH_SECRET || DEFAULT_FALLBACK_SECRET;
}

function isDuplicateKeyError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  return 'code' in error && (error as { code?: unknown }).code === 11000;
}

export function getClientIp(req: Request): string {
  const forwardedFor = req.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const firstIp = forwardedFor.split(',')[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) {
    return realIp;
  }

  return '127.0.0.1';
}

export function hashIp(ip: string): string {
  return crypto
    .createHmac('sha256', getRateLimitSecret())
    .update(ip)
    .digest('hex');
}

async function incrementOrResetWindow(
  key: string,
  now: Date,
  nextExpiresAt: Date
): Promise<{ count: number; expiresAt: Date }> {
  // 1) Atomically increment if an active (non-expired) window already exists.
  const incremented = await RateLimit.findOneAndUpdate(
    { key, expiresAt: mongoose.trusted({ $gt: now }) },
    { $inc: { count: 1 } },
    { returnDocument: 'after' }
  ).lean();

  if (incremented) {
    return {
      count: incremented.count,
      expiresAt: new Date(incremented.expiresAt),
    };
  }

  // 2) Otherwise reset an expired window or upsert a fresh window doc.
  const resetOrCreated = await RateLimit.findOneAndUpdate(
    {
      key,
      $or: [
        { expiresAt: mongoose.trusted({ $lte: now }) },
        { expiresAt: mongoose.trusted({ $exists: false }) },
      ],
    },
    { $set: { count: 1, expiresAt: nextExpiresAt } },
    { upsert: true, returnDocument: 'after' }
  ).lean();

  if (!resetOrCreated) {
    return {
      count: 1,
      expiresAt: nextExpiresAt,
    };
  }

  return {
    count: resetOrCreated.count,
    expiresAt: new Date(resetOrCreated.expiresAt),
  };
}

export async function enforceRateLimit(
  opts: RateLimitOptions
): Promise<RateLimitResult> {
  await connectDB();

  const ipHash = hashIp(getClientIp(opts.req));
  const key = opts.scope
    ? `${opts.action}:${opts.scope}:${ipHash}`
    : `${opts.action}:${ipHash}`;

  const now = new Date();
  const nextExpiresAt = new Date(now.getTime() + opts.windowMs);

  let record: { count: number; expiresAt: Date };

  try {
    record = await incrementOrResetWindow(key, now, nextExpiresAt);
  } catch (error) {
    if (!isDuplicateKeyError(error)) {
      throw error;
    }
    // Retry once when concurrent upserts race on the unique `key` index.
    record = await incrementOrResetWindow(key, now, nextExpiresAt);
  }

  const allowed = record.count <= opts.limit;
  const remaining = Math.max(0, opts.limit - record.count);
  const retryAfterSec = allowed
    ? 0
    : Math.max(1, Math.ceil((record.expiresAt.getTime() - now.getTime()) / 1000));

  return {
    allowed,
    remaining,
    retryAfterSec,
  };
}

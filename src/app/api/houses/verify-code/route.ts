import mongoose from 'mongoose';
import { NextResponse } from 'next/server';
import { auth, isGoogleAuthConfigured } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { enforceRateLimit } from '@/lib/rate-limit';
import {
  computeOwnerCodeLookup,
  grantOwnerCookieForSlug,
  sealOwnerCodeIfConfigured,
  verifyCsrfOrigin,
  verifyOwnerCode,
} from '@/lib/security';
import { verifyOwnerCodeSchema } from '@/lib/validators';
import { House } from '@/models/House';
import { User } from '@/models/User';

const VERIFY_WINDOW_MS = 15 * 60 * 1000;
const LEGACY_SCAN_LIMIT = 100;

export async function POST(req: Request): Promise<NextResponse> {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json(
      { error: 'Nguồn yêu cầu không hợp lệ.' },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: 'Dữ liệu gửi lên không phải JSON hợp lệ.' },
      { status: 400 }
    );
  }

  const parsed = verifyOwnerCodeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? 'Mã chủ nhà không hợp lệ.',
      },
      { status: 400 }
    );
  }

  try {
    const rate = await enforceRateLimit({
      req,
      action: 'verify-owner-code-global',
      limit: 5,
      windowMs: VERIFY_WINDOW_MS,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error:
            'Bạn đã thử mã quá nhiều lần. Vui lòng chờ 15 phút rồi thử lại.',
        },
        {
          status: 429,
          headers: { 'Retry-After': String(rate.retryAfterSec) },
        }
      );
    }

    await connectDB();

    const lookup = computeOwnerCodeLookup(parsed.data.ownerCode);
    if (!lookup) {
      return NextResponse.json(
        { error: 'Mã chủ nhà không chính xác hoặc không tìm thấy nhà.' },
        { status: 401 }
      );
    }

    const indexedHouse = await House.findOne({ ownerCodeLookup: lookup })
      .select({
        _id: 1,
        slug: 1,
        ownerName: 1,
        ownerGoogleSub: 1,
        ownerCodeHash: 1,
        ownerCodeLookup: 1,
        ownerCodeRecovery: 1,
        ownerCodeVersion: 1,
      })
      .lean();

    let matchedHouse =
      indexedHouse &&
      indexedHouse.ownerCodeHash &&
      verifyOwnerCode(parsed.data.ownerCode, indexedHouse.ownerCodeHash)
        ? indexedHouse
        : null;

    if (!matchedHouse) {
      const legacyCandidates = await House.find({
        ownerCodeLookup: null,
        ownerCodeHash: mongoose.trusted({ $type: 'string' }),
      })
        .select({
          _id: 1,
          slug: 1,
          ownerName: 1,
          ownerGoogleSub: 1,
          ownerCodeHash: 1,
          ownerCodeLookup: 1,
          ownerCodeRecovery: 1,
          ownerCodeVersion: 1,
        })
        .sort({ updatedAt: -1, createdAt: -1 })
        .limit(LEGACY_SCAN_LIMIT)
        .lean();

      for (const candidate of legacyCandidates) {
        if (
          candidate.ownerCodeHash &&
          verifyOwnerCode(parsed.data.ownerCode, candidate.ownerCodeHash)
        ) {
          matchedHouse = candidate;
          break;
        }
      }
    }

    if (!matchedHouse) {
      return NextResponse.json(
        { error: 'Mã chủ nhà không chính xác hoặc không tìm thấy nhà.' },
        { status: 401 }
      );
    }

    const backfill: Record<string, string> = {};
    if (!matchedHouse.ownerCodeLookup) {
      backfill.ownerCodeLookup = lookup;
    }
    if (!matchedHouse.ownerCodeRecovery) {
      const sealedRecovery = sealOwnerCodeIfConfigured(
        parsed.data.ownerCode,
        matchedHouse.slug
      );
      if (sealedRecovery) {
        backfill.ownerCodeRecovery = sealedRecovery;
      }
    }
    if (Object.keys(backfill).length > 0) {
      try {
        await House.findByIdAndUpdate(matchedHouse._id, {
          $set: backfill,
        });
      } catch {
        // Opportunistic lookup/recovery backfill must not block valid code verification.
      }
    }

    await grantOwnerCookieForSlug(
      matchedHouse.slug,
      matchedHouse.ownerCodeVersion ?? 1
    );

    if (!matchedHouse.ownerGoogleSub && isGoogleAuthConfigured()) {
      try {
        const session = await auth();
        const sub = session?.user?.id?.trim();
        const email = session?.user?.email?.trim().toLowerCase();
        const name = session?.user?.name?.trim();
        const image = session?.user?.image?.trim();

        if (sub) {
          await House.findByIdAndUpdate(matchedHouse._id, {
            $set: {
              ownerGoogleSub: sub,
              ...(email ? { ownerEmail: email } : {}),
            },
          });

          if (email) {
            await User.findOneAndUpdate(
              { googleSub: sub },
              {
                $set: {
                  googleSub: sub,
                  email,
                  name: name || matchedHouse.ownerName,
                  ...(image ? { image } : {}),
                },
              },
              { upsert: true, returnDocument: 'after' }
            ).lean();
          }
        }
      } catch {
        // Optional Google account linking should never fail valid code verification.
      }
    }

    return NextResponse.json({
      ok: true,
      isOwner: true,
      slug: matchedHouse.slug,
      ownerName: matchedHouse.ownerName,
    });
  } catch (error) {
    console.error('[POST /api/houses/verify-code]', error);
    return NextResponse.json(
      { error: 'Không thể xác thực mã chủ nhà lúc này.' },
      { status: 500 }
    );
  }
}

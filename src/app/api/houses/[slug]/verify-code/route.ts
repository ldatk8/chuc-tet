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

const SLUG_REGEX = /^[A-Za-z0-9_-]{6,24}$/;
const VERIFY_WINDOW_MS = 15 * 60 * 1000;

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
): Promise<NextResponse> {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json(
      { error: 'Nguồn yêu cầu không hợp lệ.' },
      { status: 403 }
    );
  }

  const { slug } = await context.params;
  if (!SLUG_REGEX.test(slug)) {
    return NextResponse.json(
      { error: 'Đường dẫn nhà không hợp lệ.' },
      { status: 400 }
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
        error: parsed.error.issues[0]?.message ?? 'Mã quản lý không hợp lệ.',
      },
      { status: 400 }
    );
  }

  try {
    const rate = await enforceRateLimit({
      req,
      action: 'verify-owner-code',
      scope: slug,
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

    const house = await House.findOne({ slug })
      .select('+ownerCodeRecovery')
      .lean();
    if (!house) {
      return NextResponse.json(
        { error: 'Không tìm thấy Nhà Tết này.' },
        { status: 404 }
      );
    }

    if (
      !house.ownerCodeHash ||
      !verifyOwnerCode(parsed.data.ownerCode, house.ownerCodeHash)
    ) {
      return NextResponse.json(
        { error: 'Mã quản lý không chính xác.' },
        { status: 401 }
      );
    }

    const backfill: Record<string, string> = {};
    if (!house.ownerCodeLookup) {
      const lookup = computeOwnerCodeLookup(parsed.data.ownerCode);
      if (lookup) {
        backfill.ownerCodeLookup = lookup;
      }
    }
    if (!house.ownerCodeRecovery) {
      const sealedRecovery = sealOwnerCodeIfConfigured(
        parsed.data.ownerCode,
        slug
      );
      if (sealedRecovery) {
        backfill.ownerCodeRecovery = sealedRecovery;
      }
    }
    if (Object.keys(backfill).length > 0) {
      try {
        await House.findByIdAndUpdate(house._id, {
          $set: backfill,
        });
      } catch {
        // Opportunistic lookup/recovery backfill must not block valid code verification.
      }
    }

    await grantOwnerCookieForSlug(slug, house.ownerCodeVersion ?? 1);

    if (!house.ownerGoogleSub && isGoogleAuthConfigured()) {
      try {
        const session = await auth();
        const sub = session?.user?.id?.trim();
        const email = session?.user?.email?.trim().toLowerCase();
        const name = session?.user?.name?.trim();
        const image = session?.user?.image?.trim();

        if (sub) {
          await House.findByIdAndUpdate(house._id, {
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
                  name: name || house.ownerName,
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

    return NextResponse.json({ ok: true, isOwner: true });
  } catch (error) {
    console.error('[POST /api/houses/[slug]/verify-code]', error);
    return NextResponse.json(
      { error: 'Không thể xác thực mã quản lý lúc này.' },
      { status: 500 }
    );
  }
}

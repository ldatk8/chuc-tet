import { after, NextResponse } from 'next/server';
import { checkIsHouseOwnerWithCookie, isGoogleAuthConfigured } from '@/lib/auth';
import { serializeHouseForViewer, serializeWishForViewer } from '@/lib/dal';
import { isLocalRealDemoWishesEnabled, resolveEffectiveUnlockAt } from '@/lib/giao-thua';
import { connectDB } from '@/lib/db';
import {
  getCachedHouseSnapshot,
  invalidateHouseCache,
} from '@/lib/house-cache';
import { enforceRateLimit } from '@/lib/rate-limit';
import { computeTotalPages } from '@/lib/room-slots';
import { getOwnerSessionFromCookie, verifyCsrfOrigin } from '@/lib/security';
import { updateHouseSchema } from '@/lib/validators';
import { House, type IHouse } from '@/models/House';
import { Wish } from '@/models/Wish';

const SLUG_REGEX = /^[A-Za-z0-9_-]{6,24}$/;
const PATCH_WINDOW_MS = 15 * 60 * 1000;

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
): Promise<NextResponse> {
  const { slug } = await context.params;
  if (!SLUG_REGEX.test(slug)) {
    return NextResponse.json(
      { error: 'Đường dẫn nhà không hợp lệ.' },
      { status: 400 }
    );
  }

  try {
    const [snapshot, ownerCookie] = await Promise.all([
      getCachedHouseSnapshot(slug),
      getOwnerSessionFromCookie(),
    ]);
    if (!snapshot) {
      return NextResponse.json(
        { error: 'Không tìm thấy Nhà Tết này.' },
        { status: 404 }
      );
    }

    const { house, wishes } = snapshot;
    const isOwner = await checkIsHouseOwnerWithCookie(
      {
        slug: house.slug,
        ownerGoogleSub: house.ownerGoogleSub,
        ownerCodeVersion: house.ownerCodeVersion,
      },
      ownerCookie
    );

    const totalPages = computeTotalPages(wishes);
    const now = new Date();
    const unlockAt = resolveEffectiveUnlockAt(house.unlockAt, now);

    const houseDto = serializeHouseForViewer({ ...house, unlockAt }, {
      isOwner,
      totalPages,
      googleAuthEnabled: isGoogleAuthConfigured(),
    });

    const wishDtos = wishes.map((wish) =>
      serializeWishForViewer(wish, {
        isOwner,
        lockUntilGiaoThua: true,
        unlockAt,
        now,
      })
    );

    const previewWishes =
      isOwner && isLocalRealDemoWishesEnabled()
        ? wishes.map((wish) =>
            serializeWishForViewer(wish, {
              isOwner: true,
              lockUntilGiaoThua: false,
              unlockAt,
              now,
            })
          )
        : undefined;

    const msUntilUnlock = unlockAt.getTime() - now.getTime();
    const isNearOrDebugUnlock =
      Boolean(process.env.TET_DEBUG_UNLOCK_AT || process.env.TET_DEBUG_UNLOCK) ||
      (msUntilUnlock > -15_000 && msUntilUnlock <= 60_000);

    const cacheControl =
      isOwner || isNearOrDebugUnlock
        ? 'private, no-store'
        : 'public, s-maxage=10, stale-while-revalidate=60';

    return NextResponse.json(
      previewWishes
        ? { house: houseDto, wishes: wishDtos, previewWishes }
        : { house: houseDto, wishes: wishDtos },
      { headers: { 'Cache-Control': cacheControl } }
    );
  } catch (error) {
    console.error('[GET /api/houses/[slug]]', error);
    return NextResponse.json(
      { error: 'Không thể tải dữ liệu Nhà Tết.' },
      { status: 500 }
    );
  }
}

export async function PATCH(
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

  const parsed = updateHouseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? 'Thông tin cập nhật không hợp lệ.',
      },
      { status: 400 }
    );
  }

  try {
    const [rate, house, ownerCookie] = await Promise.all([
      enforceRateLimit({
        req,
        action: 'update-house',
        scope: slug,
        limit: 30,
        windowMs: PATCH_WINDOW_MS,
      }),
      connectDB().then(() => House.findOne({ slug }).lean()),
      getOwnerSessionFromCookie(),
    ]);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.' },
        {
          status: 429,
          headers: { 'Retry-After': String(rate.retryAfterSec) },
        }
      );
    }

    if (!house) {
      return NextResponse.json(
        { error: 'Không tìm thấy Nhà Tết này.' },
        { status: 404 }
      );
    }

    const isOwner = await checkIsHouseOwnerWithCookie(house, ownerCookie);
    if (!isOwner) {
      return NextResponse.json(
        { error: 'Bạn không có quyền chỉnh sửa Nhà Tết này.' },
        { status: 403 }
      );
    }

    const updates: Partial<
      Pick<IHouse, 'title' | 'theme' | 'isAcceptingWishes'>
    > = {};

    if (parsed.data.title !== undefined && parsed.data.title.length > 0) {
      updates.title = parsed.data.title;
    }
    if (parsed.data.theme !== undefined) {
      updates.theme = parsed.data.theme;
    }
    if (parsed.data.isAcceptingWishes !== undefined) {
      updates.isAcceptingWishes = parsed.data.isAcceptingWishes;
    }

    const hasUpdates = Object.keys(updates).length > 0;
    const [updated, wishPages] = await Promise.all([
      hasUpdates
        ? House.findByIdAndUpdate(
            house._id,
            { $set: updates },
            { returnDocument: 'after', runValidators: true }
          ).lean()
        : Promise.resolve(house),
      Wish.find({ houseId: house._id })
        .select({ placements: 1, _id: 0 })
        .lean(),
    ]);

    if (!updated) {
      return NextResponse.json(
        { error: 'Không tìm thấy Nhà Tết này.' },
        { status: 404 }
      );
    }
    const totalPages = computeTotalPages(wishPages);

    if (hasUpdates) {
      invalidateHouseCache(slug);
      after(async () => {
        try {
          await getCachedHouseSnapshot(slug);
        } catch {
          // Best-effort background cache refresh.
        }
      });
    }

    return NextResponse.json({
      house: serializeHouseForViewer({ ...updated, unlockAt: resolveEffectiveUnlockAt(updated.unlockAt) }, {
        isOwner: true,
        totalPages,
        googleAuthEnabled: isGoogleAuthConfigured(),
      }),
    });
  } catch (error) {
    console.error('[PATCH /api/houses/[slug]]', error);
    return NextResponse.json(
      { error: 'Không thể cập nhật cài đặt Nhà Tết.' },
      { status: 500 }
    );
  }
}

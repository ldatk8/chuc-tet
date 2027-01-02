import { after, NextResponse } from 'next/server';
import mongoose, { Types } from 'mongoose';
import { checkIsHouseOwnerWithCookie } from '@/lib/auth';
import { computeCozyLevel } from '@/lib/dal';
import { connectDB } from '@/lib/db';
import { getCachedHouseSnapshot, invalidateHouseCache } from '@/lib/house-cache';
import { enforceRateLimit } from '@/lib/rate-limit';
import { getOwnerSessionFromCookie, verifyCsrfOrigin } from '@/lib/security';
import { House } from '@/models/House';
import { Wish } from '@/models/Wish';

const SLUG_REGEX = /^[A-Za-z0-9_-]{6,24}$/;
const DELETE_WINDOW_MS = 15 * 60 * 1000;

export async function DELETE(
  req: Request,
  context: { params: Promise<{ slug: string; wishId: string }> }
): Promise<NextResponse> {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json(
      { error: 'Nguồn yêu cầu không hợp lệ.' },
      { status: 403 }
    );
  }

  const { slug, wishId } = await context.params;
  if (!SLUG_REGEX.test(slug)) {
    return NextResponse.json(
      { error: 'Đường dẫn nhà không hợp lệ.' },
      { status: 400 }
    );
  }

  if (!Types.ObjectId.isValid(wishId)) {
    return NextResponse.json(
      { error: 'Mã lời chúc không hợp lệ.' },
      { status: 400 }
    );
  }

  try {
    const [rate, house, ownerCookie] = await Promise.all([
      enforceRateLimit({
        req,
        action: 'delete-wish',
        scope: slug,
        limit: 30,
        windowMs: DELETE_WINDOW_MS,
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
        { error: 'Bạn không có quyền xóa lời chúc trong nhà này.' },
        { status: 403 }
      );
    }

    const deleted = await Wish.findOneAndDelete({
      _id: new Types.ObjectId(wishId),
      houseId: house._id,
    }).lean();

    if (!deleted) {
      return NextResponse.json(
        { error: 'Không tìm thấy lời chúc cần xóa.' },
        { status: 404 }
      );
    }

    const decremented = await House.findOneAndUpdate(
      { _id: house._id, wishCount: mongoose.trusted({ $gt: 0 }) },
      { $inc: { wishCount: -1 } },
      { returnDocument: 'after' }
    ).lean();

    const wishCount = decremented ? decremented.wishCount : 0;
    const cozyLevel = computeCozyLevel(wishCount);

    invalidateHouseCache(slug);
    after(async () => {
      try {
        await getCachedHouseSnapshot(slug);
      } catch {
        // Best-effort background cache refresh after wish deletion.
      }
    });

    return NextResponse.json({
      ok: true,
      wishCount,
      cozyLevel,
    });
  } catch (error) {
    console.error('[DELETE /api/houses/[slug]/wishes/[wishId]]', error);
    return NextResponse.json(
      { error: 'Không thể xóa lời chúc lúc này.' },
      { status: 500 }
    );
  }
}

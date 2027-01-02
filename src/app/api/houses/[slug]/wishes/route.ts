import { after, NextResponse } from 'next/server';
import { checkIsHouseOwnerWithCookie } from '@/lib/auth';
import { computeCozyLevel, serializeWishForViewer } from '@/lib/dal';
import { resolveEffectiveUnlockAt } from '@/lib/giao-thua';
import { connectDB } from '@/lib/db';
import { getCachedHouseSnapshot, invalidateHouseCache } from '@/lib/house-cache';
import { drawFunLuckyMoney } from '@/lib/lucky-money';
import { enforceRateLimit } from '@/lib/rate-limit';
import { allocateWishSlots, getTakenFixedItems } from '@/lib/room-slots';
import { getOwnerSessionFromCookie, verifyCsrfOrigin } from '@/lib/security';
import { TET_ITEM_MAP } from '@/lib/tet-items';
import { createWishSchema } from '@/lib/validators';
import { House } from '@/models/House';
import { Wish } from '@/models/Wish';

const SLUG_REGEX = /^[A-Za-z0-9_-]{6,24}$/;
const WISH_WINDOW_MS = 60 * 60 * 1000;
const MAX_SLOT_RETRY_ATTEMPTS = 4;

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 11000
  );
}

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

  const parsed = createWishSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? 'Nội dung lời chúc không hợp lệ.',
      },
      { status: 400 }
    );
  }

  try {
    const [rate, house, ownerCookie] = await Promise.all([
      enforceRateLimit({
        req,
        action: 'create-wish',
        scope: slug,
        limit: 8,
        windowMs: WISH_WINDOW_MS,
      }),
      connectDB().then(() => House.findOne({ slug }).lean()),
      getOwnerSessionFromCookie(),
    ]);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: 'Bạn đã gửi hơi nhiều lời chúc trong giờ qua. Vui lòng thử lại sau.',
        },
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

    const isOwner = await checkIsHouseOwnerWithCookie(
      {
        slug: house.slug,
        ownerGoogleSub: house.ownerGoogleSub,
        ownerCodeVersion: house.ownerCodeVersion,
      },
      ownerCookie
    );
    if (isOwner) {
      return NextResponse.json(
        {
          error:
            'Bạn đang ở chế độ chủ nhà nên không thể tự gửi lời chúc cho phòng của mình. Hãy chia sẻ link để mọi người cùng chúc Tết nhé!',
        },
        { status: 403 }
      );
    }

    if (!house.isAcceptingWishes) {
      return NextResponse.json(
        { error: 'Gia chủ hiện đã tạm đóng sổ nhận lời chúc.' },
        { status: 403 }
      );
    }

    let createdWish = null;
    for (let attempt = 0; attempt < MAX_SLOT_RETRY_ATTEMPTS; attempt += 1) {
      const existingWishes = await Wish.find({ houseId: house._id })
        .select({ placements: 1, _id: 0 })
        .lean();

      const takenFixed = getTakenFixedItems(existingWishes);
      const conflictItem = parsed.data.itemTypes.find(
        (id) => TET_ITEM_MAP[id]?.isFixedUnique && takenFixed.has(id)
      );
      if (conflictItem) {
        return NextResponse.json(
          {
            error: `Món "${TET_ITEM_MAP[conflictItem].name}" đã có người đặt trong gian phòng rồi. Hãy chọn món khác hoặc treo lì xì lên cây đào/mai nhé!`,
            code: 'FIXED_ITEM_TAKEN',
            takenFixedItems: Array.from(takenFixed),
          },
          { status: 409 }
        );
      }

      const occupied = existingWishes.flatMap((wish) =>
        wish.placements.map((placement) => ({
          pageIndex: placement.pageIndex,
          slotIndex: placement.slotIndex,
        }))
      );

      const placements = allocateWishSlots(parsed.data.itemTypes, occupied);
      const slotKeys = placements.map(
        (placement) => `${placement.pageIndex}:${placement.slotIndex}`
      );

      try {
        createdWish = await Wish.create({
          houseId: house._id,
          senderName: parsed.data.isAnonymous ? '' : parsed.data.senderName,
          isAnonymous: parsed.data.isAnonymous,
          placements,
          slotKeys,
          cardTemplate: parsed.data.cardTemplate,
          message: parsed.data.message,
          isPublic: parsed.data.isPublic,
        });
        break;
      } catch (error) {
        if (!isDuplicateKeyError(error)) {
          throw error;
        }
      }
    }

    if (!createdWish) {
      return NextResponse.json(
        {
          error: 'Phòng đang đông khách quá, bạn vui lòng gửi lại lời chúc nhé!',
        },
        { status: 409 }
      );
    }

    const updatedHouse = await House.findByIdAndUpdate(
      house._id,
      { $inc: { wishCount: 1 } },
      { returnDocument: 'after' }
    ).lean();

    const wishCount = updatedHouse?.wishCount ?? house.wishCount + 1;
    const cozyLevel = computeCozyLevel(wishCount);
    const luckyMoney = drawFunLuckyMoney();

    const wishDto = serializeWishForViewer(createdWish, {
      isOwner: false,
      lockUntilGiaoThua: true,
      unlockAt: resolveEffectiveUnlockAt(house.unlockAt),
    });

    invalidateHouseCache(slug);
    after(async () => {
      try {
        await getCachedHouseSnapshot(slug);
      } catch {
        // Best-effort background cache refresh after wish creation.
      }
    });

    return NextResponse.json(
      {
        wish: wishDto,
        luckyMoney,
        wishCount,
        cozyLevel,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('[POST /api/houses/[slug]/wishes]', error);
    return NextResponse.json(
      { error: 'Không thể gửi lời chúc lúc này. Vui lòng thử lại.' },
      { status: 500 }
    );
  }
}

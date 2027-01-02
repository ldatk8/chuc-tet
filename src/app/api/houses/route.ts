import { after, NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { auth, isGoogleAuthConfigured } from '@/lib/auth';
import { DEFAULT_GIAO_THUA_DATE, MAX_HOUSE_TITLE_LENGTH } from '@/lib/constants';
import { serializeHouseForViewer } from '@/lib/dal';
import { connectDB } from '@/lib/db';
import { getCachedHouseMetadata, getCachedHouseSnapshot, invalidateNeighborhoodCache } from '@/lib/house-cache';
import { enforceRateLimit } from '@/lib/rate-limit';
import {
  computeOwnerCodeLookup,
  generateOwnerCode,
  grantOwnerCookieForSlug,
  hashOwnerCode,
  sealOwnerCodeIfConfigured,
  verifyCsrfOrigin,
} from '@/lib/security';
import { createHouseSchema } from '@/lib/validators';
import { House } from '@/models/House';
import { User } from '@/models/User';

const HOUR_MS = 60 * 60 * 1000;

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 11000
  );
}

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

  const parsed = createHouseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? 'Thông tin tạo nhà không hợp lệ.',
      },
      { status: 400 }
    );
  }

  try {
    const googleConfigured = isGoogleAuthConfigured();
    const [rate, initialSession] = await Promise.all([
      enforceRateLimit({
        req,
        action: 'create-house',
        limit: 5,
        windowMs: HOUR_MS,
      }),
      googleConfigured ? auth().catch(() => null) : Promise.resolve(null),
    ]);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: 'Bạn đã tạo quá nhiều nhà trong giờ qua. Vui lòng thử lại sau.',
        },
        {
          status: 429,
          headers: { 'Retry-After': String(rate.retryAfterSec) },
        }
      );
    }

    await connectDB();

    const defaultTitle = `Nhà Tết của ${parsed.data.ownerName}`.slice(
      0,
      MAX_HOUSE_TITLE_LENGTH
    );
    const title =
      parsed.data.title && parsed.data.title.length > 0
        ? parsed.data.title
        : defaultTitle;

    let ownerGoogleSub: string | null = null;
    let ownerEmail: string | null = null;

    if (googleConfigured) {
      try {
        const session = initialSession;
        const sub = session?.user?.id?.trim();
        const email = session?.user?.email?.trim().toLowerCase();
        const name = session?.user?.name?.trim();
        const image = session?.user?.image?.trim();

        if (sub) {
          ownerGoogleSub = sub;
          ownerEmail = email || null;

          if (email) {
            await User.findOneAndUpdate(
              { googleSub: sub },
              {
                $set: {
                  googleSub: sub,
                  email,
                  name: name || parsed.data.ownerName,
                  ...(image ? { image } : {}),
                },
              },
              { upsert: true, returnDocument: 'after' }
            ).lean();
          }
        }
      } catch {
        // Optional Google session must not block anonymous house creation.
      }
    }

    const ownerCode = generateOwnerCode();
    const ownerCodeHash = hashOwnerCode(ownerCode);
    const ownerCodeLookup = computeOwnerCodeLookup(ownerCode);

    let createdHouse = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const slug = nanoid(10);
      const ownerCodeRecovery = sealOwnerCodeIfConfigured(ownerCode, slug);
      try {
        createdHouse = await House.create({
          slug,
          ownerName: parsed.data.ownerName,
          title,
          theme: parsed.data.theme,
          ownerGoogleSub,
          ownerEmail,
          ownerCodeHash,
          ownerCodeLookup,
          ownerCodeRecovery,
          ownerCodeVersion: 1,
          lockUntilGiaoThua: true,
          unlockAt: new Date(DEFAULT_GIAO_THUA_DATE.getTime()),
          isAcceptingWishes: true,
          wishCount: 0,
        });
        break;
      } catch (error) {
        if (!isDuplicateKeyError(error) || attempt === 2) {
          throw error;
        }
      }
    }

    if (!createdHouse) {
      return NextResponse.json(
        { error: 'Không thể khởi tạo mã nhà lúc này. Vui lòng thử lại.' },
        { status: 500 }
      );
    }

    await grantOwnerCookieForSlug(
      createdHouse.slug,
      createdHouse.ownerCodeVersion ?? 1
    );

    invalidateNeighborhoodCache();
    const createdSlug = createdHouse.slug;
    after(async () => {
      try {
        await Promise.all([getCachedHouseSnapshot(createdSlug), getCachedHouseMetadata(createdSlug)]);
      } catch {
        // Best-effort cache warm after house creation.
      }
    });

    const houseDto = serializeHouseForViewer(createdHouse, {
      isOwner: true,
      totalPages: 1,
      googleAuthEnabled: isGoogleAuthConfigured(),
    });

    return NextResponse.json(
      { house: houseDto, ownerCode },
      { status: 201 }
    );
  } catch (error) {
    console.error('[POST /api/houses]', error);
    return NextResponse.json(
      { error: 'Đã xảy ra lỗi máy chủ khi tạo Nhà Tết.' },
      { status: 500 }
    );
  }
}

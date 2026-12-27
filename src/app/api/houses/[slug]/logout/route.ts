import { NextResponse } from 'next/server';
import { revokeOwnerCookieForSlug, verifyCsrfOrigin } from '@/lib/security';

const SLUG_REGEX = /^[A-Za-z0-9_-]{6,24}$/;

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

  await revokeOwnerCookieForSlug(slug);
  return NextResponse.json({ ok: true });
}

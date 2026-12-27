import { ImageResponse } from 'next/og';
import { getCachedHouseSnapshot } from '@/lib/house-cache';

export const alt = 'Thiệp mời ghé thăm Nhà Tết Sum Vầy 3D';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

const SLUG_REGEX = /^[A-Za-z0-9_-]{6,24}$/;
const FONT_CSS_URL =
  'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@600;700;800&display=swap';
const LEGACY_TTF_UA = 'Mozilla/5.0 (Linux; U; Android 2.2)';

type OgFontWeight = 600 | 700 | 800;

interface OgFontOption {
  name: string;
  data: ArrayBuffer;
  weight: OgFontWeight;
  style: 'normal';
}

let cachedFontsPromise: Promise<OgFontOption[]> | null = null;

async function fetchVietnameseOgFonts(): Promise<OgFontOption[]> {
  const cssRes = await fetch(FONT_CSS_URL, {
    headers: { 'User-Agent': LEGACY_TTF_UA },
    signal: AbortSignal.timeout(4000),
  });
  if (!cssRes.ok) {
    throw new Error(`Font CSS request failed: ${cssRes.status}`);
  }
  const cssText = await cssRes.text();
  const faceRegex =
    /@font-face\s*\{[\s\S]*?font-weight:\s*(600|700|800)[\s\S]*?src:\s*url\((https:\/\/[^)]+\.ttf)\)/g;

  const entries: Array<{ weight: OgFontWeight; url: string }> = [];
  let match: RegExpExecArray | null;
  while ((match = faceRegex.exec(cssText)) !== null) {
    entries.push({
      weight: Number(match[1]) as OgFontWeight,
      url: match[2],
    });
  }

  if (entries.length === 0) {
    return [];
  }

  return Promise.all(
    entries.map(async ({ weight, url }) => {
      const fontRes = await fetch(url, {
        signal: AbortSignal.timeout(4000),
      });
      if (!fontRes.ok) {
        throw new Error(`Font binary request failed: ${fontRes.status}`);
      }
      return {
        name: 'Be Vietnam Pro',
        data: await fontRes.arrayBuffer(),
        weight,
        style: 'normal' as const,
      };
    })
  );
}

async function getOgFonts(): Promise<OgFontOption[]> {
  if (!cachedFontsPromise) {
    cachedFontsPromise = fetchVietnameseOgFonts().catch(() => {
      cachedFontsPromise = null;
      return [];
    });
  }
  return cachedFontsPromise;
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let houseTitle = 'Nhà Tết Sum Vầy';
  let ownerLine = 'Phòng khách Tết 3D ấm áp';
  let wishCount = 0;
  let themeLabel = 'Xuân Đinh Mùi 2027';

  if (SLUG_REGEX.test(slug)) {
    try {
      const snapshot = await getCachedHouseSnapshot(slug);
      const house = snapshot?.house;

      if (house) {
        houseTitle = house.title;
        ownerLine = `Gia chủ: ${house.ownerName}`;
        wishCount = house.wishCount;
        themeLabel =
          house.theme === 'nam'
            ? 'Miền Nam • Hoa Mai'
            : house.theme === 'xua'
              ? 'Tết Xưa Hoài Niệm'
              : 'Miền Bắc • Hoa Đào';
      }
    } catch {
      // Safe fallback when DB is unavailable at build or request time.
    }
  }

  const fonts = await getOgFonts();

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background:
            'radial-gradient(circle at 50% 0%, #5c1824 0%, #2b111c 50%, #160a10 100%)',
          color: '#fdf4e7',
          fontFamily:
            fonts.length > 0 ? '"Be Vietnam Pro", sans-serif' : 'sans-serif',
          padding: '48px',
          position: 'relative',
        }}
      >
        {/* Outer gold border frame */}
        <div
          style={{
            position: 'absolute',
            top: '24px',
            right: '24px',
            bottom: '24px',
            left: '24px',
            border: '3px solid rgba(245, 193, 108, 0.72)',
            borderRadius: '32px',
            display: 'flex',
          }}
        />
        {/* Inner delicate border */}
        <div
          style={{
            position: 'absolute',
            top: '38px',
            right: '38px',
            bottom: '38px',
            left: '38px',
            border: '1px solid rgba(245, 193, 108, 0.35)',
            borderRadius: '22px',
            display: 'flex',
          }}
        />

        {/* Top Pill */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            padding: '10px 28px',
            borderRadius: '999px',
            border: '2px solid rgba(245, 193, 108, 0.6)',
            background: 'rgba(214, 40, 40, 0.35)',
            color: '#ffd98a',
            fontSize: '24px',
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            marginBottom: '28px',
          }}
        >
          <span>NHÀ TẾT SUM VẦY</span>
          <span>•</span>
          <span>{themeLabel}</span>
        </div>

        {/* House Title */}
        <div
          style={{
            display: 'flex',
            textAlign: 'center',
            fontSize: houseTitle.length > 34 ? '54px' : '66px',
            fontWeight: 800,
            color: '#fff6e5',
            lineHeight: 1.18,
            maxWidth: '940px',
            marginBottom: '18px',
          }}
        >
          {houseTitle}
        </div>

        {/* Owner line */}
        <div
          style={{
            display: 'flex',
            fontSize: '28px',
            color: '#f5c16c',
            marginBottom: '34px',
          }}
        >
          {ownerLine}
        </div>

        {/* Footer badges */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '20px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '14px 32px',
              borderRadius: '999px',
              background: 'linear-gradient(135deg, #df3333 0%, #9e141c 100%)',
              border: '2px solid #f5c16c',
              color: '#fff8eb',
              fontSize: '26px',
              fontWeight: 700,
            }}
          >
            {wishCount} lời chúc sum vầy
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '14px 32px',
              borderRadius: '999px',
              background: 'rgba(245, 193, 108, 0.16)',
              border: '2px solid rgba(245, 193, 108, 0.55)',
              color: '#ffe3a3',
              fontSize: '26px',
              fontWeight: 600,
            }}
          >
            Gửi lời chúc & rút lì xì →
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      ...(fonts.length > 0 ? { fonts } : {}),
    }
  );
}

import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, Playfair_Display } from 'next/font/google';
import { TetMusicProvider } from '@/components/audio/TetMusicProvider';
import { getPublicAudioTracks } from '@/lib/tet-audio-files';
import './globals.css';

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-be-vietnam-pro',
  display: 'swap',
});

const playfairDisplay = Playfair_Display({
  subsets: ['latin', 'vietnamese'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-playfair-display',
  display: 'swap',
});

function normalizeMetadataOrigin(raw: string): string {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

function resolveMetadataBase(): URL {
  const candidates = [
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
    'http://localhost:3000',
  ];

  for (const raw of candidates) {
    if (!raw?.trim()) continue;
    try {
      return new URL(normalizeMetadataOrigin(raw));
    } catch {
      continue;
    }
  }

  return new URL('http://localhost:3000');
}

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: 'Nhà Tết Sum Vầy — Gửi Lời Chúc Tết 3D Qua Link',
  description:
    'Tạo gian phòng khách Tết 3D ấm áp, chia sẻ link hoặc mã QR cho người thân bạn bè gửi lời chúc kèm đồ Tết, câu đối, mâm ngũ quả và bao lì xì nhân phẩm.',
  openGraph: {
    title: 'Nhà Tết Sum Vầy — Gửi Lời Chúc Tết 3D Qua Link',
    description:
      'Ghé thăm phòng khách Tết 3D, treo lì xì lên cây đào/mai và gửi những lời chúc sum vầy đầu năm mới.',
    locale: 'vi_VN',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#1c0d14',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const audioTracks = await getPublicAudioTracks();

  return (
    <html
      lang="vi"
      className={`${beVietnamPro.variable} ${playfairDisplay.variable} h-full antialiased`}
    >
      <body className="min-h-full font-sans text-[#fdf4e7] selection:bg-[#f5c16c]/30 selection:text-[#fff6e5]">
        <TetMusicProvider tracks={audioTracks}>{children}</TetMusicProvider>
      </body>
    </html>
  );
}

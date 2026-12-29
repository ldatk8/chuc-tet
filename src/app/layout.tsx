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
  title: 'Nhà Tết Sum Vầy — Vào chúc Tết ngay',
  description: 'Vào chúc Tết ngay',
  openGraph: {
    title: 'Nhà Tết Sum Vầy — Vào chúc Tết ngay',
    description: 'Vào chúc Tết ngay',
    siteName: 'Nhà Tết Sum Vầy',
    locale: 'vi_VN',
    type: 'website',
    images: [
      {
        url: '/preview-room-v2.jpg',
        width: 1344,
        height: 756,
        alt: 'Nhà Tết Sum Vầy',
        type: 'image/jpeg',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Nhà Tết Sum Vầy — Vào chúc Tết ngay',
    description: 'Vào chúc Tết ngay',
    images: ['/preview-room-v2.jpg'],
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

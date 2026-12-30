import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, Playfair_Display } from 'next/font/google';
import { TetMusicProvider } from '@/components/audio/TetMusicProvider';
import {
  buildAbsoluteUrl,
  buildOpenGraphImage,
  DEFAULT_SOCIAL_DESCRIPTION,
  resolveSiteOrigin,
  SITE_NAME,
} from '@/lib/site-metadata';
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

const HOME_TITLE = 'Nhà Tết Sum Vầy — Vào chúc Tết ngay';
const homeOgImage = buildOpenGraphImage(SITE_NAME);

export const metadata: Metadata = {
  metadataBase: resolveSiteOrigin(),
  title: HOME_TITLE,
  description: DEFAULT_SOCIAL_DESCRIPTION,
  icons: {
    icon: [{ url: '/logo.jpg', type: 'image/jpeg' }],
    apple: [{ url: '/logo.jpg', type: 'image/jpeg' }],
  },
  openGraph: {
    title: HOME_TITLE,
    description: DEFAULT_SOCIAL_DESCRIPTION,
    url: buildAbsoluteUrl('/'),
    siteName: SITE_NAME,
    locale: 'vi_VN',
    type: 'website',
    images: [homeOgImage],
  },
  twitter: {
    card: 'summary_large_image',
    title: HOME_TITLE,
    description: DEFAULT_SOCIAL_DESCRIPTION,
    images: [homeOgImage.url],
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

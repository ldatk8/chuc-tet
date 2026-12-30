import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { getCachedHouseSnapshot } from '@/lib/house-cache';
import { getHousePath, HOUSE_SLUG_REGEX } from '@/lib/house-url';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  const fallbackText = 'Vào chúc Tết ngay';
  const previewImages = [
    {
      url: '/preview-room-v2.jpg',
      width: 1344,
      height: 756,
      alt: fallbackText,
      type: 'image/jpeg',
    },
  ];

  if (!HOUSE_SLUG_REGEX.test(slug)) {
    return {
      title: fallbackText,
      description: fallbackText,
      openGraph: {
        title: fallbackText,
        description: fallbackText,
        siteName: 'Nhà Tết Sum Vầy',
        locale: 'vi_VN',
        type: 'website',
        images: previewImages,
      },
      twitter: {
        card: 'summary_large_image',
        title: fallbackText,
        description: fallbackText,
        images: ['/preview-room-v2.jpg'],
      },
    };
  }

  let ownerName: string | null = null;
  try {
    const snapshot = await getCachedHouseSnapshot(slug);
    if (snapshot?.house?.ownerName) {
      ownerName = snapshot.house.ownerName.trim();
    }
  } catch {
    // Safe fallback if DB is temporarily unreachable.
  }

  const canonicalPath = getHousePath(slug, ownerName);
  const socialText = ownerName
    ? `Vào chúc Tết cho ${ownerName} ngay`
    : fallbackText;

  return {
    title: socialText,
    description: socialText,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      title: socialText,
      description: socialText,
      url: canonicalPath,
      siteName: 'Nhà Tết Sum Vầy',
      locale: 'vi_VN',
      type: 'website',
      images: [
        {
          url: '/preview-room-v2.jpg',
          width: 1344,
          height: 756,
          alt: socialText,
          type: 'image/jpeg',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: socialText,
      description: socialText,
      images: ['/preview-room-v2.jpg'],
    },
  };
}

async function LegacyHouseRedirectLoader({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!HOUSE_SLUG_REGEX.test(slug)) {
    notFound();
  }

  const snapshot = await getCachedHouseSnapshot(slug);
  if (!snapshot) {
    notFound();
  }

  return permanentRedirect(getHousePath(snapshot.house.slug, snapshot.house.ownerName));
}

export default function LegacyHouseRedirectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <LegacyHouseRedirectLoader params={params} />
    </Suspense>
  );
}

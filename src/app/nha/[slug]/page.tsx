import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import {
  getCachedHouseMetadata,
  getCachedHouseSnapshot,
} from '@/lib/house-cache';
import { getHousePath, HOUSE_SLUG_REGEX } from '@/lib/house-url';
import { buildHouseMetadata, withMetadataTimeout } from '@/lib/site-metadata';

// Blocking generateMetadata (via htmlLimitedBots: /.*/ for E2EE/social OG tags)
// intentionally defers <head> on dynamic params, so opt out of instant static-shell validation.
export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  if (!HOUSE_SLUG_REGEX.test(slug)) {
    return buildHouseMetadata({});
  }

  const houseMeta = await withMetadataTimeout(getCachedHouseMetadata(slug), 2500);

  return buildHouseMetadata({
    houseId: slug,
    ownerName: houseMeta?.ownerName ?? null,
  });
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

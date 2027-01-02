import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  buildAbsoluteUrl,
  buildHouseMetadata,
  buildOpenGraphImage,
  DEFAULT_SOCIAL_DESCRIPTION,
  DEFAULT_SOCIAL_TITLE,
  withMetadataTimeout,
} from '@/lib/site-metadata';

describe('site-metadata helpers', () => {
  const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const originalProdUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const originalVercelUrl = process.env.VERCEL_URL;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://chuc-tet-2027.vercel.app';
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    delete process.env.VERCEL_URL;
  });

  afterEach(() => {
    if (originalAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;

    if (originalProdUrl === undefined) delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    else process.env.VERCEL_PROJECT_PRODUCTION_URL = originalProdUrl;

    if (originalVercelUrl === undefined) delete process.env.VERCEL_URL;
    else process.env.VERCEL_URL = originalVercelUrl;
  });

  it('builds absolute HTTPS Open Graph image with secureUrl', () => {
    const img = buildOpenGraphImage('Nhà Tết Sum Vầy');
    expect(img.url).toBe('https://chuc-tet-2027.vercel.app/preview-room-v2.jpg');
    expect(img.secureUrl).toBe('https://chuc-tet-2027.vercel.app/preview-room-v2.jpg');
    expect(img.width).toBe(1344);
    expect(img.height).toBe(756);
    expect(img.type).toBe('image/jpeg');
  });

  it('builds complete house metadata with distinct description and canonical URL', () => {
    const meta = buildHouseMetadata({
      houseId: 'LC7jm9LodL',
      requestedSlug: 'test-di',
      ownerName: 'test đi',
    });

    expect(meta.title).toBe('Vào chúc Tết cho test đi ngay');
    expect(meta.description).not.toBe(meta.title);
    expect(meta.alternates?.canonical).toBe(
      'https://chuc-tet-2027.vercel.app/nha/test-di/LC7jm9LodL'
    );
    expect(meta.openGraph?.url).toBe(
      'https://chuc-tet-2027.vercel.app/nha/test-di/LC7jm9LodL'
    );
    const images = Array.isArray(meta.openGraph?.images)
      ? meta.openGraph.images
      : [];
    expect(images).toHaveLength(1);
    expect(images[0]).toMatchObject({
      url: 'https://chuc-tet-2027.vercel.app/preview-room-v2.jpg',
      secureUrl: 'https://chuc-tet-2027.vercel.app/preview-room-v2.jpg',
    });
  });

  it('preserves requestedSlug in canonical og:url when ownerName lookup falls back', () => {
    const meta = buildHouseMetadata({
      houseId: 'LC7jm9LodL',
      requestedSlug: 'test-di',
      ownerName: null,
    });

    expect(meta.title).toBe(DEFAULT_SOCIAL_TITLE);
    expect(meta.description).toBe(DEFAULT_SOCIAL_DESCRIPTION);
    expect(meta.openGraph?.url).toBe(
      'https://chuc-tet-2027.vercel.app/nha/test-di/LC7jm9LodL'
    );
  });

  it('normalizes bare Vercel hostnames without scheme', () => {
    delete process.env.NEXT_PUBLIC_APP_URL;
    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'chuc-tet-2027.vercel.app';
    expect(buildAbsoluteUrl('/khu-pho')).toBe(
      'https://chuc-tet-2027.vercel.app/khu-pho'
    );
  });

  it('withMetadataTimeout returns value, null on timeout, and null on error', async () => {
    await expect(withMetadataTimeout(Promise.resolve('ok'), 100)).resolves.toBe('ok');
    await expect(
      withMetadataTimeout(new Promise((r) => setTimeout(() => r('late'), 80)), 15)
    ).resolves.toBeNull();
    await expect(
      withMetadataTimeout(Promise.reject(new Error('db down')), 100)
    ).resolves.toBeNull();
  });

  it('withMetadataTimeout rethrows Next.js internal prerender errors', async () => {
    const prerenderErr = Object.assign(new Error('prerender aborted'), {
      digest: 'HANGING_PROMISE_REJECTION',
    });
    await expect(
      withMetadataTimeout(Promise.reject(prerenderErr), 100)
    ).rejects.toBe(prerenderErr);
  });
});

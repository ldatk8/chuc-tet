import { describe, expect, it } from 'vitest';
import {
  buildOwnerScreenshotFilename,
  buildOwnerScreenshotMetadata,
  isInAppWebViewUserAgent,
  isIosUserAgent,
} from '@/lib/owner-secret-screenshot';

describe('buildOwnerScreenshotFilename', () => {
  it('creates a clean PNG filename from a valid house slug', () => {
    expect(buildOwnerScreenshotFilename('abc1234567')).toBe(
      'ma-chu-nha-tet-abc1234567.png'
    );
  });

  it('sanitizes unsafe characters and falls back cleanly on blank slugs', () => {
    expect(buildOwnerScreenshotFilename('  ab/c?12 3  ')).toBe(
      'ma-chu-nha-tet-ab-c-12-3.png'
    );
    expect(buildOwnerScreenshotFilename('   ')).toBe(
      'ma-chu-nha-tet-tet-2027.png'
    );
  });
});

describe('buildOwnerScreenshotMetadata', () => {
  it('uses ownerName when provided and formats canonical share URL and timestamp', () => {
    const meta = buildOwnerScreenshotMetadata({
      slug: 'room98765',
      houseTitle: 'Nhà Tết Bình An',
      ownerName: 'Minh Anh',
      ownerCode: 'TET-ABCD-1234-WXYZ',
      origin: 'https://chuc-tet.vercel.app/',
      capturedAt: new Date(2027, 0, 2, 21, 5),
    });

    expect(meta.ownerHeadingPrefix).toBe('Nhà Tết của ');
    expect(meta.ownerHighlight).toBe('Minh Anh');
    expect(meta.shareUrl).toBe(
      'https://chuc-tet.vercel.app/nha/minh-anh/room98765'
    );
    expect(meta.filename).toBe('ma-chu-nha-tet-room98765.png');
    expect(meta.capturedAtLabel).toBe('21:05 • 02/01/2027');
  });

  it('falls back to houseTitle and relative path when ownerName/origin are empty', () => {
    const meta = buildOwnerScreenshotMetadata({
      slug: 'room98765',
      houseTitle: 'Gian Phòng Xuân',
      ownerCode: 'TET-ABCD-1234-WXYZ',
      origin: '',
      capturedAt: new Date(2027, 1, 6, 0, 0),
    });

    expect(meta.ownerHeadingPrefix).toBe('Gian phòng ');
    expect(meta.ownerHighlight).toBe('Gian Phòng Xuân');
    expect(meta.shareUrl).toBe('/nha/gia-chu/room98765');
    expect(meta.capturedAtLabel).toBe('00:00 • 06/02/2027');
  });
});

describe('mobile user-agent helpers', () => {
  it('detects Vietnamese/common in-app WebViews where download attributes are often suppressed', () => {
    expect(
      isInAppWebViewUserAgent(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Zalo/240101'
      )
    ).toBe(true);
    expect(
      isInAppWebViewUserAgent(
        'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 [FBAN/MessengerForiOS]'
      )
    ).toBe(true);
    expect(
      isInAppWebViewUserAgent(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/134.0.0.0 Mobile Safari/537.36'
      )
    ).toBe(false);
    expect(
      isInAppWebViewUserAgent(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_3 like Mac OS X) AppleWebKit/605.1.15 Version/18.3 Mobile/15E148 Safari/604.1'
      )
    ).toBe(false);
  });

  it('detects iOS user agents accurately', () => {
    expect(
      isIosUserAgent(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_3 like Mac OS X) Safari/604.1'
      )
    ).toBe(true);
    expect(
      isIosUserAgent(
        'Mozilla/5.0 (Linux; Android 14; SM-S928B) Chrome/134.0.0.0 Mobile Safari/537.36'
      )
    ).toBe(false);
  });
});
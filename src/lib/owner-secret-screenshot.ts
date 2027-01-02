import { getHousePath, getHouseUrl } from '@/lib/house-url';

export const OWNER_SHOT_WIDTH = 1080;
export const OWNER_SHOT_HEIGHT = 1350;

export interface OwnerSecretScreenshotParams {
  slug: string;
  houseTitle: string;
  ownerName?: string;
  ownerCode: string;
  origin: string;
  capturedAt?: Date;
}

export interface OwnerSecretScreenshotResult {
  blob: Blob;
  dataUrl: string;
  filename: string;
}

export interface OwnerScreenshotMetadata {
  ownerHeadingPrefix: string;
  ownerHighlight: string;
  shareUrl: string;
  filename: string;
  capturedAtLabel: string;
}

export function buildOwnerScreenshotFilename(slug: string): string {
  const safeSlug = slug
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return `ma-chu-nha-tet-${safeSlug || 'tet-2027'}.png`;
}

export function isInAppWebViewUserAgent(userAgent: string): boolean {
  return /Zalo|FBAN|FBAV|FB_IAB|Messenger|Instagram|Line|TikTok/i.test(userAgent);
}

export function isIosUserAgent(userAgent: string): boolean {
  return /iPhone|iPad|iPod/i.test(userAgent);
}

function formatCapturedTimestamp(date: Date): string {
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())} • ${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

export function buildOwnerScreenshotMetadata(
  params: OwnerSecretScreenshotParams
): OwnerScreenshotMetadata {
  const cleanOwnerName = params.ownerName?.trim() || '';
  const cleanTitle = params.houseTitle.trim() || 'Nhà Tết Sum Vầy';
  const shareUrl = params.origin.trim()
    ? getHouseUrl(params.origin, params.slug, params.ownerName)
    : getHousePath(params.slug, params.ownerName);

  return {
    ownerHeadingPrefix: cleanOwnerName ? 'Nhà Tết của ' : 'Gian phòng ',
    ownerHighlight: cleanOwnerName || cleanTitle,
    shareUrl,
    filename: buildOwnerScreenshotFilename(params.slug),
    capturedAtLabel: formatCapturedTimestamp(params.capturedAt ?? new Date()),
  };
}

function getResolvedFontFamilies(): { sans: string; serif: string; mono: string } {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      sans: '"Be Vietnam Pro", system-ui, sans-serif',
      serif: '"Playfair Display", Georgia, serif',
      mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    };
  }

  const rootStyle = window.getComputedStyle(document.documentElement);
  const bodyStyle = window.getComputedStyle(document.body);
  const sansVar = rootStyle.getPropertyValue('--font-be-vietnam-pro').trim();
  const serifVar = rootStyle.getPropertyValue('--font-playfair-display').trim();

  return {
    sans: sansVar
      ? `${sansVar}, system-ui, sans-serif`
      : bodyStyle.fontFamily || '"Be Vietnam Pro", system-ui, sans-serif',
    serif: serifVar
      ? `${serifVar}, Georgia, serif`
      : '"Playfair Display", Georgia, serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace',
  };
}

async function ensureFontsReady(): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed gracefully with system fonts.
    }
  }
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCornerFlourish(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dx: number,
  dy: number
): void {
  const len = 34;
  ctx.beginPath();
  ctx.moveTo(x + dx * len, y);
  ctx.lineTo(x, y);
  ctx.lineTo(x, y + dy * len);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x + dx * 10, y + dy * 10, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawKeyIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const r = size * 0.24;
  ctx.beginPath();
  ctx.arc(-size * 0.2, size * 0.2, r, 0, Math.PI * 2);
  ctx.stroke();

  const startX = -size * 0.2 + r * 0.72;
  const startY = size * 0.2 - r * 0.72;
  const endX = size * 0.34;
  const endY = -size * 0.34;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(endX - size * 0.14, endY + size * 0.14);
  ctx.lineTo(endX - size * 0.02, endY + size * 0.26);
  ctx.moveTo(endX - size * 0.03, endY + size * 0.03);
  ctx.lineTo(endX + size * 0.09, endY + size * 0.15);
  ctx.stroke();
  ctx.restore();
}

function drawShieldAlertIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#ffd98a';
  ctx.fillStyle = '#ffd98a';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const half = size * 0.42;
  ctx.beginPath();
  ctx.moveTo(0, -half);
  ctx.lineTo(half * 0.88, -half * 0.62);
  ctx.lineTo(half * 0.88, half * 0.08);
  ctx.quadraticCurveTo(half * 0.82, half * 0.72, 0, half);
  ctx.quadraticCurveTo(-half * 0.82, half * 0.72, -half * 0.88, half * 0.08);
  ctx.lineTo(-half * 0.88, -half * 0.62);
  ctx.closePath();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -half * 0.34);
  ctx.lineTo(0, half * 0.16);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, half * 0.42, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
      continue;
    }

    if (current) {
      lines.push(current);
      current = '';
    }

    if (ctx.measureText(word).width <= maxWidth) {
      current = word;
    } else {
      let chunk = '';
      for (const ch of word) {
        const next = chunk + ch;
        if (ctx.measureText(next).width > maxWidth && chunk) {
          lines.push(chunk);
          chunk = ch;
        } else {
          chunk = next;
        }
      }
      current = chunk;
    }
  }

  if (current) {
    lines.push(current);
  }
  return lines;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function canvasToPng(canvas: HTMLCanvasElement): Promise<{ blob: Blob; dataUrl: string }> {
  const dataUrl = canvas.toDataURL('image/png');
  return new Promise((resolve) => {
    if (typeof canvas.toBlob !== 'function') {
      resolve({ blob: dataUrlToBlob(dataUrl), dataUrl });
      return;
    }
    canvas.toBlob(
      (blob) => {
        resolve({
          blob: blob ?? dataUrlToBlob(dataUrl),
          dataUrl,
        });
      },
      'image/png',
      1
    );
  });
}

/**
 * Renders a crisp 1080x1350 PNG "screenshot" of the Owner Secret Card via standard Canvas 2D.
 * Works reliably across mobile Safari, Android Chrome, and Zalo/Messenger in-app WebViews
 * without DOM-to-canvas CSS quirks.
 */
export async function renderOwnerSecretScreenshotPng(
  params: OwnerSecretScreenshotParams
): Promise<OwnerSecretScreenshotResult> {
  await ensureFontsReady();
  const fonts = getResolvedFontFamilies();
  const meta = buildOwnerScreenshotMetadata(params);

  const canvas = document.createElement('canvas');
  canvas.width = OWNER_SHOT_WIDTH;
  canvas.height = OWNER_SHOT_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ Canvas 2D.');
  }

  // 1. Deep festive nocturnal backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, OWNER_SHOT_WIDTH, OWNER_SHOT_HEIGHT);
  bgGrad.addColorStop(0, '#2c111d');
  bgGrad.addColorStop(0.5, '#1c0b13');
  bgGrad.addColorStop(1, '#12060c');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, OWNER_SHOT_WIDTH, OWNER_SHOT_HEIGHT);

  // Subtle ambient gold & crimson halos
  const topGlow = ctx.createRadialGradient(
    OWNER_SHOT_WIDTH * 0.85,
    120,
    20,
    OWNER_SHOT_WIDTH * 0.85,
    140,
    520
  );
  topGlow.addColorStop(0, 'rgba(245, 193, 108, 0.22)');
  topGlow.addColorStop(1, 'rgba(245, 193, 108, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, OWNER_SHOT_WIDTH, 700);

  const bottomGlow = ctx.createRadialGradient(
    OWNER_SHOT_WIDTH * 0.18,
    OWNER_SHOT_HEIGHT - 120,
    20,
    OWNER_SHOT_WIDTH * 0.18,
    OWNER_SHOT_HEIGHT - 120,
    480
  );
  bottomGlow.addColorStop(0, 'rgba(214, 40, 40, 0.18)');
  bottomGlow.addColorStop(1, 'rgba(214, 40, 40, 0)');
  ctx.fillStyle = bottomGlow;
  ctx.fillRect(0, OWNER_SHOT_HEIGHT - 650, OWNER_SHOT_WIDTH, 650);

  // 2. Main Glass Card Surface
  const cardX = 52;
  const cardY = 52;
  const cardW = OWNER_SHOT_WIDTH - cardX * 2;
  const cardH = OWNER_SHOT_HEIGHT - cardY * 2;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, 48);
  const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
  cardGrad.addColorStop(0, 'rgba(52, 20, 32, 0.94)');
  cardGrad.addColorStop(1, 'rgba(26, 10, 17, 0.97)');
  ctx.fillStyle = cardGrad;
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(245, 193, 108, 0.38)';
  ctx.lineWidth = 2.5;
  drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, 48);
  ctx.stroke();

  // Corner flourishes inside card
  ctx.strokeStyle = 'rgba(255, 217, 138, 0.6)';
  ctx.fillStyle = 'rgba(255, 217, 138, 0.68)';
  ctx.lineWidth = 2.2;
  drawCornerFlourish(ctx, cardX + 26, cardY + 26, 1, 1);
  drawCornerFlourish(ctx, cardX + cardW - 26, cardY + 26, -1, 1);
  drawCornerFlourish(ctx, cardX + 26, cardY + cardH - 26, 1, -1);
  drawCornerFlourish(ctx, cardX + cardW - 26, cardY + cardH - 26, -1, -1);

  const innerX = cardX + 64;
  const innerW = cardW - 128;

  // 3. Header: Key badge + Title
  const badgeSize = 112;
  const badgeX = innerX;
  const badgeY = cardY + 76;

  drawRoundedRectPath(ctx, badgeX, badgeY, badgeSize, badgeSize, 30);
  ctx.fillStyle = 'rgba(214, 40, 40, 0.28)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 193, 108, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  drawKeyIcon(ctx, badgeX + badgeSize / 2, badgeY + badgeSize / 2, 62);

  const titleX = badgeX + badgeSize + 30;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `700 54px ${fonts.serif}`;
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('Mã Bí Mật Chủ Nhà', titleX, badgeY + 4);

  ctx.font = `500 26px ${fonts.sans}`;
  ctx.fillStyle = '#d8bfc4';
  ctx.fillText('Nhà Tết Sum Vầy • Xuân Đinh Mùi 2027', titleX, badgeY + 74);

  // Subtle divider
  const dividerY = badgeY + badgeSize + 44;
  const divGrad = ctx.createLinearGradient(innerX, dividerY, innerX + innerW, dividerY);
  divGrad.addColorStop(0, 'rgba(245, 193, 108, 0.08)');
  divGrad.addColorStop(0.5, 'rgba(245, 193, 108, 0.42)');
  divGrad.addColorStop(1, 'rgba(245, 193, 108, 0.08)');
  ctx.fillStyle = divGrad;
  ctx.fillRect(innerX, dividerY, innerW, 2);

  // 4. House owner heading + intro
  let cursorY = dividerY + 40;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `500 32px ${fonts.sans}`;
  const prefixWidth = ctx.measureText(meta.ownerHeadingPrefix).width;
  ctx.fillStyle = '#f7e7d8';
  ctx.fillText(meta.ownerHeadingPrefix, innerX, cursorY);

  ctx.font = `700 32px ${fonts.sans}`;
  ctx.fillStyle = '#ffd98a';
  const remainingNameW = Math.max(180, innerW - prefixWidth);
  let ownerDisplay = meta.ownerHighlight;
  if (ctx.measureText(ownerDisplay).width > remainingNameW) {
    while (
      ownerDisplay.length > 1 &&
      ctx.measureText(`${ownerDisplay}…`).width > remainingNameW
    ) {
      ownerDisplay = ownerDisplay.slice(0, -1);
    }
    ownerDisplay = `${ownerDisplay.trimEnd()}…`;
  }
  ctx.fillText(ownerDisplay, innerX + prefixWidth, cursorY);

  cursorY += 54;
  ctx.font = `400 26px ${fonts.sans}`;
  ctx.fillStyle = '#e9d4d9';
  const introLines = wrapTextLines(
    ctx,
    'Hãy lưu ảnh này cẩn thận để mở lại quyền chủ nhà, đọc lời chúc riêng tư hoặc đổi cài đặt trên thiết bị khác.',
    innerW
  );
  for (const line of introLines) {
    ctx.fillText(line, innerX, cursorY);
    cursorY += 38;
  }

  // 5. Hero Secret Code Panel
  const codeBoxY = cursorY + 26;
  const codeBoxH = 264;

  ctx.save();
  ctx.shadowColor = 'rgba(245, 193, 108, 0.14)';
  ctx.shadowBlur = 32;
  drawRoundedRectPath(ctx, innerX, codeBoxY, innerW, codeBoxH, 32);
  ctx.fillStyle = '#14070c';
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(245, 193, 108, 0.72)';
  ctx.lineWidth = 3;
  drawRoundedRectPath(ctx, innerX, codeBoxY, innerW, codeBoxH, 32);
  ctx.stroke();

  // Eyebrow label
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `700 24px ${fonts.sans}`;
  ctx.fillStyle = 'rgba(245, 193, 108, 0.88)';
  ctx.fillText('MÃ BÍ MẬT CHỦ NHÀ', OWNER_SHOT_WIDTH / 2, codeBoxY + 42);

  // Secret code — auto-fit single crisp line
  const maxCodeW = innerW - 64;
  let codeFontSize = 68;
  while (codeFontSize > 34) {
    ctx.font = `700 ${codeFontSize}px ${fonts.mono}`;
    if (ctx.measureText(params.ownerCode).width <= maxCodeW) {
      break;
    }
    codeFontSize -= 2;
  }
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff6e5';
  ctx.shadowColor = 'rgba(255, 217, 138, 0.28)';
  ctx.shadowBlur = 16;
  ctx.fillText(params.ownerCode, OWNER_SHOT_WIDTH / 2, codeBoxY + 154);
  ctx.shadowBlur = 0;

  // Subtitle inside code box
  ctx.textBaseline = 'bottom';
  ctx.font = `500 21px ${fonts.sans}`;
  ctx.fillStyle = 'rgba(216, 191, 196, 0.85)';
  ctx.fillText(
    'Mã chỉ hiển thị đúng một lần duy nhất khi tạo phòng',
    OWNER_SHOT_WIDTH / 2,
    codeBoxY + codeBoxH - 26
  );

  // 6. Room URL & Slug Info Panel
  const infoBoxY = codeBoxY + codeBoxH + 34;
  ctx.font = `500 25px ${fonts.mono}`;
  const urlLines = wrapTextLines(ctx, meta.shareUrl, innerW - 64).slice(0, 2);
  const infoBoxH = 148 + urlLines.length * 36;

  drawRoundedRectPath(ctx, innerX, infoBoxY, innerW, infoBoxH, 28);
  ctx.fillStyle = 'rgba(20, 7, 12, 0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 193, 108, 0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `700 21px ${fonts.sans}`;
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('ĐƯỜNG DẪN GIAN PHÒNG TẾT', innerX + 32, infoBoxY + 26);

  ctx.font = `500 25px ${fonts.mono}`;
  ctx.fillStyle = '#fff6e5';
  let urlCursorY = infoBoxY + 62;
  for (const line of urlLines) {
    ctx.fillText(line, innerX + 32, urlCursorY);
    urlCursorY += 36;
  }

  // Hairline inside info box
  const metaRowY = infoBoxY + infoBoxH - 58;
  ctx.fillStyle = 'rgba(245, 193, 108, 0.16)';
  ctx.fillRect(innerX + 32, metaRowY - 14, innerW - 64, 1.5);

  ctx.font = `500 22px ${fonts.sans}`;
  ctx.fillStyle = '#d8bfc4';
  ctx.fillText(`Mã nhà: ${params.slug}`, innerX + 32, metaRowY);

  if (meta.capturedAtLabel) {
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(216, 191, 196, 0.8)';
    ctx.fillText(`Chụp lúc ${meta.capturedAtLabel}`, innerX + innerW - 32, metaRowY);
  }

  // 7. Amber Security Warning Callout pinned cleanly near bottom of card
  const warnBoxH = 154;
  const warnBoxY = cardY + cardH - 64 - warnBoxH;

  drawRoundedRectPath(ctx, innerX, warnBoxY, innerW, warnBoxH, 24);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.12)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(252, 211, 77, 0.34)';
  ctx.lineWidth = 2;
  ctx.stroke();

  drawShieldAlertIcon(ctx, innerX + 46, warnBoxY + 52, 42);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `500 23px ${fonts.sans}`;
  ctx.fillStyle = '#ffe7b8';
  const warnLines = wrapTextLines(
    ctx,
    'Giữ kín ảnh này và không chia sẻ mã cho người khác. Hệ thống không lưu bản rõ; nếu làm mất mã, hãy liên hệ langtrongdat2008@gmail.com để được hỗ trợ.',
    innerW - 112
  );
  let warnY = warnBoxY + 28;
  for (const line of warnLines.slice(0, 3)) {
    ctx.fillText(line, innerX + 84, warnY);
    warnY += 34;
  }

  const { blob, dataUrl } = await canvasToPng(canvas);
  return {
    blob,
    dataUrl,
    filename: meta.filename,
  };
}

export function downloadOwnerScreenshot(image: OwnerSecretScreenshotResult): void {
  if (typeof document === 'undefined') return;
  const objectUrl = URL.createObjectURL(image.blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = image.filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 4000);
}

export function canShareOwnerScreenshotFile(): boolean {
  if (typeof navigator === 'undefined' || typeof File === 'undefined') {
    return false;
  }
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    return false;
  }
  try {
    const probe = new File([''], 'probe.png', { type: 'image/png' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export async function shareOwnerScreenshotNative(
  image: OwnerSecretScreenshotResult,
  title: string
): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!canShareOwnerScreenshotFile()) {
    return 'unsupported';
  }
  try {
    const file = new File([image.blob], image.filename, { type: 'image/png' });
    await navigator.share({
      title,
      files: [file],
    });
    return 'shared';
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return 'cancelled';
    }
    return 'unsupported';
  }
}
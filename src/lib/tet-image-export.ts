import { getCardTemplateMeta, type CardTemplateId } from '@/lib/card-templates';
import { computeMessageFontCqw } from '@/lib/card-typography';
import { loadCachedImage } from '@/lib/giao-thua';
import type { ProjectedWishMarker, RoomSnapshotResult } from '@/components/room3d/types';

export const EXPORT_WIDTH = 1080;
export const EXPORT_HEIGHT = 1920;

export interface ExportedImageResult {
  blob: Blob;
  dataUrl: string;
  filename: string;
}

export interface RenderGreetingCardOptions {
  templateId: CardTemplateId;
  recipient?: string;
  message: string;
  senderName: string;
}

export interface RenderPosterOptions {
  ownerName: string;
  snapshot: RoomSnapshotResult | null;
  fallbackRoomSrc?: string;
  hidePrivate: boolean;
  includeQr: boolean;
  qrCanvas?: HTMLCanvasElement | null;
}

function getResolvedFontFamilies(): { sans: string; serif: string } {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      sans: '"Be Vietnam Pro", system-ui, sans-serif',
      serif: '"Playfair Display", Georgia, serif',
    };
  }

  const rootStyle = window.getComputedStyle(document.documentElement);
  const bodyStyle = window.getComputedStyle(document.body);
  const sansVar = rootStyle.getPropertyValue('--font-be-vietnam-pro').trim();
  const serifVar = rootStyle.getPropertyValue('--font-playfair-display').trim();

  const sans = sansVar
    ? `${sansVar}, system-ui, sans-serif`
    : bodyStyle.fontFamily || '"Be Vietnam Pro", system-ui, sans-serif';
  const serif = serifVar
    ? `${serifVar}, Georgia, serif`
    : '"Playfair Display", Georgia, serif';

  return { sans, serif };
}

async function ensureFontsReady(): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed gracefully with available fonts.
    }
  }
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Không thể xuất dữ liệu ảnh từ Canvas.'));
        }
      },
      'image/png',
      1
    );
  });
}

function sanitizeFilenamePart(raw: string): string {
  const normalized = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return normalized.slice(0, 32) || 'tet-2027';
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

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }

    const words = trimmed.split(/\s+/);
    let currentLine = '';

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
        continue;
      }

      if (currentLine) {
        lines.push(currentLine);
        currentLine = '';
      }

      // Handle exceptionally long unbroken tokens safely
      if (ctx.measureText(word).width <= maxWidth) {
        currentLine = word;
      } else {
        let chunk = '';
        for (const char of word) {
          const next = chunk + char;
          if (ctx.measureText(next).width > maxWidth && chunk) {
            lines.push(chunk);
            chunk = char;
          } else {
            chunk = next;
          }
        }
        currentLine = chunk;
      }
    }

    if (currentLine) {
      lines.push(currentLine);
    }
  }

  return lines;
}

function truncateTextToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) {
    return text;
  }
  let end = text.length;
  while (end > 1 && ctx.measureText(`${text.slice(0, end)}…`).width > maxWidth) {
    end -= 1;
  }
  return `${text.slice(0, end).trimEnd()}…`;
}

/**
 * Renders a crisp 1080×1920 (9:16 HD) PNG of an individual Tet greeting card,
 * matching `TetGreetingCard.tsx` geometry and calibrated template typography.
 */
export async function renderGreetingCardPng(
  options: RenderGreetingCardOptions
): Promise<ExportedImageResult> {
  await ensureFontsReady();
  const fonts = getResolvedFontFamilies();
  const meta = getCardTemplateMeta(options.templateId);
  const bgImage = await loadCachedImage(meta.imageSrc);

  const canvas = document.createElement('canvas');
  canvas.width = EXPORT_WIDTH;
  canvas.height = EXPORT_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ Canvas 2D.');
  }

  // 1. Background 9:16 greeting artwork
  ctx.drawImage(bgImage, 0, 0, EXPORT_WIDTH, EXPORT_HEIGHT);

  // 2. Calibrated parchment text box
  const boxX = (meta.textBox.left / 100) * EXPORT_WIDTH;
  const boxY = (meta.textBox.top / 100) * EXPORT_HEIGHT;
  const boxW = (meta.textBox.width / 100) * EXPORT_WIDTH;
  const boxH = (meta.textBox.height / 100) * EXPORT_HEIGHT;
  const padX = boxW * 0.035;
  const padY = boxH * 0.026;

  const innerX = boxX + padX;
  const innerY = boxY + padY;
  const innerW = boxW - padX * 2;
  const innerH = boxH - padY * 2;

  const isCompactBox = meta.textBox.height < 26;
  const headerPx = ((isCompactBox ? 3.2 : 3.6) / 100) * EXPORT_WIDTH;
  const signaturePx = ((isCompactBox ? 3.35 : 3.8) / 100) * EXPORT_WIDTH;

  ctx.save();
  ctx.beginPath();
  ctx.rect(boxX, boxY, boxW, boxH);
  ctx.clip();

  let topCursor = innerY;
  let bottomCursor = innerY + innerH;

  // 3. Recipient header
  const recipient = options.recipient?.trim();
  if (recipient) {
    ctx.font = `italic 700 ${headerPx}px ${fonts.serif}`;
    ctx.fillStyle = meta.inkAccent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const headerText = truncateTextToWidth(ctx, `Thân gửi ${recipient},`, innerW);
    ctx.fillText(headerText, innerX + innerW / 2, topCursor);

    const headerLineHeight = headerPx * 1.28;
    const dividerY = topCursor + headerLineHeight + boxH * 0.018;
    ctx.fillStyle = meta.inkDivider;
    const dividerW = innerW * 0.4;
    ctx.fillRect(innerX + (innerW - dividerW) / 2, dividerY, dividerW, 2);

    topCursor = dividerY + boxH * 0.024;
  }

  // 4. Sender signature at bottom right
  const sender = options.senderName.trim();
  if (sender) {
    ctx.font = `italic 700 ${signaturePx}px ${fonts.serif}`;
    ctx.fillStyle = meta.inkAccent;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    const sigText = truncateTextToWidth(ctx, `— ${sender}`, innerW);
    ctx.fillText(sigText, innerX + innerW, bottomCursor);

    const sigLineHeight = signaturePx * 1.28;
    const dividerY = bottomCursor - sigLineHeight - boxH * 0.018;
    ctx.fillStyle = meta.inkDivider;
    const dividerW = innerW * 0.32;
    ctx.fillRect(innerX + innerW - dividerW, dividerY, dividerW, 2);

    bottomCursor = dividerY - boxH * 0.024;
  }

  // 5. Wish message centered vertically inside remaining area (auto-fit down if needed)
  const availH = Math.max(40, bottomCursor - topCursor);
  const baseMetrics = computeMessageFontCqw(
    options.message,
    meta.textBox.width,
    meta.textBox.height
  );

  let fontPx = (baseMetrics.fontSizeCqw / 100) * EXPORT_WIDTH;
  const lineHeightRatio = baseMetrics.lineHeight;
  let lines: string[] = [];

  for (let attempt = 0; attempt < 14; attempt += 1) {
    ctx.font = `500 ${fontPx}px ${fonts.sans}`;
    lines = wrapTextLines(ctx, options.message, innerW);
    const totalH = lines.length * fontPx * lineHeightRatio;
    if (totalH <= availH || fontPx <= 21) {
      break;
    }
    fontPx *= 0.92;
  }

  const stepY = fontPx * lineHeightRatio;
  const blockH = lines.length * stepY;
  const startY = topCursor + Math.max(0, (availH - blockH) / 2) + stepY * 0.5;

  ctx.fillStyle = meta.inkColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < lines.length; i += 1) {
    const lineY = startY + i * stepY;
    if (lineY > bottomCursor + fontPx * 0.2) break;
    ctx.fillText(lines[i], innerX + innerW / 2, lineY);
  }

  ctx.restore();

  const blob = await canvasToBlob(canvas);
  const dataUrl = canvas.toDataURL('image/png');
  const filename = `thiep-tet-${sanitizeFilenamePart(sender || 'chuc-tet')}-2027.png`;

  return { blob, dataUrl, filename };
}

interface PlacedPosterLabel {
  text: string;
  anchorX: number;
  anchorY: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Gently separates overlapping miniature sender pills above 3D items while
 * keeping every label anchored close to its item and inside the room frame.
 */
export function resolvePosterLabelCollisions(
  labels: PlacedPosterLabel[],
  bounds: { left: number; top: number; right: number; bottom: number }
): PlacedPosterLabel[] {
  const result = labels.map((item) => ({ ...item }));
  const padGap = 6;

  // Clamp initial positions cleanly inside frame
  for (const label of result) {
    label.x = Math.max(
      bounds.left + label.w / 2,
      Math.min(bounds.right - label.w / 2, label.x)
    );
    label.y = Math.max(
      bounds.top + label.h / 2,
      Math.min(bounds.bottom - label.h / 2, label.y)
    );
  }

  for (let iter = 0; iter < 16; iter += 1) {
    let movedAny = false;
    for (let i = 0; i < result.length; i += 1) {
      for (let j = i + 1; j < result.length; j += 1) {
        const a = result[i];
        const b = result[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDistX = (a.w + b.w) / 2 + padGap;
        const minDistY = (a.h + b.h) / 2 + padGap;

        const overlapX = minDistX - Math.abs(dx);
        const overlapY = minDistY - Math.abs(dy);

        if (overlapX > 0 && overlapY > 0) {
          movedAny = true;
          // Prefer vertical lift first so names stay horizontally aligned above their item
          if (overlapY <= overlapX * 1.35) {
            const pushY = overlapY * 0.55;
            if (dy >= 0) {
              a.y -= pushY;
              b.y += pushY;
            } else {
              a.y += pushY;
              b.y -= pushY;
            }
          } else {
            const pushX = overlapX * 0.52;
            if (dx >= 0) {
              a.x -= pushX;
              b.x += pushX;
            } else {
              a.x += pushX;
              b.x -= pushX;
            }
          }

          a.x = Math.max(
            bounds.left + a.w / 2,
            Math.min(bounds.right - a.w / 2, a.x)
          );
          a.y = Math.max(
            bounds.top + a.h / 2,
            Math.min(bounds.bottom - a.h / 2, a.y)
          );
          b.x = Math.max(
            bounds.left + b.w / 2,
            Math.min(bounds.right - b.w / 2, b.x)
          );
          b.y = Math.max(
            bounds.top + b.h / 2,
            Math.min(bounds.bottom - b.h / 2, b.y)
          );
        }
      }
    }
    if (!movedAny) break;
  }

  return result;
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

/**
 * Renders the minimalist 1080×1920 (9:16) Giao Thừa Poster featuring:
 * - Captured 3D living room as the hero centerpiece
 * - Tiny, clean sender name pills right above each 3D item (respecting hidePrivate)
 * - Strictly ONLY: Owner name + "Xuân Đinh Mùi 2027" + optional Room QR code
 */
export async function renderGiaoThuaPosterPng(
  options: RenderPosterOptions
): Promise<ExportedImageResult> {
  await ensureFontsReady();
  const fonts = getResolvedFontFamilies();

  const canvas = document.createElement('canvas');
  canvas.width = EXPORT_WIDTH;
  canvas.height = EXPORT_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ Canvas 2D.');
  }

  // 1. Deep nocturnal lacquer background
  const bgGrad = ctx.createLinearGradient(0, 0, EXPORT_WIDTH, EXPORT_HEIGHT);
  bgGrad.addColorStop(0, '#190a12');
  bgGrad.addColorStop(0.48, '#2b101b');
  bgGrad.addColorStop(1, '#12060c');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, EXPORT_WIDTH, EXPORT_HEIGHT);

  // Subtle ambient warm lantern halos
  const topGlow = ctx.createRadialGradient(
    EXPORT_WIDTH * 0.5,
    180,
    20,
    EXPORT_WIDTH * 0.5,
    220,
    620
  );
  topGlow.addColorStop(0, 'rgba(245, 193, 108, 0.2)');
  topGlow.addColorStop(1, 'rgba(245, 193, 108, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, EXPORT_WIDTH, 900);

  const bottomGlow = ctx.createRadialGradient(
    EXPORT_WIDTH * 0.5,
    EXPORT_HEIGHT - 160,
    20,
    EXPORT_WIDTH * 0.5,
    EXPORT_HEIGHT - 160,
    560
  );
  bottomGlow.addColorStop(0, 'rgba(214, 40, 40, 0.18)');
  bottomGlow.addColorStop(1, 'rgba(214, 40, 40, 0)');
  ctx.fillStyle = bottomGlow;
  ctx.fillRect(0, EXPORT_HEIGHT - 800, EXPORT_WIDTH, 800);

  // Delicate outer gold double frame
  ctx.strokeStyle = 'rgba(245, 193, 108, 0.32)';
  ctx.lineWidth = 2;
  drawRoundedRectPath(ctx, 26, 26, EXPORT_WIDTH - 52, EXPORT_HEIGHT - 52, 42);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 217, 138, 0.65)';
  ctx.fillStyle = 'rgba(255, 217, 138, 0.72)';
  ctx.lineWidth = 2.5;
  drawCornerFlourish(ctx, 48, 48, 1, 1);
  drawCornerFlourish(ctx, EXPORT_WIDTH - 48, 48, -1, 1);
  drawCornerFlourish(ctx, 48, EXPORT_HEIGHT - 48, 1, -1);
  drawCornerFlourish(ctx, EXPORT_WIDTH - 48, EXPORT_HEIGHT - 48, -1, -1);

  // 2. Minimalist Header — ONLY "Xuân Đinh Mùi 2027" + Owner Name
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Ornamental gold hairline + diamond
  ctx.strokeStyle = 'rgba(245, 193, 108, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(EXPORT_WIDTH / 2 - 140, 86);
  ctx.lineTo(EXPORT_WIDTH / 2 - 18, 86);
  ctx.moveTo(EXPORT_WIDTH / 2 + 18, 86);
  ctx.lineTo(EXPORT_WIDTH / 2 + 140, 86);
  ctx.stroke();

  ctx.fillStyle = '#ffd98a';
  ctx.save();
  ctx.translate(EXPORT_WIDTH / 2, 86);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-5, -5, 10, 10);
  ctx.restore();

  // "Xuân Đinh Mùi 2027"
  ctx.font = `600 36px ${fonts.serif}`;
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('Xuân Đinh Mùi 2027', EXPORT_WIDTH / 2, 134);

  // Owner name (auto-fits cleanly for long Vietnamese names)
  const cleanOwner = options.ownerName.trim() || 'Gia chủ';
  let ownerFontSize = 62;
  const maxOwnerWidth = EXPORT_WIDTH - 140;
  while (ownerFontSize > 38) {
    ctx.font = `700 ${ownerFontSize}px ${fonts.serif}`;
    if (ctx.measureText(cleanOwner).width <= maxOwnerWidth) {
      break;
    }
    ownerFontSize -= 3;
  }
  ctx.fillStyle = '#fff6e5';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 18;
  ctx.fillText(
    truncateTextToWidth(ctx, cleanOwner, maxOwnerWidth),
    EXPORT_WIDTH / 2,
    206
  );
  ctx.shadowBlur = 0;

  // 3. Hero 3D Room Showcase Frame
  const hasQr = Boolean(options.includeQr && options.qrCanvas);
  const frameX = 52;
  const frameY = 264;
  const frameW = EXPORT_WIDTH - frameX * 2; // 976
  const frameH = hasQr ? 1340 : 1564;

  ctx.save();
  drawRoundedRectPath(ctx, frameX, frameY, frameW, frameH, 34);
  ctx.clip();

  // Seamless studio room background inside frame
  const roomBg = ctx.createRadialGradient(
    frameX + frameW * 0.5,
    frameY + frameH * 0.46,
    40,
    frameX + frameW * 0.5,
    frameY + frameH * 0.5,
    frameH * 0.65
  );
  roomBg.addColorStop(0, '#301420');
  roomBg.addColorStop(0.55, '#1f0d15');
  roomBg.addColorStop(1, '#14080e');
  ctx.fillStyle = roomBg;
  ctx.fillRect(frameX, frameY, frameW, frameH);

  // Load 3D room snapshot or fallback poster
  let roomImg: HTMLImageElement | null = null;
  const roomSrc = options.snapshot?.dataUrl ?? options.fallbackRoomSrc ?? '/preview-room-v2.jpg';
  try {
    roomImg = await loadCachedImage(roomSrc);
  } catch {
    roomImg = null;
  }

  const visibleMarkers: ProjectedWishMarker[] = (options.snapshot?.markers ?? []).filter(
    (marker) => (options.hidePrivate ? marker.isPublic : true)
  );

  let drawX = frameX;
  let drawY = frameY;
  let drawW = frameW;
  let drawH = frameH;

  if (roomImg && roomImg.naturalWidth > 0 && roomImg.naturalHeight > 0) {
    const imgW = roomImg.naturalWidth;
    const imgH = roomImg.naturalHeight;
    const imgAspect = imgW / imgH;

    // Determine the safe bounding box of the 3D living room + all markers
    let minX = imgAspect > 1.05 ? 0.16 : 0.02;
    let maxX = imgAspect > 1.05 ? 0.84 : 0.98;
    let minY = 0.1;
    let maxY = 0.9;

    for (const marker of visibleMarkers) {
      if (marker.x >= 0 && marker.x <= 1 && marker.y >= 0 && marker.y <= 1) {
        minX = Math.min(minX, Math.max(0, marker.x - 0.08));
        maxX = Math.max(maxX, Math.min(1, marker.x + 0.08));
        minY = Math.min(minY, Math.max(0, marker.y - 0.08));
        maxY = Math.max(maxY, Math.min(1, marker.y + 0.08));
      }
    }

    const regionW = Math.max(0.4, maxX - minX);
    const regionH = Math.max(0.4, maxY - minY);

    // Fit the safe room region tightly while filling the poster generously
    const scaleX = frameW / (imgW * regionW);
    const scaleY = frameH / (imgH * regionH);
    const coverScale = Math.max(frameW / imgW, frameH / imgH);
    const safeRegionScale = Math.min(scaleX, scaleY);
    const scale =
      imgAspect <= 0.85
        ? Math.min(coverScale * 1.12, safeRegionScale * 1.12)
        : safeRegionScale;

    drawW = imgW * scale;
    drawH = imgH * scale;
    const centerNormX = (minX + maxX) / 2;
    const centerNormY = (minY + maxY) / 2;
    drawX = frameX + frameW / 2 - centerNormX * drawW;
    drawY = frameY + frameH / 2 - centerNormY * drawH;

    // Avoid blank gaps if image is larger than frame
    if (drawW >= frameW) {
      drawX = Math.min(frameX, Math.max(frameX + frameW - drawW, drawX));
    }
    if (drawH >= frameH) {
      drawY = Math.min(frameY, Math.max(frameY + frameH - drawH, drawY));
    }

    ctx.drawImage(roomImg, drawX, drawY, drawW, drawH);

    // Subtle edge vignette inside frame for studio depth
    const vignette = ctx.createRadialGradient(
      frameX + frameW / 2,
      frameY + frameH / 2,
      frameW * 0.34,
      frameX + frameW / 2,
      frameY + frameH / 2,
      frameH * 0.62
    );
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(18, 6, 12, 0.34)');
    ctx.fillStyle = vignette;
    ctx.fillRect(frameX, frameY, frameW, frameH);

    // 4. Tiny non-obscuring sender name pills directly above each 3D Tet item
    if (visibleMarkers.length > 0) {
      const labelFontPx = visibleMarkers.length > 16 ? 15 : 16;
      const pillH = visibleMarkers.length > 16 ? 22 : 24;
      const pillPadX = 9;
      const maxPillW = 148;
      ctx.font = `600 ${labelFontPx}px ${fonts.sans}`;

      const rawLabels: PlacedPosterLabel[] = [];
      for (const marker of visibleMarkers) {
        if (marker.x < -0.05 || marker.x > 1.05 || marker.y < -0.05 || marker.y > 1.05) {
          continue;
        }
        const anchorX = drawX + marker.x * drawW;
        const anchorY = drawY + marker.y * drawH;
        if (
          anchorX < frameX + 8 ||
          anchorX > frameX + frameW - 8 ||
          anchorY < frameY + 8 ||
          anchorY > frameY + frameH - 8
        ) {
          continue;
        }

        const displayName = truncateTextToWidth(
          ctx,
          marker.senderName.trim() || 'Người chúc',
          maxPillW - pillPadX * 2
        );
        const textW = ctx.measureText(displayName).width;
        const w = Math.min(maxPillW, Math.ceil(textW + pillPadX * 2));

        rawLabels.push({
          text: displayName,
          anchorX,
          anchorY,
          x: anchorX,
          y: anchorY - pillH * 0.62,
          w,
          h: pillH,
        });
      }

      rawLabels.sort((a, b) => a.anchorY - b.anchorY);
      const placed = resolvePosterLabelCollisions(rawLabels, {
        left: frameX + 14,
        top: frameY + 14,
        right: frameX + frameW - 14,
        bottom: frameY + frameH - 14,
      });

      // Draw whisper-thin connector lines first (only when collision-nudged away from anchor)
      for (const label of placed) {
        const dist = Math.hypot(
          label.x - label.anchorX,
          label.y + label.h / 2 - label.anchorY
        );
        if (dist > 14) {
          ctx.strokeStyle = 'rgba(255, 224, 150, 0.55)';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(label.anchorX, label.anchorY);
          ctx.lineTo(label.x, label.y + label.h / 2);
          ctx.stroke();
        }

        // Tiny gold anchor pin dot above item
        ctx.fillStyle = 'rgba(255, 217, 138, 0.9)';
        ctx.beginPath();
        ctx.arc(label.anchorX, label.anchorY, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw compact miniature pills
      ctx.font = `600 ${labelFontPx}px ${fonts.sans}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (const label of placed) {
        const left = label.x - label.w / 2;
        const top = label.y - label.h / 2;

        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.36)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 2;
        drawRoundedRectPath(ctx, left, top, label.w, label.h, label.h / 2);
        ctx.fillStyle = 'rgba(255, 248, 232, 0.88)';
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = 'rgba(218, 158, 66, 0.85)';
        ctx.lineWidth = 1.25;
        drawRoundedRectPath(ctx, left, top, label.w, label.h, label.h / 2);
        ctx.stroke();

        ctx.fillStyle = '#5c1814';
        ctx.fillText(label.text, label.x, label.y + 0.5);
      }
    }
  }

  ctx.restore();

  // Golden border around 3D room showcase
  ctx.strokeStyle = 'rgba(245, 193, 108, 0.52)';
  ctx.lineWidth = 2.5;
  drawRoundedRectPath(ctx, frameX, frameY, frameW, frameH, 34);
  ctx.stroke();

  // 5. Optional crisp Room QR plate centered cleanly below the 3D frame
  if (hasQr && options.qrCanvas) {
    const qrBoxSize = 216;
    const qrBoxX = (EXPORT_WIDTH - qrBoxSize) / 2;
    const qrBoxY = frameY + frameH + 42;
    const qrPad = 18;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    drawRoundedRectPath(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 26);
    ctx.fillStyle = '#fffaf0';
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(245, 193, 108, 0.85)';
    ctx.lineWidth = 3;
    drawRoundedRectPath(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 26);
    ctx.stroke();

    ctx.drawImage(
      options.qrCanvas,
      qrBoxX + qrPad,
      qrBoxY + qrPad,
      qrBoxSize - qrPad * 2,
      qrBoxSize - qrPad * 2
    );
  }

  const blob = await canvasToBlob(canvas);
  const dataUrl = canvas.toDataURL('image/png');
  const filename = `giao-thua-2027-${sanitizeFilenamePart(cleanOwner)}.png`;

  return { blob, dataUrl, filename };
}

export function canUseNativeFileShare(): boolean {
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

export async function shareImageFileNative(
  image: ExportedImageResult,
  title: string
): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!canUseNativeFileShare()) {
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

export function downloadImageFile(image: ExportedImageResult): void {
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
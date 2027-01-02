/**
 * High-craft 60fps 2D Canvas renderer for the Midnight Fireworks & Dot-Matrix Sky Intro.
 * Pre-bakes soft optical bloom sprites (zero shadowBlur in hot loops) for smooth phone performance.
 */

export interface DotParticle {
  tx: number;
  ty: number;
  sx: number;
  sy: number;
  vx: number;
  vy: number;
  phase: number;
  charIndex: number;
}

export interface SampledTextBlock {
  dots: DotParticle[];
  charRightEdges: number[];
  centerY: number;
  height: number;
  minX: number;
  maxX: number;
  gridStep: number;
}

export interface StarPoint {
  xRatio: number;
  yRatio: number;
  r: number;
  alpha: number;
  phase: number;
}

interface BuildingWindow {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

export interface CityBuilding {
  x: number;
  w: number;
  h: number;
  windows: BuildingWindow[];
}

export interface BurstRay {
  dx: number;
  dy: number;
  speedMul: number;
  colorIdx: number;
  phase: number;
  sizeMul: number;
  gravityMul: number;
}

export interface WaterLight {
  x: number;
  spread: number;
  color: string;
  alpha: number;
}

const PREBAKED_SPRITE_COLORS = [
  '#f59e0b', '#fbbf24', '#ffd166', '#ffaa2b', '#fff7d6', '#f1f5f9',
  '#38bdf8', '#0ea5e9', '#7dd3fc', '#e0f2fe', '#4ade80', '#86efac',
  '#dcfce7', '#fb7185', '#f472b6', '#ffe4e6', '#c084fc', '#e879f9',
  '#fae8ff', '#2dd4bf', '#5eead4', '#ccfbf1', '#fb923c', '#fdba74',
  '#ffedd5', '#a78bfa', '#c4b5fd', '#ede9fe', '#facc15', '#fde047',
  '#fde68a', '#fef08a', '#fffbeb', '#ffffff', '#67e8f9', '#ecfeff',
  '#fff1f2', '#f5d0fe', '#fef9c3', '#fda4af', '#60a5fa', '#93c5fd',
  '#eff6ff', '#fef3c7', '#f0fdfa',
] as const;

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function easeOutCubic(t: number): number {
  const p = 1 - clamp01(t);
  return 1 - p * p * p;
}

function createGlowSprite(hex: string): HTMLCanvasElement {
  const size = 28;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;

  const half = size / 2;
  // Tight crisp center + gentle delicate optical halo so LED dots stay individual
  const grad = g.createRadialGradient(half, half, 0.2, half, half, half);
  grad.addColorStop(0, hex);
  grad.addColorStop(0.28, `${hex}cc`);
  grad.addColorStop(0.55, `${hex}38`);
  grad.addColorStop(1, `${hex}00`);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

export function createSpriteAtlas(): (hex: string) => HTMLCanvasElement {
  const map = new Map<string, HTMLCanvasElement>();
  for (const hex of PREBAKED_SPRITE_COLORS) {
    map.set(hex, createGlowSprite(hex));
  }
  return (hex: string) => {
    const existing = map.get(hex);
    if (existing) return existing;
    const created = createGlowSprite(hex);
    map.set(hex, created);
    return created;
  };
}

export function buildStarfield(count = 58, seed = 8882027): StarPoint[] {
  const rand = mulberry32(seed);
  return Array.from({ length: count }, () => ({
    xRatio: rand(),
    yRatio: rand() * 0.72,
    r: 0.65 + rand() * 1.15,
    alpha: 0.16 + rand() * 0.42,
    phase: rand() * Math.PI * 2,
  }));
}

export function buildSphericalBurstRays(
  count: number,
  seed: number,
  paletteLength: number,
  volumetricFill = false
): BurstRay[] {
  const rand = mulberry32(seed);
  const rays: BurstRay[] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < count; i += 1) {
    const z = 1 - ((i + 0.5) / count) * 2;
    const radiusXY = Math.sqrt(Math.max(0, 1 - z * z));
    const theta = goldenAngle * i + (rand() - 0.5) * 0.24;

    rays.push({
      dx: Math.cos(theta) * radiusXY,
      dy: Math.sin(theta) * radiusXY * 0.94 + z * 0.24,
      speedMul: volumetricFill ? 0.34 + Math.pow(rand(), 0.72) * 0.82 : 0.68 + rand() * 0.48,
      colorIdx: Math.floor(rand() * paletteLength),
      phase: rand() * Math.PI * 2,
      sizeMul: 0.68 + rand() * 0.62,
      gravityMul: 0.72 + rand() * 0.58,
    });
  }
  return rays;
}

export function buildSkylineBuildings(
  width: number,
  horizonY: number,
  skyHeight: number
): CityBuilding[] {
  const rand = mulberry32(20270206);
  const buildings: CityBuilding[] = [];
  let x = -4;

  while (x < width + 10) {
    const centerRatio = (x + 12) / Math.max(1, width);
    const distFromCenter = Math.abs(centerRatio - 0.5) * 2;
    const maxH =
      skyHeight *
      (distFromCenter > 0.56
        ? 0.075 + distFromCenter * 0.12
        : 0.022 + distFromCenter * 0.05);
    const w = Math.max(12, Math.floor(14 + rand() * 24));
    const h = Math.max(8, Math.floor(maxH * (0.48 + rand() * 0.65)));

    const windows: BuildingWindow[] = [];
    const cols = Math.max(1, Math.floor((w - 5) / 5));
    const rows = Math.max(1, Math.floor((h - 6) / 6));
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (rand() < 0.26) {
          windows.push({
            x: x + 3 + c * 5,
            y: horizonY - h + 4 + r * 6,
            w: 2,
            h: 2.5,
            color:
              rand() > 0.22
                ? 'rgba(253, 224, 128, 0.72)'
                : 'rgba(186, 230, 253, 0.45)',
          });
        }
      }
    }

    buildings.push({ x, w, h, windows });
    x += w + Math.floor(rand() * 4);
  }
  return buildings;
}

export function sampleDotMatrixText(options: {
  text: string;
  fontFamily: string;
  fontWeight: number;
  fontSize: number;
  centerX: number;
  centerY: number;
  maxWidth: number;
  gridStep: number;
  scatterRadius: number;
  scatterCenterX?: number;
  scatterCenterY?: number;
  seed: number;
  letterSpacing?: number;
}): SampledTextBlock {
  const {
    text,
    fontFamily,
    fontWeight,
    centerX,
    centerY,
    maxWidth,
    gridStep,
    scatterRadius,
    seed,
    letterSpacing = 0,
  } = options;

  let fontSize = options.fontSize;
  const off = document.createElement('canvas');
  const ctx = off.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return {
      dots: [],
      charRightEdges: [],
      centerY,
      height: fontSize,
      minX: centerX,
      maxX: centerX,
      gridStep,
    };
  }

  const measureWithSpacing = (str: string, fSize: number): number => {
    ctx.font = `${fontWeight} ${fSize}px ${fontFamily}`;
    if (letterSpacing <= 0 || str.length <= 1) {
      return ctx.measureText(str).width;
    }
    let total = 0;
    for (let i = 0; i < str.length; i += 1) {
      total += ctx.measureText(str[i]).width;
      if (i < str.length - 1) total += letterSpacing;
    }
    return total;
  };

  let measuredWidth = measureWithSpacing(text, fontSize);
  if (measuredWidth > maxWidth && measuredWidth > 1) {
    fontSize = Math.max(12, Math.floor(fontSize * (maxWidth / measuredWidth)));
    measuredWidth = measureWithSpacing(text, fontSize);
  }

  const padX = Math.ceil(fontSize * 0.45);
  const padY = Math.ceil(fontSize * 0.65);
  const canvasW = Math.max(16, Math.ceil(measuredWidth + padX * 2));
  const canvasH = Math.max(16, Math.ceil(fontSize * 1.45 + padY * 2));

  off.width = canvasW;
  off.height = canvasH;

  ctx.clearRect(0, 0, canvasW, canvasH);
  ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const drawStartX = (canvasW - measuredWidth) / 2;
  const drawMidY = canvasH / 2 + fontSize * 0.04;

  const charRightEdges: number[] = [];
  if (letterSpacing > 0) {
    let cursorX = drawStartX;
    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      ctx.fillText(ch, cursorX, drawMidY);
      const chW = ctx.measureText(ch).width;
      cursorX += chW + (i < text.length - 1 ? letterSpacing : 0);
      charRightEdges.push(centerX - canvasW / 2 + cursorX);
    }
  } else {
    ctx.fillText(text, drawStartX, drawMidY);
    for (let i = 0; i < text.length; i += 1) {
      const prefixW = ctx.measureText(text.slice(0, i + 1)).width;
      charRightEdges.push(centerX - canvasW / 2 + drawStartX + prefixW);
    }
  }

  const imgData = ctx.getImageData(0, 0, canvasW, canvasH).data;
  const rand = mulberry32(seed);
  const dots: DotParticle[] = [];
  const step = Math.max(2.05, gridStep);
  const originLeft = centerX - canvasW / 2;
  const originTop = centerY - canvasH / 2;

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;

  for (let py = step * 0.5; py < canvasH; py += step) {
    const iy = Math.min(canvasH - 1, Math.floor(py));
    for (let px = step * 0.5; px < canvasW; px += step) {
      const ix = Math.min(canvasW - 1, Math.floor(px));
      const alpha = imgData[(iy * canvasW + ix) * 4 + 3];
      if (alpha < 102) continue;

      const tx = originLeft + px;
      const ty = originTop + py;
      if (tx < minX) minX = tx;
      if (tx > maxX) maxX = tx;

      let charIndex = text.length - 1;
      for (let ci = 0; ci < charRightEdges.length; ci += 1) {
        if (tx <= charRightEdges[ci] + step * 0.35) {
          charIndex = ci;
          break;
        }
      }

      const angle = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * scatterRadius;
      const scx = options.scatterCenterX ?? tx;
      const scy = options.scatterCenterY ?? ty;

      dots.push({
        tx,
        ty,
        sx: scx + Math.cos(angle) * dist,
        sy: scy + Math.sin(angle) * dist,
        vx: (rand() - 0.5) * 34 + (tx - centerX) * 0.16,
        vy: -14 + rand() * 52,
        phase: rand() * Math.PI * 2,
        charIndex,
      });
    }
  }

  return {
    dots,
    charRightEdges,
    centerY,
    height: fontSize * 1.05,
    minX: Number.isFinite(minX) ? minX : centerX,
    maxX: Number.isFinite(maxX) ? maxX : centerX,
    gridStep: step,
  };
}

export function drawCityBridgeAndWater(params: {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  horizonY: number;
  stageLeft: number;
  stageWidth: number;
  isMobile: boolean;
  stars: readonly StarPoint[];
  buildings: readonly CityBuilding[];
  elapsedVisualSec: number;
  skyFlashAlpha: number;
  waterLights: readonly WaterLight[];
}): void {
  const {
    ctx,
    width,
    height,
    horizonY,
    stageLeft,
    stageWidth,
    isMobile,
    stars,
    buildings,
    elapsedVisualSec,
    skyFlashAlpha,
    waterLights,
  } = params;

  // 1. Night sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, '#02040b');
  skyGrad.addColorStop(0.6, '#050b19');
  skyGrad.addColorStop(1, '#091225');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, horizonY + 2);

  if (skyFlashAlpha > 0.005) {
    const bloom = ctx.createRadialGradient(
      width * 0.5,
      horizonY * 0.42,
      10,
      width * 0.5,
      horizonY * 0.45,
      Math.max(width, horizonY) * 0.72
    );
    bloom.addColorStop(0, `rgba(255, 206, 108, ${skyFlashAlpha * 0.2})`);
    bloom.addColorStop(0.55, `rgba(255, 168, 76, ${skyFlashAlpha * 0.07})`);
    bloom.addColorStop(1, 'rgba(255, 168, 76, 0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, width, horizonY);
  }

  // 2. Subtle twinkling stars
  for (let i = 0; i < stars.length; i += 1) {
    const s = stars[i];
    const twinkle = 0.62 + 0.38 * Math.sin(elapsedVisualSec * 1.4 + s.phase);
    ctx.fillStyle = `rgba(226, 238, 255, ${(s.alpha * twinkle).toFixed(3)})`;
    ctx.fillRect(s.xRatio * width, s.yRatio * horizonY, s.r, s.r);
  }

  // 3. City skyline silhouettes + warm office windows
  for (let i = 0; i < buildings.length; i += 1) {
    const b = buildings[i];
    ctx.fillStyle = '#060c1b';
    ctx.fillRect(b.x, horizonY - b.h, b.w, b.h);
    for (let wIdx = 0; wIdx < b.windows.length; wIdx += 1) {
      const win = b.windows[wIdx];
      ctx.fillStyle = win.color;
      ctx.fillRect(win.x, win.y, win.w, win.h);
    }
  }

  // 4. Water surface
  const waterH = Math.max(1, height - horizonY);
  const waterGrad = ctx.createLinearGradient(0, horizonY, 0, height);
  waterGrad.addColorStop(0, '#061124');
  waterGrad.addColorStop(0.55, '#030814');
  waterGrad.addColorStop(1, '#02050d');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, horizonY, width, waterH);

  ctx.fillStyle = 'rgba(125, 211, 252, 0.032)';
  for (let wy = 3; wy < waterH; wy += 4) {
    ctx.fillRect(0, horizonY + wy, width, 1);
  }

  // 5. Organic feathered rippled water reflections from fireworks & glowing sky text
  if (waterLights.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rippleRows = isMobile ? 14 : 18;
    for (let li = 0; li < waterLights.length; li += 1) {
      const light = waterLights[li];
      if (light.alpha <= 0.01) continue;
      for (let r = 0; r < rippleRows; r += 1) {
        const frac = (r + 0.5) / rippleRows;
        const ry = horizonY + 3 + Math.pow(frac, 1.15) * (waterH * 0.78);
        const waveOffset =
          Math.sin(elapsedVisualSec * 2.8 + r * 1.15 + li * 1.7) *
          (2.5 + frac * 6.5);
        const pulse = 0.55 + 0.45 * Math.sin(elapsedVisualSec * 3.7 + r * 2.1 + li);
        const bandW = light.spread * (0.36 + frac * 0.78) * (0.78 + pulse * 0.32);
        const bx = light.x + waveOffset;
        const rowAlpha = light.alpha * (1 - frac * 0.76) * pulse;
        if (rowAlpha <= 0.008) continue;

        const g = ctx.createLinearGradient(
          bx - bandW * 0.5,
          ry,
          bx + bandW * 0.5,
          ry
        );
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(0.28, light.color);
        g.addColorStop(0.5, light.color);
        g.addColorStop(0.72, light.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');

        ctx.globalAlpha = Math.min(0.45, rowAlpha);
        ctx.fillStyle = g;
        ctx.fillRect(bx - bandW * 0.5, ry, bandW, 1.2 + frac * 1.1);
      }
    }
    ctx.restore();
  }

  // 6. Iconic Cable-Stayed Double-Pylon Suspension Bridge
  const leftPylonX = stageLeft + stageWidth * 0.24;
  const rightPylonX = stageLeft + stageWidth * 0.76;
  const pylonHeight = Math.min(horizonY * 0.225, stageWidth * 0.255);
  const pylonTopY = horizonY - pylonHeight;
  const deckY = horizonY - 4;
  const cableSpan = stageWidth * 0.235;

  const drawPylon = (px: number) => {
    const cableCount = 10;
    ctx.strokeStyle = 'rgba(165, 224, 255, 0.26)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let ci = 0; ci < cableCount; ci += 1) {
      const frac = ci / (cableCount - 1);
      const anchorY = pylonTopY + 5 + frac * (pylonHeight * 0.44);
      const spanX = (0.14 + (1 - frac) * 0.86) * cableSpan;
      ctx.moveTo(px, anchorY);
      ctx.lineTo(px - spanX, deckY);
      ctx.moveTo(px, anchorY);
      ctx.lineTo(px + spanX, deckY);
    }
    ctx.stroke();

    const baseHalf = Math.max(5.2, stageWidth * 0.016);
    const topHalf = 1.5;
    const pylonBaseY = horizonY + 5;

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.26)';
    ctx.lineWidth = 4.0;
    ctx.beginPath();
    ctx.moveTo(px - baseHalf, pylonBaseY);
    ctx.lineTo(px - topHalf, pylonTopY);
    ctx.moveTo(px + baseHalf, pylonBaseY);
    ctx.lineTo(px + topHalf, pylonTopY);
    ctx.stroke();

    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(px - baseHalf, pylonBaseY);
    ctx.lineTo(px - topHalf, pylonTopY);
    ctx.moveTo(px + baseHalf, pylonBaseY);
    ctx.lineTo(px + topHalf, pylonTopY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let rung = 1; rung <= 8; rung += 1) {
      const f = rung / 9;
      const ry = pylonTopY + f * (pylonHeight * 0.86);
      const halfW = topHalf + (baseHalf - topHalf) * f;
      ctx.moveTo(px - halfW, ry);
      ctx.lineTo(px + halfW, ry);
    }
    ctx.stroke();

    const beaconGlow = ctx.createRadialGradient(
      px,
      pylonTopY - 1,
      0.5,
      px,
      pylonTopY - 1,
      6.5
    );
    beaconGlow.addColorStop(0, 'rgba(255, 85, 85, 0.95)');
    beaconGlow.addColorStop(0.45, 'rgba(239, 68, 68, 0.32)');
    beaconGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = beaconGlow;
    ctx.beginPath();
    ctx.arc(px, pylonTopY - 1, 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ff5c5c';
    ctx.beginPath();
    ctx.arc(px, pylonTopY - 1, 1.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let wy = 4; wy < waterH * 0.56; wy += 2.6) {
      const f = wy / (waterH * 0.56);
      const jitter =
        Math.sin(elapsedVisualSec * 3.4 + wy * 0.38) * (1.8 + f * 3.5);
      const rw = baseHalf * 2.1 * (1 + f * 0.65);
      ctx.fillStyle = `rgba(56, 189, 248, ${(0.22 * (1 - f)).toFixed(3)})`;
      ctx.fillRect(px - rw * 0.5 + jitter, horizonY + wy, rw, 1.35);
    }
    ctx.restore();
  };

  drawPylon(leftPylonX);
  drawPylon(rightPylonX);

  ctx.fillStyle = 'rgba(125, 211, 252, 0.22)';
  ctx.fillRect(0, deckY - 1.5, width, 4.2);
  ctx.fillStyle = '#7dd3fc';
  ctx.fillRect(0, deckY, width, 1.4);
  ctx.fillStyle = 'rgba(186, 230, 253, 0.42)';
  ctx.fillRect(0, deckY + 2.4, width, 0.85);

  const lampStep = Math.max(14, Math.floor(stageWidth / 28));
  ctx.fillStyle = '#fef3c7';
  for (let lx = 6; lx < width; lx += lampStep) {
    ctx.fillRect(lx, deckY - 2.3, 1.8, 1.8);
  }

  const fadeH = Math.min(34, waterH * 0.45);
  const bottomFade = ctx.createLinearGradient(0, height - fadeH, 0, height);
  bottomFade.addColorStop(0, 'rgba(2, 5, 13, 0)');
  bottomFade.addColorStop(1, '#02050d');
  ctx.fillStyle = bottomFade;
  ctx.fillRect(0, height - fadeH, width, fadeH);
}

export function drawFireworkShell(params: {
  ctx: CanvasRenderingContext2D;
  getSprite: (hex: string) => HTMLCanvasElement;
  horizonY: number;
  cx: number;
  cy: number;
  age: number;
  duration: number;
  maxR: number;
  k: number;
  gravity: number;
  rays: readonly BurstRay[];
  palette: readonly string[];
  baseDotRadius: number;
  streakWindow: number;
  isGrand?: boolean;
}): void {
  const {
    ctx,
    getSprite,
    horizonY,
    cx,
    cy,
    age,
    duration,
    maxR,
    k,
    gravity,
    rays,
    palette,
    baseDotRadius,
    streakWindow,
    isGrand = false,
  } = params;
  if (age <= 0 || age >= duration) return;

  const progress = age / duration;
  const globalFade =
    progress < 0.08
      ? easeOutCubic(progress / 0.08)
      : Math.pow(
          Math.max(0, 1 - (progress - 0.08) / 0.92),
          isGrand ? 1.3 : 1.5
        );
  if (globalFade <= 0.01) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  if (age < 0.28) {
    const flashAlpha = (1 - age / 0.28) * (isGrand ? 0.65 : 0.42);
    const flashR = maxR * (0.2 + (age / 0.28) * 0.34);
    const coreSprite = getSprite(palette[palette.length - 1] ?? '#ffffff');
    ctx.globalAlpha = flashAlpha;
    ctx.drawImage(coreSprite, cx - flashR, cy - flashR, flashR * 2, flashR * 2);
  }

  const rNow = maxR * (1 - Math.exp(-k * age));
  const agePrev = Math.max(0, age - streakWindow);
  const rPrev = maxR * (1 - Math.exp(-k * agePrev));

  ctx.lineCap = 'round';

  for (let i = 0; i < rays.length; i += 1) {
    const ray = rays[i];
    const x = cx + ray.dx * rNow * ray.speedMul;
    const y =
      cy +
      ray.dy * rNow * ray.speedMul +
      0.5 * gravity * ray.gravityMul * age * age;
    if (y > horizonY + 8) continue;

    const px = cx + ray.dx * rPrev * ray.speedMul;
    const py =
      cy +
      ray.dy * rPrev * ray.speedMul +
      0.5 * gravity * ray.gravityMul * agePrev * agePrev;

    const twinkle =
      progress > 0.32 ? 0.42 + 0.58 * Math.sin(age * 9.5 + ray.phase) : 1;
    const alpha = globalFade * twinkle;
    if (alpha <= 0.02) continue;

    const color = palette[ray.colorIdx % palette.length];
    ctx.globalAlpha = alpha * (isGrand ? 0.54 : 0.64);
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(0.75, baseDotRadius * 0.42 * ray.sizeMul);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(x, y);
    ctx.stroke();

    const sprite = getSprite(color);
    const rad = baseDotRadius * ray.sizeMul * (1.15 - progress * 0.35);
    ctx.globalAlpha = Math.min(0.95, alpha * 0.88);
    ctx.drawImage(sprite, x - rad, y - rad, rad * 2, rad * 2);
  }

  ctx.restore();
}

export function drawDotMatrixBlock(params: {
  ctx: CanvasRenderingContext2D;
  getSprite: (hex: string) => HTMLCanvasElement;
  block: SampledTextBlock | null;
  color: string;
  coreColor: string;
  dotRadius: number;
  morphProgress: number;
  dissolveAge: number;
  dissolveDuration: number;
  revealCharCount?: number;
  showCursor?: boolean;
  cursorTimeSec?: number;
  alphaScale?: number;
  elapsedSec: number;
}): void {
  const {
    ctx,
    getSprite,
    block,
    color,
    coreColor,
    dotRadius,
    morphProgress,
    dissolveAge,
    dissolveDuration,
    revealCharCount,
    showCursor = false,
    cursorTimeSec = 0,
    alphaScale = 1,
    elapsedSec,
  } = params;
  if (!block || block.dots.length === 0 || alphaScale <= 0.01) return;

  const morph = easeOutCubic(morphProgress);
  const dissolveProg =
    dissolveAge > 0 ? clamp01(dissolveAge / dissolveDuration) : 0;
  const baseAlpha = alphaScale * (1 - Math.pow(dissolveProg, 1.45));
  if (baseAlpha <= 0.01) return;

  const glowSprite = getSprite(color);
  // Calibrate halo & core strictly to gridStep so each LED dot remains crisply separated!
  const stepCap = block.gridStep || 3.5;
  const crispCoreR = Math.min(dotRadius * 0.56, stepCap * 0.27);
  const haloR = Math.min(dotRadius * 1.9, stepCap * 0.72);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < block.dots.length; i += 1) {
    const d = block.dots[i];
    if (revealCharCount !== undefined && d.charIndex >= revealCharCount) {
      continue;
    }

    let x = d.sx + (d.tx - d.sx) * morph;
    let y = d.sy + (d.ty - d.sy) * morph;

    if (dissolveAge > 0) {
      x += d.vx * dissolveAge;
      y += d.vy * dissolveAge + 14 * dissolveAge * dissolveAge;
    }

    const shimmer = 0.8 + 0.2 * Math.sin(elapsedSec * 4.2 + d.phase);
    const dotAlpha = baseAlpha * shimmer;
    if (dotAlpha <= 0.02) continue;

    // Subtle colored optical glow halo around each individual dot
    ctx.globalAlpha = dotAlpha * 0.52;
    ctx.drawImage(glowSprite, x - haloR, y - haloR, haloR * 2, haloR * 2);

    // Distinct bright LED pixel core
    ctx.globalAlpha = dotAlpha * 0.96;
    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.arc(x, y, crispCoreR, 0, Math.PI * 2);
    ctx.fill();
  }

  if (
    showCursor &&
    dissolveAge <= 0 &&
    revealCharCount !== undefined &&
    block.charRightEdges.length > 0
  ) {
    const blinkOn =
      Math.floor(cursorTimeSec * 2.1) % 2 === 0 ||
      revealCharCount < block.charRightEdges.length;
    if (blinkOn) {
      const edgeIdx = Math.max(
        0,
        Math.min(block.charRightEdges.length - 1, revealCharCount - 1)
      );
      const cursorX =
        revealCharCount === 0
          ? block.minX
          : block.charRightEdges[edgeIdx] + Math.max(3, stepCap * 1.4);
      const cursorSprite = getSprite('#bae6fd');
      const rows = 9;
      const cols = 2;
      const colStep = Math.max(2.1, stepCap * 0.88);
      const rowStep = Math.max(2.2, block.height / rows);
      const topY = block.centerY - ((rows - 1) * rowStep) * 0.5;

      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const cx = cursorX + c * colStep;
          const cy = topY + r * rowStep;
          ctx.globalAlpha = baseAlpha * 0.55;
          ctx.drawImage(
            cursorSprite,
            cx - haloR * 0.9,
            cy - haloR * 0.9,
            haloR * 1.8,
            haloR * 1.8
          );
          ctx.globalAlpha = baseAlpha * 0.96;
          ctx.fillStyle = '#f0f9ff';
          ctx.beginPath();
          ctx.arc(cx, cy, crispCoreR * 0.95, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  ctx.restore();
}
'use client';

import * as THREE from 'three';
import type { HouseTheme } from '@/types/house';

const TEX_CACHE = new Map<string, THREE.CanvasTexture>();
const MAT_CACHE = new Map<string, THREE.Material>();

// ============================================================================
// SHARED LOW-POLY SCULPTED GEOMETRIES
// ============================================================================
export const UNIT_BOX_GEO = new THREE.BoxGeometry(1, 1, 1);
export const CYLINDER_GEO = new THREE.CylinderGeometry(1, 1, 1, 10);
export const TAPER_PILLAR_GEO = new THREE.CylinderGeometry(0.86, 1, 1, 10);
export const LANTERN_BODY_GEO = new THREE.SphereGeometry(1, 10, 8);
export const BLOSSOM_PUFF_GEO = new THREE.DodecahedronGeometry(1, 1);
export const GLOW_PLANE_GEO = new THREE.PlaneGeometry(1, 1);
export const THATCH_CONE_GEO = new THREE.ConeGeometry(0.92, 0.72, 8);

let cachedGableRoofGeo: THREE.BufferGeometry | null = null;
let cachedSideGableRoofGeo: THREE.BufferGeometry | null = null;
let cachedCurvedRoofGeo: THREE.BufferGeometry | null = null;
let cachedWavyFlagGeo: THREE.BufferGeometry | null = null;

/** Pitched gable roof with ridge running Left-Right along X (slopes face +Z/-Z) */
export function getFrontSlopeGableRoofGeometry(): THREE.BufferGeometry {
  if (cachedSideGableRoofGeo) return cachedSideGableRoofGeo;

  const shape = new THREE.Shape();
  shape.moveTo(-0.55, 0);
  shape.lineTo(0, 1);
  shape.lineTo(0.55, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  cachedSideGableRoofGeo = geo;
  return geo;
}

/** Pitched gable roof with ridge running Front-Back along Z (gable triangle faces +Z) */
export function getGableRoofGeometry(): THREE.BufferGeometry {
  if (cachedGableRoofGeo) return cachedGableRoofGeo;

  const shape = new THREE.Shape();
  shape.moveTo(-0.55, 0);
  shape.lineTo(0, 1);
  shape.lineTo(0.55, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -0.5);
  geo.computeVertexNormals();
  cachedGableRoofGeo = geo;
  return geo;
}

/**
 * Traditional Vietnamese concave curved tiled roof with upturned corner eaves (mái đao cong).
 * Normalized to width ~1 along X, height ~1 along Y (0..1), depth ~1.16 along Z.
 * Watertight FrontSide mesh (top slopes + subtle thickness underside + eave fascia).
 */
export function getCurvedVietnameseRoofGeometry(): THREE.BufferGeometry {
  if (cachedCurvedRoofGeo) return cachedCurvedRoofGeo;

  const segX = 8;
  const segU = 5;
  const positions: number[] = [];
  const uvs: number[] = [];

  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    ua: [number, number],
    ub: [number, number],
    uc: [number, number]
  ) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    uvs.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  };

  const samplePoint = (
    ix: number,
    iu: number,
    zSign: 1 | -1,
    yOffset = 0
  ): [number, number, number] => {
    const tx = ix / segX;
    const nx = tx * 2 - 1;
    const u = iu / segU;

    const absX = Math.abs(nx);
    const cornerWeight = absX * absX * absX;
    const eaveWeight = u * u;

    const x = nx * (0.5 + eaveWeight * 0.055);
    const baseY = 1 - u - 0.16 * u * (1 - u);
    const upturnY = cornerWeight * Math.pow(u, 2.2) * 0.24;
    const y = baseY + upturnY + yOffset;
    const z = zSign * u * (0.56 + cornerWeight * eaveWeight * 0.055);
    return [x, y, z];
  };

  const addSlope = (zSign: 1 | -1, yOffset: number, flipWinding: boolean) => {
    for (let ix = 0; ix < segX; ix += 1) {
      for (let iu = 0; iu < segU; iu += 1) {
        const a = samplePoint(ix, iu, zSign, yOffset);
        const b = samplePoint(ix + 1, iu, zSign, yOffset);
        const c = samplePoint(ix, iu + 1, zSign, yOffset);
        const d = samplePoint(ix + 1, iu + 1, zSign, yOffset);

        const u0 = ix / segX;
        const u1 = (ix + 1) / segX;
        const v0 = iu / segU;
        const v1 = (iu + 1) / segU;

        const wantNormalPosZ = (zSign === 1) !== flipWinding;
        if (wantNormalPosZ) {
          pushTri(a, c, b, [u0, v0], [u0, v1], [u1, v0]);
          pushTri(b, c, d, [u1, v0], [u0, v1], [u1, v1]);
        } else {
          pushTri(a, b, c, [u0, v0], [u1, v0], [u0, v1]);
          pushTri(b, d, c, [u1, v0], [u1, v1], [u0, v1]);
        }
      }
    }
  };

  addSlope(1, 0, false);
  addSlope(-1, 0, false);
  addSlope(1, -0.065, true);
  addSlope(-1, -0.065, true);

  for (let ix = 0; ix < segX; ix += 1) {
    const u0 = ix / segX;
    const u1 = (ix + 1) / segX;

    const ft0 = samplePoint(ix, segU, 1, 0);
    const ft1 = samplePoint(ix + 1, segU, 1, 0);
    const fb0 = samplePoint(ix, segU, 1, -0.065);
    const fb1 = samplePoint(ix + 1, segU, 1, -0.065);
    pushTri(ft0, fb0, ft1, [u0, 1], [u0, 0.92], [u1, 1]);
    pushTri(ft1, fb0, fb1, [u1, 1], [u0, 0.92], [u1, 0.92]);

    const bt0 = samplePoint(ix, segU, -1, 0);
    const bt1 = samplePoint(ix + 1, segU, -1, 0);
    const bb0 = samplePoint(ix, segU, -1, -0.065);
    const bb1 = samplePoint(ix + 1, segU, -1, -0.065);
    pushTri(bt0, bt1, bb0, [u0, 1], [u1, 1], [u0, 0.92]);
    pushTri(bt1, bb1, bb0, [u1, 1], [u1, 0.92], [u0, 0.92]);
  }

  for (let iu = 0; iu < segU; iu += 1) {
    const v0 = iu / segU;
    const v1 = (iu + 1) / segU;
    for (const zSign of [1, -1] as const) {
      const lt0 = samplePoint(0, iu, zSign, 0);
      const lt1 = samplePoint(0, iu + 1, zSign, 0);
      const lb0 = samplePoint(0, iu, zSign, -0.065);
      const lb1 = samplePoint(0, iu + 1, zSign, -0.065);
      if (zSign === 1) {
        pushTri(lt0, lb0, lt1, [0, v0], [0, v0], [0, v1]);
        pushTri(lt1, lb0, lb1, [0, v1], [0, v0], [0, v1]);
      } else {
        pushTri(lt0, lt1, lb0, [0, v0], [0, v1], [0, v0]);
        pushTri(lt1, lb1, lb0, [0, v1], [0, v1], [0, v0]);
      }

      const rt0 = samplePoint(segX, iu, zSign, 0);
      const rt1 = samplePoint(segX, iu + 1, zSign, 0);
      const rb0 = samplePoint(segX, iu, zSign, -0.065);
      const rb1 = samplePoint(segX, iu + 1, zSign, -0.065);
      if (zSign === 1) {
        pushTri(rt0, rt1, rb0, [1, v0], [1, v1], [1, v0]);
        pushTri(rt1, rb1, rb0, [1, v1], [1, v1], [1, v0]);
      } else {
        pushTri(rt0, rb0, rt1, [1, v0], [1, v0], [1, v1]);
        pushTri(rt1, rb0, rb1, [1, v1], [1, v0], [1, v1]);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  cachedCurvedRoofGeo = geo;
  return geo;
}

/** Gently sculpted wavy flag geometry (x ∈ [0, 1], y ∈ [-0.5, 0.5]) so flags look alive with 0 CPU cost */
export function getWavyFlagGeometry(): THREE.BufferGeometry {
  if (cachedWavyFlagGeo) return cachedWavyFlagGeo;

  const geo = new THREE.PlaneGeometry(1, 1, 6, 2);
  geo.translate(0.5, 0, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const waveZ = Math.sin(x * Math.PI * 1.9) * 0.08 * x;
    const droopY = -0.06 * x * x;
    pos.setZ(i, waveZ);
    pos.setY(i, y + droopY);
  }
  geo.computeVertexNormals();
  cachedWavyFlagGeo = geo;
  return geo;
}

// ============================================================================
// PROCEDURAL CANVAS TEXTURES (Offline, CSP-safe, tiny VRAM footprint)
// ============================================================================
function cacheCanvasTexture(
  key: string,
  canvas: HTMLCanvasElement,
  opts?: { repeatX?: number; repeatY?: number; wrap?: boolean }
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (opts?.wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  if (opts?.repeatX || opts?.repeatY) {
    tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  }
  tex.anisotropy = 2;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  TEX_CACHE.set(key, tex);
  return tex;
}

export function getWarmGlowPoolTexture(): THREE.CanvasTexture {
  const key = 'nb:warm-glow-pool:v3';
  const hit = TEX_CACHE.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createRadialGradient(96, 96, 4, 96, 96, 94);
    grad.addColorStop(0, 'rgba(255, 206, 102, 0.92)');
    grad.addColorStop(0.34, 'rgba(255, 132, 42, 0.54)');
    grad.addColorStop(0.7, 'rgba(218, 72, 22, 0.18)');
    grad.addColorStop(1, 'rgba(180, 40, 10, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 192, 192);
  }

  return cacheCanvasTexture(key, canvas);
}

let cachedGlowPoolMat: THREE.MeshBasicMaterial | null = null;
export function getAdditiveWarmGlowMaterial(): THREE.MeshBasicMaterial {
  if (cachedGlowPoolMat) return cachedGlowPoolMat;
  cachedGlowPoolMat = new THREE.MeshBasicMaterial({
    map: getWarmGlowPoolTexture(),
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return cachedGlowPoolMat;
}

/** Warm terracotta brick avenue pavement matching public/phố/full.jpg */
export function getTerracottaBrickStreetTexture(): THREE.CanvasTexture {
  const key = 'nb:terracotta-street:v1';
  const hit = TEX_CACHE.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#7d442b';
    ctx.fillRect(0, 0, 256, 256);

    const rows = 12;
    const cols = 6;
    const cw = 256 / cols;
    const ch = 256 / rows;
    for (let r = 0; r < rows; r += 1) {
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c += 1) {
        const v = ((r * 7 + c * 11 + 5) & 7) * 3;
        ctx.fillStyle = `rgb(${172 + v}, ${96 + Math.floor(v * 0.65)}, ${64 + Math.floor(v * 0.42)})`;
        ctx.fillRect(c * cw + off + 1.5, r * ch + 1.5, cw - 3, ch - 3);
      }
    }
  }

  return cacheCanvasTexture(key, canvas, {
    wrap: true,
    repeatX: 28,
    repeatY: 28,
  });
}

export function getTerracottaCourtyardTexture(): THREE.CanvasTexture {
  const key = 'nb:terracotta-plaza:v4';
  const hit = TEX_CACHE.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#9e5338';
    ctx.fillRect(0, 0, 256, 256);

    const rows = 8;
    const cols = 8;
    const cw = 256 / cols;
    const ch = 256 / rows;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const v = ((r * 11 + c * 7) % 5) * 4;
        ctx.fillStyle = `rgb(${192 + v}, ${106 + Math.floor(v * 0.65)}, ${74 + Math.floor(v * 0.45)})`;
        ctx.fillRect(c * cw + 1.5, r * ch + 1.5, cw - 3, ch - 3);
      }
    }
  }

  return cacheCanvasTexture(key, canvas, { wrap: true, repeatX: 4, repeatY: 4 });
}

export function getStonePaverTexture(): THREE.CanvasTexture {
  const key = 'nb:stone-paver:v1';
  const hit = TEX_CACHE.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#8f8270';
    ctx.fillRect(0, 0, 256, 256);

    const rows = 6;
    const cols = 6;
    const cw = 256 / cols;
    const ch = 256 / rows;
    for (let r = 0; r < rows; r += 1) {
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c += 1) {
        const v = ((r * 13 + c * 5) & 7) * 3;
        ctx.fillStyle = `rgb(${196 + v}, ${184 + v}, ${164 + Math.floor(v * 0.8)})`;
        ctx.fillRect(c * cw + off + 2, r * ch + 2, cw - 4, ch - 4);
      }
    }
  }

  return cacheCanvasTexture(key, canvas, { wrap: true, repeatX: 3, repeatY: 3 });
}

export function getSandyCourtyardTexture(): THREE.CanvasTexture {
  const key = 'nb:sandy-square:v1';
  const hit = TEX_CACHE.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#bf8d56';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 240; i += 1) {
      const x = (i * 53) % 256;
      const y = (i * 97) % 256;
      const r = 3 + (i % 6);
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(182, 128, 72, 0.22)' : 'rgba(240, 206, 152, 0.22)';
      ctx.fillRect(x, y, r, r);
    }
  }

  return cacheCanvasTexture(key, canvas, { wrap: true, repeatX: 3, repeatY: 2 });
}

export function getThatchRoofTexture(): THREE.CanvasTexture {
  const key = 'nb:thatch-straw:v1';
  const hit = TEX_CACHE.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#c89e52';
    ctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = 'rgba(116, 78, 28, 0.28)';
      ctx.fillRect(0, y + 27, 256, 5);
    }
    for (let x = 0; x < 256; x += 4) {
      const shade = (x * 17) % 3;
      ctx.fillStyle =
        shade === 0
          ? 'rgba(238, 212, 140, 0.36)'
          : shade === 1
            ? 'rgba(145, 102, 42, 0.3)'
            : 'rgba(188, 142, 66, 0.25)';
      ctx.fillRect(x, 0, 2, 256);
    }
  }

  return cacheCanvasTexture(key, canvas, { wrap: true, repeatX: 2, repeatY: 2 });
}
export function getAgedYinYangRoofTexture(
  baseHex: string,
  furrowHex: string
): THREE.CanvasTexture {
  const key = `nb:terracotta-roof:v3:${baseHex}:${furrowHex}`;
  const hit = TEX_CACHE.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    for (let x = 0; x < 256; x += 16) {
      ctx.fillStyle = furrowHex;
      ctx.fillRect(x, 0, 5, 256);
      ctx.fillStyle = 'rgba(255, 214, 180, 0.16)';
      ctx.fillRect(x + 7, 0, 3, 256);
    }
    for (let y = 0; y < 256; y += 22) {
      ctx.fillStyle = 'rgba(42, 14, 8, 0.26)';
      ctx.fillRect(0, y, 256, 3);
      ctx.fillStyle = 'rgba(255, 198, 152, 0.1)';
      ctx.fillRect(0, y + 3, 256, 2);
    }
  }

  return cacheCanvasTexture(key, canvas, { wrap: true, repeatX: 3, repeatY: 2 });
}

export function getLimewashWallTexture(
  baseHex: string,
  patinaHex: string
): THREE.CanvasTexture {
  const key = `nb:limewash:v3:${baseHex}:${patinaHex}`;
  const hit = TEX_CACHE.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, baseHex);
    grad.addColorStop(0.78, baseHex);
    grad.addColorStop(1, patinaHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    ctx.fillStyle = 'rgba(85, 52, 24, 0.08)';
    for (let i = 0; i < 18; i += 1) {
      const px = (i * 37) % 114;
      const py = (i * 53) % 114;
      ctx.fillRect(px, py, 16, 10);
    }
  }

  return cacheCanvasTexture(key, canvas);
}

export function getGlowingWindowTexture(): THREE.CanvasTexture {
  const key = 'nb:cozy-window:v3';
  const hit = TEX_CACHE.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createRadialGradient(64, 86, 6, 64, 82, 86);
    grad.addColorStop(0, '#fff4c8');
    grad.addColorStop(0.5, '#ffb84d');
    grad.addColorStop(1, '#d96218');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 160);

    ctx.strokeStyle = '#3b1e10';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 118, 150);

    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(42, 6);
    ctx.lineTo(42, 154);
    ctx.moveTo(86, 6);
    ctx.lineTo(86, 154);
    ctx.moveTo(6, 80);
    ctx.lineTo(122, 80);
    ctx.stroke();
  }

  return cacheCanvasTexture(key, canvas);
}

export function getVietnamFlagTexture(): THREE.CanvasTexture {
  const key = 'nb:flag-vn:v1';
  const hit = TEX_CACHE.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#da251d';
    ctx.fillRect(0, 0, 192, 128);

    const cx = 96;
    const cy = 64;
    const outerR = 34;
    const innerR = 13.5;
    ctx.fillStyle = '#ffcd00';
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      const sx = cx + Math.cos(angle) * r;
      const sy = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
  }

  return cacheCanvasTexture(key, canvas);
}

export function getFestivalFlagTexture(): THREE.CanvasTexture {
  const key = 'nb:flag-fest:v1';
  const hit = TEX_CACHE.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#d92323';
    ctx.fillRect(0, 0, 128, 128);

    const layers = [
      { inset: 12, color: '#f7c52b' },
      { inset: 24, color: '#2b8a4e' },
      { inset: 36, color: '#3b4ca8' },
      { inset: 48, color: '#c91c22' },
    ];
    for (const l of layers) {
      ctx.fillStyle = l.color;
      ctx.fillRect(l.inset, l.inset, 128 - l.inset * 2, 128 - l.inset * 2);
    }

    ctx.fillStyle = '#ffe07a';
    ctx.beginPath();
    ctx.arc(64, 64, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  return cacheCanvasTexture(key, canvas);
}

export function getFestiveBannerMaterial(
  variant: 'chuc-mung' | 'tan-xuan'
): THREE.MeshStandardMaterial {
  const matKey = `nb:mat-banner:${variant}`;
  const hitMat = MAT_CACHE.get(matKey) as THREE.MeshStandardMaterial | undefined;
  if (hitMat) return hitMat;

  const texKey = `nb:tex-banner:${variant}`;
  let tex = TEX_CACHE.get(texKey);
  if (!tex) {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 384, 0);
      grad.addColorStop(0, '#a8141c');
      grad.addColorStop(0.5, '#d61e26');
      grad.addColorStop(1, '#a8141c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 384, 96);

      ctx.strokeStyle = '#ffd670';
      ctx.lineWidth = 6;
      ctx.strokeRect(5, 5, 374, 86);

      ctx.fillStyle = '#ffeb99';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font =
        '800 28px "Playfair Display", "Times New Roman", "Segoe UI", serif';
      ctx.fillText(
        variant === 'chuc-mung' ? 'CHÚC MỪNG NĂM MỚI' : 'CUNG CHÚC TÂN XUÂN',
        192,
        50
      );
    }
    tex = cacheCanvasTexture(texKey, canvas);
  }

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: '#ff702b',
    emissiveIntensity: 0.4,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });
  MAT_CACHE.set(matKey, mat);
  return mat;
}

export function getSharedColorMaterial(
  key: string,
  opts: THREE.MeshStandardMaterialParameters
): THREE.MeshStandardMaterial {
  const hit = MAT_CACHE.get(key) as THREE.MeshStandardMaterial | undefined;
  if (hit) return hit;
  const mat = new THREE.MeshStandardMaterial(opts);
  MAT_CACHE.set(key, mat);
  return mat;
}

export function getTownBrickStreetMaterial(
  isNight: boolean
): THREE.MeshStandardMaterial {
  const key = isNight ? 'nb:street-brick-night' : 'nb:street-brick-dusk';
  const hit = MAT_CACHE.get(key) as THREE.MeshStandardMaterial | undefined;
  if (hit) return hit;
  const mat = new THREE.MeshStandardMaterial({
    map: getTerracottaBrickStreetTexture(),
    color: isNight ? '#9c7868' : '#e0bfa6',
    roughness: 0.9,
  });
  MAT_CACHE.set(key, mat);
  return mat;
}

export function getSandySquareMaterial(): THREE.MeshStandardMaterial {
  const key = 'nb:sandy-square-mat';
  const hit = MAT_CACHE.get(key) as THREE.MeshStandardMaterial | undefined;
  if (hit) return hit;
  const mat = new THREE.MeshStandardMaterial({
    map: getSandyCourtyardTexture(),
    roughness: 0.94,
  });
  MAT_CACHE.set(key, mat);
  return mat;
}
// ============================================================================
// CACHED COZY VIETNAMESE HERITAGE MATERIAL PALETTES
// ============================================================================
export interface ExteriorThemeMaterials {
  wallMain: THREE.MeshStandardMaterial;
  wallAccent: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  woodWarm: THREE.MeshStandardMaterial;
  balustradeLight: THREE.MeshStandardMaterial;
  roofMain: THREE.MeshStandardMaterial;
  roofThatch: THREE.MeshStandardMaterial;
  mortarTrim: THREE.MeshStandardMaterial;
  courtyardBrick: THREE.MeshStandardMaterial;
  stonePaver: THREE.MeshStandardMaterial;
  grassBase: THREE.MeshStandardMaterial;
  curbYellow: THREE.MeshStandardMaterial;
  blossomMain: THREE.MeshStandardMaterial;
  blossomLight: THREE.MeshStandardMaterial;
  blossomPink: THREE.MeshStandardMaterial;
  blossomGold: THREE.MeshStandardMaterial;
  foliageGreen: THREE.MeshStandardMaterial;
  marigoldGold: THREE.MeshStandardMaterial;
  kumquatOrange: THREE.MeshStandardMaterial;
  terracottaPot: THREE.MeshStandardMaterial;
  bambooPole: THREE.MeshStandardMaterial;
  lanternRedGlow: THREE.MeshStandardMaterial;
  lanternGoldGlow: THREE.MeshStandardMaterial;
  fairyLightGlow: THREE.MeshStandardMaterial;
  windowGlow: THREE.MeshStandardMaterial;
  hearthInteriorGlow: THREE.MeshStandardMaterial;
  coupletLeft: THREE.MeshStandardMaterial;
  coupletRight: THREE.MeshStandardMaterial;
  hoanhPhi: THREE.MeshStandardMaterial;
  flagVN: THREE.MeshStandardMaterial;
  flagFest: THREE.MeshStandardMaterial;
}

const HERITAGE_THEME_HEX: Record<
  HouseTheme,
  {
    wall: string;
    wallPatina: string;
    wallAccent: string;
    wood: string;
    roof: string;
    roofDark: string;
    blossomMain: string;
    blossomLight: string;
  }
> = {
  xua: {
    wall: '#deb466',
    wallPatina: '#a67936',
    wallAccent: '#bc7d42',
    wood: '#472514',
    roof: '#9c3a22',
    roofDark: '#611e10',
    blossomMain: '#f07294',
    blossomLight: '#ffbfd2',
  },
  nam: {
    wall: '#e8d2a6',
    wallPatina: '#b39260',
    wallAccent: '#cc9f5c',
    wood: '#522c17',
    roof: '#a64326',
    roofDark: '#6b2413',
    blossomMain: '#f2b824',
    blossomLight: '#ffe073',
  },
  bac: {
    wall: '#e3d2bc',
    wallPatina: '#a88f74',
    wallAccent: '#bd7558',
    wood: '#3d1e10',
    roof: '#8f3422',
    roofDark: '#571a10',
    blossomMain: '#ed6d90',
    blossomLight: '#ffb8cc',
  },
};

const THEME_MAT_BUNDLE_CACHE = new Map<HouseTheme, ExteriorThemeMaterials>();

export function getExteriorThemeMaterials(
  theme: HouseTheme
): ExteriorThemeMaterials {
  const existing = THEME_MAT_BUNDLE_CACHE.get(theme);
  if (existing) return existing;

  const p = HERITAGE_THEME_HEX[theme];
  const roofTex = getAgedYinYangRoofTexture(p.roof, p.roofDark);
  const wallTex = getLimewashWallTexture(p.wall, p.wallPatina);
  const winTex = getGlowingWindowTexture();
  const brickTex = getTerracottaCourtyardTexture();
  const stoneTex = getStonePaverTexture();
  const thatchTex = getThatchRoofTexture();
  const flagVNTex = getVietnamFlagTexture();
  const flagFestTex = getFestivalFlagTexture();

  const bundle: ExteriorThemeMaterials = {
    wallMain: new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.88,
      metalness: 0.02,
    }),
    wallAccent: new THREE.MeshStandardMaterial({
      color: p.wallAccent,
      roughness: 0.86,
      metalness: 0.02,
    }),
    woodDark: new THREE.MeshStandardMaterial({
      color: p.wood,
      roughness: 0.76,
      metalness: 0.03,
    }),
    woodWarm: getSharedColorMaterial('nb:wood-warm', {
      color: '#7a4b2a',
      roughness: 0.78,
    }),
    balustradeLight: getSharedColorMaterial('nb:balustrade-light', {
      color: '#c9a679',
      roughness: 0.8,
    }),
    roofMain: new THREE.MeshStandardMaterial({
      map: roofTex,
      roughness: 0.76,
      metalness: 0.04,
    }),
    roofThatch: getSharedColorMaterial('nb:roof-thatch-mat', {
      map: thatchTex,
      roughness: 0.94,
    }),
    mortarTrim: getSharedColorMaterial('nb:mortar-trim', {
      color: '#d4cab9',
      roughness: 0.86,
    }),
    courtyardBrick: getSharedColorMaterial('nb:courtyard-brick-mat', {
      map: brickTex,
      roughness: 0.88,
    }),
    stonePaver: getSharedColorMaterial('nb:stone-paver-mat', {
      map: stoneTex,
      roughness: 0.86,
    }),
    grassBase: getSharedColorMaterial('nb:grass-base', {
      color: '#6d8a42',
      roughness: 0.94,
    }),
    curbYellow: getSharedColorMaterial('nb:curb-yellow', {
      color: '#d4b47c',
      roughness: 0.86,
    }),
    blossomMain: new THREE.MeshStandardMaterial({
      color: p.blossomMain,
      emissive: p.blossomMain,
      emissiveIntensity: 0.14,
      roughness: 0.62,
    }),
    blossomLight: new THREE.MeshStandardMaterial({
      color: p.blossomLight,
      emissive: p.blossomLight,
      emissiveIntensity: 0.16,
      roughness: 0.58,
    }),
    blossomPink: getSharedColorMaterial('nb:blossom-pink', {
      color: '#f27c9d',
      emissive: '#e0587c',
      emissiveIntensity: 0.15,
      roughness: 0.6,
    }),
    blossomGold: getSharedColorMaterial('nb:blossom-gold', {
      color: '#f7c531',
      emissive: '#e09e14',
      emissiveIntensity: 0.16,
      roughness: 0.58,
    }),
    foliageGreen: getSharedColorMaterial('nb:foliage-green', {
      color: '#467a3e',
      roughness: 0.82,
    }),
    marigoldGold: getSharedColorMaterial('nb:marigold-gold', {
      color: '#ffbe26',
      emissive: '#e68c00',
      emissiveIntensity: 0.25,
      roughness: 0.6,
    }),
    kumquatOrange: getSharedColorMaterial('nb:kumquat-orange', {
      color: '#f5761a',
      emissive: '#c94c08',
      emissiveIntensity: 0.25,
      roughness: 0.5,
    }),
    terracottaPot: getSharedColorMaterial('nb:terracotta-pot', {
      color: '#a84f32',
      roughness: 0.82,
    }),
    bambooPole: getSharedColorMaterial('nb:bamboo-pole', {
      color: '#8f9e4c',
      roughness: 0.68,
    }),
    lanternRedGlow: getSharedColorMaterial('nb:lantern-red', {
      color: '#e81c14',
      emissive: '#ff3014',
      emissiveIntensity: 1.65,
      roughness: 0.28,
    }),
    lanternGoldGlow: getSharedColorMaterial('nb:lantern-gold', {
      color: '#ffc954',
      emissive: '#ff9e1c',
      emissiveIntensity: 1.55,
      roughness: 0.3,
    }),
    fairyLightGlow: getSharedColorMaterial('nb:fairy-light', {
      color: '#fff0ad',
      emissive: '#ffbe3d',
      emissiveIntensity: 1.9,
      roughness: 0.2,
    }),
    windowGlow: getSharedColorMaterial('nb:window-glow', {
      map: winTex,
      emissiveMap: winTex,
      emissive: '#ff9c33',
      emissiveIntensity: 1.38,
      roughness: 0.38,
    }),
    hearthInteriorGlow: getSharedColorMaterial('nb:hearth-glow', {
      color: '#ffa03d',
      emissive: '#ff6e1a',
      emissiveIntensity: 1.48,
      roughness: 0.4,
    }),
    coupletLeft: getRedCoupletMaterial('left'),
    coupletRight: getRedCoupletMaterial('right'),
    hoanhPhi: getHorizontalPlaqueMaterial(),
    flagVN: getSharedColorMaterial('nb:flag-vn-mat', {
      map: flagVNTex,
      emissiveMap: flagVNTex,
      emissive: '#ff5533',
      emissiveIntensity: 0.14,
      roughness: 0.62,
      side: THREE.DoubleSide,
    }),
    flagFest: getSharedColorMaterial('nb:flag-fest-mat', {
      map: flagFestTex,
      emissiveMap: flagFestTex,
      emissive: '#ffaa44',
      emissiveIntensity: 0.14,
      roughness: 0.62,
      side: THREE.DoubleSide,
    }),
  };

  THEME_MAT_BUNDLE_CACHE.set(theme, bundle);
  return bundle;
}

// ============================================================================
// CÂU ĐỐI ĐỎ & HOÀNH PHI TEXTURES / MATERIALS
// ============================================================================
export function getRedCoupletTexture(side: 'left' | 'right'): THREE.CanvasTexture {
  const key = `nb:red-couplet:v1:${side}`;
  const hit = TEX_CACHE.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 96, 384);
    bg.addColorStop(0, '#b5141c');
    bg.addColorStop(0.5, '#d41c24');
    bg.addColorStop(1, '#981016');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 96, 384);

    ctx.strokeStyle = '#f5c16c';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 6, 86, 372);

    ctx.strokeStyle = 'rgba(255, 226, 160, 0.7)';
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 13, 72, 358);

    const words =
      side === 'left'
        ? ['TÂN', 'XUÂN', 'PHÚ', 'QUÝ']
        : ['VẠN', 'SỰ', 'AN', 'KHANG'];

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    words.forEach((w, idx) => {
      const cy = 58 + idx * 88;
      ctx.save();
      ctx.translate(48, cy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = 'rgba(85, 8, 12, 0.55)';
      ctx.fillRect(-22, -22, 44, 44);
      ctx.strokeStyle = '#ffd98a';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(-22, -22, 44, 44);
      ctx.restore();

      ctx.fillStyle = '#ffe59e';
      ctx.font =
        '800 22px "Playfair Display", "Times New Roman", "Segoe UI", serif';
      ctx.fillText(w, 48, cy + 1);
    });
  }

  return cacheCanvasTexture(key, canvas);
}

export function getRedCoupletMaterial(
  side: 'left' | 'right'
): THREE.MeshStandardMaterial {
  const key = `nb:mat-couplet:${side}`;
  const tex = getRedCoupletTexture(side);
  return getSharedColorMaterial(key, {
    map: tex,
    emissiveMap: tex,
    emissive: '#ff6b2b',
    emissiveIntensity: 0.42,
    roughness: 0.45,
  });
}

export function getHorizontalPlaqueMaterial(): THREE.MeshStandardMaterial {
  const key = 'nb:mat-hoanh-phi:v2';
  const hitTex = TEX_CACHE.get(key);
  let tex = hitTex;
  if (!tex) {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#9e1118';
      ctx.fillRect(0, 0, 320, 96);
      ctx.strokeStyle = '#f5c16c';
      ctx.lineWidth = 7;
      ctx.strokeRect(6, 6, 308, 84);
      ctx.fillStyle = '#ffe49c';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font =
        '800 26px "Playfair Display", "Times New Roman", "Segoe UI", serif';
      ctx.fillText('NGŨ PHÚC LÂM MÔN', 160, 50);
    }
    tex = cacheCanvasTexture(key, canvas);
  }
  return getSharedColorMaterial('nb:mat-hoanh-phi-std', {
    map: tex,
    emissiveMap: tex,
    emissive: '#ff8533',
    emissiveIntensity: 0.4,
    roughness: 0.42,
  });
}
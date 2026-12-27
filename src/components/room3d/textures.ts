'use client';

import * as THREE from 'three';

// ============================================================================
// MODULE-LEVEL CACHES (0ms reuse across remounts & theme switches, 0 network)
// ============================================================================
const TEXTURE_CACHE = new Map<string, THREE.CanvasTexture>();
const GEOMETRY_CACHE = new Map<string, THREE.BufferGeometry>();

let cachedStudioEnvMap: THREE.Texture | null = null;

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  cacheKey: string,
  options?: { repeatX?: number; repeatY?: number; wrap?: boolean }
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (options?.wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  if (options?.repeatX || options?.repeatY) {
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  TEXTURE_CACHE.set(cacheKey, tex);
  return tex;
}

// ============================================================================
// PROCEDURAL WARM STUDIO PMREM ENVIRONMENT (100% offline, CSP-safe)
// ============================================================================
export function getStudioEnvironmentMap(
  renderer: THREE.WebGLRenderer
): THREE.Texture {
  if (cachedStudioEnvMap) return cachedStudioEnvMap;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#2d1924');

  const panelGeo = new THREE.PlaneGeometry(1, 1);
  const panels: Array<{
    pos: [number, number, number];
    lookAt: [number, number, number];
    scale: [number, number, number];
    color: string;
  }> = [
    { pos: [7, 8, 8], lookAt: [0, 0, 0], scale: [9, 7, 1], color: '#fff5dc' },
    { pos: [0, 10, 0], lookAt: [0, 0, 0], scale: [14, 14, 1], color: '#ffe1b2' },
    { pos: [-8, 4.5, 6], lookAt: [0, 0, 0], scale: [7, 6, 1], color: '#ffbf6e' },
    { pos: [-7, 5, -8], lookAt: [0, 0, 0], scale: [10, 8, 1], color: '#8ca8e8' },
    { pos: [0, -8, 0], lookAt: [0, 0, 0], scale: [16, 16, 1], color: '#753f2c' },
    { pos: [4, 6, 9], lookAt: [0, 0, 0], scale: [3.2, 2.2, 1], color: '#ffffff' },
  ];

  const createdMaterials: THREE.MeshBasicMaterial[] = [];
  for (const p of panels) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(p.color),
      side: THREE.DoubleSide,
    });
    createdMaterials.push(mat);
    const mesh = new THREE.Mesh(panelGeo, mat);
    mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
    mesh.scale.set(p.scale[0], p.scale[1], p.scale[2]);
    mesh.lookAt(p.lookAt[0], p.lookAt[1], p.lookAt[2]);
    envScene.add(mesh);
  }

  const rt = pmrem.fromScene(envScene, 0.045);
  cachedStudioEnvMap = rt.texture;

  panelGeo.dispose();
  createdMaterials.forEach((m) => m.dispose());
  pmrem.dispose();

  return cachedStudioEnvMap;
}

// ============================================================================
// SHARED PROCEDURAL GEOMETRIES (CACHED)
// ============================================================================

/** Gently cupped 5-petal peach/apricot blossom (Hoa Đào / Hoa Mai) */
export function getCuppedBlossomGeometry(): THREE.BufferGeometry {
  const key = 'geo:cupped-blossom:v2';
  const cached = GEOMETRY_CACHE.get(key);
  if (cached) return cached;

  const shape = new THREE.Shape();
  const petals = 5;
  const outerR = 0.138;
  const innerR = 0.032;

  for (let i = 0; i < petals; i += 1) {
    const baseAngle = (i * Math.PI * 2) / petals;
    const prevValley = baseAngle - Math.PI / petals;
    const nextValley = baseAngle + Math.PI / petals;
    const cpLeft = baseAngle - (Math.PI / petals) * 0.56;
    const cpRight = baseAngle + (Math.PI / petals) * 0.56;

    const startX = Math.cos(prevValley) * innerR;
    const startY = Math.sin(prevValley) * innerR;
    if (i === 0) shape.moveTo(startX, startY);

    shape.quadraticCurveTo(
      Math.cos(cpLeft) * outerR * 1.15,
      Math.sin(cpLeft) * outerR * 1.15,
      Math.cos(baseAngle) * outerR,
      Math.sin(baseAngle) * outerR
    );
    shape.quadraticCurveTo(
      Math.cos(cpRight) * outerR * 1.15,
      Math.sin(cpRight) * outerR * 1.15,
      Math.cos(nextValley) * innerR,
      Math.sin(nextValley) * innerR
    );
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.009,
    bevelThickness: 0.008,
    curveSegments: 8,
  });
  geo.center();

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const rNorm = Math.min(1, Math.hypot(x, y) / outerR);
    pos.setZ(i, z + rNorm * rNorm * 0.038);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();

  GEOMETRY_CACHE.set(key, geo);
  return geo;
}

/** Tapered organic wooden branch along a CatmullRomCurve3 */
export function createTaperedBranchGeometry(
  curve: THREE.CatmullRomCurve3,
  tubularSegments: number,
  startRadius: number,
  endRadius: number,
  radialSegments = 8
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const vertex = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i += 1) {
    const t = i / tubularSegments;
    const radius =
      endRadius + (startRadius - endRadius) * Math.pow(1 - t, 0.78);
    curve.getPointAt(t, P);
    N.copy(frames.normals[i]);
    B.copy(frames.binormals[i]);

    for (let j = 0; j <= radialSegments; j += 1) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      normal.x = cos * N.x + sin * B.x;
      normal.y = cos * N.y + sin * B.y;
      normal.z = cos * N.z + sin * B.z;
      normal.normalize();

      vertex.x = P.x + radius * normal.x;
      vertex.y = P.y + radius * normal.y;
      vertex.z = P.z + radius * normal.z;

      positions.push(vertex.x, vertex.y, vertex.z);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push(j / radialSegments, t);
    }
  }

  for (let i = 0; i < tubularSegments; i += 1) {
    for (let j = 0; j < radialSegments; j += 1) {
      const a = i * (radialSegments + 1) + j;
      const b = (i + 1) * (radialSegments + 1) + j;
      const c = (i + 1) * (radialSegments + 1) + (j + 1);
      const d = i * (radialSegments + 1) + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const tipCenterIdx = positions.length / 3;
  curve.getPointAt(1, P);
  const tipTan = curve.getTangentAt(1).normalize();
  positions.push(
    P.x + tipTan.x * endRadius * 0.4,
    P.y + tipTan.y * endRadius * 0.4,
    P.z + tipTan.z * endRadius * 0.4
  );
  normals.push(tipTan.x, tipTan.y, tipTan.z);
  uvs.push(0.5, 1);

  const lastRingStart = tubularSegments * (radialSegments + 1);
  for (let j = 0; j < radialSegments; j += 1) {
    indices.push(lastRingStart + j, tipCenterIdx, lastRingStart + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Pillowy rounded beveled slab (cushions, pillows, bánh chưng, plinths) */
export function getRoundedSlabGeometry(
  width: number,
  height: number,
  depth: number,
  cornerRadius: number,
  bevelSize: number
): THREE.BufferGeometry {
  const key = `geo:slab:${width.toFixed(3)}:${height.toFixed(3)}:${depth.toFixed(3)}:${cornerRadius.toFixed(3)}:${bevelSize.toFixed(3)}`;
  const cached = GEOMETRY_CACHE.get(key);
  if (cached) return cached;

  const w = Math.max(0.02, width - bevelSize * 2);
  const d = Math.max(0.02, depth - bevelSize * 2);
  const r = Math.min(cornerRadius, w * 0.45, d * 0.45);
  const hw = w / 2;
  const hd = d / 2;

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const extrudeDepth = Math.max(0.006, height - bevelSize * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize,
    bevelThickness: bevelSize,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();

  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    uv.setXY(i, x / width + 0.5, z / depth + 0.5);
  }
  uv.needsUpdate = true;

  GEOMETRY_CACHE.set(key, geo);
  return geo;
}

/** True 3D sculpted teardrop leaf geometry with midrib arch */
export function getLeafGeometry(): THREE.BufferGeometry {
  const key = 'geo:leaf:v1';
  const cached = GEOMETRY_CACHE.get(key);
  if (cached) return cached;

  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.042, 0.028, 0.046, 0.092, 0, 0.145);
  shape.bezierCurveTo(-0.046, 0.092, -0.042, 0.028, 0, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.005,
    bevelEnabled: true,
    bevelSize: 0.002,
    bevelThickness: 0.002,
    bevelSegments: 1,
    curveSegments: 8,
  });

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const arch = Math.sin((y / 0.145) * Math.PI) * 0.018;
    const vFold = Math.abs(x) * 0.25;
    pos.setZ(i, z + arch - vFold);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();

  GEOMETRY_CACHE.set(key, geo);
  return geo;
}

/** True 3D accordion-pleated semicircular paper fan */
export function getPleatedFanGeometry(): THREE.BufferGeometry {
  const key = 'geo:pleated-fan:v1';
  const cached = GEOMETRY_CACHE.get(key);
  if (cached) return cached;

  const pleats = 18;
  const strips = pleats * 2;
  const outerR = 0.44;
  const innerR = 0.09;
  const zDepth = 0.022;

  const positions: number[] = [];
  const uvs: number[] = [];

  for (let i = 0; i < strips; i += 1) {
    const a0 = (i / strips) * Math.PI;
    const a1 = ((i + 1) / strips) * Math.PI;

    const z0 = i % 2 === 0 ? zDepth : -zDepth;
    const z1 = (i + 1) % 2 === 0 ? zDepth : -zDepth;

    const ix0 = Math.cos(a0) * innerR;
    const iy0 = Math.sin(a0) * innerR;
    const ox0 = Math.cos(a0) * outerR;
    const oy0 = Math.sin(a0) * outerR;

    const ix1 = Math.cos(a1) * innerR;
    const iy1 = Math.sin(a1) * innerR;
    const ox1 = Math.cos(a1) * outerR;
    const oy1 = Math.sin(a1) * outerR;

    const iz0 = z0 * 0.32;
    const iz1 = z1 * 0.32;

    positions.push(ix0, iy0, iz0, ox0, oy0, z0, ox1, oy1, z1);
    uvs.push(
      0.5 + (ix0 / outerR) * 0.5,
      iy0 / outerR,
      0.5 + (ox0 / outerR) * 0.5,
      oy0 / outerR,
      0.5 + (ox1 / outerR) * 0.5,
      oy1 / outerR
    );

    positions.push(ix0, iy0, iz0, ox1, oy1, z1, ix1, iy1, iz1);
    uvs.push(
      0.5 + (ix0 / outerR) * 0.5,
      iy0 / outerR,
      0.5 + (ox1 / outerR) * 0.5,
      oy1 / outerR,
      0.5 + (ix1 / outerR) * 0.5,
      iy1 / outerR
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();

  GEOMETRY_CACHE.set(key, geo);
  return geo;
}

/** Iconic boat-shaped upturned-wing Sycee Gold Ingot (Kim Nguyên Bảo) */
export function getSyceeBoatGeometry(): THREE.BufferGeometry {
  const key = 'geo:sycee-boat:v1';
  const cached = GEOMETRY_CACHE.get(key);
  if (cached) return cached;

  const xSegs = 20;
  const ringSegs = 14;
  const halfLen = 0.095;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= xSegs; i += 1) {
    const u = i / xSegs;
    const s = u * 2 - 1;
    const absS = Math.abs(s);
    const x = s * halfLen;

    const yBottom = 0.022 * Math.pow(absS, 2.2);
    const yTop = 0.044 + 0.044 * Math.pow(absS, 1.85);
    const yMid = (yBottom + yTop) * 0.5;
    const halfH = Math.max(0.008, (yTop - yBottom) * 0.5);

    const profilePinch = Math.sqrt(Math.max(0.04, 1 - Math.pow(absS, 2.4)));
    const halfWTop = 0.056 * profilePinch;
    const halfWBot = 0.036 * profilePinch;

    for (let j = 0; j <= ringSegs; j += 1) {
      const v = j / ringSegs;
      const angle = v * Math.PI * 2;
      const cy = Math.sin(angle);
      const cz = Math.cos(angle);
      const halfW = cy > 0 ? halfWTop : halfWBot;
      const rimSwell = cy > 0.2 ? 1.06 : 0.96;
      positions.push(x, yMid + cy * halfH, cz * halfW * rimSwell);
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < xSegs; i += 1) {
    for (let j = 0; j < ringSegs; j += 1) {
      const a = i * (ringSegs + 1) + j;
      const b = (i + 1) * (ringSegs + 1) + j;
      const c = (i + 1) * (ringSegs + 1) + (j + 1);
      const d = i * (ringSegs + 1) + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  GEOMETRY_CACHE.set(key, geo);
  return geo;
}
// ============================================================================
// PROCEDURAL PBR CANVAS TEXTURES (CACHED)
// ============================================================================

/** Soft warm ambient-occlusion contact shadow disc for grounding furniture & items */
export function getContactShadowTexture(): THREE.CanvasTexture {
  const key = 'tex:contact-shadow:v1';
  const cached = TEXTURE_CACHE.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.06,
      size / 2,
      size / 2,
      size * 0.49
    );
    grad.addColorStop(0, 'rgba(30, 12, 8, 0.45)');
    grad.addColorStop(0.52, 'rgba(34, 14, 9, 0.22)');
    grad.addColorStop(0.82, 'rgba(38, 16, 10, 0.06)');
    grad.addColorStop(1, 'rgba(38, 16, 10, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  return finalizeTexture(canvas, key);
}

/** Hand-rubbed Vietnamese rosewood / mahogany wood-grain texture */
export function getWoodGrainTexture(
  baseColor: string,
  grainColor: string,
  highlightColor?: string
): THREE.CanvasTexture {
  const key = `tex:wood:${baseColor}:${grainColor}:${highlightColor ?? ''}`;
  const cached = TEXTURE_CACHE.get(key);
  if (cached) return cached;

  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, w, h);

    const rand = mulberry32(baseColor.charCodeAt(1) * 997 + 131);

    for (let i = 0; i < 40; i += 1) {
      const y = rand() * h;
      const bandH = 6 + rand() * 22;
      ctx.fillStyle =
        i % 3 === 0 && highlightColor ? highlightColor : grainColor;
      ctx.globalAlpha = 0.07 + rand() * 0.1;
      ctx.fillRect(0, y, w, bandH);
    }

    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = grainColor;
    for (let i = 0; i < 64; i += 1) {
      const yBase = (i / 64) * h;
      const amp = 2 + rand() * 6;
      const freq = 1 + Math.floor(rand() * 3);
      const phase = rand() * Math.PI * 2;
      ctx.lineWidth = 0.8 + rand() * 1.9;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 16) {
        const y =
          yBase +
          Math.sin((x / w) * Math.PI * 2 * freq + phase) * amp +
          Math.cos((x / w) * Math.PI * 4 + phase * 0.5) * 1.6;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    ctx.globalAlpha = 0.06;
    ctx.fillStyle = '#fff3df';
    for (let i = 0; i < 220; i += 1) {
      ctx.fillRect(rand() * w, rand() * h, 14 + rand() * 32, 1.2);
    }
    ctx.globalAlpha = 1;
  }

  return finalizeTexture(canvas, key, { wrap: true });
}

/** Vietnamese woven silk brocade texture for Áo Dài robes & embroidered cushions */
export function getBrocadeTexture(
  baseColor: string,
  accentColor: string,
  variant: 'medallion' | 'blossom' | 'cloud' | 'cushion'
): THREE.CanvasTexture {
  const key = `tex:brocade:${baseColor}:${accentColor}:${variant}`;
  const cached = TEXTURE_CACHE.get(key);
  if (cached) return cached;

  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(255, 245, 224, 0.055)';
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 2);
    }

    const hemGrad = ctx.createLinearGradient(0, h * 0.65, 0, h);
    hemGrad.addColorStop(0, 'rgba(0,0,0,0)');
    hemGrad.addColorStop(1, 'rgba(18, 6, 8, 0.22)');
    ctx.fillStyle = hemGrad;
    ctx.fillRect(0, h * 0.65, w, h * 0.35);

    if (variant === 'cloud' || variant === 'cushion') {
      const cols = variant === 'cushion' ? 6 : 8;
      const rows = 4;
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const cx = ((c + (r % 2) * 0.5) / cols) * w;
          const cy = ((r + 0.5) / rows) * h;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.strokeStyle = accentColor;
          ctx.globalAlpha = variant === 'cushion' ? 0.34 : 0.3;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, 14, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = accentColor;
          for (let p = 0; p < 6; p += 1) {
            ctx.save();
            ctx.rotate((p * Math.PI) / 3);
            ctx.beginPath();
            ctx.ellipse(8, 0, 5, 2.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
    }

    if (variant === 'medallion') {
      ctx.globalAlpha = 0.16;
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2;
      for (let x = 24; x < w; x += 48) {
        for (let y = 24; y < h; y += 48) {
          ctx.beginPath();
          ctx.arc(x, y, 16, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      ctx.save();
      ctx.translate(w * 0.5, h * 0.48);
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, 38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i += 1) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 4);
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.ellipse(21, 0, 7, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = accentColor;
      ctx.font = 'bold 26px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Thọ', 0, 1);
      ctx.restore();
    }

    if (variant === 'blossom') {
      const blossoms: Array<[number, number, number]> = [
        [232, 92, 13],
        [258, 118, 15],
        [282, 146, 12],
        [244, 162, 11],
        [274, 184, 13],
        [218, 136, 10],
        [296, 110, 10],
      ];
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.moveTo(212, 74);
      ctx.bezierCurveTo(240, 115, 275, 135, 290, 200);
      ctx.stroke();
      ctx.globalAlpha = 1;

      for (const [bx, by, br] of blossoms) {
        ctx.save();
        ctx.translate(bx, by);
        ctx.fillStyle = accentColor;
        for (let p = 0; p < 5; p += 1) {
          ctx.save();
          ctx.rotate((p * Math.PI * 2) / 5);
          ctx.beginPath();
          ctx.ellipse(br * 0.55, 0, br * 0.45, br * 0.28, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = '#fff4c8';
        ctx.beginPath();
        ctx.arc(0, 0, br * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    if (variant !== 'cushion') {
      ctx.fillStyle = accentColor;
      ctx.globalAlpha = 0.65;
      ctx.fillRect(0, h - 14, w, 5);
      ctx.globalAlpha = 1;
    }
  }

  return finalizeTexture(canvas, key, { wrap: true });
}

export type ChibiFaceStyle = 'grandpa' | 'grandma' | 'dad' | 'mom' | 'child';

/**
 * Distortion-compensated 2:1 equirectangular chibi face texture (512x256).
 * Mapped onto sculpted LatheGeometry head rotated Y = Math.PI so u = 0.5 faces +Z.
 */
export function getChibiFaceTexture(
  skinColor: string,
  style: ChibiFaceStyle
): THREE.CanvasTexture {
  const key = `tex:chibi-face:v2:${skinColor}:${style}`;
  const cached = TEXTURE_CACHE.get(key);
  if (cached) return cached;

  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = skinColor;
    ctx.fillRect(0, 0, w, h);

    const faceGlow = ctx.createRadialGradient(256, 128, 12, 256, 134, 92);
    faceGlow.addColorStop(0, 'rgba(255, 240, 224, 0.28)');
    faceGlow.addColorStop(0.65, 'rgba(255, 220, 198, 0.08)');
    faceGlow.addColorStop(1, 'rgba(180, 110, 86, 0.1)');
    ctx.fillStyle = faceGlow;
    ctx.fillRect(0, 0, w, h);

    const cx = 256;
    const eyeY = style === 'child' ? 142 : 134;
    const eyeOffset = style === 'child' ? 27 : 29;

    // Soft airbrushed rosy cheeks
    const cheekY = eyeY + 21;
    const cheekOffset = eyeOffset + 12;
    const cheekR = style === 'child' ? 20 : 17;
    for (const side of [-1, 1]) {
      const gx = cx + side * cheekOffset;
      const cg = ctx.createRadialGradient(gx, cheekY, 2, gx, cheekY, cheekR);
      cg.addColorStop(
        0,
        style === 'child'
          ? 'rgba(242, 112, 108, 0.58)'
          : 'rgba(236, 118, 110, 0.46)'
      );
      cg.addColorStop(0.6, 'rgba(236, 118, 110, 0.18)');
      cg.addColorStop(1, 'rgba(236, 118, 110, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(gx, cheekY, cheekR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Happy smiling eyes (◠ ◠)
    ctx.strokeStyle = '#2d1a14';
    ctx.lineCap = 'round';
    ctx.lineWidth = style === 'child' ? 6.4 : 6.0;

    for (const side of [-1, 1]) {
      const ex = cx + side * eyeOffset;
      ctx.beginPath();
      ctx.arc(ex, eyeY + 5, 13.0, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();

      if (style === 'grandpa' || style === 'grandma') {
        ctx.save();
        ctx.strokeStyle = 'rgba(155, 96, 72, 0.34)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ex, eyeY + 6, 11, Math.PI * 0.2, Math.PI * 0.8);
        ctx.stroke();
        ctx.restore();
      }

      if (style === 'mom' || style === 'grandma') {
        ctx.save();
        ctx.strokeStyle = '#2d1a14';
        ctx.lineWidth = 2.6;
        const outerX = ex + side * 10.5;
        ctx.beginPath();
        ctx.moveTo(outerX, eyeY - 1);
        ctx.lineTo(outerX + side * 4.5, eyeY - 4.2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Expressive warm mouth
    const mouthY = style === 'child' ? 166 : 162;
    if (style === 'child' || style === 'dad') {
      const mw = style === 'child' ? 14 : 15;
      const mh = style === 'child' ? 12 : 11;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - mw, mouthY - 2);
      ctx.quadraticCurveTo(cx, mouthY + 2, cx + mw, mouthY - 2);
      ctx.quadraticCurveTo(cx + mw * 0.85, mouthY + mh, cx, mouthY + mh + 1);
      ctx.quadraticCurveTo(cx - mw * 0.85, mouthY + mh, cx - mw, mouthY - 2);
      ctx.closePath();
      ctx.fillStyle = '#992d34';
      ctx.fill();
      ctx.clip();
      ctx.fillStyle = '#eb6e78';
      ctx.beginPath();
      ctx.ellipse(cx, mouthY + mh + 2, mw * 0.65, mh * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = '#6f2428';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx - mw, mouthY - 2);
      ctx.quadraticCurveTo(cx, mouthY + 2, cx + mw, mouthY - 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = style === 'mom' ? '#c24148' : '#9c433e';
      ctx.lineWidth = style === 'mom' ? 4.4 : 4.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, mouthY - 8, 15.5, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
    }
  }

  return finalizeTexture(canvas, key);
}

/** Adorable Maneki-Neko (Lucky Cat) 2:1 equirectangular face texture */
export function getCatFaceTexture(): THREE.CanvasTexture {
  const key = 'tex:cat-face:v2';
  const cached = TEXTURE_CACHE.get(key);
  if (cached) return cached;

  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#fdf8ee';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#df6836';
    ctx.beginPath();
    ctx.ellipse(212, 74, 34, 24, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#332825';
    ctx.beginPath();
    ctx.ellipse(302, 76, 30, 20, 0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f2be42';
    ctx.beginPath();
    ctx.arc(256, 94, 7, 0, Math.PI * 2);
    ctx.fill();

    const cx = 256;
    for (const side of [-1, 1]) {
      const gx = cx + side * 44;
      const cg = ctx.createRadialGradient(gx, 148, 2, gx, 148, 17);
      cg.addColorStop(0, 'rgba(245, 130, 138, 0.6)');
      cg.addColorStop(1, 'rgba(245, 130, 138, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(gx, 148, 17, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = '#261b18';
    ctx.lineWidth = 6.8;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(cx + side * 31, 132, 13, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }

    ctx.fillStyle = '#e86f82';
    ctx.beginPath();
    ctx.moveTo(cx - 7, 142);
    ctx.lineTo(cx + 7, 142);
    ctx.lineTo(cx, 150);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#3d2722';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.arc(cx - 8, 152, 8, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 8, 152, 8, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();

    ctx.strokeStyle = '#473630';
    ctx.lineWidth = 2.4;
    for (const side of [-1, 1]) {
      for (const [dy, tilt] of [
        [-6, -3],
        [2, 0],
        [10, 4],
      ]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * 46, 144 + dy);
        ctx.lineTo(cx + side * 74, 144 + dy + tilt);
        ctx.stroke();
      }
    }
  }

  return finalizeTexture(canvas, key);
}
/** Fine Bát Tràng cobalt blue-and-white porcelain texture */
export function getPorcelainBlueWhiteTexture(
  variant: 'vase' | 'teapot' | 'pot'
): THREE.CanvasTexture {
  const key = `tex:porcelain:v2:${variant}`;
  const cached = TEXTURE_CACHE.get(key);
  if (cached) return cached;

  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#faf7f0');
    bg.addColorStop(0.5, '#f6f2e8');
    bg.addColorStop(1, '#ebe4d5');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const cobalt = '#1c4687';
    const cobaltMid = '#2c61ad';
    const cobaltSoft = 'rgba(44, 97, 173, 0.32)';

    ctx.fillStyle = cobalt;
    ctx.fillRect(0, 12, w, 9);
    ctx.fillRect(0, 26, w, 3.5);
    ctx.fillRect(0, h - 22, w, 10);
    ctx.fillRect(0, h - 30, w, 3.5);

    ctx.strokeStyle = cobaltMid;
    ctx.lineWidth = 2.5;
    const petalCount = 16;
    for (let i = 0; i < petalCount; i += 1) {
      const px = (i + 0.5) * (w / petalCount);
      ctx.beginPath();
      ctx.moveTo(px - 13, h - 32);
      ctx.quadraticCurveTo(px, h - 62, px + 13, h - 32);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(px - 11, 31);
      ctx.quadraticCurveTo(px, 56, px + 11, 31);
      ctx.stroke();
    }

    ctx.strokeStyle = cobaltMid;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 6) {
      const y = h * 0.52 + Math.sin((x / w) * Math.PI * 6) * 26;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    const flowers = variant === 'teapot' ? 4 : 6;
    for (let i = 0; i < flowers; i += 1) {
      const cx = (i + 0.5) * (w / flowers);
      const cy = h * 0.52 + (i % 2 === 0 ? -12 : 12);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = cobaltSoft;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();

      for (let p = 0; p < 8; p += 1) {
        ctx.save();
        ctx.rotate((p * Math.PI) / 4);
        ctx.fillStyle = p % 2 === 0 ? cobalt : cobaltMid;
        ctx.beginPath();
        ctx.ellipse(16, 0, 11, 4.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#faf7f0';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = cobalt;
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (variant === 'pot') {
      ctx.fillStyle = '#cfa247';
      ctx.fillRect(0, 22, w, 2.5);
      ctx.fillRect(0, h - 25, w, 2.5);
    }
  }

  return finalizeTexture(canvas, key, { wrap: true });
}

/** Rich veined emerald Lá Dong texture for Bánh Chưng */
export function getBanhChungLeafTexture(): THREE.CanvasTexture {
  const key = 'tex:banh-chung-leaf:v2';
  const cached = TEXTURE_CACHE.get(key);
  if (cached) return cached;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#327853');
    grad.addColorStop(0.5, '#276545');
    grad.addColorStop(1, '#1d5035');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(130, 200, 145, 0.22)';
    ctx.lineWidth = 2.2;
    for (let i = -size; i < size * 2; i += 14) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size * 0.55, size);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(16, 46, 28, 0.42)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.48);
    ctx.lineTo(size, size * 0.52);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(170, 224, 165, 0.14)';
    ctx.lineWidth = 18;
    ctx.strokeRect(10, 10, size - 20, size - 20);
  }

  return finalizeTexture(canvas, key);
}

/** Realistic Bánh Tét slice cross-section (green sticky rice + mung bean + pork) */
export function getBanhTetSliceTexture(): THREE.CanvasTexture {
  const key = 'tex:banh-tet-slice:v2';
  const cached = TEXTURE_CACHE.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    ctx.fillStyle = '#c8dfb8';
    ctx.fillRect(0, 0, size, size);

    const rand = mulberry32(8821);
    for (let i = 0; i < 360; i += 1) {
      const ang = rand() * Math.PI * 2;
      const rad = 45 + rand() * 78;
      ctx.save();
      ctx.translate(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad);
      ctx.rotate(rand() * Math.PI);
      ctx.fillStyle = i % 2 === 0 ? '#e5f0d8' : '#aecf9c';
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.strokeStyle = '#2d6840';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(cx, cy, 120, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#e8c143';
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2d36b';
    ctx.beginPath();
    ctx.arc(cx - 6, cy - 6, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#8c3b30';
    ctx.beginPath();
    ctx.ellipse(cx - 4, cy + 2, 24, 17, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5ebd8';
    ctx.beginPath();
    ctx.ellipse(cx + 8, cy - 5, 13, 8, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, key);
}

/** Glossy crimson royal pomelo (Bưởi Đỏ Tiến Vua) with embossed golden "Lộc" (2:1) */
export function getPomeloLocTexture(): THREE.CanvasTexture {
  const key = 'tex:pomelo-loc:v2';
  const cached = TEXTURE_CACHE.get(key);
  if (cached) return cached;

  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#c8242b');
    grad.addColorStop(0.35, '#df2c32');
    grad.addColorStop(0.7, '#b5161e');
    grad.addColorStop(1, '#780b12');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const sun = ctx.createRadialGradient(242, 118, 12, 256, 132, 115);
    sun.addColorStop(0, 'rgba(255, 152, 122, 0.34)');
    sun.addColorStop(1, 'rgba(255, 152, 122, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    const rand = mulberry32(4177);
    ctx.fillStyle = 'rgba(255, 224, 186, 0.08)';
    for (let i = 0; i < 360; i += 1) {
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h, 1.8 + rand() * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold italic 74px Georgia, "Times New Roman", serif';
    ctx.fillStyle = 'rgba(72, 10, 6, 0.58)';
    ctx.fillText('Lộc', 258, 148);
    const goldGrad = ctx.createLinearGradient(0, 108, 0, 180);
    goldGrad.addColorStop(0, '#fff3b8');
    goldGrad.addColorStop(0.5, '#ffd44d');
    goldGrad.addColorStop(1, '#d9981e');
    ctx.fillStyle = goldGrad;
    ctx.fillText('Lộc', 256, 145);
    ctx.strokeStyle = 'rgba(255, 248, 212, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.strokeText('Lộc', 256, 145);
    ctx.restore();
  }

  return finalizeTexture(canvas, key);
}

/** Organic variegated emerald watermelon with ornate crimson-gold diamond "Phúc" plaque (2:1) */
export function getWatermelonTexture(): THREE.CanvasTexture {
  const key = 'tex:watermelon:v2';
  const cached = TEXTURE_CACHE.get(key);
  if (cached) return cached;

  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#38804c';
    ctx.fillRect(0, 0, w, h);

    const stripes = 10;
    const step = w / stripes;
    for (let s = 0; s < stripes; s += 1) {
      const baseX = s * step;
      ctx.fillStyle = '#194726';
      ctx.beginPath();
      ctx.moveTo(baseX, 0);
      for (let y = 0; y <= h; y += 16) {
        const jag = Math.sin(y * 0.16 + s * 1.7) * 5.5;
        ctx.lineTo(baseX + jag, y);
      }
      for (let y = h; y >= 0; y -= 16) {
        const jag = Math.cos(y * 0.14 + s * 2.1) * 5.5;
        ctx.lineTo(baseX + step * 0.44 + jag, y);
      }
      ctx.closePath();
      ctx.fill();
    }

    ctx.save();
    ctx.translate(256, 132);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = 'rgba(20, 8, 6, 0.35)';
    ctx.fillRect(-35, -35, 74, 74);
    ctx.fillStyle = '#c81922';
    ctx.fillRect(-36, -36, 72, 72);
    ctx.strokeStyle = '#f8cf5c';
    ctx.lineWidth = 4;
    ctx.strokeRect(-30, -30, 60, 60);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-24, -24, 48, 48);
    ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = '#fff0a8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold italic 27px Georgia, "Times New Roman", serif';
    ctx.fillText('Phúc', 0, 2);
    ctx.restore();
  }

  return finalizeTexture(canvas, key, { wrap: true });
}

/** Ornate silk brocade calligraphy scroll/tag/envelope texture */
export function getCalligraphyTexture(options: {
  bgColor: string;
  textColor: string;
  text: string;
  borderColor?: string;
  width?: number;
  height?: number;
  fontSize?: number;
  showSeal?: boolean;
  envelopeFlap?: boolean;
}): THREE.CanvasTexture {
  const {
    bgColor,
    textColor,
    text,
    borderColor = '#e8bd4c',
    width = 256,
    height = 256,
    fontSize = 64,
    showSeal = false,
    envelopeFlap = false,
  } = options;

  const key = `tex:cal:v2:${bgColor}:${textColor}:${text}:${borderColor}:${width}:${height}:${fontSize}:${showSeal ? 1 : 0}:${envelopeFlap ? 1 : 0}`;
  const cached = TEXTURE_CACHE.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(255, 224, 140, 0.13)';
    ctx.lineWidth = 2;
    for (let y = 26; y < height; y += 54) {
      for (let x = 26; x < width; x += 54) {
        ctx.beginPath();
        ctx.arc(x, y, 16, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    if (borderColor) {
      const m = Math.max(8, Math.round(Math.min(width, height) * 0.055));
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = Math.max(4, Math.round(Math.min(width, height) * 0.025));
      ctx.strokeRect(m, m, width - m * 2, height - m * 2);
      ctx.lineWidth = 1.8;
      ctx.strokeRect(m + 7, m + 7, width - (m + 7) * 2, height - (m + 7) * 2);

      const cs = 10;
      for (const [cx, cy] of [
        [m + 4, m + 4],
        [width - m - 4 - cs, m + 4],
        [m + 4, height - m - 4 - cs],
        [width - m - 4 - cs, height - m - 4 - cs],
      ]) {
        ctx.fillStyle = borderColor;
        ctx.fillRect(cx, cy, cs, cs);
      }
    }

    if (envelopeFlap) {
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(14, height * 0.22);
      ctx.quadraticCurveTo(width / 2, height * 0.36, width - 14, height * 0.22);
      ctx.stroke();
    }

    const lines = text.split('\n');
    const lineHeight = fontSize * 1.15;
    const centerY = envelopeFlap ? height * 0.58 : height * 0.5;
    const startY = centerY - ((lines.length - 1) * lineHeight) / 2;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 italic ${fontSize}px Georgia, "Times New Roman", serif`;

    lines.forEach((line, idx) => {
      const ly = startY + idx * lineHeight;
      ctx.fillStyle = 'rgba(42, 8, 6, 0.35)';
      ctx.fillText(line, width / 2 + 2, ly + 2.5);
      ctx.fillStyle = textColor;
      ctx.fillText(line, width / 2, ly);
    });

    if (showSeal) {
      const sw = 20;
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(width - 36, height - 38, sw, sw);
      ctx.fillStyle = borderColor;
      ctx.font = 'bold 12px Georgia, serif';
      ctx.fillText('Xuân', width - 26, height - 28);
    }
  }

  return finalizeTexture(canvas, key);
}

/** Glowing ribbed silk lantern texture */
export function getLanternSilkTexture(
  baseColor: string,
  ribColor: string,
  centerText?: string
): THREE.CanvasTexture {
  const key = `tex:lantern-silk:v2:${baseColor}:${ribColor}:${centerText ?? ''}`;
  const cached = TEXTURE_CACHE.get(key);
  if (cached) return cached;

  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#8d1418');
    grad.addColorStop(0.28, baseColor);
    grad.addColorStop(0.55, '#df291f');
    grad.addColorStop(0.82, baseColor);
    grad.addColorStop(1, '#7a1014');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const ribs = 16;
    for (let i = 0; i < ribs; i += 1) {
      const x = (i / ribs) * w;
      ctx.strokeStyle = 'rgba(72, 12, 10, 0.42)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();

      ctx.strokeStyle = ribColor;
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x + 2, 0);
      ctx.lineTo(x + 2, h);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (centerText) {
      for (const mx of [w * 0.25, w * 0.75]) {
        ctx.save();
        ctx.translate(mx, h * 0.5);
        ctx.strokeStyle = '#ffdf78';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 36, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffe99c';
        ctx.font = 'bold italic 34px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(centerText, 0, 2);
        ctx.restore();
      }
    }
  }

  return finalizeTexture(canvas, key, { wrap: true });
}

/** Ornate crimson paper fan texture with golden clouds & blossoms */
export function getFanArtTexture(): THREE.CanvasTexture {
  const key = 'tex:fan-art:v2';
  const cached = TEXTURE_CACHE.get(key);
  if (cached) return cached;

  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createRadialGradient(w / 2, h, 30, w / 2, h, w * 0.56);
    grad.addColorStop(0, '#8f1318');
    grad.addColorStop(0.55, '#c41e24');
    grad.addColorStop(0.9, '#d62a2d');
    grad.addColorStop(1, '#f0bf4d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#f5ca5c';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(w / 2, h, w * 0.48, Math.PI, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w / 2, h, w * 0.43, Math.PI, Math.PI * 2);
    ctx.stroke();

    const blossoms: Array<[number, number, number]> = [
      [148, 122, 16],
      [205, 86, 13],
      [256, 72, 18],
      [310, 92, 14],
      [365, 130, 16],
      [182, 162, 11],
      [330, 165, 11],
    ];
    for (const [bx, by, br] of blossoms) {
      ctx.save();
      ctx.translate(bx, by);
      ctx.fillStyle = 'rgba(250, 212, 102, 0.85)';
      for (let p = 0; p < 5; p += 1) {
        ctx.save();
        ctx.rotate((p * Math.PI * 2) / 5);
        ctx.beginPath();
        ctx.ellipse(br * 0.56, 0, br * 0.46, br * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#fff5cc';
      ctx.beginPath();
      ctx.arc(0, 0, br * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  return finalizeTexture(canvas, key);
}

/** Golden papaya green-to-amber ripeness gradient texture */
export function getPapayaTexture(): THREE.CanvasTexture {
  const key = 'tex:papaya:v1';
  const cached = TEXTURE_CACHE.get(key);
  if (cached) return cached;

  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#5a9638');
    g.addColorStop(0.4, '#b8b832');
    g.addColorStop(0.75, '#f29e24');
    g.addColorStop(1, '#e87c1e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  return finalizeTexture(canvas, key);
}

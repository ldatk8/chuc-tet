'use client';

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { HouseExteriorTier } from '@/lib/neighborhood';
import {
  BLOSSOM_PUFF_GEO,
  CYLINDER_GEO,
  LANTERN_BODY_GEO,
  TAPER_PILLAR_GEO,
  THATCH_CONE_GEO,
  UNIT_BOX_GEO,
  getCurvedVietnameseRoofGeometry,
  getFrontSlopeGableRoofGeometry,
  getGableRoofGeometry,
  getWavyFlagGeometry,
  type ExteriorThemeMaterials,
} from './NeighborhoodTextures';

export type HouseMaterialSlot = keyof ExteriorThemeMaterials;

export interface MergedBatchSpec<Slot extends string = HouseMaterialSlot> {
  slot: Slot;
  geometry: THREE.BufferGeometry;
  castShadow: boolean;
  receiveShadow: boolean;
}

const SHADOW_CAST_SLOTS = new Set<string>([
  'wallMain',
  'wallAccent',
  'roofMain',
  'roofThatch',
  'woodDark',
  'woodWarm',
]);

const SHADOW_RECEIVE_SLOTS = new Set<string>([
  'courtyardBrick',
  'stonePaver',
  'grassBase',
  'wallMain',
  'wallAccent',
  'curbYellow',
]);

function normalizeGeometryForMerge(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') {
      g.deleteAttribute(name);
    }
  }
  if (!g.getAttribute('normal')) {
    g.computeVertexNormals();
  }
  if (!g.getAttribute('uv')) {
    const count = g.getAttribute('position').count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  return g;
}

interface BasePrimitives {
  box: THREE.BufferGeometry;
  cyl: THREE.BufferGeometry;
  taper: THREE.BufferGeometry;
  sphere: THREE.BufferGeometry;
  puff: THREE.BufferGeometry;
  cone: THREE.BufferGeometry;
  gableX: THREE.BufferGeometry;
  gableZ: THREE.BufferGeometry;
  curvedRoofX: THREE.BufferGeometry;
  flag: THREE.BufferGeometry;
}

let cachedPrimitives: BasePrimitives | null = null;

function getPrimitives(): BasePrimitives {
  if (cachedPrimitives) return cachedPrimitives;
  cachedPrimitives = {
    box: normalizeGeometryForMerge(UNIT_BOX_GEO),
    cyl: normalizeGeometryForMerge(CYLINDER_GEO),
    taper: normalizeGeometryForMerge(TAPER_PILLAR_GEO),
    sphere: normalizeGeometryForMerge(LANTERN_BODY_GEO),
    puff: normalizeGeometryForMerge(BLOSSOM_PUFF_GEO),
    cone: normalizeGeometryForMerge(THATCH_CONE_GEO),
    gableX: normalizeGeometryForMerge(getFrontSlopeGableRoofGeometry()),
    gableZ: normalizeGeometryForMerge(getGableRoofGeometry()),
    curvedRoofX: normalizeGeometryForMerge(getCurvedVietnameseRoofGeometry()),
    flag: normalizeGeometryForMerge(getWavyFlagGeometry()),
  };
  return cachedPrimitives;
}

const TEMP_MAT4 = new THREE.Matrix4();
const TEMP_POS = new THREE.Vector3();
const TEMP_QUAT = new THREE.Quaternion();
const TEMP_EULER = new THREE.Euler();
const TEMP_SCALE = new THREE.Vector3();

/**
 * High-performance static geometry batcher: collects primitives per material slot,
 * applies transforms once, merges each slot into 1 single BufferGeometry, and
 * immediately disposes all intermediate clones.
 */
export class GeometryBatcher<Slot extends string = HouseMaterialSlot> {
  private buckets = new Map<Slot, THREE.BufferGeometry[]>();

  private push(
    slot: Slot,
    base: THREE.BufferGeometry,
    pos: [number, number, number],
    scale: [number, number, number],
    rot: [number, number, number] = [0, 0, 0]
  ) {
    const clone = base.clone();
    TEMP_POS.set(pos[0], pos[1], pos[2]);
    TEMP_EULER.set(rot[0], rot[1], rot[2], 'XYZ');
    TEMP_QUAT.setFromEuler(TEMP_EULER);
    TEMP_SCALE.set(scale[0], scale[1], scale[2]);
    TEMP_MAT4.compose(TEMP_POS, TEMP_QUAT, TEMP_SCALE);
    clone.applyMatrix4(TEMP_MAT4);

    let list = this.buckets.get(slot);
    if (!list) {
      list = [];
      this.buckets.set(slot, list);
    }
    list.push(clone);
  }

  addBox(
    slot: Slot,
    pos: [number, number, number],
    scale: [number, number, number],
    rot?: [number, number, number]
  ) {
    this.push(slot, getPrimitives().box, pos, scale, rot);
  }

  addCyl(
    slot: Slot,
    pos: [number, number, number],
    scale: [number, number, number],
    rot?: [number, number, number]
  ) {
    this.push(slot, getPrimitives().cyl, pos, scale, rot);
  }

  addTaper(
    slot: Slot,
    pos: [number, number, number],
    scale: [number, number, number],
    rot?: [number, number, number]
  ) {
    this.push(slot, getPrimitives().taper, pos, scale, rot);
  }

  addSphere(
    slot: Slot,
    pos: [number, number, number],
    scale: [number, number, number],
    rot?: [number, number, number]
  ) {
    this.push(slot, getPrimitives().sphere, pos, scale, rot);
  }

  addPuff(
    slot: Slot,
    pos: [number, number, number],
    scale: [number, number, number],
    rot?: [number, number, number]
  ) {
    this.push(slot, getPrimitives().puff, pos, scale, rot);
  }

  addCone(
    slot: Slot,
    pos: [number, number, number],
    scale: [number, number, number],
    rot?: [number, number, number]
  ) {
    this.push(slot, getPrimitives().cone, pos, scale, rot);
  }

  addGableX(
    slot: Slot,
    pos: [number, number, number],
    scale: [number, number, number],
    rot?: [number, number, number]
  ) {
    this.push(slot, getPrimitives().gableX, pos, scale, rot);
  }

  addGableZ(
    slot: Slot,
    pos: [number, number, number],
    scale: [number, number, number],
    rot?: [number, number, number]
  ) {
    this.push(slot, getPrimitives().gableZ, pos, scale, rot);
  }

  addCurvedRoofX(
    slot: Slot,
    pos: [number, number, number],
    scale: [number, number, number],
    rot?: [number, number, number]
  ) {
    this.push(slot, getPrimitives().curvedRoofX, pos, scale, rot);
  }

  addFlag(
    slot: Slot,
    pos: [number, number, number],
    scale: [number, number, number],
    rot?: [number, number, number]
  ) {
    this.push(slot, getPrimitives().flag, pos, scale, rot);
  }

  build(
    shadowCasters: ReadonlySet<string> = SHADOW_CAST_SLOTS,
    shadowReceivers: ReadonlySet<string> = SHADOW_RECEIVE_SLOTS
  ): MergedBatchSpec<Slot>[] {
    const results: MergedBatchSpec<Slot>[] = [];
    for (const [slot, geoms] of this.buckets.entries()) {
      if (geoms.length === 0) continue;
      const merged = mergeGeometries(geoms, false);
      for (let i = 0; i < geoms.length; i += 1) {
        geoms[i].dispose();
      }
      if (merged) {
        merged.computeBoundingSphere();
        results.push({
          slot,
          geometry: merged,
          castShadow: shadowCasters.has(slot),
          receiveShadow: shadowReceivers.has(slot),
        });
      }
    }
    this.buckets.clear();
    return results;
  }
}

// ============================================================================
// ARCHITECTURAL SUB-ASSEMBLY HELPERS (Shared across all 6 House Tiers)
// ============================================================================
function addGableRoofWithCoping(
  b: GeometryBatcher,
  cx: number,
  y: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  roofSlot: HouseMaterialSlot = 'roofMain',
  withCoping = true
) {
  // Inner gable wall triangle
  b.addGableX('wallMain', [cx, y - 0.02, cz], [w * 0.88, h * 0.94, d * 0.86]);
  // Outer roof slopes
  b.addGableX(roofSlot, [cx, y, cz], [w, h, d]);

  if (withCoping) {
    // Ridge beam
    b.addBox('mortarTrim', [cx, y + h + 0.035, cz], [w + 0.08, 0.09, 0.12]);
    // End ridge caps
    b.addBox('mortarTrim', [cx - w * 0.5, y + h + 0.08, cz], [0.1, 0.14, 0.14]);
    b.addBox('mortarTrim', [cx + w * 0.5, y + h + 0.08, cz], [0.1, 0.14, 0.14]);

    const halfSpan = d * 0.55;
    const rafterLen = Math.hypot(halfSpan, h) + 0.06;
    const angle = Math.atan2(h, halfSpan);
    for (const gx of [cx - w * 0.495, cx + w * 0.495]) {
      b.addBox(
        'mortarTrim',
        [gx, y + h * 0.5 + 0.02, cz - halfSpan * 0.5],
        [0.09, 0.08, rafterLen],
        [-angle, 0, 0]
      );
      b.addBox(
        'mortarTrim',
        [gx, y + h * 0.5 + 0.02, cz + halfSpan * 0.5],
        [0.09, 0.08, rafterLen],
        [angle, 0, 0]
      );
    }
  }
}

function addCurvedRoofWithOrnaments(
  b: GeometryBatcher,
  cx: number,
  y: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  ornateCrest = false
) {
  // Inner gable wall triangles filling the ends cleanly
  b.addGableX('wallMain', [cx, y - 0.02, cz], [w * 0.88, h * 0.88, d * 0.78]);
  // Sculpted concave curved tiled roof with upturned eaves (đầu đao)
  b.addCurvedRoofX('roofMain', [cx, y, cz], [w, h, d]);
  // Sculpted grey mortar ridge
  b.addBox('mortarTrim', [cx, y + h + 0.035, cz], [w + 0.06, 0.095, 0.13]);
  // Upturned ridge end finials (kìm nóc)
  b.addBox('mortarTrim', [cx - w * 0.49, y + h + 0.13, cz], [0.12, 0.22, 0.14], [0, 0, 0.26]);
  b.addBox('mortarTrim', [cx + w * 0.49, y + h + 0.13, cz], [0.12, 0.22, 0.14], [0, 0, -0.26]);

  if (ornateCrest) {
    // Central lotus/cloud crest ornament (hoa văn đỉnh mái Biệt phủ)
    b.addBox('mortarTrim', [cx, y + h + 0.15, cz], [0.46, 0.18, 0.11]);
    b.addSphere('mortarTrim', [cx, y + h + 0.28, cz], [0.14, 0.14, 0.1]);
  }

  // Sweeping gable coping ribs
  const halfSpan = d * 0.54;
  const rafterLen = Math.hypot(halfSpan, h * 0.92);
  const angle = Math.atan2(h * 0.92, halfSpan);
  for (const gx of [cx - w * 0.49, cx + w * 0.49]) {
    b.addBox(
      'mortarTrim',
      [gx, y + h * 0.48, cz - halfSpan * 0.5],
      [0.09, 0.08, rafterLen],
      [-angle, 0, 0]
    );
    b.addBox(
      'mortarTrim',
      [gx, y + h * 0.48, cz + halfSpan * 0.5],
      [0.09, 0.08, rafterLen],
      [angle, 0, 0]
    );
  }
}

function addLanternRow(
  b: GeometryBatcher,
  y: number,
  z: number,
  xStart: number,
  xEnd: number,
  count: number,
  sag = 0.08,
  radius = 0.1
) {
  for (let i = 0; i < count; i += 1) {
    const t = count <= 1 ? 0.5 : i / (count - 1);
    const x = xStart + (xEnd - xStart) * t;
    const ly = y - 4 * t * (1 - t) * sag;
    b.addSphere('lanternRedGlow', [x, ly, z], [radius, radius * 1.18, radius]);
    b.addCyl('woodDark', [x, ly + radius * 1.15, z], [radius * 0.45, 0.04, radius * 0.45]);
  }
}

function addSideLanternRow(
  b: GeometryBatcher,
  x: number,
  y: number,
  zStart: number,
  zEnd: number,
  count: number,
  radius = 0.095
) {
  for (let i = 0; i < count; i += 1) {
    const t = count <= 1 ? 0.5 : i / (count - 1);
    const z = zStart + (zEnd - zStart) * t;
    b.addSphere('lanternRedGlow', [x, y, z], [radius, radius * 1.18, radius]);
  }
}

function addFairyLightStrand(
  b: GeometryBatcher,
  y: number,
  z: number,
  xStart: number,
  xEnd: number,
  count: number,
  sag = 0.12
) {
  for (let i = 0; i < count; i += 1) {
    const t = count <= 1 ? 0.5 : i / (count - 1);
    const x = xStart + (xEnd - xStart) * t;
    const ly = y - 4 * t * (1 - t) * sag;
    b.addSphere('fairyLightGlow', [x, ly, z], [0.036, 0.036, 0.036]);
  }
}

function addCoupletPair(
  b: GeometryBatcher,
  leftX: number,
  rightX: number,
  y: number,
  z: number,
  h = 0.96,
  w = 0.17,
  withHoanhPhi = false
) {
  b.addBox('coupletLeft', [leftX, y, z], [w, h, 0.035]);
  b.addBox('coupletRight', [rightX, y, z], [w, h, 0.035]);
  b.addBox('lanternGoldGlow', [leftX, y + h * 0.51, z + 0.01], [w * 1.16, 0.04, 0.045]);
  b.addBox('lanternGoldGlow', [leftX, y - h * 0.51, z + 0.01], [w * 1.16, 0.04, 0.045]);
  b.addBox('lanternGoldGlow', [rightX, y + h * 0.51, z + 0.01], [w * 1.16, 0.04, 0.045]);
  b.addBox('lanternGoldGlow', [rightX, y - h * 0.51, z + 0.01], [w * 1.16, 0.04, 0.045]);

  if (withHoanhPhi) {
    const cx = (leftX + rightX) * 0.5;
    const span = Math.abs(rightX - leftX);
    b.addBox(
      'hoanhPhi',
      [cx, y + h * 0.54 + 0.13, z + 0.01],
      [Math.min(1.22, Math.max(0.76, span * 0.78)), 0.24, 0.045]
    );
  }
}

function addMarigoldPot(b: GeometryBatcher, x: number, y: number, z: number, s = 1) {
  b.addTaper('terracottaPot', [x, y + 0.11 * s, z], [0.14 * s, 0.22 * s, 0.14 * s]);
  b.addPuff('foliageGreen', [x, y + 0.24 * s, z], [0.18 * s, 0.12 * s, 0.18 * s]);
  b.addPuff('marigoldGold', [x, y + 0.34 * s, z], [0.19 * s, 0.14 * s, 0.19 * s]);
}

function addKumquatPot(b: GeometryBatcher, x: number, y: number, z: number, s = 1) {
  b.addTaper('terracottaPot', [x, y + 0.16 * s, z], [0.2 * s, 0.32 * s, 0.2 * s]);
  b.addTaper('woodDark', [x, y + 0.44 * s, z], [0.055 * s, 0.4 * s, 0.055 * s]);
  b.addPuff('foliageGreen', [x, y + 0.74 * s, z], [0.36 * s, 0.42 * s, 0.36 * s]);
  // Bright ripe kumquat clusters around foliage
  const offsets: Array<[number, number, number]> = [
    [0.2, 0.78, 0.2],
    [-0.22, 0.72, 0.18],
    [0.14, 0.92, -0.14],
    [-0.14, 0.62, -0.2],
    [0.02, 0.85, 0.26],
  ];
  for (const [ox, oy, oz] of offsets) {
    b.addSphere(
      'kumquatOrange',
      [x + ox * s, y + oy * s, z + oz * s],
      [0.075 * s, 0.075 * s, 0.075 * s]
    );
  }
}

function addPottedBlossomTree(
  b: GeometryBatcher,
  x: number,
  y: number,
  z: number,
  blossomSlot: 'blossomPink' | 'blossomGold' | 'blossomMain',
  s = 1,
  withPot = true
) {
  const baseY = withPot ? y + 0.26 * s : y;
  if (withPot) {
    b.addTaper('terracottaPot', [x, y + 0.14 * s, z], [0.24 * s, 0.28 * s, 0.24 * s]);
  }
  b.addTaper('woodDark', [x, baseY + 0.46 * s, z], [0.08 * s, 0.92 * s, 0.08 * s], [0, 0, 0.08]);
  b.addTaper('woodDark', [x + 0.18 * s, baseY + 0.86 * s, z + 0.05 * s], [0.045 * s, 0.48 * s, 0.045 * s], [0, 0, -0.52]);
  b.addTaper('woodDark', [x - 0.16 * s, baseY + 0.82 * s, z - 0.04 * s], [0.045 * s, 0.44 * s, 0.045 * s], [0, 0, 0.48]);
  b.addPuff(blossomSlot, [x, baseY + 1.12 * s, z], [0.46 * s, 0.36 * s, 0.44 * s]);
  b.addPuff(blossomSlot, [x + 0.32 * s, baseY + 0.98 * s, z + 0.12 * s], [0.34 * s, 0.28 * s, 0.32 * s]);
  b.addPuff(blossomSlot, [x - 0.28 * s, baseY + 0.95 * s, z - 0.08 * s], [0.3 * s, 0.26 * s, 0.3 * s]);
}

function addVietnameseFlag(
  b: GeometryBatcher,
  x: number,
  y: number,
  z: number,
  poleH = 2.0,
  tiltZ = -0.18,
  flagScale = 1
) {
  const topX = x - Math.sin(tiltZ) * poleH;
  const topY = y + Math.cos(tiltZ) * poleH;
  b.addTaper(
    'bambooPole',
    [x - Math.sin(tiltZ) * poleH * 0.5, y + Math.cos(tiltZ) * poleH * 0.5, z],
    [0.032, poleH, 0.032],
    [0, 0, tiltZ]
  );
  b.addFlag(
    'flagVN',
    [topX, topY - 0.24 * flagScale, z],
    [0.72 * flagScale, 0.48 * flagScale, 0.72 * flagScale],
    [0, -0.25, tiltZ * 0.4]
  );
}

function addFestivalFlag(
  b: GeometryBatcher,
  x: number,
  y: number,
  z: number,
  poleH = 1.65,
  tiltZ = -0.34,
  flagScale = 1
) {
  const topX = x - Math.sin(tiltZ) * poleH;
  const topY = y + Math.cos(tiltZ) * poleH;
  b.addTaper(
    'bambooPole',
    [x - Math.sin(tiltZ) * poleH * 0.5, y + Math.cos(tiltZ) * poleH * 0.5, z],
    [0.028, poleH, 0.028],
    [0, 0, tiltZ]
  );
  b.addFlag(
    'flagFest',
    [topX, topY - 0.26 * flagScale, z],
    [0.52 * flagScale, 0.52 * flagScale, 0.52 * flagScale],
    [0, -0.3, tiltZ * 0.45]
  );
}

function addSteps(
  b: GeometryBatcher,
  slot: 'stonePaver' | 'courtyardBrick' | 'mortarTrim',
  cx: number,
  baseY: number,
  zFront: number,
  w: number,
  count = 3
) {
  for (let i = 0; i < count; i += 1) {
    const stepH = 0.08;
    const y = baseY + (count - i) * stepH * 0.5;
    const depth = 0.22 + i * 0.16;
    b.addBox(slot, [cx, y, zFront + i * 0.14], [w, (count - i) * stepH, depth]);
  }
}

function addFirewoodAndPot(b: GeometryBatcher, x: number, y: number, z: number) {
  // Stacked firewood logs
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 3 - row; col += 1) {
      b.addCyl(
        'woodWarm',
        [x + (col - (2 - row) * 0.5) * 0.14, y + 0.07 + row * 0.11, z],
        [0.055, 0.46, 0.055],
        [Math.PI / 2, 0, 0]
      );
    }
  }
  // Round terracotta clay pot beside firewood
  b.addSphere('terracottaPot', [x, y + 0.14, z + 0.42], [0.15, 0.13, 0.15]);
}

function addPorchTeaSet(b: GeometryBatcher, x: number, y: number, z: number) {
  // Table
  b.addBox('woodWarm', [x, y + 0.34, z], [0.54, 0.06, 0.4]);
  for (const lx of [-0.21, 0.21]) {
    for (const lz of [-0.15, 0.15]) {
      b.addBox('woodDark', [x + lx, y + 0.17, z + lz], [0.05, 0.34, 0.05]);
    }
  }
  // Fruit platter on table
  b.addCyl('terracottaPot', [x, y + 0.39, z], [0.13, 0.04, 0.13]);
  b.addSphere('kumquatOrange', [x - 0.04, y + 0.44, z], [0.05, 0.05, 0.05]);
  b.addSphere('marigoldGold', [x + 0.05, y + 0.44, z + 0.02], [0.05, 0.05, 0.05]);
  // Stools
  b.addBox('woodWarm', [x - 0.42, y + 0.22, z], [0.22, 0.05, 0.22]);
  b.addBox('woodDark', [x - 0.42, y + 0.11, z], [0.16, 0.22, 0.16]);
  b.addBox('woodWarm', [x + 0.42, y + 0.22, z], [0.22, 0.05, 0.22]);
  b.addBox('woodDark', [x + 0.42, y + 0.11, z], [0.16, 0.22, 0.16]);
}
// ============================================================================
// TIER 1 — CẤP 1: NHÀ TRANH ĐƠN SƠ (public/phố/1.jpg)
// ============================================================================
function buildTier1(b: GeometryBatcher) {
  // Grassy earth base + stone foundation slab + entrance step
  b.addBox('grassBase', [0, 0.05, 0.05], [3.55, 0.1, 3.5]);
  b.addBox('mortarTrim', [0, 0.14, 0.02], [2.72, 0.12, 2.55]);
  addSteps(b, 'mortarTrim', 0.25, 0.08, 1.32, 0.96, 2);

  // Mud-plaster cottage walls + bamboo/timber vertical frame posts
  b.addBox('wallMain', [0, 0.88, -0.25], [2.38, 1.36, 1.88]);
  for (const px of [-1.18, 0, 1.18]) {
    b.addCyl('woodDark', [px, 0.88, 0.69], [0.055, 1.38, 0.055]);
    b.addCyl('woodDark', [px, 0.88, -1.19], [0.055, 1.38, 0.055]);
  }
  // Front veranda posts + low bamboo railing on right side
  for (const px of [-1.18, -0.1, 0.68, 1.18]) {
    b.addCyl('woodDark', [px, 0.86, 1.18], [0.055, 1.32, 0.055]);
  }
  b.addBox('woodWarm', [0.93, 0.44, 1.18], [0.48, 0.06, 0.05]);
  b.addBox('woodWarm', [0.93, 0.3, 1.18], [0.48, 0.24, 0.03]);

  // Thick Golden-Straw Thatched Gable Roof overhanging porch + bamboo ridge ribs
  b.addGableX('wallMain', [0, 1.54, -0.25], [2.32, 0.92, 1.82]);
  b.addGableX('roofThatch', [0, 1.5, 0.02], [3.08, 1.06, 2.9]);
  // Bamboo ridge pole & 5 cross hold-down ribs on top of thatch
  b.addCyl('bambooPole', [0, 2.57, 0.02], [0.075, 3.16, 0.075], [0, 0, Math.PI / 2]);
  for (const rx of [-1.2, -0.6, 0, 0.6, 1.2]) {
    b.addBox('bambooPole', [rx, 2.08, 0.68], [0.045, 0.055, 1.48], [0.58, 0, 0]);
    b.addBox('bambooPole', [rx, 2.08, -0.64], [0.045, 0.055, 1.48], [-0.58, 0, 0]);
  }

  // Glowing front doorway + lattice front window + side awning window (cửa sổ chống)
  b.addBox('hearthInteriorGlow', [0.28, 0.72, 0.71], [0.68, 1.06, 0.06]);
  b.addBox('woodDark', [0.28, 1.26, 0.72], [0.76, 0.07, 0.08]);
  b.addBox('windowGlow', [-0.66, 0.88, 0.71], [0.56, 0.52, 0.06]);
  // Side shuttered window propped open on left wall
  b.addBox('windowGlow', [-1.2, 0.88, -0.22], [0.06, 0.46, 0.52]);
  b.addBox('woodWarm', [-1.38, 1.06, -0.22], [0.42, 0.05, 0.56], [0, 0, 0.42]);

  // Front wooden porch bench (ghế băng gỗ)
  b.addBox('woodWarm', [-0.66, 0.42, 0.96], [0.84, 0.06, 0.3]);
  b.addBox('woodWarm', [-0.66, 0.58, 0.82], [0.84, 0.24, 0.05]);
  b.addBox('woodDark', [-1.0, 0.29, 0.96], [0.06, 0.24, 0.26]);
  b.addBox('woodDark', [-0.32, 0.29, 0.96], [0.06, 0.24, 0.26]);

  // Left side firewood pile + clay pot
  addFirewoodAndPot(b, -1.45, 0.1, -0.35);

  // Red couplets flanking doorway + 3 glowing red porch lanterns
  addCoupletPair(b, -0.14, 0.7, 0.76, 0.76, 0.82, 0.14, false);
  addLanternRow(b, 1.38, 1.22, -0.92, 0.96, 3, 0.05, 0.105);

  // Marigold pots at steps + small pink peach blossom branch pot
  addMarigoldPot(b, -0.28, 0.1, 1.48, 0.95);
  addMarigoldPot(b, 0.86, 0.1, 1.48, 0.95);
  addPottedBlossomTree(b, 1.36, 0.1, 1.25, 'blossomPink', 0.62, true);

  // Tilted bamboo flagpole with Vietnamese National Flag
  addVietnameseFlag(b, 1.28, 0.18, 1.28, 2.15, -0.18, 0.92);
}

// ============================================================================
// TIER 2 — CẤP 2: NHÀ NGÓI ĐƠN SƠ (public/phố/2.jpg)
// ============================================================================
function buildTier2(b: GeometryBatcher) {
  // Terracotta brick courtyard base with raised brick rim & 3 front steps
  b.addBox('courtyardBrick', [0, 0.08, 0.08], [4.05, 0.16, 3.95]);
  b.addBox('terracottaPot', [0, 0.17, -1.86], [4.08, 0.08, 0.1]);
  b.addBox('terracottaPot', [-1.98, 0.17, 0.08], [0.1, 0.08, 3.95]);
  b.addBox('terracottaPot', [1.98, 0.17, 0.08], [0.1, 0.08, 3.95]);
  addSteps(b, 'courtyardBrick', 0, 0.08, 1.5, 1.25, 3);

  // Main ochre plaster house + exposed red-brick corner patches
  b.addBox('wallMain', [0, 0.96, -0.35], [2.98, 1.58, 2.18]);
  for (const cx of [-1.46, 1.46]) {
    b.addBox('terracottaPot', [cx, 0.56, 0.66], [0.14, 0.68, 0.24]);
    b.addBox('terracottaPot', [cx, 1.18, -1.36], [0.14, 0.55, 0.22]);
  }

  // Classic Terracotta Tiled Gable Roof with grey mortar ridge & gable coping
  addGableRoofWithCoping(b, 0, 1.74, -0.12, 3.36, 1.04, 3.05, 'roofMain', true);

  // Veranda pillars + low wooden side rails
  for (const px of [-1.4, -0.48, 0.48, 1.4]) {
    b.addCyl('woodDark', [px, 0.95, 1.18], [0.06, 1.54, 0.06]);
  }
  b.addBox('woodWarm', [-0.94, 0.48, 1.18], [0.88, 0.06, 0.06]);
  b.addBox('woodWarm', [0.94, 0.48, 1.18], [0.88, 0.06, 0.06]);

  // Glowing central doorway + 2 wooden lattice windows + side shuttered window with mini tiled awning
  b.addBox('hearthInteriorGlow', [0, 0.82, 0.76], [0.82, 1.22, 0.07]);
  b.addBox('woodDark', [-0.46, 0.82, 0.77], [0.1, 1.24, 0.08]);
  b.addBox('woodDark', [0.46, 0.82, 0.77], [0.1, 1.24, 0.08]);
  b.addBox('windowGlow', [-0.95, 0.98, 0.76], [0.58, 0.58, 0.07]);
  b.addBox('windowGlow', [0.95, 0.98, 0.76], [0.58, 0.58, 0.07]);
  // Side window + mini terracotta awning
  b.addBox('windowGlow', [-1.51, 0.96, -0.35], [0.06, 0.54, 0.62]);
  b.addBox('roofMain', [-1.66, 1.28, -0.35], [0.36, 0.07, 0.74], [0, 0, 0.34]);

  // Side bench + firewood stack
  b.addBox('woodWarm', [-1.68, 0.38, -0.25], [0.28, 0.06, 0.86]);
  addFirewoodAndPot(b, 1.66, 0.16, -0.45);

  // Red couplets flanking entrance + 6 front lanterns + 3 side lanterns
  addCoupletPair(b, -0.5, 0.5, 0.84, 1.23, 0.92, 0.15, false);
  addLanternRow(b, 1.56, 1.28, -1.28, 1.28, 6, 0.06, 0.105);
  addSideLanternRow(b, -1.62, 1.56, -1.05, 0.65, 3, 0.09);

  // Rows of yellow marigold pots flanking steps + lush potted kumquat tree
  for (const mx of [-1.25, -0.92, -0.62, 0.62, 0.92, 1.25]) {
    addMarigoldPot(b, mx, 0.16, 1.48, 0.95);
  }
  addKumquatPot(b, -1.62, 0.16, 1.12, 0.98);

  // Tilted Vietnamese Flag
  addVietnameseFlag(b, 1.56, 0.18, 1.38, 2.35, -0.16, 0.96);
}

// ============================================================================
// TIER 3 — CẤP 3: NHÀ TRUYỀN THỐNG 1 TẦNG (public/phố/3.jpg)
// ============================================================================
function buildTier3(b: GeometryBatcher) {
  // Wide stone-paved courtyard with brick edging & wide 3-step stone stairs
  b.addBox('stonePaver', [0, 0.08, 0.12], [4.75, 0.16, 4.45]);
  b.addBox('terracottaPot', [0, 0.17, -2.06], [4.78, 0.09, 0.12]);
  b.addBox('terracottaPot', [-2.34, 0.17, 0.12], [0.12, 0.09, 4.45]);
  b.addBox('terracottaPot', [2.34, 0.17, 0.12], [0.12, 0.09, 4.45]);
  b.addBox('stonePaver', [0, 0.24, -0.18], [4.05, 0.16, 3.1]);
  addSteps(b, 'stonePaver', 0, 0.14, 1.44, 1.65, 3);

  // Classic 3-Bay Traditional 1-Story House
  b.addBox('wallMain', [0, 1.16, -0.52], [3.68, 1.68, 2.28]);
  // 4 dark timber front veranda columns + top veranda lintel beam
  for (const px of [-1.72, -0.62, 0.62, 1.72]) {
    b.addCyl('woodDark', [px, 1.14, 1.14], [0.072, 1.64, 0.072]);
    b.addBox('mortarTrim', [px, 0.36, 1.14], [0.2, 0.1, 0.2]); // Stone column plinths
  }
  b.addBox('woodDark', [0, 1.92, 1.14], [3.6, 0.12, 0.12]);

  // Curved Upturned-Eave Terracotta Tiled Roof (Mái ngói cong đầu đao!)
  addCurvedRoofWithOrnaments(b, 0, 1.94, -0.12, 4.38, 1.24, 3.35, false);

  // 3 glowing paneled bay doors (cửa bức bàn) + side lattice windows
  b.addBox('hearthInteriorGlow', [0, 1.0, 0.64], [1.06, 1.32, 0.07]);
  b.addBox('hearthInteriorGlow', [-1.18, 1.0, 0.64], [0.84, 1.24, 0.07]);
  b.addBox('hearthInteriorGlow', [1.18, 1.0, 0.64], [0.84, 1.24, 0.07]);
  // Wooden door mullions
  for (const mx of [-1.62, -0.74, -0.54, 0.54, 0.74, 1.62]) {
    b.addBox('woodDark', [mx, 1.02, 0.67], [0.075, 1.36, 0.07]);
  }
  b.addBox('windowGlow', [-1.86, 1.14, -0.45], [0.07, 0.64, 0.72]);
  b.addBox('windowGlow', [1.86, 1.14, -0.45], [0.07, 0.64, 0.72]);

  // Porch Tea Table + Stools + Fruit Platter on right veranda
  addPorchTeaSet(b, 1.18, 0.32, 1.56);

  // Red couplets on center veranda columns + wrapping red lanterns
  addCoupletPair(b, -0.62, 0.62, 1.06, 1.23, 1.05, 0.18, false);
  addLanternRow(b, 1.76, 1.36, -1.96, 1.96, 7, 0.06, 0.11);
  addSideLanternRow(b, -2.14, 1.78, -1.3, 0.9, 4, 0.095);
  addSideLanternRow(b, 2.14, 1.78, -1.3, 0.9, 4, 0.095);

  // Potted pink peach tree on left, golden apricot tree on right, marigold pots
  addPottedBlossomTree(b, -1.96, 0.16, 1.52, 'blossomPink', 1.02, true);
  addPottedBlossomTree(b, 1.98, 0.16, 1.22, 'blossomGold', 0.94, true);
  addMarigoldPot(b, -1.16, 0.16, 1.78, 1.18);
  addMarigoldPot(b, 1.88, 0.16, 1.86, 1.0);

  // Vietnamese National Flag + Square Five-Color Festival Flag
  addVietnameseFlag(b, 1.84, 0.32, 0.96, 2.85, -0.16, 1.02);
  addFestivalFlag(b, -1.86, 1.2, -0.7, 1.85, 0.36, 0.95);
}

// ============================================================================
// TIER 4 — CẤP 4: NHÀ GÁC LỬNG TRUYỀN THỐNG (public/phố/4.jpg)
// ============================================================================
function buildTier4(b: GeometryBatcher) {
  // Stone-paved brick-rimmed courtyard + 3 wide stone steps
  b.addBox('stonePaver', [0, 0.08, 0.15], [4.95, 0.16, 4.65]);
  b.addBox('terracottaPot', [0, 0.17, -2.14], [4.98, 0.09, 0.12]);
  b.addBox('terracottaPot', [-2.44, 0.17, 0.15], [0.12, 0.09, 4.65]);
  b.addBox('terracottaPot', [2.44, 0.17, 0.15], [0.12, 0.09, 4.65]);
  b.addBox('stonePaver', [0, 0.24, -0.16], [4.08, 0.16, 3.15]);
  addSteps(b, 'stonePaver', 0, 0.14, 1.48, 1.5, 3);

  // Ground Floor 3-Bay House
  b.addBox('wallMain', [0, 1.16, -0.45], [3.68, 1.68, 2.48]);
  for (const px of [-1.72, -0.62, 0.62, 1.72]) {
    b.addCyl('woodDark', [px, 1.12, 1.18], [0.072, 1.6, 0.072]);
  }
  // Wooden porch balustrade railings on left & right wings
  b.addBox('woodWarm', [-1.18, 0.56, 1.18], [1.05, 0.34, 0.08]);
  b.addBox('woodWarm', [1.18, 0.56, 1.18], [1.05, 0.34, 0.08]);

  // Ground floor glowing doorway & flanking lattice windows
  b.addBox('hearthInteriorGlow', [0, 1.0, 0.81], [0.98, 1.32, 0.07]);
  b.addBox('windowGlow', [-1.14, 1.08, 0.81], [0.68, 0.68, 0.07]);
  b.addBox('windowGlow', [1.14, 1.08, 0.81], [0.68, 0.68, 0.07]);
  b.addBox('windowGlow', [-1.86, 1.08, -0.4], [0.07, 0.64, 0.72]);
  b.addBox('windowGlow', [1.86, 1.08, -0.4], [0.07, 0.64, 0.72]);

  // Wrap-around Lower Terracotta Tiled Porch Awning Roof (mái hiên phụ 3 mặt)
  b.addBox('roofMain', [0, 1.94, 1.18], [4.38, 0.11, 0.96], [0.3, 0, 0]);
  b.addBox('roofMain', [-2.06, 1.92, -0.25], [0.62, 0.1, 2.88], [0, 0, 0.32]);
  b.addBox('roofMain', [2.06, 1.92, -0.25], [0.62, 0.1, 2.88], [0, 0, -0.32]);

  // Upper Loft Story + Main Tiled Gable Roof
  b.addBox('wallMain', [0, 2.34, -0.45], [3.54, 0.78, 2.36]);
  addGableRoofWithCoping(b, 0, 2.66, -0.45, 3.92, 1.34, 2.82, 'roofMain', true);
  // Side attic gable windows + mini awnings
  b.addBox('windowGlow', [-1.79, 2.74, -0.45], [0.07, 0.52, 0.52]);
  b.addBox('roofMain', [-1.92, 3.04, -0.45], [0.3, 0.07, 0.62], [0, 0, 0.35]);
  b.addBox('windowGlow', [1.79, 2.74, -0.45], [0.07, 0.52, 0.52]);
  b.addBox('roofMain', [1.92, 3.04, -0.45], [0.3, 0.07, 0.62], [0, 0, -0.35]);

  // Signature Front Dormer Loft (Gác Lửng) + Wooden Loft Balcony Railing!
  b.addBox('wallMain', [0, 2.94, 0.55], [1.82, 0.92, 1.15]);
  b.addBox('windowGlow', [0, 2.96, 1.14], [0.64, 0.64, 0.07]);
  b.addBox('woodDark', [-0.66, 2.94, 1.13], [0.58, 0.84, 0.06]);
  b.addBox('woodDark', [0.66, 2.94, 1.13], [0.58, 0.84, 0.06]);
  // Dormer pitched tiled roof
  b.addBox('roofMain', [0, 3.46, 0.62], [2.12, 0.12, 1.48], [0.22, 0, 0]);
  b.addBox('mortarTrim', [0, 3.64, -0.02], [2.14, 0.08, 0.12]);
  // Full-width wooden loft balcony balustrade sitting on front veranda roof
  b.addBox('woodWarm', [0, 2.38, 1.16], [3.38, 0.36, 0.1]);
  b.addBox('woodDark', [0, 2.58, 1.16], [3.46, 0.07, 0.14]);

  // Red couplets + Hoành Phi plaque over entrance
  addCoupletPair(b, -0.62, 0.62, 1.06, 1.25, 1.02, 0.18, true);

  // Warm Golden Fairy Light Strands + Glowing Red Lanterns under eaves!
  addFairyLightStrand(b, 1.78, 1.62, -1.96, 1.96, 13, 0.12);
  addLanternRow(b, 1.66, 1.68, -1.86, 1.86, 6, 0.06, 0.11);
  addSideLanternRow(b, -2.28, 1.68, -1.1, 0.9, 3, 0.095);
  addSideLanternRow(b, 2.28, 1.68, -1.1, 0.9, 3, 0.095);

  // Side wooden bench + mini wooden ladder
  b.addBox('woodWarm', [-2.12, 0.38, 0.2], [0.34, 0.06, 0.78]);
  b.addBox('woodWarm', [-1.88, 0.56, 0.95], [0.06, 0.85, 0.34], [0, 0, -0.25]);

  // Potted kumquat (left), pink peach tree (right), twin marigold rows
  addKumquatPot(b, -2.06, 0.16, 1.22, 1.05);
  addPottedBlossomTree(b, 2.08, 0.16, 1.38, 'blossomPink', 1.06, true);
  for (const mx of [-1.46, -1.15, -0.84, 0.84, 1.15, 1.46]) {
    addMarigoldPot(b, mx, 0.16, 1.68, 0.96);
  }

  // Tilted Vietnamese National Flag on front porch
  addVietnameseFlag(b, -0.78, 1.65, 1.36, 1.92, -0.32, 1.02);
}
// ============================================================================
// TIER 5 — CẤP 5: NHÀ LẦU 2 TẦNG TRUYỀN THỐNG (public/phố/5.jpg)
// ============================================================================
function buildTier5(b: GeometryBatcher) {
  // Terracotta-tiled patio with grey stone coping border & grand stone steps
  b.addBox('courtyardBrick', [0, 0.09, 0.12], [5.45, 0.18, 5.15]);
  b.addBox('mortarTrim', [0, 0.19, -2.4], [5.48, 0.09, 0.14]);
  b.addBox('mortarTrim', [-2.68, 0.19, 0.12], [0.14, 0.09, 5.15]);
  b.addBox('mortarTrim', [2.68, 0.19, 0.12], [0.14, 0.09, 5.15]);
  b.addBox('stonePaver', [0, 0.25, -0.22], [4.35, 0.16, 3.25]);
  addSteps(b, 'stonePaver', 0, 0.14, 1.48, 1.72, 3);

  // Ground Floor: 3-Bay Veranda with 4 dark timber columns
  b.addBox('wallMain', [0, 1.15, -0.58], [3.95, 1.66, 2.38]);
  for (const px of [-1.86, -0.66, 0.66, 1.86]) {
    b.addCyl('woodDark', [px, 1.12, 1.14], [0.078, 1.62, 0.078]);
    b.addBox('mortarTrim', [px, 0.36, 1.14], [0.22, 0.1, 0.22]);
  }
  b.addBox('woodDark', [0, 1.9, 1.14], [3.92, 0.12, 0.12]);

  // Ground Floor glowing bay doors + side windows
  b.addBox('hearthInteriorGlow', [0, 1.0, 0.63], [1.14, 1.34, 0.07]);
  b.addBox('hearthInteriorGlow', [-1.24, 1.02, 0.63], [0.84, 1.24, 0.07]);
  b.addBox('hearthInteriorGlow', [1.24, 1.02, 0.63], [0.84, 1.24, 0.07]);
  b.addBox('windowGlow', [-2.0, 1.12, -0.52], [0.07, 0.68, 0.78]);
  b.addBox('windowGlow', [2.0, 1.12, -0.52], [0.07, 0.68, 0.78]);

  // Lower Sweeping Curved Terracotta Veranda Roof (mái tầng 1 đầu đao cong!)
  b.addCurvedRoofX('roofMain', [0, 1.84, -0.05], [4.95, 0.62, 3.65]);

  // Second Floor (Tầng 2): recessed wooden gallery + carved wooden balustrade
  b.addBox('wallMain', [0, 2.94, -0.68], [3.78, 1.46, 2.15]);
  // Full-width carved wooden balcony deck & balustrade on 2nd floor
  b.addBox('woodDark', [0, 2.26, 0.66], [3.86, 0.12, 0.72]);
  b.addBox('woodWarm', [0, 2.52, 0.98], [3.74, 0.42, 0.1]);
  b.addBox('woodDark', [0, 2.75, 0.98], [3.82, 0.07, 0.14]);
  b.addBox('woodWarm', [-1.84, 2.52, 0.68], [0.1, 0.42, 0.62]);
  b.addBox('woodWarm', [1.84, 2.52, 0.68], [0.1, 0.42, 0.62]);
  for (const px of [-1.8, -0.64, 0.64, 1.8]) {
    b.addCyl('woodDark', [px, 2.96, 0.98], [0.07, 1.44, 0.07]);
  }
  b.addBox('woodDark', [0, 3.66, 0.98], [3.78, 0.11, 0.11]);

  // Upper floor glowing gallery bays + side shuttered windows
  b.addBox('hearthInteriorGlow', [0, 2.92, 0.42], [1.05, 1.12, 0.07]);
  b.addBox('windowGlow', [-1.18, 2.96, 0.42], [0.74, 0.78, 0.07]);
  b.addBox('windowGlow', [1.18, 2.96, 0.42], [0.74, 0.78, 0.07]);
  b.addBox('windowGlow', [-1.91, 2.98, -0.62], [0.07, 0.64, 0.74]);
  b.addBox('windowGlow', [1.91, 2.98, -0.62], [0.07, 0.64, 0.74]);

  // Upper Sweeping Curved Terracotta Tiled Roof with sculpted grey mortar ridges & finials
  addCurvedRoofWithOrnaments(b, 0, 3.66, -0.22, 4.58, 1.18, 3.25, false);

  // Red couplets + Hoành Phi on ground floor veranda + porch tea set
  addCoupletPair(b, -0.66, 0.66, 1.06, 1.24, 1.04, 0.18, true);
  addPorchTeaSet(b, 1.18, 0.33, 1.48);

  // Double Tiers of Glowing Red Lanterns (Ground eaves + 2nd Floor Gallery eaves!)
  addLanternRow(b, 1.72, 1.62, -2.18, 2.18, 7, 0.06, 0.11);
  addLanternRow(b, 3.48, 1.24, -1.92, 1.92, 5, 0.05, 0.105);
  addSideLanternRow(b, -2.35, 1.72, -1.25, 1.0, 3, 0.095);
  addSideLanternRow(b, 2.35, 1.72, -1.25, 1.0, 3, 0.095);

  // Lush Spring Garden: Golden Apricot (left), Pink Peach (right), Kumquat (side), Marigolds
  addPottedBlossomTree(b, -2.08, 0.18, 1.78, 'blossomGold', 1.12, true);
  addPottedBlossomTree(b, 2.14, 0.18, 1.62, 'blossomPink', 1.14, true);
  addKumquatPot(b, -2.36, 0.18, 0.25, 1.08);
  for (const mx of [-1.45, -1.12, 1.12, 1.45, 1.76]) {
    addMarigoldPot(b, mx, 0.18, 1.92, 0.96);
  }

  // Vietnamese Flag + Pair of Square Five-Color Festival Flags angled from 2nd floor!
  addVietnameseFlag(b, 1.88, 2.65, 0.88, 2.1, -0.34, 1.05);
  addFestivalFlag(b, 1.88, 2.15, 0.94, 1.55, -0.45, 0.95);
  addFestivalFlag(b, -1.88, 2.15, 0.94, 1.55, 0.45, 0.95);
}

// ============================================================================
// TIER 6 — CẤP 6: NHÀ PHỐ BỀ THẾ / BIỆT PHỦ (public/phố/6.jpg)
// ============================================================================
function buildTier6(b: GeometryBatcher) {
  // Grand Stone-Paved Estate Compound (fits cleanly inside 6.1 x 5.9 lot)
  b.addBox('stonePaver', [0, 0.09, 0.05], [6.02, 0.18, 5.82]);
  // Raised inner terrace for main manor
  b.addBox('stonePaver', [0, 0.24, -0.82], [4.35, 0.16, 3.0]);
  addSteps(b, 'stonePaver', 0, 0.14, 0.72, 1.65, 2);

  // Enclosed Traditional Perimeter Wall (Tường rào bao quanh có mái/viền đá xám)
  const wallY = 0.56;
  const wallH = 0.78;
  // Back wall
  b.addBox('wallMain', [0, wallY, -2.76], [5.86, wallH, 0.18]);
  b.addBox('mortarTrim', [0, wallY + wallH * 0.5 + 0.04, -2.76], [5.92, 0.08, 0.24]);
  // Left & Right side walls
  b.addBox('wallMain', [-2.88, wallY, -0.1], [0.18, wallH, 5.36]);
  b.addBox('mortarTrim', [-2.88, wallY + wallH * 0.5 + 0.04, -0.1], [0.24, 0.08, 5.42]);
  b.addBox('wallMain', [2.88, wallY, -0.1], [0.18, wallH, 5.36]);
  b.addBox('mortarTrim', [2.88, wallY + wallH * 0.5 + 0.04, -0.1], [0.24, 0.08, 5.42]);
  // Front wall wings flanking Cổng Tam Quan
  b.addBox('wallMain', [-2.18, wallY, 2.58], [1.46, wallH, 0.18]);
  b.addBox('mortarTrim', [-2.18, wallY + wallH * 0.5 + 0.04, 2.58], [1.5, 0.08, 0.24]);
  b.addBox('wallMain', [2.18, wallY, 2.58], [1.46, wallH, 0.18]);
  b.addBox('mortarTrim', [2.18, wallY + wallH * 0.5 + 0.04, 2.58], [1.5, 0.08, 0.24]);
  // Corner stone piers
  for (const [cx, cz] of [
    [-2.88, 2.58],
    [2.88, 2.58],
    [-2.88, -2.76],
    [2.88, -2.76],
  ]) {
    b.addBox('mortarTrim', [cx, 0.64, cz], [0.3, 0.96, 0.3]);
  }

  // Grand Front CỔNG TAM QUAN (Triple-Bay Curved-Roof Estate Gate!)
  const gateZ = 2.58;
  // 4 main gate piers (central wide bay + 2 side arched bays)
  for (const gx of [-1.42, -0.62, 0.62, 1.42]) {
    const isCenterPier = Math.abs(gx) < 1;
    const h = isCenterPier ? 1.56 : 1.24;
    b.addBox('wallMain', [gx, 0.18 + h * 0.5, gateZ], [0.28, h, 0.3]);
    b.addBox('mortarTrim', [gx, 0.18 + h + 0.04, gateZ], [0.34, 0.08, 0.36]);
  }
  // Wooden gate header beams + two arched dark-wood side doors
  b.addBox('woodDark', [0, 1.62, gateZ], [1.34, 0.18, 0.22]);
  b.addBox('woodWarm', [-1.02, 0.72, gateZ], [0.58, 1.02, 0.08]);
  b.addBox('woodWarm', [1.02, 0.72, gateZ], [0.58, 1.02, 0.08]);
  // Central tall curved tiled gate roof + 2 lower flanking side gate roofs
  addCurvedRoofWithOrnaments(b, 0, 1.72, gateZ, 1.88, 0.54, 1.02, false);
  b.addGableX('roofMain', [-1.06, 1.38, gateZ], [0.96, 0.34, 0.74]);
  b.addGableX('roofMain', [1.06, 1.38, gateZ], [0.96, 0.34, 0.74]);
  // Red couplets on central gate piers + 3 glowing lanterns under gate eaves
  addCoupletPair(b, -0.62, 0.62, 0.88, gateZ + 0.18, 0.94, 0.18, false);
  addLanternRow(b, 1.48, gateZ + 0.12, -0.44, 0.44, 3, 0.04, 0.095);

  // Festive Courtyard Lantern Garland Poles spanning from Gate to Front Corners!
  for (const side of [-1, 1] as const) {
    b.addTaper('bambooPole', [side * 2.74, 1.18, 2.48], [0.032, 2.0, 0.032]);
    addLanternRow(b, 1.82, 2.52, side * 1.45, side * 2.68, 4, 0.14, 0.085);
  }

  // MAJESTIC 2-STORY HERITAGE ESTATE MANOR (Biệt phủ 2 tầng mái đao lộng lẫy!)
  const mz = -1.05;
  // Ground Floor Manor
  b.addBox('wallMain', [0, 1.14, mz], [3.86, 1.64, 2.28]);
  for (const px of [-1.84, -0.64, 0.64, 1.84]) {
    b.addCyl('woodDark', [px, 1.12, mz + 1.54], [0.078, 1.62, 0.078]);
    b.addBox('mortarTrim', [px, 0.36, mz + 1.54], [0.22, 0.1, 0.22]);
  }
  b.addBox('woodDark', [0, 1.9, mz + 1.54], [3.86, 0.12, 0.12]);
  b.addBox('hearthInteriorGlow', [0, 1.0, mz + 1.16], [1.14, 1.32, 0.07]);
  b.addBox('hearthInteriorGlow', [-1.22, 1.02, mz + 1.16], [0.84, 1.24, 0.07]);
  b.addBox('hearthInteriorGlow', [1.22, 1.02, mz + 1.16], [0.84, 1.24, 0.07]);
  b.addBox('windowGlow', [-1.96, 1.1, mz], [0.07, 0.68, 0.78]);
  b.addBox('windowGlow', [1.96, 1.1, mz], [0.07, 0.68, 0.78]);

  // First-floor sweeping curved veranda roof
  b.addCurvedRoofX('roofMain', [0, 1.84, mz + 0.42], [4.92, 0.66, 3.62]);

  // Second Floor Manor + Carved Gallery Deck & Balustrade
  b.addBox('wallMain', [0, 2.98, mz - 0.1], [3.68, 1.48, 2.08]);
  b.addBox('woodDark', [0, 2.28, mz + 1.05], [3.76, 0.12, 0.74]);
  b.addBox('woodWarm', [0, 2.54, mz + 1.36], [3.64, 0.42, 0.1]);
  b.addBox('woodDark', [0, 2.76, mz + 1.36], [3.74, 0.07, 0.14]);
  for (const px of [-1.76, -0.62, 0.62, 1.76]) {
    b.addCyl('woodDark', [px, 2.98, mz + 1.36], [0.07, 1.46, 0.07]);
  }
  b.addBox('woodDark', [0, 3.7, mz + 1.36], [3.7, 0.11, 0.11]);
  b.addBox('hearthInteriorGlow', [0, 2.96, mz + 0.96], [1.06, 1.14, 0.07]);
  b.addBox('windowGlow', [-1.14, 2.98, mz + 0.96], [0.72, 0.76, 0.07]);
  b.addBox('windowGlow', [1.14, 2.98, mz + 0.96], [0.72, 0.76, 0.07]);
  b.addBox('windowGlow', [-1.86, 2.98, mz - 0.08], [0.07, 0.64, 0.72]);
  b.addBox('windowGlow', [1.86, 2.98, mz - 0.08], [0.07, 0.64, 0.72]);

  // Upper Sweeping Curved Roof with Ornate Lotus/Cloud Ridge Crest (hoa văn đỉnh mái!)
  addCurvedRoofWithOrnaments(b, 0, 3.72, mz + 0.25, 4.65, 1.26, 3.25, true);

  // Hoành Phi + Double Rows of Manor Lanterns
  addCoupletPair(b, -0.64, 0.64, 1.06, mz + 1.62, 0.98, 0.17, true);
  addLanternRow(b, 1.72, mz + 1.98, -2.14, 2.14, 7, 0.06, 0.105);
  addLanternRow(b, 3.52, mz + 1.62, -1.86, 1.86, 5, 0.05, 0.105);

  // LUSH ESTATE GARDEN: Grand Peach Tree, Apricot Tree, Twin Kumquats, Tea Screen & Flower Stands!
  addPottedBlossomTree(b, -2.42, 0.18, -0.25, 'blossomPink', 1.32, false);
  addPottedBlossomTree(b, 2.42, 0.18, -0.35, 'blossomGold', 1.22, false);
  addKumquatPot(b, -1.52, 0.18, 1.78, 1.18);
  addKumquatPot(b, 1.56, 0.18, 1.78, 1.18);

  // Outdoor Folding Screen (Bình Phong) + Tea Table in left courtyard
  b.addBox('woodDark', [-2.22, 0.68, 1.05], [0.06, 0.92, 0.96], [0, 0.18, 0]);
  b.addBox('curbYellow', [-2.2, 0.68, 1.05], [0.08, 0.78, 0.82], [0, 0.18, 0]);
  addPorchTeaSet(b, -1.78, 0.18, 1.02);

  // Mini Tết Flower Stand outside right front wall + Marigold pots along gate
  b.addBox('woodWarm', [2.12, 0.44, 2.84], [0.76, 0.36, 0.34]);
  b.addBox('roofThatch', [2.12, 1.02, 2.84], [0.88, 0.08, 0.48], [0.22, 0, 0]);
  b.addCyl('woodDark', [1.78, 0.64, 2.84], [0.03, 0.86, 0.03]);
  b.addCyl('woodDark', [2.46, 0.64, 2.84], [0.03, 0.86, 0.03]);
  addMarigoldPot(b, 1.92, 0.62, 2.84, 0.68);
  addMarigoldPot(b, 2.3, 0.62, 2.84, 0.68);

  for (const mx of [-2.42, -2.02, -1.65, 1.65]) {
    addMarigoldPot(b, mx, 0.18, 2.82, 0.95);
  }

  // Tall Vietnamese Flag + Pair of Square Five-Color Festival Flags!
  addVietnameseFlag(b, 2.15, 0.18, 1.88, 4.35, -0.04, 1.25);
  addFestivalFlag(b, 2.52, 0.18, 1.62, 3.6, -0.14, 1.05);
  addFestivalFlag(b, -2.42, 0.18, 1.72, 3.45, 0.14, 1.02);
}

// ============================================================================
// GLOBAL TIER GEOMETRY CACHE (Built once per tier, shared across ALL houses!)
// ============================================================================
const TIER_BATCH_CACHE = new Map<HouseExteriorTier, readonly MergedBatchSpec[]>();

export function getHouseTierBatches(
  tier: HouseExteriorTier
): readonly MergedBatchSpec[] {
  const hit = TIER_BATCH_CACHE.get(tier);
  if (hit) return hit;

  const batcher = new GeometryBatcher();
  switch (tier) {
    case 1:
      buildTier1(batcher);
      break;
    case 2:
      buildTier2(batcher);
      break;
    case 3:
      buildTier3(batcher);
      break;
    case 4:
      buildTier4(batcher);
      break;
    case 5:
      buildTier5(batcher);
      break;
    case 6:
      buildTier6(batcher);
      break;
  }

  const batches = batcher.build();
  TIER_BATCH_CACHE.set(tier, batches);
  return batches;
}
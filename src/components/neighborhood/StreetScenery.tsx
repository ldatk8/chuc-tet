'use client';

import { memo, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { DINH_LANG_CENTER, FESTIVAL_SQUARE_CENTER } from '@/lib/neighborhood';
import {
  GeometryBatcher,
  type MergedBatchSpec,
} from './HouseGeometryBuilder';
import {
  BLOSSOM_PUFF_GEO,
  CYLINDER_GEO,
  GLOW_PLANE_GEO,
  LANTERN_BODY_GEO,
  TAPER_PILLAR_GEO,
  UNIT_BOX_GEO,
  getAdditiveWarmGlowMaterial,
  getExteriorThemeMaterials,
  getFestiveBannerMaterial,
  getSandySquareMaterial,
  getSharedColorMaterial,
  getTownBrickStreetMaterial,
  type ExteriorThemeMaterials,
} from './NeighborhoodTextures';
import { PlayingKidsCorner } from './PlayingKidsCorner';

interface StreetSceneryProps {
  totalHouses: number;
  minHouseZ: number;
  maxAbsHouseX: number;
  isNight: boolean;
}

// ============================================================================
// CACHED MERGED GEOMETRY FOR CENTRAL FESTIVAL SQUARE (public/phố/full.jpg)
// ============================================================================
type SquareSlot = keyof ExteriorThemeMaterials | 'bannerChucMung' | 'bannerTanXuan' | 'sandyGround';

let cachedSquareBatches: readonly MergedBatchSpec<SquareSlot>[] | null = null;

function addMarketStall(
  b: GeometryBatcher<SquareSlot>,
  cx: number,
  cz: number,
  rotY: number
) {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const toWorld = (lx: number, ly: number, lz: number): [number, number, number] => [
    cx + lx * cos + lz * sin,
    ly,
    cz - lx * sin + lz * cos,
  ];

  // 4 timber posts
  for (const px of [-1.05, 1.05]) {
    for (const pz of [-0.62, 0.62]) {
      b.addCyl('woodDark', toWorld(px, 0.92, pz), [0.055, 1.62, 0.055]);
    }
  }
  // Wooden display table + lower shelf
  b.addBox('woodWarm', toWorld(0, 0.66, 0.05), [2.16, 0.1, 1.1], [0, rotY, 0]);
  b.addBox('woodDark', toWorld(0, 0.34, 0.05), [2.0, 0.56, 0.96], [0, rotY, 0]);

  // Pitched golden-straw thatched stall roof + bamboo ridge
  b.addGableX('roofThatch', toWorld(0, 1.68, 0), [2.65, 0.78, 1.92], [0, rotY, 0]);
  b.addCyl(
    'bambooPole',
    toWorld(0, 2.47, 0),
    [0.055, 2.7, 0.055],
    [0, rotY, Math.PI / 2]
  );

  // Colorful Tết market produce on counter (Bánh Chưng, Kumquats, Marigolds, Blossoms)
  b.addBox('foliageGreen', toWorld(-0.68, 0.82, 0.12), [0.38, 0.22, 0.38], [0, rotY, 0]);
  b.addBox('foliageGreen', toWorld(-0.68, 1.02, 0.12), [0.3, 0.18, 0.3], [0, rotY + 0.12, 0]);
  b.addPuff('kumquatOrange', toWorld(-0.15, 0.84, 0.15), [0.24, 0.17, 0.22]);
  b.addPuff('marigoldGold', toWorld(0.32, 0.86, 0.14), [0.24, 0.18, 0.22]);
  b.addPuff('blossomPink', toWorld(0.76, 0.88, 0.1), [0.24, 0.2, 0.22]);
  // Ground flower baskets flanking stall
  b.addTaper('terracottaPot', toWorld(-1.26, 0.24, 0.42), [0.16, 0.28, 0.16]);
  b.addPuff('marigoldGold', toWorld(-1.26, 0.48, 0.42), [0.22, 0.16, 0.22]);
  b.addTaper('terracottaPot', toWorld(1.26, 0.24, 0.42), [0.16, 0.28, 0.16]);
  b.addPuff('kumquatOrange', toWorld(1.26, 0.48, 0.42), [0.22, 0.16, 0.22]);

  // 2 glowing red lanterns hanging under front stall eaves
  b.addSphere('lanternRedGlow', toWorld(-0.78, 1.54, 0.78), [0.11, 0.13, 0.11]);
  b.addSphere('lanternRedGlow', toWorld(0.78, 1.54, 0.78), [0.11, 0.13, 0.11]);
}

function addSquareBlossomTree(
  b: GeometryBatcher<SquareSlot>,
  x: number,
  z: number,
  slot: 'blossomPink' | 'blossomGold',
  scale = 1.25
) {
  b.addTaper('woodDark', [x, 0.14 + 0.62 * scale, z], [0.12 * scale, 1.24 * scale, 0.12 * scale]);
  b.addTaper('woodDark', [x + 0.26 * scale, 0.14 + 1.15 * scale, z + 0.08 * scale], [0.06 * scale, 0.65 * scale, 0.06 * scale], [0, 0, -0.5]);
  b.addTaper('woodDark', [x - 0.24 * scale, 0.14 + 1.08 * scale, z - 0.08 * scale], [0.06 * scale, 0.6 * scale, 0.06 * scale], [0, 0, 0.48]);
  b.addPuff(slot, [x, 0.14 + 1.56 * scale, z], [0.66 * scale, 0.48 * scale, 0.64 * scale]);
  b.addPuff(slot, [x + 0.44 * scale, 0.14 + 1.38 * scale, z + 0.18 * scale], [0.46 * scale, 0.36 * scale, 0.44 * scale]);
  b.addPuff(slot, [x - 0.42 * scale, 0.14 + 1.34 * scale, z - 0.14 * scale], [0.42 * scale, 0.34 * scale, 0.42 * scale]);
}

function getFestivalSquareBatches(): readonly MergedBatchSpec<SquareSlot>[] {
  if (cachedSquareBatches) return cachedSquareBatches;

  const b = new GeometryBatcher<SquareSlot>();

  // Warm sandy-ochre courtyard platform
  b.addBox('sandyGround', [0, 0.07, 0], [15.4, 0.14, 9.2]);

  // Low ochre-cream perimeter curb walls with 4 wide open festival entrances
  const curbY = 0.28;
  const curbH = 0.32;
  // South (front) wall segments
  b.addBox('curbYellow', [-4.8, curbY, 4.55], [5.8, curbH, 0.28]);
  b.addBox('curbYellow', [4.8, curbY, 4.55], [5.8, curbH, 0.28]);
  b.addBox('mortarTrim', [-4.8, curbY + 0.18, 4.55], [5.86, 0.06, 0.34]);
  b.addBox('mortarTrim', [4.8, curbY + 0.18, 4.55], [5.86, 0.06, 0.34]);
  // North (back) wall segments
  b.addBox('curbYellow', [-4.8, curbY, -4.55], [5.8, curbH, 0.28]);
  b.addBox('curbYellow', [4.8, curbY, -4.55], [5.8, curbH, 0.28]);
  b.addBox('mortarTrim', [-4.8, curbY + 0.18, -4.55], [5.86, 0.06, 0.34]);
  b.addBox('mortarTrim', [4.8, curbY + 0.18, -4.55], [5.86, 0.06, 0.34]);
  // West & East wall segments
  b.addBox('curbYellow', [-7.65, curbY, -2.6], [0.28, curbH, 3.8]);
  b.addBox('curbYellow', [-7.65, curbY, 2.6], [0.28, curbH, 3.8]);
  b.addBox('curbYellow', [7.65, curbY, -2.6], [0.28, curbH, 3.8]);
  b.addBox('curbYellow', [7.65, curbY, 2.6], [0.28, curbH, 3.8]);

  // 4 Thatched-Roof Wooden Tết Market Stalls framing the central bonfire arena!
  addMarketStall(b, -4.65, -2.45, 0.28);
  addMarketStall(b, 4.65, -2.45, -0.28);
  addMarketStall(b, -4.95, 2.35, Math.PI * 0.42);
  addMarketStall(b, 4.95, 2.35, -Math.PI * 0.42);

  // Two Festive Overhead Red Street Banners flanking the northern square edge!
  const bannerSpecs: Array<{
    cx: number;
    cz: number;
    rotY: number;
    slot: 'bannerChucMung' | 'bannerTanXuan';
  }> = [
    { cx: -3.2, cz: -4.45, rotY: 0.06, slot: 'bannerChucMung' },
    { cx: 3.2, cz: -4.45, rotY: -0.06, slot: 'bannerTanXuan' },
  ];
  for (const bs of bannerSpecs) {
    b.addCyl('woodDark', [bs.cx - 1.5, 1.55, bs.cz], [0.06, 2.9, 0.06]);
    b.addCyl('woodDark', [bs.cx + 1.5, 1.55, bs.cz], [0.06, 2.9, 0.06]);
    b.addBox(bs.slot, [bs.cx, 2.55, bs.cz], [2.85, 0.62, 0.05], [0, bs.rotY, 0]);
    b.addSphere('lanternRedGlow', [bs.cx - 1.38, 2.35, bs.cz + 0.14], [0.13, 0.16, 0.13]);
    b.addSphere('lanternRedGlow', [bs.cx + 1.38, 2.35, bs.cz + 0.14], [0.13, 0.16, 0.13]);
  }

  // 4 Lush Corner Spring Blossom Trees (Đào hồng & Mai vàng) + Festive Flower Pots!
  addSquareBlossomTree(b, -6.75, -3.55, 'blossomPink', 1.32);
  addSquareBlossomTree(b, 6.75, -3.55, 'blossomGold', 1.28);
  addSquareBlossomTree(b, -6.65, 3.65, 'blossomPink', 1.18);
  addSquareBlossomTree(b, 6.65, 3.65, 'blossomPink', 1.25);
  addSquareBlossomTree(b, 0.0, -4.1, 'blossomGold', 1.12);

  // Flower display pots framing the front entrance
  const potCoords: Array<[number, number, 'marigoldGold' | 'kumquatOrange' | 'blossomPink']> = [
    [-2.05, 4.15, 'marigoldGold'],
    [-1.45, 4.15, 'kumquatOrange'],
    [1.45, 4.15, 'kumquatOrange'],
    [2.05, 4.15, 'marigoldGold'],
    [-2.05, -4.15, 'marigoldGold'],
    [2.05, -4.15, 'marigoldGold'],
    [6.1, 0.4, 'blossomPink'],
    [-6.1, 0.4, 'marigoldGold'],
  ];
  for (const [px, pz, flowerSlot] of potCoords) {
    b.addTaper('terracottaPot', [px, 0.28, pz], [0.22, 0.3, 0.22]);
    b.addPuff('foliageGreen', [px, 0.48, pz], [0.28, 0.22, 0.28]);
    b.addPuff(flowerSlot, [px, 0.62, pz], [0.26, 0.2, 0.26]);
  }

  // Patriotic & Festival Flags at the Festival Square
  b.addTaper('bambooPole', [6.95, 1.95, 3.9], [0.04, 3.7, 0.04], [0, 0, -0.06]);
  b.addFlag('flagVN', [7.06, 3.45, 3.9], [0.95, 0.64, 0.95], [0, -0.35, 0]);
  b.addTaper('bambooPole', [6.4, 1.75, 4.1], [0.036, 3.3, 0.036], [0, 0, 0.14]);
  b.addFlag('flagFest', [6.18, 3.05, 4.1], [0.68, 0.68, 0.68], [0, -0.25, 0.1]);
  b.addTaper('bambooPole', [-0.4, 1.95, -4.2], [0.038, 3.6, 0.038], [0, 0, 0.06]);
  b.addFlag('flagFest', [-0.52, 3.4, -4.2], [0.7, 0.7, 0.7], [0, -0.2, 0]);

  cachedSquareBatches = b.build(
    new Set(['roofThatch', 'woodDark', 'woodWarm']),
    new Set(['sandyGround', 'curbYellow'])
  );
  return cachedSquareBatches;
}

// ============================================================================
// CACHED MERGED GEOMETRY FOR ĐÌNH LÀNG & CỔNG TAM QUAN (upper-left full.jpg)
// ============================================================================
let cachedDinhBatches: readonly MergedBatchSpec[] | null = null;

function getDinhLangBatches(): readonly MergedBatchSpec[] {
  if (cachedDinhBatches) return cachedDinhBatches;

  const b = new GeometryBatcher();

  // Grand Stone-Paved Đình Làng Courtyard (12.6 x 11.2, sits cleanly in reserved block!)
  b.addBox('stonePaver', [0, 0.1, 0], [12.6, 0.2, 11.2]);

  // Enclosed Low Traditional Courtyard Walls with grey stone coping
  const wY = 0.62;
  const wH = 0.88;
  b.addBox('wallMain', [0, wY, -5.48], [12.4, wH, 0.24]);
  b.addBox('mortarTrim', [0, wY + 0.48, -5.48], [12.5, 0.1, 0.32]);
  b.addBox('wallMain', [-6.18, wY, 0], [0.24, wH, 11.0]);
  b.addBox('mortarTrim', [-6.18, wY + 0.48, 0], [0.32, 0.1, 11.1]);
  b.addBox('wallMain', [6.18, wY, 0], [0.24, wH, 11.0]);
  b.addBox('mortarTrim', [6.18, wY + 0.48, 0], [0.32, 0.1, 11.1]);
  // Front wall wings flanking Cổng Tam Quan
  b.addBox('wallMain', [-4.3, wY, 5.45], [3.8, wH, 0.24]);
  b.addBox('mortarTrim', [-4.3, wY + 0.48, 5.45], [3.86, 0.1, 0.32]);
  b.addBox('wallMain', [4.3, wY, 5.45], [3.8, wH, 0.24]);
  b.addBox('mortarTrim', [4.3, wY + 0.48, 5.45], [3.86, 0.1, 0.32]);

  // GRAND ĐÌNH LÀNG HALL (Đại Bái Đình Làng) at back of courtyard (z = -2.1)
  const hz = -2.1;
  // Raised stone foundation dais + wide ceremonial steps
  b.addBox('stonePaver', [0, 0.36, hz + 0.3], [9.2, 0.34, 4.9]);
  b.addBox('stonePaver', [0, 0.28, hz + 2.95], [2.8, 0.22, 0.55]);
  b.addBox('stonePaver', [0, 0.18, hz + 3.3], [2.8, 0.14, 0.55]);

  // Main Sanctuary Walls + Warm Glowing Open Ceremonial Hall Interior
  b.addBox('wallMain', [0, 1.56, hz - 0.55], [8.1, 2.15, 3.1]);
  b.addBox('hearthInteriorGlow', [0, 1.48, hz + 1.04], [5.8, 1.68, 0.08]);
  // 6 Lacquered Timber Columns along front colonnade
  for (const px of [-3.85, -2.32, -0.82, 0.82, 2.32, 3.85]) {
    b.addCyl('woodDark', [px, 1.58, hz + 2.02], [0.11, 2.18, 0.11]);
    b.addBox('mortarTrim', [px, 0.58, hz + 2.02], [0.28, 0.14, 0.28]);
  }
  b.addBox('woodDark', [0, 2.66, hz + 2.02], [8.2, 0.16, 0.18]);

  // Sweeping Double-Tiered Curved Đình Làng Roofs (Mái đao cong cổ kính!)
  b.addCurvedRoofX('roofMain', [0, 2.58, hz + 0.25], [10.4, 1.05, 5.5]);
  // Upper clerestory & sweeping top crown roof with ornate dragon/cloud crest
  b.addBox('woodDark', [0, 3.72, hz - 0.25], [6.8, 0.65, 2.4]);
  b.addCurvedRoofX('roofMain', [0, 3.92, hz - 0.15], [8.6, 1.45, 4.1]);
  b.addBox('mortarTrim', [0, 5.4, hz - 0.15], [8.5, 0.14, 0.18]);
  b.addBox('mortarTrim', [-4.22, 5.54, hz - 0.15], [0.18, 0.34, 0.2], [0, 0, 0.28]);
  b.addBox('mortarTrim', [4.22, 5.54, hz - 0.15], [0.18, 0.34, 0.2], [0, 0, -0.28]);
  b.addSphere('mortarTrim', [0, 5.62, hz - 0.15], [0.22, 0.22, 0.16]);

  // Couplets + Hoành Phi + 9 Hanging Temple Lanterns across front eaves
  b.addBox('coupletLeft', [-0.82, 1.54, hz + 2.15], [0.24, 1.38, 0.04]);
  b.addBox('coupletRight', [0.82, 1.54, hz + 2.15], [0.24, 1.38, 0.04]);
  b.addBox('hoanhPhi', [0, 2.44, hz + 2.16], [1.65, 0.34, 0.05]);
  for (let i = 0; i < 9; i += 1) {
    const x = -3.8 + i * 0.95;
    b.addSphere('lanternRedGlow', [x, 2.45, hz + 2.42], [0.14, 0.17, 0.14]);
  }

  // FRONT CỔNG TAM QUAN (Triple-Arch Village Temple Gate at z = +5.45)
  const gz = 5.45;
  for (const gx of [-2.35, -1.05, 1.05, 2.35]) {
    const isMain = Math.abs(gx) < 1.5;
    const h = isMain ? 2.35 : 1.78;
    b.addBox('wallMain', [gx, 0.2 + h * 0.5, gz], [0.42, h, 0.44]);
    b.addBox('mortarTrim', [gx, 0.2 + h + 0.06, gz], [0.5, 0.12, 0.52]);
  }
  b.addBox('woodDark', [0, 2.4, gz], [2.25, 0.24, 0.3]);
  b.addCurvedRoofX('roofMain', [0, 2.52, gz], [3.15, 0.84, 1.55]);
  b.addBox('mortarTrim', [0, 3.38, gz], [3.1, 0.1, 0.14]);
  b.addGableX('roofMain', [-1.72, 1.98, gz], [1.52, 0.5, 1.05]);
  b.addGableX('roofMain', [1.72, 1.98, gz], [1.52, 0.5, 1.05]);
  b.addBox('coupletLeft', [-1.05, 1.28, gz + 0.25], [0.22, 1.28, 0.04]);
  b.addBox('coupletRight', [1.05, 1.28, gz + 0.25], [0.22, 1.28, 0.04]);
  b.addSphere('lanternRedGlow', [-0.62, 2.2, gz + 0.18], [0.13, 0.16, 0.13]);
  b.addSphere('lanternRedGlow', [0.62, 2.2, gz + 0.18], [0.13, 0.16, 0.13]);

  // Courtyard Stone Incense Burner (Lư Hương) + Blossoming Peach Trees + Flags
  b.addTaper('mortarTrim', [0, 0.65, 2.2], [0.44, 0.88, 0.44]);
  b.addCyl('lanternGoldGlow', [0, 1.12, 2.2], [0.28, 0.08, 0.28]);

  for (const [tx, tz, s] of [
    [-4.6, 2.9, 1.38],
    [4.6, 2.9, 1.32],
    [-4.8, -3.2, 1.15],
  ] as Array<[number, number, number]>) {
    b.addTaper('woodDark', [tx, 0.2 + 0.65 * s, tz], [0.12 * s, 1.3 * s, 0.12 * s]);
    b.addPuff('blossomPink', [tx, 0.2 + 1.55 * s, tz], [0.68 * s, 0.5 * s, 0.65 * s]);
    b.addPuff('blossomPink', [tx + 0.4 * s, 0.2 + 1.35 * s, tz + 0.15 * s], [0.45 * s, 0.36 * s, 0.44 * s]);
  }

  // Tall Temple Flags
  b.addTaper('bambooPole', [3.6, 2.45, 4.4], [0.045, 4.6, 0.045]);
  b.addFlag('flagVN', [3.62, 4.35, 4.4], [1.15, 0.76, 1.15], [0, -0.3, 0]);
  b.addTaper('bambooPole', [-3.4, 2.25, 4.4], [0.042, 4.2, 0.042]);
  b.addFlag('flagFest', [-3.38, 3.95, 4.4], [0.82, 0.82, 0.82], [0, -0.22, 0]);

  cachedDinhBatches = b.build();
  return cachedDinhBatches;
}
const CentralFestivalSquare = memo(function CentralFestivalSquare() {
  const xuaMats = useMemo(() => getExteriorThemeMaterials('xua'), []);
  const sandyMat = useMemo(() => getSandySquareMaterial(), []);
  const bannerChucMung = useMemo(() => getFestiveBannerMaterial('chuc-mung'), []);
  const bannerTanXuan = useMemo(() => getFestiveBannerMaterial('tan-xuan'), []);
  const warmGlowMat = useMemo(() => getAdditiveWarmGlowMaterial(), []);
  const batches = useMemo(() => getFestivalSquareBatches(), []);

  const matMap = useMemo(
    () => ({
      ...xuaMats,
      sandyGround: sandyMat,
      bannerChucMung,
      bannerTanXuan,
    }),
    [xuaMats, sandyMat, bannerChucMung, bannerTanXuan]
  );

  return (
    <group position={[FESTIVAL_SQUARE_CENTER.x, 0, FESTIVAL_SQUARE_CENTER.z]}>
      {/* Warm festive lantern/bonfire light glow bathing the square & crossroads */}
      <mesh
        geometry={GLOW_PLANE_GEO}
        material={warmGlowMat}
        position={[0, 0.16, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[14.5, 9.5, 1]}
      />

      {batches.map((batch) => (
        <mesh
          key={batch.slot}
          geometry={batch.geometry}
          material={matMap[batch.slot]}
          castShadow={batch.castShadow}
          receiveShadow={batch.receiveShadow}
          dispose={null}
        />
      ))}

      {/* Central Bánh Chưng Bonfire + Villagers + Playing Kids */}
      <PlayingKidsCorner position={[0, 0.14, 0.05]} />
    </group>
  );
});

const CommunalDinhLang = memo(function CommunalDinhLang() {
  const xuaMats = useMemo(() => getExteriorThemeMaterials('xua'), []);
  const warmGlowMat = useMemo(() => getAdditiveWarmGlowMaterial(), []);
  const batches = useMemo(() => getDinhLangBatches(), []);

  return (
    <group position={[DINH_LANG_CENTER.x, 0, DINH_LANG_CENTER.z]}>
      <mesh
        geometry={GLOW_PLANE_GEO}
        material={warmGlowMat}
        position={[0, 0.22, 0.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[13.5, 11.5, 1]}
      />
      {batches.map((batch) => (
        <mesh
          key={batch.slot}
          geometry={batch.geometry}
          material={xuaMats[batch.slot]}
          castShadow={batch.castShadow}
          receiveShadow={batch.receiveShadow}
          dispose={null}
        />
      ))}
    </group>
  );
});

interface WireSpan {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  y: number;
  lanterns: number;
}

/**
 * Instanced Street Infrastructure matching public/phố/full.jpg:
 * - Lampposts at street intersections & avenues
 * - Crisscrossing catenary wires with glowing red & gold street lanterns
 * - Village perimeter wall pilasters + lush spring blossom & green outer trees
 * - Street-corner marigold flower pots
 * ALL rendered in ONLY ~11 InstancedMesh draw calls total!
 */
const InstancedTownAtmosphere = memo(function InstancedTownAtmosphere({
  wallHalfX,
  wallMinZ,
  wallMaxZ,
}: {
  wallHalfX: number;
  wallMinZ: number;
  wallMaxZ: number;
}) {
  const xuaMats = useMemo(() => getExteriorThemeMaterials('xua'), []);
  const poleMat = useMemo(
    () =>
      getSharedColorMaterial('nb:street-pole', {
        color: '#2d2320',
        roughness: 0.72,
      }),
    []
  );
  const wireMat = useMemo(
    () =>
      getSharedColorMaterial('nb:lantern-wire', {
        color: '#5a4032',
        roughness: 0.88,
      }),
    []
  );
  const wallPilasterMat = useMemo(
    () =>
      getSharedColorMaterial('nb:perimeter-pilaster', {
        color: '#bdb19e',
        roughness: 0.88,
      }),
    []
  );

  const poleRef = useRef<THREE.InstancedMesh>(null);
  const wireRef = useRef<THREE.InstancedMesh>(null);
  const redLanternRef = useRef<THREE.InstancedMesh>(null);
  const goldLanternRef = useRef<THREE.InstancedMesh>(null);
  const pilasterRef = useRef<THREE.InstancedMesh>(null);
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const pinkCanopyRef = useRef<THREE.InstancedMesh>(null);
  const goldCanopyRef = useRef<THREE.InstancedMesh>(null);
  const greenCanopyRef = useRef<THREE.InstancedMesh>(null);
  const potRef = useRef<THREE.InstancedMesh>(null);
  const marigoldRef = useRef<THREE.InstancedMesh>(null);

  const data = useMemo(() => {
    const poles: Array<[number, number]> = [];
    const spans: WireSpan[] = [];
    const redPts: Array<[number, number, number]> = [];
    const goldPts: Array<[number, number, number]> = [];
    const pilasters: Array<[number, number]> = [];
    const trees: Array<{ x: number; z: number; s: number; kind: 'pink' | 'gold' | 'green' }> = [];
    const cornerPots: Array<[number, number]> = [];

    // Street avenue coordinates aligned with neighborhood.ts grid
    const nsAvenues = [-8.4, 8.4];
    if (wallHalfX > 26) nsAvenues.push(-24.4, 24.4);

    const ewAvenues: number[] = [12.8, 1.2];
    for (let z = -15.4; z >= wallMinZ + 4; z -= 16.0) {
      ewAvenues.push(z);
    }

    // Sleek lampposts staggered along avenue intersections & glowing red lantern strings
    for (const ax of nsAvenues) {
      for (let z = 11.4; z >= wallMinZ + 4; z -= 9.6) {
        const alt = Math.round(z) % 2 === 0 ? 1 : -1;
        poles.push([ax - 1.65, z]);
        poles.push([ax + 1.65, z - 4.8]);
        spans.push({
          x1: ax - 1.65,
          z1: z,
          x2: ax + 1.65,
          z2: z - 4.8,
          y: 3.35,
          lanterns: 7,
        });
        if (alt > 0 && z - 9.6 >= wallMinZ + 4) {
          spans.push({
            x1: ax + 1.65,
            z1: z - 4.8,
            x2: ax - 1.65,
            z2: z - 9.6,
            y: 3.35,
            lanterns: 7,
          });
        }
      }
    }

    // East-West avenue lantern garlands (leaving front-center square open & clean)
    for (const ez of ewAvenues) {
      if (Math.abs(ez - 12.8) < 1) {
        // Front flanking garlands left & right of Festival Square
        spans.push(
          { x1: -24.4, z1: 12.2, x2: -10.0, z2: 12.2, y: 3.25, lanterns: 9 },
          { x1: 10.0, z1: 12.2, x2: 24.4, z2: 12.2, y: 3.25, lanterns: 9 }
        );
        continue;
      }
      const spanLimit = Math.min(wallHalfX - 2, 34);
      for (let x = -spanLimit; x <= spanLimit - 6.0; x += 9.2) {
        if (Math.abs(ez - 1.2) < 1 && Math.abs(x + 4.6) < 7.2) continue;
        spans.push({
          x1: x,
          z1: ez - 1.15,
          x2: x + 8.8,
          z2: ez + 1.15,
          y: 3.35,
          lanterns: 7,
        });
      }
    }

    // Populate red & gold lantern positions along every catenary span
    for (let sIdx = 0; sIdx < spans.length; sIdx += 1) {
      const sp = spans[sIdx];
      for (let i = 1; i <= sp.lanterns; i += 1) {
        const t = i / (sp.lanterns + 1);
        const lx = sp.x1 + (sp.x2 - sp.x1) * t;
        const lz = sp.z1 + (sp.z2 - sp.z1) * t;
        const sag = 4 * t * (1 - t) * 0.36;
        const pt: [number, number, number] = [lx, sp.y - sag - 0.14, lz];
        // Predominantly glowing red lanterns like public/phố/full.jpg, with occasional warm gold
        if ((sIdx + i) % 5 === 0) {
          goldPts.push(pt);
        } else {
          redPts.push(pt);
        }
      }
    }

    // Perimeter Village Wall Pilasters along Back, Left, and Right walls
    for (let x = -wallHalfX; x <= wallHalfX; x += 8.0) {
      pilasters.push([x, wallMinZ]);
    }
    for (let z = wallMinZ; z <= wallMaxZ; z += 8.0) {
      pilasters.push([-wallHalfX, z]);
      pilasters.push([wallHalfX, z]);
    }

    // Lush Spring Blossom (Đào & Mai) & Green Trees along perimeter & avenue junctions
    for (let x = -wallHalfX + 2.5; x <= wallHalfX - 2.5; x += 7.4) {
      const hash = Math.abs(Math.round(x * 3));
      const kind = hash % 3 === 0 ? 'pink' : hash % 3 === 1 ? 'green' : 'gold';
      trees.push({
        x,
        z: wallMinZ - 2.2 - (hash % 3) * 0.9,
        s: 1.35 + (hash % 3) * 0.25,
        kind,
      });
      if (hash % 2 === 0) {
        trees.push({
          x: x + 2.2,
          z: wallMinZ + 1.8,
          s: 1.05 + (hash % 2) * 0.22,
          kind: hash % 4 === 0 ? 'pink' : 'gold',
        });
      }
    }
    for (let z = wallMinZ + 5; z <= wallMaxZ - 2; z += 8.2) {
      const hash = Math.abs(Math.round(z * 5));
      trees.push({
        x: -wallHalfX - 2.4 - (hash % 2) * 1.1,
        z,
        s: 1.3 + (hash % 3) * 0.22,
        kind: hash % 2 === 0 ? 'pink' : 'green',
      });
      trees.push({
        x: wallHalfX + 2.4 + (hash % 2) * 1.1,
        z: z - 1.5,
        s: 1.32 + (hash % 3) * 0.2,
        kind: hash % 2 === 0 ? 'gold' : 'green',
      });
    }

    // Foreground festive corner trees framing the bottom edges (like full.jpg)
    trees.push(
      { x: -13.2, z: 14.8, s: 1.45, kind: 'pink' },
      { x: 13.8, z: 14.6, s: 1.42, kind: 'pink' },
      { x: -25.8, z: 14.2, s: 1.38, kind: 'green' },
      { x: 25.6, z: 14.4, s: 1.38, kind: 'gold' }
    );

    // Street-corner marigold flower pots at main intersections
    for (const ax of nsAvenues) {
      for (const ez of ewAvenues) {
        if (Math.abs(ax) < 10 && Math.abs(ez - 1.2) < 1) continue;
        cornerPots.push([ax - 1.85, ez - 1.65]);
        cornerPots.push([ax + 1.85, ez + 1.65]);
      }
    }

    const pinkTrees = trees.filter((t) => t.kind === 'pink');
    const goldTrees = trees.filter((t) => t.kind === 'gold');
    const greenTrees = trees.filter((t) => t.kind === 'green');

    return {
      poles,
      spans,
      redPts,
      goldPts,
      pilasters,
      trees,
      pinkTrees,
      goldTrees,
      greenTrees,
      cornerPots,
    };
  }, [wallHalfX, wallMinZ, wallMaxZ]);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();

    if (poleRef.current) {
      data.poles.forEach(([x, z], idx) => {
        dummy.position.set(x, 1.8, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.038, 3.45, 0.038);
        dummy.updateMatrix();
        poleRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      poleRef.current.instanceMatrix.needsUpdate = true;
    }

    if (wireRef.current) {
      data.spans.forEach((sp, idx) => {
        const dx = sp.x2 - sp.x1;
        const dz = sp.z2 - sp.z1;
        const len = Math.hypot(dx, dz);
        const angleY = -Math.atan2(dz, dx);
        dummy.position.set((sp.x1 + sp.x2) * 0.5, sp.y - 0.1, (sp.z1 + sp.z2) * 0.5);
        dummy.rotation.set(0, angleY, 0);
        dummy.scale.set(len, 0.011, 0.011);
        dummy.updateMatrix();
        wireRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      wireRef.current.instanceMatrix.needsUpdate = true;
    }

    if (redLanternRef.current) {
      data.redPts.forEach(([x, y, z], idx) => {
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.155, 0.185, 0.155);
        dummy.updateMatrix();
        redLanternRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      redLanternRef.current.instanceMatrix.needsUpdate = true;
    }

    if (goldLanternRef.current) {
      data.goldPts.forEach(([x, y, z], idx) => {
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.13, 0.16, 0.13);
        dummy.updateMatrix();
        goldLanternRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      goldLanternRef.current.instanceMatrix.needsUpdate = true;
    }

    if (pilasterRef.current) {
      data.pilasters.forEach(([x, z], idx) => {
        dummy.position.set(x, 0.92, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.52, 1.84, 0.52);
        dummy.updateMatrix();
        pilasterRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      pilasterRef.current.instanceMatrix.needsUpdate = true;
    }

    if (trunkRef.current) {
      data.trees.forEach((t, idx) => {
        dummy.position.set(t.x, 0.72 * t.s, t.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.13 * t.s, 1.44 * t.s, 0.13 * t.s);
        dummy.updateMatrix();
        trunkRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      trunkRef.current.instanceMatrix.needsUpdate = true;
    }

    const fillCanopy = (
      mesh: THREE.InstancedMesh | null,
      list: readonly { x: number; z: number; s: number }[]
    ) => {
      if (!mesh) return;
      let cursor = 0;
      list.forEach((t, idx) => {
        const ang = idx * 1.37;
        // Main crown
        dummy.position.set(t.x, 1.68 * t.s, t.z);
        dummy.rotation.set(0, ang, 0);
        dummy.scale.set(0.76 * t.s, 0.56 * t.s, 0.74 * t.s);
        dummy.updateMatrix();
        mesh.setMatrixAt(cursor++, dummy.matrix);
        // Side lobe 1
        dummy.position.set(t.x + Math.cos(ang) * 0.44 * t.s, 1.44 * t.s, t.z + Math.sin(ang) * 0.44 * t.s);
        dummy.scale.set(0.52 * t.s, 0.42 * t.s, 0.5 * t.s);
        dummy.updateMatrix();
        mesh.setMatrixAt(cursor++, dummy.matrix);
        // Side lobe 2
        dummy.position.set(t.x - Math.cos(ang + 0.6) * 0.42 * t.s, 1.4 * t.s, t.z - Math.sin(ang + 0.6) * 0.42 * t.s);
        dummy.scale.set(0.48 * t.s, 0.38 * t.s, 0.48 * t.s);
        dummy.updateMatrix();
        mesh.setMatrixAt(cursor++, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };

    fillCanopy(pinkCanopyRef.current, data.pinkTrees);
    fillCanopy(goldCanopyRef.current, data.goldTrees);
    fillCanopy(greenCanopyRef.current, data.greenTrees);

    if (potRef.current && marigoldRef.current) {
      data.cornerPots.forEach(([x, z], idx) => {
        dummy.position.set(x, 0.16, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.18, 0.28, 0.18);
        dummy.updateMatrix();
        potRef.current!.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(x, 0.42, z);
        dummy.scale.set(0.24, 0.18, 0.24);
        dummy.updateMatrix();
        marigoldRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      potRef.current.instanceMatrix.needsUpdate = true;
      marigoldRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [data]);

  return (
    <group>
      {data.poles.length > 0 && (
        <instancedMesh
          key={`poles-${data.poles.length}`}
          ref={poleRef}
          args={[CYLINDER_GEO, poleMat, data.poles.length]}
          frustumCulled={false}
        />
      )}
      {data.spans.length > 0 && (
        <instancedMesh
          key={`wires-${data.spans.length}`}
          ref={wireRef}
          args={[UNIT_BOX_GEO, wireMat, data.spans.length]}
          frustumCulled={false}
        />
      )}
      {data.redPts.length > 0 && (
        <instancedMesh
          key={`redL-${data.redPts.length}`}
          ref={redLanternRef}
          args={[LANTERN_BODY_GEO, xuaMats.lanternRedGlow, data.redPts.length]}
          frustumCulled={false}
        />
      )}
      {data.goldPts.length > 0 && (
        <instancedMesh
          key={`goldL-${data.goldPts.length}`}
          ref={goldLanternRef}
          args={[LANTERN_BODY_GEO, xuaMats.lanternGoldGlow, data.goldPts.length]}
          frustumCulled={false}
        />
      )}
      {data.pilasters.length > 0 && (
        <instancedMesh
          key={`pil-${data.pilasters.length}`}
          ref={pilasterRef}
          args={[UNIT_BOX_GEO, wallPilasterMat, data.pilasters.length]}
          frustumCulled={false}
        />
      )}
      {data.trees.length > 0 && (
        <instancedMesh
          key={`trunks-${data.trees.length}`}
          ref={trunkRef}
          args={[TAPER_PILLAR_GEO, xuaMats.woodDark, data.trees.length]}
          frustumCulled={false}
        />
      )}
      {data.pinkTrees.length > 0 && (
        <instancedMesh
          key={`pink-${data.pinkTrees.length}`}
          ref={pinkCanopyRef}
          args={[BLOSSOM_PUFF_GEO, xuaMats.blossomPink, data.pinkTrees.length * 3]}
          frustumCulled={false}
        />
      )}
      {data.goldTrees.length > 0 && (
        <instancedMesh
          key={`gold-${data.goldTrees.length}`}
          ref={goldCanopyRef}
          args={[BLOSSOM_PUFF_GEO, xuaMats.blossomGold, data.goldTrees.length * 3]}
          frustumCulled={false}
        />
      )}
      {data.greenTrees.length > 0 && (
        <instancedMesh
          key={`green-${data.greenTrees.length}`}
          ref={greenCanopyRef}
          args={[BLOSSOM_PUFF_GEO, xuaMats.foliageGreen, data.greenTrees.length * 3]}
          frustumCulled={false}
        />
      )}
      {data.cornerPots.length > 0 && (
        <>
          <instancedMesh
            key={`pots-${data.cornerPots.length}`}
            ref={potRef}
            args={[TAPER_PILLAR_GEO, xuaMats.terracottaPot, data.cornerPots.length]}
            frustumCulled={false}
          />
          <instancedMesh
            key={`mari-${data.cornerPots.length}`}
            ref={marigoldRef}
            args={[BLOSSOM_PUFF_GEO, xuaMats.marigoldGold, data.cornerPots.length]}
            frustumCulled={false}
          />
        </>
      )}
    </group>
  );
});

export const StreetScenery = memo(function StreetScenery({
  minHouseZ,
  maxAbsHouseX,
  isNight,
}: StreetSceneryProps) {
  const brickStreetMat = useMemo(
    () => getTownBrickStreetMaterial(isNight),
    [isNight]
  );

  const outerMeadowMat = useMemo(
    () =>
      getSharedColorMaterial(
        isNight ? 'nb:meadow-night' : 'nb:meadow-golden-dusk',
        {
          color: isNight ? '#342922' : '#7b6844',
          roughness: 0.96,
        }
      ),
    [isNight]
  );

  const perimeterWallMat = useMemo(
    () =>
      getSharedColorMaterial('nb:village-wall', {
        color: '#aba08e',
        roughness: 0.9,
      }),
    []
  );

  const wallHalfX = Math.max(29, Math.ceil((maxAbsHouseX + 7) / 4) * 4);
  const wallMinZ = Math.min(-34, Math.floor((minHouseZ - 9) / 4) * 4);
  const wallMaxZ = 16.5;
  const townWidth = wallHalfX * 2;
  const townDepth = wallMaxZ - wallMinZ;
  const townCenterZ = (wallMaxZ + wallMinZ) * 0.5;

  return (
    <group>
      {/* Warm outer countryside earth/meadow beyond the village wall */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.05, townCenterZ]}
        material={outerMeadowMat}
      >
        <planeGeometry args={[280, 260]} />
      </mesh>

      {/* Main Warm Terracotta Brick Town Pavement (matching public/phố/full.jpg!) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, townCenterZ]}
        material={brickStreetMat}
        receiveShadow
      >
        <planeGeometry args={[townWidth, townDepth]} />
      </mesh>

      {/* Village Perimeter Wall (Back, Left, Right) framing the town */}
      <mesh
        geometry={UNIT_BOX_GEO}
        material={perimeterWallMat}
        position={[0, 0.78, wallMinZ]}
        scale={[townWidth + 0.4, 1.56, 0.34]}
      />
      <mesh
        geometry={UNIT_BOX_GEO}
        material={perimeterWallMat}
        position={[-wallHalfX, 0.78, townCenterZ]}
        scale={[0.34, 1.56, townDepth]}
      />
      <mesh
        geometry={UNIT_BOX_GEO}
        material={perimeterWallMat}
        position={[wallHalfX, 0.78, townCenterZ]}
        scale={[0.34, 1.56, townDepth]}
      />

      {/* Heart of the Neighborhood: Central Tết Market Square & Bánh Chưng Bonfire */}
      <CentralFestivalSquare />

      {/* Traditional Village Communal House Landmark (Đình Làng & Cổng Tam Quan) */}
      <CommunalDinhLang />

      {/* Batched Instanced Lampposts, Crisscrossing Red Lantern Strings & Spring Trees */}
      <InstancedTownAtmosphere
        wallHalfX={wallHalfX}
        wallMinZ={wallMinZ}
        wallMaxZ={wallMaxZ}
      />
    </group>
  );
});
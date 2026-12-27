'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  ROOM_SLOTS,
  TREE_CENTER_X,
  TREE_CENTER_Z,
} from '@/lib/room-slots';
import type { CozyLevel, HouseTheme } from '@/types/house';
import {
  createTaperedBranchGeometry,
  getBrocadeTexture,
  getCalligraphyTexture,
  getContactShadowTexture,
  getCuppedBlossomGeometry,
  getLanternSilkTexture,
  getLeafGeometry,
  getPorcelainBlueWhiteTexture,
  getRoundedSlabGeometry,
  getWoodGrainTexture,
} from './textures';

interface RoomStructureProps {
  theme: HouseTheme;
  cozyLevel: CozyLevel;
  buildStage?: 1 | 2 | 3 | 4;
}

interface ThemePalette {
  wallMain: string;
  wallUpper: string;
  woodPrimary: string;
  woodDark: string;
  woodAccent: string;
  tileBg: string;
  tilePrimary: string;
  tileSecondary: string;
  tileAccent: string;
  blossomMain: string;
  blossomLight: string;
  blossomDeep: string;
  blossomCenter: string;
  carpetMain: string;
  carpetBorder: string;
  cushionColor: string;
  slabEdge: string;
  lanternColor: string;
  panelBack: string;
  brass: string;
  skyTop: string;
  skyBottom: string;
}

const THEME_PALETTES: Record<HouseTheme, ThemePalette> = {
  bac: {
    wallMain: '#f1e4cf',
    wallUpper: '#f7ecda',
    woodPrimary: '#633b24',
    woodDark: '#3f2314',
    woodAccent: '#7d4d31',
    tileBg: '#efe3cd',
    tilePrimary: '#9e5d4a',
    tileSecondary: '#cfb182',
    tileAccent: '#6c7d74',
    blossomMain: '#f48fa8',
    blossomLight: '#ffd1de',
    blossomDeep: '#d9537a',
    blossomCenter: '#f4b942',
    carpetMain: '#8e1f23',
    carpetBorder: '#d9a441',
    cushionColor: '#a32528',
    slabEdge: '#4a3122',
    lanternColor: '#d42729',
    panelBack: '#4e2d1b',
    brass: '#d8ab4c',
    skyTop: '#161b3a',
    skyBottom: '#352b54',
  },
  nam: {
    wallMain: '#f6ebd5',
    wallUpper: '#fcf4e3',
    woodPrimary: '#8f5d34',
    woodDark: '#643d1f',
    woodAccent: '#b07849',
    tileBg: '#f4ead6',
    tilePrimary: '#bf8e56',
    tileSecondary: '#688a82',
    tileAccent: '#c97659',
    blossomMain: '#f7c52b',
    blossomLight: '#ffea80',
    blossomDeep: '#e09a12',
    blossomCenter: '#d45a1e',
    carpetMain: '#9e2a23',
    carpetBorder: '#e8b948',
    cushionColor: '#b83728',
    slabEdge: '#6c4729',
    lanternColor: '#e0392d',
    panelBack: '#6f4523',
    brass: '#e6b950',
    skyTop: '#1a2342',
    skyBottom: '#433863',
  },
  xua: {
    wallMain: '#e8d4ad',
    wallUpper: '#efe0be',
    woodPrimary: '#4d281d',
    woodDark: '#301710',
    woodAccent: '#693a2a',
    tileBg: '#e5d4b3',
    tilePrimary: '#8f4d40',
    tileSecondary: '#ad925a',
    tileAccent: '#586962',
    blossomMain: '#e56f8c',
    blossomLight: '#f8b9c8',
    blossomDeep: '#bc395b',
    blossomCenter: '#f0b23a',
    carpetMain: '#78191d',
    carpetBorder: '#c9973b',
    cushionColor: '#8a1e24',
    slabEdge: '#391f17',
    lanternColor: '#be2024',
    panelBack: '#391c14',
    brass: '#cfa048',
    skyTop: '#131630',
    skyBottom: '#2d2347',
  },
};

const TREE_CENTER: readonly [number, number, number] = [
  TREE_CENTER_X,
  0,
  TREE_CENTER_Z,
];
const TABLE_CENTER: readonly [number, number] = [0.42, 1.18];

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function createCementTileTexture(palette: ThemePalette): THREE.CanvasTexture {
  const size = 768;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = palette.tileBg;
    ctx.fillRect(0, 0, size, size);

    const drawTile = (ox: number, oy: number, tileSize: number) => {
      const cx = ox + tileSize / 2;
      const cy = oy + tileSize / 2;
      const r = tileSize * 0.48;

      ctx.save();
      ctx.fillStyle = palette.tileBg;
      ctx.fillRect(ox, oy, tileSize, tileSize);

      ctx.strokeStyle = 'rgba(72, 50, 34, 0.22)';
      ctx.lineWidth = 3;
      ctx.strokeRect(ox + 1.5, oy + 1.5, tileSize - 3, tileSize - 3);

      ctx.strokeStyle = palette.tileSecondary;
      ctx.lineWidth = 4;
      ctx.strokeRect(ox + 14, oy + 14, tileSize - 28, tileSize - 28);

      ctx.fillStyle = palette.tileAccent;
      const corners = [
        [ox, oy],
        [ox + tileSize, oy],
        [ox, oy + tileSize],
        [ox + tileSize, oy + tileSize],
      ];
      for (const [qx, qy] of corners) {
        ctx.beginPath();
        ctx.arc(qx, qy, tileSize * 0.19, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = palette.tileSecondary;
        ctx.beginPath();
        ctx.arc(qx, qy, tileSize * 0.09, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = palette.tileAccent;
      }

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = palette.tileSecondary;
      ctx.fillRect(-r * 0.56, -r * 0.56, r * 1.12, r * 1.12);
      ctx.fillStyle = palette.tileBg;
      ctx.fillRect(-r * 0.4, -r * 0.4, r * 0.8, r * 0.8);
      ctx.restore();

      for (let i = 0; i < 8; i += 1) {
        const angle = (i * Math.PI) / 4;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.fillStyle = i % 2 === 0 ? palette.tilePrimary : palette.tileAccent;
        ctx.beginPath();
        ctx.ellipse(r * 0.34, 0, r * 0.22, r * 0.09, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = palette.tileSecondary;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palette.tilePrimary;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.08, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const half = size / 2;
    drawTile(0, 0, half);
    drawTile(half, 0, half);
    drawTile(0, half, half);
    drawTile(half, half, half);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 4);
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createCarpetTexture(palette: ThemePalette): THREE.CanvasTexture {
  const w = 512;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = palette.carpetMain;
    ctx.fillRect(0, 0, w, h);

    // Subtle woven fabric texture
    ctx.fillStyle = 'rgba(255, 224, 158, 0.05)';
    for (let y = 0; y < h; y += 4) {
      ctx.fillRect(0, y, w, 1.5);
    }

    ctx.strokeStyle = palette.carpetBorder;
    ctx.lineWidth = 14;
    ctx.strokeRect(16, 16, w - 32, h - 32);

    ctx.lineWidth = 4;
    ctx.strokeStyle = '#f6d88b';
    ctx.strokeRect(32, 32, w - 64, h - 64);

    // Key-fret border ticks
    ctx.fillStyle = palette.carpetBorder;
    for (let x = 44; x < w - 44; x += 22) {
      ctx.fillRect(x, 22, 10, 4);
      ctx.fillRect(x, h - 26, 10, 4);
    }

    const corners: [number, number][] = [
      [48, 48],
      [w - 86, 48],
      [48, h - 86],
      [w - 86, h - 86],
    ];
    ctx.strokeStyle = palette.carpetBorder;
    ctx.lineWidth = 5;
    for (const [x, y] of corners) {
      ctx.strokeRect(x, y, 38, 38);
      ctx.fillStyle = palette.carpetBorder;
      ctx.fillRect(x + 11, y + 11, 16, 16);
    }

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.fillStyle = 'rgba(217, 164, 65, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 128, 86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = palette.carpetBorder;
    ctx.lineWidth = 6;
    ctx.stroke();

    for (let i = 0; i < 8; i += 1) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 4);
      ctx.fillStyle = palette.carpetBorder;
      ctx.beginPath();
      ctx.ellipse(54, 0, 22, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = palette.carpetMain;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f6d88b';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createSkyBackdropTexture(palette: ThemePalette): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, palette.skyTop);
    grad.addColorStop(0.7, palette.skyBottom);
    grad.addColorStop(1, '#4a325c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Distant warm city bokeh glow along bottom horizon
    const rand = mulberry32(2027);
    for (let i = 0; i < 18; i += 1) {
      const bx = rand() * w;
      const by = h * 0.78 + rand() * h * 0.2;
      const br = 4 + rand() * 8;
      const bg = ctx.createRadialGradient(bx, by, 0, bx, by, br);
      bg.addColorStop(0, 'rgba(255, 210, 130, 0.55)');
      bg.addColorStop(1, 'rgba(255, 190, 100, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 42; i += 1) {
      const sx = rand() * w;
      const sy = rand() * h * 0.72;
      const sr = 0.7 + rand() * 1.5;
      ctx.fillStyle = `rgba(255, 244, 212, ${0.45 + rand() * 0.5})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft halo + warm crescent moon
    const moonGlow = ctx.createRadialGradient(185, 68, 8, 185, 68, 46);
    moonGlow.addColorStop(0, 'rgba(255, 236, 178, 0.42)');
    moonGlow.addColorStop(1, 'rgba(255, 236, 178, 0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(185, 68, 46, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.fillStyle = '#ffebb5';
    ctx.beginPath();
    ctx.arc(185, 68, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = palette.skyTop;
    ctx.beginPath();
    ctx.arc(193, 62, 17.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

interface BranchSpec {
  curve: THREE.CatmullRomCurve3;
  geometry: THREE.BufferGeometry;
  isSubTwig: boolean;
}

interface BlossomPoint {
  position: [number, number, number];
  scale: number;
  rot: [number, number, number];
  colorVariant: 0 | 1 | 2;
}

interface BudOrLeafPoint {
  position: [number, number, number];
  rot: [number, number, number];
  scale: number;
  isLeaf: boolean;
}

const tileTextureCache = new Map<HouseTheme, THREE.CanvasTexture>();
const carpetTextureCache = new Map<HouseTheme, THREE.CanvasTexture>();
const skyTextureCache = new Map<HouseTheme, THREE.CanvasTexture>();
let sharedTreeBranches: BranchSpec[] | null = null;
let sharedPlanterPotGeo: THREE.LatheGeometry | null = null;
let sharedStoolBodyGeo: THREE.LatheGeometry | null = null;
let sharedLampBaseGeo: THREE.LatheGeometry | null = null;
let sharedLampShadeGeo: THREE.LatheGeometry | null = null;
let sharedCorniceLanternGeo: THREE.LatheGeometry | null = null;

function getCachedTileTexture(theme: HouseTheme, palette: ThemePalette): THREE.CanvasTexture {
  const existing = tileTextureCache.get(theme);
  if (existing) return existing;
  const created = createCementTileTexture(palette);
  tileTextureCache.set(theme, created);
  return created;
}

function getCachedCarpetTexture(theme: HouseTheme, palette: ThemePalette): THREE.CanvasTexture {
  const existing = carpetTextureCache.get(theme);
  if (existing) return existing;
  const created = createCarpetTexture(palette);
  carpetTextureCache.set(theme, created);
  return created;
}

function getCachedSkyTexture(theme: HouseTheme, palette: ThemePalette): THREE.CanvasTexture {
  const existing = skyTextureCache.get(theme);
  if (existing) return existing;
  const created = createSkyBackdropTexture(palette);
  skyTextureCache.set(theme, created);
  return created;
}

function getCachedPlanterPotGeo(): THREE.LatheGeometry {
  if (sharedPlanterPotGeo) return sharedPlanterPotGeo;
  const pts = [
    new THREE.Vector2(0.002, 0.0),
    new THREE.Vector2(0.36, 0.0),
    new THREE.Vector2(0.42, 0.14),
    new THREE.Vector2(0.54, 0.34),
    new THREE.Vector2(0.56, 0.54),
    new THREE.Vector2(0.52, 0.68),
    new THREE.Vector2(0.56, 0.74),
    new THREE.Vector2(0.52, 0.77),
    new THREE.Vector2(0.46, 0.71),
    new THREE.Vector2(0.002, 0.68),
  ];
  sharedPlanterPotGeo = new THREE.LatheGeometry(pts, 32);
  return sharedPlanterPotGeo;
}

function getCachedStoolBodyGeo(): THREE.LatheGeometry {
  if (sharedStoolBodyGeo) return sharedStoolBodyGeo;
  const pts = [
    new THREE.Vector2(0.002, 0.0),
    new THREE.Vector2(0.32, 0.0),
    new THREE.Vector2(0.34, 0.04),
    new THREE.Vector2(0.28, 0.14),
    new THREE.Vector2(0.33, 0.24),
    new THREE.Vector2(0.31, 0.28),
    new THREE.Vector2(0.002, 0.28),
  ];
  sharedStoolBodyGeo = new THREE.LatheGeometry(pts, 24);
  return sharedStoolBodyGeo;
}

function getCachedLampGeos(): { base: THREE.LatheGeometry; shade: THREE.LatheGeometry } {
  if (!sharedLampBaseGeo) {
    const pts = [
      new THREE.Vector2(0.002, 0.0),
      new THREE.Vector2(0.11, 0.0),
      new THREE.Vector2(0.155, 0.095),
      new THREE.Vector2(0.148, 0.195),
      new THREE.Vector2(0.095, 0.275),
      new THREE.Vector2(0.052, 0.32),
      new THREE.Vector2(0.002, 0.32),
    ];
    sharedLampBaseGeo = new THREE.LatheGeometry(pts, 22);
  }
  if (!sharedLampShadeGeo) {
    const pts = [
      new THREE.Vector2(0.27, 0.0),
      new THREE.Vector2(0.24, 0.11),
      new THREE.Vector2(0.2, 0.23),
      new THREE.Vector2(0.155, 0.33),
      new THREE.Vector2(0.142, 0.33),
      new THREE.Vector2(0.255, 0.0),
    ];
    sharedLampShadeGeo = new THREE.LatheGeometry(pts, 24);
  }
  return { base: sharedLampBaseGeo, shade: sharedLampShadeGeo };
}

function getCachedCorniceLanternGeo(): THREE.LatheGeometry {
  if (sharedCorniceLanternGeo) return sharedCorniceLanternGeo;
  const pts = [
    new THREE.Vector2(0.002, -0.2),
    new THREE.Vector2(0.095, -0.195),
    new THREE.Vector2(0.19, -0.145),
    new THREE.Vector2(0.245, -0.05),
    new THREE.Vector2(0.252, 0.02),
    new THREE.Vector2(0.22, 0.12),
    new THREE.Vector2(0.12, 0.192),
    new THREE.Vector2(0.002, 0.2),
  ];
  sharedCorniceLanternGeo = new THREE.LatheGeometry(pts, 22);
  return sharedCorniceLanternGeo;
}

function getCachedTreeBranches(): BranchSpec[] {
  if (sharedTreeBranches) return sharedTreeBranches;
  const specs: {
    points: THREE.Vector3[];
    startR: number;
    endR: number;
    isSubTwig: boolean;
  }[] = [
    // Main S-curved gnarled trunk tapering gracefully into upper crown
    {
      startR: 0.175,
      endR: 0.036,
      isSubTwig: false,
      points: [
        new THREE.Vector3(0, 0.72, 0),
        new THREE.Vector3(-0.08, 1.24, 0.06),
        new THREE.Vector3(0.08, 1.88, -0.05),
        new THREE.Vector3(-0.05, 2.58, 0.06),
        new THREE.Vector3(0.04, 3.28, -0.04),
        new THREE.Vector3(0.02, 3.74, 0.02),
      ],
    },
    {
      startR: 0.085,
      endR: 0.018,
      isSubTwig: false,
      points: [
        new THREE.Vector3(0.02, 1.68, 0.02),
        new THREE.Vector3(0.48, 1.92, 0.36),
        new THREE.Vector3(0.95, 2.02, 0.72),
        new THREE.Vector3(1.34, 2.18, 0.9),
      ],
    },
    {
      startR: 0.082,
      endR: 0.018,
      isSubTwig: false,
      points: [
        new THREE.Vector3(-0.05, 1.82, 0.03),
        new THREE.Vector3(-0.56, 2.04, 0.4),
        new THREE.Vector3(-0.98, 2.22, 0.72),
        new THREE.Vector3(-1.28, 2.42, 0.86),
      ],
    },
    {
      startR: 0.078,
      endR: 0.016,
      isSubTwig: false,
      points: [
        new THREE.Vector3(0.05, 2.12, -0.02),
        new THREE.Vector3(0.6, 2.42, -0.32),
        new THREE.Vector3(1.06, 2.74, -0.62),
        new THREE.Vector3(1.36, 2.98, -0.78),
      ],
    },
    {
      startR: 0.072,
      endR: 0.016,
      isSubTwig: false,
      points: [
        new THREE.Vector3(-0.02, 2.28, 0.04),
        new THREE.Vector3(-0.48, 2.62, -0.38),
        new THREE.Vector3(-0.9, 2.95, -0.68),
      ],
    },
    {
      startR: 0.068,
      endR: 0.015,
      isSubTwig: false,
      points: [
        new THREE.Vector3(0.02, 2.58, 0.02),
        new THREE.Vector3(0.44, 3.02, 0.46),
        new THREE.Vector3(0.84, 3.4, 0.72),
      ],
    },
    {
      startR: 0.062,
      endR: 0.014,
      isSubTwig: false,
      points: [
        new THREE.Vector3(-0.04, 2.72, 0.0),
        new THREE.Vector3(-0.36, 3.18, 0.34),
        new THREE.Vector3(-0.68, 3.55, 0.52),
      ],
    },
    {
      startR: 0.056,
      endR: 0.013,
      isSubTwig: false,
      points: [
        new THREE.Vector3(0.03, 2.92, -0.02),
        new THREE.Vector3(0.24, 3.36, -0.36),
        new THREE.Vector3(0.48, 3.76, -0.56),
      ],
    },
    {
      startR: 0.038,
      endR: 0.009,
      isSubTwig: true,
      points: [
        new THREE.Vector3(0.82, 2.0, 0.62),
        new THREE.Vector3(1.12, 2.42, 0.42),
        new THREE.Vector3(1.28, 2.74, 0.24),
      ],
    },
    {
      startR: 0.036,
      endR: 0.009,
      isSubTwig: true,
      points: [
        new THREE.Vector3(-0.78, 2.15, 0.56),
        new THREE.Vector3(-0.66, 2.66, 0.88),
        new THREE.Vector3(-0.48, 2.98, 1.02),
      ],
    },
    {
      startR: 0.034,
      endR: 0.008,
      isSubTwig: true,
      points: [
        new THREE.Vector3(0.48, 2.98, 0.42),
        new THREE.Vector3(0.18, 3.56, 0.58),
        new THREE.Vector3(-0.06, 3.9, 0.62),
      ],
    },
    {
      startR: 0.034,
      endR: 0.008,
      isSubTwig: true,
      points: [
        new THREE.Vector3(0.55, 2.4, -0.28),
        new THREE.Vector3(0.22, 2.86, -0.68),
        new THREE.Vector3(0.02, 3.26, -0.92),
      ],
    },
  ];
  sharedTreeBranches = specs.map((spec) => {
    const curve = new THREE.CatmullRomCurve3(spec.points);
    return {
      curve,
      geometry: createTaperedBranchGeometry(curve, 20, spec.startR, spec.endR, 8),
      isSubTwig: spec.isSubTwig,
    };
  });
  return sharedTreeBranches;
}
function FestiveTree({
  palette,
  cozyLevel,
}: {
  palette: ThemePalette;
  cozyLevel: CozyLevel;
}) {
  const blossomRef = useRef<THREE.InstancedMesh>(null);
  const centerRef = useRef<THREE.InstancedMesh>(null);
  const budRef = useRef<THREE.InstancedMesh>(null);
  const leafRef = useRef<THREE.InstancedMesh>(null);
  const fairyRef = useRef<THREE.InstancedMesh>(null);
  const fairyLightMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const ceramicTex = useMemo(() => getPorcelainBlueWhiteTexture('pot'), []);
  const barkTex = useMemo(() => getWoodGrainTexture('#523424', '#331e13', '#6b4632'), []);
  const shadowTex = useMemo(() => getContactShadowTexture(), []);
  const potGeo = useMemo(() => getCachedPlanterPotGeo(), []);
  const petalGeometry = useMemo(() => getCuppedBlossomGeometry(), []);
  const leafGeometry = useMemo(() => getLeafGeometry(), []);
  const branches = useMemo<BranchSpec[]>(() => getCachedTreeBranches(), []);

  const blossomPoints = useMemo<BlossomPoint[]>(() => {
    const rand = mulberry32(99173);
    const totalMax = 440;
    const points: BlossomPoint[] = [];
    const usableBranches = branches.slice(1);

    for (let i = 0; i < totalMax; i += 1) {
      const branch = usableBranches[i % usableBranches.length];
      const t = branch.isSubTwig
        ? 0.2 + rand() * 0.8
        : 0.24 + rand() * 0.76;
      const anchor = branch.curve.getPoint(t);

      const spread = branch.isSubTwig ? 0.24 : 0.34;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const r = 0.08 + Math.pow(rand(), 0.75) * spread;
      const px = anchor.x + r * Math.sin(phi) * Math.cos(theta);
      const py = THREE.MathUtils.clamp(anchor.y + r * Math.cos(phi) * 0.78, 1.48, 4.08);
      const pz = anchor.z + r * Math.sin(phi) * Math.sin(theta);

      points.push({
        position: [px, py, pz],
        scale: 0.72 + rand() * 0.62,
        rot: [
          (rand() - 0.5) * 1.4,
          rand() * Math.PI * 2,
          (rand() - 0.5) * 1.4,
        ],
        colorVariant: (i % 3) as 0 | 1 | 2,
      });
    }
    return points;
  }, [branches]);

  const budsAndLeaves = useMemo<BudOrLeafPoint[]>(() => {
    const rand = mulberry32(55123);
    const list: BudOrLeafPoint[] = [];
    const usableBranches = branches.slice(1);
    for (let i = 0; i < 90; i += 1) {
      const branch = usableBranches[i % usableBranches.length];
      const t = 0.35 + rand() * 0.65;
      const anchor = branch.curve.getPoint(t);
      const isLeaf = i % 2 === 0;
      const spread = 0.22;
      list.push({
        position: [
          anchor.x + (rand() - 0.5) * spread * 2,
          anchor.y + (rand() - 0.35) * spread * 1.6,
          anchor.z + (rand() - 0.5) * spread * 2,
        ],
        rot: [rand() * Math.PI, rand() * Math.PI, rand() * Math.PI],
        scale: 0.78 + rand() * 0.52,
        isLeaf,
      });
    }
    return list;
  }, [branches]);

  const visibleBlossomCount = useMemo(() => {
    if (cozyLevel === 0) return 190;
    if (cozyLevel === 1) return 280;
    if (cozyLevel === 2) return 360;
    return 440;
  }, [cozyLevel]);

  useEffect(() => {
    const bMesh = blossomRef.current;
    const cMesh = centerRef.current;
    if (!bMesh || !cMesh) return;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const paletteColors = [
      palette.blossomMain,
      palette.blossomLight,
      palette.blossomDeep,
    ];
    const centerColor = new THREE.Color(palette.blossomCenter);

    for (let i = 0; i < blossomPoints.length; i += 1) {
      const pt = blossomPoints[i];
      if (i < visibleBlossomCount) {
        dummy.position.set(pt.position[0], pt.position[1], pt.position[2]);
        dummy.rotation.set(pt.rot[0], pt.rot[1], pt.rot[2]);
        dummy.scale.setScalar(pt.scale);
        dummy.updateMatrix();
        bMesh.setMatrixAt(i, dummy.matrix);
        color.set(paletteColors[pt.colorVariant]);
        bMesh.setColorAt(i, color);

        dummy.scale.setScalar(pt.scale);
        dummy.updateMatrix();
        cMesh.setMatrixAt(i, dummy.matrix);
        cMesh.setColorAt(i, centerColor);
      } else {
        dummy.position.set(0, -100, 0);
        dummy.scale.setScalar(0.0001);
        dummy.updateMatrix();
        bMesh.setMatrixAt(i, dummy.matrix);
        cMesh.setMatrixAt(i, dummy.matrix);
      }
    }

    bMesh.instanceMatrix.needsUpdate = true;
    if (bMesh.instanceColor) bMesh.instanceColor.needsUpdate = true;
    cMesh.instanceMatrix.needsUpdate = true;
    if (cMesh.instanceColor) cMesh.instanceColor.needsUpdate = true;
  }, [blossomPoints, visibleBlossomCount, palette]);

  useEffect(() => {
    const budMesh = budRef.current;
    const leafMesh = leafRef.current;
    if (!budMesh || !leafMesh) return;

    const dummy = new THREE.Object3D();
    const budLimit = Math.round(
      (visibleBlossomCount / blossomPoints.length) * 45
    );
    let bIdx = 0;
    let lIdx = 0;

    for (const item of budsAndLeaves) {
      if (item.isLeaf) {
        if (lIdx < budLimit) {
          dummy.position.set(item.position[0], item.position[1], item.position[2]);
          dummy.rotation.set(item.rot[0], item.rot[1], item.rot[2]);
          dummy.scale.setScalar(item.scale * 0.92);
        } else {
          dummy.position.set(0, -100, 0);
          dummy.scale.setScalar(0.0001);
        }
        dummy.updateMatrix();
        leafMesh.setMatrixAt(lIdx, dummy.matrix);
        lIdx += 1;
      } else {
        if (bIdx < budLimit) {
          dummy.position.set(item.position[0], item.position[1], item.position[2]);
          dummy.rotation.set(item.rot[0], item.rot[1], item.rot[2]);
          dummy.scale.setScalar(item.scale);
        } else {
          dummy.position.set(0, -100, 0);
          dummy.scale.setScalar(0.0001);
        }
        dummy.updateMatrix();
        budMesh.setMatrixAt(bIdx, dummy.matrix);
        bIdx += 1;
      }
    }

    budMesh.instanceMatrix.needsUpdate = true;
    leafMesh.instanceMatrix.needsUpdate = true;
  }, [budsAndLeaves, visibleBlossomCount, blossomPoints.length]);

  const fairyPoints = useMemo<[number, number, number][]>(() => {
    const pts: [number, number, number][] = [];
    const count = 36;
    for (let i = 0; i < count; i += 1) {
      const t = i / (count - 1);
      const y = 1.62 + t * 2.15;
      const radius = 0.85 + Math.sin(t * Math.PI) * 0.48;
      const angle = t * Math.PI * 5.2 + 0.4;
      pts.push([Math.cos(angle) * radius, y, Math.sin(angle) * radius]);
    }
    return pts;
  }, []);

  useEffect(() => {
    const mesh = fairyRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < fairyPoints.length; i += 1) {
      const [x, y, z] = fairyPoints[i];
      dummy.position.set(x, y, z);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [fairyPoints]);

  useFrame(({ clock }) => {
    if (fairyLightMatRef.current) {
      const pulse = 1.7 + Math.sin(clock.getElapsedTime() * 2.6) * 0.48;
      fairyLightMatRef.current.emissiveIntensity = pulse;
    }
  });

  return (
    <group position={[TREE_CENTER[0], TREE_CENTER[1], TREE_CENTER[2]]}>
      {/* Soft baked contact shadow under planter stand */}
      <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.65, 1.65]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.78} />
      </mesh>

      {/* Carved rosewood pot stand */}
      <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.45, 0.52, 0.12, 24]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.48} />
      </mesh>

      {/* Bulbous glazed Bát Tràng ceramic planter pot (chậu gốm men lam) */}
      <mesh geometry={potGeo} position={[0, 0.1, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={ceramicTex} roughness={0.16} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.855, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.535, 0.016, 8, 32]} />
        <meshStandardMaterial color={palette.brass} roughness={0.22} metalness={0.78} />
      </mesh>

      {/* Rich soil + lush layered moss mounds + river pebbles */}
      <mesh position={[0, 0.78, 0]} receiveShadow>
        <cylinderGeometry args={[0.48, 0.48, 0.05, 22]} />
        <meshStandardMaterial color="#3c2a1f" roughness={0.95} />
      </mesh>
      {[
        [0.18, 0.815, 0.16, 0.15, '#587d43'],
        [-0.2, 0.815, -0.13, 0.16, '#4e713c'],
        [-0.08, 0.805, 0.24, 0.12, '#628a49'],
        [0.22, 0.805, -0.18, 0.11, '#52773e'],
      ].map(([x, y, z, r, col], idx) => (
        <mesh
          key={`moss-${idx}`}
          position={[x as number, y as number, z as number]}
          scale={[1.25, 0.34, 1.05]}
        >
          <sphereGeometry args={[r as number, 10, 8]} />
          <meshStandardMaterial color={col as string} roughness={0.9} />
        </mesh>
      ))}
      {[
        [0.3, 0.805, 0.04, 0.055],
        [-0.28, 0.805, 0.12, 0.048],
        [0.05, 0.805, -0.28, 0.052],
      ].map(([x, y, z, r], idx) => (
        <mesh key={`pebble-${idx}`} position={[x, y, z]} scale={[1.2, 0.55, 0.95]}>
          <sphereGeometry args={[r, 8, 6]} />
          <meshStandardMaterial color="#b3a89b" roughness={0.72} />
        </mesh>
      ))}

      {/* Sculpted woody root flare + 12 tapered gnarly branches/twigs */}
      <mesh position={[0, 0.85, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.165, 0.28, 0.26, 14]} />
        <meshStandardMaterial map={barkTex} roughness={0.86} />
      </mesh>
      {branches.map((branch, idx) => (
        <mesh key={idx} geometry={branch.geometry} castShadow receiveShadow>
          <meshStandardMaterial map={barkTex} roughness={0.85} />
        </mesh>
      ))}

      {/* True sculpted cupped 5-petal Peach/Apricot blossoms */}
      <instancedMesh
        ref={blossomRef}
        args={[petalGeometry, undefined, blossomPoints.length]}
        castShadow
      >
        <meshStandardMaterial roughness={0.42} metalness={0.02} />
      </instancedMesh>
      <instancedMesh ref={centerRef} args={[undefined, undefined, blossomPoints.length]}>
        <sphereGeometry args={[0.032, 6, 6]} />
        <meshStandardMaterial
          roughness={0.36}
          emissive={palette.blossomCenter}
          emissiveIntensity={0.32}
        />
      </instancedMesh>

      {/* Unopened crimson/amber flower buds */}
      <instancedMesh ref={budRef} args={[undefined, undefined, 45]}>
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshStandardMaterial color={palette.blossomDeep} roughness={0.44} />
      </instancedMesh>

      {/* True sculpted green spring leaf tips (lộc non) */}
      <instancedMesh ref={leafRef} args={[leafGeometry, undefined, 45]}>
        <meshStandardMaterial color="#67a84f" roughness={0.5} />
      </instancedMesh>

      {/* Cozy Level 2+: Glowing golden fairy-light beads draped around canopy */}
      {cozyLevel >= 2 && (
        <instancedMesh ref={fairyRef} args={[undefined, undefined, fairyPoints.length]}>
          <sphereGeometry args={[0.048, 8, 8]} />
          <meshStandardMaterial
            ref={fairyLightMatRef}
            color="#fff4c4"
            emissive="#ffbd44"
            emissiveIntensity={1.9}
            toneMapped={false}
          />
        </instancedMesh>
      )}
    </group>
  );
}

function TruongKySettee({
  position,
  rotation,
  palette,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  palette: ThemePalette;
}) {
  const woodTex = useMemo(
    () => getWoodGrainTexture(palette.woodPrimary, palette.woodDark, palette.woodAccent),
    [palette.woodPrimary, palette.woodDark, palette.woodAccent]
  );
  const cushionTex = useMemo(
    () => getBrocadeTexture(palette.cushionColor, palette.brass, 'cushion'),
    [palette.cushionColor, palette.brass]
  );
  const pillowTex = useMemo(
    () => getBrocadeTexture('#f4e2bf', palette.brass, 'cushion'),
    [palette.brass]
  );
  const shadowTex = useMemo(() => getContactShadowTexture(), []);
  const seatCushionGeo = useMemo(
    () => getRoundedSlabGeometry(1.36, 0.088, 0.64, 0.08, 0.022),
    []
  );
  const pillowGeo = useMemo(
    () => getRoundedSlabGeometry(0.47, 0.1, 0.27, 0.06, 0.028),
    []
  );

  return (
    <group position={position} rotation={rotation}>
      {/* Soft baked floor contact shadow */}
      <mesh position={[0, 0.006, 0.02]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.85, 1.15]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.62} />
      </mesh>

      {/* Four carved corner legs with brass foot caps */}
      {[
        [-0.68, 0.17, -0.34],
        [0.68, 0.17, -0.34],
        [-0.68, 0.17, 0.34],
        [0.68, 0.17, 0.34],
      ].map(([x, y, z], idx) => (
        <group key={idx} position={[x, y, z]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.092, 0.34, 0.092]} />
            <meshStandardMaterial color={palette.woodDark} roughness={0.48} />
          </mesh>
          <mesh position={[0, -0.145, 0]}>
            <boxGeometry args={[0.102, 0.05, 0.102]} />
            <meshStandardMaterial color={palette.brass} metalness={0.72} roughness={0.26} />
          </mesh>
        </group>
      ))}

      {/* Wide wooden seat base frame with side stretchers */}
      <mesh position={[0, 0.315, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.48, 0.09, 0.72]} />
        <meshStandardMaterial map={woodTex} roughness={0.44} />
      </mesh>
      <mesh position={[0, 0.12, -0.34]}>
        <boxGeometry args={[1.34, 0.045, 0.05]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.5} />
      </mesh>

      {/* Plush beveled crimson brocade seat cushion (top exact y = 0.42) */}
      <mesh
        geometry={seatCushionGeo}
        position={[0, 0.376, 0.02]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial map={cushionTex} roughness={0.74} />
      </mesh>
      <mesh position={[0, 0.38, 0.34]}>
        <boxGeometry args={[1.28, 0.022, 0.018]} />
        <meshStandardMaterial color={palette.brass} metalness={0.62} roughness={0.32} />
      </mesh>

      {/* Carved backrest frame with vertical wooden balusters (con tiện) */}
      <mesh position={[0, 0.875, -0.35]} castShadow>
        <boxGeometry args={[1.56, 0.088, 0.105]} />
        <meshStandardMaterial map={woodTex} roughness={0.42} />
      </mesh>
      <mesh position={[0, 0.42, -0.35]} castShadow>
        <boxGeometry args={[1.46, 0.06, 0.075]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.48} />
      </mesh>
      {[-0.68, -0.45, -0.22, 0, 0.22, 0.45, 0.68].map((bx, i) => (
        <mesh key={`bal-${i}`} position={[bx, 0.64, -0.35]} castShadow>
          <boxGeometry args={[i === 0 || i === 6 ? 0.085 : 0.055, 0.44, 0.055]} />
          <meshStandardMaterial map={woodTex} roughness={0.46} />
        </mesh>
      ))}
      {/* Center decorative carved back plaque */}
      <mesh position={[0, 0.64, -0.35]} castShadow>
        <boxGeometry args={[0.98, 0.32, 0.036]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.5} />
      </mesh>

      {/* Two plush rounded cream-gold embroidered lumbar pillows */}
      {[-0.36, 0.36].map((px, i) => (
        <group key={i} position={[px, 0.565, -0.255]} rotation={[Math.PI / 2 - 0.12, 0, 0]}>
          <mesh geometry={pillowGeo} castShadow>
            <meshStandardMaterial map={pillowTex} roughness={0.76} />
          </mesh>
          <mesh position={[0, 0.052, 0]}>
            <sphereGeometry args={[0.022, 10, 8]} />
            <meshStandardMaterial color={palette.brass} metalness={0.58} roughness={0.32} />
          </mesh>
        </group>
      ))}

      {/* Carved armrests with scrolled front caps & side spindles */}
      {[-0.71, 0.71].map((ax, i) => (
        <group key={`arm-${i}`} position={[ax, 0, 0]}>
          <mesh position={[0, 0.545, 0.02]} castShadow>
            <boxGeometry args={[0.088, 0.07, 0.74]} />
            <meshStandardMaterial map={woodTex} roughness={0.44} />
          </mesh>
          {/* Scrolled cylindrical armrest front cap */}
          <mesh position={[0, 0.545, 0.38]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.044, 0.044, 0.095, 14]} />
            <meshStandardMaterial color={palette.woodDark} roughness={0.44} />
          </mesh>
          {[-0.14, 0.1, 0.33].map((sz, sIdx) => (
            <mesh key={`sp-${sIdx}`} position={[0, 0.43, sz]} castShadow>
              <cylinderGeometry args={[0.024, 0.028, 0.19, 10]} />
              <meshStandardMaterial color={palette.woodDark} roughness={0.5} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function LowRearStool({
  position,
  rotation,
  palette,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  palette: ThemePalette;
}) {
  const stoolGeo = useMemo(() => getCachedStoolBodyGeo(), []);
  const woodTex = useMemo(
    () => getWoodGrainTexture(palette.woodPrimary, palette.woodDark, palette.woodAccent),
    [palette.woodPrimary, palette.woodDark, palette.woodAccent]
  );
  const cushionTex = useMemo(
    () => getBrocadeTexture(palette.cushionColor, palette.brass, 'cushion'),
    [palette.cushionColor, palette.brass]
  );

  return (
    <group position={position} rotation={rotation}>
      {/* Sculpted curved Vietnamese wooden drum stool (đôn gỗ) */}
      <mesh geometry={stoolGeo} castShadow receiveShadow>
        <meshStandardMaterial map={woodTex} roughness={0.46} />
      </mesh>
      {/* Plush rounded brocade cushion (top exact y = 0.34) */}
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.295, 0.308, 0.08, 24]} />
        <meshStandardMaterial map={cushionTex} roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.305, 0.014, 8, 26]} />
        <meshStandardMaterial color={palette.brass} metalness={0.7} roughness={0.28} />
      </mesh>
    </group>
  );
}

function TeaSteamWisps() {
  const groupRef = useRef<THREE.Group>(null);
  const wispOffsets = useMemo(
    () => [
      { x: -0.08, z: 0.04, phase: 0.0 },
      { x: 0.06, z: -0.05, phase: 1.8 },
      { x: 0.02, z: 0.08, phase: 3.4 },
    ],
    []
  );

  useFrame(({ clock }) => {
    const group = groupRef.current;
    if (!group) return;
    const t = clock.getElapsedTime();
    group.children.forEach((child, idx) => {
      const spec = wispOffsets[idx];
      if (!spec) return;
      const cycle = ((t * 0.48 + spec.phase) % 2.4) / 2.4;
      child.position.set(
        spec.x + Math.sin(t * 1.4 + spec.phase) * 0.06,
        0.1 + cycle * 0.95,
        spec.z + Math.cos(t * 1.1 + spec.phase) * 0.04
      );
      const scale = 0.45 + Math.sin(cycle * Math.PI) * 0.85;
      child.scale.setScalar(scale);
    });
  });

  return (
    <group ref={groupRef} position={[TABLE_CENTER[0], 0.74, TABLE_CENTER[1]]}>
      {wispOffsets.map((_, idx) => (
        <mesh key={idx}>
          <sphereGeometry args={[0.065, 8, 8]} />
          <meshStandardMaterial
            color="#fff8ee"
            transparent
            opacity={0.28}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

function CorniceLanterns({ palette }: { palette: ThemePalette }) {
  const groupRef = useRef<THREE.Group>(null);
  const lanternGeo = useMemo(() => getCachedCorniceLanternGeo(), []);
  const silkTex = useMemo(
    () => getLanternSilkTexture(palette.lanternColor, '#f7ca59'),
    [palette.lanternColor]
  );

  const positions: [number, number, number][] = [
    [-3.35, 3.88, -3.72],
    [-2.35, 3.88, -3.72],
    [-1.35, 3.88, -3.72],
    [-0.35, 3.88, -3.72],
  ];

  useFrame(({ clock }) => {
    const g = groupRef.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    g.children.forEach((child, i) => {
      child.rotation.z = Math.sin(t * 1.3 + i * 1.4) * 0.05;
    });
  });

  return (
    <group ref={groupRef}>
      {positions.map(([x, y, z], idx) => (
        <group key={idx} position={[x, y, z]}>
          <mesh position={[0, 0.24, 0]}>
            <cylinderGeometry args={[0.011, 0.011, 0.48, 6]} />
            <meshStandardMaterial color={palette.brass} metalness={0.72} roughness={0.26} />
          </mesh>
          <mesh geometry={lanternGeo} position={[0, -0.05, 0]} castShadow>
            <meshStandardMaterial
              map={silkTex}
              emissive="#c21810"
              emissiveIntensity={0.5}
              roughness={0.38}
            />
          </mesh>
          <mesh position={[0, 0.15, 0]}>
            <cylinderGeometry args={[0.095, 0.12, 0.055, 16]} />
            <meshStandardMaterial color={palette.brass} metalness={0.78} roughness={0.24} />
          </mesh>
          <mesh position={[0, -0.25, 0]}>
            <cylinderGeometry args={[0.115, 0.088, 0.05, 16]} />
            <meshStandardMaterial color={palette.brass} metalness={0.78} roughness={0.24} />
          </mesh>
          <mesh position={[0, -0.3, 0]}>
            <sphereGeometry args={[0.026, 10, 8]} />
            <meshStandardMaterial color="#f5c64c" metalness={0.8} roughness={0.22} />
          </mesh>
          <mesh position={[0, -0.45, 0]}>
            <cylinderGeometry args={[0.018, 0.042, 0.3, 10]} />
            <meshStandardMaterial color="#e6a024" roughness={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
interface PetalSeed {
  x: number;
  y: number;
  z: number;
  speed: number;
  driftPhase: number;
  scale: number;
}

function FallingBlossomPetals({ palette }: { palette: ThemePalette }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const petals = useMemo<PetalSeed[]>(() => {
    const rand = mulberry32(4242);
    const list: PetalSeed[] = [];
    for (let i = 0; i < 42; i += 1) {
      list.push({
        x: -3.9 + rand() * 7.8,
        y: 0.4 + rand() * 4.2,
        z: -3.8 + rand() * 7.6,
        speed: 0.28 + rand() * 0.32,
        driftPhase: rand() * Math.PI * 2,
        scale: 0.75 + rand() * 0.55,
      });
    }
    return list;
  }, []);

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = clock.getElapsedTime();

    for (let i = 0; i < petals.length; i += 1) {
      const p = petals[i];
      const y = (((p.y - t * p.speed) % 4.5) + 4.5) % 4.5 + 0.15;
      const x = p.x + Math.sin(t * 0.9 + p.driftPhase) * 0.35;
      const z = p.z + Math.cos(t * 0.75 + p.driftPhase) * 0.28;
      dummy.position.set(x, y, z);
      dummy.rotation.set(t * 1.1 + p.driftPhase, t * 0.8, p.driftPhase);
      dummy.scale.set(p.scale, p.scale * 0.32, p.scale * 0.65);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, petals.length]}>
      <sphereGeometry args={[0.065, 6, 5]} />
      <meshStandardMaterial
        color={palette.blossomLight}
        emissive={palette.blossomMain}
        emissiveIntensity={0.25}
        roughness={0.5}
      />
    </instancedMesh>
  );
}

interface FireworkBurst {
  origin: [number, number, number];
  color: string;
  phase: number;
}

function WindowFireworks() {
  const bursts = useMemo<FireworkBurst[]>(
    () => [
      { origin: [-4.42, 2.62, -0.98], color: '#ffcf5c', phase: 0.0 },
      { origin: [-4.44, 2.84, -0.22], color: '#ff6f7d', phase: 1.35 },
      { origin: [-4.4, 2.22, -0.42], color: '#ff9f4a', phase: 2.6 },
    ],
    []
  );

  const directions = useMemo<[number, number, number][]>(() => {
    const dirs: [number, number, number][] = [];
    const count = 16;
    for (let i = 0; i < count; i += 1) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      dirs.push([
        Math.sin(phi) * Math.cos(theta) * 0.35,
        Math.cos(phi),
        Math.sin(phi) * Math.sin(theta),
      ]);
    }
    return dirs;
  }, []);

  const meshRefs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    bursts.forEach((burst, bIdx) => {
      const mesh = meshRefs.current[bIdx];
      if (!mesh) return;
      const cycle = ((t * 0.52 + burst.phase) % 2.1) / 2.1;
      const radius = 0.04 + Math.pow(cycle, 0.58) * 0.44;
      const fadeScale = Math.max(0.01, (1 - cycle) * 1.15);

      directions.forEach((dir, dIdx) => {
        dummy.position.set(
          burst.origin[0] + dir[0] * radius,
          burst.origin[1] + dir[1] * radius - cycle * cycle * 0.22,
          burst.origin[2] + dir[2] * radius
        );
        dummy.scale.setScalar(fadeScale);
        dummy.updateMatrix();
        mesh.setMatrixAt(dIdx, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  });

  return (
    <group>
      {bursts.map((burst, bIdx) => (
        <instancedMesh
          key={bIdx}
          ref={(el) => {
            meshRefs.current[bIdx] = el;
          }}
          args={[undefined, undefined, directions.length]}
        >
          <sphereGeometry args={[0.055, 6, 6]} />
          <meshStandardMaterial
            color={burst.color}
            emissive={burst.color}
            emissiveIntensity={2.6}
            toneMapped={false}
          />
        </instancedMesh>
      ))}
    </group>
  );
}

export function RoomStructure({
  theme,
  cozyLevel,
  buildStage = 4,
}: RoomStructureProps) {
  const palette = THEME_PALETTES[theme];

  const tileTexture = useMemo(
    () => getCachedTileTexture(theme, palette),
    [theme, palette]
  );
  const carpetTexture = useMemo(
    () => getCachedCarpetTexture(theme, palette),
    [theme, palette]
  );
  const skyTexture = useMemo(
    () => getCachedSkyTexture(theme, palette),
    [theme, palette]
  );
  const woodTex = useMemo(
    () => getWoodGrainTexture(palette.woodPrimary, palette.woodDark, palette.woodAccent),
    [palette.woodPrimary, palette.woodDark, palette.woodAccent]
  );
  const darkWoodTex = useMemo(
    () => getWoodGrainTexture(palette.woodDark, '#24120a', palette.woodPrimary),
    [palette.woodDark, palette.woodPrimary]
  );
  const shadowTex = useMemo(() => getContactShadowTexture(), []);
  const lampGeos = useMemo(() => getCachedLampGeos(), []);
  const cabinetTagTex = useMemo(
    () =>
      getCalligraphyTexture({
        bgColor: '#c41820',
        textColor: '#ffe484',
        text: 'Xuân',
        borderColor: '#ebb947',
        width: 96,
        height: 160,
        fontSize: 34,
      }),
    []
  );

  const familySlots = useMemo(
    () => ROOM_SLOTS.filter((slot) => slot.group === 'family'),
    []
  );

  const wallHeight = 4.4;
  const wallThick = 0.34;

  return (
    <group>
      {/* Cutaway floor slab underneath y = 0 */}
      <mesh position={[0, -0.23, 0]} receiveShadow castShadow>
        <boxGeometry args={[8.56, 0.46, 8.56]} />
        <meshStandardMaterial map={darkWoodTex} roughness={0.68} />
      </mesh>
      <mesh position={[0, -0.46, 0]}>
        <boxGeometry args={[8.74, 0.1, 8.74]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.65} />
      </mesh>

      {/* Patterned Vietnamese cement tile floor (gạch bông) at exact y = 0 */}
      <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[8.2, 8.2]} />
        <meshStandardMaterial map={tileTexture} roughness={0.58} metalness={0.04} />
      </mesh>

      {/* Cozy Level 1+ (Stage 4): Crimson-and-gold woven Tết carpet */}
      {buildStage >= 4 && cozyLevel >= 1 && (
        <mesh
          position={[TABLE_CENTER[0], 0.007, 1.02]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[4.68, 3.48]} />
          <meshStandardMaterial map={carpetTexture} roughness={0.88} />
        </mesh>
      )}

      {/* === RIGHT-BACK WALL (z = -4.1) === */}
      <mesh position={[0, wallHeight / 2, -4.1 - wallThick / 2]} receiveShadow castShadow>
        <boxGeometry args={[8.56, wallHeight, wallThick]} />
        <meshStandardMaterial color={palette.wallMain} roughness={0.84} />
      </mesh>
      <mesh position={[0, 3.98, -4.08]}>
        <boxGeometry args={[8.2, 0.84, 0.04]} />
        <meshStandardMaterial color={palette.wallUpper} roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.54, -4.06]} receiveShadow>
        <boxGeometry args={[8.2, 1.08, 0.08]} />
        <meshStandardMaterial map={woodTex} roughness={0.52} />
      </mesh>
      <mesh position={[0, 1.1, -4.04]}>
        <boxGeometry args={[8.24, 0.09, 0.12]} />
        <meshStandardMaterial map={darkWoodTex} roughness={0.44} />
      </mesh>

      {/* Rich carved wood paneling backdrop on right half behind tủ chè */}
      <mesh position={[2.0, 2.55, -4.04]} receiveShadow>
        <boxGeometry args={[4.05, 2.7, 0.06]} />
        <meshStandardMaterial map={darkWoodTex} roughness={0.52} />
      </mesh>
      {[-1.25, 0, 1.25].map((dx, i) => (
        <group key={`panel-frame-${i}`} position={[2.0 + dx, 2.55, -4.0]}>
          <mesh>
            <boxGeometry args={[1.08, 2.14, 0.036]} />
            <meshStandardMaterial map={woodTex} roughness={0.48} />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[0.88, 1.9, 0.02]} />
            <meshStandardMaterial map={darkWoodTex} roughness={0.52} />
          </mesh>
        </group>
      ))}
      <mesh position={[2.0, 1.26, -3.99]}>
        <boxGeometry args={[3.95, 0.055, 0.04]} />
        <meshStandardMaterial color={palette.brass} roughness={0.28} metalness={0.68} />
      </mesh>
      <mesh position={[2.0, 3.84, -3.99]}>
        <boxGeometry args={[3.95, 0.055, 0.04]} />
        <meshStandardMaterial color={palette.brass} roughness={0.28} metalness={0.68} />
      </mesh>

      {/* === LEFT-BACK WALL (x = -4.1) WITH RECESSED LATTICED WINDOW === */}
      <mesh position={[-4.1 - wallThick / 2, wallHeight / 2, -2.97]} receiveShadow castShadow>
        <boxGeometry args={[wallThick, wallHeight, 2.94]} />
        <meshStandardMaterial color={palette.wallMain} roughness={0.84} />
      </mesh>
      <mesh position={[-4.1 - wallThick / 2, wallHeight / 2, 2.34]} receiveShadow castShadow>
        <boxGeometry args={[wallThick, wallHeight, 3.88]} />
        <meshStandardMaterial color={palette.wallMain} roughness={0.84} />
      </mesh>
      <mesh position={[-4.1 - wallThick / 2, 0.76, -0.55]} receiveShadow castShadow>
        <boxGeometry args={[wallThick, 1.52, 1.9]} />
        <meshStandardMaterial color={palette.wallMain} roughness={0.84} />
      </mesh>
      <mesh position={[-4.1 - wallThick / 2, 3.92, -0.55]} receiveShadow castShadow>
        <boxGeometry args={[wallThick, 0.96, 1.9]} />
        <meshStandardMaterial color={palette.wallMain} roughness={0.84} />
      </mesh>
      <mesh position={[-4.06, 0.54, 0]} receiveShadow>
        <boxGeometry args={[0.08, 1.08, 8.2]} />
        <meshStandardMaterial map={woodTex} roughness={0.52} />
      </mesh>
      <mesh position={[-4.04, 1.1, 0]}>
        <boxGeometry args={[0.12, 0.09, 8.24]} />
        <meshStandardMaterial map={darkWoodTex} roughness={0.44} />
      </mesh>

      {/* === STAGE 2: TRADITIONAL VIETNAMESE LATTICED WOODEN WINDOW === */}
      {buildStage >= 2 && (
        <group position={[-4.12, 2.48, -0.55]}>
          <mesh position={[0, 0.98, 0]} castShadow>
            <boxGeometry args={[0.42, 0.12, 2.02]} />
            <meshStandardMaterial map={darkWoodTex} roughness={0.46} />
          </mesh>
          <mesh position={[0, -0.98, 0]} castShadow>
            <boxGeometry args={[0.48, 0.14, 2.1]} />
            <meshStandardMaterial map={darkWoodTex} roughness={0.46} />
          </mesh>
          <mesh position={[0, 0, -0.98]} castShadow>
            <boxGeometry args={[0.42, 1.94, 0.12]} />
            <meshStandardMaterial map={darkWoodTex} roughness={0.46} />
          </mesh>
          <mesh position={[0, 0, 0.98]} castShadow>
            <boxGeometry args={[0.42, 1.94, 0.12]} />
            <meshStandardMaterial map={darkWoodTex} roughness={0.46} />
          </mesh>

          {/* Center mullion + traditional ornate square-diamond fretwork */}
          <mesh position={[-0.08, 0, 0]}>
            <boxGeometry args={[0.075, 1.84, 0.075]} />
            <meshStandardMaterial map={woodTex} roughness={0.48} />
          </mesh>
          {[-0.46, 0.46].map((zOff, i) => (
            <group key={`pane-${i}`} position={[-0.08, 0, zOff]}>
              <mesh>
                <boxGeometry args={[0.045, 1.82, 0.045]} />
                <meshStandardMaterial map={woodTex} roughness={0.5} />
              </mesh>
              {[-0.42, 0, 0.42].map((yOff, j) => (
                <mesh key={`h-${j}`} position={[0, yOff, 0]}>
                  <boxGeometry args={[0.045, 0.045, 0.88]} />
                  <meshStandardMaterial map={woodTex} roughness={0.5} />
                </mesh>
              ))}
              {/* Subtle geometric inner diamond frame */}
              <mesh rotation={[Math.PI / 4, 0, 0]}>
                <boxGeometry args={[0.04, 0.34, 0.34]} />
                <meshStandardMaterial map={woodTex} roughness={0.5} wireframe />
              </mesh>
            </group>
          ))}

          {/* Tight shadow-box starry twilight sky recessed neatly behind window (zero top poke-out) */}
          <mesh position={[-0.36, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[1.92, 1.92]} />
            <meshBasicMaterial map={skyTexture} />
          </mesh>
          <mesh position={[-0.2, 0.96, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.38, 1.96]} />
            <meshBasicMaterial color={palette.skyTop} />
          </mesh>
          <mesh position={[-0.2, -0.96, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.38, 1.96]} />
            <meshBasicMaterial color={palette.skyBottom} />
          </mesh>
          <mesh position={[-0.2, 0, -0.96]} rotation={[0, 0, 0]}>
            <planeGeometry args={[0.38, 1.96]} />
            <meshBasicMaterial color={palette.skyTop} />
          </mesh>
          <mesh position={[-0.2, 0, 0.96]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.38, 1.96]} />
            <meshBasicMaterial color={palette.skyTop} />
          </mesh>
        </group>
      )}

      {buildStage >= 4 && cozyLevel === 3 && <WindowFireworks />}

      {/* Structural dark rosewood pillars & upper cornice beams */}
      <mesh position={[-4.06, wallHeight / 2, -4.06]} castShadow receiveShadow>
        <boxGeometry args={[0.38, wallHeight, 0.38]} />
        <meshStandardMaterial map={darkWoodTex} roughness={0.46} />
      </mesh>
      <mesh position={[4.12, wallHeight / 2, -4.06]} castShadow receiveShadow>
        <boxGeometry args={[0.28, wallHeight, 0.38]} />
        <meshStandardMaterial map={darkWoodTex} roughness={0.46} />
      </mesh>
      <mesh position={[-4.06, wallHeight / 2, 4.12]} castShadow receiveShadow>
        <boxGeometry args={[0.38, wallHeight, 0.28]} />
        <meshStandardMaterial map={darkWoodTex} roughness={0.46} />
      </mesh>
      <mesh position={[0, wallHeight + 0.1, -4.1 - wallThick / 2 + 0.04]} castShadow>
        <boxGeometry args={[8.74, 0.22, wallThick + 0.16]} />
        <meshStandardMaterial map={darkWoodTex} roughness={0.46} />
      </mesh>
      <mesh position={[-4.1 - wallThick / 2 + 0.04, wallHeight + 0.1, 0]} castShadow>
        <boxGeometry args={[wallThick + 0.16, 0.22, 8.74]} />
        <meshStandardMaterial map={darkWoodTex} roughness={0.46} />
      </mesh>

      {/* === STAGE 2: CARVED VIETNAMESE ROSEWOOD TEA TABLE (top surface exact y = 0.64) === */}
      {buildStage >= 2 && (
        <>
          <group position={[TABLE_CENTER[0], 0, TABLE_CENTER[1]]}>
            {/* Soft contact shadow grounding tea table onto woven carpet */}
            <mesh position={[0, 0.011, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[2.75, 1.85]} />
              <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.72} />
            </mesh>

            {/* Polished beveled tabletop slab (center y = 0.60, h = 0.08 -> top exact y = 0.64) */}
            <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.28, 0.08, 1.4]} />
              <meshStandardMaterial map={woodTex} roughness={0.32} metalness={0.05} />
            </mesh>
            {/* Subtle recessed inlay border on tabletop */}
            <mesh position={[0, 0.641, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[2.02, 1.16]} />
              <meshStandardMaterial map={woodTex} color="#e5c7a8" roughness={0.36} />
            </mesh>
            {/* Carved apron frame with brass inlay accent strips */}
            <mesh position={[0, 0.5, 0]} castShadow>
              <boxGeometry args={[2.06, 0.125, 1.2]} />
              <meshStandardMaterial map={darkWoodTex} roughness={0.46} />
            </mesh>
            <mesh position={[0, 0.455, 0.605]}>
              <boxGeometry args={[1.72, 0.022, 0.016]} />
              <meshStandardMaterial color={palette.brass} metalness={0.72} roughness={0.26} />
            </mesh>
            <mesh position={[0, 0.455, -0.605]}>
              <boxGeometry args={[1.72, 0.022, 0.016]} />
              <meshStandardMaterial color={palette.brass} metalness={0.72} roughness={0.26} />
            </mesh>
            {/* Lower stretcher shelf */}
            <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.82, 0.045, 0.96]} />
              <meshStandardMaterial map={darkWoodTex} roughness={0.54} />
            </mesh>
            {/* Four sculpted tapered legs with brass ferrules */}
            {[
              [-0.96, 0.28, -0.52],
              [0.96, 0.28, -0.52],
              [-0.96, 0.28, 0.52],
              [0.96, 0.28, 0.52],
            ].map(([x, y, z], idx) => (
              <group key={idx} position={[x, y, z]}>
                <mesh castShadow receiveShadow>
                  <cylinderGeometry args={[0.072, 0.056, 0.56, 12]} />
                  <meshStandardMaterial map={darkWoodTex} roughness={0.44} />
                </mesh>
                <mesh position={[0, -0.24, 0]}>
                  <cylinderGeometry args={[0.06, 0.066, 0.08, 12]} />
                  <meshStandardMaterial color={palette.brass} metalness={0.78} roughness={0.24} />
                </mesh>
              </group>
            ))}
          </group>

          {buildStage >= 4 && cozyLevel >= 1 && <TeaSteamWisps />}

          {familySlots.map((slot) =>
            slot.index <= 1 ? (
              <TruongKySettee
                key={slot.index}
                position={slot.position}
                rotation={slot.rotation}
                palette={palette}
              />
            ) : (
              <LowRearStool
                key={slot.index}
                position={slot.position}
                rotation={slot.rotation}
                palette={palette}
              />
            )
          )}

          {/* === WIDE CARVED TỦ CHÈ SIDEBOARD (top surface exact y = 1.08) === */}
          <group position={[2.0, 0, -3.44]}>
            <mesh position={[0, 0.005, 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[4.3, 1.55]} />
              <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.68} />
            </mesh>
            <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
              <boxGeometry args={[3.72, 0.88, 1.1]} />
              <meshStandardMaterial map={woodTex} roughness={0.46} />
            </mesh>
            <mesh position={[0, 1.04, 0]} castShadow receiveShadow>
              <boxGeometry args={[3.88, 0.08, 1.2]} />
              <meshStandardMaterial map={darkWoodTex} roughness={0.32} metalness={0.06} />
            </mesh>
            {/* Four carved beveled panel doors with gleaming brass butterfly lock plates */}
            {[-1.34, -0.45, 0.45, 1.34].map((dx, idx) => (
              <group key={idx} position={[dx, 0.56, 0.56]}>
                <mesh receiveShadow>
                  <boxGeometry args={[0.8, 0.7, 0.042]} />
                  <meshStandardMaterial map={woodTex} roughness={0.46} />
                </mesh>
                <mesh position={[0, 0, 0.024]}>
                  <boxGeometry args={[0.62, 0.52, 0.018]} />
                  <meshStandardMaterial map={darkWoodTex} roughness={0.48} />
                </mesh>
                <mesh
                  position={[idx % 2 === 0 ? 0.25 : -0.25, 0, 0.04]}
                  rotation={[Math.PI / 2, 0, 0]}
                >
                  <cylinderGeometry args={[0.048, 0.048, 0.022, 18]} />
                  <meshStandardMaterial color={palette.brass} metalness={0.82} roughness={0.22} />
                </mesh>
                <mesh position={[idx % 2 === 0 ? 0.25 : -0.25, -0.024, 0.052]}>
                  <torusGeometry args={[0.026, 0.006, 8, 14]} />
                  <meshStandardMaterial color={palette.brass} metalness={0.85} roughness={0.2} />
                </mesh>
              </group>
            ))}

            {/* Charming hanging crimson lucky tag on right cabinet handle */}
            <group position={[1.09, 0.42, 0.62]} rotation={[0, 0, 0.04]}>
              <mesh position={[0, 0.07, 0]}>
                <cylinderGeometry args={[0.004, 0.004, 0.08, 6]} />
                <meshStandardMaterial color="#f0c04a" metalness={0.7} />
              </mesh>
              <mesh position={[0, -0.02, 0]} castShadow>
                <boxGeometry args={[0.09, 0.145, 0.014]} />
                <meshStandardMaterial map={cabinetTagTex} roughness={0.4} />
              </mesh>
              <mesh position={[0, -0.125, 0]}>
                <cylinderGeometry args={[0.008, 0.018, 0.06, 8]} />
                <meshStandardMaterial color="#e6a628" roughness={0.5} />
              </mesh>
            </group>

            {/* Turned carved corner feet */}
            {[
              [-1.72, 0.06, -0.42],
              [1.72, 0.06, -0.42],
              [-1.72, 0.06, 0.42],
              [1.72, 0.06, 0.42],
            ].map(([x, y, z], idx) => (
              <mesh key={idx} position={[x, y, z]} castShadow>
                <cylinderGeometry args={[0.11, 0.09, 0.12, 14]} />
                <meshStandardMaterial map={darkWoodTex} roughness={0.48} />
              </mesh>
            ))}
          </group>
        </>
      )}

      {/* Cozy Level 1+ (Stage 4): Sculpted ceramic tabletop lamp with glowing linen shade */}
      {buildStage >= 4 && cozyLevel >= 1 && (
        <group position={[3.72, 1.08, -3.38]}>
          <mesh position={[0, 0.022, 0]} castShadow>
            <cylinderGeometry args={[0.135, 0.16, 0.044, 20]} />
            <meshStandardMaterial color={palette.woodDark} roughness={0.44} />
          </mesh>
          <mesh geometry={lampGeos.base} position={[0, 0.04, 0]} castShadow>
            <meshStandardMaterial color="#f8f0dc" roughness={0.2} metalness={0.05} />
          </mesh>
          <mesh position={[0, 0.39, 0]}>
            <cylinderGeometry args={[0.022, 0.026, 0.12, 12]} />
            <meshStandardMaterial color={palette.brass} metalness={0.82} roughness={0.22} />
          </mesh>
          <mesh geometry={lampGeos.shade} position={[0, 0.41, 0]} castShadow>
            <meshStandardMaterial
              color="#fff5da"
              emissive="#ffca6b"
              emissiveIntensity={1.4}
              roughness={0.72}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[0, 0.76, 0]}>
            <sphereGeometry args={[0.028, 12, 10]} />
            <meshStandardMaterial color={palette.brass} metalness={0.84} roughness={0.2} />
          </mesh>
          <pointLight
            position={[0, 0.52, 0.24]}
            intensity={cozyLevel >= 3 ? 2.8 : 1.95}
            distance={7.2}
            decay={2}
            color="#ffd380"
          />
        </group>
      )}

      {buildStage >= 3 && <FestiveTree palette={palette} cozyLevel={cozyLevel} />}
      {buildStage >= 4 && cozyLevel >= 2 && <CorniceLanterns palette={palette} />}
      {buildStage >= 4 && cozyLevel === 3 && <FallingBlossomPetals palette={palette} />}
    </group>
  );
}

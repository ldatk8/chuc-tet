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
  shellCream: string;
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
  setteeCushion: string;
  slabEdge: string;
  lanternColor: string;
  panelBack: string;
  brass: string;
  skyTop: string;
  skyBottom: string;
}

const THEME_PALETTES: Record<HouseTheme, ThemePalette> = {
  bac: {
    wallMain: '#f1e3cc',
    wallUpper: '#f7ecda',
    shellCream: '#e3d3ba',
    woodPrimary: '#633a23',
    woodDark: '#3f2314',
    woodAccent: '#7f4e31',
    tileBg: '#efe3cd',
    tilePrimary: '#a06450',
    tileSecondary: '#d1b588',
    tileAccent: '#73837a',
    blossomMain: '#f592ac',
    blossomLight: '#ffd6e2',
    blossomDeep: '#d9537a',
    blossomCenter: '#f4b942',
    carpetMain: '#8e1f23',
    carpetBorder: '#dda844',
    cushionColor: '#a32528',
    setteeCushion: '#e8d7bb',
    slabEdge: '#cbb89b',
    lanternColor: '#d42528',
    panelBack: '#4e2d1b',
    brass: '#d8ab4c',
    skyTop: '#161b3a',
    skyBottom: '#352b54',
  },
  nam: {
    wallMain: '#f6ebd5',
    wallUpper: '#fcf4e3',
    shellCream: '#eadcc4',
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
    setteeCushion: '#f0e2c8',
    slabEdge: '#d8c5a6',
    lanternColor: '#e0392d',
    panelBack: '#6f4523',
    brass: '#e6b950',
    skyTop: '#1a2342',
    skyBottom: '#433863',
  },
  xua: {
    wallMain: '#e8d4ad',
    wallUpper: '#efe0be',
    shellCream: '#d8c39f',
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
    setteeCushion: '#dfc9a4',
    slabEdge: '#bfa783',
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
const TABLE_CENTER: readonly [number, number] = [0.15, 0.72];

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

      ctx.strokeStyle = 'rgba(72, 50, 34, 0.2)';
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
  texture.repeat.set(4.5, 4.5);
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

    ctx.fillStyle = 'rgba(255, 224, 158, 0.055)';
    for (let y = 0; y < h; y += 4) {
      ctx.fillRect(0, y, w, 1.5);
    }

    ctx.strokeStyle = palette.carpetBorder;
    ctx.lineWidth = 14;
    ctx.strokeRect(16, 16, w - 32, h - 32);

    ctx.lineWidth = 4;
    ctx.strokeStyle = '#f6d88b';
    ctx.strokeRect(32, 32, w - 64, h - 64);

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
    grad.addColorStop(0.68, palette.skyBottom);
    grad.addColorStop(1, '#523463');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Distant warm festive city bokeh glow along bottom horizon
    const rand = mulberry32(2027);
    for (let i = 0; i < 22; i += 1) {
      const bx = rand() * w;
      const by = h * 0.76 + rand() * h * 0.22;
      const br = 4 + rand() * 8;
      const bg = ctx.createRadialGradient(bx, by, 0, bx, by, br);
      bg.addColorStop(0, 'rgba(255, 214, 138, 0.6)');
      bg.addColorStop(1, 'rgba(255, 190, 100, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft painted radiant firework bursts in twilight sky (just like preview-v2!)
    const paintedBursts: Array<[number, number, number, string]> = [
      [78, 96, 38, '#ffd478'],
      [172, 74, 32, '#ff8aa3'],
      [128, 134, 24, '#ffb266'],
    ];
    for (const [fx, fy, fr, col] of paintedBursts) {
      const glow = ctx.createRadialGradient(fx, fy, 2, fx, fy, fr);
      glow.addColorStop(0, 'rgba(255, 244, 200, 0.75)');
      glow.addColorStop(0.5, 'rgba(255, 190, 110, 0.22)');
      glow.addColorStop(1, 'rgba(255, 180, 100, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(fx, fy, fr, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = col;
      ctx.lineWidth = 1.6;
      for (let r = 0; r < 14; r += 1) {
        const ang = (r / 14) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(fx + Math.cos(ang) * 4, fy + Math.sin(ang) * 4);
        ctx.lineTo(fx + Math.cos(ang) * fr * 0.9, fy + Math.sin(ang) * fr * 0.9);
        ctx.stroke();
      }
    }

    for (let i = 0; i < 42; i += 1) {
      const sx = rand() * w;
      const sy = rand() * h * 0.7;
      const sr = 0.7 + rand() * 1.4;
      ctx.fillStyle = `rgba(255, 244, 212, ${0.45 + rand() * 0.5})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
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
let sharedFloorVaseGeo: THREE.LatheGeometry | null = null;
let sharedKumquatPotGeo: THREE.LatheGeometry | null = null;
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
  // Refined antique blue-and-white ceramic planter matching preview-v2 proportions
  const pts = [
    new THREE.Vector2(0.002, 0.0),
    new THREE.Vector2(0.32, 0.0),
    new THREE.Vector2(0.39, 0.14),
    new THREE.Vector2(0.49, 0.34),
    new THREE.Vector2(0.5, 0.5),
    new THREE.Vector2(0.46, 0.62),
    new THREE.Vector2(0.5, 0.67),
    new THREE.Vector2(0.46, 0.7),
    new THREE.Vector2(0.41, 0.64),
    new THREE.Vector2(0.002, 0.62),
  ];
  sharedPlanterPotGeo = new THREE.LatheGeometry(pts, 32);
  return sharedPlanterPotGeo;
}

function getCachedFloorVaseGeo(): THREE.LatheGeometry {
  if (sharedFloorVaseGeo) return sharedFloorVaseGeo;
  // Stately tall Vietnamese Lục Bình floor vase
  const pts = [
    new THREE.Vector2(0.002, 0.0),
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.16, 0.07),
    new THREE.Vector2(0.24, 0.28),
    new THREE.Vector2(0.27, 0.54),
    new THREE.Vector2(0.22, 0.74),
    new THREE.Vector2(0.12, 0.88),
    new THREE.Vector2(0.13, 1.02),
    new THREE.Vector2(0.19, 1.12),
    new THREE.Vector2(0.165, 1.13),
    new THREE.Vector2(0.1, 1.0),
    new THREE.Vector2(0.002, 0.94),
  ];
  sharedFloorVaseGeo = new THREE.LatheGeometry(pts, 28);
  return sharedFloorVaseGeo;
}

function getCachedKumquatPotGeo(): THREE.LatheGeometry {
  if (sharedKumquatPotGeo) return sharedKumquatPotGeo;
  const pts = [
    new THREE.Vector2(0.002, 0.0),
    new THREE.Vector2(0.22, 0.0),
    new THREE.Vector2(0.27, 0.12),
    new THREE.Vector2(0.33, 0.28),
    new THREE.Vector2(0.31, 0.42),
    new THREE.Vector2(0.35, 0.46),
    new THREE.Vector2(0.32, 0.48),
    new THREE.Vector2(0.28, 0.43),
    new THREE.Vector2(0.002, 0.41),
  ];
  sharedKumquatPotGeo = new THREE.LatheGeometry(pts, 26);
  return sharedKumquatPotGeo;
}

function getCachedStoolBodyGeo(): THREE.LatheGeometry {
  if (sharedStoolBodyGeo) return sharedStoolBodyGeo;
  const pts = [
    new THREE.Vector2(0.002, 0.0),
    new THREE.Vector2(0.29, 0.0),
    new THREE.Vector2(0.31, 0.05),
    new THREE.Vector2(0.25, 0.18),
    new THREE.Vector2(0.3, 0.31),
    new THREE.Vector2(0.28, 0.35),
    new THREE.Vector2(0.002, 0.35),
  ];
  sharedStoolBodyGeo = new THREE.LatheGeometry(pts, 24);
  return sharedStoolBodyGeo;
}

function getCachedLampGeos(): { base: THREE.LatheGeometry; shade: THREE.LatheGeometry } {
  if (!sharedLampBaseGeo) {
    const pts = [
      new THREE.Vector2(0.002, 0.0),
      new THREE.Vector2(0.12, 0.0),
      new THREE.Vector2(0.165, 0.11),
      new THREE.Vector2(0.155, 0.22),
      new THREE.Vector2(0.1, 0.31),
      new THREE.Vector2(0.055, 0.36),
      new THREE.Vector2(0.002, 0.36),
    ];
    sharedLampBaseGeo = new THREE.LatheGeometry(pts, 22);
  }
  if (!sharedLampShadeGeo) {
    const pts = [
      new THREE.Vector2(0.29, 0.0),
      new THREE.Vector2(0.255, 0.13),
      new THREE.Vector2(0.21, 0.26),
      new THREE.Vector2(0.165, 0.38),
      new THREE.Vector2(0.152, 0.38),
      new THREE.Vector2(0.275, 0.0),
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
    // Slender gnarly S-curved bonsai trunk
    {
      startR: 0.145,
      endR: 0.024,
      isSubTwig: false,
      points: [
        new THREE.Vector3(0, 0.65, 0),
        new THREE.Vector3(-0.07, 1.2, 0.05),
        new THREE.Vector3(0.07, 1.85, -0.05),
        new THREE.Vector3(-0.04, 2.55, 0.05),
        new THREE.Vector3(0.04, 3.25, -0.03),
        new THREE.Vector3(0.01, 3.78, 0.01),
      ],
    },
    {
      startR: 0.068,
      endR: 0.013,
      isSubTwig: false,
      points: [
        new THREE.Vector3(0.02, 1.65, 0.02),
        new THREE.Vector3(0.46, 1.9, 0.34),
        new THREE.Vector3(0.94, 2.02, 0.7),
        new THREE.Vector3(1.32, 2.22, 0.88),
      ],
    },
    {
      startR: 0.064,
      endR: 0.013,
      isSubTwig: false,
      points: [
        new THREE.Vector3(-0.05, 1.8, 0.03),
        new THREE.Vector3(-0.54, 2.02, 0.38),
        new THREE.Vector3(-0.96, 2.22, 0.7),
        new THREE.Vector3(-1.26, 2.44, 0.84),
      ],
    },
    {
      startR: 0.062,
      endR: 0.012,
      isSubTwig: false,
      points: [
        new THREE.Vector3(0.05, 2.1, -0.02),
        new THREE.Vector3(0.58, 2.42, -0.32),
        new THREE.Vector3(1.04, 2.74, -0.62),
        new THREE.Vector3(1.34, 3.0, -0.78),
      ],
    },
    {
      startR: 0.056,
      endR: 0.012,
      isSubTwig: false,
      points: [
        new THREE.Vector3(-0.02, 2.26, 0.04),
        new THREE.Vector3(-0.48, 2.6, -0.38),
        new THREE.Vector3(-0.92, 2.98, -0.68),
      ],
    },
    {
      startR: 0.054,
      endR: 0.011,
      isSubTwig: false,
      points: [
        new THREE.Vector3(0.02, 2.55, 0.02),
        new THREE.Vector3(0.42, 3.0, 0.45),
        new THREE.Vector3(0.82, 3.42, 0.72),
      ],
    },
    {
      startR: 0.05,
      endR: 0.011,
      isSubTwig: false,
      points: [
        new THREE.Vector3(-0.04, 2.7, 0.0),
        new THREE.Vector3(-0.36, 3.16, 0.34),
        new THREE.Vector3(-0.68, 3.58, 0.52),
      ],
    },
    {
      startR: 0.046,
      endR: 0.01,
      isSubTwig: false,
      points: [
        new THREE.Vector3(0.03, 2.9, -0.02),
        new THREE.Vector3(0.24, 3.36, -0.36),
        new THREE.Vector3(0.48, 3.78, -0.56),
      ],
    },
    // Delicate outer spring twigs
    {
      startR: 0.028,
      endR: 0.006,
      isSubTwig: true,
      points: [
        new THREE.Vector3(0.8, 1.98, 0.6),
        new THREE.Vector3(1.12, 2.42, 0.42),
        new THREE.Vector3(1.3, 2.76, 0.24),
      ],
    },
    {
      startR: 0.028,
      endR: 0.006,
      isSubTwig: true,
      points: [
        new THREE.Vector3(-0.76, 2.14, 0.55),
        new THREE.Vector3(-0.64, 2.66, 0.88),
        new THREE.Vector3(-0.46, 3.0, 1.02),
      ],
    },
    {
      startR: 0.026,
      endR: 0.006,
      isSubTwig: true,
      points: [
        new THREE.Vector3(0.46, 2.96, 0.42),
        new THREE.Vector3(0.18, 3.56, 0.58),
        new THREE.Vector3(-0.06, 3.92, 0.62),
      ],
    },
    {
      startR: 0.026,
      endR: 0.006,
      isSubTwig: true,
      points: [
        new THREE.Vector3(0.55, 2.4, -0.28),
        new THREE.Vector3(0.22, 2.86, -0.68),
        new THREE.Vector3(0.02, 3.28, -0.92),
      ],
    },
    {
      startR: 0.024,
      endR: 0.006,
      isSubTwig: true,
      points: [
        new THREE.Vector3(-0.35, 3.12, 0.32),
        new THREE.Vector3(-0.75, 3.4, 0.15),
        new THREE.Vector3(-1.02, 3.62, -0.05),
      ],
    },
    {
      startR: 0.024,
      endR: 0.006,
      isSubTwig: true,
      points: [
        new THREE.Vector3(0.32, 3.2, -0.24),
        new THREE.Vector3(0.68, 3.56, 0.05),
        new THREE.Vector3(0.95, 3.82, 0.18),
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
  const barkTex = useMemo(() => getWoodGrainTexture('#4e3020', '#2e1a10', '#66412d'), []);
  const shadowTex = useMemo(() => getContactShadowTexture(), []);
  const potGeo = useMemo(() => getCachedPlanterPotGeo(), []);
  const petalGeometry = useMemo(() => getCuppedBlossomGeometry(), []);
  const leafGeometry = useMemo(() => getLeafGeometry(), []);
  const branches = useMemo<BranchSpec[]>(() => getCachedTreeBranches(), []);

  // 620 dainty, lacy preview-v2 5-petal blossoms clustered organically along twigs
  const blossomPoints = useMemo<BlossomPoint[]>(() => {
    const rand = mulberry32(99173);
    const totalMax = 620;
    const points: BlossomPoint[] = [];
    const usableBranches = branches.slice(1);

    for (let i = 0; i < totalMax; i += 1) {
      const branch = usableBranches[i % usableBranches.length];
      const t = branch.isSubTwig ? 0.16 + rand() * 0.84 : 0.2 + rand() * 0.8;
      const anchor = branch.curve.getPoint(t);

      const spread = branch.isSubTwig ? 0.21 : 0.3;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const r = 0.05 + Math.pow(rand(), 0.72) * spread;
      const px = anchor.x + r * Math.sin(phi) * Math.cos(theta);
      const py = THREE.MathUtils.clamp(anchor.y + r * Math.cos(phi) * 0.78, 1.44, 4.18);
      const pz = anchor.z + r * Math.sin(phi) * Math.sin(theta);

      points.push({
        position: [px, py, pz],
        scale: 0.42 + rand() * 0.32,
        rot: [(rand() - 0.5) * 1.6, rand() * Math.PI * 2, (rand() - 0.5) * 1.6],
        colorVariant: (i % 3) as 0 | 1 | 2,
      });
    }
    return points;
  }, [branches]);

  const budsAndLeaves = useMemo<BudOrLeafPoint[]>(() => {
    const rand = mulberry32(55123);
    const list: BudOrLeafPoint[] = [];
    const usableBranches = branches.slice(1);
    for (let i = 0; i < 120; i += 1) {
      const branch = usableBranches[i % usableBranches.length];
      const t = 0.3 + rand() * 0.7;
      const anchor = branch.curve.getPoint(t);
      const isLeaf = i % 2 === 0;
      const spread = 0.2;
      list.push({
        position: [
          anchor.x + (rand() - 0.5) * spread * 2,
          anchor.y + (rand() - 0.35) * spread * 1.6,
          anchor.z + (rand() - 0.5) * spread * 2,
        ],
        rot: [rand() * Math.PI, rand() * Math.PI, rand() * Math.PI],
        scale: 0.52 + rand() * 0.34,
        isLeaf,
      });
    }
    return list;
  }, [branches]);

  const visibleBlossomCount = useMemo(() => {
    if (cozyLevel === 0) return 260;
    if (cozyLevel === 1) return 380;
    if (cozyLevel === 2) return 500;
    return 620;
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
      (visibleBlossomCount / blossomPoints.length) * 60
    );
    let bIdx = 0;
    let lIdx = 0;

    for (const item of budsAndLeaves) {
      if (item.isLeaf) {
        if (lIdx < budLimit) {
          dummy.position.set(item.position[0], item.position[1], item.position[2]);
          dummy.rotation.set(item.rot[0], item.rot[1], item.rot[2]);
          dummy.scale.setScalar(item.scale * 0.85);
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
    const count = 42;
    for (let i = 0; i < count; i += 1) {
      const t = i / (count - 1);
      const y = 1.56 + t * 2.24;
      const radius = 0.78 + Math.sin(t * Math.PI) * 0.5;
      const angle = t * Math.PI * 5.6 + 0.4;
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
      const pulse = 1.75 + Math.sin(clock.elapsedTime * 2.6) * 0.45;
      fairyLightMatRef.current.emissiveIntensity = pulse;
    }
  });

  // Scattered fallen blossom petals resting softly on the floor around the tree
  const fallenPetals = useMemo(
    () => [
      { x: 0.68, z: 0.45, ry: 0.4, s: 0.7 },
      { x: 0.85, z: -0.22, ry: 1.2, s: 0.6 },
      { x: -0.62, z: 0.68, ry: 2.1, s: 0.68 },
      { x: 0.22, z: 0.92, ry: 0.9, s: 0.55 },
      { x: -0.78, z: -0.35, ry: 1.8, s: 0.65 },
      { x: 0.52, z: -0.68, ry: 0.2, s: 0.62 },
      { x: 1.05, z: 0.25, ry: 2.6, s: 0.58 },
      { x: -0.35, z: 0.82, ry: 1.5, s: 0.65 },
    ],
    []
  );

  return (
    <group position={[TREE_CENTER[0], TREE_CENTER[1], TREE_CENTER[2]]}>
      <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.55, 1.55]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.76} />
      </mesh>

      {/* Carved wooden pot stand */}
      <mesh position={[0, 0.055, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.4, 0.46, 0.11, 24]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.48} />
      </mesh>

      {/* Refined bulbous glazed Bát Tràng ceramic planter pot */}
      <mesh geometry={potGeo} position={[0, 0.09, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={ceramicTex} roughness={0.18} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.775, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.475, 0.014, 8, 32]} />
        <meshStandardMaterial color={palette.brass} roughness={0.22} metalness={0.78} />
      </mesh>

      {/* Rich soil + moss mounds + pebbles */}
      <mesh position={[0, 0.71, 0]} receiveShadow>
        <cylinderGeometry args={[0.43, 0.43, 0.05, 22]} />
        <meshStandardMaterial color="#3c2a1f" roughness={0.95} />
      </mesh>
      {[
        [0.16, 0.745, 0.14, 0.14, '#587d43'],
        [-0.18, 0.745, -0.12, 0.15, '#4e713c'],
        [-0.07, 0.735, 0.21, 0.11, '#628a49'],
        [0.2, 0.735, -0.16, 0.1, '#52773e'],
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
        [0.26, 0.735, 0.04, 0.048],
        [-0.25, 0.735, 0.1, 0.042],
        [0.05, 0.735, -0.25, 0.046],
      ].map(([x, y, z, r], idx) => (
        <mesh key={`pebble-${idx}`} position={[x, y, z]} scale={[1.2, 0.55, 0.95]}>
          <sphereGeometry args={[r, 8, 6]} />
          <meshStandardMaterial color="#b3a89b" roughness={0.72} />
        </mesh>
      ))}

      {/* Root flare + 14 slender gnarled tapered branches */}
      <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.14, 0.24, 0.24, 14]} />
        <meshStandardMaterial map={barkTex} roughness={0.86} />
      </mesh>
      {branches.map((branch, idx) => (
        <mesh key={idx} geometry={branch.geometry} castShadow receiveShadow>
          <meshStandardMaterial map={barkTex} roughness={0.85} />
        </mesh>
      ))}

      {/* 620 delicate dainty cupped 5-petal blossoms */}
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

      <instancedMesh ref={budRef} args={[undefined, undefined, 60]}>
        <sphereGeometry args={[0.048, 8, 8]} />
        <meshStandardMaterial color={palette.blossomDeep} roughness={0.44} />
      </instancedMesh>
      <instancedMesh ref={leafRef} args={[leafGeometry, undefined, 60]}>
        <meshStandardMaterial color="#67a84f" roughness={0.5} />
      </instancedMesh>

      {/* Cozy Level 2+: Delicate glowing golden fairy-light beads */}
      {cozyLevel >= 2 && (
        <instancedMesh ref={fairyRef} args={[undefined, undefined, fairyPoints.length]}>
          <sphereGeometry args={[0.036, 8, 8]} />
          <meshStandardMaterial
            ref={fairyLightMatRef}
            color="#fff6cc"
            emissive="#ffbd44"
            emissiveIntensity={1.95}
            toneMapped={false}
          />
        </instancedMesh>
      )}

      {/* EXTRA DECOR: Festive wrapped Tết gift boxes (Hộp Quà Tết) nestled by tree pot */}
      <group position={[0.56, 0, 0.54]} rotation={[0, 0.35, 0]}>
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.34, 0.28, 0.28]} />
          <meshStandardMaterial color="#be1b22" roughness={0.36} />
        </mesh>
        <mesh position={[0, 0.285, 0]} castShadow>
          <boxGeometry args={[0.36, 0.05, 0.3]} />
          <meshStandardMaterial color="#d4232a" roughness={0.34} />
        </mesh>
        {/* Cross gold ribbons + bow */}
        <mesh position={[0, 0.155, 0]}>
          <boxGeometry args={[0.366, 0.312, 0.042]} />
          <meshStandardMaterial color="#f2c44c" metalness={0.68} roughness={0.26} />
        </mesh>
        <mesh position={[0, 0.155, 0]}>
          <boxGeometry args={[0.042, 0.312, 0.306]} />
          <meshStandardMaterial color="#f2c44c" metalness={0.68} roughness={0.26} />
        </mesh>
        <mesh position={[-0.042, 0.33, 0]} rotation={[0, 0, 0.35]} scale={[1.2, 0.65, 0.65]}>
          <torusGeometry args={[0.035, 0.012, 8, 14]} />
          <meshStandardMaterial color="#f7cd58" metalness={0.68} roughness={0.25} />
        </mesh>
        <mesh position={[0.042, 0.33, 0]} rotation={[0, 0, -0.35]} scale={[1.2, 0.65, 0.65]}>
          <torusGeometry args={[0.035, 0.012, 8, 14]} />
          <meshStandardMaterial color="#f7cd58" metalness={0.68} roughness={0.25} />
        </mesh>
      </group>
      {/* Smaller golden gift box beside it */}
      <group position={[0.18, 0, 0.72]} rotation={[0, -0.25, 0]}>
        <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.24, 0.2, 0.22]} />
          <meshStandardMaterial color="#e8b842" metalness={0.42} roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.1, 0]}>
          <boxGeometry args={[0.248, 0.208, 0.036]} />
          <meshStandardMaterial color="#cc1c24" roughness={0.38} />
        </mesh>
        <mesh position={[0, 0.1, 0]}>
          <boxGeometry args={[0.036, 0.208, 0.228]} />
          <meshStandardMaterial color="#cc1c24" roughness={0.38} />
        </mesh>
      </group>

      {/* EXTRA DECOR: Scattered fallen blossom petals resting on floor tiles */}
      {fallenPetals.map((fp, i) => (
        <mesh
          key={`fp-${i}`}
          position={[fp.x, 0.008, fp.z]}
          rotation={[0, fp.ry, 0]}
          scale={[fp.s, 0.15, fp.s * 0.7]}
        >
          <sphereGeometry args={[0.065, 6, 5]} />
          <meshStandardMaterial color={palette.blossomLight} roughness={0.55} />
        </mesh>
      ))}
    </group>
  );
}

/** EXTRA DECOR: Potted Golden Kumquat Tree (Chậu Quất Cảnh Tài Lộc) framing the right side */
function GoldenKumquatTree({
  position,
  palette,
}: {
  position: [number, number, number];
  palette: ThemePalette;
}) {
  const potGeo = useMemo(() => getCachedKumquatPotGeo(), []);
  const shadowTex = useMemo(() => getContactShadowTexture(), []);

  // 24 ripe glossy golden-orange kumquats sitting proudly ON the outer canopy surface!
  const kumquats = useMemo<Array<[number, number, number]>>(
    () => [
      [0.3, 0.88, 0.24],
      [-0.24, 0.9, 0.28],
      [0.06, 0.92, 0.36],
      [0.36, 0.98, 0.0],
      [-0.32, 0.96, 0.06],
      [0.26, 1.06, 0.26],
      [-0.18, 1.08, 0.28],
      [0.08, 1.12, 0.34],
      [0.34, 1.14, -0.14],
      [-0.28, 1.12, -0.18],
      [0.2, 1.24, 0.2],
      [-0.16, 1.26, 0.22],
      [0.02, 1.28, 0.28],
      [0.26, 1.28, -0.1],
      [-0.22, 1.3, -0.12],
      [0.14, 1.42, 0.14],
      [-0.12, 1.44, 0.14],
      [0.18, 1.46, -0.08],
      [-0.14, 1.48, -0.06],
      [0.02, 1.56, 0.12],
      [0.08, 1.62, -0.02],
      [-0.06, 1.64, 0.02],
      [0.22, 0.86, -0.26],
      [-0.12, 0.94, -0.32],
    ],
    []
  );

  return (
    <group position={position}>
      <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.15, 1.15]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.72} />
      </mesh>
      <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.25, 0.29, 0.08, 18]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.48} />
      </mesh>
      {/* Glossy crimson-gold ceramic kumquat planter */}
      <mesh geometry={potGeo} position={[0, 0.07, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#b31b22" roughness={0.22} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.53, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.33, 0.014, 8, 26]} />
        <meshStandardMaterial color={palette.brass} metalness={0.76} roughness={0.24} />
      </mesh>
      <mesh position={[0, 0.34, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.325, 0.018, 8, 26]} />
        <meshStandardMaterial color="#f2c44c" metalness={0.68} roughness={0.26} />
      </mesh>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.28, 0.28, 0.04, 18]} />
        <meshStandardMaterial color="#3c2a1f" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.72, 0]} castShadow>
        <cylinderGeometry args={[0.036, 0.062, 0.44, 10]} />
        <meshStandardMaterial color="#523522" roughness={0.85} />
      </mesh>
      {/* Sculpted tapered emerald kumquat foliage clusters (sized so fruits shine outside!) */}
      {[
        [0, 0.96, 0, 0.28, '#286330'],
        [0.16, 1.0, 0.12, 0.2, '#347a3a'],
        [-0.16, 1.02, 0.12, 0.2, '#2d6e35'],
        [0.15, 1.04, -0.13, 0.19, '#24592b'],
        [-0.15, 1.04, -0.12, 0.19, '#2f7337'],
        [0, 1.22, 0.03, 0.23, '#38853e'],
        [0.08, 1.38, -0.02, 0.17, '#3f9144'],
        [-0.07, 1.48, 0.02, 0.14, '#479e4a'],
        [0.0, 1.58, 0.0, 0.1, '#4ea850'],
      ].map(([x, y, z, r, col], idx) => (
        <mesh key={`fol-${idx}`} position={[x as number, y as number, z as number]} castShadow receiveShadow>
          <icosahedronGeometry args={[r as number, 1]} />
          <meshStandardMaterial color={col as string} roughness={0.62} flatShading />
        </mesh>
      ))}
      {/* 24 vibrant glossy golden-orange kumquats gleaming outside the foliage */}
      {kumquats.map(([x, y, z], idx) => (
        <mesh key={`kq-${idx}`} position={[x, y, z]} scale={[0.92, 1.12, 0.92]} castShadow>
          <sphereGeometry args={[0.058, 12, 10]} />
          <meshStandardMaterial
            color={idx % 3 === 0 ? '#ffa81c' : '#ff8212'}
            emissive="#d95b00"
            emissiveIntensity={0.2}
            roughness={0.2}
          />
        </mesh>
      ))}
      {/* Tiny crimson lucky charm hanging from kumquat tree */}
      <mesh position={[0.28, 1.02, 0.26]} rotation={[0, 0.4, 0.08]}>
        <boxGeometry args={[0.075, 0.115, 0.014]} />
        <meshStandardMaterial color="#d42026" roughness={0.38} />
      </mesh>
    </group>
  );
}

/** EXTRA DECOR: Tall Bát Tràng Blue-and-White Porcelain Floor Vase on Carved Rosewood Stand */
function CornerPorcelainFloorVase({
  position,
  palette,
}: {
  position: [number, number, number];
  palette: ThemePalette;
}) {
  const vaseGeo = useMemo(() => getCachedFloorVaseGeo(), []);
  const porcelainTex = useMemo(() => getPorcelainBlueWhiteTexture('vase'), []);
  const woodTex = useMemo(
    () => getWoodGrainTexture(palette.woodPrimary, palette.woodDark, palette.woodAccent),
    [palette.woodPrimary, palette.woodDark, palette.woodAccent]
  );
  const blossomGeo = useMemo(() => getCuppedBlossomGeometry(), []);
  const shadowTex = useMemo(() => getContactShadowTexture(), []);

  return (
    <group position={position}>
      <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.05, 1.05]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.7} />
      </mesh>
      {/* Carved rosewood square đôn stand (height 0.56) */}
      <mesh position={[0, 0.54, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.56, 0.06, 0.56]} />
        <meshStandardMaterial map={woodTex} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.16, 0]} castShadow>
        <boxGeometry args={[0.44, 0.035, 0.44]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.5} />
      </mesh>
      {[
        [-0.22, 0.27, -0.22],
        [0.22, 0.27, -0.22],
        [-0.22, 0.27, 0.22],
        [0.22, 0.27, 0.22],
      ].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} castShadow>
          <boxGeometry args={[0.065, 0.54, 0.065]} />
          <meshStandardMaterial color={palette.woodDark} roughness={0.46} />
        </mesh>
      ))}
      {/* Tall cobalt blue-and-white Lục Bình porcelain floor vase */}
      <mesh geometry={vaseGeo} position={[0, 0.57, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={porcelainTex} roughness={0.14} metalness={0.05} />
      </mesh>
      {/* Slender golden-blossom twigs rising gracefully */}
      {[
        { pos: [-0.04, 1.92, 0.02] as [number, number, number], rot: [0.1, 0, 0.24] as [number, number, number], h: 0.68 },
        { pos: [0.06, 1.96, -0.02] as [number, number, number], rot: [-0.1, 0, -0.28] as [number, number, number], h: 0.76 },
        { pos: [0.01, 2.02, 0.05] as [number, number, number], rot: [0.22, 0, 0.04] as [number, number, number], h: 0.82 },
      ].map((tw, i) => (
        <mesh key={`ctw-${i}`} position={tw.pos} rotation={tw.rot} castShadow>
          <cylinderGeometry args={[0.008, 0.014, tw.h, 6]} />
          <meshStandardMaterial color="#4e3020" roughness={0.82} />
        </mesh>
      ))}
      {[
        [-0.1, 2.15, 0.04],
        [-0.02, 2.28, 0.09],
        [0.14, 2.24, -0.04],
        [0.08, 2.12, 0.08],
        [-0.06, 2.34, 0.02],
        [0.05, 2.4, 0.06],
      ].map(([x, y, z], i) => (
        <group key={`cfl-${i}`} position={[x, y, z]} rotation={[0.3, i * 0.8, 0.2]} scale={[0.42, 0.42, 0.42]}>
          <mesh geometry={blossomGeo}>
            <meshStandardMaterial
              color={i % 2 === 0 ? palette.blossomMain : palette.blossomLight}
              roughness={0.42}
            />
          </mesh>
        </group>
      ))}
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
  // Warm cream linen cushion matching preview-v2 cozy aesthetic
  const cushionTex = useMemo(
    () => getBrocadeTexture(palette.setteeCushion, palette.brass, 'cushion'),
    [palette.setteeCushion, palette.brass]
  );
  const pillowTex = useMemo(
    () => getBrocadeTexture('#f4e5c8', palette.brass, 'cushion'),
    [palette.brass]
  );
  const shadowTex = useMemo(() => getContactShadowTexture(), []);
  const seatCushionGeo = useMemo(
    () => getRoundedSlabGeometry(1.68, 0.11, 0.74, 0.09, 0.026),
    []
  );
  const pillowGeo = useMemo(
    () => getRoundedSlabGeometry(0.56, 0.115, 0.34, 0.07, 0.03),
    []
  );

  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.006, 0.02]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.25, 1.35]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.66} />
      </mesh>

      {/* Four sturdy carved legs (height 0.42) with brass foot ferrules */}
      {[
        [-0.84, 0.21, -0.39],
        [0.84, 0.21, -0.39],
        [-0.84, 0.21, 0.39],
        [0.84, 0.21, 0.39],
      ].map(([x, y, z], idx) => (
        <group key={idx} position={[x, y, z]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.105, 0.42, 0.105]} />
            <meshStandardMaterial color={palette.woodDark} roughness={0.46} />
          </mesh>
          <mesh position={[0, -0.18, 0]}>
            <boxGeometry args={[0.116, 0.055, 0.116]} />
            <meshStandardMaterial color={palette.brass} metalness={0.74} roughness={0.26} />
          </mesh>
        </group>
      ))}

      {/* Wide wooden seat frame (top y = 0.43) */}
      <mesh position={[0, 0.385, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.86, 0.1, 0.84]} />
        <meshStandardMaterial map={woodTex} roughness={0.44} />
      </mesh>
      <mesh position={[0, 0.15, -0.39]}>
        <boxGeometry args={[1.64, 0.052, 0.055]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.5} />
      </mesh>

      {/* Plush warm cream seat cushion (center y = 0.465, h = 0.11 -> top EXACT y = 0.52) */}
      <mesh
        geometry={seatCushionGeo}
        position={[0, 0.465, 0.02]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial map={cushionTex} roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.47, 0.395]}>
        <boxGeometry args={[1.58, 0.024, 0.018]} />
        <meshStandardMaterial color={palette.brass} metalness={0.62} roughness={0.32} />
      </mesh>

      {/* Tall carved wooden backrest with vertical balusters */}
      <mesh position={[0, 1.04, -0.41]} castShadow>
        <boxGeometry args={[1.94, 0.1, 0.115]} />
        <meshStandardMaterial map={woodTex} roughness={0.42} />
      </mesh>
      <mesh position={[0, 0.5, -0.41]} castShadow>
        <boxGeometry args={[1.82, 0.07, 0.082]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.48} />
      </mesh>
      {[-0.84, -0.56, -0.28, 0, 0.28, 0.56, 0.84].map((bx, i) => (
        <mesh key={`bal-${i}`} position={[bx, 0.77, -0.41]} castShadow>
          <boxGeometry args={[i === 0 || i === 6 ? 0.095 : 0.06, 0.52, 0.06]} />
          <meshStandardMaterial map={woodTex} roughness={0.46} />
        </mesh>
      ))}
      <mesh position={[0, 0.77, -0.41]} castShadow>
        <boxGeometry args={[1.22, 0.38, 0.04]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.5} />
      </mesh>

      {/* Two plush warm cream embroidered lumbar pillows */}
      {[-0.45, 0.45].map((px, i) => (
        <group key={i} position={[px, 0.69, -0.3]} rotation={[Math.PI / 2 - 0.12, 0, 0]}>
          <mesh geometry={pillowGeo} castShadow>
            <meshStandardMaterial map={pillowTex} roughness={0.78} />
          </mesh>
          <mesh position={[0, 0.06, 0]}>
            <sphereGeometry args={[0.024, 10, 8]} />
            <meshStandardMaterial color={palette.brass} metalness={0.58} roughness={0.32} />
          </mesh>
        </group>
      ))}

      {/* Carved armrests with scrolled cylindrical tips & spindles */}
      {[-0.88, 0.88].map((ax, i) => (
        <group key={`arm-${i}`} position={[ax, 0, 0]}>
          <mesh position={[0, 0.67, 0.02]} castShadow>
            <boxGeometry args={[0.098, 0.082, 0.86]} />
            <meshStandardMaterial map={woodTex} roughness={0.44} />
          </mesh>
          <mesh position={[0, 0.67, 0.44]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.052, 0.052, 0.106, 14]} />
            <meshStandardMaterial color={palette.woodDark} roughness={0.44} />
          </mesh>
          {[-0.18, 0.12, 0.38].map((sz, sIdx) => (
            <mesh key={`sp-${sIdx}`} position={[0, 0.53, sz]} castShadow>
              <cylinderGeometry args={[0.028, 0.032, 0.23, 10]} />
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
      <mesh geometry={stoolGeo} castShadow receiveShadow>
        <meshStandardMaterial map={woodTex} roughness={0.46} />
      </mesh>
      {/* Cushion top EXACT y = 0.42 */}
      <mesh position={[0, 0.375, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.275, 0.29, 0.09, 24]} />
        <meshStandardMaterial map={cushionTex} roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.35, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.285, 0.014, 8, 26]} />
        <meshStandardMaterial color={palette.brass} metalness={0.7} roughness={0.28} />
      </mesh>
    </group>
  );
}
function TeaSteamWisps() {
  const groupRef = useRef<THREE.Group>(null);
  const wispOffsets = useMemo(
    () => [
      { x: -0.06, z: -0.26, phase: 0.0 },
      { x: 0.06, z: -0.34, phase: 1.8 },
      { x: 0.01, z: -0.24, phase: 3.4 },
    ],
    []
  );

  useFrame(({ clock }) => {
    const group = groupRef.current;
    if (!group) return;
    const t = clock.elapsedTime;
    group.children.forEach((child, idx) => {
      const spec = wispOffsets[idx];
      if (!spec) return;
      const cycle = ((t * 0.48 + spec.phase) % 2.4) / 2.4;
      child.position.set(
        spec.x + Math.sin(t * 1.4 + spec.phase) * 0.055,
        0.1 + cycle * 0.9,
        spec.z + Math.cos(t * 1.1 + spec.phase) * 0.04
      );
      const scale = 0.42 + Math.sin(cycle * Math.PI) * 0.8;
      child.scale.setScalar(scale);
    });
  });

  return (
    <group ref={groupRef} position={[TABLE_CENTER[0], 0.82, TABLE_CENTER[1]]}>
      {wispOffsets.map((_, idx) => (
        <mesh key={idx}>
          <sphereGeometry args={[0.058, 8, 8]} />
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
    [-3.38, 4.02, -3.72],
    [-2.42, 4.02, -3.72],
    [-1.44, 4.02, -3.72],
    [-0.48, 4.02, -3.72],
  ];

  useFrame(({ clock }) => {
    const g = groupRef.current;
    if (!g) return;
    const t = clock.elapsedTime;
    g.children.forEach((child, i) => {
      child.rotation.z = Math.sin(t * 1.3 + i * 1.4) * 0.045;
    });
  });

  return (
    <group ref={groupRef}>
      {positions.map(([x, y, z], idx) => (
        <group key={idx} position={[x, y, z]} scale={[0.92, 0.92, 0.92]}>
          <mesh position={[0, 0.24, 0]}>
            <cylinderGeometry args={[0.011, 0.011, 0.48, 6]} />
            <meshStandardMaterial color={palette.brass} metalness={0.72} roughness={0.26} />
          </mesh>
          <mesh geometry={lanternGeo} position={[0, -0.05, 0]} castShadow>
            <meshStandardMaterial
              map={silkTex}
              emissive="#c41910"
              emissiveIntensity={0.52}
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
    for (let i = 0; i < 40; i += 1) {
      list.push({
        x: -3.9 + rand() * 7.8,
        y: 0.4 + rand() * 4.3,
        z: -3.8 + rand() * 7.6,
        speed: 0.26 + rand() * 0.3,
        driftPhase: rand() * Math.PI * 2,
        scale: 0.65 + rand() * 0.45,
      });
    }
    return list;
  }, []);

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = clock.elapsedTime;

    for (let i = 0; i < petals.length; i += 1) {
      const p = petals[i];
      const y = (((p.y - t * p.speed) % 4.5) + 4.5) % 4.5 + 0.15;
      const x = p.x + Math.sin(t * 0.9 + p.driftPhase) * 0.35;
      const z = p.z + Math.cos(t * 0.75 + p.driftPhase) * 0.28;
      dummy.position.set(x, y, z);
      dummy.rotation.set(t * 1.1 + p.driftPhase, t * 0.8, p.driftPhase);
      dummy.scale.set(p.scale, p.scale * 0.3, p.scale * 0.62);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, petals.length]}>
      <sphereGeometry args={[0.058, 6, 5]} />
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
      { origin: [-4.42, 2.75, -1.2], color: '#ffcf5c', phase: 0.0 },
      { origin: [-4.44, 2.95, -0.45], color: '#ff7086', phase: 1.35 },
      { origin: [-4.4, 2.35, -0.68], color: '#ff9f4a', phase: 2.6 },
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
        Math.sin(phi) * Math.cos(theta) * 0.25,
        Math.cos(phi),
        Math.sin(phi) * Math.sin(theta),
      ]);
    }
    return dirs;
  }, []);

  const meshRefs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    bursts.forEach((burst, bIdx) => {
      const mesh = meshRefs.current[bIdx];
      if (!mesh) return;
      const cycle = ((t * 0.52 + burst.phase) % 2.1) / 2.1;
      const radius = 0.04 + Math.pow(cycle, 0.58) * 0.44;
      const fadeScale = Math.max(0.01, (1 - cycle) * 1.12);

      directions.forEach((dir, dIdx) => {
        dummy.position.set(
          burst.origin[0] + dir[0] * radius,
          burst.origin[1] + dir[1] * radius - cycle * cycle * 0.2,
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
          <sphereGeometry args={[0.048, 6, 6]} />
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

  const wallHeight = 4.55;
  const wallThick = 0.36;

  return (
    <group>
      {/* Cutaway architectural diorama floor slab with warm cream/wood layered plinth */}
      <mesh position={[0, -0.14, 0]} receiveShadow castShadow>
        <boxGeometry args={[8.58, 0.28, 8.58]} />
        <meshStandardMaterial color={palette.slabEdge} roughness={0.68} />
      </mesh>
      <mesh position={[0, -0.34, 0]} receiveShadow>
        <boxGeometry args={[8.76, 0.16, 8.76]} />
        <meshStandardMaterial map={darkWoodTex} roughness={0.62} />
      </mesh>

      {/* Patterned Vietnamese cement tile floor (gạch bông) at exact y = 0 */}
      <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[8.2, 8.2]} />
        <meshStandardMaterial map={tileTexture} roughness={0.58} metalness={0.04} />
      </mesh>

      {/* Cozy Level 1+ (Stage 4): Generous crimson-and-gold woven Tết carpet framing family huddle */}
      {buildStage >= 4 && cozyLevel >= 1 && (
        <mesh
          position={[0.02, 0.007, 0.32]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[5.35, 4.18]} />
          <meshStandardMaterial map={carpetTexture} roughness={0.88} />
        </mesh>
      )}

      {/* === RIGHT-BACK WALL (z = -4.1) WITH WARM CREAM ARCHITECTURAL CUTAWAY SHELL === */}
      <mesh position={[0, wallHeight / 2, -4.1 - wallThick / 2]} receiveShadow castShadow>
        <boxGeometry args={[8.58, wallHeight, wallThick]} />
        <meshStandardMaterial color={palette.wallMain} roughness={0.84} />
      </mesh>
      <mesh position={[0, wallHeight + 0.09, -4.1 - wallThick / 2]}>
        <boxGeometry args={[8.94, 0.18, wallThick + 0.04]} />
        <meshStandardMaterial color={palette.shellCream} roughness={0.72} />
      </mesh>
      <mesh position={[4.38, wallHeight / 2 + 0.09, -4.1 - wallThick / 2]}>
        <boxGeometry args={[0.18, wallHeight + 0.18, wallThick + 0.04]} />
        <meshStandardMaterial color={palette.shellCream} roughness={0.72} />
      </mesh>
      <mesh position={[0, wallHeight - 0.12, -4.02]} castShadow>
        <boxGeometry args={[8.28, 0.24, 0.2]} />
        <meshStandardMaterial map={woodTex} roughness={0.44} />
      </mesh>
      <mesh position={[0, wallHeight - 0.28, -4.05]}>
        <boxGeometry args={[8.22, 0.08, 0.12]} />
        <meshStandardMaterial map={darkWoodTex} roughness={0.46} />
      </mesh>

      <mesh position={[0, 0.56, -4.06]} receiveShadow>
        <boxGeometry args={[8.2, 1.12, 0.08]} />
        <meshStandardMaterial map={woodTex} roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.14, -4.04]}>
        <boxGeometry args={[8.24, 0.09, 0.12]} />
        <meshStandardMaterial map={darkWoodTex} roughness={0.44} />
      </mesh>

      {/* Multi-tiered carved rosewood wall paneling behind tủ chè (exact preview-v2!) */}
      <mesh position={[2.02, 2.75, -4.04]} receiveShadow>
        <boxGeometry args={[4.12, 3.22, 0.06]} />
        <meshStandardMaterial map={darkWoodTex} roughness={0.5} />
      </mesh>
      {[-1.32, 0, 1.32].map((dx, i) => (
        <group key={`panel-frame-${i}`} position={[2.02 + dx, 2.38, -4.0]}>
          <mesh>
            <boxGeometry args={[1.14, 2.15, 0.036]} />
            <meshStandardMaterial map={woodTex} roughness={0.46} />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[0.94, 1.9, 0.02]} />
            <meshStandardMaterial map={darkWoodTex} roughness={0.5} />
          </mesh>
        </group>
      ))}
      {[-1.32, 0, 1.32].map((dx, i) => (
        <group key={`transom-${i}`} position={[2.02 + dx, 3.82, -4.0]}>
          <mesh>
            <boxGeometry args={[1.14, 0.52, 0.036]} />
            <meshStandardMaterial map={woodTex} roughness={0.46} />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[0.94, 0.36, 0.02]} />
            <meshStandardMaterial map={darkWoodTex} roughness={0.5} />
          </mesh>
        </group>
      ))}
      <mesh position={[2.02, 1.24, -3.99]}>
        <boxGeometry args={[4.02, 0.055, 0.04]} />
        <meshStandardMaterial color={palette.brass} roughness={0.28} metalness={0.68} />
      </mesh>
      <mesh position={[2.02, 3.52, -3.99]}>
        <boxGeometry args={[4.02, 0.05, 0.045]} />
        <meshStandardMaterial map={woodTex} roughness={0.44} />
      </mesh>

      {/* === LEFT-BACK WALL (x = -4.1) WITH TALL LATTICED WINDOW === */}
      <mesh position={[-4.1 - wallThick / 2, wallHeight / 2, -3.14]} receiveShadow castShadow>
        <boxGeometry args={[wallThick, wallHeight, 2.64]} />
        <meshStandardMaterial color={palette.wallMain} roughness={0.84} />
      </mesh>
      <mesh position={[-4.1 - wallThick / 2, wallHeight / 2, 2.28]} receiveShadow castShadow>
        <boxGeometry args={[wallThick, wallHeight, 4.04]} />
        <meshStandardMaterial color={palette.wallMain} roughness={0.84} />
      </mesh>
      <mesh position={[-4.1 - wallThick / 2, 0.72, -0.78]} receiveShadow castShadow>
        <boxGeometry args={[wallThick, 1.44, 2.08]} />
        <meshStandardMaterial color={palette.wallMain} roughness={0.84} />
      </mesh>
      <mesh position={[-4.1 - wallThick / 2, 4.095, -0.78]} receiveShadow castShadow>
        <boxGeometry args={[wallThick, 0.91, 2.08]} />
        <meshStandardMaterial color={palette.wallMain} roughness={0.84} />
      </mesh>
      <mesh position={[-4.1 - wallThick / 2, wallHeight + 0.09, 0]}>
        <boxGeometry args={[wallThick + 0.04, 0.18, 8.94]} />
        <meshStandardMaterial color={palette.shellCream} roughness={0.72} />
      </mesh>
      <mesh position={[-4.1 - wallThick / 2, wallHeight / 2 + 0.09, 4.38]}>
        <boxGeometry args={[wallThick + 0.04, wallHeight + 0.18, 0.18]} />
        <meshStandardMaterial color={palette.shellCream} roughness={0.72} />
      </mesh>
      <mesh position={[-4.02, wallHeight - 0.12, 0]} castShadow>
        <boxGeometry args={[0.2, 0.24, 8.28]} />
        <meshStandardMaterial map={woodTex} roughness={0.44} />
      </mesh>
      <mesh position={[-4.05, wallHeight - 0.28, 0]}>
        <boxGeometry args={[0.12, 0.08, 8.22]} />
        <meshStandardMaterial map={darkWoodTex} roughness={0.46} />
      </mesh>
      <mesh position={[-4.06, 0.56, 0]} receiveShadow>
        <boxGeometry args={[0.08, 1.12, 8.2]} />
        <meshStandardMaterial map={woodTex} roughness={0.5} />
      </mesh>
      <mesh position={[-4.04, 1.14, 0]}>
        <boxGeometry args={[0.12, 0.09, 8.24]} />
        <meshStandardMaterial map={darkWoodTex} roughness={0.44} />
      </mesh>

      {/* === STAGE 2: TALL TRADITIONAL LATTICED WINDOW WITH SILL DECOR === */}
      {buildStage >= 2 && (
        <group position={[-4.12, 2.54, -0.78]}>
          <mesh position={[0, 1.11, 0]} castShadow>
            <boxGeometry args={[0.44, 0.12, 2.18]} />
            <meshStandardMaterial map={darkWoodTex} roughness={0.46} />
          </mesh>
          <mesh position={[0.04, -1.11, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.56, 0.13, 2.26]} />
            <meshStandardMaterial map={darkWoodTex} roughness={0.44} />
          </mesh>
          <mesh position={[0, 0, -1.06]} castShadow>
            <boxGeometry args={[0.44, 2.18, 0.12]} />
            <meshStandardMaterial map={darkWoodTex} roughness={0.46} />
          </mesh>
          <mesh position={[0, 0, 1.06]} castShadow>
            <boxGeometry args={[0.44, 2.18, 0.12]} />
            <meshStandardMaterial map={darkWoodTex} roughness={0.46} />
          </mesh>

          <mesh position={[-0.08, 0, 0]}>
            <boxGeometry args={[0.075, 2.1, 0.075]} />
            <meshStandardMaterial map={woodTex} roughness={0.48} />
          </mesh>
          {[-0.5, 0.5].map((zOff, i) => (
            <group key={`pane-${i}`} position={[-0.08, 0, zOff]}>
              <mesh>
                <boxGeometry args={[0.045, 2.08, 0.045]} />
                <meshStandardMaterial map={woodTex} roughness={0.5} />
              </mesh>
              {[-0.52, 0, 0.52].map((yOff, j) => (
                <mesh key={`h-${j}`} position={[0, yOff, 0]}>
                  <boxGeometry args={[0.045, 0.045, 0.96]} />
                  <meshStandardMaterial map={woodTex} roughness={0.5} />
                </mesh>
              ))}
              <mesh rotation={[Math.PI / 4, 0, 0]}>
                <boxGeometry args={[0.04, 0.36, 0.36]} />
                <meshStandardMaterial map={woodTex} roughness={0.5} wireframe />
              </mesh>
            </group>
          ))}

          {/* EXTRA DECOR: Mini glowing amber candle lantern & porcelain bud vase on deep window sill */}
          <group position={[0.17, -1.03, 0.58]}>
            <mesh position={[0, 0.075, 0]} castShadow>
              <cylinderGeometry args={[0.055, 0.06, 0.14, 12]} />
              <meshStandardMaterial
                color="#fff1c4"
                emissive="#ffb84d"
                emissiveIntensity={1.15}
                roughness={0.5}
              />
            </mesh>
            <mesh position={[0, 0.15, 0]}>
              <cylinderGeometry args={[0.062, 0.062, 0.018, 12]} />
              <meshStandardMaterial color={palette.woodDark} roughness={0.45} />
            </mesh>
          </group>
          <group position={[0.17, -1.03, -0.58]}>
            <mesh position={[0, 0.08, 0]} castShadow>
              <sphereGeometry args={[0.062, 12, 10]} />
              <meshStandardMaterial color="#f6f2e8" roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.16, 0]}>
              <cylinderGeometry args={[0.025, 0.032, 0.09, 10]} />
              <meshStandardMaterial color="#1f4c8f" roughness={0.22} />
            </mesh>
          </group>

          {/* Tight shadow-box starry twilight sky with fireworks recessed cleanly behind window */}
          <mesh position={[-0.36, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[2.08, 2.18]} />
            <meshBasicMaterial map={skyTexture} />
          </mesh>
          <mesh position={[-0.2, 1.09, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.38, 2.12]} />
            <meshBasicMaterial color={palette.skyTop} />
          </mesh>
          <mesh position={[-0.2, -1.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.38, 2.12]} />
            <meshBasicMaterial color={palette.skyBottom} />
          </mesh>
          <mesh position={[-0.2, 0, -1.04]} rotation={[0, 0, 0]}>
            <planeGeometry args={[0.38, 2.18]} />
            <meshBasicMaterial color={palette.skyTop} />
          </mesh>
          <mesh position={[-0.2, 0, 1.04]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.38, 2.18]} />
            <meshBasicMaterial color={palette.skyTop} />
          </mesh>
        </group>
      )}
      {buildStage >= 4 && cozyLevel === 3 && <WindowFireworks />}

      {/* Structural dark rosewood interior pillars + carved corner cap brackets */}
      <mesh position={[-4.0, wallHeight / 2, -4.0]} castShadow receiveShadow>
        <boxGeometry args={[0.34, wallHeight, 0.34]} />
        <meshStandardMaterial map={darkWoodTex} roughness={0.44} />
      </mesh>
      <mesh position={[4.08, wallHeight / 2, -4.0]} castShadow receiveShadow>
        <boxGeometry args={[0.3, wallHeight, 0.34]} />
        <meshStandardMaterial map={darkWoodTex} roughness={0.44} />
      </mesh>
      <mesh position={[-4.0, wallHeight / 2, 4.08]} castShadow receiveShadow>
        <boxGeometry args={[0.34, wallHeight, 0.3]} />
        <meshStandardMaterial map={darkWoodTex} roughness={0.44} />
      </mesh>
      {[
        [-3.98, wallHeight - 0.16, -3.98],
        [4.06, wallHeight - 0.16, -3.98],
        [-3.98, wallHeight - 0.16, 4.06],
      ].map(([cx, cy, cz], i) => (
        <mesh key={`cap-${i}`} position={[cx, cy, cz]}>
          <boxGeometry args={[0.42, 0.28, 0.42]} />
          <meshStandardMaterial map={woodTex} roughness={0.42} />
        </mesh>
      ))}

      {/* === STAGE 2: CARVED VIETNAMESE ROSEWOOD TEA TABLE (top exact y = 0.72) === */}
      {buildStage >= 2 && (
        <>
          <group position={[TABLE_CENTER[0], 0, TABLE_CENTER[1]]}>
            <mesh position={[0, 0.011, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[3.0, 1.98]} />
              <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.72} />
            </mesh>

            {/* Polished beveled tabletop slab (center y = 0.675, h = 0.09 -> top EXACT y = 0.72) */}
            <mesh position={[0, 0.675, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.46, 0.09, 1.42]} />
              <meshStandardMaterial map={woodTex} roughness={0.32} metalness={0.05} />
            </mesh>
            <mesh position={[0, 0.721, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[2.18, 1.18]} />
              <meshStandardMaterial map={woodTex} color="#e5c7a8" roughness={0.36} />
            </mesh>
            <mesh position={[0, 0.56, 0]} castShadow>
              <boxGeometry args={[2.22, 0.14, 1.22]} />
              <meshStandardMaterial map={darkWoodTex} roughness={0.46} />
            </mesh>
            <mesh position={[0, 0.51, 0.615]}>
              <boxGeometry args={[1.88, 0.024, 0.016]} />
              <meshStandardMaterial color={palette.brass} metalness={0.72} roughness={0.26} />
            </mesh>
            <mesh position={[0, 0.51, -0.615]}>
              <boxGeometry args={[1.88, 0.024, 0.016]} />
              <meshStandardMaterial color={palette.brass} metalness={0.72} roughness={0.26} />
            </mesh>
            <mesh position={[0, 0.185, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.98, 0.05, 0.98]} />
              <meshStandardMaterial map={darkWoodTex} roughness={0.54} />
            </mesh>

            {/* EXTRA DECOR ON LOWER TEA TABLE SHELF: Lacquer tea caddy + folded red brocade cloth */}
            <group position={[-0.45, 0.21, 0.05]}>
              <mesh position={[0, 0.075, 0]} castShadow>
                <cylinderGeometry args={[0.09, 0.095, 0.15, 14]} />
                <meshStandardMaterial color="#a61920" roughness={0.28} metalness={0.08} />
              </mesh>
              <mesh position={[0, 0.155, 0]}>
                <cylinderGeometry args={[0.095, 0.095, 0.024, 14]} />
                <meshStandardMaterial color={palette.brass} metalness={0.75} roughness={0.24} />
              </mesh>
            </group>
            <mesh position={[0.38, 0.228, -0.02]} rotation={[0, 0.15, 0]} castShadow>
              <boxGeometry args={[0.42, 0.036, 0.28]} />
              <meshStandardMaterial color="#9e1c22" roughness={0.78} />
            </mesh>
            <mesh position={[0.38, 0.248, -0.02]} rotation={[0, 0.15, 0]}>
              <boxGeometry args={[0.36, 0.008, 0.06]} />
              <meshStandardMaterial color={palette.brass} metalness={0.62} roughness={0.3} />
            </mesh>

            {[
              [-1.06, 0.315, -0.54],
              [1.06, 0.315, -0.54],
              [-1.06, 0.315, 0.54],
              [1.06, 0.315, 0.54],
            ].map(([x, y, z], idx) => (
              <group key={idx} position={[x, y, z]}>
                <mesh castShadow receiveShadow>
                  <cylinderGeometry args={[0.082, 0.062, 0.63, 12]} />
                  <meshStandardMaterial map={darkWoodTex} roughness={0.44} />
                </mesh>
                <mesh position={[0, -0.275, 0]}>
                  <cylinderGeometry args={[0.066, 0.074, 0.08, 12]} />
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

          {/* === TALLER WIDE CARVED TỦ CHÈ SIDEBOARD (top exact y = 1.20) === */}
          <group position={[2.02, 0, -3.42]}>
            <mesh position={[0, 0.005, 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[4.45, 1.65]} />
              <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.7} />
            </mesh>
            <mesh position={[0, 0.62, 0]} castShadow receiveShadow>
              <boxGeometry args={[3.82, 0.98, 1.14]} />
              <meshStandardMaterial map={woodTex} roughness={0.44} />
            </mesh>
            <mesh position={[0, 1.155, 0]} castShadow receiveShadow>
              <boxGeometry args={[3.98, 0.09, 1.24]} />
              <meshStandardMaterial map={darkWoodTex} roughness={0.3} metalness={0.06} />
            </mesh>
            {[-1.38, -0.46, 0.46, 1.38].map((dx, idx) => (
              <group key={idx} position={[dx, 0.62, 0.58]}>
                <mesh receiveShadow>
                  <boxGeometry args={[0.82, 0.78, 0.044]} />
                  <meshStandardMaterial map={woodTex} roughness={0.46} />
                </mesh>
                <mesh position={[0, 0, 0.025]}>
                  <boxGeometry args={[0.64, 0.6, 0.02]} />
                  <meshStandardMaterial map={darkWoodTex} roughness={0.48} />
                </mesh>
                <mesh
                  position={[idx % 2 === 0 ? 0.25 : -0.25, 0, 0.042]}
                  rotation={[Math.PI / 2, 0, 0]}
                >
                  <cylinderGeometry args={[0.05, 0.05, 0.022, 18]} />
                  <meshStandardMaterial color={palette.brass} metalness={0.82} roughness={0.22} />
                </mesh>
                <mesh position={[idx % 2 === 0 ? 0.25 : -0.25, -0.026, 0.054]}>
                  <torusGeometry args={[0.028, 0.006, 8, 14]} />
                  <meshStandardMaterial color={palette.brass} metalness={0.85} roughness={0.2} />
                </mesh>
              </group>
            ))}

            <group position={[1.12, 0.46, 0.64]} rotation={[0, 0, 0.04]}>
              <mesh position={[0, 0.075, 0]}>
                <cylinderGeometry args={[0.004, 0.004, 0.09, 6]} />
                <meshStandardMaterial color="#f0c04a" metalness={0.7} />
              </mesh>
              <mesh position={[0, -0.02, 0]} castShadow>
                <boxGeometry args={[0.095, 0.155, 0.014]} />
                <meshStandardMaterial map={cabinetTagTex} roughness={0.4} />
              </mesh>
              <mesh position={[0, -0.13, 0]}>
                <cylinderGeometry args={[0.008, 0.018, 0.065, 8]} />
                <meshStandardMaterial color="#e6a628" roughness={0.5} />
              </mesh>
            </group>

            {[
              [-1.76, 0.065, -0.44],
              [1.76, 0.065, -0.44],
              [-1.76, 0.065, 0.44],
              [1.76, 0.065, 0.44],
            ].map(([x, y, z], idx) => (
              <mesh key={idx} position={[x, y, z]} castShadow>
                <cylinderGeometry args={[0.115, 0.095, 0.13, 14]} />
                <meshStandardMaterial map={darkWoodTex} roughness={0.48} />
              </mesh>
            ))}
          </group>
        </>
      )}

      {/* Cozy Level 1+ (Stage 4): Stately glowing ceramic tabletop lamp */}
      {buildStage >= 4 && cozyLevel >= 1 && (
        <group position={[3.7, 1.2, -3.38]}>
          <mesh position={[0, 0.024, 0]} castShadow>
            <cylinderGeometry args={[0.145, 0.17, 0.048, 20]} />
            <meshStandardMaterial color={palette.woodDark} roughness={0.44} />
          </mesh>
          <mesh geometry={lampGeos.base} position={[0, 0.045, 0]} castShadow>
            <meshStandardMaterial color="#f8f0dc" roughness={0.2} metalness={0.05} />
          </mesh>
          <mesh position={[0, 0.43, 0]}>
            <cylinderGeometry args={[0.022, 0.026, 0.12, 12]} />
            <meshStandardMaterial color={palette.brass} metalness={0.82} roughness={0.22} />
          </mesh>
          <mesh geometry={lampGeos.shade} position={[0, 0.46, 0]} castShadow>
            <meshStandardMaterial
              color="#fff6dd"
              emissive="#ffca6b"
              emissiveIntensity={1.45}
              roughness={0.72}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[0, 0.86, 0]}>
            <sphereGeometry args={[0.03, 12, 10]} />
            <meshStandardMaterial color={palette.brass} metalness={0.84} roughness={0.2} />
          </mesh>
          <pointLight
            position={[0, 0.6, 0.26]}
            intensity={cozyLevel >= 3 ? 3.0 : 2.1}
            distance={7.5}
            decay={2}
            color="#ffd380"
          />
        </group>
      )}

      {/* === STAGE 3: LACY ĐÀO / MAI TREE + EXTRA CORNER TẾT DECORATIONS === */}
      {buildStage >= 3 && (
        <>
          <FestiveTree palette={palette} cozyLevel={cozyLevel} />
          <GoldenKumquatTree position={[3.35, 0, -0.88]} palette={palette} />
          <CornerPorcelainFloorVase position={[-3.32, 0, -3.32]} palette={palette} />
        </>
      )}

      {buildStage >= 4 && cozyLevel >= 2 && <CorniceLanterns palette={palette} />}
      {buildStage >= 4 && cozyLevel === 3 && <FallingBlossomPetals palette={palette} />}
    </group>
  );
}

const warmedThemes = new Set<HouseTheme>();

export function isRoomThemeWarmed(theme: HouseTheme): boolean {
  return warmedThemes.has(theme);
}

/**
 * Returns small (<4ms each) idempotent micro-tasks that pre-build and cache
 * procedural 2D Canvas textures and sculpted Lathe/Extrude geometries for a room theme.
 * Execute across idle slices so mobile main-thread INP stays < 16ms.
 */
export function getRoomThemeWarmupTasks(theme: HouseTheme): Array<() => void> {
  if (typeof document === 'undefined' || warmedThemes.has(theme)) {
    return [];
  }
  const palette = THEME_PALETTES[theme];
  return [
    () => {
      getContactShadowTexture();
    },
    () => {
      getCachedTileTexture(theme, palette);
    },
    () => {
      getCachedCarpetTexture(theme, palette);
    },
    () => {
      getCachedSkyTexture(theme, palette);
    },
    () => {
      getWoodGrainTexture(palette.woodPrimary, palette.woodDark, palette.woodAccent);
      getWoodGrainTexture(palette.woodDark, '#24120a', palette.woodPrimary);
    },
    () => {
      getBrocadeTexture(palette.cushionColor, palette.brass, 'cushion');
      getLanternSilkTexture(palette.lanternColor, '#f7ca59');
      getPorcelainBlueWhiteTexture('vase');
    },
    () => {
      getCalligraphyTexture({
        bgColor: '#c41820',
        textColor: '#ffe484',
        text: 'Xuân',
        borderColor: '#ebb947',
        width: 96,
        height: 160,
        fontSize: 34,
      });
      getCuppedBlossomGeometry();
      getLeafGeometry();
    },
    () => {
      getCachedPlanterPotGeo();
      getCachedFloorVaseGeo();
      getCachedKumquatPotGeo();
      getCachedStoolBodyGeo();
      getCachedLampGeos();
      getCachedCorniceLanternGeo();
    },
    () => {
      getCachedTreeBranches();
      warmedThemes.add(theme);
    },
  ];
}

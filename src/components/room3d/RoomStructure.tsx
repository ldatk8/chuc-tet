'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ROOM_SLOTS } from '@/lib/room-slots';
import type { CozyLevel, HouseTheme } from '@/types/house';

interface RoomStructureProps {
  theme: HouseTheme;
  cozyLevel: CozyLevel;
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
    woodPrimary: '#5a3622',
    woodDark: '#3d2214',
    woodAccent: '#74482f',
    tileBg: '#ede0c8',
    tilePrimary: '#8c3b2f',
    tileSecondary: '#c79e65',
    tileAccent: '#465d58',
    blossomMain: '#f48fa8',
    blossomLight: '#ffd1de',
    blossomDeep: '#d9537a',
    blossomCenter: '#f4b942',
    carpetMain: '#8e1f23',
    carpetBorder: '#d9a441',
    cushionColor: '#9c2626',
    slabEdge: '#4a3122',
    lanternColor: '#d12c2c',
    panelBack: '#4c2c1b',
    brass: '#cfa247',
    skyTop: '#161b3a',
    skyBottom: '#352b54',
  },
  nam: {
    wallMain: '#f6ebd5',
    wallUpper: '#fcf4e3',
    woodPrimary: '#8d5b32',
    woodDark: '#643d1f',
    woodAccent: '#ab7446',
    tileBg: '#f3e8d2',
    tilePrimary: '#b57b3c',
    tileSecondary: '#477269',
    tileAccent: '#c45a3b',
    blossomMain: '#f7c52b',
    blossomLight: '#ffea80',
    blossomDeep: '#e09a12',
    blossomCenter: '#d45a1e',
    carpetMain: '#9e2a23',
    carpetBorder: '#e8b948',
    cushionColor: '#b33827',
    slabEdge: '#6c4729',
    lanternColor: '#e0392d',
    panelBack: '#6f4523',
    brass: '#e2b54d',
    skyTop: '#1a2342',
    skyBottom: '#433863',
  },
  xua: {
    wallMain: '#e8d4ad',
    wallUpper: '#efe0be',
    woodPrimary: '#47251b',
    woodDark: '#2e1610',
    woodAccent: '#633728',
    tileBg: '#e2cfa9',
    tilePrimary: '#7d2f24',
    tileSecondary: '#9c7d41',
    tileAccent: '#3d4f49',
    blossomMain: '#e56f8c',
    blossomLight: '#f8b9c8',
    blossomDeep: '#bc395b',
    blossomCenter: '#f0b23a',
    carpetMain: '#78191d',
    carpetBorder: '#c9973b',
    cushionColor: '#841e22',
    slabEdge: '#391f17',
    lanternColor: '#b81f22',
    panelBack: '#391c14',
    brass: '#c4933f',
    skyTop: '#131630',
    skyBottom: '#2d2347',
  },
};

const TREE_CENTER: readonly [number, number, number] = [-2.95, 0, -2.85];
const TABLE_CENTER: readonly [number, number] = [0.65, 0.65];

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
  const size = 512;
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

      // Subtle warm border
      ctx.strokeStyle = 'rgba(72, 50, 34, 0.22)';
      ctx.lineWidth = 3;
      ctx.strokeRect(ox + 1.5, oy + 1.5, tileSize - 3, tileSize - 3);

      // Inner framing square rotated
      ctx.strokeStyle = palette.tileSecondary;
      ctx.lineWidth = 4;
      ctx.strokeRect(ox + 14, oy + 14, tileSize - 28, tileSize - 28);

      // Corner quarter petals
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

      // Central lotus diamond
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = palette.tileSecondary;
      ctx.fillRect(-r * 0.56, -r * 0.56, r * 1.12, r * 1.12);
      ctx.fillStyle = palette.tileBg;
      ctx.fillRect(-r * 0.4, -r * 0.4, r * 0.8, r * 0.8);
      ctx.restore();

      // 8-petal rosette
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

      // Rosette heart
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
  texture.repeat.set(5, 5);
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

    // Outer border
    ctx.strokeStyle = palette.carpetBorder;
    ctx.lineWidth = 14;
    ctx.strokeRect(16, 16, w - 32, h - 32);

    ctx.lineWidth = 4;
    ctx.strokeStyle = '#f6d88b';
    ctx.strokeRect(32, 32, w - 64, h - 64);

    // Decorative corner squares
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

    // Center golden medallion
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.fillStyle = 'rgba(217, 164, 65, 0.25)';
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
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createCeramicPotTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#f5f1e8';
    ctx.fillRect(0, 0, w, h);

    // Top & bottom cobalt decorative bands
    ctx.fillStyle = '#1f447a';
    ctx.fillRect(0, 10, w, 16);
    ctx.fillRect(0, 34, w, 6);
    ctx.fillRect(0, h - 24, w, 14);
    ctx.fillRect(0, h - 36, w, 5);

    // Repeating lotus blossoms and vines around middle
    ctx.strokeStyle = '#25508f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const y = h * 0.52 + Math.sin((x / w) * Math.PI * 8) * 28;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    for (let i = 0; i < 6; i += 1) {
      const cx = (i + 0.5) * (w / 6);
      const cy = h * 0.52 + (i % 2 === 0 ? -10 : 12);
      ctx.save();
      ctx.translate(cx, cy);
      for (let p = 0; p < 6; p += 1) {
        ctx.save();
        ctx.rotate((p * Math.PI) / 3);
        ctx.fillStyle = '#224a85';
        ctx.beginPath();
        ctx.ellipse(16, 0, 11, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#f5f1e8';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Key-fret rim dots
    ctx.fillStyle = '#2a5a9e';
    for (let x = 8; x < w; x += 24) {
      ctx.fillRect(x, 28, 10, 4);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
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
    grad.addColorStop(1, palette.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Stars (deterministic)
    const rand = mulberry32(2027);
    for (let i = 0; i < 42; i += 1) {
      const sx = rand() * w;
      const sy = rand() * h * 0.78;
      const sr = 0.7 + rand() * 1.5;
      ctx.fillStyle = `rgba(255, 244, 212, ${0.45 + rand() * 0.5})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm crescent moon
    ctx.save();
    ctx.fillStyle = '#ffebb5';
    ctx.beginPath();
    ctx.arc(185, 68, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = palette.skyTop;
    ctx.beginPath();
    ctx.arc(193, 62, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

interface BranchSpec {
  geometry: THREE.TubeGeometry;
}

interface BlossomPoint {
  position: [number, number, number];
  scale: number;
  rot: [number, number, number];
  colorVariant: 0 | 1 | 2;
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
  const fairyRef = useRef<THREE.InstancedMesh>(null);
  const fairyLightMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const ceramicTex = useMemo(() => createCeramicPotTexture(), []);
  useEffect(() => () => ceramicTex.dispose(), [ceramicTex]);

  const branches = useMemo<BranchSpec[]>(() => {
    const curves: { points: THREE.Vector3[]; radius: number }[] = [
      // Main gnarled trunk
      {
        radius: 0.16,
        points: [
          new THREE.Vector3(0, 0.78, 0),
          new THREE.Vector3(-0.08, 1.35, 0.05),
          new THREE.Vector3(0.08, 1.95, -0.04),
          new THREE.Vector3(-0.04, 2.55, 0.06),
          new THREE.Vector3(0.05, 3.15, -0.05),
        ],
      },
      // Radiating limbs framing the canopy y = 1.55..3.75, radius 1.15..1.65
      {
        radius: 0.085,
        points: [
          new THREE.Vector3(0.02, 1.85, 0.02),
          new THREE.Vector3(0.55, 2.08, 0.42),
          new THREE.Vector3(1.08, 2.15, 0.85),
          new THREE.Vector3(1.38, 2.28, 1.02),
        ],
      },
      {
        radius: 0.075,
        points: [
          new THREE.Vector3(-0.05, 1.95, 0.03),
          new THREE.Vector3(-0.62, 2.12, 0.48),
          new THREE.Vector3(-1.05, 2.32, 0.82),
        ],
      },
      {
        radius: 0.078,
        points: [
          new THREE.Vector3(0.06, 2.28, -0.02),
          new THREE.Vector3(0.68, 2.58, -0.35),
          new THREE.Vector3(1.18, 2.86, -0.68),
        ],
      },
      {
        radius: 0.072,
        points: [
          new THREE.Vector3(-0.02, 2.42, 0.04),
          new THREE.Vector3(-0.48, 2.75, -0.45),
          new THREE.Vector3(-0.92, 3.05, -0.78),
        ],
      },
      {
        radius: 0.068,
        points: [
          new THREE.Vector3(0.02, 2.68, 0.02),
          new THREE.Vector3(0.45, 3.12, 0.52),
          new THREE.Vector3(0.84, 3.45, 0.78),
        ],
      },
      {
        radius: 0.064,
        points: [
          new THREE.Vector3(-0.04, 2.82, 0.0),
          new THREE.Vector3(-0.36, 3.28, 0.35),
          new THREE.Vector3(-0.62, 3.62, 0.52),
        ],
      },
      {
        radius: 0.058,
        points: [
          new THREE.Vector3(0.03, 2.95, -0.02),
          new THREE.Vector3(0.24, 3.42, -0.38),
          new THREE.Vector3(0.42, 3.74, -0.58),
        ],
      },
    ];

    return curves.map((spec) => ({
      geometry: new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(spec.points),
        18,
        spec.radius,
        7,
        false
      ),
    }));
  }, []);

  useEffect(
    () => () => {
      for (const b of branches) {
        b.geometry.dispose();
      }
    },
    [branches]
  );

  const blossomPoints = useMemo<BlossomPoint[]>(() => {
    const rand = mulberry32(99173);
    const totalMax = 380;
    const points: BlossomPoint[] = [];

    const centers: [number, number, number, number][] = [
      [0.05, 3.55, -0.05, 0.85],
      [1.05, 2.25, 0.78, 0.72],
      [-0.86, 2.35, 0.72, 0.68],
      [0.98, 2.82, -0.58, 0.72],
      [-0.78, 2.96, -0.62, 0.65],
      [0.64, 3.35, 0.62, 0.68],
      [-0.52, 3.48, 0.42, 0.62],
      [0.0, 2.75, 0.35, 0.78],
      [0.35, 2.65, -0.35, 0.72],
      [-0.35, 2.55, 0.25, 0.68],
      [0.25, 1.95, 0.65, 0.56],
      [-0.25, 1.88, -0.42, 0.52],
    ];

    for (let i = 0; i < totalMax; i += 1) {
      const c = centers[i % centers.length];
      const u = rand();
      const v = rand();
      const theta = u * 2 * Math.PI;
      const phi = Math.acos(2 * v - 1);
      const r = c[3] * (0.32 + Math.pow(rand(), 0.7) * 0.68);
      const px = c[0] + r * Math.sin(phi) * Math.cos(theta);
      const py = THREE.MathUtils.clamp(c[1] + r * Math.cos(phi) * 0.72, 1.48, 4.02);
      const pz = c[2] + r * Math.sin(phi) * Math.sin(theta);

      points.push({
        position: [px, py, pz],
        scale: 0.72 + rand() * 0.56,
        rot: [rand() * Math.PI, rand() * Math.PI, rand() * Math.PI],
        colorVariant: (i % 3) as 0 | 1 | 2,
      });
    }
    return points;
  }, []);

  const visibleBlossomCount = useMemo(() => {
    if (cozyLevel === 0) return 155;
    if (cozyLevel === 1) return 235;
    if (cozyLevel === 2) return 315;
    return 380;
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

        dummy.scale.setScalar(pt.scale * 0.42);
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

  const fairyPoints = useMemo<[number, number, number][]>(() => {
    const pts: [number, number, number][] = [];
    const count = 34;
    for (let i = 0; i < count; i += 1) {
      const t = i / (count - 1);
      const y = 1.65 + t * 2.05;
      const radius = 0.88 + Math.sin(t * Math.PI) * 0.48;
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
      const pulse = 1.65 + Math.sin(clock.getElapsedTime() * 2.6) * 0.45;
      fairyLightMatRef.current.emissiveIntensity = pulse;
    }
  });

  return (
    <group position={[TREE_CENTER[0], TREE_CENTER[1], TREE_CENTER[2]]}>
      {/* Carved wooden pot stand */}
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.62, 0.68, 0.16, 16]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.62} />
      </mesh>

      {/* Blue-and-white ceramic planter pot */}
      <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.74, 0.5, 0.82, 24]} />
        <meshStandardMaterial map={ceramicTex} roughness={0.32} metalness={0.05} />
      </mesh>
      {/* Pot lip rim */}
      <mesh position={[0, 0.96, 0]} castShadow>
        <torusGeometry args={[0.74, 0.075, 10, 24]} />
        <meshStandardMaterial color="#f5f1e8" roughness={0.28} />
      </mesh>

      {/* Rich soil + tiny moss mounds */}
      <mesh position={[0, 0.92, 0]} receiveShadow>
        <cylinderGeometry args={[0.68, 0.68, 0.06, 20]} />
        <meshStandardMaterial color="#3c2a1f" roughness={0.95} />
      </mesh>
      <mesh position={[0.25, 0.96, 0.22]} scale={[1.2, 0.35, 1]}>
        <sphereGeometry args={[0.19, 10, 8]} />
        <meshStandardMaterial color="#587d43" roughness={0.92} />
      </mesh>
      <mesh position={[-0.28, 0.96, -0.18]} scale={[1.1, 0.32, 0.95]}>
        <sphereGeometry args={[0.21, 10, 8]} />
        <meshStandardMaterial color="#4e713c" roughness={0.92} />
      </mesh>

      {/* Sculpted woody trunk and radiating branches */}
      {branches.map((branch, idx) => (
        <mesh
          key={idx}
          geometry={branch.geometry}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#4a3022" roughness={0.86} />
        </mesh>
      ))}

      {/* Stylized blossom cluster instances */}
      <instancedMesh
        ref={blossomRef}
        args={[undefined, undefined, blossomPoints.length]}
        castShadow
      >
        <dodecahedronGeometry args={[0.115, 0]} />
        <meshStandardMaterial roughness={0.55} />
      </instancedMesh>
      <instancedMesh
        ref={centerRef}
        args={[undefined, undefined, blossomPoints.length]}
      >
        <sphereGeometry args={[0.08, 6, 6]} />
        <meshStandardMaterial roughness={0.45} emissive={palette.blossomCenter} emissiveIntensity={0.18} />
      </instancedMesh>

      {/* Cozy Level 2+: Glowing golden fairy-light beads draped around canopy */}
      {cozyLevel >= 2 && (
        <instancedMesh
          ref={fairyRef}
          args={[undefined, undefined, fairyPoints.length]}
        >
          <sphereGeometry args={[0.048, 8, 8]} />
          <meshStandardMaterial
            ref={fairyLightMatRef}
            color="#fff2bf"
            emissive="#ffbd44"
            emissiveIntensity={1.8}
            roughness={0.2}
          />
        </instancedMesh>
      )}
    </group>
  );
}

function LowArmchair({
  position,
  rotation,
  palette,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  palette: ThemePalette;
}) {
  return (
    <group position={position} rotation={rotation}>
      {/* Four corner legs */}
      {[
        [-0.36, 0.16, -0.32],
        [0.36, 0.16, -0.32],
        [-0.36, 0.16, 0.32],
        [0.36, 0.16, 0.32],
      ].map(([x, y, z], idx) => (
        <mesh key={idx} position={[x, y, z]} castShadow receiveShadow>
          <boxGeometry args={[0.08, 0.32, 0.08]} />
          <meshStandardMaterial color={palette.woodDark} roughness={0.58} />
        </mesh>
      ))}

      {/* Wooden seat base frame */}
      <mesh position={[0, 0.31, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.82, 0.08, 0.74]} />
        <meshStandardMaterial color={palette.woodPrimary} roughness={0.52} />
      </mesh>

      {/* Plush crimson/gold Tết cushion (top y = 0.41) */}
      <mesh position={[0, 0.38, 0.02]} castShadow receiveShadow>
        <boxGeometry args={[0.7, 0.08, 0.62]} />
        <meshStandardMaterial color={palette.cushionColor} roughness={0.82} />
      </mesh>
      {/* Cushion gold trim band */}
      <mesh position={[0, 0.38, 0.335]}>
        <boxGeometry args={[0.68, 0.025, 0.02]} />
        <meshStandardMaterial color={palette.brass} roughness={0.45} metalness={0.35} />
      </mesh>

      {/* Low carved slatted backrest */}
      <mesh position={[0, 0.56, -0.33]} castShadow receiveShadow>
        <boxGeometry args={[0.82, 0.42, 0.06]} />
        <meshStandardMaterial color={palette.woodPrimary} roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.79, -0.33]} castShadow>
        <boxGeometry args={[0.88, 0.07, 0.09]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.48} />
      </mesh>

      {/* Low lumbar back pillow */}
      <mesh position={[0, 0.55, -0.25]} castShadow>
        <boxGeometry args={[0.52, 0.24, 0.09]} />
        <meshStandardMaterial color={palette.carpetBorder} roughness={0.78} />
      </mesh>

      {/* Carved wooden armrests */}
      <mesh position={[-0.38, 0.51, 0.02]} castShadow>
        <boxGeometry args={[0.07, 0.06, 0.68]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.5} />
      </mesh>
      <mesh position={[0.38, 0.51, 0.02]} castShadow>
        <boxGeometry args={[0.07, 0.06, 0.68]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.5} />
      </mesh>
      <mesh position={[-0.38, 0.41, 0.32]} castShadow>
        <boxGeometry args={[0.06, 0.16, 0.06]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.55} />
      </mesh>
      <mesh position={[0.38, 0.41, 0.32]} castShadow>
        <boxGeometry args={[0.06, 0.16, 0.06]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.55} />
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
    <group ref={groupRef} position={[TABLE_CENTER[0], 0.72, TABLE_CENTER[1]]}>
      {wispOffsets.map((_, idx) => (
        <mesh key={idx}>
          <sphereGeometry args={[0.065, 8, 8]} />
          <meshStandardMaterial
            color="#fff8ee"
            transparent
            opacity={0.32}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

function CorniceLanterns({ palette }: { palette: ThemePalette }) {
  const groupRef = useRef<THREE.Group>(null);
  const positions: [number, number, number][] = [
    [-2.4, 4.18, -4.15],
    [0.65, 4.18, -4.15],
    [3.85, 4.18, -4.15],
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
          {/* Hanging cord */}
          <mesh position={[0, 0.24, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.48, 6]} />
            <meshStandardMaterial color={palette.brass} metalness={0.5} roughness={0.35} />
          </mesh>
          {/* Silk body */}
          <mesh position={[0, -0.05, 0]} scale={[1, 0.82, 1]}>
            <sphereGeometry args={[0.24, 16, 12]} />
            <meshStandardMaterial
              color={palette.lanternColor}
              emissive="#ff5e2b"
              emissiveIntensity={0.9}
              roughness={0.45}
            />
          </mesh>
          {/* Gold caps */}
          <mesh position={[0, 0.14, 0]}>
            <cylinderGeometry args={[0.09, 0.12, 0.06, 12]} />
            <meshStandardMaterial color={palette.brass} metalness={0.65} roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.24, 0]}>
            <cylinderGeometry args={[0.11, 0.08, 0.05, 12]} />
            <meshStandardMaterial color={palette.brass} metalness={0.65} roughness={0.3} />
          </mesh>
          {/* Tassel */}
          <mesh position={[0, -0.42, 0]}>
            <cylinderGeometry args={[0.02, 0.04, 0.32, 8]} />
            <meshStandardMaterial color="#e09a24" roughness={0.6} />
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
      const y = ((p.y - t * p.speed) % 4.5 + 4.5) % 4.5 + 0.15;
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
        emissiveIntensity={0.22}
        roughness={0.55}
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
      { origin: [-6.4, 2.75, 2.75], color: '#ffcf5c', phase: 0.0 },
      { origin: [-6.6, 3.05, 3.75], color: '#ff6f7d', phase: 1.35 },
      { origin: [-6.3, 2.45, 3.4], color: '#ff9f4a', phase: 2.6 },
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
      const radius = 0.05 + Math.pow(cycle, 0.58) * 0.68;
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

export function RoomStructure({ theme, cozyLevel }: RoomStructureProps) {
  const palette = THEME_PALETTES[theme];

  const tileTexture = useMemo(() => createCementTileTexture(palette), [palette]);
  const carpetTexture = useMemo(() => createCarpetTexture(palette), [palette]);
  const skyTexture = useMemo(() => createSkyBackdropTexture(palette), [palette]);

  useEffect(() => () => tileTexture.dispose(), [tileTexture]);
  useEffect(() => () => carpetTexture.dispose(), [carpetTexture]);
  useEffect(() => () => skyTexture.dispose(), [skyTexture]);

  const familySlots = useMemo(
    () => ROOM_SLOTS.filter((slot) => slot.group === 'family'),
    []
  );

  // Back wall height 4.8; left-back wall has window opening z: [2.25, 4.35], y: [1.55, 3.65]
  // Split left-back wall cleanly into 4 solid segments around the window opening
  const wallHeight = 4.8;
  const wallThick = 0.36;

  return (
    <group>
      {/* Cutaway floor slab underneath y = 0 */}
      <mesh position={[0.02, -0.26, 0.02]} receiveShadow castShadow>
        <boxGeometry args={[9.96, 0.52, 9.96]} />
        <meshStandardMaterial color={palette.slabEdge} roughness={0.78} />
      </mesh>
      {/* Subtle dark edge plinth trim */}
      <mesh position={[0.02, -0.5, 0.02]}>
        <boxGeometry args={[10.12, 0.12, 10.12]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.72} />
      </mesh>

      {/* Patterned Vietnamese cement tile floor (gạch bông) at exact y = 0 */}
      <mesh
        position={[0.2, 0.001, 0.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[9.6, 9.6]} />
        <meshStandardMaterial map={tileTexture} roughness={0.62} metalness={0.04} />
      </mesh>

      {/* Cozy Level 1+: Crimson-and-gold woven Tết carpet under tea table */}
      {cozyLevel >= 1 && (
        <mesh
          position={[TABLE_CENTER[0], 0.008, TABLE_CENTER[1]]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[4.45, 3.55]} />
          <meshStandardMaterial map={carpetTexture} roughness={0.92} />
        </mesh>
      )}

      {/* === RIGHT-BACK WALL (z = -4.6) === */}
      <mesh position={[0.02, wallHeight / 2, -4.6 - wallThick / 2]} receiveShadow castShadow>
        <boxGeometry args={[9.96, wallHeight, wallThick]} />
        <meshStandardMaterial color={palette.wallMain} roughness={0.86} />
      </mesh>
      {/* Upper wainscot accent band */}
      <mesh position={[0.2, 4.35, -4.58]}>
        <boxGeometry args={[9.6, 0.9, 0.04]} />
        <meshStandardMaterial color={palette.wallUpper} roughness={0.85} />
      </mesh>
      {/* Lower wood wainscoting on right-back wall */}
      <mesh position={[0.2, 0.62, -4.56]} receiveShadow>
        <boxGeometry args={[9.6, 1.24, 0.08]} />
        <meshStandardMaterial color={palette.woodPrimary} roughness={0.62} />
      </mesh>
      {/* Dado rail */}
      <mesh position={[0.2, 1.26, -4.54]}>
        <boxGeometry args={[9.64, 0.09, 0.12]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.5} />
      </mesh>
      {/* Wood decorative panel backdrop behind sideboard */}
      <mesh position={[2.05, 2.75, -4.56]} receiveShadow>
        <boxGeometry args={[4.6, 2.9, 0.06]} />
        <meshStandardMaterial color={palette.panelBack} roughness={0.66} />
      </mesh>
      {/* Inner gold frame trim inside panel */}
      <mesh position={[2.05, 2.75, -4.52]}>
        <boxGeometry args={[4.3, 0.06, 0.04]} />
        <meshStandardMaterial color={palette.brass} roughness={0.4} metalness={0.4} />
      </mesh>
      <mesh position={[2.05, 4.18, -4.52]}>
        <boxGeometry args={[4.3, 0.06, 0.04]} />
        <meshStandardMaterial color={palette.brass} roughness={0.4} metalness={0.4} />
      </mesh>

      {/* === LEFT-BACK WALL (x = -4.6) WITH RECESSED LATTICED WINDOW === */}
      {/* Segment 1: behind window (z: -4.96..2.25 => len 7.21, center -1.355) */}
      <mesh position={[-4.6 - wallThick / 2, wallHeight / 2, -1.355]} receiveShadow castShadow>
        <boxGeometry args={[wallThick, wallHeight, 7.21]} />
        <meshStandardMaterial color={palette.wallMain} roughness={0.86} />
      </mesh>
      {/* Segment 2: front of window (z: 4.35..5.0 => len 0.65, center 4.675) */}
      <mesh position={[-4.6 - wallThick / 2, wallHeight / 2, 4.675]} receiveShadow castShadow>
        <boxGeometry args={[wallThick, wallHeight, 0.65]} />
        <meshStandardMaterial color={palette.wallMain} roughness={0.86} />
      </mesh>
      {/* Segment 3: below window (z: 2.25..4.35 => len 2.1, center 3.3, y: 0..1.55) */}
      <mesh position={[-4.6 - wallThick / 2, 0.775, 3.3]} receiveShadow castShadow>
        <boxGeometry args={[wallThick, 1.55, 2.1]} />
        <meshStandardMaterial color={palette.wallMain} roughness={0.86} />
      </mesh>
      {/* Segment 4: above window (z: 2.25..4.35 => len 2.1, center 3.3, y: 3.65..4.8) */}
      <mesh position={[-4.6 - wallThick / 2, 4.225, 3.3]} receiveShadow castShadow>
        <boxGeometry args={[wallThick, 1.15, 2.1]} />
        <meshStandardMaterial color={palette.wallMain} roughness={0.86} />
      </mesh>
      {/* Wainscoting on left-back wall */}
      <mesh position={[-4.56, 0.62, 0.2]} receiveShadow>
        <boxGeometry args={[0.08, 1.24, 9.6]} />
        <meshStandardMaterial color={palette.woodPrimary} roughness={0.62} />
      </mesh>
      <mesh position={[-4.54, 1.26, 0.2]}>
        <boxGeometry args={[0.12, 0.09, 9.64]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.5} />
      </mesh>

      {/* === LATTICED TRADITIONAL WOODEN WINDOW (z = 3.3, y = 2.6) === */}
      <group position={[-4.62, 2.6, 3.3]}>
        {/* Outer frame */}
        <mesh position={[0, 1.07, 0]} castShadow>
          <boxGeometry args={[0.42, 0.12, 2.22]} />
          <meshStandardMaterial color={palette.woodDark} roughness={0.52} />
        </mesh>
        <mesh position={[0, -1.07, 0]} castShadow>
          <boxGeometry args={[0.46, 0.14, 2.28]} />
          <meshStandardMaterial color={palette.woodDark} roughness={0.52} />
        </mesh>
        <mesh position={[0, 0, -1.07]} castShadow>
          <boxGeometry args={[0.42, 2.12, 0.12]} />
          <meshStandardMaterial color={palette.woodDark} roughness={0.52} />
        </mesh>
        <mesh position={[0, 0, 1.07]} castShadow>
          <boxGeometry args={[0.42, 2.12, 0.12]} />
          <meshStandardMaterial color={palette.woodDark} roughness={0.52} />
        </mesh>

        {/* Wooden mullions lattice */}
        {[-0.36, 0.36].map((zOff, i) => (
          <mesh key={`v-${i}`} position={[-0.08, 0, zOff]}>
            <boxGeometry args={[0.06, 2.02, 0.06]} />
            <meshStandardMaterial color={palette.woodPrimary} roughness={0.55} />
          </mesh>
        ))}
        {[-0.36, 0.36].map((yOff, i) => (
          <mesh key={`h-${i}`} position={[-0.08, yOff, 0]}>
            <boxGeometry args={[0.06, 0.06, 2.02]} />
            <meshStandardMaterial color={palette.woodPrimary} roughness={0.55} />
          </mesh>
        ))}

        {/* Deep twilight indigo sky backdrop recessed behind window */}
        <mesh position={[-2.4, 0.1, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[4.4, 3.8]} />
          <meshBasicMaterial map={skyTexture} />
        </mesh>
        {/* Subtle side enclosure so camera doesn't see void around window edges */}
        <mesh position={[-1.25, 1.9, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.5, 4.4]} />
          <meshBasicMaterial color={palette.skyTop} />
        </mesh>
        <mesh position={[-1.25, -1.7, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.5, 4.4]} />
          <meshBasicMaterial color={palette.skyBottom} />
        </mesh>
      </group>

      {/* Cozy Level 3: Animated Tết fireworks bursting outside the window */}
      {cozyLevel === 3 && <WindowFireworks />}

      {/* Structural dark wood pillars & upper cornice beams */}
      <mesh position={[-4.56, wallHeight / 2, -4.56]} castShadow receiveShadow>
        <boxGeometry args={[0.42, wallHeight, 0.42]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.52} />
      </mesh>
      <mesh position={[4.88, wallHeight / 2, -4.56]} castShadow receiveShadow>
        <boxGeometry args={[0.3, wallHeight, 0.42]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.52} />
      </mesh>
      <mesh position={[-4.56, wallHeight / 2, 4.88]} castShadow receiveShadow>
        <boxGeometry args={[0.42, wallHeight, 0.3]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.52} />
      </mesh>
      {/* Top cornice beams */}
      <mesh position={[0.02, wallHeight + 0.11, -4.6 - wallThick / 2 + 0.04]} castShadow>
        <boxGeometry args={[10.16, 0.24, wallThick + 0.18]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.5} />
      </mesh>
      <mesh position={[-4.6 - wallThick / 2 + 0.04, wallHeight + 0.11, 0.02]} castShadow>
        <boxGeometry args={[wallThick + 0.18, 0.24, 10.16]} />
        <meshStandardMaterial color={palette.woodDark} roughness={0.5} />
      </mesh>

      {/* === CARVED WOODEN TEA TABLE (centered at [0.65, 0, 0.65], top surface exact y = 0.62) === */}
      <group position={[TABLE_CENTER[0], 0, TABLE_CENTER[1]]}>
        {/* Tabletop slab: thickness 0.08, center y = 0.58 -> top exact y = 0.62 */}
        <mesh position={[0, 0.58, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.16, 0.08, 1.38]} />
          <meshStandardMaterial color={palette.woodPrimary} roughness={0.38} metalness={0.05} />
        </mesh>
        {/* Decorative beveled inner inlay on tabletop */}
        <mesh position={[0, 0.621, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[1.92, 1.14]} />
          <meshStandardMaterial color={palette.woodAccent} roughness={0.42} />
        </mesh>
        {/* Carved apron frame under tabletop */}
        <mesh position={[0, 0.48, 0]} castShadow>
          <boxGeometry args={[1.96, 0.12, 1.18]} />
          <meshStandardMaterial color={palette.woodDark} roughness={0.55} />
        </mesh>
        {/* Lower stretcher shelf */}
        <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.76, 0.045, 0.96]} />
          <meshStandardMaterial color={palette.woodDark} roughness={0.62} />
        </mesh>
        {/* Four carved legs */}
        {[
          [-0.92, 0.27, -0.52],
          [0.92, 0.27, -0.52],
          [-0.92, 0.27, 0.52],
          [0.92, 0.27, 0.52],
        ].map(([x, y, z], idx) => (
          <mesh key={idx} position={[x, y, z]} castShadow receiveShadow>
            <boxGeometry args={[0.12, 0.54, 0.12]} />
            <meshStandardMaterial color={palette.woodDark} roughness={0.52} />
          </mesh>
        ))}
        {/* Tiny brass corner leg caps */}
        {[
          [-0.92, 0.04, -0.52],
          [0.92, 0.04, -0.52],
          [-0.92, 0.04, 0.52],
          [0.92, 0.04, 0.52],
        ].map(([x, y, z], idx) => (
          <mesh key={`cap-${idx}`} position={[x, y, z]}>
            <boxGeometry args={[0.13, 0.08, 0.13]} />
            <meshStandardMaterial color={palette.brass} metalness={0.55} roughness={0.35} />
          </mesh>
        ))}
      </group>

      {/* Cozy Level 1+: Gentle tea steam wisps */}
      {cozyLevel >= 1 && <TeaSteamWisps />}

      {/* === FOUR LOW CARVED WOODEN ARMCHAIRS (exact family slots 0..3) === */}
      {familySlots.map((slot) => (
        <LowArmchair
          key={slot.index}
          position={slot.position}
          rotation={slot.rotation}
          palette={palette}
        />
      ))}

      {/* === WIDE CARVED SIDEBOARD CABINET / TỦ CHÈ (exact top surface y = 1.12) === */}
      <group position={[2.05, 0, -3.89]}>
        {/* Main cabinet body: height 0.92, center y = 0.58 -> top before slab = 1.04 */}
        <mesh position={[0, 0.58, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.68, 0.92, 1.24]} />
          <meshStandardMaterial color={palette.woodPrimary} roughness={0.52} />
        </mesh>
        {/* Top overhanging slab: height 0.08, center y = 1.08 -> top exact y = 1.12 */}
        <mesh position={[0, 1.08, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.8, 0.08, 1.32]} />
          <meshStandardMaterial color={palette.woodDark} roughness={0.38} metalness={0.05} />
        </mesh>
        {/* Four carved cabinet panel doors + brass circular pulls */}
        {[-1.7, -0.57, 0.57, 1.7].map((dx, idx) => (
          <group key={idx} position={[dx, 0.58, 0.63]}>
            <mesh receiveShadow>
              <boxGeometry args={[0.98, 0.72, 0.04]} />
              <meshStandardMaterial color={palette.woodAccent} roughness={0.55} />
            </mesh>
            <mesh position={[idx % 2 === 0 ? 0.32 : -0.32, 0, 0.035]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.048, 0.048, 0.025, 14]} />
              <meshStandardMaterial color={palette.brass} metalness={0.72} roughness={0.28} />
            </mesh>
          </group>
        ))}
        {/* Carved corner feet */}
        {[
          [-2.18, 0.06, -0.48],
          [2.18, 0.06, -0.48],
          [-2.18, 0.06, 0.48],
          [2.18, 0.06, 0.48],
        ].map(([x, y, z], idx) => (
          <mesh key={idx} position={[x, y, z]} castShadow>
            <boxGeometry args={[0.2, 0.12, 0.2]} />
            <meshStandardMaterial color={palette.woodDark} roughness={0.58} />
          </mesh>
        ))}
      </group>

      {/* Cozy Level 1+: Warm cream glowing ceramic tabletop lamp (far right edge of sideboard, clear of slot 14) */}
      {cozyLevel >= 1 && (
        <group position={[4.05, 1.12, -3.72]}>
          {/* Wooden base */}
          <mesh position={[0, 0.03, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.17, 0.06, 16]} />
            <meshStandardMaterial color={palette.woodDark} roughness={0.5} />
          </mesh>
          {/* Ceramic vase body */}
          <mesh position={[0, 0.2, 0]} castShadow>
            <sphereGeometry args={[0.14, 16, 14]} />
            <meshStandardMaterial color="#f5ebd4" roughness={0.35} />
          </mesh>
          {/* Brass stem */}
          <mesh position={[0, 0.36, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.16, 10]} />
            <meshStandardMaterial color={palette.brass} metalness={0.7} roughness={0.3} />
          </mesh>
          {/* Glowing linen lampshade */}
          <mesh position={[0, 0.52, 0]} castShadow>
            <cylinderGeometry args={[0.15, 0.24, 0.3, 18]} />
            <meshStandardMaterial
              color="#fff4d6"
              emissive="#ffca6b"
              emissiveIntensity={1.25}
              roughness={0.78}
            />
          </mesh>
          <pointLight
            position={[0, 0.45, 0.18]}
            intensity={cozyLevel >= 3 ? 2.4 : 1.7}
            distance={6.5}
            decay={2}
            color="#ffd380"
          />
        </group>
      )}

      {/* Subtle cozy corner floor pouf beside the window for lived-in warmth */}
      <group position={[-3.7, 0, 3.35]}>
        <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.42, 0.46, 0.24, 18]} />
          <meshStandardMaterial color={palette.cushionColor} roughness={0.86} />
        </mesh>
        <mesh position={[0, 0.24, 0]}>
          <sphereGeometry args={[0.06, 10, 8]} />
          <meshStandardMaterial color={palette.brass} roughness={0.5} metalness={0.3} />
        </mesh>
      </group>

      {/* === LARGE CORNER ĐÀO / MAI TREE (centered at [-2.95, 0, -2.85]) === */}
      <FestiveTree palette={palette} cozyLevel={cozyLevel} />

      {/* Cozy Level 2+: Hanging red silk cornice lanterns */}
      {cozyLevel >= 2 && <CorniceLanterns palette={palette} />}

      {/* Cozy Level 3: Gently drifting falling blossom petals */}
      {cozyLevel === 3 && <FallingBlossomPetals palette={palette} />}
    </group>
  );
}

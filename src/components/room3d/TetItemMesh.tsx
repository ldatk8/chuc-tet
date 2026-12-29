'use client';

import {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { RoomSlot } from '@/lib/room-slots';
import { TET_ITEM_MAP, type TetItemId } from '@/lib/tet-items';
import type { PublicWishDTO, WishPlacementDTO } from '@/types/house';
import {
  BoMeDonXuanModel,
  EmBeAoDaiModel,
  OngBaQuayQuanModel,
} from './ChibiFamily';
import {
  createTaperedBranchGeometry,
  getBanhChungLeafTexture,
  getBanhTetSliceTexture,
  getBrocadeTexture,
  getCalligraphyTexture,
  getCatFaceTexture,
  getCuppedBlossomGeometry,
  getFanArtTexture,
  getLanternSilkTexture,
  getLeafGeometry,
  getPapayaTexture,
  getPleatedFanGeometry,
  getPomeloLocTexture,
  getPorcelainBlueWhiteTexture,
  getRoundedSlabGeometry,
  getSyceeBoatGeometry,
  getWatermelonTexture,
  getWoodGrainTexture,
} from './textures';

export interface TetItemMeshProps {
  wish: PublicWishDTO;
  placement: WishPlacementDTO;
  slot: RoomSlot;
  isSelected: boolean;
  alwaysShowBadge?: boolean;
  peekBadge?: boolean;
  previewMode?: boolean;
  onSelectWish?: (wish: PublicWishDTO) => void;
  onIntentWish?: (wish: PublicWishDTO) => void;
}

interface ErrorBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class GlbErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function GlbModel({ path }: { path: string }) {
  const gltf = useGLTF(path);
  const scene = useMemo(() => gltf.scene.clone(true), [gltf.scene]);
  return <primitive object={scene} />;
}

// ============================================================================
// CACHED SCULPTED LATHE & CURVE GEOMETRIES FOR TET OBJECTS
// ============================================================================
const ITEM_GEO_CACHE = new Map<string, THREE.BufferGeometry>();

function getCachedGeo(
  key: string,
  factory: () => THREE.BufferGeometry
): THREE.BufferGeometry {
  const existing = ITEM_GEO_CACHE.get(key);
  if (existing) return existing;
  const created = factory();
  ITEM_GEO_CACHE.set(key, created);
  return created;
}

function getPedestalDishGeo(radius: number): THREE.BufferGeometry {
  return getCachedGeo(`dish:${radius.toFixed(3)}`, () => {
    const pts = [
      new THREE.Vector2(0.002, 0.0),
      new THREE.Vector2(radius * 0.56, 0.0),
      new THREE.Vector2(radius * 0.6, 0.018),
      new THREE.Vector2(radius * 0.48, 0.042),
      new THREE.Vector2(radius * 0.88, 0.068),
      new THREE.Vector2(radius, 0.095),
      new THREE.Vector2(radius * 0.96, 0.105),
      new THREE.Vector2(radius * 0.78, 0.078),
      new THREE.Vector2(0.002, 0.068),
    ];
    return new THREE.LatheGeometry(pts, 28);
  });
}

function getCeramicPlateGeo(radius: number): THREE.BufferGeometry {
  return getCachedGeo(`plate:${radius.toFixed(3)}`, () => {
    const pts = [
      new THREE.Vector2(0.002, 0.0),
      new THREE.Vector2(radius * 0.72, 0.0),
      new THREE.Vector2(radius * 0.84, 0.016),
      new THREE.Vector2(radius, 0.046),
      new THREE.Vector2(radius * 0.96, 0.052),
      new THREE.Vector2(radius * 0.76, 0.028),
      new THREE.Vector2(0.002, 0.025),
    ];
    return new THREE.LatheGeometry(pts, 24);
  });
}

function getPomeloGeo(): THREE.BufferGeometry {
  return getCachedGeo('pomelo:teardrop', () => {
    // Authentic Vietnamese teardrop/pear-shaped royal pomelo
    const pts = [
      new THREE.Vector2(0.003, -0.175),
      new THREE.Vector2(0.092, -0.17),
      new THREE.Vector2(0.165, -0.118),
      new THREE.Vector2(0.188, -0.042),
      new THREE.Vector2(0.176, 0.036),
      new THREE.Vector2(0.136, 0.108),
      new THREE.Vector2(0.082, 0.164),
      new THREE.Vector2(0.038, 0.198),
      new THREE.Vector2(0.003, 0.208),
    ];
    return new THREE.LatheGeometry(pts, 28);
  });
}

function getPearGeo(): THREE.BufferGeometry {
  return getCachedGeo('pear:sculpt', () => {
    const pts = [
      new THREE.Vector2(0.002, 0.0),
      new THREE.Vector2(0.055, 0.012),
      new THREE.Vector2(0.078, 0.055),
      new THREE.Vector2(0.068, 0.105),
      new THREE.Vector2(0.046, 0.148),
      new THREE.Vector2(0.028, 0.175),
      new THREE.Vector2(0.002, 0.184),
    ];
    return new THREE.LatheGeometry(pts, 18);
  });
}

function getCurvedBananaGeo(): THREE.BufferGeometry {
  return getCachedGeo('banana:curved', () => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.09, -0.032),
      new THREE.Vector3(0, 0.195, -0.018),
      new THREE.Vector3(0, 0.285, 0.042),
    ]);
    return createTaperedBranchGeometry(curve, 14, 0.038, 0.014, 7);
  });
}

function getBanhTetRollGeo(): THREE.BufferGeometry {
  return getCachedGeo('banh-tet:roll', () => {
    // Sculpted banana-leaf roll with subtle waist pinches where bamboo ties cinch tight
    const pts: THREE.Vector2[] = [new THREE.Vector2(0.002, -0.185)];
    const steps = 28;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const y = -0.178 + t * 0.356;
      const endTaper = Math.sin(Math.min(1, t * 5) * (Math.PI / 2)) *
        Math.sin(Math.min(1, (1 - t) * 5) * (Math.PI / 2));
      // 4 subtle cinch indentations at bamboo tie intervals
      const pinch =
        1 -
        0.065 *
          Math.pow(
            Math.max(
              Math.exp(-Math.pow((t - 0.2) * 18, 2)),
              Math.exp(-Math.pow((t - 0.4) * 18, 2)),
              Math.exp(-Math.pow((t - 0.6) * 18, 2)),
              Math.exp(-Math.pow((t - 0.8) * 18, 2))
            ),
            1
          );
      pts.push(new THREE.Vector2(0.084 * endTaper * pinch + 0.004, y));
    }
    pts.push(new THREE.Vector2(0.002, 0.185));
    return new THREE.LatheGeometry(pts, 22);
  });
}

// ============================================================================
// 1 & 2. MÂM NGŨ QUẢ BẮC & NAM (HERO SIDEBOARD CENTERPIECES)
// ============================================================================
function RibbonBowFront() {
  return (
    <group position={[0, 0.084, 0.37]}>
      {/* Left & right sculpted silk ribbon loops */}
      <mesh position={[-0.058, 0.005, 0]} rotation={[0.12, 0.25, 0.22]} scale={[1.25, 0.72, 0.62]} castShadow>
        <torusGeometry args={[0.042, 0.019, 10, 18]} />
        <meshStandardMaterial color="#e0222b" roughness={0.32} />
      </mesh>
      <mesh position={[0.058, 0.005, 0]} rotation={[0.12, -0.25, -0.22]} scale={[1.25, 0.72, 0.62]} castShadow>
        <torusGeometry args={[0.042, 0.019, 10, 18]} />
        <meshStandardMaterial color="#e0222b" roughness={0.32} />
      </mesh>
      {/* Center silk knot with gold clasp */}
      <mesh scale={[1.05, 0.85, 0.9]}>
        <sphereGeometry args={[0.028, 12, 10]} />
        <meshStandardMaterial color="#b81720" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0, 0.018]}>
        <sphereGeometry args={[0.016, 10, 8]} />
        <meshStandardMaterial color="#f5c64c" metalness={0.72} roughness={0.22} />
      </mesh>
      {/* Flowing silk ribbon tails */}
      <mesh position={[-0.036, -0.055, 0.014]} rotation={[0.22, 0, -0.3]} castShadow>
        <boxGeometry args={[0.03, 0.095, 0.01]} />
        <meshStandardMaterial color="#cc1b23" roughness={0.34} />
      </mesh>
      <mesh position={[0.036, -0.055, 0.014]} rotation={[0.22, 0, 0.3]} castShadow>
        <boxGeometry args={[0.03, 0.095, 0.01]} />
        <meshStandardMaterial color="#cc1b23" roughness={0.34} />
      </mesh>
    </group>
  );
}

function MamNguQuaBacModel() { // calibrated
  const dishGeo = useMemo(() => getPedestalDishGeo(0.38), []);
  const pomeloGeo = useMemo(() => getPomeloGeo(), []);
  const pearGeo = useMemo(() => getPearGeo(), []);
  const bananaGeo = useMemo(() => getCurvedBananaGeo(), []);
  const leafGeo = useMemo(() => getLeafGeometry(), []);
  const blossomGeo = useMemo(() => getCuppedBlossomGeometry(), []);

  const pomeloTex = useMemo(() => getPomeloLocTexture(), []);
  const tagPhucLoc = useMemo(
    () =>
      getCalligraphyTexture({
        bgColor: '#b8171e',
        textColor: '#ffe484',
        text: 'Phúc\nLộc',
        borderColor: '#ebb947',
        width: 128,
        height: 192,
        fontSize: 38,
      }),
    []
  );
  const tagAnKhang = useMemo(
    () =>
      getCalligraphyTexture({
        bgColor: '#b8171e',
        textColor: '#ffe484',
        text: 'An\nKhang',
        borderColor: '#ebb947',
        width: 128,
        height: 192,
        fontSize: 34,
      }),
    []
  );

  const bananas = useMemo(
    () => [
      { x: -0.28, z: -0.03, ry: -0.65, rz: 0.44, rx: -0.12 },
      { x: -0.22, z: -0.12, ry: -0.42, rz: 0.34, rx: -0.2 },
      { x: -0.15, z: -0.18, ry: -0.24, rz: 0.22, rx: -0.25 },
      { x: -0.075, z: -0.21, ry: -0.1, rz: 0.11, rx: -0.28 },
      { x: 0.0, z: -0.22, ry: 0.0, rz: 0.0, rx: -0.3 },
      { x: 0.075, z: -0.21, ry: 0.1, rz: -0.11, rx: -0.28 },
      { x: 0.15, z: -0.18, ry: 0.24, rz: -0.22, rx: -0.25 },
      { x: 0.22, z: -0.12, ry: 0.42, rz: -0.34, rx: -0.2 },
      { x: 0.28, z: -0.03, ry: 0.65, rz: -0.44, rx: -0.12 },
    ],
    []
  );

  return (
    <group scale={[1.05, 1.05, 1.05]}>
      {/* Sculpted glossy crimson pedestal dish (mâm bồng) */}
      <mesh geometry={dishGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#a6131a" roughness={0.24} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.37, 0.012, 8, 32]} />
        <meshStandardMaterial color="#e8ba4a" metalness={0.68} roughness={0.24} />
      </mesh>
      {/* Silk crimson ribbon band wrapping tray */}
      <mesh position={[0, 0.078, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.355, 0.024, 10, 32]} />
        <meshStandardMaterial color="#d42028" roughness={0.28} />
      </mesh>
      <RibbonBowFront />

      {/* Curved green banana crown stalk & arching bananas (nải chuối xanh) */}
      <mesh position={[0, 0.105, -0.195]} rotation={[0.4, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.038, 0.36, 6, 10]} />
        <meshStandardMaterial color="#457a26" roughness={0.62} />
      </mesh>
      {bananas.map((b, idx) => (
        <group
          key={idx}
          position={[b.x, 0.105, b.z]}
          rotation={[b.rx, b.ry, b.rz]}
        >
          <mesh geometry={bananaGeo} castShadow>
            <meshStandardMaterial
              color={idx % 2 === 0 ? '#5ea132' : '#70b53b'}
              roughness={0.4}
            />
          </mesh>
          <mesh position={[0, 0.285, 0.044]}>
            <sphereGeometry args={[0.014, 8, 6]} />
            <meshStandardMaterial color="#302216" roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Hero fruit: Sculpted teardrop crimson royal pomelo with golden "Lộc" */}
      <group position={[0, 0.285, 0.018]}>
        <mesh geometry={pomeloGeo} rotation={[0, Math.PI, 0]} castShadow receiveShadow>
          <meshStandardMaterial map={pomeloTex} roughness={0.18} metalness={0.04} />
        </mesh>
        {/* Woody stem & sculpted 3D citrus leaves */}
        <mesh position={[0, 0.228, 0]} rotation={[0.1, 0, -0.06]}>
          <cylinderGeometry args={[0.01, 0.015, 0.065, 8]} />
          <meshStandardMaterial color="#4d7c2b" roughness={0.65} />
        </mesh>
        <mesh
          geometry={leafGeo}
          position={[0.012, 0.215, 0.01]}
          rotation={[0.45, 0.2, -1.05]}
          scale={[1.05, 1.05, 1.05]}
          castShadow
        >
          <meshStandardMaterial color="#39852c" roughness={0.42} />
        </mesh>
        <mesh
          geometry={leafGeo}
          position={[-0.012, 0.22, -0.008]}
          rotation={[-0.3, -0.25, 1.15]}
          scale={[0.92, 0.92, 0.92]}
          castShadow
        >
          <meshStandardMaterial color="#4da138" roughness={0.42} />
        </mesh>
      </group>

      {/* Sculpted golden pear (left front) */}
      <group position={[-0.2, 0.115, 0.12]} rotation={[0.1, 0.2, 0.14]}>
        <mesh geometry={pearGeo} castShadow>
          <meshStandardMaterial color="#ecc53b" roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.195, 0]}>
          <cylinderGeometry args={[0.006, 0.008, 0.036, 6]} />
          <meshStandardMaterial color="#5c3a22" roughness={0.8} />
        </mesh>
      </group>

      {/* Glossy blush-red apple (right front) */}
      <group position={[0.195, 0.185, 0.12]}>
        <mesh scale={[1.04, 0.94, 1.02]} castShadow>
          <sphereGeometry args={[0.076, 16, 14]} />
          <meshStandardMaterial color="#d43530" roughness={0.22} />
        </mesh>
        <mesh position={[0, 0.075, 0]} rotation={[0.15, 0, -0.2]}>
          <cylinderGeometry args={[0.006, 0.008, 0.035, 6]} />
          <meshStandardMaterial color="#59361e" roughness={0.8} />
        </mesh>
        <mesh geometry={leafGeo} position={[0.008, 0.078, 0]} rotation={[0.3, 0.2, -0.95]} scale={[0.55, 0.55, 0.55]}>
          <meshStandardMaterial color="#479634" roughness={0.45} />
        </mesh>
      </group>

      {/* 4 bright glossy orange tangerines (quýt) with green calyx stars */}
      {[
        [-0.095, 0.152, 0.215, 0.056],
        [0.092, 0.152, 0.215, 0.054],
        [-0.245, 0.278, 0.0, 0.048],
        [0.245, 0.278, 0.0, 0.048],
      ].map(([x, y, z, r], idx) => (
        <group key={idx} position={[x, y, z]}>
          <mesh scale={[1.04, 0.86, 1.04]} castShadow>
            <sphereGeometry args={[r, 14, 12]} />
            <meshStandardMaterial color="#f57c16" roughness={0.3} />
          </mesh>
          <mesh position={[0, r * 0.86, 0]}>
            <cylinderGeometry args={[0.012, 0.016, 0.01, 6]} />
            <meshStandardMaterial color="#3c7d2c" roughness={0.6} />
          </mesh>
        </group>
      ))}

      {/* True 5-petal yellow Hoa Mai blossoms tucked gracefully around pomelo */}
      {[
        { pos: [-0.155, 0.37, -0.04] as [number, number, number], rot: [0.3, -0.4, 0.2] as [number, number, number] },
        { pos: [-0.095, 0.43, -0.06] as [number, number, number], rot: [0.2, -0.2, 0.5] as [number, number, number] },
        { pos: [0.145, 0.38, -0.03] as [number, number, number], rot: [0.3, 0.4, -0.2] as [number, number, number] },
        { pos: [0.21, 0.33, 0.045] as [number, number, number], rot: [0.2, 0.5, 0.3] as [number, number, number] },
        { pos: [0.02, 0.46, 0.07] as [number, number, number], rot: [0.4, 0.1, -0.3] as [number, number, number] },
      ].map((f, idx) => (
        <group key={`mai-${idx}`} position={f.pos} rotation={f.rot} scale={[0.27, 0.27, 0.27]}>
          <mesh geometry={blossomGeo}>
            <meshStandardMaterial color="#ffd538" emissive="#f0ae18" emissiveIntensity={0.22} roughness={0.38} />
          </mesh>
          <mesh position={[0, 0, 0.025]}>
            <sphereGeometry args={[0.034, 8, 8]} />
            <meshStandardMaterial color="#d45e18" roughness={0.4} />
          </mesh>
        </group>
      ))}

      {/* Two hanging crimson-gold calligraphy tags ("Phúc Lộc", "An Khang") */}
      {[
        { x: -0.255, ry: 0.26, rz: 0.15, tex: tagPhucLoc },
        { x: 0.255, ry: -0.26, rz: -0.15, tex: tagAnKhang },
      ].map((tag, idx) => (
        <group key={`tag-${idx}`} position={[tag.x, 0.355, 0.105]} rotation={[0, tag.ry, tag.rz]}>
          <mesh position={[0, 0.04, 0]}>
            <cylinderGeometry args={[0.004, 0.004, 0.08, 6]} />
            <meshStandardMaterial color="#f0c04a" metalness={0.68} roughness={0.28} />
          </mesh>
          <mesh position={[0, -0.055, 0]} castShadow>
            <boxGeometry args={[0.078, 0.115, 0.012]} />
            <meshStandardMaterial map={tag.tex} roughness={0.42} />
          </mesh>
          <mesh position={[0, -0.135, 0]}>
            <cylinderGeometry args={[0.007, 0.016, 0.045, 8]} />
            <meshStandardMaterial color="#f0b634" roughness={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function MamNguQuaNamModel() {
  const dishGeo = useMemo(() => getPedestalDishGeo(0.36), []);
  const leafGeo = useMemo(() => getLeafGeometry(), []);
  const blossomGeo = useMemo(() => getCuppedBlossomGeometry(), []);
  const papayaTex = useMemo(() => getPapayaTexture(), []);
  const tagTex = useMemo(
    () =>
      getCalligraphyTexture({
        bgColor: '#b8171e',
        textColor: '#ffe484',
        text: 'Đủ\nXoài',
        borderColor: '#ebb947',
        width: 128,
        height: 192,
        fontSize: 36,
      }),
    []
  );

  const papayaGeo = useMemo(
    () =>
      getCachedGeo('papaya:sculpt', () => {
        const pts = [
          new THREE.Vector2(0.002, -0.125),
          new THREE.Vector2(0.058, -0.112),
          new THREE.Vector2(0.076, -0.05),
          new THREE.Vector2(0.068, 0.03),
          new THREE.Vector2(0.048, 0.095),
          new THREE.Vector2(0.024, 0.128),
          new THREE.Vector2(0.002, 0.136),
        ];
        return new THREE.LatheGeometry(pts, 18);
      }),
    []
  );

  return (
    <group scale={[0.98, 0.98, 0.98]}>
      <mesh geometry={dishGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#a81820" roughness={0.26} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.098, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.35, 0.014, 8, 28]} />
        <meshStandardMaterial color="#e8bc4c" metalness={0.68} roughness={0.24} />
      </mesh>
      <RibbonBowFront />

      {/* Green coconut (Dừa) with brown-green calyx crown */}
      <group position={[-0.105, 0.225, -0.065]}>
        <mesh scale={[1.0, 1.1, 0.96]} castShadow>
          <sphereGeometry args={[0.14, 18, 14]} />
          <meshStandardMaterial color="#488232" roughness={0.44} />
        </mesh>
        <mesh position={[0, 0.145, 0]}>
          <cylinderGeometry args={[0.045, 0.068, 0.035, 7]} />
          <meshStandardMaterial color="#6a5436" roughness={0.85} />
        </mesh>
      </group>

      {/* Sculpted custard apple (Mãng cầu) with bumpy green carpels */}
      <group position={[0.125, 0.195, -0.05]}>
        <mesh castShadow>
          <icosahedronGeometry args={[0.098, 1]} />
          <meshStandardMaterial color="#679e43" roughness={0.72} flatShading />
        </mesh>
        <mesh position={[0, 0.105, 0]}>
          <cylinderGeometry args={[0.008, 0.012, 0.04, 6]} />
          <meshStandardMaterial color="#593c22" roughness={0.85} />
        </mesh>
      </group>

      {/* Golden-ripe teardrop papaya (Đu đủ) */}
      <mesh
        geometry={papayaGeo}
        position={[0.03, 0.205, 0.13]}
        rotation={[0.35, 0.25, 0.85]}
        castShadow
      >
        <meshStandardMaterial map={papayaTex} roughness={0.28} />
      </mesh>

      {/* Plump golden mango (Xoài) with sculpted green leaf */}
      <group position={[-0.18, 0.165, 0.125]} rotation={[0.15, 0.2, -0.58]}>
        <mesh scale={[1.0, 1.38, 0.88]} castShadow>
          <sphereGeometry args={[0.068, 16, 14]} />
          <meshStandardMaterial color="#f7bf2c" roughness={0.28} />
        </mesh>
        <mesh geometry={leafGeo} position={[0, 0.088, 0]} rotation={[0.4, 0, -0.8]} scale={[0.65, 0.65, 0.65]}>
          <meshStandardMaterial color="#468f32" roughness={0.46} />
        </mesh>
      </group>

      {/* Lush cluster of 7 green figs (Chùm sung) */}
      {[
        [0.19, 0.14, 0.11],
        [0.245, 0.135, 0.05],
        [0.155, 0.175, 0.155],
        [0.215, 0.185, 0.095],
        [0.255, 0.17, 0.13],
        [0.17, 0.135, 0.175],
        [0.225, 0.215, 0.04],
      ].map(([x, y, z], idx) => (
        <mesh key={idx} position={[x, y, z]} castShadow>
          <sphereGeometry args={[0.038, 12, 10]} />
          <meshStandardMaterial color={idx % 2 === 0 ? '#5c8c38' : '#71a344'} roughness={0.44} />
        </mesh>
      ))}

      {/* Yellow apricot blossoms + lucky tag */}
      {[
        [-0.02, 0.345, -0.02],
        [0.08, 0.31, 0.03],
        [-0.17, 0.28, 0.04],
      ].map(([x, y, z], idx) => (
        <group key={`nmai-${idx}`} position={[x, y, z]} rotation={[0.3, idx * 0.6, 0.2]} scale={[0.25, 0.25, 0.25]}>
          <mesh geometry={blossomGeo}>
            <meshStandardMaterial color="#ffd538" emissive="#f0ae18" emissiveIntensity={0.22} roughness={0.38} />
          </mesh>
        </group>
      ))}
      <group position={[0.24, 0.33, 0.08]} rotation={[0, -0.3, -0.14]}>
        <mesh position={[0, -0.05, 0]}>
          <boxGeometry args={[0.072, 0.105, 0.012]} />
          <meshStandardMaterial map={tagTex} roughness={0.42} />
        </mesh>
      </group>
    </group>
  );
}

// ============================================================================
// 3 & 4. BÁNH CHƯNG XANH & ĐÒN BÁNH TÉT
// ============================================================================
function BanhChungModel() {
  const plateGeo = useMemo(() => getCeramicPlateGeo(0.265), []);
  const cakeGeo = useMemo(() => getRoundedSlabGeometry(0.295, 0.115, 0.295, 0.032, 0.016), []);
  const leafTex = useMemo(() => getBanhChungLeafTexture(), []);
  const stickerTex = useMemo(
    () =>
      getCalligraphyTexture({
        bgColor: '#c81922',
        textColor: '#ffea94',
        text: 'Tết',
        borderColor: '#f5c64c',
        width: 128,
        height: 128,
        fontSize: 54,
      }),
    []
  );

  return (
    <group scale={[1.06, 1.06, 1.06]}>
      {/* Sculpted glossy red-gold ceramic plate */}
      <mesh geometry={plateGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#a61920" roughness={0.26} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.258, 0.007, 8, 28]} />
        <meshStandardMaterial color="#e8bc4c" metalness={0.65} roughness={0.28} />
      </mesh>

      {/* Pillowy rounded green Lá Dong cake */}
      <mesh geometry={cakeGeo} position={[0, 0.084, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={leafTex} roughness={0.48} />
      </mesh>

      {/* Red diamond "Tết" calligraphic sticker on top */}
      <mesh position={[0, 0.144, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
        <planeGeometry args={[0.095, 0.095]} />
        <meshStandardMaterial map={stickerTex} roughness={0.42} />
      </mesh>

      {/* Natural split bamboo ties (lạt giang) wrapping all sides */}
      {[-0.068, 0.068].map((off, idx) => (
        <group key={`tie-${idx}`}>
          <mesh position={[off, 0.085, 0]}>
            <boxGeometry args={[0.018, 0.122, 0.302]} />
            <meshStandardMaterial color="#f0e1be" roughness={0.68} />
          </mesh>
          <mesh position={[0, 0.085, off]}>
            <boxGeometry args={[0.302, 0.122, 0.018]} />
            <meshStandardMaterial color="#f0e1be" roughness={0.68} />
          </mesh>
        </group>
      ))}
      {/* Sculpted twisted bamboo knots on top intersections */}
      {[
        [-0.068, -0.068],
        [0.068, 0.068],
      ].map(([kx, kz], i) => (
        <mesh key={`knot-${i}`} position={[kx, 0.149, kz]} rotation={[0.2, 0.7, 0.1]}>
          <torusGeometry args={[0.015, 0.006, 6, 12]} />
          <meshStandardMaterial color="#e6d3a5" roughness={0.72} />
        </mesh>
      ))}
    </group>
  );
}

function BanhTetModel() {
  const plateGeo = useMemo(() => getCeramicPlateGeo(0.27), []);
  const rollGeo = useMemo(() => getBanhTetRollGeo(), []);
  const leafTex = useMemo(() => getBanhChungLeafTexture(), []);
  const sliceTex = useMemo(() => getBanhTetSliceTexture(), []);

  return (
    <group scale={[1.08, 1.08, 1.08]}>
      <mesh geometry={plateGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#ae1c22" roughness={0.26} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.262, 0.007, 8, 28]} />
        <meshStandardMaterial color="#e8bc4c" metalness={0.65} roughness={0.28} />
      </mesh>

      {/* Sculpted pinched banana-leaf Bánh Tét log */}
      <group position={[-0.02, 0.106, -0.025]} rotation={[0, 0.24, Math.PI / 2]}>
        <mesh geometry={rollGeo} castShadow receiveShadow>
          <meshStandardMaterial map={leafTex} roughness={0.5} />
        </mesh>
        {/* 4 snug bamboo tie rings nested into waist grooves */}
        {[-0.106, -0.036, 0.036, 0.106].map((y, idx) => (
          <mesh key={idx} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.081, 0.0075, 8, 20]} />
            <meshStandardMaterial color="#efe0bc" roughness={0.68} />
          </mesh>
        ))}
        {/* Folded green end caps */}
        {[-0.184, 0.184].map((ey, i) => (
          <mesh key={`cap-${i}`} position={[0, ey, 0]}>
            <cylinderGeometry args={[0.03, 0.042, 0.018, 8]} />
            <meshStandardMaterial color="#235739" roughness={0.65} />
          </mesh>
        ))}
      </group>

      {/* Two appetizing freshly cut Bánh Tét slices showing rice, mung bean & pork */}
      {[
        { pos: [0.115, 0.068, 0.095] as [number, number, number], rot: [Math.PI / 2 - 0.25, 0.12, -0.32] as [number, number, number] },
        { pos: [0.02, 0.056, 0.128] as [number, number, number], rot: [Math.PI / 2 - 0.45, -0.15, 0.2] as [number, number, number] },
      ].map((s, idx) => (
        <group key={`slice-${idx}`} position={s.pos} rotation={s.rot}>
          <mesh castShadow>
            <cylinderGeometry args={[0.068, 0.068, 0.034, 18]} />
            <meshStandardMaterial color="#2e6b43" roughness={0.58} />
          </mesh>
          <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.066, 18]} />
            <meshStandardMaterial map={sliceTex} roughness={0.48} />
          </mesh>
          <mesh position={[0, -0.018, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.066, 18]} />
            <meshStandardMaterial map={sliceTex} roughness={0.48} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
// ============================================================================
// 5, 6, 7. BỘ ẤM TRÀ XUÂN, DƯA HẤU KHẮC PHÚC, KHAY MỨT TẾT
// ============================================================================
function BoAmTraModel() {
  const woodTex = useMemo(() => getWoodGrainTexture('#5c341f', '#381d10', '#7a492d'), []);
  const porcelainTex = useMemo(() => getPorcelainBlueWhiteTexture('teapot'), []);

  const teapotBodyGeo = useMemo(
    () =>
      getCachedGeo('teapot:body', () => {
        const pts = [
          new THREE.Vector2(0.002, 0.0),
          new THREE.Vector2(0.068, 0.0),
          new THREE.Vector2(0.095, 0.032),
          new THREE.Vector2(0.112, 0.088),
          new THREE.Vector2(0.104, 0.145),
          new THREE.Vector2(0.072, 0.178),
          new THREE.Vector2(0.056, 0.192),
          new THREE.Vector2(0.064, 0.198),
          new THREE.Vector2(0.002, 0.192),
        ];
        return new THREE.LatheGeometry(pts, 24);
      }),
    []
  );

  const spoutGeo = useMemo(
    () =>
      getCachedGeo('teapot:spout', () => {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.082, 0.085, 0),
          new THREE.Vector3(0.138, 0.11, 0),
          new THREE.Vector3(0.162, 0.165, 0),
          new THREE.Vector3(0.184, 0.185, 0),
        ]);
        return createTaperedBranchGeometry(curve, 14, 0.024, 0.012, 10);
      }),
    []
  );

  const handleGeo = useMemo(
    () =>
      getCachedGeo('teapot:handle', () => {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.078, 0.162, 0),
          new THREE.Vector3(-0.148, 0.168, 0),
          new THREE.Vector3(-0.155, 0.092, 0),
          new THREE.Vector3(-0.088, 0.058, 0),
        ]);
        return new THREE.TubeGeometry(curve, 16, 0.0125, 8, false);
      }),
    []
  );

  const teacupGeo = useMemo(
    () =>
      getCachedGeo('teacup:flared', () => {
        const pts = [
          new THREE.Vector2(0.002, 0.0),
          new THREE.Vector2(0.022, 0.0),
          new THREE.Vector2(0.032, 0.022),
          new THREE.Vector2(0.039, 0.048),
          new THREE.Vector2(0.036, 0.05),
          new THREE.Vector2(0.028, 0.012),
          new THREE.Vector2(0.002, 0.01),
        ];
        return new THREE.LatheGeometry(pts, 16);
      }),
    []
  );

  return (
    <group scale={[1.08, 1.08, 1.08]}>
      {/* Carved rosewood tea tray (khay trà) with raised mitered rim */}
      <mesh position={[0, 0.018, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.45, 0.036, 0.33]} />
        <meshStandardMaterial map={woodTex} roughness={0.44} />
      </mesh>
      {/* Raised mitered frame rails */}
      {[
        { pos: [0, 0.042, 0.158] as [number, number, number], size: [0.46, 0.024, 0.022] as [number, number, number] },
        { pos: [0, 0.042, -0.158] as [number, number, number], size: [0.46, 0.024, 0.022] as [number, number, number] },
        { pos: [-0.219, 0.042, 0] as [number, number, number], size: [0.022, 0.024, 0.33] as [number, number, number] },
        { pos: [0.219, 0.042, 0] as [number, number, number], size: [0.022, 0.024, 0.33] as [number, number, number] },
      ].map((r, i) => (
        <mesh key={`rail-${i}`} position={r.pos} castShadow>
          <boxGeometry args={r.size} />
          <meshStandardMaterial color="#3c2112" roughness={0.4} />
        </mesh>
      ))}
      {/* Brass corner inlay brackets */}
      {[
        [-0.222, 0.044, -0.16],
        [0.222, 0.044, -0.16],
        [-0.222, 0.044, 0.16],
        [0.222, 0.044, 0.16],
      ].map(([x, y, z], i) => (
        <mesh key={`br-${i}`} position={[x, y, z]}>
          <boxGeometry args={[0.026, 0.028, 0.026]} />
          <meshStandardMaterial color="#e0b248" metalness={0.72} roughness={0.26} />
        </mesh>
      ))}

      {/* Sculpted Bát Tràng blue-and-white porcelain teapot */}
      <group position={[-0.085, 0.036, -0.015]} rotation={[0, -0.35, 0]}>
        <mesh geometry={teapotBodyGeo} castShadow>
          <meshStandardMaterial map={porcelainTex} roughness={0.14} metalness={0.05} />
        </mesh>
        <mesh geometry={spoutGeo} castShadow>
          <meshStandardMaterial color="#f7f4ec" roughness={0.16} metalness={0.04} />
        </mesh>
        <mesh geometry={handleGeo} castShadow>
          <meshStandardMaterial color="#f7f4ec" roughness={0.16} metalness={0.04} />
        </mesh>
        {/* Fitted domed lid with cobalt lotus-bud knob */}
        <mesh position={[0, 0.2, 0]} scale={[1, 0.55, 1]}>
          <sphereGeometry args={[0.058, 16, 12]} />
          <meshStandardMaterial color="#f7f4ec" roughness={0.16} />
        </mesh>
        <mesh position={[0, 0.236, 0]}>
          <sphereGeometry args={[0.018, 12, 10]} />
          <meshStandardMaterial color="#1f4c8f" roughness={0.2} />
        </mesh>
      </group>

      {/* 4 delicate porcelain teacups on matching saucers with amber lotus tea */}
      {[
        [0.105, 0.038, -0.078],
        [0.148, 0.038, 0.018],
        [0.052, 0.038, 0.082],
        [0.145, 0.038, 0.102],
      ].map(([x, y, z], idx) => (
        <group key={idx} position={[x, y, z]}>
          {/* Tiny porcelain saucer */}
          <mesh position={[0, 0.004, 0]} receiveShadow>
            <cylinderGeometry args={[0.046, 0.034, 0.008, 16]} />
            <meshStandardMaterial color="#f7f4ec" roughness={0.18} />
          </mesh>
          <mesh geometry={teacupGeo} position={[0, 0.007, 0]} castShadow>
            <meshStandardMaterial color="#faf7f0" roughness={0.16} metalness={0.04} />
          </mesh>
          {/* Cobalt rim accent */}
          <mesh position={[0, 0.054, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.038, 0.0032, 6, 16]} />
            <meshStandardMaterial color="#1f4c8f" roughness={0.2} />
          </mesh>
          {/* Warm glossy amber lotus tea */}
          <mesh position={[0, 0.042, 0]}>
            <cylinderGeometry args={[0.033, 0.033, 0.005, 14]} />
            <meshStandardMaterial color="#d49532" roughness={0.12} metalness={0.08} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function DuaHauDoModel() {
  const tex = useMemo(() => getWatermelonTexture(), []);
  const standGeo = useMemo(() => getPedestalDishGeo(0.185), []);
  const leafGeo = useMemo(() => getLeafGeometry(), []);

  const melonGeo = useMemo(
    () =>
      getCachedGeo('watermelon:oval', () => {
        const pts = [
          new THREE.Vector2(0.002, -0.175),
          new THREE.Vector2(0.095, -0.165),
          new THREE.Vector2(0.155, -0.108),
          new THREE.Vector2(0.174, -0.015),
          new THREE.Vector2(0.168, 0.075),
          new THREE.Vector2(0.122, 0.148),
          new THREE.Vector2(0.055, 0.178),
          new THREE.Vector2(0.002, 0.184),
        ];
        return new THREE.LatheGeometry(pts, 28);
      }),
    []
  );

  const tendrilGeo = useMemo(
    () =>
      getCachedGeo('watermelon:tendril', () => {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0.015, 0.038, 0.012),
          new THREE.Vector3(0.048, 0.052, -0.012),
          new THREE.Vector3(0.032, 0.072, -0.032),
          new THREE.Vector3(0.068, 0.078, -0.006),
        ]);
        return createTaperedBranchGeometry(curve, 16, 0.011, 0.004, 6);
      }),
    []
  );

  return (
    <group scale={[1.05, 1.05, 1.05]}>
      {/* Ornate red-gold pedestal stand */}
      <mesh geometry={standGeo} scale={[1, 0.65, 1]} castShadow receiveShadow>
        <meshStandardMaterial color="#a61820" roughness={0.28} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.064, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.178, 0.008, 8, 24]} />
        <meshStandardMaterial color="#e8bc4c" metalness={0.68} roughness={0.26} />
      </mesh>

      {/* Glossy sculpted emerald watermelon with crisp diamond "Phúc" plaque */}
      <mesh
        geometry={melonGeo}
        position={[0, 0.228, 0]}
        rotation={[0, Math.PI, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial map={tex} roughness={0.24} metalness={0.04} />
      </mesh>

      {/* Curly green vine tendril + sculpted leaf */}
      <group position={[0, 0.405, 0]}>
        <mesh geometry={tendrilGeo} castShadow>
          <meshStandardMaterial color="#446e2e" roughness={0.65} />
        </mesh>
        <mesh
          geometry={leafGeo}
          position={[-0.01, 0.012, 0.008]}
          rotation={[0.48, -0.4, 1.15]}
          scale={[0.8, 0.8, 0.8]}
          castShadow
        >
          <meshStandardMaterial color="#478c34" roughness={0.46} />
        </mesh>
      </group>
    </group>
  );
}

function HopMutTetModel() {
  return (
    <group scale={[1.1, 1.1, 1.1]}>
      {/* Stepped dark-gold pedestal base */}
      <mesh position={[0, 0.014, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.215, 0.23, 0.028, 6]} />
        <meshStandardMaterial color="#6e1016" roughness={0.32} />
      </mesh>
      {/* Glossy hexagonal crimson lacquered box */}
      <mesh position={[0, 0.066, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.228, 0.212, 0.086, 6]} />
        <meshStandardMaterial color="#b31820" roughness={0.2} metalness={0.1} />
      </mesh>
      {/* Gleaming gold upper trim rim */}
      <mesh position={[0, 0.112, 0]}>
        <cylinderGeometry args={[0.234, 0.234, 0.016, 6]} />
        <meshStandardMaterial color="#e8bc4c" metalness={0.72} roughness={0.22} />
      </mesh>
      {/* Recessed warm cream interior floor */}
      <mesh position={[0, 0.114, 0]}>
        <cylinderGeometry args={[0.205, 0.205, 0.01, 6]} />
        <meshStandardMaterial color="#f6e7c8" roughness={0.55} />
      </mesh>

      {/* Crisp radial gold-lacquered compartment dividers (6 petals + center ring) */}
      <mesh position={[0, 0.125, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.066, 0.007, 6, 18]} />
        <meshStandardMaterial color="#c99334" metalness={0.62} roughness={0.28} />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const ang = (i * Math.PI) / 3 + Math.PI / 6;
        return (
          <mesh
            key={`div-${i}`}
            position={[Math.cos(ang) * 0.134, 0.124, Math.sin(ang) * 0.134]}
            rotation={[0, -ang, 0]}
          >
            <boxGeometry args={[0.135, 0.022, 0.01]} />
            <meshStandardMaterial color="#c99334" metalness={0.62} roughness={0.28} />
          </mesh>
        );
      })}

      {/* Center well: Cluster of glossy red watermelon seeds (hạt dưa) & golden lotus seeds */}
      {[
        [0, 0.132, 0, '#d42026'],
        [0.024, 0.128, 0.018, '#e8292f'],
        [-0.022, 0.128, 0.02, '#c81c22'],
        [0.018, 0.129, -0.024, '#f2c144'],
        [-0.02, 0.128, -0.018, '#d92228'],
      ].map(([x, y, z, col], i) => (
        <mesh key={`c-${i}`} position={[x as number, y as number, z as number]} scale={[1.25, 0.55, 0.85]}>
          <sphereGeometry args={[0.022, 8, 6]} />
          <meshStandardMaterial color={col as string} roughness={0.28} />
        </mesh>
      ))}

      {/* 6 outer wells with rich distinct Vietnamese mứt Tết clusters */}
      {[
        { ang: 0, colors: ['#fff4dc', '#f9c2ce', '#fff0cf'] }, // Mứt dừa (coconut ribbons)
        { ang: Math.PI / 3, colors: ['#f2a52c', '#e68c1e', '#f7be4a'] }, // Mứt gừng (ginger)
        { ang: (2 * Math.PI) / 3, colors: ['#f77816', '#e6630c', '#ff942e'] }, // Mứt quất (kumquat)
        { ang: Math.PI, colors: ['#eef5e4', '#d7e8c5', '#f7faef'] }, // Mứt bí (winter melon)
        { ang: (4 * Math.PI) / 3, colors: ['#d93238', '#eb4b46', '#c2232b'] }, // Mứt dâu / cà rốt
        { ang: (5 * Math.PI) / 3, colors: ['#e3b25d', '#cc9541', '#f0c778'] }, // Hạt điều (cashews)
      ].map((well, wIdx) => {
        const cx = Math.cos(well.ang) * 0.132;
        const cz = Math.sin(well.ang) * 0.132;
        return (
          <group key={`well-${wIdx}`} position={[cx, 0.128, cz]}>
            {[
              [-0.02, 0.005, -0.016, 0.024, well.colors[0]],
              [0.022, 0.004, -0.012, 0.023, well.colors[1]],
              [0.0, 0.01, 0.018, 0.025, well.colors[2]],
              [0.004, 0.016, -0.002, 0.021, well.colors[0]],
            ].map(([ox, oy, oz, r, col], pIdx) => (
              <mesh
                key={pIdx}
                position={[ox as number, oy as number, oz as number]}
                rotation={[pIdx * 0.6, wIdx + pIdx, pIdx * 0.4]}
                scale={[1.18, 0.72, 0.92]}
                castShadow
              >
                <sphereGeometry args={[r as number, 10, 8]} />
                <meshStandardMaterial color={col as string} roughness={0.38} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

// ============================================================================
// 8, 9, 10. BÌNH GỐM HOA LỘC, THỎI VÀNG TÀI LỘC, MÈO THẦN TÀI
// ============================================================================
function BinhHoaLocModel() {
  const porcelainTex = useMemo(() => getPorcelainBlueWhiteTexture('vase'), []);
  const blossomGeo = useMemo(() => getCuppedBlossomGeometry(), []);
  const leafGeo = useMemo(() => getLeafGeometry(), []);

  const vaseGeo = useMemo(
    () =>
      getCachedGeo('vase:battrang', () => {
        const pts = [
          new THREE.Vector2(0.002, 0.0),
          new THREE.Vector2(0.092, 0.0),
          new THREE.Vector2(0.088, 0.025),
          new THREE.Vector2(0.142, 0.115),
          new THREE.Vector2(0.162, 0.215),
          new THREE.Vector2(0.132, 0.305),
          new THREE.Vector2(0.068, 0.365),
          new THREE.Vector2(0.062, 0.435),
          new THREE.Vector2(0.095, 0.482),
          new THREE.Vector2(0.084, 0.488),
          new THREE.Vector2(0.05, 0.435),
          new THREE.Vector2(0.002, 0.41),
        ];
        return new THREE.LatheGeometry(pts, 28);
      }),
    []
  );

  const vaseBranches = useMemo(() => {
    const specs: THREE.Vector3[][] = [
      [new THREE.Vector3(0, 0.44, 0), new THREE.Vector3(-0.08, 0.62, 0.04), new THREE.Vector3(-0.18, 0.79, 0.08)],
      [new THREE.Vector3(0, 0.44, 0), new THREE.Vector3(0.09, 0.64, 0.02), new THREE.Vector3(0.2, 0.82, 0.05)],
      [new THREE.Vector3(0, 0.44, 0), new THREE.Vector3(-0.03, 0.68, -0.06), new THREE.Vector3(-0.07, 0.89, -0.09)],
      [new THREE.Vector3(0, 0.44, 0), new THREE.Vector3(0.05, 0.58, 0.11), new THREE.Vector3(0.14, 0.72, 0.16)],
      [new THREE.Vector3(0, 0.44, 0), new THREE.Vector3(-0.12, 0.56, -0.03), new THREE.Vector3(-0.22, 0.67, -0.04)],
    ];
    return specs.map((pts, idx) =>
      getCachedGeo(`vase:twig:${idx}`, () =>
        createTaperedBranchGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.015, 0.004, 6)
      )
    );
  }, []);

  const blossoms: Array<{
    pos: [number, number, number];
    rot: [number, number, number];
    col: string;
    s: number;
  }> = [
    { pos: [-0.14, 0.72, 0.07], rot: [0.3, -0.5, 0.2], col: '#f79ab4', s: 0.36 },
    { pos: [-0.2, 0.79, 0.09], rot: [0.2, -0.3, 0.5], col: '#ffd2e0', s: 0.34 },
    { pos: [-0.08, 0.66, 0.06], rot: [0.4, 0.2, -0.3], col: '#eb7597', s: 0.32 },
    { pos: [0.12, 0.7, 0.05], rot: [0.2, 0.5, -0.2], col: '#f79ab4', s: 0.38 },
    { pos: [0.21, 0.82, 0.06], rot: [0.3, 0.4, 0.4], col: '#ffd2e0', s: 0.34 },
    { pos: [0.16, 0.76, -0.02], rot: [-0.2, 0.8, 0.1], col: '#f79ab4', s: 0.3 },
    { pos: [-0.05, 0.82, -0.06], rot: [0.3, -0.2, 0.3], col: '#ffd2e0', s: 0.36 },
    { pos: [-0.08, 0.9, -0.08], rot: [0.1, 0.2, -0.4], col: '#f79ab4', s: 0.33 },
    { pos: [0.02, 0.86, -0.02], rot: [0.4, 0.3, 0.2], col: '#ffe1eb', s: 0.35 },
    { pos: [0.09, 0.64, 0.14], rot: [0.5, 0.3, -0.2], col: '#f79ab4', s: 0.35 },
    { pos: [0.16, 0.73, 0.17], rot: [0.3, 0.4, 0.2], col: '#ffd2e0', s: 0.32 },
    { pos: [-0.15, 0.61, -0.02], rot: [0.2, -0.7, 0.4], col: '#eb7597', s: 0.34 },
    { pos: [-0.23, 0.68, -0.03], rot: [0.3, -0.6, -0.2], col: '#ffd2e0', s: 0.32 },
    { pos: [0.01, 0.72, 0.09], rot: [0.35, 0.1, 0.1], col: '#f79ab4', s: 0.36 },
    { pos: [-0.09, 0.76, -0.04], rot: [0.2, -0.4, 0.5], col: '#ffd2e0', s: 0.3 },
    { pos: [0.07, 0.78, 0.08], rot: [0.4, 0.3, -0.3], col: '#eb7597', s: 0.32 },
  ];

  return (
    <group>
      {/* Carved rosewood ring stand */}
      <mesh position={[0, 0.018, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.115, 0.128, 0.036, 20]} />
        <meshStandardMaterial color="#3c2112" roughness={0.48} />
      </mesh>
      {/* Graceful Bát Tràng cobalt blue-and-white bottle vase */}
      <mesh geometry={vaseGeo} position={[0, 0.034, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={porcelainTex} roughness={0.14} metalness={0.05} />
      </mesh>
      <mesh position={[0, 0.516, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.09, 0.008, 8, 22]} />
        <meshStandardMaterial color="#1d447e" roughness={0.2} />
      </mesh>

      {/* Organic arching wooden peach blossom branches */}
      {vaseBranches.map((geo, idx) => (
        <mesh key={`br-${idx}`} geometry={geo} castShadow>
          <meshStandardMaterial color="#4e3020" roughness={0.82} />
        </mesh>
      ))}

      {/* Sculpted 5-petal peach blossoms + golden stamen centers */}
      {blossoms.map((b, idx) => (
        <group key={`fl-${idx}`} position={b.pos} rotation={b.rot} scale={[b.s, b.s, b.s]}>
          <mesh geometry={blossomGeo}>
            <meshStandardMaterial color={b.col} roughness={0.42} />
          </mesh>
          <mesh position={[0, 0, 0.025]}>
            <sphereGeometry args={[0.034, 8, 8]} />
            <meshStandardMaterial color="#f5b832" emissive="#e8a21a" emissiveIntensity={0.2} />
          </mesh>
        </group>
      ))}

      {/* Fresh spring leaf tips (lộc non) */}
      {[
        [-0.17, 0.74, 0.06, -0.9],
        [0.18, 0.77, 0.05, 0.85],
        [-0.04, 0.86, -0.06, -0.4],
        [0.13, 0.68, 0.14, 0.7],
      ].map(([x, y, z, rz], idx) => (
        <mesh
          key={`vlf-${idx}`}
          geometry={leafGeo}
          position={[x, y, z]}
          rotation={[0.25, idx * 0.8, rz]}
          scale={[0.52, 0.52, 0.52]}
        >
          <meshStandardMaterial color="#67a84f" roughness={0.48} />
        </mesh>
      ))}
    </group>
  );
}

function GoldSyceeIngot({
  pos,
  rotY = 0,
  scale = 1,
}: {
  pos: [number, number, number];
  rotY?: number;
  scale?: number;
}) {
  const boatGeo = useMemo(() => getSyceeBoatGeometry(), []);

  return (
    <group position={pos} rotation={[0, rotY, 0]} scale={[scale, scale, scale]}>
      {/* Upturned crescent gold boat hull (Kim Nguyên Bảo) */}
      <mesh geometry={boatGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#f5bd2e" metalness={0.92} roughness={0.16} />
      </mesh>
      {/* Plump glowing golden pearl nestled in center */}
      <mesh position={[0, 0.056, 0]} scale={[1.15, 0.92, 0.86]} castShadow>
        <sphereGeometry args={[0.046, 16, 14]} />
        <meshStandardMaterial color="#ffdf6e" metalness={0.94} roughness={0.12} />
      </mesh>
    </group>
  );
}

function ThoiVangTaiLocModel() {
  const plinthGeo = useMemo(() => getRoundedSlabGeometry(0.4, 0.052, 0.3, 0.045, 0.014), []);
  const brocadeTex = useMemo(() => getBrocadeTexture('#9e161d', '#f0c14b', 'cushion'), []);

  return (
    <group scale={[1.08, 1.08, 1.08]}>
      {/* Plush crimson-gold brocade display pillow plinth */}
      <mesh geometry={plinthGeo} position={[0, 0.026, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={brocadeTex} roughness={0.62} />
      </mesh>
      {/* Gold cord trim around plinth */}
      {[
        [-0.185, 0.026, 0.135],
        [0.185, 0.026, 0.135],
        [-0.185, 0.026, -0.135],
        [0.185, 0.026, -0.135],
      ].map(([x, y, z], i) => (
        <mesh key={`tas-${i}`} position={[x, y, z]}>
          <sphereGeometry args={[0.018, 8, 8]} />
          <meshStandardMaterial color="#f0bf48" metalness={0.75} roughness={0.24} />
        </mesh>
      ))}

      {/* Pyramid stack of 3 gleaming boat-shaped Kim Nguyên Bảo ingots */}
      <GoldSyceeIngot pos={[-0.088, 0.05, 0.015]} rotY={0.18} scale={1.05} />
      <GoldSyceeIngot pos={[0.088, 0.05, 0.015]} rotY={-0.18} scale={1.05} />
      <GoldSyceeIngot pos={[0, 0.125, -0.01]} rotY={0.05} scale={1.08} />

      {/* 3 ancient brass square-hole lucky coins (tiền xu cổ) at front */}
      {[
        [-0.06, 0.055, 0.105, 0.2],
        [0.01, 0.056, 0.115, -0.15],
        [0.072, 0.055, 0.102, 0.35],
      ].map(([x, y, z, rz], idx) => (
        <mesh key={`coin-${idx}`} position={[x, y, z]} rotation={[Math.PI / 2, 0, rz]} castShadow>
          <torusGeometry args={[0.024, 0.0085, 8, 16]} />
          <meshStandardMaterial color="#f2c042" metalness={0.88} roughness={0.2} />
        </mesh>
      ))}
    </group>
  );
}

function MeoThanTaiModel() {
  const pawRef = useRef<THREE.Group>(null);
  const faceTex = useMemo(() => getCatFaceTexture(), []);
  const cushionGeo = useMemo(() => getRoundedSlabGeometry(0.35, 0.068, 0.32, 0.05, 0.018), []);
  const cushionTex = useMemo(() => getBrocadeTexture('#b51a22', '#f2c652', 'cushion'), []);
  const kobanTex = useMemo(
    () =>
      getCalligraphyTexture({
        bgColor: '#f5c43d',
        textColor: '#9e1920',
        text: 'Tài\nLộc',
        borderColor: '#c98e1e',
        width: 128,
        height: 192,
        fontSize: 40,
      }),
    []
  );

  const catBodyGeo = useMemo(
    () =>
      getCachedGeo('cat:body', () => {
        const pts = [
          new THREE.Vector2(0.002, 0.0),
          new THREE.Vector2(0.118, 0.008),
          new THREE.Vector2(0.152, 0.065),
          new THREE.Vector2(0.156, 0.135),
          new THREE.Vector2(0.138, 0.215),
          new THREE.Vector2(0.102, 0.27),
          new THREE.Vector2(0.002, 0.285),
        ];
        return new THREE.LatheGeometry(pts, 24);
      }),
    []
  );

  const catHeadGeo = useMemo(
    () =>
      getCachedGeo('cat:head', () => {
        const pts = [
          new THREE.Vector2(0.002, -0.112),
          new THREE.Vector2(0.075, -0.106),
          new THREE.Vector2(0.132, -0.058),
          new THREE.Vector2(0.145, -0.005),
          new THREE.Vector2(0.138, 0.056),
          new THREE.Vector2(0.104, 0.104),
          new THREE.Vector2(0.045, 0.125),
          new THREE.Vector2(0.002, 0.128),
        ];
        return new THREE.LatheGeometry(pts, 26);
      }),
    []
  );

  useFrame(({ clock }) => {
    if (pawRef.current) {
      pawRef.current.rotation.x = -0.35 + Math.sin(clock.elapsedTime * 3.2) * 0.38;
    }
  });

  return (
    <group scale={[1.06, 1.06, 1.06]}>
      {/* Plush brocade lucky cushion with gold corner tassels */}
      <mesh geometry={cushionGeo} position={[0, 0.034, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={cushionTex} roughness={0.68} />
      </mesh>
      {[
        [-0.16, 0.032, 0.145],
        [0.16, 0.032, 0.145],
        [-0.16, 0.032, -0.145],
        [0.16, 0.032, -0.145],
      ].map(([x, y, z], i) => (
        <mesh key={`ctas-${i}`} position={[x, y, z]}>
          <sphereGeometry args={[0.018, 8, 8]} />
          <meshStandardMaterial color="#f2c44c" metalness={0.68} roughness={0.28} />
        </mesh>
      ))}

      {/* Sculpted plump glossy ceramic body */}
      <mesh geometry={catBodyGeo} position={[0, 0.065, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#fdf8ee" roughness={0.2} metalness={0.04} />
      </mesh>
      {/* Cute tucked front feet */}
      {[-0.085, 0.085].map((fx, i) => (
        <mesh key={`foot-${i}`} position={[fx, 0.095, 0.122]} scale={[1.05, 0.65, 1.25]} castShadow>
          <sphereGeometry args={[0.042, 12, 10]} />
          <meshStandardMaterial color="#fdf8ee" roughness={0.22} />
        </mesh>
      ))}
      {/* Curled lucky tail wrapping around back-left */}
      <mesh position={[-0.145, 0.13, -0.055]} rotation={[0.4, 0.3, 0.9]} castShadow>
        <capsuleGeometry args={[0.028, 0.09, 6, 10]} />
        <meshStandardMaterial color="#fdf8ee" roughness={0.24} />
      </mesh>

      {/* Red silk collar + scalloped bib + gleaming golden bell */}
      <mesh position={[0, 0.325, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.105, 0.018, 10, 22]} />
        <meshStandardMaterial color="#d42026" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.275, 0.125]} rotation={[-0.28, 0, 0]} scale={[1.25, 0.85, 0.35]}>
        <sphereGeometry args={[0.068, 12, 10]} />
        <meshStandardMaterial color="#c81b22" roughness={0.48} />
      </mesh>
      <mesh position={[0, 0.305, 0.132]}>
        <sphereGeometry args={[0.028, 14, 12]} />
        <meshStandardMaterial color="#f8c83c" metalness={0.9} roughness={0.14} />
      </mesh>

      {/* Left paw hugging golden Koban oval coin ("Tài Lộc") */}
      <group position={[-0.048, 0.195, 0.142]} rotation={[-0.1, 0.12, -0.1]}>
        <mesh castShadow>
          <boxGeometry args={[0.088, 0.132, 0.018]} />
          <meshStandardMaterial map={kobanTex} metalness={0.62} roughness={0.24} />
        </mesh>
      </group>
      <mesh position={[-0.118, 0.215, 0.115]} rotation={[0.2, 0.4, -0.5]} castShadow>
        <capsuleGeometry args={[0.032, 0.07, 8, 10]} />
        <meshStandardMaterial color="#fdf8ee" roughness={0.22} />
      </mesh>

      {/* Animated beckoning right lucky paw with soft pink pad */}
      <group ref={pawRef} position={[0.142, 0.265, 0.045]}>
        <mesh position={[0, 0.072, 0]} castShadow>
          <capsuleGeometry args={[0.038, 0.095, 8, 12]} />
          <meshStandardMaterial color="#fdf8ee" roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.115, 0.034]} scale={[1, 1.05, 0.45]}>
          <sphereGeometry args={[0.024, 10, 8]} />
          <meshStandardMaterial color="#f5a2b0" roughness={0.45} />
        </mesh>
      </group>

      {/* Adorable sculpted Maneki-Neko head with rounded pink-lined cat ears */}
      <group position={[0, 0.445, 0.01]}>
        <mesh geometry={catHeadGeo} rotation={[0, Math.PI, 0]} castShadow receiveShadow>
          <meshStandardMaterial map={faceTex} roughness={0.22} metalness={0.03} />
        </mesh>
        {/* Left & right soft rounded ceramic cat ears with pink inner triangles */}
        {[
          { x: -0.092, rz: 0.34, col: '#df6836' },
          { x: 0.092, rz: -0.34, col: '#fdf8ee' },
        ].map((ear, i) => (
          <group key={`ear-${i}`} position={[ear.x, 0.105, -0.005]} rotation={[0.08, 0, ear.rz]}>
            <mesh scale={[1.05, 1.0, 0.65]} castShadow>
              <coneGeometry args={[0.052, 0.098, 12]} />
              <meshStandardMaterial color={ear.col} roughness={0.26} />
            </mesh>
            <mesh position={[0, -0.008, 0.022]} scale={[0.72, 0.72, 0.45]}>
              <coneGeometry args={[0.038, 0.072, 10]} />
              <meshStandardMaterial color="#f5a6b5" roughness={0.42} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
// ============================================================================
// 11, 12, 13, 14. WALL DECORATIONS (CÂU ĐỐI, LỒNG ĐÈN, DÂY PHÁO, QUẠT GIẤY)
// ============================================================================
function CauDoiDoModel() {
  const leftTex = useMemo(
    () =>
      getCalligraphyTexture({
        bgColor: '#b8151c',
        textColor: '#ffe07a',
        text: 'Vạn\nSự\nNhư\nÝ',
        borderColor: '#ebb947',
        width: 192,
        height: 512,
        fontSize: 72,
        showSeal: true,
      }),
    []
  );
  const rightTex = useMemo(
    () =>
      getCalligraphyTexture({
        bgColor: '#b8151c',
        textColor: '#ffe07a',
        text: 'An\nKhang\nThịnh\nVượng',
        borderColor: '#ebb947',
        width: 192,
        height: 512,
        fontSize: 52,
        showSeal: true,
      }),
    []
  );

  return (
    <group>
      {[
        { x: -0.27, tex: leftTex },
        { x: 0.27, tex: rightTex },
      ].map((scroll, idx) => (
        <group key={idx} position={[scroll.x, 0, 0]}>
          {/* Triangular golden hanging cord & brass wall pin */}
          <mesh position={[0, 0.56, 0.008]}>
            <sphereGeometry args={[0.018, 10, 8]} />
            <meshStandardMaterial color="#e8bc4c" metalness={0.78} roughness={0.22} />
          </mesh>
          <mesh position={[-0.06, 0.505, 0.008]} rotation={[0, 0, -0.78]}>
            <cylinderGeometry args={[0.005, 0.005, 0.16, 6]} />
            <meshStandardMaterial color="#e8bc4c" metalness={0.6} roughness={0.32} />
          </mesh>
          <mesh position={[0.06, 0.505, 0.008]} rotation={[0, 0, 0.78]}>
            <cylinderGeometry args={[0.005, 0.005, 0.16, 6]} />
            <meshStandardMaterial color="#e8bc4c" metalness={0.6} roughness={0.32} />
          </mesh>

          {/* Silk brocade calligraphy banner */}
          <mesh castShadow>
            <boxGeometry args={[0.275, 0.9, 0.024]} />
            <meshStandardMaterial map={scroll.tex} roughness={0.45} />
          </mesh>

          {/* Turned rosewood rollers with gleaming brass end caps */}
          {[0.46, -0.46].map((ry, rIdx) => (
            <group key={`rol-${rIdx}`} position={[0, ry, 0.008]}>
              <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.022, 0.022, 0.34, 14]} />
                <meshStandardMaterial color="#422314" roughness={0.42} />
              </mesh>
              {[-0.178, 0.178].map((ex, eIdx) => (
                <mesh key={`ec-${eIdx}`} position={[ex, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.025, 0.025, 0.032, 12]} />
                  <meshStandardMaterial color="#ecc04c" metalness={0.8} roughness={0.22} />
                </mesh>
              ))}
            </group>
          ))}

          {/* Gold bead & layered silk tassel */}
          <mesh position={[0, -0.505, 0.008]}>
            <sphereGeometry args={[0.018, 10, 8]} />
            <meshStandardMaterial color="#ecc04c" metalness={0.75} roughness={0.24} />
          </mesh>
          <mesh position={[0, -0.605, 0.008]}>
            <cylinderGeometry args={[0.014, 0.032, 0.18, 12]} />
            <meshStandardMaterial color="#e6a628" roughness={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function LongDenTronModel() {
  const swayRef = useRef<THREE.Group>(null);
  const silkTex = useMemo(
    () => getLanternSilkTexture('#d41f24', '#f8ca59', 'Phúc'),
    []
  );

  const lanternGeo = useMemo(
    () =>
      getCachedGeo('lantern:round', () => {
        const pts = [
          new THREE.Vector2(0.002, -0.21),
          new THREE.Vector2(0.095, -0.205),
          new THREE.Vector2(0.185, -0.158),
          new THREE.Vector2(0.246, -0.072),
          new THREE.Vector2(0.258, 0.0),
          new THREE.Vector2(0.246, 0.072),
          new THREE.Vector2(0.185, 0.158),
          new THREE.Vector2(0.095, 0.205),
          new THREE.Vector2(0.002, 0.21),
        ];
        return new THREE.LatheGeometry(pts, 28);
      }),
    []
  );

  useFrame(({ clock }) => {
    if (swayRef.current) {
      swayRef.current.rotation.z = Math.sin(clock.elapsedTime * 1.45) * 0.045;
    }
  });

  return (
    <group ref={swayRef}>
      {/* Golden hanging cord + lucky red diamond knot */}
      <mesh position={[0, 0.34, 0]}>
        <cylinderGeometry args={[0.009, 0.009, 0.18, 8]} />
        <meshStandardMaterial color="#e8bc4c" metalness={0.75} roughness={0.24} />
      </mesh>
      <mesh position={[0, 0.265, 0]} rotation={[0, 0, Math.PI / 4]}>
        <boxGeometry args={[0.045, 0.045, 0.022]} />
        <meshStandardMaterial color="#cc1b22" roughness={0.45} />
      </mesh>

      {/* Sculpted glowing silk lantern body */}
      <mesh geometry={lanternGeo} castShadow>
        <meshStandardMaterial
          map={silkTex}
          emissive="#ba1810"
          emissiveIntensity={0.44}
          roughness={0.38}
        />
      </mesh>

      {/* Ornate tiered brass & dark-lacquer top and bottom collars */}
      {[0.215, -0.215].map((cy, idx) => (
        <group key={`cap-${idx}`} position={[0, cy, 0]}>
          <mesh>
            <cylinderGeometry args={[0.105, 0.118, 0.036, 18]} />
            <meshStandardMaterial color="#eab946" metalness={0.82} roughness={0.22} />
          </mesh>
          <mesh position={[0, idx === 0 ? 0.024 : -0.024, 0]}>
            <cylinderGeometry args={[0.072, 0.095, 0.024, 16]} />
            <meshStandardMaterial color="#4a2216" roughness={0.45} />
          </mesh>
        </group>
      ))}

      {/* Golden bead + lush flowing tassel */}
      <mesh position={[0, -0.272, 0]}>
        <sphereGeometry args={[0.026, 12, 10]} />
        <meshStandardMaterial color="#f5c64c" metalness={0.82} roughness={0.2} />
      </mesh>
      <mesh position={[0, -0.4, 0]}>
        <cylinderGeometry args={[0.016, 0.042, 0.24, 12]} />
        <meshStandardMaterial color="#e8a424" roughness={0.5} />
      </mesh>
    </group>
  );
}

function DayPhaoTetModel() {
  const sparkGroupRef = useRef<THREE.Group>(null);
  const plaqueTex = useMemo(
    () =>
      getCalligraphyTexture({
        bgColor: '#c41820',
        textColor: '#ffea94',
        text: 'Phúc',
        borderColor: '#f2c44c',
        width: 192,
        height: 192,
        fontSize: 66,
      }),
    []
  );

  useFrame(({ clock }) => {
    if (sparkGroupRef.current) {
      const t = clock.elapsedTime;
      const s = 0.86 + Math.sin(t * 15) * 0.28;
      sparkGroupRef.current.scale.setScalar(s);
      sparkGroupRef.current.rotation.z = t * 2.2;
    }
  });

  const rows = [-0.26, -0.18, -0.1, -0.02, 0.06, 0.14, 0.22];

  return (
    <group>
      {/* Golden hanging loop */}
      <mesh position={[0, 0.495, 0.018]}>
        <torusGeometry args={[0.032, 0.008, 8, 16]} />
        <meshStandardMaterial color="#ecc04c" metalness={0.8} roughness={0.22} />
      </mesh>
      {/* Ornate diamond brocade "Phúc" plaque */}
      <group position={[0, 0.365, 0.02]}>
        <mesh rotation={[0, 0, Math.PI / 4]} castShadow>
          <boxGeometry args={[0.21, 0.21, 0.028]} />
          <meshStandardMaterial color="#e8bc4c" metalness={0.74} roughness={0.24} />
        </mesh>
        <mesh position={[0, 0, 0.016]} rotation={[0, 0, Math.PI / 4]}>
          <planeGeometry args={[0.175, 0.175]} />
          <meshStandardMaterial map={plaqueTex} roughness={0.4} />
        </mesh>
      </group>

      {/* Central braided golden fuse cord */}
      <mesh position={[0, -0.02, 0.018]}>
        <cylinderGeometry args={[0.011, 0.011, 0.62, 8]} />
        <meshStandardMaterial color="#e6b23e" metalness={0.55} roughness={0.38} />
      </mesh>

      {/* 14 staggered gold-banded crimson firecrackers cascading naturally */}
      {rows.map((dy, idx) => (
        <group key={idx} position={[0, dy, 0.022]} rotation={[0, idx % 2 === 0 ? 0.16 : -0.16, 0]}>
          {[-1, 1].map((side) => (
            <group
              key={side}
              position={[side * 0.066, 0, 0]}
              rotation={[0.08 * side, 0, side * -0.52]}
            >
              <mesh castShadow>
                <cylinderGeometry args={[0.022, 0.022, 0.138, 12]} />
                <meshStandardMaterial color="#d42026" roughness={0.34} />
              </mesh>
              {/* Gold foil end bands */}
              <mesh position={[0, 0.052, 0]}>
                <cylinderGeometry args={[0.0235, 0.0235, 0.018, 12]} />
                <meshStandardMaterial color="#f5c64c" metalness={0.82} roughness={0.2} />
              </mesh>
              <mesh position={[0, -0.052, 0]}>
                <cylinderGeometry args={[0.0235, 0.0235, 0.018, 12]} />
                <meshStandardMaterial color="#f5c64c" metalness={0.82} roughness={0.2} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Multi-layered flickering spark cluster at bottom fuse */}
      <group ref={sparkGroupRef} position={[0, -0.35, 0.032]}>
        <mesh>
          <octahedronGeometry args={[0.044, 0]} />
          <meshStandardMaterial
            color="#fff7cc"
            emissive="#ffae24"
            emissiveIntensity={2.6}
            toneMapped={false}
          />
        </mesh>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const a = (i * Math.PI) / 3;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.058, Math.sin(a) * 0.058, 0.01]}>
              <sphereGeometry args={[0.014, 6, 6]} />
              <meshStandardMaterial
                color="#ffe680"
                emissive="#ff941a"
                emissiveIntensity={2.4}
                toneMapped={false}
              />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

function QuatGiayDoModel() {
  const fanGeo = useMemo(() => getPleatedFanGeometry(), []);
  const fanTex = useMemo(() => getFanArtTexture(), []);

  return (
    <group position={[0, -0.1, 0]}>
      {/* True 3D 18-pleat accordion silk paper fan catching crisp directional light */}
      <mesh geometry={fanGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={fanTex}
          side={THREE.DoubleSide}
          roughness={0.4}
          metalness={0.08}
        />
      </mesh>

      {/* 9 sculpted dark rosewood fan ribs fanning from center pivot */}
      {[-1.35, -1.02, -0.68, -0.34, 0, 0.34, 0.68, 1.02, 1.35].map((ang, idx) => (
        <mesh
          key={idx}
          position={[Math.sin(ang) * 0.135, Math.cos(ang) * 0.135, 0.022]}
          rotation={[0, 0, -ang]}
          castShadow
        >
          <boxGeometry args={[0.013, 0.27, 0.012]} />
          <meshStandardMaterial color="#422214" roughness={0.46} />
        </mesh>
      ))}

      {/* Gleaming brass pivot rivet + lucky red knot + beaded golden tassel */}
      <mesh position={[0, 0.005, 0.026]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.032, 0.032, 0.022, 14]} />
        <meshStandardMaterial color="#ecc04c" metalness={0.82} roughness={0.22} />
      </mesh>
      <mesh position={[0, -0.058, 0.022]} rotation={[0, 0, Math.PI / 4]}>
        <boxGeometry args={[0.048, 0.048, 0.018]} />
        <meshStandardMaterial color="#c91b22" roughness={0.45} />
      </mesh>
      <mesh position={[0, -0.105, 0.022]}>
        <sphereGeometry args={[0.019, 10, 8]} />
        <meshStandardMaterial color="#f2c44c" metalness={0.78} roughness={0.22} />
      </mesh>
      <mesh position={[0, -0.22, 0.022]}>
        <cylinderGeometry args={[0.014, 0.034, 0.21, 12]} />
        <meshStandardMaterial color="#d42026" roughness={0.48} />
      </mesh>
    </group>
  );
}

// ============================================================================
// 15, 16. TREE ORNAMENTS (BAO LÌ XÌ ĐỎ / VÀNG, ĐÈN LỒNG HỘI AN)
// ============================================================================
function BaoLiXiModel({ gold = false }: { gold?: boolean }) {
  const tex = useMemo(
    () =>
      getCalligraphyTexture({
        bgColor: gold ? '#ebb942' : '#cc1c24',
        textColor: gold ? '#9c161e' : '#ffe382',
        text: gold ? 'Phúc' : 'Lộc',
        borderColor: gold ? '#b51a22' : '#f5c852',
        width: 192,
        height: 288,
        fontSize: 68,
        envelopeFlap: true,
      }),
    [gold]
  );

  return (
    <group scale={[1.22, 1.22, 1.22]}>
      {/* Lucky top hanging knot */}
      <mesh position={[0, 0.168, 0]} rotation={[0, 0, Math.PI / 4]}>
        <boxGeometry args={[0.032, 0.032, 0.016]} />
        <meshStandardMaterial color={gold ? '#c81c24' : '#f2c44c'} roughness={0.4} />
      </mesh>
      {/* Crisp brocade lucky envelope */}
      <mesh castShadow>
        <boxGeometry args={[0.195, 0.295, 0.024]} />
        <meshStandardMaterial
          map={tex}
          roughness={gold ? 0.24 : 0.36}
          metalness={gold ? 0.68 : 0.12}
        />
      </mesh>
      {/* Embossed circular medallion seal */}
      <mesh position={[0, 0.082, 0.014]}>
        <cylinderGeometry args={[0.032, 0.032, 0.006, 16]} />
        <meshStandardMaterial
          color={gold ? '#b51a22' : '#f7cb52'}
          metalness={0.75}
          roughness={0.22}
        />
      </mesh>
      {/* Bead & flowing silk tassel */}
      <mesh position={[0, -0.165, 0]}>
        <sphereGeometry args={[0.016, 10, 8]} />
        <meshStandardMaterial color={gold ? '#c81c24' : '#f5c64c'} metalness={0.7} roughness={0.24} />
      </mesh>
      <mesh position={[0, -0.24, 0]}>
        <cylinderGeometry args={[0.012, 0.026, 0.13, 10]} />
        <meshStandardMaterial color={gold ? '#c81b23' : '#f2bc42'} roughness={0.5} />
      </mesh>
    </group>
  );
}

function LongDenHoiAnModel() {
  const silkTex = useMemo(
    () => getLanternSilkTexture('#f28632', '#ffe285'),
    []
  );

  const hoiAnGeo = useMemo(
    () =>
      getCachedGeo('lantern:hoian-lotus', () => {
        // Traditional Hội An sculpted garlic-bulb / lotus silk lantern silhouette
        const pts = [
          new THREE.Vector2(0.002, -0.19),
          new THREE.Vector2(0.056, -0.184),
          new THREE.Vector2(0.112, -0.128),
          new THREE.Vector2(0.155, -0.032),
          new THREE.Vector2(0.152, 0.055),
          new THREE.Vector2(0.105, 0.135),
          new THREE.Vector2(0.052, 0.182),
          new THREE.Vector2(0.002, 0.19),
        ];
        return new THREE.LatheGeometry(pts, 20);
      }),
    []
  );

  return (
    <group scale={[1.22, 1.22, 1.22]}>
      <mesh geometry={hoiAnGeo} castShadow>
        <meshStandardMaterial
          map={silkTex}
          emissive="#ff9f3c"
          emissiveIntensity={0.76}
          roughness={0.36}
        />
      </mesh>
      {/* Carved wood & brass collars */}
      {[0.192, -0.192].map((cy, idx) => (
        <group key={`hcap-${idx}`} position={[0, cy, 0]}>
          <mesh>
            <cylinderGeometry args={[0.058, 0.068, 0.034, 14]} />
            <meshStandardMaterial color="#eab946" metalness={0.8} roughness={0.22} />
          </mesh>
          <mesh position={[0, idx === 0 ? 0.02 : -0.02, 0]}>
            <cylinderGeometry args={[0.038, 0.052, 0.02, 12]} />
            <meshStandardMaterial color="#422114" roughness={0.48} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, -0.238, 0]}>
        <sphereGeometry args={[0.02, 10, 8]} />
        <meshStandardMaterial color="#f2c44c" metalness={0.78} roughness={0.22} />
      </mesh>
      <mesh position={[0, -0.335, 0]}>
        <cylinderGeometry args={[0.012, 0.028, 0.175, 10]} />
        <meshStandardMaterial color="#d42026" roughness={0.5} />
      </mesh>
    </group>
  );
}

// ============================================================================
// PROCEDURAL ITEM DISPATCHER & INTERACTIVE WRAPPER
// ============================================================================
function ProceduralTetItem({ itemType }: { itemType: TetItemId }) {
  switch (itemType) {
    case 'ong-ba-quay-quan':
      return <OngBaQuayQuanModel />;
    case 'bo-me-don-xuan':
      return <BoMeDonXuanModel />;
    case 'em-be-ao-dai':
      return <EmBeAoDaiModel />;
    case 'banh-chung':
      return <BanhChungModel />;
    case 'banh-tet':
      return <BanhTetModel />;
    case 'bo-am-tra':
      return <BoAmTraModel />;
    case 'dua-hau-do':
      return <DuaHauDoModel />;
    case 'hop-mut-tet':
      return <HopMutTetModel />;
    case 'mam-ngu-qua-bac':
      return <MamNguQuaBacModel />;
    case 'mam-ngu-qua-nam':
      return <MamNguQuaNamModel />;
    case 'binh-hoa-loc':
      return <BinhHoaLocModel />;
    case 'thoi-vang-tai-loc':
      return <ThoiVangTaiLocModel />;
    case 'meo-than-tai':
      return <MeoThanTaiModel />;
    case 'cau-doi-do':
      return <CauDoiDoModel />;
    case 'long-den-tron':
      return <LongDenTronModel />;
    case 'day-phao-tet':
      return <DayPhaoTetModel />;
    case 'quat-giay-do':
      return <QuatGiayDoModel />;
    case 'bao-li-xi':
      return <BaoLiXiModel />;
    case 'li-xi-vang':
      return <BaoLiXiModel gold />;
    case 'long-den-hoi-an':
      return <LongDenHoiAnModel />;
  }
}

export function TetItemMesh({
  wish,
  placement,
  slot,
  isSelected,
  alwaysShowBadge = false,
  peekBadge = false,
  previewMode = false,
  onSelectWish,
  onIntentWish,
}: TetItemMeshProps) {
  const outerGroupRef = useRef<THREE.Group>(null);
  const swayGroupRef = useRef<THREE.Group>(null);
  const popProgressRef = useRef(0);
  const [hovered, setHovered] = useState(false);
  const touchBadgeTimerRef = useRef<number | null>(null);
  const lastPointerTypeRef = useRef<string>('mouse');

  useEffect(() => {
    return () => {
      if (touchBadgeTimerRef.current !== null) {
        window.clearTimeout(touchBadgeTimerRef.current);
        touchBadgeTimerRef.current = null;
      }
    };
  }, []);
  const shouldShowBadge =
    !previewMode && (hovered || isSelected || alwaysShowBadge || peekBadge);
  const [badgeEntered, setBadgeEntered] = useState(false);

  useEffect(() => {
    if (shouldShowBadge) {
      const enterTimer = window.setTimeout(() => {
        setBadgeEntered(true);
      }, 0);
      return () => window.clearTimeout(enterTimer);
    }
    const exitTimer = window.setTimeout(() => {
      setBadgeEntered(false);
    }, 520);
    return () => window.clearTimeout(exitTimer);
  }, [shouldShowBadge]);

  const mountBadge = !previewMode && (shouldShowBadge || badgeEntered);
  const showBadgeOpaque = shouldShowBadge && badgeEntered;

  const meta = TET_ITEM_MAP[placement.itemType];
  const isTreeOrnament = placement.isTreeOrnament;
  const targetScale =
    slot.scale *
    (isTreeOrnament && meta.primaryGroup !== 'tree' ? 0.72 : 1) *
    (isSelected ? 1.12 : hovered ? 1.07 : 1);

  const swayPhase = useMemo(() => slot.index * 0.91 + 0.35, [slot.index]);

  useFrame(({ clock }, delta) => {
    const outer = outerGroupRef.current;
    if (outer) {
      if (popProgressRef.current < 1) {
        popProgressRef.current = Math.min(1, popProgressRef.current + delta * 3.1);
      }
      const p = popProgressRef.current;
      const overshoot = p < 1 ? 1 + Math.sin(p * Math.PI) * 0.16 * (1 - p) : 1;
      const currentScale = targetScale * p * overshoot;
      outer.scale.setScalar(Math.max(0.001, currentScale));
    }

    const sway = swayGroupRef.current;
    if (sway && isTreeOrnament) {
      const t = clock.elapsedTime;
      sway.rotation.z = Math.sin(t * 1.45 + swayPhase) * 0.085;
      sway.rotation.x = Math.cos(t * 1.12 + swayPhase) * 0.04;
    }
  });

  useEffect(() => {
    if (!hovered) return;
    document.body.style.cursor = 'pointer';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  const isTouchInteraction = () => {
    if (lastPointerTypeRef.current === 'touch') {
      return true;
    }
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return window.matchMedia('(hover: none), (pointer: coarse)').matches;
    }
    return false;
  };

  const showTouchBadge = () => {
    if (touchBadgeTimerRef.current !== null) {
      window.clearTimeout(touchBadgeTimerRef.current);
    }
    setHovered(true);
    touchBadgeTimerRef.current = window.setTimeout(() => {
      setHovered(false);
      touchBadgeTimerRef.current = null;
    }, 3200);
  };

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    // On mobile/touch, only reveal the sender name badge like desktop hover (do not open the wish modal)
    if (isTouchInteraction()) {
      showTouchBadge();
      return;
    }
    onSelectWish?.(wish);
  };

  const handlePointerOver = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    lastPointerTypeRef.current = event.nativeEvent.pointerType;
    if (event.nativeEvent.pointerType === 'touch') {
      return;
    }
    setHovered(true);
    onIntentWish?.(wish);
  };

  const handlePointerDown = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    lastPointerTypeRef.current = event.nativeEvent.pointerType;
    if (event.nativeEvent.pointerType !== 'touch') {
      onIntentWish?.(wish);
    }
  };

  const handlePointerOut = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    if (event.nativeEvent.pointerType === 'touch') {
      return;
    }
    setHovered(false);
  };

  const proceduralNode = <ProceduralTetItem itemType={placement.itemType} />;

  const modelContent = meta.glbPath ? (
    <GlbErrorBoundary fallback={proceduralNode}>
      <Suspense fallback={proceduralNode}>
        <GlbModel path={meta.glbPath} />
      </Suspense>
    </GlbErrorBoundary>
  ) : (
    proceduralNode
  );

  const badgeY =
    slot.group === 'family'
      ? 2.28
      : slot.group === 'shelf'
        ? 0.85
        : slot.group === 'wall'
          ? 0.72
          : slot.group === 'tree'
            ? 0.48
            : 0.68;

  const shortSender =
    wish.senderName.length > 16
      ? `${wish.senderName.slice(0, 15)}…`
      : wish.senderName;

  return (
    <group
      position={slot.position}
      rotation={slot.rotation}
      onClick={handleClick}
      onPointerDown={handlePointerDown}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      <group ref={outerGroupRef} scale={[0.001, 0.001, 0.001]}>
        <group ref={swayGroupRef}>
          {isTreeOrnament && (
            <mesh position={[0, 0.28, 0]}>
              <cylinderGeometry args={[0.006, 0.006, 0.36, 6]} />
              <meshStandardMaterial color="#e8bc4a" metalness={0.72} roughness={0.28} />
            </mesh>
          )}

          {modelContent}

          <mesh visible={false} position={[0, slot.group === 'family' ? 0.92 : 0.14, 0]}>
            <sphereGeometry args={[isTreeOrnament ? 0.34 : 0.44, 8, 8]} />
            <meshBasicMaterial />
          </mesh>

          {(isSelected || hovered) && slot.group !== 'wall' && (
            <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.3, 0.38, 24]} />
              <meshBasicMaterial
                color={isSelected ? '#ffd54f' : '#ffe599'}
                transparent
                opacity={isSelected ? 0.9 : 0.6}
                side={THREE.DoubleSide}
              />
            </mesh>
          )}
        </group>

        {mountBadge && (
          <Html
            position={[0, badgeY, 0]}
            center
            distanceFactor={14}
            zIndexRange={[10, 0]}
            style={{ pointerEvents: 'none' }}
          >
            <div
              className={`max-w-[92px] truncate whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold shadow-md backdrop-blur-sm transition-all duration-500 sm:max-w-none sm:px-2.5 sm:text-[11px] ${
                showBadgeOpaque ? 'opacity-100' : 'opacity-0'
              } ${
                isSelected
                  ? 'scale-110 border-amber-400 bg-red-800/95 text-amber-100'
                  : alwaysShowBadge
                    ? 'border-amber-300/95 bg-[#fff8e7]/96 text-[#6b211a] ring-1 ring-amber-300/45'
                    : 'border-amber-300/80 bg-[#fff8e7]/92 text-[#6b211a]'
              }`}
            >
              {shortSender}
            </div>
          </Html>
        )}
      </group>
    </group>
  );
}

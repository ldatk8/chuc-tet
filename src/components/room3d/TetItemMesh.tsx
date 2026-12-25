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

export interface TetItemMeshProps {
  wish: PublicWishDTO;
  placement: WishPlacementDTO;
  slot: RoomSlot;
  isSelected: boolean;
  previewMode?: boolean;
  onSelectWish?: (wish: PublicWishDTO) => void;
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

// === PROCEDURAL CANVAS TEXTURES ===

function createCalligraphyTexture(
  bgColor: string,
  textColor: string,
  text: string,
  borderColor?: string,
  width = 256,
  height = 256,
  fontSize = 112
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, width, height);

    if (borderColor) {
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = Math.max(6, Math.round(Math.min(width, height) * 0.04));
      ctx.strokeRect(10, 10, width - 20, height - 20);
    }

    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${fontSize}px Georgia, "Times New Roman", serif`;

    const lines = text.split('\n');
    const lineHeight = fontSize * 1.12;
    const startY = height / 2 - ((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, startY + idx * lineHeight);
    });
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPomeloLocTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createRadialGradient(
      size * 0.42,
      size * 0.36,
      14,
      size * 0.5,
      size * 0.5,
      size * 0.62
    );
    grad.addColorStop(0, '#e33238');
    grad.addColorStop(0.55, '#b81a21');
    grad.addColorStop(1, '#7f0d14');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle citrus peel dimples
    ctx.fillStyle = 'rgba(255, 220, 180, 0.06)';
    for (let i = 0; i < 110; i += 1) {
      const px = ((i * 73) % size);
      const py = ((i * 137) % size);
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Golden embossed "Lộc" on front equator
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold italic 68px Georgia, "Times New Roman", serif';
    ctx.fillStyle = 'rgba(90, 20, 10, 0.45)';
    ctx.fillText('Lộc', size / 2 + 2, size / 2 + 4);
    ctx.fillStyle = '#f8d262';
    ctx.fillText('Lộc', size / 2, size / 2);
    ctx.strokeStyle = '#ffebb0';
    ctx.lineWidth = 1.5;
    ctx.strokeText('Lộc', size / 2, size / 2);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createWatermelonTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#2d6a3e';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#1b4528';
    for (let x = 0; x < w; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + 8, h * 0.33, x - 6, h * 0.66, x + 4, h);
      ctx.lineTo(x + 14, h);
      ctx.bezierCurveTo(x + 4, h * 0.66, x + 18, h * 0.33, x + 10, 0);
      ctx.closePath();
      ctx.fill();
    }

    // Red diamond "Phúc" sticker
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#c81d25';
    ctx.fillRect(-20, -20, 40, 40);
    ctx.strokeStyle = '#f4c95d';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-17, -17, 34, 34);
    ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = '#ffe58f';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText('Phúc', 0, 1);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCuteFaceTexture(
  skinColor: string,
  withBeard = false,
  withGlasses = false
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = skinColor;
    ctx.fillRect(0, 0, size, size);

    // Rosy cheeks
    ctx.fillStyle = 'rgba(235, 118, 112, 0.45)';
    ctx.beginPath();
    ctx.ellipse(38, 74, 10, 6, 0, 0, Math.PI * 2);
    ctx.ellipse(90, 74, 10, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Smiling eyes
    ctx.fillStyle = '#2d1c16';
    ctx.beginPath();
    ctx.arc(46, 56, 5, 0, Math.PI * 2);
    ctx.arc(82, 56, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(47.5, 54.5, 1.8, 0, Math.PI * 2);
    ctx.arc(83.5, 54.5, 1.8, 0, Math.PI * 2);
    ctx.fill();

    if (withGlasses) {
      ctx.strokeStyle = '#6c5233';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(46, 56, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(82, 56, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(57, 56);
      ctx.lineTo(71, 56);
      ctx.stroke();
    }

    // Warm smile
    ctx.strokeStyle = '#8e3b36';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(64, 70, 12, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    if (withBeard) {
      ctx.fillStyle = '#f2f0ec';
      ctx.beginPath();
      ctx.moveTo(46, 86);
      ctx.quadraticCurveTo(64, 118, 82, 86);
      ctx.quadraticCurveTo(64, 96, 46, 86);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(54, 79, 9, 3.5, -0.2, 0, Math.PI * 2);
      ctx.ellipse(74, 79, 9, 3.5, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createVaseBlueWhiteTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#f7f4ec';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1d447e';
    ctx.fillRect(0, 8, w, 12);
    ctx.fillRect(0, h - 18, w, 10);
    for (let i = 0; i < 6; i += 1) {
      const cx = (i + 0.5) * (w / 6);
      ctx.beginPath();
      ctx.arc(cx, h / 2, 12, 0, Math.PI * 2);
      ctx.fillStyle = '#245299';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, h / 2, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#f7f4ec';
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// === INDIVIDUAL STYLIZED LOW-POLY / CLAY MODELS ===

function MamNguQuaBacModel() {
  const pomeloTex = useMemo(() => createPomeloLocTexture(), []);
  const tagPhucLoc = useMemo(
    () => createCalligraphyTexture('#b81920', '#ffe078', 'Phúc\nLộc', '#e6b84c', 128, 192, 38),
    []
  );
  const tagAnKhang = useMemo(
    () => createCalligraphyTexture('#b81920', '#ffe078', 'An\nKhang', '#e6b84c', 128, 192, 36),
    []
  );

  useEffect(() => () => pomeloTex.dispose(), [pomeloTex]);
  useEffect(() => () => tagPhucLoc.dispose(), [tagPhucLoc]);
  useEffect(() => () => tagAnKhang.dispose(), [tagAnKhang]);

  const bananas = useMemo(
    () => [
      { x: -0.27, z: -0.06, rz: 0.42, rx: -0.22 },
      { x: -0.21, z: -0.14, rz: 0.34, rx: -0.34 },
      { x: -0.14, z: -0.19, rz: 0.22, rx: -0.44 },
      { x: -0.07, z: -0.22, rz: 0.1, rx: -0.48 },
      { x: 0.0, z: -0.23, rz: 0.0, rx: -0.5 },
      { x: 0.07, z: -0.22, rz: -0.1, rx: -0.48 },
      { x: 0.14, z: -0.19, rz: -0.22, rx: -0.44 },
      { x: 0.21, z: -0.14, rz: -0.34, rx: -0.34 },
      { x: 0.27, z: -0.06, rz: -0.42, rx: -0.22 },
    ],
    []
  );

  return (
    <group>
      {/* Glossy crimson tray base */}
      <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.37, 0.27, 0.08, 22]} />
        <meshStandardMaterial color="#a6141a" roughness={0.3} metalness={0.08} />
      </mesh>
      {/* Glossy crimson silk ribbon collar wrapped around tray */}
      <mesh position={[0, 0.068, 0]}>
        <torusGeometry args={[0.345, 0.028, 10, 28]} />
        <meshStandardMaterial color="#d42129" roughness={0.28} metalness={0.05} />
      </mesh>
      {/* Cute front bow knot */}
      <group position={[0, 0.072, 0.365]}>
        <mesh position={[-0.055, 0, 0]} rotation={[0, 0, 0.32]} scale={[1.2, 0.65, 0.55]}>
          <sphereGeometry args={[0.048, 10, 8]} />
          <meshStandardMaterial color="#e0242d" roughness={0.3} />
        </mesh>
        <mesh position={[0.055, 0, 0]} rotation={[0, 0, -0.32]} scale={[1.2, 0.65, 0.55]}>
          <sphereGeometry args={[0.048, 10, 8]} />
          <meshStandardMaterial color="#e0242d" roughness={0.3} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.028, 10, 8]} />
          <meshStandardMaterial color="#f0bc42" metalness={0.4} roughness={0.35} />
        </mesh>
        {/* Ribbon tails */}
        <mesh position={[-0.032, -0.05, 0.015]} rotation={[0.2, 0, -0.28]}>
          <boxGeometry args={[0.028, 0.09, 0.012]} />
          <meshStandardMaterial color="#c91c23" roughness={0.32} />
        </mesh>
        <mesh position={[0.032, -0.05, 0.015]} rotation={[0.2, 0, 0.28]}>
          <boxGeometry args={[0.028, 0.09, 0.012]} />
          <meshStandardMaterial color="#c91c23" roughness={0.32} />
        </mesh>
      </group>

      {/* Curved green banana bunch (nải chuối xanh) cradling back & sides */}
      {bananas.map((b, idx) => (
        <group
          key={idx}
          position={[b.x, 0.14, b.z]}
          rotation={[b.rx, 0, b.rz]}
        >
          <mesh position={[0, 0.11, 0]} castShadow>
            <capsuleGeometry args={[0.04, 0.19, 6, 10]} />
            <meshStandardMaterial color={idx % 2 === 0 ? '#5c9c31' : '#6db038'} roughness={0.48} />
          </mesh>
          {/* Dark banana tip */}
          <mesh position={[0, 0.23, 0]}>
            <sphereGeometry args={[0.014, 6, 6]} />
            <meshStandardMaterial color="#2f2419" roughness={0.9} />
          </mesh>
        </group>
      ))}

      {/* Star fruit: Large glossy crimson-red pomelo (bưởi đỏ tiến vua) with golden "Lộc" */}
      <group position={[0, 0.255, 0.015]}>
        <mesh rotation={[0, -Math.PI / 2, 0]} scale={[1, 0.94, 1]} castShadow>
          <sphereGeometry args={[0.175, 22, 18]} />
          <meshStandardMaterial map={pomeloTex} roughness={0.28} metalness={0.04} />
        </mesh>
        {/* Fresh green leafy citrus stem on top */}
        <mesh position={[0, 0.185, 0]} rotation={[0.12, 0, -0.08]}>
          <cylinderGeometry args={[0.01, 0.014, 0.075, 8]} />
          <meshStandardMaterial color="#4b7c2b" roughness={0.65} />
        </mesh>
        <mesh position={[0.058, 0.195, 0.01]} rotation={[0.35, 0.2, -0.58]} scale={[1.3, 0.22, 0.6]}>
          <sphereGeometry args={[0.055, 10, 8]} />
          <meshStandardMaterial color="#3c822c" roughness={0.5} />
        </mesh>
        <mesh position={[-0.052, 0.205, -0.015]} rotation={[-0.25, -0.3, 0.68]} scale={[1.2, 0.22, 0.55]}>
          <sphereGeometry args={[0.048, 10, 8]} />
          <meshStandardMaterial color="#4f9937" roughness={0.5} />
        </mesh>
      </group>

      {/* Plump golden-yellow pear (left front) */}
      <group position={[-0.195, 0.165, 0.115]}>
        <mesh castShadow>
          <sphereGeometry args={[0.072, 12, 10]} />
          <meshStandardMaterial color="#e8c43c" roughness={0.38} />
        </mesh>
        <mesh position={[0, 0.055, 0]} scale={[0.75, 1, 0.75]}>
          <sphereGeometry args={[0.055, 10, 8]} />
          <meshStandardMaterial color="#e8c43c" roughness={0.38} />
        </mesh>
      </group>

      {/* Blush-red apple (right front) */}
      <mesh position={[0.19, 0.165, 0.115]} castShadow>
        <sphereGeometry args={[0.072, 12, 10]} />
        <meshStandardMaterial color="#d43f3a" roughness={0.34} />
      </mesh>

      {/* 4 bright orange tangerines (quýt) */}
      {[
        [-0.095, 0.135, 0.205, 0.052],
        [0.088, 0.135, 0.205, 0.05],
        [-0.24, 0.265, 0.0, 0.046],
        [0.24, 0.265, 0.0, 0.046],
      ].map(([x, y, z, r], idx) => (
        <mesh key={idx} position={[x, y, z]} scale={[1, 0.88, 1]} castShadow>
          <sphereGeometry args={[r, 12, 10]} />
          <meshStandardMaterial color="#f57c16" roughness={0.42} />
        </mesh>
      ))}

      {/* Clusters of tiny yellow apricot blossoms (hoa mai) */}
      {[
        [-0.15, 0.36, -0.05],
        [-0.09, 0.41, -0.08],
        [0.14, 0.37, -0.04],
        [0.2, 0.32, 0.04],
        [0.01, 0.43, 0.08],
      ].map(([x, y, z], idx) => (
        <mesh key={`mai-${idx}`} position={[x, y, z]}>
          <dodecahedronGeometry args={[0.026, 0]} />
          <meshStandardMaterial color="#ffd538" emissive="#f4b41a" emissiveIntensity={0.22} roughness={0.45} />
        </mesh>
      ))}

      {/* Two miniature hanging red-gold calligraphy tags ("Phúc Lộc", "An Khang") */}
      <group position={[-0.25, 0.34, 0.1]} rotation={[0, 0.25, 0.16]}>
        <mesh position={[0, 0.04, 0]}>
          <cylinderGeometry args={[0.004, 0.004, 0.08, 4]} />
          <meshStandardMaterial color="#f0c04a" metalness={0.5} />
        </mesh>
        <mesh position={[0, -0.055, 0]}>
          <boxGeometry args={[0.075, 0.11, 0.012]} />
          <meshStandardMaterial map={tagPhucLoc} roughness={0.5} />
        </mesh>
      </group>
      <group position={[0.25, 0.34, 0.1]} rotation={[0, -0.25, -0.16]}>
        <mesh position={[0, 0.04, 0]}>
          <cylinderGeometry args={[0.004, 0.004, 0.08, 4]} />
          <meshStandardMaterial color="#f0c04a" metalness={0.5} />
        </mesh>
        <mesh position={[0, -0.055, 0]}>
          <boxGeometry args={[0.075, 0.11, 0.012]} />
          <meshStandardMaterial map={tagAnKhang} roughness={0.5} />
        </mesh>
      </group>
    </group>
  );
}

function MamNguQuaNamModel() {
  return (
    <group>
      {/* Red ribbon lacquered tray */}
      <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.35, 0.26, 0.08, 20]} />
        <meshStandardMaterial color="#a81d22" roughness={0.32} />
      </mesh>
      <mesh position={[0, 0.068, 0]}>
        <torusGeometry args={[0.33, 0.022, 8, 24]} />
        <meshStandardMaterial color="#e6b84c" metalness={0.45} roughness={0.35} />
      </mesh>
      {/* Green coconut (Dừa) */}
      <mesh position={[-0.09, 0.21, -0.07]} castShadow>
        <sphereGeometry args={[0.14, 14, 12]} />
        <meshStandardMaterial color="#4a8032" roughness={0.6} />
      </mesh>
      {/* Custard apple (Mãng cầu) */}
      <mesh position={[0.12, 0.175, -0.05]} castShadow>
        <dodecahedronGeometry args={[0.1, 1]} />
        <meshStandardMaterial color="#679e43" roughness={0.78} />
      </mesh>
      {/* Golden papaya / mango (Đu đủ / Xoài) */}
      <mesh position={[0.04, 0.19, 0.12]} rotation={[0.25, 0.2, 0.72]} castShadow>
        <capsuleGeometry args={[0.068, 0.14, 6, 10]} />
        <meshStandardMaterial color="#f5a623" roughness={0.38} />
      </mesh>
      <mesh position={[-0.17, 0.145, 0.1]} rotation={[0.1, 0, -0.5]} castShadow>
        <capsuleGeometry args={[0.052, 0.1, 6, 8]} />
        <meshStandardMaterial color="#f8c83c" roughness={0.36} />
      </mesh>
      {/* Cluster of green figs (Sung) */}
      {[
        [0.19, 0.12, 0.1],
        [0.24, 0.11, 0.04],
        [0.16, 0.16, 0.14],
      ].map(([x, y, z], idx) => (
        <mesh key={idx} position={[x, y, z]} castShadow>
          <sphereGeometry args={[0.042, 10, 8]} />
          <meshStandardMaterial color="#618a39" roughness={0.55} />
        </mesh>
      ))}
    </group>
  );
}

function ChibiFigure({
  xOffset,
  robeColor,
  trimColor,
  hairColor,
  skinColor = '#f5cfb2',
  scale = 1,
  withBeard = false,
  withGlasses = false,
  hatStyle = 'none',
  holdingProp = 'none',
}: {
  xOffset: number;
  robeColor: string;
  trimColor: string;
  hairColor: string;
  skinColor?: string;
  scale?: number;
  withBeard?: boolean;
  withGlasses?: boolean;
  hatStyle?: 'none' | 'khan-dong' | 'bun';
  holdingProp?: 'none' | 'teacup' | 'lixi' | 'double-lixi';
}) {
  const faceTex = useMemo(
    () => createCuteFaceTexture(skinColor, withBeard, withGlasses),
    [skinColor, withBeard, withGlasses]
  );
  useEffect(() => () => faceTex.dispose(), [faceTex]);

  return (
    <group position={[xOffset, 0, 0]} scale={[scale, scale, scale]}>
      {/* Seated legs resting neatly on chair seat (y = 0.41) & shins down to floor */}
      <mesh position={[-0.07, 0.2, 0.2]} castShadow>
        <capsuleGeometry args={[0.048, 0.24, 6, 8]} />
        <meshStandardMaterial color="#f2ede4" roughness={0.78} />
      </mesh>
      <mesh position={[0.07, 0.2, 0.2]} castShadow>
        <capsuleGeometry args={[0.048, 0.24, 6, 8]} />
        <meshStandardMaterial color="#f2ede4" roughness={0.78} />
      </mesh>
      {/* Cute shoes */}
      <mesh position={[-0.07, 0.045, 0.24]} scale={[1, 0.6, 1.35]}>
        <sphereGeometry args={[0.052, 8, 8]} />
        <meshStandardMaterial color="#3c261c" roughness={0.6} />
      </mesh>
      <mesh position={[0.07, 0.045, 0.24]} scale={[1, 0.6, 1.35]}>
        <sphereGeometry args={[0.052, 8, 8]} />
        <meshStandardMaterial color="#3c261c" roughness={0.6} />
      </mesh>

      {/* Seated torso in traditional Áo Dài */}
      <mesh position={[0, 0.62, 0.0]} castShadow>
        <cylinderGeometry args={[0.135, 0.175, 0.44, 14]} />
        <meshStandardMaterial color={robeColor} roughness={0.65} />
      </mesh>
      {/* Gold collar / front festive lapel */}
      <mesh position={[0, 0.81, 0.02]}>
        <torusGeometry args={[0.095, 0.02, 8, 16]} />
        <meshStandardMaterial color={trimColor} roughness={0.42} metalness={0.3} />
      </mesh>
      <mesh position={[0, 0.62, 0.145]}>
        <boxGeometry args={[0.042, 0.32, 0.02]} />
        <meshStandardMaterial color={trimColor} roughness={0.45} metalness={0.3} />
      </mesh>

      {/* Arms */}
      <mesh position={[-0.175, 0.68, 0.08]} rotation={[-0.75, 0, 0.28]} castShadow>
        <capsuleGeometry args={[0.046, 0.18, 6, 8]} />
        <meshStandardMaterial color={robeColor} roughness={0.65} />
      </mesh>
      <mesh
        position={[0.175, holdingProp === 'double-lixi' ? 0.78 : 0.68, 0.08]}
        rotation={[holdingProp === 'double-lixi' ? -1.15 : -0.75, 0, -0.28]}
        castShadow
      >
        <capsuleGeometry args={[0.046, 0.18, 6, 8]} />
        <meshStandardMaterial color={robeColor} roughness={0.65} />
      </mesh>

      {/* Tiny hands */}
      <mesh position={[-0.14, holdingProp === 'double-lixi' ? 0.86 : 0.62, 0.21]}>
        <sphereGeometry args={[0.042, 8, 8]} />
        <meshStandardMaterial color={skinColor} roughness={0.65} />
      </mesh>
      <mesh position={[0.14, holdingProp === 'double-lixi' ? 0.86 : 0.62, 0.21]}>
        <sphereGeometry args={[0.042, 8, 8]} />
        <meshStandardMaterial color={skinColor} roughness={0.65} />
      </mesh>

      {/* Held festive props */}
      {holdingProp === 'teacup' && (
        <mesh position={[0.12, 0.66, 0.24]}>
          <cylinderGeometry args={[0.036, 0.028, 0.05, 10]} />
          <meshStandardMaterial color="#f5f1e6" roughness={0.3} />
        </mesh>
      )}
      {holdingProp === 'lixi' && (
        <mesh position={[0.12, 0.66, 0.25]} rotation={[-0.2, 0.1, -0.2]}>
          <boxGeometry args={[0.075, 0.11, 0.015]} />
          <meshStandardMaterial color="#d62828" roughness={0.45} />
        </mesh>
      )}
      {holdingProp === 'double-lixi' && (
        <>
          <mesh position={[-0.14, 0.94, 0.25]} rotation={[0, 0, 0.22]}>
            <boxGeometry args={[0.072, 0.11, 0.014]} />
            <meshStandardMaterial color="#d62828" roughness={0.42} />
          </mesh>
          <mesh position={[0.14, 0.94, 0.25]} rotation={[0, 0, -0.22]}>
            <boxGeometry args={[0.072, 0.11, 0.014]} />
            <meshStandardMaterial color="#d62828" roughness={0.42} />
          </mesh>
        </>
      )}

      {/* Cute chibi head with smiling CanvasTexture face */}
      <group position={[0, 0.98, 0.02]}>
        <mesh rotation={[0, -Math.PI / 2, 0]} castShadow>
          <sphereGeometry args={[0.17, 18, 16]} />
          <meshStandardMaterial map={faceTex} roughness={0.62} />
        </mesh>
        {/* Hair cap on back/top */}
        <mesh position={[0, 0.035, -0.035]} scale={[1.04, 0.96, 1.0]}>
          <sphereGeometry args={[0.168, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
          <meshStandardMaterial color={hairColor} roughness={0.78} />
        </mesh>
        {hatStyle === 'khan-dong' && (
          <mesh position={[0, 0.105, 0]} rotation={[Math.PI / 2 - 0.18, 0, 0]}>
            <torusGeometry args={[0.15, 0.042, 8, 18]} />
            <meshStandardMaterial color="#1d2d50" roughness={0.65} />
          </mesh>
        )}
        {hatStyle === 'bun' && (
          <mesh position={[0, 0.04, -0.17]}>
            <sphereGeometry args={[0.072, 10, 8]} />
            <meshStandardMaterial color={hairColor} roughness={0.8} />
          </mesh>
        )}
      </group>
    </group>
  );
}

function BanhChungModel() {
  return (
    <group>
      {/* Red ceramic serving plate */}
      <mesh position={[0, 0.022, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[0.25, 0.2, 0.044, 18]} />
        <meshStandardMaterial color="#a81d22" roughness={0.32} />
      </mesh>
      {/* Square green lá dong cake */}
      <mesh position={[0, 0.095, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.29, 0.11, 0.29]} />
        <meshStandardMaterial color="#2d6a4f" roughness={0.62} />
      </mesh>
      {/* White bamboo cross ties (lạt giang) */}
      <mesh position={[-0.06, 0.096, 0]}>
        <boxGeometry args={[0.02, 0.118, 0.298]} />
        <meshStandardMaterial color="#f0e4c8" roughness={0.7} />
      </mesh>
      <mesh position={[0.06, 0.096, 0]}>
        <boxGeometry args={[0.02, 0.118, 0.298]} />
        <meshStandardMaterial color="#f0e4c8" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.096, -0.06]}>
        <boxGeometry args={[0.298, 0.118, 0.02]} />
        <meshStandardMaterial color="#f0e4c8" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.096, 0.06]}>
        <boxGeometry args={[0.298, 0.118, 0.02]} />
        <meshStandardMaterial color="#f0e4c8" roughness={0.7} />
      </mesh>
    </group>
  );
}

function BanhTetModel() {
  return (
    <group>
      {/* Plate */}
      <mesh position={[0, 0.02, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[0.26, 0.21, 0.04, 18]} />
        <meshStandardMaterial color="#b32127" roughness={0.32} />
      </mesh>
      {/* Cylindrical banana-leaf roll */}
      <group position={[-0.02, 0.11, 0]} rotation={[0, 0.22, Math.PI / 2]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.082, 0.082, 0.34, 16]} />
          <meshStandardMaterial color="#3c7d48" roughness={0.62} />
        </mesh>
        {/* Bamboo ties */}
        {[-0.1, 0, 0.1].map((y, idx) => (
          <mesh key={idx} position={[0, y, 0]}>
            <torusGeometry args={[0.084, 0.008, 6, 16]} />
            <meshStandardMaterial color="#efe3c4" roughness={0.7} />
          </mesh>
        ))}
      </group>
      {/* Sliced piece revealing sticky rice & yellow mung bean */}
      <group position={[0.14, 0.06, 0.09]} rotation={[Math.PI / 2 - 0.15, 0, -0.3]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.068, 0.068, 0.04, 14]} />
          <meshStandardMaterial color="#e8efe1" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.021, 0]}>
          <cylinderGeometry args={[0.036, 0.036, 0.006, 12]} />
          <meshStandardMaterial color="#e8c341" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.024, 0]}>
          <cylinderGeometry args={[0.016, 0.016, 0.006, 8]} />
          <meshStandardMaterial color="#8d3f35" roughness={0.6} />
        </mesh>
      </group>
    </group>
  );
}

function BoAmTraModel() {
  return (
    <group>
      {/* Wooden tea tray */}
      <mesh position={[0, 0.022, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.42, 0.044, 0.3]} />
        <meshStandardMaterial color="#5c3621" roughness={0.5} />
      </mesh>
      {/* Blue-white ceramic teapot */}
      <group position={[-0.08, 0.125, -0.02]}>
        <mesh castShadow>
          <sphereGeometry args={[0.095, 14, 12]} />
          <meshStandardMaterial color="#f5f1e8" roughness={0.28} />
        </mesh>
        {/* Blue glaze band */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.091, 0.012, 6, 18]} />
          <meshStandardMaterial color="#214d8d" roughness={0.3} />
        </mesh>
        {/* Lid + knob */}
        <mesh position={[0, 0.085, 0]}>
          <sphereGeometry args={[0.045, 10, 8]} />
          <meshStandardMaterial color="#214d8d" roughness={0.28} />
        </mesh>
        {/* Spout */}
        <mesh position={[0.1, 0.02, 0]} rotation={[0, 0, -0.95]}>
          <cylinderGeometry args={[0.016, 0.024, 0.09, 8]} />
          <meshStandardMaterial color="#f5f1e8" roughness={0.3} />
        </mesh>
        {/* Handle */}
        <mesh position={[-0.1, 0.01, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.048, 0.012, 6, 12, Math.PI]} />
          <meshStandardMaterial color="#f5f1e8" roughness={0.3} />
        </mesh>
      </group>
      {/* 3 tiny ceramic teacups */}
      {[
        [0.11, 0.068, -0.07],
        [0.14, 0.068, 0.045],
        [0.05, 0.068, 0.075],
      ].map(([x, y, z], idx) => (
        <group key={idx} position={[x, y, z]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.036, 0.026, 0.048, 10]} />
            <meshStandardMaterial color="#f5f1e8" roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.02, 0]}>
            <cylinderGeometry args={[0.03, 0.03, 0.006, 10]} />
            <meshStandardMaterial color="#c9933b" roughness={0.25} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function DuaHauDoModel() {
  const tex = useMemo(() => createWatermelonTexture(), []);
  useEffect(() => () => tex.dispose(), [tex]);

  return (
    <group>
      {/* Carved red stand */}
      <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.16, 0.19, 0.06, 14]} />
        <meshStandardMaterial color="#a81d22" roughness={0.34} />
      </mesh>
      {/* Striped green watermelon with red diamond "Phúc" sticker */}
      <mesh position={[0, 0.21, 0]} rotation={[0, -Math.PI / 2, 0]} scale={[1, 1.06, 1]} castShadow>
        <sphereGeometry args={[0.17, 20, 16]} />
        <meshStandardMaterial map={tex} roughness={0.34} />
      </mesh>
      {/* Curly stem */}
      <mesh position={[0, 0.39, 0]} rotation={[0.15, 0, -0.25]}>
        <cylinderGeometry args={[0.012, 0.016, 0.06, 6]} />
        <meshStandardMaterial color="#3c612b" roughness={0.75} />
      </mesh>
    </group>
  );
}

function HopMutTetModel() {
  const candies: [number, number, string][] = [
    [0, 0, '#d62828'],
    [0.095, 0, '#f4a261'],
    [-0.095, 0, '#e9c46a'],
    [0.048, 0.082, '#e76f51'],
    [-0.048, 0.082, '#6a994e'],
    [0.048, -0.082, '#f77f00'],
    [-0.048, -0.082, '#fff0c2'],
  ];

  return (
    <group>
      {/* Hexagonal lacquered red/gold box */}
      <mesh position={[0, 0.052, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.215, 0.2, 0.104, 6]} />
        <meshStandardMaterial color="#a61920" roughness={0.28} metalness={0.08} />
      </mesh>
      {/* Gold rim */}
      <mesh position={[0, 0.104, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 0.018, 6]} />
        <meshStandardMaterial color="#e0b044" metalness={0.55} roughness={0.3} />
      </mesh>
      {/* Inner cream tray */}
      <mesh position={[0, 0.114, 0]}>
        <cylinderGeometry args={[0.19, 0.19, 0.01, 6]} />
        <meshStandardMaterial color="#f5e6c8" roughness={0.6} />
      </mesh>
      {/* Colorful candied fruits (mứt Tết) */}
      {candies.map(([x, z, color], idx) => (
        <mesh key={idx} position={[x, 0.128, z]} scale={[1.1, 0.65, 1]}>
          <sphereGeometry args={[0.042, 10, 8]} />
          <meshStandardMaterial color={color} roughness={0.48} />
        </mesh>
      ))}
    </group>
  );
}

function BinhHoaLocModel() {
  const tex = useMemo(() => createVaseBlueWhiteTexture(), []);
  useEffect(() => () => tex.dispose(), [tex]);

  return (
    <group>
      {/* Vase body */}
      <mesh position={[0, 0.19, 0]} castShadow>
        <sphereGeometry args={[0.15, 18, 14]} />
        <meshStandardMaterial map={tex} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.36, 0]} castShadow>
        <cylinderGeometry args={[0.072, 0.085, 0.18, 16]} />
        <meshStandardMaterial color="#f7f4ec" roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.45, 0]}>
        <torusGeometry args={[0.076, 0.016, 8, 16]} />
        <meshStandardMaterial color="#1d447e" roughness={0.28} />
      </mesh>
      {/* Spring blossom twigs */}
      <mesh position={[-0.04, 0.56, 0]} rotation={[0.1, 0, 0.25]}>
        <cylinderGeometry args={[0.012, 0.018, 0.34, 6]} />
        <meshStandardMaterial color="#593a27" roughness={0.85} />
      </mesh>
      <mesh position={[0.05, 0.58, 0.02]} rotation={[-0.12, 0, -0.3]}>
        <cylinderGeometry args={[0.01, 0.016, 0.38, 6]} />
        <meshStandardMaterial color="#593a27" roughness={0.85} />
      </mesh>
      {[
        [-0.09, 0.68, 0.03, '#f48fa8'],
        [-0.02, 0.72, -0.02, '#ffd1de'],
        [0.11, 0.7, 0.04, '#f48fa8'],
        [0.06, 0.62, 0.06, '#ffd54f'],
        [-0.05, 0.61, -0.05, '#ffd1de'],
      ].map(([x, y, z, col], idx) => (
        <mesh key={idx} position={[x as number, y as number, z as number]}>
          <dodecahedronGeometry args={[0.052, 0]} />
          <meshStandardMaterial color={col as string} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

function GoldIngot({ pos, rotY = 0 }: { pos: [number, number, number]; rotY?: number }) {
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <mesh castShadow scale={[1.4, 0.68, 0.78]}>
        <boxGeometry args={[0.14, 0.1, 0.11]} />
        <meshStandardMaterial color="#f5b82e" metalness={0.82} roughness={0.22} />
      </mesh>
      <mesh position={[0, 0.038, 0]} scale={[0.92, 0.85, 0.75]}>
        <sphereGeometry args={[0.068, 12, 10]} />
        <meshStandardMaterial color="#ffd55c" metalness={0.85} roughness={0.18} />
      </mesh>
    </group>
  );
}

function ThoiVangTaiLocModel() {
  return (
    <group>
      {/* Red velvet base */}
      <mesh position={[0, 0.02, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.38, 0.04, 0.28]} />
        <meshStandardMaterial color="#9e1b22" roughness={0.7} />
      </mesh>
      <GoldIngot pos={[-0.095, 0.072, 0.01]} rotY={0.14} />
      <GoldIngot pos={[0.095, 0.072, 0.01]} rotY={-0.14} />
      <GoldIngot pos={[0, 0.142, 0]} rotY={0.05} />
    </group>
  );
}

function MeoThanTaiModel() {
  const pawRef = useRef<THREE.Group>(null);
  const faceTex = useMemo(() => createCuteFaceTexture('#faf5eb'), []);
  useEffect(() => () => faceTex.dispose(), [faceTex]);

  useFrame(({ clock }) => {
    if (pawRef.current) {
      pawRef.current.rotation.x = -0.3 + Math.sin(clock.getElapsedTime() * 3.4) * 0.42;
    }
  });

  return (
    <group>
      {/* Red velvet cushion */}
      <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.32, 0.06, 0.3]} />
        <meshStandardMaterial color="#b51e24" roughness={0.78} />
      </mesh>
      {/* Chubby white body */}
      <mesh position={[0, 0.2, 0]} scale={[1, 1.05, 0.92]} castShadow>
        <sphereGeometry args={[0.145, 16, 14]} />
        <meshStandardMaterial color="#fbf6ec" roughness={0.32} />
      </mesh>
      {/* Red collar + gold bell */}
      <mesh position={[0, 0.31, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.1, 0.018, 8, 18]} />
        <meshStandardMaterial color="#d62828" roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.29, 0.115]}>
        <sphereGeometry args={[0.03, 10, 8]} />
        <meshStandardMaterial color="#f5bd38" metalness={0.8} roughness={0.22} />
      </mesh>
      {/* Animated waving lucky paw */}
      <group ref={pawRef} position={[0.135, 0.24, 0.04]}>
        <mesh position={[0, 0.08, 0]} castShadow>
          <capsuleGeometry args={[0.036, 0.1, 6, 8]} />
          <meshStandardMaterial color="#fbf6ec" roughness={0.32} />
        </mesh>
      </group>
      {/* Cute head */}
      <group position={[0, 0.4, 0.01]}>
        <mesh rotation={[0, -Math.PI / 2, 0]} castShadow>
          <sphereGeometry args={[0.125, 16, 14]} />
          <meshStandardMaterial map={faceTex} roughness={0.34} />
        </mesh>
        {/* Ears */}
        <mesh position={[-0.08, 0.1, 0]} rotation={[0, 0, 0.32]}>
          <coneGeometry args={[0.045, 0.085, 4]} />
          <meshStandardMaterial color="#fbf6ec" roughness={0.34} />
        </mesh>
        <mesh position={[0.08, 0.1, 0]} rotation={[0, 0, -0.32]}>
          <coneGeometry args={[0.045, 0.085, 4]} />
          <meshStandardMaterial color="#d62828" roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
}

function CauDoiDoModel() {
  const leftTex = useMemo(
    () => createCalligraphyTexture('#b5171e', '#f8d264', 'Vạn\nSự\nNhư\nÝ', '#e6b84c', 128, 384, 56),
    []
  );
  const rightTex = useMemo(
    () => createCalligraphyTexture('#b5171e', '#f8d264', 'An\nKhang\nThịnh\nVượng', '#e6b84c', 128, 384, 42),
    []
  );

  useEffect(() => () => leftTex.dispose(), [leftTex]);
  useEffect(() => () => rightTex.dispose(), [rightTex]);

  return (
    <group>
      {[
        { x: -0.22, tex: leftTex },
        { x: 0.22, tex: rightTex },
      ].map((scroll, idx) => (
        <group key={idx} position={[scroll.x, 0, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.26, 0.88, 0.025]} />
            <meshStandardMaterial map={scroll.tex} roughness={0.52} />
          </mesh>
          {/* Wooden top & bottom rollers */}
          <mesh position={[0, 0.45, 0.008]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.022, 0.022, 0.34, 10]} />
            <meshStandardMaterial color="#4a2b18" roughness={0.55} />
          </mesh>
          <mesh position={[0, -0.45, 0.008]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.022, 0.022, 0.34, 10]} />
            <meshStandardMaterial color="#4a2b18" roughness={0.55} />
          </mesh>
          {/* Tassel */}
          <mesh position={[0, -0.56, 0.008]}>
            <cylinderGeometry args={[0.015, 0.028, 0.16, 8]} />
            <meshStandardMaterial color="#e0a42b" roughness={0.55} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function LongDenTronModel() {
  return (
    <group>
      <mesh position={[0, 0.32, 0]}>
        <cylinderGeometry args={[0.01, 0.01, 0.18, 6]} />
        <meshStandardMaterial color="#e6b84c" metalness={0.5} />
      </mesh>
      <mesh scale={[1, 0.84, 1]} castShadow>
        <sphereGeometry args={[0.24, 18, 14]} />
        <meshStandardMaterial
          color="#cf2126"
          emissive="#ff5c28"
          emissiveIntensity={0.62}
          roughness={0.45}
        />
      </mesh>
      {/* Subtle gold ribs */}
      <mesh scale={[1.01, 0.85, 1.01]}>
        <sphereGeometry args={[0.24, 10, 8]} />
        <meshStandardMaterial color="#e6b84c" wireframe transparent opacity={0.35} />
      </mesh>
      {/* Gold caps */}
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.085, 0.12, 0.055, 12]} />
        <meshStandardMaterial color="#e6b84c" metalness={0.68} roughness={0.28} />
      </mesh>
      <mesh position={[0, -0.2, 0]}>
        <cylinderGeometry args={[0.12, 0.085, 0.055, 12]} />
        <meshStandardMaterial color="#e6b84c" metalness={0.68} roughness={0.28} />
      </mesh>
      <mesh position={[0, -0.35, 0]}>
        <cylinderGeometry args={[0.018, 0.036, 0.22, 8]} />
        <meshStandardMaterial color="#ebaa2a" roughness={0.55} />
      </mesh>
    </group>
  );
}

function DayPhaoTetModel() {
  const sparkRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (sparkRef.current) {
      const s = 0.85 + Math.sin(clock.getElapsedTime() * 14) * 0.35;
      sparkRef.current.scale.setScalar(s);
    }
  });

  return (
    <group>
      {/* Top golden diamond plaque */}
      <mesh position={[0, 0.34, 0.02]} rotation={[0, 0, Math.PI / 4]} castShadow>
        <boxGeometry args={[0.2, 0.2, 0.03]} />
        <meshStandardMaterial color="#e6b84c" metalness={0.55} roughness={0.3} />
      </mesh>
      {/* Firecracker cluster hanging down */}
      {[-0.22, -0.11, 0, 0.11, 0.22].map((dy, idx) => (
        <group key={idx} position={[0, dy, 0.02]}>
          <mesh position={[-0.065, 0, 0]} rotation={[0, 0, 0.42]} castShadow>
            <cylinderGeometry args={[0.024, 0.024, 0.14, 8]} />
            <meshStandardMaterial color="#d62828" roughness={0.42} />
          </mesh>
          <mesh position={[0.065, 0, 0]} rotation={[0, 0, -0.42]} castShadow>
            <cylinderGeometry args={[0.024, 0.024, 0.14, 8]} />
            <meshStandardMaterial color="#d62828" roughness={0.42} />
          </mesh>
        </group>
      ))}
      {/* Golden fuse spark at bottom */}
      <mesh ref={sparkRef} position={[0, -0.34, 0.03]}>
        <dodecahedronGeometry args={[0.045, 0]} />
        <meshStandardMaterial
          color="#fff1a8"
          emissive="#ffae24"
          emissiveIntensity={2.2}
        />
      </mesh>
    </group>
  );
}

function QuatGiayDoModel() {
  return (
    <group position={[0, -0.1, 0]}>
      {/* Pleated red semicircle fan */}
      <mesh rotation={[0, 0, 0]} castShadow>
        <circleGeometry args={[0.42, 18, 0, Math.PI]} />
        <meshStandardMaterial color="#b5171e" side={THREE.DoubleSide} roughness={0.48} />
      </mesh>
      {/* Outer gold border arc */}
      <mesh>
        <ringGeometry args={[0.37, 0.425, 22, 1, 0, Math.PI]} />
        <meshStandardMaterial color="#e6b84c" side={THREE.DoubleSide} metalness={0.48} roughness={0.32} />
      </mesh>
      {/* Wooden fan ribs */}
      {[-0.95, -0.48, 0, 0.48, 0.95].map((ang, idx) => (
        <mesh key={idx} position={[0, 0, 0.008]} rotation={[0, 0, ang]}>
          <boxGeometry args={[0.016, 0.42, 0.012]} />
          <meshStandardMaterial color="#4c2c1a" roughness={0.6} />
        </mesh>
      ))}
      {/* Hanging tassel */}
      <mesh position={[0, -0.14, 0.01]}>
        <cylinderGeometry args={[0.015, 0.028, 0.22, 8]} />
        <meshStandardMaterial color="#e6b84c" roughness={0.5} />
      </mesh>
    </group>
  );
}

function BaoLiXiModel({ gold = false }: { gold?: boolean }) {
  const tex = useMemo(
    () =>
      createCalligraphyTexture(
        gold ? '#e8bc4a' : '#cc1f26',
        gold ? '#9e1920' : '#ffe078',
        'Lộc',
        gold ? '#b51d23' : '#f2c852',
        128,
        192,
        52
      ),
    [gold]
  );
  useEffect(() => () => tex.dispose(), [tex]);

  return (
    <group>
      <mesh castShadow>
        <boxGeometry args={[0.19, 0.29, 0.024]} />
        <meshStandardMaterial map={tex} roughness={0.4} metalness={gold ? 0.55 : 0.08} />
      </mesh>
      {/* Gold flap seal */}
      <mesh position={[0, 0.08, 0.014]}>
        <circleGeometry args={[0.032, 12]} />
        <meshStandardMaterial color={gold ? '#b51d23' : '#f5c84c'} metalness={0.5} roughness={0.3} />
      </mesh>
      {/* Tassel */}
      <mesh position={[0, -0.21, 0]}>
        <cylinderGeometry args={[0.012, 0.024, 0.12, 8]} />
        <meshStandardMaterial color={gold ? '#c81d25' : '#f2c14e'} roughness={0.55} />
      </mesh>
    </group>
  );
}

function LongDenHoiAnModel() {
  return (
    <group>
      <mesh scale={[1, 1.18, 1]} castShadow>
        <sphereGeometry args={[0.15, 6, 10]} />
        <meshStandardMaterial
          color="#f48c42"
          emissive="#ff9f43"
          emissiveIntensity={0.72}
          roughness={0.42}
        />
      </mesh>
      <mesh position={[0, 0.17, 0]}>
        <cylinderGeometry args={[0.045, 0.068, 0.045, 6]} />
        <meshStandardMaterial color="#e6b84c" metalness={0.65} roughness={0.3} />
      </mesh>
      <mesh position={[0, -0.17, 0]}>
        <cylinderGeometry args={[0.068, 0.045, 0.045, 6]} />
        <meshStandardMaterial color="#e6b84c" metalness={0.65} roughness={0.3} />
      </mesh>
      <mesh position={[0, -0.28, 0]}>
        <cylinderGeometry args={[0.012, 0.025, 0.16, 8]} />
        <meshStandardMaterial color="#d62828" roughness={0.55} />
      </mesh>
    </group>
  );
}

function ProceduralTetItem({ itemType }: { itemType: TetItemId }) {
  switch (itemType) {
    case 'ong-ba-quay-quan':
      return (
        <group>
          <ChibiFigure
            xOffset={-0.19}
            robeColor="#1d3557"
            trimColor="#e6b84c"
            hairColor="#e9e7e3"
            withBeard
            withGlasses
            hatStyle="khan-dong"
            holdingProp="teacup"
            scale={0.94}
          />
          <ChibiFigure
            xOffset={0.19}
            robeColor="#6d2e46"
            trimColor="#e6b84c"
            hairColor="#e5e2dc"
            hatStyle="bun"
            holdingProp="lixi"
            scale={0.9}
          />
        </group>
      );
    case 'bo-me-don-xuan':
      return (
        <group>
          <ChibiFigure
            xOffset={-0.19}
            robeColor="#a61c22"
            trimColor="#f2c852"
            hairColor="#2b1f1a"
            holdingProp="teacup"
            scale={0.96}
          />
          <ChibiFigure
            xOffset={0.19}
            robeColor="#d63b3b"
            trimColor="#f7d56a"
            hairColor="#2b1f1a"
            hatStyle="bun"
            holdingProp="lixi"
            scale={0.92}
          />
        </group>
      );
    case 'em-be-ao-dai':
      return (
        <ChibiFigure
          xOffset={0}
          robeColor="#f5c02b"
          trimColor="#d62828"
          hairColor="#2a1d17"
          holdingProp="double-lixi"
          scale={0.82}
        />
      );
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
  previewMode = false,
  onSelectWish,
}: TetItemMeshProps) {
  const outerGroupRef = useRef<THREE.Group>(null);
  const swayGroupRef = useRef<THREE.Group>(null);
  const popProgressRef = useRef(0);
  const [hovered, setHovered] = useState(false);

  const meta = TET_ITEM_MAP[placement.itemType];
  const isTreeOrnament = placement.isTreeOrnament;
  const targetScale =
    slot.scale *
    (isTreeOrnament && meta.primaryGroup !== 'tree' ? 0.72 : 1) *
    (isSelected ? 1.12 : hovered ? 1.07 : 1);

  const swayPhase = useMemo(() => slot.index * 0.91 + 0.35, [slot.index]);

  // Smooth spring pop-in animation + gentle wind sway for tree ornaments
  useFrame(({ clock }, delta) => {
    const outer = outerGroupRef.current;
    if (outer) {
      if (popProgressRef.current < 1) {
        popProgressRef.current = Math.min(1, popProgressRef.current + delta * 3.1);
      }
      // Subtle overshoot elastic curve for festive pop-in
      const p = popProgressRef.current;
      const overshoot = p < 1 ? 1 + Math.sin(p * Math.PI) * 0.16 * (1 - p) : 1;
      const currentScale = targetScale * p * overshoot;
      outer.scale.setScalar(Math.max(0.001, currentScale));
    }

    const sway = swayGroupRef.current;
    if (sway && isTreeOrnament) {
      const t = clock.getElapsedTime();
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

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    onSelectWish?.(wish);
  };

  const handlePointerOver = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    setHovered(true);
  };

  const handlePointerOut = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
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

  // Badge vertical anchor tailored per group so sender tags float cleanly above items
  const badgeY =
    slot.group === 'family'
      ? 1.46
      : slot.group === 'wall'
        ? 0.68
        : slot.group === 'tree'
          ? 0.42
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
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      <group ref={outerGroupRef} scale={[0.001, 0.001, 0.001]}>
        <group ref={swayGroupRef}>
          {/* Thin golden hanging cord for tree ornaments */}
          {isTreeOrnament && (
            <mesh position={[0, 0.28, 0]}>
              <cylinderGeometry args={[0.006, 0.006, 0.36, 5]} />
              <meshStandardMaterial color="#e8bc4a" metalness={0.65} roughness={0.3} />
            </mesh>
          )}

          {modelContent}

          {/* Subtle golden halo ring when selected or hovered */}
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

        {/* Warm cream-and-gold sender name badge */}
        {!previewMode && (
          <Html
            position={[0, badgeY, 0]}
            center
            distanceFactor={14}
            zIndexRange={[10, 0]}
            style={{ pointerEvents: 'none' }}
          >
            <div
              className={`whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold shadow-md backdrop-blur-sm transition-transform ${
                isSelected
                  ? 'scale-110 border-amber-400 bg-red-800/95 text-amber-100'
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

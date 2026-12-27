'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  getBrocadeTexture,
  getCalligraphyTexture,
  getChibiFaceTexture,
  type ChibiFaceStyle,
} from './textures';

// ============================================================================
// CACHED SCULPTED CHIBI GEOMETRIES (0ms reuse)
// ============================================================================
let cachedHeadGeo: THREE.LatheGeometry | null = null;
let cachedMaleTorsoGeo: THREE.LatheGeometry | null = null;
let cachedFemaleTorsoGeo: THREE.LatheGeometry | null = null;
let cachedChildTorsoGeo: THREE.LatheGeometry | null = null;
let cachedFrontFlapGeo: THREE.BufferGeometry | null = null;

function getChibiHeadGeometry(): THREE.LatheGeometry {
  if (cachedHeadGeo) return cachedHeadGeo;
  // Soft Pixar chibi head profile: cute rounded chin, plump lower cheeks, smooth dome
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.002, -0.215),
    new THREE.Vector2(0.095, -0.206),
    new THREE.Vector2(0.188, -0.168),
    new THREE.Vector2(0.244, -0.105),
    new THREE.Vector2(0.262, -0.042), // plump lower cheeks
    new THREE.Vector2(0.256, 0.028),
    new THREE.Vector2(0.242, 0.102),
    new THREE.Vector2(0.205, 0.172),
    new THREE.Vector2(0.132, 0.222),
    new THREE.Vector2(0.048, 0.246),
    new THREE.Vector2(0.002, 0.25),
  ];
  cachedHeadGeo = new THREE.LatheGeometry(pts, 28);
  cachedHeadGeo.computeVertexNormals();
  return cachedHeadGeo;
}

function getTorsoGeometry(
  build: 'male' | 'female' | 'child'
): THREE.LatheGeometry {
  if (build === 'male') {
    if (cachedMaleTorsoGeo) return cachedMaleTorsoGeo;
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.004, 0.0),
      new THREE.Vector2(0.215, 0.015),
      new THREE.Vector2(0.225, 0.08),
      new THREE.Vector2(0.212, 0.19),
      new THREE.Vector2(0.204, 0.31),
      new THREE.Vector2(0.218, 0.415), // broad warm shoulders
      new THREE.Vector2(0.165, 0.478),
      new THREE.Vector2(0.095, 0.505),
      new THREE.Vector2(0.004, 0.515),
    ];
    cachedMaleTorsoGeo = new THREE.LatheGeometry(pts, 24);
    cachedMaleTorsoGeo.computeVertexNormals();
    return cachedMaleTorsoGeo;
  }

  if (build === 'female') {
    if (cachedFemaleTorsoGeo) return cachedFemaleTorsoGeo;
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.004, 0.0),
      new THREE.Vector2(0.21, 0.015),
      new THREE.Vector2(0.218, 0.085),
      new THREE.Vector2(0.168, 0.215), // graceful fitted Áo Dài waist
      new THREE.Vector2(0.186, 0.335),
      new THREE.Vector2(0.184, 0.41),
      new THREE.Vector2(0.132, 0.468),
      new THREE.Vector2(0.082, 0.495),
      new THREE.Vector2(0.004, 0.505),
    ];
    cachedFemaleTorsoGeo = new THREE.LatheGeometry(pts, 24);
    cachedFemaleTorsoGeo.computeVertexNormals();
    return cachedFemaleTorsoGeo;
  }

  if (cachedChildTorsoGeo) return cachedChildTorsoGeo;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.004, 0.0),
    new THREE.Vector2(0.205, 0.02),
    new THREE.Vector2(0.212, 0.11),
    new THREE.Vector2(0.196, 0.24),
    new THREE.Vector2(0.185, 0.35),
    new THREE.Vector2(0.142, 0.415),
    new THREE.Vector2(0.086, 0.445),
    new THREE.Vector2(0.004, 0.455),
  ];
  cachedChildTorsoGeo = new THREE.LatheGeometry(pts, 22);
  cachedChildTorsoGeo.computeVertexNormals();
  return cachedChildTorsoGeo;
}

/** Graceful curved Áo Dài front flap (tà áo trước) draping across lap & between knees */
function getAoDaiFrontFlapGeometry(): THREE.BufferGeometry {
  if (cachedFrontFlapGeo) return cachedFrontFlapGeo;

  const segY = 14;
  const segX = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Curve from lower waist (t=0) out over lap (t=0.4) and draping down between knees (t=1)
  for (let iy = 0; iy <= segY; iy += 1) {
    const t = iy / segY;
    let y: number;
    let z: number;
    if (t < 0.45) {
      const k = t / 0.45;
      y = 0.118 - k * 0.022;
      z = 0.165 + k * 0.22;
    } else {
      const k = (t - 0.45) / 0.55;
      y = 0.096 - k * 0.335;
      z = 0.385 + Math.sin(k * Math.PI * 0.58) * 0.028;
    }
    // Gently flares smoothly over knees toward silk hem
    const halfWidth = 0.098 + t * 0.058;

    for (let ix = 0; ix <= segX; ix += 1) {
      const u = ix / segX;
      const sx = u * 2 - 1;
      const x = sx * halfWidth;
      // Soft pillowy outward curve across width
      const zCurve = (1 - sx * sx) * 0.022;
      positions.push(x, y, z + zCurve);
      uvs.push(0.35 + u * 0.3, 1 - t);
    }
  }

  for (let iy = 0; iy < segY; iy += 1) {
    for (let ix = 0; ix < segX; ix += 1) {
      const a = iy * (segX + 1) + ix;
      const b = (iy + 1) * (segX + 1) + ix;
      const c = (iy + 1) * (segX + 1) + (ix + 1);
      const d = iy * (segX + 1) + (ix + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  cachedFrontFlapGeo = geo;
  return geo;
}

// ============================================================================
// MINIATURE HELD PROPS (TEACUP & LUCKY ENVELOPE)
// ============================================================================
function MiniPorcelainTeacup() {
  return (
    <group>
      <mesh castShadow>
        <cylinderGeometry args={[0.046, 0.03, 0.058, 16]} />
        <meshStandardMaterial color="#f7f4ec" roughness={0.18} metalness={0.05} />
      </mesh>
      <mesh position={[0, 0.026, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.045, 0.0045, 8, 18]} />
        <meshStandardMaterial color="#214c8c" roughness={0.22} />
      </mesh>
      <mesh position={[0, 0.022, 0]}>
        <cylinderGeometry args={[0.039, 0.039, 0.006, 14]} />
        <meshStandardMaterial color="#c99538" roughness={0.18} metalness={0.08} />
      </mesh>
    </group>
  );
}

function MiniLiXiEnvelope() {
  const tex = useMemo(
    () =>
      getCalligraphyTexture({
        bgColor: '#d12026',
        textColor: '#ffe078',
        text: 'Lộc',
        borderColor: '#f2c652',
        width: 128,
        height: 192,
        fontSize: 44,
        envelopeFlap: true,
      }),
    []
  );

  return (
    <group>
      <mesh castShadow>
        <boxGeometry args={[0.105, 0.155, 0.018]} />
        <meshStandardMaterial map={tex} roughness={0.38} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.042, 0.011]}>
        <circleGeometry args={[0.018, 12]} />
        <meshStandardMaterial color="#f5c84c" metalness={0.62} roughness={0.25} />
      </mesh>
    </group>
  );
}

// ============================================================================
// BESPOKE SCULPTED HAIRSTYLES & FACIAL SCULPTS
// ============================================================================
function HairAndAccessories({
  role,
  hairColor,
  trimColor,
}: {
  role: ChibiFaceStyle;
  hairColor: string;
  trimColor: string;
}) {
  if (role === 'grandpa') {
    return (
      <group>
        {/* Neat silver-white hair base & sideburns */}
        <mesh position={[0, 0.04, -0.03]} scale={[1.05, 0.96, 1.03]} castShadow>
          <sphereGeometry args={[0.256, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
          <meshStandardMaterial color={hairColor} roughness={0.78} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh
            key={`sb-${side}`}
            position={[side * 0.235, 0.005, 0.04]}
            scale={[0.38, 0.72, 0.62]}
          >
            <sphereGeometry args={[0.085, 10, 8]} />
            <meshStandardMaterial color={hairColor} roughness={0.8} />
          </mesh>
        ))}

        {/* Traditional Vietnamese layered pleated Khăn Đóng (navy silk turban) */}
        <group position={[0, 0.145, -0.008]} rotation={[-0.14, 0, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.228, 0.048, 12, 28]} />
            <meshStandardMaterial color="#1f375e" roughness={0.58} />
          </mesh>
          <mesh position={[0, 0.048, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.202, 0.04, 12, 26]} />
            <meshStandardMaterial color="#274370" roughness={0.56} />
          </mesh>
          <mesh position={[0, 0.082, 0]} castShadow>
            <cylinderGeometry args={[0.17, 0.2, 0.042, 24]} />
            <meshStandardMaterial color="#1a2f52" roughness={0.62} />
          </mesh>
          {/* Subtle golden brocade piping on front crease */}
          <mesh position={[0, -0.025, 0.004]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.255, 0.0085, 8, 28]} />
            <meshStandardMaterial color={trimColor} metalness={0.58} roughness={0.32} />
          </mesh>
        </group>

        {/* Bushy soft white 3D eyebrows */}
        {[-1, 1].map((side) => (
          <mesh
            key={`brow-${side}`}
            position={[side * 0.088, 0.062, 0.234]}
            rotation={[0.08, side * 0.25, side * -0.18]}
            scale={[1.45, 0.56, 0.55]}
          >
            <sphereGeometry args={[0.036, 10, 8]} />
            <meshStandardMaterial color="#f5f3ef" roughness={0.78} />
          </mesh>
        ))}

        {/* Sculpted fluffy white mustache & rounded goatee beard */}
        {[-1, 1].map((side) => (
          <mesh
            key={`stache-${side}`}
            position={[side * 0.048, -0.082, 0.244]}
            rotation={[0.12, side * 0.22, side * -0.35]}
            scale={[1.38, 0.65, 0.65]}
          >
            <sphereGeometry args={[0.042, 12, 10]} />
            <meshStandardMaterial color="#f6f4f0" roughness={0.76} />
          </mesh>
        ))}
        <mesh position={[0, -0.156, 0.212]} rotation={[0.25, 0, 0]} scale={[0.92, 1.32, 0.72]} castShadow>
          <sphereGeometry args={[0.072, 14, 12]} />
          <meshStandardMaterial color="#f2efe9" roughness={0.78} />
        </mesh>
      </group>
    );
  }

  if (role === 'grandma') {
    return (
      <group>
        {/* Voluminous silver-gray crown & back hair */}
        <mesh position={[0, 0.042, -0.028]} scale={[1.07, 1.0, 1.06]} castShadow>
          <sphereGeometry args={[0.262, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.66]} />
          <meshStandardMaterial color={hairColor} roughness={0.74} />
        </mesh>
        {/* Softly parted billowing silver front waves */}
        <mesh position={[-0.095, 0.148, 0.155]} rotation={[0.22, -0.32, 0.42]} scale={[1.38, 0.72, 0.85]} castShadow>
          <sphereGeometry args={[0.105, 14, 12]} />
          <meshStandardMaterial color="#e8e5e0" roughness={0.72} />
        </mesh>
        <mesh position={[0.095, 0.148, 0.155]} rotation={[0.22, 0.32, -0.42]} scale={[1.38, 0.72, 0.85]} castShadow>
          <sphereGeometry args={[0.105, 14, 12]} />
          <meshStandardMaterial color="#e8e5e0" roughness={0.72} />
        </mesh>
        {/* Soft side curls tucking neatly behind ears */}
        {[-1, 1].map((side) => (
          <mesh
            key={`gside-${side}`}
            position={[side * 0.235, 0.03, 0.035]}
            scale={[0.56, 0.92, 0.78]}
            castShadow
          >
            <sphereGeometry args={[0.095, 12, 10]} />
            <meshStandardMaterial color={hairColor} roughness={0.76} />
          </mesh>
        ))}
        {/* Neat traditional back hair bun + golden-jade hairpin */}
        <group position={[0, 0.078, -0.27]}>
          <mesh castShadow>
            <sphereGeometry args={[0.115, 16, 14]} />
            <meshStandardMaterial color={hairColor} roughness={0.74} />
          </mesh>
          <mesh rotation={[0, 0, 0.38]}>
            <cylinderGeometry args={[0.008, 0.008, 0.28, 8]} />
            <meshStandardMaterial color={trimColor} metalness={0.72} roughness={0.26} />
          </mesh>
          <mesh position={[-0.055, 0.125, 0]}>
            <sphereGeometry args={[0.024, 10, 8]} />
            <meshStandardMaterial color="#4ca67a" roughness={0.22} metalness={0.15} />
          </mesh>
        </group>
        {/* Delicate silver eyebrows */}
        {[-1, 1].map((side) => (
          <mesh
            key={`gbrow-${side}`}
            position={[side * 0.088, 0.062, 0.234]}
            rotation={[0.05, side * 0.25, side * -0.14]}
            scale={[1.3, 0.42, 0.42]}
          >
            <sphereGeometry args={[0.032, 10, 8]} />
            <meshStandardMaterial color="#d4cfc8" roughness={0.8} />
          </mesh>
        ))}
        {/* Tiny pearl stud earrings */}
        {[-1, 1].map((side) => (
          <mesh key={`pearl-${side}`} position={[side * 0.255, -0.055, 0.015]}>
            <sphereGeometry args={[0.02, 10, 8]} />
            <meshStandardMaterial color="#fffaf0" roughness={0.16} metalness={0.12} />
          </mesh>
        ))}
      </group>
    );
  }

  if (role === 'dad') {
    return (
      <group>
        {/* Sculpted full dark espresso hair crown & back */}
        <mesh position={[0, 0.045, -0.032]} scale={[1.06, 0.98, 1.05]} castShadow>
          <sphereGeometry args={[0.258, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
          <meshStandardMaterial color={hairColor} roughness={0.58} />
        </mesh>
        {/* Stylized side-parted pompadour top wave */}
        <mesh position={[0.035, 0.215, 0.075]} rotation={[0.18, -0.15, -0.14]} scale={[1.42, 0.72, 1.15]} castShadow>
          <sphereGeometry args={[0.135, 16, 14]} />
          <meshStandardMaterial color="#36241d" roughness={0.52} />
        </mesh>
        <mesh position={[-0.125, 0.18, 0.095]} rotation={[0.12, -0.35, 0.28]} scale={[1.05, 0.68, 0.95]} castShadow>
          <sphereGeometry args={[0.1, 14, 12]} />
          <meshStandardMaterial color={hairColor} roughness={0.56} />
        </mesh>
        {/* Clean sideburns & tapered back neck hair */}
        {[-1, 1].map((side) => (
          <mesh
            key={`dsb-${side}`}
            position={[side * 0.236, 0.015, 0.03]}
            scale={[0.35, 0.85, 0.6]}
          >
            <sphereGeometry args={[0.08, 10, 8]} />
            <meshStandardMaterial color={hairColor} roughness={0.62} />
          </mesh>
        ))}
        {/* Expressive dark sculpted eyebrows */}
        {[-1, 1].map((side) => (
          <mesh
            key={`dbrow-${side}`}
            position={[side * 0.088, 0.064, 0.234]}
            rotation={[0.06, side * 0.26, side * -0.12]}
            scale={[1.42, 0.48, 0.45]}
          >
            <sphereGeometry args={[0.034, 10, 8]} />
            <meshStandardMaterial color="#2b1c17" roughness={0.7} />
          </mesh>
        ))}
      </group>
    );
  }

  if (role === 'mom') {
    return (
      <group>
        {/* Glossy dark chocolate wavy bob crown */}
        <mesh position={[0, 0.048, -0.025]} scale={[1.08, 1.0, 1.07]} castShadow>
          <sphereGeometry args={[0.262, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.64]} />
          <meshStandardMaterial color={hairColor} roughness={0.52} />
        </mesh>
        {/* Soft curved side-parted bangs framing forehead */}
        <mesh position={[-0.105, 0.168, 0.148]} rotation={[0.25, -0.3, 0.45]} scale={[1.35, 0.68, 0.85]} castShadow>
          <sphereGeometry args={[0.102, 14, 12]} />
          <meshStandardMaterial color="#38251e" roughness={0.5} />
        </mesh>
        <mesh position={[0.098, 0.166, 0.152]} rotation={[0.25, 0.28, -0.4]} scale={[1.42, 0.68, 0.85]} castShadow>
          <sphereGeometry args={[0.105, 14, 12]} />
          <meshStandardMaterial color="#38251e" roughness={0.5} />
        </mesh>
        {/* Flowing shoulder-length wavy bob locks framing cheeks & back */}
        {[-1, 1].map((side) => (
          <group key={`mbob-${side}`}>
            <mesh
              position={[side * 0.232, -0.055, -0.015]}
              rotation={[0, 0, side * -0.14]}
              scale={[0.68, 1.48, 0.92]}
              castShadow
            >
              <sphereGeometry args={[0.115, 14, 12]} />
              <meshStandardMaterial color={hairColor} roughness={0.54} />
            </mesh>
            <mesh
              position={[side * 0.205, -0.185, 0.025]}
              rotation={[0.1, 0, side * 0.16]}
              scale={[0.75, 0.82, 0.88]}
              castShadow
            >
              <sphereGeometry args={[0.088, 12, 10]} />
              <meshStandardMaterial color="#33221c" roughness={0.54} />
            </mesh>
          </group>
        ))}
        {/* Back hair volume */}
        <mesh position={[0, -0.08, -0.175]} scale={[1.28, 1.25, 0.72]} castShadow>
          <sphereGeometry args={[0.175, 16, 14]} />
          <meshStandardMaterial color={hairColor} roughness={0.56} />
        </mesh>
        {/* Delicate pink peach-blossom hair clip on right temple */}
        <group position={[0.195, 0.12, 0.155]} rotation={[0.15, 0.65, -0.15]}>
          <mesh>
            <dodecahedronGeometry args={[0.036, 0]} />
            <meshStandardMaterial color="#f79bb5" roughness={0.42} />
          </mesh>
          <mesh position={[0, 0, 0.025]}>
            <sphereGeometry args={[0.014, 8, 8]} />
            <meshStandardMaterial color="#ffd54f" roughness={0.3} />
          </mesh>
        </group>
        {/* Delicate eyebrows + pearl earrings */}
        {[-1, 1].map((side) => (
          <mesh
            key={`mbrow-${side}`}
            position={[side * 0.088, 0.062, 0.234]}
            rotation={[0.05, side * 0.26, side * -0.14]}
            scale={[1.25, 0.38, 0.4]}
          >
            <sphereGeometry args={[0.032, 10, 8]} />
            <meshStandardMaterial color="#32211b" roughness={0.7} />
          </mesh>
        ))}
        {[-1, 1].map((side) => (
          <mesh key={`mpearl-${side}`} position={[side * 0.252, -0.052, 0.02]}>
            <sphereGeometry args={[0.018, 10, 8]} />
            <meshStandardMaterial color="#fff9ed" roughness={0.16} metalness={0.15} />
          </mesh>
        ))}
      </group>
    );
  }

  // Child ('child') — adorable fluffy toddler bangs + cheeky cowlick!
  return (
    <group>
      <mesh position={[0, 0.05, -0.025]} scale={[1.07, 0.99, 1.06]} castShadow>
        <sphereGeometry args={[0.262, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
        <meshStandardMaterial color={hairColor} roughness={0.62} />
      </mesh>
      {/* 5 cute rounded fringe tufts across forehead */}
      {[
        { x: -0.14, y: 0.102, z: 0.182, rz: 0.32, s: 1.15 },
        { x: -0.068, y: 0.112, z: 0.212, rz: 0.12, s: 1.2 },
        { x: 0.0, y: 0.108, z: 0.22, rz: -0.04, s: 1.24 },
        { x: 0.072, y: 0.112, z: 0.212, rz: -0.14, s: 1.2 },
        { x: 0.14, y: 0.102, z: 0.182, rz: -0.32, s: 1.15 },
      ].map((tuft, idx) => (
        <mesh
          key={`bang-${idx}`}
          position={[tuft.x, tuft.y, tuft.z]}
          rotation={[0.25, 0, tuft.rz]}
          scale={[0.72 * tuft.s, 1.15 * tuft.s, 0.72 * tuft.s]}
          castShadow
        >
          <sphereGeometry args={[0.055, 10, 8]} />
          <meshStandardMaterial color={hairColor} roughness={0.62} />
        </mesh>
      ))}
      {/* Cheeky little top cowlick tuft */}
      <mesh position={[0.02, 0.285, 0.02]} rotation={[0.15, 0, -0.38]} scale={[0.6, 1.25, 0.6]}>
        <sphereGeometry args={[0.048, 10, 8]} />
        <meshStandardMaterial color={hairColor} roughness={0.6} />
      </mesh>
      {/* Cute tiny eyebrows */}
      {[-1, 1].map((side) => (
        <mesh
          key={`cbrow-${side}`}
          position={[side * 0.082, 0.048, 0.238]}
          rotation={[0.05, side * 0.24, side * -0.12]}
          scale={[1.18, 0.42, 0.4]}
        >
          <sphereGeometry args={[0.028, 10, 8]} />
          <meshStandardMaterial color="#38241c" roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}
// ============================================================================
// ARTICULATED SEATED CHIBI FIGURE IN TRADITIONAL VIETNAMESE ÁO DÀI
// ============================================================================
type ArmPose = 'grandpa-tea' | 'grandma-lixi' | 'dad-welcome' | 'mom-graceful' | 'child-joy';

interface SeatedChibiProps {
  xOffset: number;
  role: ChibiFaceStyle;
  build: 'male' | 'female' | 'child';
  robeColor: string;
  trimColor: string;
  pantsColor: string;
  shoeColor: string;
  hairColor: string;
  skinColor?: string;
  brocadeVariant: 'medallion' | 'blossom' | 'cloud';
  armPose: ArmPose;
  seatY?: number;
  scale?: number;
  phaseOffset?: number;
}

function SeatedChibiFigure({
  xOffset,
  role,
  build,
  robeColor,
  trimColor,
  pantsColor,
  shoeColor,
  hairColor,
  skinColor = '#f7d3b6',
  brocadeVariant,
  armPose,
  seatY = 0.42,
  scale = 1,
  phaseOffset = 0,
}: SeatedChibiProps) {
  const upperBodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);

  const headGeo = useMemo(() => getChibiHeadGeometry(), []);
  const torsoGeo = useMemo(() => getTorsoGeometry(build), [build]);
  const frontFlapGeo = useMemo(() => getAoDaiFrontFlapGeometry(), []);

  const faceTex = useMemo(
    () => getChibiFaceTexture(skinColor, role),
    [skinColor, role]
  );
  const robeTex = useMemo(
    () => getBrocadeTexture(robeColor, trimColor, brocadeVariant),
    [robeColor, trimColor, brocadeVariant]
  );
  const flapTex = useMemo(
    () =>
      getBrocadeTexture(
        robeColor,
        trimColor,
        brocadeVariant === 'medallion' ? 'cloud' : brocadeVariant
      ),
    [robeColor, trimColor, brocadeVariant]
  );

  // Gentle organic breathing, warm nodding & Em Bé joyful arm wave
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() + phaseOffset;
    if (upperBodyRef.current) {
      upperBodyRef.current.position.y =
        seatY + Math.sin(t * 1.65) * (role === 'child' ? 0.014 : 0.006);
    }
    if (headRef.current) {
      headRef.current.rotation.z =
        Math.sin(t * 1.15) * (role === 'child' ? 0.06 : 0.032);
      headRef.current.rotation.x = Math.sin(t * 0.85) * 0.025;
    }
    if (role === 'child' && leftArmRef.current && rightArmRef.current) {
      const wave = Math.sin(t * 3.1) * 0.08;
      leftArmRef.current.rotation.z = -0.58 - wave;
      rightArmRef.current.rotation.z = 0.58 + wave;
    }
  });

  const torsoHeight = build === 'child' ? 0.44 : build === 'female' ? 0.49 : 0.51;
  const shoulderX = build === 'male' ? 0.2 : build === 'female' ? 0.175 : 0.178;
  const shoulderY = torsoHeight - 0.1;
  const headScale = build === 'child' ? 1.07 : 1.0;

  // Seated leg geometry anchored cleanly to seatY and floor y = 0
  const kneeY = seatY + 0.04;
  const ankleY = build === 'child' ? 0.14 : 0.085;
  const shinHeight = Math.max(0.12, kneeY - ankleY - 0.06);
  const shinMidY = (kneeY + ankleY) * 0.5;
  const shoeY = build === 'child' ? 0.115 : 0.04;

  return (
    <group position={[xOffset, 0, build === 'child' ? 0.04 : 0.07]} scale={[scale, scale, scale]}>
      {/* === LOWER BODY: GROUNDED THIGHS, KNEES, SILK TROUSERS & SHOES === */}
      {[-1, 1].map((side) => {
        const legX = side * (build === 'female' ? 0.088 : 0.098);
        return (
          <group key={`leg-${side}`}>
            {/* Horizontal thigh resting squarely on seat cushion out past front edge */}
            <mesh
              position={[legX, seatY + 0.052, build === 'child' ? 0.13 : 0.165]}
              rotation={[Math.PI / 2, 0, side * 0.05]}
              castShadow
              receiveShadow
            >
              <capsuleGeometry args={[0.058, build === 'child' ? 0.15 : 0.22, 8, 12]} />
              <meshStandardMaterial color={pantsColor} roughness={0.72} />
            </mesh>
            {/* Seamless rounded knee blend */}
            <mesh
              position={[legX * 1.02, seatY + 0.044, build === 'child' ? 0.225 : 0.32]}
              castShadow
            >
              <sphereGeometry args={[0.06, 12, 10]} />
              <meshStandardMaterial color={pantsColor} roughness={0.72} />
            </mesh>
            {/* Vertical lower leg (silk trousers) dropping cleanly in front of settee */}
            <mesh
              position={[legX * 1.04, shinMidY, build === 'child' ? 0.245 : 0.332]}
              rotation={[build === 'child' ? -0.22 : 0.04, 0, 0]}
              castShadow
              receiveShadow
            >
              <capsuleGeometry args={[0.055, shinHeight, 8, 12]} />
              <meshStandardMaterial color={pantsColor} roughness={0.72} />
            </mesh>
            {/* Rounded traditional shoe with distinct darker sole */}
            <group position={[legX * 1.04, shoeY, build === 'child' ? 0.295 : 0.37]}>
              <mesh scale={[1.0, 0.56, 1.42]} castShadow receiveShadow>
                <sphereGeometry args={[0.068, 14, 10]} />
                <meshStandardMaterial color={shoeColor} roughness={0.48} />
              </mesh>
              <mesh position={[0, -0.025, 0]} scale={[1.02, 0.25, 1.44]}>
                <cylinderGeometry args={[0.065, 0.068, 0.04, 14]} />
                <meshStandardMaterial color="#241510" roughness={0.78} />
              </mesh>
            </group>
          </group>
        );
      })}

      {/* Graceful draped Áo Dài front silk flap (tà trước) flowing over lap & knees */}
      {build !== 'child' && (
        <mesh
          geometry={frontFlapGeo}
          position={[0, seatY + 0.03, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            map={flapTex}
            roughness={0.55}
            metalness={0.05}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* === UPPER BODY (BREATHING GROUP) === */}
      <group ref={upperBodyRef} position={[0, seatY, 0]}>
        {/* Sculpted Áo Dài brocade torso (rotated PI so chest medallion faces +Z) */}
        <mesh
          geometry={torsoGeo}
          rotation={[0, Math.PI, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial map={robeTex} roughness={0.52} metalness={0.06} />
        </mesh>

        {/* Traditional standing Mandarin collar (cổ tàu) with gold piping */}
        <mesh position={[0, torsoHeight + 0.005, 0.005]} castShadow>
          <cylinderGeometry args={[0.095, 0.112, 0.068, 18]} />
          <meshStandardMaterial color={robeColor} roughness={0.52} />
        </mesh>
        <mesh position={[0, torsoHeight + 0.036, 0.005]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.096, 0.013, 8, 22]} />
          <meshStandardMaterial color={trimColor} metalness={0.58} roughness={0.28} />
        </mesh>
        <mesh position={[0, torsoHeight - 0.022, 0.008]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.115, 0.011, 8, 22]} />
          <meshStandardMaterial color={trimColor} metalness={0.55} roughness={0.32} />
        </mesh>

        {/* Traditional diagonal frog-button clasp tucked flush along bodice */}
        {[0, 1, 2].map((i) => {
          const fy = torsoHeight - 0.06 - i * 0.036;
          const rad = build === 'female' ? 0.168 : 0.184;
          const ang = 0.28 + i * 0.24;
          return (
            <mesh
              key={`frog-${i}`}
              position={[Math.sin(ang) * rad, fy, Math.cos(ang) * rad]}
              rotation={[0, ang, -0.45]}
            >
              <capsuleGeometry args={[0.007, 0.018, 4, 6]} />
              <meshStandardMaterial color={trimColor} metalness={0.62} roughness={0.28} />
            </mesh>
          );
        })}

        {/* === ARTICULATED ARMS, SLEEVE CUFFS, HANDS & HELD PROPS === */}
        {armPose === 'grandpa-tea' && (
          <>
            {/* Left arm gently cradling forward */}
            <group position={[-shoulderX, shoulderY, 0.01]} rotation={[-0.75, 0.18, 0.22]}>
              <mesh position={[0, 0, 0]} castShadow>
                <sphereGeometry args={[0.068, 12, 10]} />
                <meshStandardMaterial color={robeColor} roughness={0.55} />
              </mesh>
              <mesh position={[0, -0.12, 0]} castShadow>
                <capsuleGeometry args={[0.056, 0.18, 8, 12]} />
                <meshStandardMaterial color={robeColor} roughness={0.55} />
              </mesh>
              <mesh position={[0, -0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.052, 0.01, 6, 16]} />
                <meshStandardMaterial color={trimColor} metalness={0.5} roughness={0.35} />
              </mesh>
              <mesh position={[0.02, -0.26, 0.02]}>
                <sphereGeometry args={[0.048, 12, 10]} />
                <meshStandardMaterial color={skinColor} roughness={0.62} />
              </mesh>
            </group>
            {/* Right arm holding porcelain teacup forward */}
            <group position={[shoulderX, shoulderY, 0.01]} rotation={[-1.08, -0.24, -0.18]}>
              <mesh castShadow>
                <sphereGeometry args={[0.068, 12, 10]} />
                <meshStandardMaterial color={robeColor} roughness={0.55} />
              </mesh>
              <mesh position={[0, -0.12, 0]} castShadow>
                <capsuleGeometry args={[0.056, 0.18, 8, 12]} />
                <meshStandardMaterial color={robeColor} roughness={0.55} />
              </mesh>
              <mesh position={[0, -0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.052, 0.01, 6, 16]} />
                <meshStandardMaterial color={trimColor} metalness={0.5} roughness={0.35} />
              </mesh>
              <mesh position={[-0.01, -0.26, 0.01]}>
                <sphereGeometry args={[0.048, 12, 10]} />
                <meshStandardMaterial color={skinColor} roughness={0.62} />
              </mesh>
              <group position={[-0.02, -0.31, 0.025]} rotation={[1.08, 0.24, 0.18]}>
                <MiniPorcelainTeacup />
              </group>
            </group>
          </>
        )}

        {armPose === 'grandma-lixi' && (
          <>
            {[-1, 1].map((side) => (
              <group
                key={`garm-${side}`}
                position={[side * shoulderX, shoulderY, 0.01]}
                rotation={[-0.95, side * -0.36, side * -0.18]}
              >
                <mesh castShadow>
                  <sphereGeometry args={[0.062, 12, 10]} />
                  <meshStandardMaterial color={robeColor} roughness={0.55} />
                </mesh>
                <mesh position={[0, -0.115, 0]} castShadow>
                  <capsuleGeometry args={[0.05, 0.175, 8, 12]} />
                  <meshStandardMaterial color={robeColor} roughness={0.55} />
                </mesh>
                <mesh position={[0, -0.21, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.047, 0.009, 6, 16]} />
                  <meshStandardMaterial color={trimColor} metalness={0.55} roughness={0.32} />
                </mesh>
                <mesh position={[0, -0.25, 0]}>
                  <sphereGeometry args={[0.045, 12, 10]} />
                  <meshStandardMaterial color={skinColor} roughness={0.62} />
                </mesh>
              </group>
            ))}
            {/* Red-gold Bao Lì Xì cradled warmly in both hands */}
            <group position={[0, 0.26, 0.285]} rotation={[-0.18, 0.06, -0.12]}>
              <MiniLiXiEnvelope />
            </group>
          </>
        )}

        {armPose === 'dad-welcome' && (
          <>
            {/* Left arm gesturing warmly outward toward tea table */}
            <group position={[-shoulderX, shoulderY, 0.01]} rotation={[-1.15, 0.22, 0.34]}>
              <mesh castShadow>
                <sphereGeometry args={[0.068, 12, 10]} />
                <meshStandardMaterial color={robeColor} roughness={0.52} />
              </mesh>
              <mesh position={[0, -0.12, 0]} castShadow>
                <capsuleGeometry args={[0.056, 0.19, 8, 12]} />
                <meshStandardMaterial color={robeColor} roughness={0.52} />
              </mesh>
              <mesh position={[0, -0.225, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.052, 0.01, 6, 16]} />
                <meshStandardMaterial color={trimColor} metalness={0.55} roughness={0.3} />
              </mesh>
              <mesh position={[0, -0.268, 0]}>
                <sphereGeometry args={[0.049, 12, 10]} />
                <meshStandardMaterial color={skinColor} roughness={0.62} />
              </mesh>
            </group>
            {/* Right arm holding festive teacup */}
            <group position={[shoulderX, shoulderY, 0.01]} rotation={[-0.95, -0.28, -0.18]}>
              <mesh castShadow>
                <sphereGeometry args={[0.068, 12, 10]} />
                <meshStandardMaterial color={robeColor} roughness={0.52} />
              </mesh>
              <mesh position={[0, -0.12, 0]} castShadow>
                <capsuleGeometry args={[0.056, 0.18, 8, 12]} />
                <meshStandardMaterial color={robeColor} roughness={0.52} />
              </mesh>
              <mesh position={[0, -0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.052, 0.01, 6, 16]} />
                <meshStandardMaterial color={trimColor} metalness={0.55} roughness={0.3} />
              </mesh>
              <mesh position={[0, -0.26, 0]}>
                <sphereGeometry args={[0.049, 12, 10]} />
                <meshStandardMaterial color={skinColor} roughness={0.62} />
              </mesh>
              <group position={[-0.015, -0.31, 0.02]} rotation={[0.95, 0.28, 0.18]}>
                <MiniPorcelainTeacup />
              </group>
            </group>
          </>
        )}

        {armPose === 'mom-graceful' && (
          <>
            {[-1, 1].map((side) => (
              <group
                key={`marm-${side}`}
                position={[side * shoulderX, shoulderY, 0.01]}
                rotation={[-0.78, side * -0.4, side * -0.14]}
              >
                <mesh castShadow>
                  <sphereGeometry args={[0.06, 12, 10]} />
                  <meshStandardMaterial color={robeColor} roughness={0.5} />
                </mesh>
                <mesh position={[0, -0.115, 0]} castShadow>
                  <capsuleGeometry args={[0.048, 0.18, 8, 12]} />
                  <meshStandardMaterial color={robeColor} roughness={0.5} />
                </mesh>
                <mesh position={[0, -0.21, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.045, 0.009, 6, 16]} />
                  <meshStandardMaterial color={trimColor} metalness={0.58} roughness={0.28} />
                </mesh>
                <mesh position={[0, -0.25, 0]}>
                  <sphereGeometry args={[0.044, 12, 10]} />
                  <meshStandardMaterial color={skinColor} roughness={0.6} />
                </mesh>
              </group>
            ))}
            <group position={[0.01, 0.195, 0.27]} rotation={[-0.25, -0.08, 0.14]}>
              <MiniLiXiEnvelope />
            </group>
          </>
        )}

        {armPose === 'child-joy' && (
          <>
            {/* Both arms joyfully raised high holding dual Bao Lì Xì! */}
            <group
              ref={leftArmRef}
              position={[-shoulderX, shoulderY, 0.02]}
              rotation={[-2.58, 0.15, -0.58]}
            >
              <mesh castShadow>
                <sphereGeometry args={[0.062, 12, 10]} />
                <meshStandardMaterial color={robeColor} roughness={0.52} />
              </mesh>
              <mesh position={[0, -0.11, 0]} castShadow>
                <capsuleGeometry args={[0.052, 0.16, 8, 12]} />
                <meshStandardMaterial color={robeColor} roughness={0.52} />
              </mesh>
              <mesh position={[0, -0.195, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.048, 0.009, 6, 16]} />
                <meshStandardMaterial color={trimColor} roughness={0.4} />
              </mesh>
              <mesh position={[0, -0.235, 0]}>
                <sphereGeometry args={[0.048, 12, 10]} />
                <meshStandardMaterial color={skinColor} roughness={0.62} />
              </mesh>
              <group position={[0, -0.3, 0.01]} rotation={[2.58, 0, 0.32]}>
                <MiniLiXiEnvelope />
              </group>
            </group>
            <group
              ref={rightArmRef}
              position={[shoulderX, shoulderY, 0.02]}
              rotation={[-2.58, -0.15, 0.58]}
            >
              <mesh castShadow>
                <sphereGeometry args={[0.062, 12, 10]} />
                <meshStandardMaterial color={robeColor} roughness={0.52} />
              </mesh>
              <mesh position={[0, -0.11, 0]} castShadow>
                <capsuleGeometry args={[0.052, 0.16, 8, 12]} />
                <meshStandardMaterial color={robeColor} roughness={0.52} />
              </mesh>
              <mesh position={[0, -0.195, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.048, 0.009, 6, 16]} />
                <meshStandardMaterial color={trimColor} roughness={0.4} />
              </mesh>
              <mesh position={[0, -0.235, 0]}>
                <sphereGeometry args={[0.048, 12, 10]} />
                <meshStandardMaterial color={skinColor} roughness={0.62} />
              </mesh>
              <group position={[0, -0.3, 0.01]} rotation={[2.58, 0, -0.32]}>
                <MiniLiXiEnvelope />
              </group>
            </group>
          </>
        )}

        {/* Short warm neck bridging collar to head */}
        <mesh position={[0, torsoHeight + 0.05, 0.005]}>
          <cylinderGeometry args={[0.068, 0.078, 0.09, 14]} />
          <meshStandardMaterial color={skinColor} roughness={0.64} />
        </mesh>

        {/* === SCULPTED CHIBI HEAD WITH 3D EARS, BUTTON NOSE & BESPOKE HAIR === */}
        <group
          ref={headRef}
          position={[0, torsoHeight + 0.275, 0.015]}
          scale={[headScale, headScale, headScale]}
        >
          {/* Smooth Pixar chibi head rotated PI so u=0.5 faces +Z cleanly */}
          <mesh geometry={headGeo} rotation={[0, Math.PI, 0]} castShadow receiveShadow>
            <meshStandardMaterial map={faceTex} roughness={0.58} metalness={0.02} />
          </mesh>

          {/* Soft 3D rounded ears */}
          {[-1, 1].map((side) => (
            <group
              key={`ear-${side}`}
              position={[side * 0.248, -0.025, 0.005]}
              rotation={[0, side * 0.2, 0]}
            >
              <mesh scale={[0.58, 1.0, 0.72]} castShadow>
                <sphereGeometry args={[0.056, 12, 10]} />
                <meshStandardMaterial color={skinColor} roughness={0.62} />
              </mesh>
              <mesh position={[0, 0, 0.016]} scale={[0.35, 0.65, 0.4]}>
                <sphereGeometry args={[0.044, 8, 8]} />
                <meshStandardMaterial color="#e8b095" roughness={0.72} />
              </mesh>
            </group>
          ))}

          {/* Cute soft 3D button nose catching warm studio light */}
          <mesh position={[0, -0.036, 0.256]} scale={[1.1, 0.85, 0.88]}>
            <sphereGeometry args={[0.026, 12, 10]} />
            <meshStandardMaterial color="#f2be9f" roughness={0.58} />
          </mesh>

          <HairAndAccessories
            role={role}
            hairColor={hairColor}
            trimColor={trimColor}
          />
        </group>
      </group>
    </group>
  );
}

// ============================================================================
// EXPORTED FAMILY ITEM GROUPS
// ============================================================================

export function OngBaQuayQuanModel() {
  return (
    <group>
      {/* Ông (Grandpa) in traditional navy brocade Áo Dài & Khăn Đóng */}
      <SeatedChibiFigure
        xOffset={-0.34}
        role="grandpa"
        build="male"
        robeColor="#1d3559"
        trimColor="#e8bd4c"
        pantsColor="#f3ede2"
        shoeColor="#38231a"
        hairColor="#ece9e4"
        skinColor="#f4cca9"
        brocadeVariant="cloud"
        armPose="grandpa-tea"
        seatY={0.42}
        scale={0.97}
        phaseOffset={0.2}
      />
      {/* Bà (Grandma) in royal plum floral Áo Dài & silver bun with jade hairpin */}
      <SeatedChibiFigure
        xOffset={0.34}
        role="grandma"
        build="female"
        robeColor="#732c4c"
        trimColor="#f0c85c"
        pantsColor="#f6efe3"
        shoeColor="#4e222e"
        hairColor="#e2ded8"
        skinColor="#f7d3b6"
        brocadeVariant="blossom"
        armPose="grandma-lixi"
        seatY={0.42}
        scale={0.94}
        phaseOffset={1.7}
      />
    </group>
  );
}

export function BoMeDonXuanModel() {
  return (
    <group>
      {/* Bố (Dad) in festive crimson medallion brocade Áo Dài */}
      <SeatedChibiFigure
        xOffset={-0.34}
        role="dad"
        build="male"
        robeColor="#ba1f24"
        trimColor="#f5c953"
        pantsColor="#2c2529"
        shoeColor="#2f1c16"
        hairColor="#2d1e18"
        skinColor="#f5cca8"
        brocadeVariant="medallion"
        armPose="dad-welcome"
        seatY={0.42}
        scale={0.98}
        phaseOffset={0.9}
      />
      {/* Mẹ (Mom) in scarlet silk blossom Áo Dài & elegant dark wavy bob */}
      <SeatedChibiFigure
        xOffset={0.34}
        role="mom"
        build="female"
        robeColor="#d92b30"
        trimColor="#fae07c"
        pantsColor="#faf5eb"
        shoeColor="#961c24"
        hairColor="#2f1f19"
        skinColor="#fae0c8"
        brocadeVariant="blossom"
        armPose="mom-graceful"
        seatY={0.42}
        scale={0.94}
        phaseOffset={2.4}
      />
    </group>
  );
}

export function EmBeAoDaiModel() {
  return (
    <SeatedChibiFigure
      xOffset={0}
      role="child"
      build="child"
      robeColor="#f5be26"
      trimColor="#d62828"
      pantsColor="#faf4e8"
      shoeColor="#b81d24"
      hairColor="#2e1e17"
      skinColor="#fae0c6"
      brocadeVariant="cloud"
      armPose="child-joy"
      seatY={0.35}
      scale={0.91}
      phaseOffset={3.1}
    />
  );
}

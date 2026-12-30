'use client';

import { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getChibiFaceTexture } from '@/components/room3d/textures';
import {
  BLOSSOM_PUFF_GEO,
  CYLINDER_GEO,
  GLOW_PLANE_GEO,
  LANTERN_BODY_GEO,
  TAPER_PILLAR_GEO,
  THATCH_CONE_GEO,
  UNIT_BOX_GEO,
  getAdditiveWarmGlowMaterial,
  getSharedColorMaterial,
} from './NeighborhoodTextures';

let cachedKidHeadGeo: THREE.LatheGeometry | null = null;
let cachedKidBodyGeo: THREE.LatheGeometry | null = null;
let cachedFaceMat: THREE.MeshStandardMaterial | null = null;

function getKidHeadGeo(): THREE.LatheGeometry {
  if (cachedKidHeadGeo) return cachedKidHeadGeo;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.002, -0.22),
    new THREE.Vector2(0.12, -0.2),
    new THREE.Vector2(0.24, -0.1),
    new THREE.Vector2(0.26, 0.04),
    new THREE.Vector2(0.21, 0.16),
    new THREE.Vector2(0.1, 0.24),
    new THREE.Vector2(0.002, 0.255),
  ];
  cachedKidHeadGeo = new THREE.LatheGeometry(pts, 14);
  cachedKidHeadGeo.computeVertexNormals();
  return cachedKidHeadGeo;
}

function getKidBodyGeo(): THREE.LatheGeometry {
  if (cachedKidBodyGeo) return cachedKidBodyGeo;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.004, 0.0),
    new THREE.Vector2(0.23, 0.02),
    new THREE.Vector2(0.21, 0.2),
    new THREE.Vector2(0.16, 0.38),
    new THREE.Vector2(0.08, 0.49),
    new THREE.Vector2(0.004, 0.5),
  ];
  cachedKidBodyGeo = new THREE.LatheGeometry(pts, 12);
  cachedKidBodyGeo.computeVertexNormals();
  return cachedKidBodyGeo;
}

function getSharedChibiFaceMat(): THREE.MeshStandardMaterial {
  if (cachedFaceMat) return cachedFaceMat;
  cachedFaceMat = new THREE.MeshStandardMaterial({
    map: getChibiFaceTexture('#ffe0c4', 'child'),
    roughness: 0.62,
  });
  return cachedFaceMat;
}

interface ChibiFigureProps {
  robeColor: string;
  hairStyle: 'buns' | 'khan-dong' | 'short';
  propType?: 'lion-head' | 'star-lantern' | 'li-xi' | 'none';
  scale?: number;
}

const ChibiVillagerFigure = memo(function ChibiVillagerFigure({
  robeColor,
  hairStyle,
  propType = 'none',
  scale = 1.06,
}: ChibiFigureProps) {
  const headGeo = useMemo(() => getKidHeadGeo(), []);
  const bodyGeo = useMemo(() => getKidBodyGeo(), []);
  const faceMat = useMemo(() => getSharedChibiFaceMat(), []);

  const robeMat = useMemo(
    () =>
      getSharedColorMaterial(`nb:kid-robe:${robeColor}`, {
        color: robeColor,
        roughness: 0.58,
      }),
    [robeColor]
  );
  const hairMat = useMemo(
    () => getSharedColorMaterial('nb:kid-hair', { color: '#2b1b16', roughness: 0.74 }),
    []
  );
  const pantsMat = useMemo(
    () => getSharedColorMaterial('nb:kid-pants', { color: '#fff5e6', roughness: 0.75 }),
    []
  );
  const goldMat = useMemo(
    () =>
      getSharedColorMaterial('nb:kid-gold', {
        color: '#ffd466',
        emissive: '#e09a1e',
        emissiveIntensity: 0.45,
        roughness: 0.35,
      }),
    []
  );
  const crimsonMat = useMemo(
    () =>
      getSharedColorMaterial('nb:kid-crimson', {
        color: '#e62229',
        emissive: '#b5141a',
        emissiveIntensity: 0.35,
        roughness: 0.4,
      }),
    []
  );
  const starGlowMat = useMemo(
    () =>
      getSharedColorMaterial('nb:kid-star-glow', {
        color: '#ffdf6b',
        emissive: '#ffae24',
        emissiveIntensity: 1.5,
        roughness: 0.28,
      }),
    []
  );

  return (
    <group scale={scale}>
      {/* Legs */}
      <mesh
        geometry={CYLINDER_GEO}
        material={pantsMat}
        position={[-0.08, 0.14, 0]}
        scale={[0.06, 0.26, 0.06]}
      />
      <mesh
        geometry={CYLINDER_GEO}
        material={pantsMat}
        position={[0.08, 0.14, 0]}
        scale={[0.06, 0.26, 0.06]}
      />
      {/* Áo dài torso */}
      <mesh geometry={bodyGeo} material={robeMat} position={[0, 0.22, 0]} />
      {/* Arms */}
      <mesh
        geometry={CYLINDER_GEO}
        material={robeMat}
        position={[-0.22, 0.46, 0.06]}
        rotation={[-0.5, 0, 0.35]}
        scale={[0.052, 0.24, 0.052]}
      />
      <mesh
        geometry={CYLINDER_GEO}
        material={robeMat}
        position={[0.22, 0.46, 0.06]}
        rotation={[-0.5, 0, -0.35]}
        scale={[0.052, 0.24, 0.052]}
      />
      {/* Head */}
      <group position={[0, 0.88, 0]}>
        <mesh geometry={headGeo} material={faceMat} rotation={[0, Math.PI, 0]} />
        <mesh
          geometry={LANTERN_BODY_GEO}
          material={hairMat}
          position={[0, 0.055, -0.045]}
          scale={[0.26, 0.24, 0.25]}
        />
        {hairStyle === 'buns' && (
          <>
            <mesh
              geometry={LANTERN_BODY_GEO}
              material={hairMat}
              position={[-0.23, 0.2, -0.02]}
              scale={0.1}
            />
            <mesh
              geometry={LANTERN_BODY_GEO}
              material={hairMat}
              position={[0.23, 0.2, -0.02]}
              scale={0.1}
            />
          </>
        )}
        {hairStyle === 'khan-dong' && (
          <mesh
            geometry={CYLINDER_GEO}
            material={goldMat}
            position={[0, 0.19, 0]}
            scale={[0.24, 0.095, 0.24]}
          />
        )}
        {propType === 'lion-head' && (
          <group position={[0, 0.24, 0.16]}>
            <mesh
              geometry={LANTERN_BODY_GEO}
              material={crimsonMat}
              scale={[0.25, 0.22, 0.25]}
            />
            <mesh
              geometry={TAPER_PILLAR_GEO}
              material={goldMat}
              position={[0, 0.22, 0.07]}
              scale={[0.042, 0.13, 0.042]}
            />
          </group>
        )}
      </group>

      {propType === 'star-lantern' && (
        <group position={[0.26, 0.56, 0.2]}>
          <mesh
            geometry={CYLINDER_GEO}
            material={goldMat}
            position={[0, 0.24, 0]}
            scale={[0.018, 0.56, 0.018]}
          />
          <mesh
            geometry={BLOSSOM_PUFF_GEO}
            material={starGlowMat}
            position={[0, 0.54, 0]}
            scale={[0.16, 0.16, 0.07]}
          />
        </group>
      )}
      {propType === 'li-xi' && (
        <mesh
          geometry={UNIT_BOX_GEO}
          material={crimsonMat}
          position={[0.25, 0.44, 0.18]}
          rotation={[0.2, 0.3, -0.25]}
          scale={[0.12, 0.18, 0.025]}
        />
      )}
    </group>
  );
});

/**
 * Centerpiece of the Central Festival Square (matching public/phố/full.jpg):
 * - Glowing central bonfire & giant Bánh Chưng boiling cauldron (Nồi bánh chưng đỏ lửa)
 * - Villagers tending the pot & cheering kids playing in a joyful Tết ring around the square
 * - Single consolidated useFrame loop for flames, embers & playful motion (mobile-friendly!)
 */
export const PlayingKidsCorner = memo(function PlayingKidsCorner({
  position = [0, 0.12, 6.45],
}: {
  position?: [number, number, number];
}) {
  const paradeRef = useRef<THREE.Group>(null);
  const flameOuterRef = useRef<THREE.Mesh>(null);
  const flameInnerRef = useRef<THREE.Mesh>(null);
  const embersRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const warmGlowMat = useMemo(() => getAdditiveWarmGlowMaterial(), []);
  const potIronMat = useMemo(
    () =>
      getSharedColorMaterial('nb:banh-chung-pot', {
        color: '#4f4c4a',
        roughness: 0.45,
        metalness: 0.55,
      }),
    []
  );
  const potRimMat = useMemo(
    () =>
      getSharedColorMaterial('nb:banh-chung-rim', {
        color: '#8a857e',
        roughness: 0.38,
        metalness: 0.65,
      }),
    []
  );
  const logMat = useMemo(
    () =>
      getSharedColorMaterial('nb:fire-log', {
        color: '#522c16',
        roughness: 0.88,
      }),
    []
  );
  const stoneMat = useMemo(
    () =>
      getSharedColorMaterial('nb:hearth-stone', {
        color: '#8c8378',
        roughness: 0.9,
      }),
    []
  );
  const flameOuterMat = useMemo(
    () =>
      getSharedColorMaterial('nb:flame-outer', {
        color: '#ff5a0a',
        emissive: '#e63900',
        emissiveIntensity: 1.55,
        roughness: 0.3,
      }),
    []
  );
  const flameInnerMat = useMemo(
    () =>
      getSharedColorMaterial('nb:flame-inner', {
        color: '#ffae24',
        emissive: '#ff7b00',
        emissiveIntensity: 1.45,
        roughness: 0.25,
      }),
    []
  );
  const emberMat = useMemo(
    () =>
      getSharedColorMaterial('nb:fire-ember', {
        color: '#ffd966',
        emissive: '#ff961c',
        emissiveIntensity: 2.2,
      }),
    []
  );

  const emberSeeds = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        angle: (i * Math.PI * 2) / 12,
        radius: 0.24 + (i % 3) * 0.14,
        speed: 0.72 + (i % 4) * 0.18,
        phase: i * 0.77,
      })),
    []
  );

  const kidsOrbit = useMemo(
    () => [
      {
        angle: 0,
        robeColor: '#d92328',
        hairStyle: 'khan-dong' as const,
        propType: 'lion-head' as const,
      },
      {
        angle: -0.95,
        robeColor: '#f5b727',
        hairStyle: 'short' as const,
        propType: 'star-lantern' as const,
      },
      {
        angle: -1.9,
        robeColor: '#e85d88',
        hairStyle: 'buns' as const,
        propType: 'li-xi' as const,
      },
      {
        angle: -3.4,
        robeColor: '#2d7fb8',
        hairStyle: 'short' as const,
        propType: 'none' as const,
      },
    ],
    []
  );

  // Villagers warmly gathered right around the Bánh Chưng bonfire pot
  const potTenders = useMemo(
    () => [
      { pos: [-1.22, 0, 0.48] as [number, number, number], rotY: 1.2, robe: '#b8252a', hair: 'buns' as const, s: 0.88 },
      { pos: [1.22, 0, 0.4] as [number, number, number], rotY: -1.25, robe: '#d99826', hair: 'khan-dong' as const, s: 0.9 },
      { pos: [0.42, 0, -1.25] as [number, number, number], rotY: -0.25, robe: '#2e6fa3', hair: 'short' as const, s: 0.86 },
      { pos: [-0.9, 0, -0.98] as [number, number, number], rotY: 0.72, robe: '#de5b7d', hair: 'buns' as const, s: 0.82 },
    ],
    []
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;

    if (paradeRef.current) {
      paradeRef.current.rotation.y = t * 0.46;
      const kids = paradeRef.current.children;
      for (let i = 0; i < kids.length; i += 1) {
        kids[i].position.y = Math.abs(Math.sin(t * 7.5 + i * 1.6)) * 0.14;
      }
    }

    if (flameOuterRef.current) {
      const flicker = 1 + Math.sin(t * 14) * 0.08 + Math.cos(t * 9.3) * 0.06;
      flameOuterRef.current.scale.set(0.86 * flicker, 0.92 * flicker, 0.86 * flicker);
      flameOuterRef.current.rotation.y = t * 1.6;
    }
    if (flameInnerRef.current) {
      const flicker = 1 + Math.cos(t * 17) * 0.1;
      flameInnerRef.current.scale.set(0.46 * flicker, 0.88 * flicker, 0.46 * flicker);
      flameInnerRef.current.rotation.y = -t * 2.1;
    }

    if (embersRef.current) {
      for (let i = 0; i < emberSeeds.length; i += 1) {
        const s = emberSeeds[i];
        const cycle = (t * s.speed + s.phase) % 1.9;
        const y = 0.82 + cycle;
        const swirl = s.angle + cycle * 1.4;
        const rad = s.radius * (1 - cycle * 0.25);
        const sz = Math.max(0.015, 0.055 * (1 - cycle / 1.9));
        dummy.position.set(Math.cos(swirl) * rad, y, Math.sin(swirl) * rad);
        dummy.scale.set(sz, sz, sz);
        dummy.updateMatrix();
        embersRef.current.setMatrixAt(i, dummy.matrix);
      }
      embersRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const orbitRadius = 2.65;

  return (
    <group position={position}>
      {/* Warm firelight ground glow pool bathing the central square */}
      <mesh
        geometry={GLOW_PLANE_GEO}
        material={warmGlowMat}
        position={[0, 0.035, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[5.2, 5.2, 1]}
      />

      {/* CENTRAL BÁNH CHƯNG BONFIRE & CAULDRON (Nồi bánh chưng đỏ lửa) */}
      <group position={[0, 0, 0]}>
        {/* Hearth ring of stones & criss-cross firewood logs */}
        {[0, 1, 2, 3, 4, 5].map((idx) => {
          const a = (idx * Math.PI * 2) / 6;
          return (
            <group key={idx}>
              <mesh
                geometry={BLOSSOM_PUFF_GEO}
                material={stoneMat}
                position={[Math.cos(a) * 0.72, 0.12, Math.sin(a) * 0.72]}
                scale={[0.2, 0.14, 0.2]}
              />
              <mesh
                geometry={CYLINDER_GEO}
                material={logMat}
                position={[Math.cos(a + 0.3) * 0.42, 0.14, Math.sin(a + 0.3) * 0.42]}
                rotation={[Math.PI / 2, a + 0.3, 0]}
                scale={[0.08, 0.72, 0.08]}
              />
            </group>
          );
        })}

        {/* Animated crackling bonfire flames licking around & above the pot */}
        <mesh
          ref={flameOuterRef}
          geometry={THATCH_CONE_GEO}
          material={flameOuterMat}
          position={[0, 0.34, 0]}
          scale={[0.86, 0.92, 0.86]}
        />
        <mesh
          ref={flameInnerRef}
          geometry={THATCH_CONE_GEO}
          material={flameInnerMat}
          position={[0, 1.18, 0]}
          scale={[0.46, 0.88, 0.46]}
        />

        {/* Giant Cylindrical Metal Bánh Chưng Boiling Pot */}
        <mesh
          geometry={CYLINDER_GEO}
          material={potIronMat}
          position={[0, 0.64, 0]}
          scale={[0.56, 0.72, 0.56]}
          castShadow
        />
        <mesh
          geometry={CYLINDER_GEO}
          material={potRimMat}
          position={[0, 1.0, 0]}
          scale={[0.6, 0.07, 0.6]}
        />

        {/* Rising glowing embers / warm steam sparks */}
        <instancedMesh
          ref={embersRef}
          args={[LANTERN_BODY_GEO, emberMat, emberSeeds.length]}
          frustumCulled={false}
        />
      </group>

      {/* Villagers warming & tending the Bánh Chưng bonfire */}
      {potTenders.map((v, idx) => (
        <group key={idx} position={v.pos} rotation={[0, v.rotY, 0]}>
          <ChibiVillagerFigure
            robeColor={v.robe}
            hairStyle={v.hair}
            scale={v.s}
          />
        </group>
      ))}

      {/* Joyful Kids Dancing & Playing around the Festival Square */}
      <group ref={paradeRef}>
        {kidsOrbit.map((kid, idx) => {
          const x = Math.cos(kid.angle) * orbitRadius;
          const z = Math.sin(kid.angle) * orbitRadius;
          const headingY = -kid.angle;
          return (
            <group key={idx} position={[x, 0, z]} rotation={[0, headingY, 0]}>
              <ChibiVillagerFigure
                robeColor={kid.robeColor}
                hairStyle={kid.hairStyle}
                propType={kid.propType}
                scale={0.76}
              />
            </group>
          );
        })}
      </group>
    </group>
  );
});
'use client';

import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type {
  HouseExteriorTier,
  NeighborhoodHouseDTO,
  StreetPlotTransform,
} from '@/lib/neighborhood';
import { getHouseTierBatches } from './HouseGeometryBuilder';
import {
  GLOW_PLANE_GEO,
  UNIT_BOX_GEO,
  getAdditiveWarmGlowMaterial,
  getExteriorThemeMaterials,
  getFrontSlopeGableRoofGeometry,
  getSharedColorMaterial,
} from './NeighborhoodTextures';

interface HouseExteriorMeshProps {
  house: NeighborhoodHouseDTO;
  tier: HouseExteriorTier;
  position: [number, number, number];
  rotationY: number;
  isSelected: boolean;
  isHovered: boolean;
  onSelect: (slug: string) => void;
  onHoverChange: (slug: string | null) => void;
}

/**
 * Mounted ONLY during the 0.55s spring pop when a house's tier actually upgrades,
 * keeping 0 idle useFrame subscriptions during steady browsing on mobile!
 */
function TierPopSpringRunner({
  targetRef,
  onDone,
}: {
  targetRef: MutableRefObject<THREE.Group | null>;
  onDone: () => void;
}) {
  const elapsedRef = useRef(0);
  const finishedRef = useRef(false);

  useFrame((_, delta) => {
    const group = targetRef.current;
    if (!group || finishedRef.current) return;

    elapsedRef.current += Math.min(delta, 0.05);
    const p = Math.min(1, elapsedRef.current / 0.48);
    if (p < 1) {
      const overshoot = 1 + Math.sin(p * Math.PI) * 0.11 * (1 - p * 0.4);
      const s = (0.88 + 0.12 * p) * overshoot;
      group.scale.set(s, s, s);
    } else {
      group.scale.set(1, 1, 1);
      finishedRef.current = true;
      onDone();
    }
  });

  return null;
}

export const HouseExteriorMesh = memo(function HouseExteriorMesh({
  house,
  tier,
  position,
  rotationY,
  isSelected,
  isHovered,
  onSelect,
  onHoverChange,
}: HouseExteriorMeshProps) {
  const mats = useMemo(
    () => getExteriorThemeMaterials(house.theme),
    [house.theme]
  );
  const warmGlowMat = useMemo(() => getAdditiveWarmGlowMaterial(), []);
  const batches = useMemo(() => getHouseTierBatches(tier), [tier]);

  const scaleGroupRef = useRef<THREE.Group | null>(null);
  const prevTierRef = useRef<HouseExteriorTier>(tier);
  const [popping, setPopping] = useState(false);

  useEffect(() => {
    if (prevTierRef.current !== tier) {
      prevTierRef.current = tier;
      setPopping(true);
    }
  }, [tier]);

  const pointerDownRef = useRef<{ x: number; y: number } | null>(null);

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    pointerDownRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    if (e.pointerType !== 'mouse') return;
    e.stopPropagation();
    onHoverChange(house.slug);
  };

  const handlePointerOut = (e: ThreeEvent<PointerEvent>) => {
    if (e.pointerType !== 'mouse') return;
    e.stopPropagation();
    onHoverChange(null);
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (pointerDownRef.current) {
      const dx = e.clientX - pointerDownRef.current.x;
      const dy = e.clientY - pointerDownRef.current.y;
      if (dx * dx + dy * dy > 81) return;
    }
    onSelect(house.slug);
  };

  const glowRadius =
    tier === 1
      ? 3.2
      : tier === 2
        ? 4.2
        : tier === 3
          ? 5.2
          : tier === 4
            ? 5.8
            : tier === 5
              ? 6.6
              : 7.6;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Fast bounding-box hit & hover target */}
      <mesh
        geometry={UNIT_BOX_GEO}
        position={[0, 2.3, 0]}
        scale={[5.8, 4.9, 5.5]}
        visible={false}
        onPointerDown={handlePointerDown}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      />

      {/* Additive warm hearth light pool bathing the house & adjacent brick street */}
      <mesh
        geometry={GLOW_PLANE_GEO}
        material={warmGlowMat}
        position={[0, 0.045, 0.4]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[glowRadius, glowRadius * 0.9, 1]}
      />
      {(isSelected || isHovered) && (
        <mesh
          geometry={GLOW_PLANE_GEO}
          material={warmGlowMat}
          position={[0, 0.055, 0.2]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[glowRadius * 1.25 + 1.2, glowRadius * 1.15 + 1.1, 1]}
        />
      )}

      {/* Merged static architectural batches (only ~14 draw calls per full house!) */}
      <group ref={scaleGroupRef}>
        {batches.map((batch) => (
          <mesh
            key={batch.slot}
            geometry={batch.geometry}
            material={mats[batch.slot]}
            castShadow={batch.castShadow}
            receiveShadow={batch.receiveShadow}
            dispose={null}
          />
        ))}
      </group>

      {popping && (
        <TierPopSpringRunner
          targetRef={scaleGroupRef}
          onDone={() => setPopping(false)}
        />
      )}
    </group>
  );
});

export interface DistantHouseEntry {
  house: NeighborhoodHouseDTO;
  tier: HouseExteriorTier;
  plot: StreetPlotTransform;
}

/**
 * Ultra-lightweight InstancedMesh LOD renderer for ALL distant houses combined:
 * renders up to 200 distant houses in ONLY 3 DRAW CALLS TOTAL (walls, roofs, windows)!
 */
export const InstancedDistantHouses = memo(function InstancedDistantHouses({
  items,
  onSelect,
  onHoverChange,
}: {
  items: readonly DistantHouseEntry[];
  onSelect: (slug: string) => void;
  onHoverChange: (slug: string | null) => void;
}) {
  const wallRef = useRef<THREE.InstancedMesh>(null);
  const roofRef = useRef<THREE.InstancedMesh>(null);
  const winRef = useRef<THREE.InstancedMesh>(null);

  const frontSlopeGeo = useMemo(() => getFrontSlopeGableRoofGeometry(), []);
  const wallMat = useMemo(
    () =>
      getSharedColorMaterial('nb:lod-wall', {
        color: '#ffffff',
        roughness: 0.9,
      }),
    []
  );
  const roofMat = useMemo(
    () =>
      getSharedColorMaterial('nb:lod-roof', {
        color: '#ffffff',
        roughness: 0.82,
      }),
    []
  );
  const winMat = useMemo(
    () =>
      getSharedColorMaterial('nb:lod-win', {
        color: '#ffb04f',
        emissive: '#ff7d1c',
        emissiveIntensity: 1.45,
        roughness: 0.4,
      }),
    []
  );

  useLayoutEffect(() => {
    const count = items.length;
    if (count === 0) return;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < count; i += 1) {
      const { house, tier, plot } = items[i];
      const w = 2.4 + tier * 0.38;
      const h = tier <= 3 ? 1.55 + tier * 0.14 : tier === 4 ? 2.45 : 3.25;
      const d = 2.1 + tier * 0.18;

      const sinR = Math.sin(plot.rotationY);
      const cosR = Math.cos(plot.rotationY);

      if (wallRef.current) {
        dummy.position.set(plot.x, h * 0.5 + 0.1, plot.z);
        dummy.rotation.set(0, plot.rotationY, 0);
        dummy.scale.set(w, h, d);
        dummy.updateMatrix();
        wallRef.current.setMatrixAt(i, dummy.matrix);

        const wallHex =
          house.theme === 'nam'
            ? '#f0dcb6'
            : house.theme === 'bac'
              ? '#e8d8c5'
              : '#e5bc6e';
        color.set(wallHex);
        wallRef.current.setColorAt(i, color);
      }

      if (roofRef.current) {
        dummy.position.set(plot.x, h + 0.1, plot.z);
        dummy.rotation.set(0, plot.rotationY, 0);
        dummy.scale.set(w + 0.45, tier >= 5 ? 1.1 : 0.95, d + 0.55);
        dummy.updateMatrix();
        roofRef.current.setMatrixAt(i, dummy.matrix);

        const roofHex =
          tier === 1
            ? '#c49b52'
            : house.theme === 'bac'
              ? '#a8422b'
              : '#b84b2e';
        color.set(roofHex);
        roofRef.current.setColorAt(i, color);
      }

      if (winRef.current) {
        const frontOffset = d * 0.52;
        dummy.position.set(
          plot.x + sinR * frontOffset,
          h * 0.44 + 0.1,
          plot.z + cosR * frontOffset
        );
        dummy.rotation.set(0, plot.rotationY, 0);
        dummy.scale.set(w * 0.54, Math.min(1.1, h * 0.42), 0.08);
        dummy.updateMatrix();
        winRef.current.setMatrixAt(i, dummy.matrix);
      }
    }

    if (wallRef.current) {
      wallRef.current.instanceMatrix.needsUpdate = true;
      if (wallRef.current.instanceColor) {
        wallRef.current.instanceColor.needsUpdate = true;
      }
      wallRef.current.computeBoundingSphere();
    }
    if (roofRef.current) {
      roofRef.current.instanceMatrix.needsUpdate = true;
      if (roofRef.current.instanceColor) {
        roofRef.current.instanceColor.needsUpdate = true;
      }
      roofRef.current.computeBoundingSphere();
    }
    if (winRef.current) {
      winRef.current.instanceMatrix.needsUpdate = true;
      winRef.current.computeBoundingSphere();
    }
  }, [items]);

  if (items.length === 0) return null;

  return (
    <group>
      <instancedMesh
        key={`lod-w-${items.length}`}
        ref={wallRef}
        args={[UNIT_BOX_GEO, wallMat, items.length]}
        frustumCulled={false}
        onPointerOver={(e) => {
          if (e.pointerType !== 'mouse' || e.instanceId === undefined) return;
          e.stopPropagation();
          const hit = items[e.instanceId];
          if (hit) onHoverChange(hit.house.slug);
        }}
        onPointerOut={(e) => {
          if (e.pointerType !== 'mouse') return;
          e.stopPropagation();
          onHoverChange(null);
        }}
        onClick={(e) => {
          if (e.instanceId === undefined) return;
          e.stopPropagation();
          const hit = items[e.instanceId];
          if (hit) onSelect(hit.house.slug);
        }}
      />
      <instancedMesh
        key={`lod-r-${items.length}`}
        ref={roofRef}
        args={[frontSlopeGeo, roofMat, items.length]}
        frustumCulled={false}
      />
      <instancedMesh
        key={`lod-g-${items.length}`}
        ref={winRef}
        args={[UNIT_BOX_GEO, winMat, items.length]}
        frustumCulled={false}
      />
    </group>
  );
});
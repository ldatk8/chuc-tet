'use client';

import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getStudioEnvironmentMap } from '@/components/room3d/textures';
import {
  DINH_LANG_CENTER,
  FESTIVAL_SQUARE_CENTER,
  computeHouseExteriorTier,
  computeStreetPlot,
  type HouseExteriorTier,
  type NeighborhoodHouseDTO,
  type StreetAmbience,
  type StreetPlotTransform,
} from '@/lib/neighborhood';
import {
  HouseExteriorMesh,
  InstancedDistantHouses,
} from './HouseExteriorMesh';
import { StreetScenery } from './StreetScenery';

export type StreetCameraMode = 'overview' | 'inspect';

export interface PlottedHouseItem {
  house: NeighborhoodHouseDTO;
  tier: HouseExteriorTier;
  plot: StreetPlotTransform;
}

interface TownCameraState {
  goalX: number;
  goalZ: number;
  currentX: number;
  currentZ: number;
  velocityX: number;
  velocityZ: number;
  zoomMultiplier: number;
  currentZoom: number;
  isDragging: boolean;
}

const TOWN_FOV_DEG = 36;
const TOWN_AZIMUTH_RAD = 0.14;

function getRoofLabelAnchorY(tier: HouseExteriorTier): number {
  switch (tier) {
    case 1:
      return 2.85;
    case 2:
      return 3.1;
    case 3:
      return 3.55;
    case 4:
      return 4.3;
    case 5:
      return 5.05;
    case 6:
      return 5.45;
  }
}

function TownCameraAndHoverBridge({
  plottedHouses,
  labeledHouses,
  selectedSlug,
  hoveredSlug,
  cameraMode,
  ctrlRef,
  keyLightRef,
  hearthLightRef,
  tooltipElRef,
  labelElsRef,
  onWindowCenterChange,
}: {
  plottedHouses: readonly PlottedHouseItem[];
  labeledHouses: readonly PlottedHouseItem[];
  selectedSlug: string | null;
  hoveredSlug: string | null;
  cameraMode: StreetCameraMode;
  ctrlRef: MutableRefObject<TownCameraState>;
  keyLightRef: MutableRefObject<THREE.DirectionalLight | null>;
  hearthLightRef: MutableRefObject<THREE.PointLight | null>;
  tooltipElRef: MutableRefObject<HTMLDivElement | null>;
  labelElsRef: MutableRefObject<Map<string, HTMLButtonElement>>;
  onWindowCenterChange: (cx: number, cz: number) => void;
}) {
  const lastSnappedRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const projVec = useMemo(() => new THREE.Vector3(), []);
  const worldVec = useMemo(() => new THREE.Vector3(), []);

  const hoveredEntry = useMemo(
    () =>
      hoveredSlug
        ? plottedHouses.find((p) => p.house.slug === hoveredSlug) ?? null
        : null,
    [plottedHouses, hoveredSlug]
  );

  const bounds = useMemo(() => {
    let minX = Math.min(-22, DINH_LANG_CENTER.x - 6);
    let maxX = 22;
    let minZ = Math.min(-26, DINH_LANG_CENTER.z - 5);
    const maxZ = 10;
    for (let i = 0; i < plottedHouses.length; i += 1) {
      const p = plottedHouses[i].plot;
      if (p.x - 4 < minX) minX = p.x - 4;
      if (p.x + 4 > maxX) maxX = p.x + 4;
      if (p.z - 4 < minZ) minZ = p.z - 4;
    }
    return { minX, maxX, minZ, maxZ };
  }, [plottedHouses]);

  useFrame(({ camera, size }, delta) => {
    const dt = Math.min(delta, 0.06);
    const ctrl = ctrlRef.current;

    if (!ctrl.isDragging) {
      if (Math.abs(ctrl.velocityX) > 0.02 || Math.abs(ctrl.velocityZ) > 0.02) {
        ctrl.goalX += ctrl.velocityX * dt;
        ctrl.goalZ += ctrl.velocityZ * dt;
        const damp = Math.exp(-dt * 5.6);
        ctrl.velocityX *= damp;
        ctrl.velocityZ *= damp;
      } else {
        ctrl.velocityX = 0;
        ctrl.velocityZ = 0;
      }
    }

    ctrl.goalX = THREE.MathUtils.clamp(ctrl.goalX, bounds.minX, bounds.maxX);
    ctrl.goalZ = THREE.MathUtils.clamp(ctrl.goalZ, bounds.minZ, bounds.maxZ);

    const k = 1 - Math.exp(-dt * 8.2);
    ctrl.currentX = THREE.MathUtils.lerp(ctrl.currentX, ctrl.goalX, k);
    ctrl.currentZ = THREE.MathUtils.lerp(ctrl.currentZ, ctrl.goalZ, k);
    ctrl.currentZoom = THREE.MathUtils.lerp(
      ctrl.currentZoom,
      ctrl.zoomMultiplier,
      k
    );

    const aspect = Math.max(0.44, size.width / Math.max(1, size.height));
    const isPortraitPhone = aspect < 0.86;
    const tanHalfV = Math.tan((TOWN_FOV_DEG * Math.PI) / 360);

    const isSmallVillage = plottedHouses.length <= 6;
    const horizHalfSpan =
      cameraMode === 'inspect'
        ? isPortraitPhone
          ? 5.0
          : 8.6
        : isPortraitPhone
          ? isSmallVillage
            ? 8.8
            : 10.0
          : isSmallVillage
            ? 18.5
            : 22.5;

    const minDesktopDist =
      cameraMode === 'inspect' ? 16.0 : isSmallVillage ? 26.5 : 32.5;
    const distForWidth = horizHalfSpan / (tanHalfV * aspect);
    const baseDist = Math.max(minDesktopDist, distForWidth);

    const dist = THREE.MathUtils.clamp(baseDist * ctrl.currentZoom, 11.5, 68);

    const elevation =
      cameraMode === 'inspect' ? 0.36 : isPortraitPhone ? 0.52 : 0.46;

    const targetY = cameraMode === 'inspect' ? 1.65 : 1.75;
    const portraitZBias =
      isPortraitPhone && cameraMode === 'overview' ? 0.5 : 0;
    const effectiveZ = ctrl.currentZ + portraitZBias;

    const horizDist = dist * Math.cos(elevation);
    const camX = ctrl.currentX + Math.sin(TOWN_AZIMUTH_RAD) * horizDist;
    const camY = targetY + dist * Math.sin(elevation);
    const camZ = effectiveZ + Math.cos(TOWN_AZIMUTH_RAD) * horizDist;

    camera.position.set(camX, camY, camZ);
    camera.lookAt(ctrl.currentX, targetY, effectiveZ - 2.6);
    camera.updateMatrixWorld();

    if (keyLightRef.current) {
      keyLightRef.current.position.set(
        ctrl.currentX + 22,
        22,
        ctrl.currentZ + 14
      );
      keyLightRef.current.target.position.set(ctrl.currentX, 0, ctrl.currentZ);
      keyLightRef.current.target.updateMatrixWorld();
    }

    if (hearthLightRef.current) {
      hearthLightRef.current.position.set(
        ctrl.currentX,
        3.6,
        ctrl.currentZ + 2.0
      );
    }

    // Project homeowner name badges above each full-detail house roof
    const labelEls = labelElsRef.current;
    const topSafeY = size.width < 640 ? 96 : 58;
    const bottomSafeY = Math.max(topSafeY + 24, size.height - 118);

    for (let i = 0; i < labeledHouses.length; i += 1) {
      const entry = labeledHouses[i];
      const el = labelEls.get(entry.house.slug);
      if (!el) continue;

      const anchorY = getRoofLabelAnchorY(entry.tier);
      worldVec.set(entry.plot.x, anchorY, entry.plot.z);
      projVec.copy(worldVec).project(camera);

      const rawPx = (projVec.x * 0.5 + 0.5) * size.width;
      const rawPy = (-projVec.y * 0.5 + 0.5) * size.height;
      const isVisible =
        projVec.z >= -1 &&
        projVec.z <= 1 &&
        rawPx >= 10 &&
        rawPx <= size.width - 10 &&
        rawPy >= topSafeY &&
        rawPy <= bottomSafeY;

      if (!isVisible) {
        if (el.style.opacity !== '0') {
          el.style.opacity = '0';
          el.style.visibility = 'hidden';
          el.style.pointerEvents = 'none';
        }
        continue;
      }

      const px = THREE.MathUtils.clamp(
        rawPx,
        44,
        Math.max(44, size.width - 44)
      );
      const py = rawPy;

      const prevX = el.dataset.tx ? Number(el.dataset.tx) : Number.NaN;
      const prevY = el.dataset.ty ? Number(el.dataset.ty) : Number.NaN;
      if (
        Number.isNaN(prevX) ||
        Math.abs(px - prevX) >= 0.25 ||
        Math.abs(py - prevY) >= 0.25
      ) {
        el.dataset.tx = px.toFixed(1);
        el.dataset.ty = py.toFixed(1);
        el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }

      let nextZIndex: string;
      if (entry.house.slug === selectedSlug) {
        nextZIndex = '25';
      } else if (entry.house.slug === hoveredSlug) {
        nextZIndex = '24';
      } else {
        const dCam = camera.position.distanceTo(worldVec);
        const depthOrder = Math.max(
          1,
          Math.min(22, Math.round(22 - Math.max(0, (dCam - 12) * 0.45)))
        );
        nextZIndex = String(depthOrder);
      }

      if (el.style.zIndex !== nextZIndex) {
        el.style.zIndex = nextZIndex;
      }
      if (el.style.opacity !== '1') {
        el.style.visibility = 'visible';
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
      }
    }

    // Desktop mouse hover tooltip above owner badge
    const tooltipEl = tooltipElRef.current;
    if (tooltipEl) {
      if (!hoveredEntry || ctrl.isDragging) {
        if (tooltipEl.style.opacity !== '0') {
          tooltipEl.style.opacity = '0';
        }
      } else {
        const anchorY = getRoofLabelAnchorY(hoveredEntry.tier);
        projVec.set(hoveredEntry.plot.x, anchorY, hoveredEntry.plot.z);
        projVec.project(camera);

        if (projVec.z < -1 || projVec.z > 1) {
          tooltipEl.style.opacity = '0';
        } else {
          const rawPx = (projVec.x * 0.5 + 0.5) * size.width;
          const rawPy = (-projVec.y * 0.5 + 0.5) * size.height - 32;
          const px = THREE.MathUtils.clamp(
            rawPx,
            90,
            Math.max(90, size.width - 90)
          );
          const py = THREE.MathUtils.clamp(
            rawPy,
            68,
            Math.max(68, size.height - 150)
          );

          tooltipEl.style.opacity = '1';
          tooltipEl.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -100%)`;

          const displayName =
            hoveredEntry.house.title.trim() ||
            `Nhà của ${hoveredEntry.house.ownerName}`;
          const stateKey = `${hoveredEntry.house.slug}:${displayName}:${hoveredEntry.house.wishCount}`;
          if (tooltipEl.dataset.stateKey !== stateKey) {
            tooltipEl.dataset.stateKey = stateKey;
            const titleNode = tooltipEl.querySelector('[data-role="title"]');
            const countNode = tooltipEl.querySelector('[data-role="count"]');
            if (titleNode) titleNode.textContent = displayName;
            if (countNode) {
              countNode.textContent = `🧧 ${hoveredEntry.house.wishCount}`;
            }
          }
        }
      }
    }

    const snapX = Math.round(ctrl.currentX / 10) * 10;
    const snapZ = Math.round(ctrl.currentZ / 10) * 10;
    if (
      snapX !== lastSnappedRef.current.x ||
      snapZ !== lastSnappedRef.current.z
    ) {
      lastSnappedRef.current = { x: snapX, z: snapZ };
      startTransition(() => {
        onWindowCenterChange(snapX, snapZ);
      });
    }
  });

  return null;
}
export interface NeighborhoodCanvasProps {
  houses: readonly NeighborhoodHouseDTO[];
  selectedSlug: string | null;
  onSelectHouse: (slug: string) => void;
  ambience: StreetAmbience;
  cameraMode: StreetCameraMode;
}

export function NeighborhoodCanvas({
  houses,
  selectedSlug,
  onSelectHouse,
  ambience,
  cameraMode,
}: NeighborhoodCanvasProps) {
  const isNight = ambience === 'dem-den-long';
  const [windowCenter, setWindowCenter] = useState<{ x: number; z: number }>({
    x: 0,
    z: 0,
  });
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);
  const [isCompactDevice, setIsCompactDevice] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.innerWidth < 768 ||
      window.matchMedia('(pointer: coarse)').matches
    );
  });

  useEffect(() => {
    const updateDevice = () => {
      setIsCompactDevice(
        window.innerWidth < 768 ||
          window.matchMedia('(pointer: coarse)').matches
      );
    };
    window.addEventListener('resize', updateDevice, { passive: true });
    return () => window.removeEventListener('resize', updateDevice);
  }, []);

  const handleWindowCenterChange = useCallback((cx: number, cz: number) => {
    setWindowCenter({ x: cx, z: cz });
  }, []);

  const plottedHouses = useMemo<PlottedHouseItem[]>(
    () =>
      houses.map((house, idx) => ({
        house,
        tier: computeHouseExteriorTier(house.wishCount),
        plot: computeStreetPlot(idx),
      })),
    [houses]
  );

  const { minHouseZ, maxAbsHouseX } = useMemo(() => {
    let minZ = -24;
    let maxAbsX = 20;
    for (let i = 0; i < plottedHouses.length; i += 1) {
      const p = plottedHouses[i].plot;
      if (p.z < minZ) minZ = p.z;
      if (Math.abs(p.x) > maxAbsX) maxAbsX = Math.abs(p.x);
    }
    return { minHouseZ: minZ, maxAbsHouseX: maxAbsX };
  }, [plottedHouses]);

  const ctrlRef = useRef<TownCameraState>({
    goalX: 0,
    goalZ: 2.0,
    currentX: 0,
    currentZ: 2.4,
    velocityX: 0,
    velocityZ: 0,
    zoomMultiplier: 1,
    currentZoom: 1,
    isDragging: false,
  });

  const hasUserSelectedRef = useRef(false);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hearthLightRef = useRef<THREE.PointLight | null>(null);
  const tooltipElRef = useRef<HTMLDivElement | null>(null);
  const labelElsRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const labelPointerDownRef = useRef<{ x: number; y: number } | null>(null);

  const handleSelectFromScene = useCallback(
    (slug: string) => {
      hasUserSelectedRef.current = true;
      onSelectHouse(slug);
    },
    [onSelectHouse]
  );

  useEffect(() => {
    if (!selectedSlug) return;
    if (!hasUserSelectedRef.current && cameraMode === 'overview') {
      hasUserSelectedRef.current = true;
      return;
    }
    const found = plottedHouses.find((p) => p.house.slug === selectedSlug);
    if (!found) return;
    ctrlRef.current.goalX =
      cameraMode === 'inspect' ? found.plot.x : found.plot.x * 0.65;
    ctrlRef.current.goalZ = found.plot.z + 1.6;
    ctrlRef.current.velocityX = 0;
    ctrlRef.current.velocityZ = 0;
  }, [selectedSlug, cameraMode, plottedHouses]);

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const prevPinchDistRef = useRef<number | null>(null);
  const lastMoveTimeRef = useRef<number>(0);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      ctrlRef.current.isDragging = true;
      ctrlRef.current.velocityX = 0;
      ctrlRef.current.velocityZ = 0;
      lastMoveTimeRef.current = performance.now();

      if (pointersRef.current.size === 2) {
        const pts = Array.from(pointersRef.current.values());
        prevPinchDistRef.current = Math.hypot(
          pts[0].x - pts[1].x,
          pts[0].y - pts[1].y
        );
      }
    },
    []
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const prev = pointersRef.current.get(e.pointerId);
      if (!prev) return;

      const now = performance.now();
      const dtSec = Math.max(0.008, (now - lastMoveTimeRef.current) / 1000);
      lastMoveTimeRef.current = now;

      const cur = { x: e.clientX, y: e.clientY };
      pointersRef.current.set(e.pointerId, cur);

      if (pointersRef.current.size === 2) {
        const pts = Array.from(pointersRef.current.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (prevPinchDistRef.current && dist > 8) {
          const ratio = prevPinchDistRef.current / dist;
          ctrlRef.current.zoomMultiplier = THREE.MathUtils.clamp(
            ctrlRef.current.zoomMultiplier * ratio,
            0.55,
            1.45
          );
        }
        prevPinchDistRef.current = dist;
        return;
      }

      if (pointersRef.current.size === 1) {
        const dx = cur.x - prev.x;
        const dy = cur.y - prev.y;
        const panScale = 0.062 * ctrlRef.current.currentZoom;

        const screenRight = -dx * panScale;
        const screenForward = -dy * panScale * 1.15;
        const cosA = Math.cos(TOWN_AZIMUTH_RAD);
        const sinA = Math.sin(TOWN_AZIMUTH_RAD);

        const deltaX = screenRight * cosA + screenForward * sinA;
        const deltaZ = -screenRight * sinA + screenForward * cosA;

        ctrlRef.current.goalX += deltaX;
        ctrlRef.current.goalZ += deltaZ;
        ctrlRef.current.velocityX = THREE.MathUtils.clamp(
          deltaX / dtSec,
          -45,
          45
        );
        ctrlRef.current.velocityZ = THREE.MathUtils.clamp(
          deltaZ / dtSec,
          -45,
          45
        );
      }
    },
    []
  );

  const handlePointerUpOrCancel = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      pointersRef.current.delete(e.pointerId);
      if (pointersRef.current.size < 2) {
        prevPinchDistRef.current = null;
      }
      if (pointersRef.current.size === 0) {
        ctrlRef.current.isDragging = false;
      }
    },
    []
  );

  const handleWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    ctrlRef.current.zoomMultiplier = THREE.MathUtils.clamp(
      ctrlRef.current.zoomMultiplier * (1 + e.deltaY * 0.0012),
      0.55,
      1.45
    );
  }, []);

  // Adaptive mobile-first LOD budget: strictly caps full-detail houses on phones
  // while keeping distant houses visible in ONLY 3 instanced draw calls!
  const { fullDetailItems, silhouetteItems } = useMemo(() => {
    const fullRadius = isCompactDevice ? 28 : 38;
    const maxFullCount = isCompactDevice ? 18 : 32;
    const lodRadius = isCompactDevice ? 86 : 112;

    const prioritized: Array<{ item: PlottedHouseItem; dist: number; pinned: boolean }> = [];
    const lod: PlottedHouseItem[] = [];

    for (let i = 0; i < plottedHouses.length; i += 1) {
      const item = plottedHouses[i];
      const d = Math.hypot(
        item.plot.x - windowCenter.x,
        item.plot.z - windowCenter.z
      );
      const pinned =
        item.house.slug === selectedSlug || item.house.slug === hoveredSlug;
      if (pinned || d <= fullRadius) {
        prioritized.push({ item, dist: d, pinned });
      } else if (d <= lodRadius) {
        lod.push(item);
      }
    }

    if (prioritized.length <= maxFullCount) {
      return {
        fullDetailItems: prioritized.map((p) => p.item),
        silhouetteItems: lod,
      };
    }

    prioritized.sort(
      (a, b) => Number(b.pinned) - Number(a.pinned) || a.dist - b.dist
    );
    const full = prioritized.slice(0, maxFullCount).map((p) => p.item);
    for (let i = maxFullCount; i < prioritized.length; i += 1) {
      lod.push(prioritized[i].item);
    }
    return { fullDetailItems: full, silhouetteItems: lod };
  }, [plottedHouses, windowCenter, selectedSlug, hoveredSlug, isCompactDevice]);

  // Warm golden twilight (exact public/phố/full.jpg palette) vs festive evening
  const skyHex = isNight ? '#1b1626' : '#74583e';
  const fogHex = isNight ? '#2c2132' : '#856546';
  const shadowMapSize = isCompactDevice ? 512 : 1024;

  return (
    <div
      className={`relative h-full w-full touch-none select-none overflow-hidden ${
        hoveredSlug ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
      }`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      onPointerLeave={(e) => {
        handlePointerUpOrCancel(e);
        setHoveredSlug(null);
      }}
      onWheel={handleWheel}
    >
      <Canvas
        style={{ width: '100%', height: '100%', display: 'block' }}
        shadows="percentage"
        dpr={isCompactDevice ? [1, 1.3] : [1, 1.65]}
        camera={{ fov: TOWN_FOV_DEG, near: 0.6, far: 195, position: [5, 19, 34] }}
        gl={{
          antialias: !isCompactDevice,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: isNight ? 1.06 : 1.0,
        }}
        onCreated={({ gl, scene }) => {
          scene.environment = getStudioEnvironmentMap(gl);
          scene.environmentIntensity = 0.38;
        }}
      >
        <color attach="background" args={[skyHex]} />
        <fog attach="fog" args={[fogHex, 54, 152]} />

        <ambientLight
          color={isNight ? '#ffe3c4' : '#ffecd0'}
          intensity={isNight ? 0.42 : 0.58}
        />
        <hemisphereLight
          args={[
            isNight ? '#757db5' : '#ffdaa8',
            isNight ? '#6e3a22' : '#7a4728',
            isNight ? 0.78 : 0.92,
          ]}
        />
        <directionalLight
          ref={keyLightRef}
          position={[22, 22, 14]}
          color={isNight ? '#ffd1a1' : '#ffd89e'}
          intensity={isNight ? 1.35 : 2.28}
          castShadow
          shadow-mapSize-width={shadowMapSize}
          shadow-mapSize-height={shadowMapSize}
          shadow-camera-near={2}
          shadow-camera-far={84}
          shadow-camera-left={-28}
          shadow-camera-right={28}
          shadow-camera-top={28}
          shadow-camera-bottom={-28}
          shadow-bias={-0.0005}
        />

        {/* Warm roving street hearth light following camera focus */}
        <pointLight
          ref={hearthLightRef}
          position={[0, 3.8, 4]}
          color="#ff9e38"
          intensity={isNight ? 20 : 12}
          distance={34}
          decay={1.45}
        />

        {/* Warm crackling bonfire light right over the Central Bánh Chưng Pot */}
        <pointLight
          position={[FESTIVAL_SQUARE_CENTER.x, 2.8, FESTIVAL_SQUARE_CENTER.z]}
          color="#ff8e24"
          intensity={isNight ? 22 : 13}
          distance={17}
          decay={1.55}
        />

        <StreetScenery
          totalHouses={plottedHouses.length}
          minHouseZ={minHouseZ}
          maxAbsHouseX={maxAbsHouseX}
          isNight={isNight}
        />

        {fullDetailItems.map(({ house, tier, plot }) => (
          <HouseExteriorMesh
            key={house.slug}
            house={house}
            tier={tier}
            position={[plot.x, 0, plot.z]}
            rotationY={plot.rotationY}
            isSelected={house.slug === selectedSlug}
            isHovered={house.slug === hoveredSlug}
            onSelect={handleSelectFromScene}
            onHoverChange={setHoveredSlug}
          />
        ))}

        {/* ALL distant houses rendered in just 3 GPU draw calls total */}
        <InstancedDistantHouses
          items={silhouetteItems}
          onSelect={handleSelectFromScene}
          onHoverChange={setHoveredSlug}
        />

        <TownCameraAndHoverBridge
          plottedHouses={plottedHouses}
          labeledHouses={fullDetailItems}
          selectedSlug={selectedSlug}
          hoveredSlug={hoveredSlug}
          cameraMode={cameraMode}
          ctrlRef={ctrlRef}
          keyLightRef={keyLightRef}
          hearthLightRef={hearthLightRef}
          tooltipElRef={tooltipElRef}
          labelElsRef={labelElsRef}
          onWindowCenterChange={handleWindowCenterChange}
        />
      </Canvas>

      {/* Always-visible homeowner name badges above each full-detail house roof */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {fullDetailItems.map(({ house }) => {
          const isSelected = house.slug === selectedSlug;
          const ownerLabel = house.ownerName.trim() || 'Gia chủ';
          return (
            <button
              key={house.slug}
              type="button"
              ref={(node) => {
                if (node) {
                  labelElsRef.current.set(house.slug, node);
                } else {
                  labelElsRef.current.delete(house.slug);
                }
              }}
              style={{ opacity: 0, visibility: 'hidden', pointerEvents: 'none' }}
              onPointerDown={(e) => {
                labelPointerDownRef.current = { x: e.clientX, y: e.clientY };
              }}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') {
                  setHoveredSlug(house.slug);
                }
              }}
              onPointerLeave={(e) => {
                if (e.pointerType === 'mouse') {
                  setHoveredSlug((prev) => (prev === house.slug ? null : prev));
                }
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (labelPointerDownRef.current) {
                  const dx = e.clientX - labelPointerDownRef.current.x;
                  const dy = e.clientY - labelPointerDownRef.current.y;
                  if (dx * dx + dy * dy > 64) return;
                }
                handleSelectFromScene(house.slug);
              }}
              aria-label={`Chọn nhà của ${ownerLabel}`}
              className={`absolute top-0 left-0 flex max-w-[100px] cursor-pointer items-center justify-center rounded-full border px-2 py-0.5 text-[10.5px] font-semibold leading-tight shadow-[0_3px_10px_rgba(0,0,0,0.45)] backdrop-blur-sm transition-opacity duration-150 will-change-transform sm:max-w-[140px] sm:px-2.5 sm:py-1 sm:text-[11.5px] ${
                isSelected
                  ? 'border-[#ffd98a] bg-[#b5331e]/94 text-[#fff9ec] shadow-[0_4px_14px_rgba(200,62,38,0.55)]'
                  : house.isOwnHouse
                    ? 'border-[#ffd98a]/80 bg-[#2a1a12]/90 text-[#ffe8ad]'
                    : 'border-[#f5c16c]/50 bg-[#1a1118]/86 text-[#fff5df] hover:border-[#ffd98a]/85'
              }`}
            >
              <span className="truncate">{ownerLabel}</span>
              <span
                aria-hidden="true"
                className={`absolute -bottom-[4px] left-1/2 h-1.5 w-1.5 -translate-x-1/2 rotate-45 border-r border-b ${
                  isSelected
                    ? 'border-[#ffd98a] bg-[#b5331e]'
                    : house.isOwnHouse
                      ? 'border-[#ffd98a]/80 bg-[#2a1a12]'
                      : 'border-[#f5c16c]/50 bg-[#1a1118]'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Crisp Hover House-Name Tooltip (desktop mouse hover, positioned above owner badge) */}
      <div
        ref={tooltipElRef}
        role="tooltip"
        style={{ opacity: 0 }}
        className="pointer-events-none absolute top-0 left-0 z-30 flex items-center gap-2 rounded-2xl border border-[#ffd98a]/75 bg-[#241019]/95 px-3 py-1.5 text-xs font-semibold text-[#fff8eb] shadow-[0_10px_28px_rgba(0,0,0,0.55)] backdrop-blur-md transition-opacity duration-150 will-change-transform"
      >
        <span
          data-role="title"
          className="max-w-[210px] truncate font-serif text-[13px] font-bold text-[#ffe8b3]"
        />
        <span
          data-role="count"
          className="shrink-0 rounded-full bg-[#c83e26] px-2 py-0.5 text-[10.5px] font-bold text-[#fff8eb]"
        />
      </div>
    </div>
  );
}

export default NeighborhoodCanvas;
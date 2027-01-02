'use client';

import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type MutableRefObject,
} from 'react';
import Image from 'next/image';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { ROOM_SLOTS } from '@/lib/room-slots';
import { configureThreeConsole } from './configure-three-console';
import { RoomStructure, isRoomThemeWarmed } from './RoomStructure';
import { TetItemMesh } from './TetItemMesh';
import { getStudioEnvironmentMap } from './textures';
import type {
  CameraPresetId,
  ProjectedWishMarker,
  Room3DProps,
  RoomSnapshotCaptureFn,
} from './types';

configureThreeConsole();

const CAMERA_FOV_DEG = 22;
const INTRO_BADGE_PEEK_MS = 2800;
const BASE_AZIMUTH = Math.PI / 4; // 45 deg classic isometric
const BASE_ELEVATION = Math.atan2(0.56, Math.SQRT2); // ~21.6 deg cozy diorama pitch

interface CameraRigOffsets {
  azimuthOffset: number;
  elevationOffset: number;
  zoomMultiplier: number;
  snapImmediate: boolean;
}

interface PresetTargetSpec {
  target: [number, number, number];
  azimuth: number;
  elevation: number;
  distanceFactor: number;
}

function getPresetSpec(
  preset: CameraPresetId,
  isPortraitPhone: boolean
): PresetTargetSpec {
  switch (preset) {
    case 'family':
      return {
        target: [-0.14, 1.05, 0.04],
        azimuth: isPortraitPhone ? 0.66 : 0.68,
        elevation: isPortraitPhone ? 0.36 : 0.35,
        distanceFactor: isPortraitPhone ? 0.48 : 0.56,
      };
    case 'shelf':
      return {
        target: [1.9, 1.56, -2.92],
        azimuth: isPortraitPhone ? 0.48 : 0.44,
        elevation: isPortraitPhone ? 0.32 : 0.3,
        distanceFactor: isPortraitPhone ? 0.46 : 0.54,
      };
    case 'tree':
      return {
        target: [-2.4, 2.02, 1.62],
        azimuth: isPortraitPhone ? 0.98 : 0.92,
        elevation: isPortraitPhone ? 0.34 : 0.32,
        distanceFactor: isPortraitPhone ? 0.49 : 0.56,
      };
    case 'overview':
    default:
      return {
        target: [0, isPortraitPhone ? 1.66 : 1.62, 0],
        azimuth: BASE_AZIMUTH,
        elevation: BASE_ELEVATION,
        distanceFactor: 1.0,
      };
  }
}

function getSnapshotMarkerHeight(group: string): number {
  if (group === 'family') return 2.18;
  if (group === 'shelf') return 0.78;
  if (group === 'wall') return 0.68;
  if (group === 'tree') return 0.44;
  return 0.62;
}

interface SnapshotPlacementEntry {
  wish: { id: string; senderName: string; isPublic: boolean };
  slot: {
    group: ProjectedWishMarker['slotGroup'];
    position: readonly [number, number, number];
  };
}

function RoomSnapshotBridge({
  placements,
  activePage,
  onSnapshotReady,
}: {
  placements: readonly SnapshotPlacementEntry[];
  activePage: number;
  onSnapshotReady?: (capture: RoomSnapshotCaptureFn | null) => void;
}) {
  const { gl, scene, camera } = useThree();
  const placementsRef = useRef(placements);
  const activePageRef = useRef(activePage);

  useEffect(() => {
    placementsRef.current = placements;
    activePageRef.current = activePage;
  }, [placements, activePage]);

  useEffect(() => {
    if (!onSnapshotReady) {
      return;
    }

    const capture: RoomSnapshotCaptureFn = () => {
      try {
        camera.updateMatrixWorld();
        gl.render(scene, camera);

        const domElement = gl.domElement;
        if (!domElement || domElement.width === 0 || domElement.height === 0) {
          return null;
        }

        const dataUrl = domElement.toDataURL('image/png');
        const seenWishIds = new Set<string>();
        const markers: ProjectedWishMarker[] = [];
        const projVec = new THREE.Vector3();

        for (const entry of placementsRef.current) {
          if (seenWishIds.has(entry.wish.id)) continue;
          seenWishIds.add(entry.wish.id);

          const [px, py, pz] = entry.slot.position;
          projVec.set(px, py + getSnapshotMarkerHeight(entry.slot.group), pz);
          projVec.project(camera);

          if (projVec.z < -1 || projVec.z > 1) continue;

          markers.push({
            wishId: entry.wish.id,
            senderName: entry.wish.senderName,
            isPublic: entry.wish.isPublic,
            x: (projVec.x + 1) * 0.5,
            y: (1 - projVec.y) * 0.5,
            slotGroup: entry.slot.group,
          });
        }

        return {
          dataUrl,
          width: domElement.width,
          height: domElement.height,
          markers,
          pageIndex: activePageRef.current,
        };
      } catch {
        return null;
      }
    };

    onSnapshotReady(capture);
    return () => {
      onSnapshotReady(null);
    };
  }, [gl, scene, camera, onSnapshotReady]);

  return null;
}

/**
 * Mobile-first damped camera rig:
 * - Auto-frames cleanly across phone portrait, tablet & desktop
 * - Smoothly glides between Overview / Family / Shelf / Tree presets
 * - Responds to bounded 1-finger touch orbit & 2-finger pinch zoom without ever
 *   exposing cutaway wall backfaces
 */
function MobileFriendlyCameraRig({
  preset,
  offsetsRef,
}: {
  preset: CameraPresetId;
  offsetsRef: MutableRefObject<CameraRigOffsets>;
}) {
  const initializedRef = useRef(false);
  const currentTargetRef = useRef(new THREE.Vector3(0, 1.62, 0));
  const currentAzRef = useRef(BASE_AZIMUTH);
  const currentElRef = useRef(BASE_ELEVATION);
  const currentDistRef = useRef(26);

  useFrame(({ camera, size }, delta) => {
    const aspect = Math.max(0.42, size.width / Math.max(1, size.height));
    const fovRad = (CAMERA_FOV_DEG * Math.PI) / 180;
    const tanHalfV = Math.tan(fovRad / 2);
    const isPortraitPhone = aspect < 0.85;

    // Tighter hero framing on portrait phones so diorama fills ~12% more width comfortably
    const horizontalHalfSpan = isPortraitPhone ? 5.38 : 5.92;
    const distForHeight = 4.22 / tanHalfV;
    const distForWidth = horizontalHalfSpan / (tanHalfV * aspect);
    const baseOverviewDist = Math.max(distForHeight, distForWidth);

    const spec = getPresetSpec(preset, isPortraitPhone);
    const offsets = offsetsRef.current;

    const goalAz = THREE.MathUtils.clamp(
      spec.azimuth + offsets.azimuthOffset,
      0.22,
      1.34
    );
    const goalEl = THREE.MathUtils.clamp(
      spec.elevation + offsets.elevationOffset,
      0.24,
      0.72
    );
    const goalDist = THREE.MathUtils.clamp(
      baseOverviewDist * spec.distanceFactor * offsets.zoomMultiplier,
      9.2,
      baseOverviewDist * 1.18
    );

    const goalTx = spec.target[0];
    const goalTy = spec.target[1];
    const goalTz = spec.target[2];

    if (!initializedRef.current || offsets.snapImmediate) {
      initializedRef.current = true;
      offsets.snapImmediate = false;
      currentTargetRef.current.set(goalTx, goalTy, goalTz);
      currentAzRef.current = goalAz;
      currentElRef.current = goalEl;
      currentDistRef.current = goalDist;
    } else {
      const k = 1 - Math.exp(-Math.min(delta, 0.08) * 7.5);
      currentTargetRef.current.x = THREE.MathUtils.lerp(
        currentTargetRef.current.x,
        goalTx,
        k
      );
      currentTargetRef.current.y = THREE.MathUtils.lerp(
        currentTargetRef.current.y,
        goalTy,
        k
      );
      currentTargetRef.current.z = THREE.MathUtils.lerp(
        currentTargetRef.current.z,
        goalTz,
        k
      );
      currentAzRef.current = THREE.MathUtils.lerp(currentAzRef.current, goalAz, k);
      currentElRef.current = THREE.MathUtils.lerp(currentElRef.current, goalEl, k);
      currentDistRef.current = THREE.MathUtils.lerp(
        currentDistRef.current,
        goalDist,
        k
      );
    }

    const rHoriz = currentDistRef.current * Math.cos(currentElRef.current);
    const dx = Math.sin(currentAzRef.current) * rHoriz;
    const dz = Math.cos(currentAzRef.current) * rHoriz;
    const dy = Math.sin(currentElRef.current) * currentDistRef.current;

    const tgt = currentTargetRef.current;
    camera.position.set(tgt.x + dx, tgt.y + dy, tgt.z + dz);
    camera.lookAt(tgt.x, tgt.y, tgt.z);
    camera.updateProjectionMatrix();
  });

  return null;
}

const MOBILE_MEDIA_QUERY = '(max-width: 639px)';

function subscribeMobileQuery(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mql = window.matchMedia(MOBILE_MEDIA_QUERY);
  mql.addEventListener('change', onStoreChange);
  return () => mql.removeEventListener('change', onStoreChange);
}

function getMobileSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
  }
  return window.innerWidth < 640;
}

function getMobileServerSnapshot(): boolean {
  return false;
}

function subscribeNoop(): () => void {
  return () => {};
}

let cachedWebGLSupport: boolean | null = null;

function getWebGLSnapshot(): boolean {
  if (cachedWebGLSupport !== null) {
    return cachedWebGLSupport;
  }
  if (typeof document === 'undefined') {
    return true;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    cachedWebGLSupport = gl !== null;
    if (gl && 'getExtension' in gl) {
      (gl as WebGLRenderingContext)
        .getExtension('WEBGL_lose_context')
        ?.loseContext();
    }
    return cachedWebGLSupport;
  } catch {
    cachedWebGLSupport = false;
    return false;
  }
}

function getServerSnapshot(): boolean {
  return true;
}
export function LivingRoomCanvas({
  theme,
  cozyLevel,
  wishes,
  activePage,
  replayVisibleCount = null,
  selectedWishId = null,
  recentWishId = null,
  onSelectWish,
  onSnapshotReady,
  onIntentWish,
  previewMode = false,
  cameraPreset,
  onCameraPresetChange,
  interactiveCamera = true,
  allowWheelZoom = true,
  paused = false,
  posterSrc,
}: Room3DProps) {
  const webglSupported = useSyncExternalStore(
    subscribeNoop,
    getWebGLSnapshot,
    getServerSnapshot
  );
  const isMobile = useSyncExternalStore(
    subscribeMobileQuery,
    getMobileSnapshot,
    getMobileServerSnapshot
  );

  const preWarmed = isRoomThemeWarmed(theme);
  const dirLightRef = useRef<THREE.DirectionalLight | null>(null);
  const [canvasReady, setCanvasReady] = useState(false);
  const [buildStage, setBuildStage] = useState<1 | 2 | 3 | 4>(() =>
    preWarmed ? 4 : 1
  );
  const [mountedCount, setMountedCount] = useState(0);
  const [qualityMode, setQualityMode] = useState<'draft' | 'hd'>('draft');
  const [peekDismissedPage, setPeekDismissedPage] = useState<string | null>(null);

  // Controlled or uncontrolled camera preset + smooth touch/pinch interaction state
  const [internalPreset, setInternalPreset] = useState<CameraPresetId>('overview');
  const activePreset = cameraPreset ?? internalPreset;
  const [isUserAdjusted, setIsUserAdjusted] = useState(false);

  const offsetsRef = useRef<CameraRigOffsets>({
    azimuthOffset: 0,
    elevationOffset: 0,
    zoomMultiplier: 1,
    snapImmediate: false,
  });

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(
    new Map()
  );
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);
  const dragStartRef = useRef<{ x: number; y: number; moved: boolean } | null>(
    null
  );
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);

  const setPreset = useCallback(
    (next: CameraPresetId) => {
      offsetsRef.current.azimuthOffset = 0;
      offsetsRef.current.elevationOffset = 0;
      offsetsRef.current.zoomMultiplier = 1;
      setIsUserAdjusted(false);
      if (onCameraPresetChange) {
        onCameraPresetChange(next);
      } else {
        setInternalPreset(next);
      }
    },
    [onCameraPresetChange]
  );

  // Reset manual drag/zoom offsets whenever parent changes cameraPreset
  useEffect(() => {
    offsetsRef.current.azimuthOffset = 0;
    offsetsRef.current.elevationOffset = 0;
    offsetsRef.current.zoomMultiplier = 1;
    const raf = window.requestAnimationFrame(() => setIsUserAdjusted(false));
    return () => window.cancelAnimationFrame(raf);
  }, [activePreset]);

  const handleResetView = useCallback(() => {
    setPreset('overview');
  }, [setPreset]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!interactiveCamera || paused) return;
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointersRef.current.size === 1) {
        dragStartRef.current = { x: e.clientX, y: e.clientY, moved: false };
        pinchStartDistRef.current = null;
      } else if (activePointersRef.current.size === 2) {
        const pts = Array.from(activePointersRef.current.values());
        pinchStartDistRef.current = Math.hypot(
          pts[1].x - pts[0].x,
          pts[1].y - pts[0].y
        );
        pinchStartZoomRef.current = offsetsRef.current.zoomMultiplier;
        dragStartRef.current = null;
      }
    },
    [interactiveCamera, paused]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!interactiveCamera || paused) return;
      const prev = activePointersRef.current.get(e.pointerId);
      if (!prev) return;

      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      // Two-finger pinch-to-zoom on mobile
      if (
        activePointersRef.current.size === 2 &&
        pinchStartDistRef.current !== null &&
        pinchStartDistRef.current > 8
      ) {
        const pts = Array.from(activePointersRef.current.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const ratio = pinchStartDistRef.current / Math.max(10, dist);
        offsetsRef.current.zoomMultiplier = THREE.MathUtils.clamp(
          pinchStartZoomRef.current * ratio,
          0.44,
          1.15
        );
        setIsUserAdjusted(true);
        return;
      }

      // Single-finger / mouse bounded diorama orbit
      if (activePointersRef.current.size === 1 && dragStartRef.current) {
        const totalDist = Math.hypot(
          e.clientX - dragStartRef.current.x,
          e.clientY - dragStartRef.current.y
        );
        if (!dragStartRef.current.moved && totalDist < 6) {
          return;
        }
        dragStartRef.current.moved = true;

        offsetsRef.current.azimuthOffset = THREE.MathUtils.clamp(
          offsetsRef.current.azimuthOffset - dx * 0.0046,
          -0.44,
          0.44
        );
        offsetsRef.current.elevationOffset = THREE.MathUtils.clamp(
          offsetsRef.current.elevationOffset + dy * 0.0032,
          -0.16,
          0.22
        );
        setIsUserAdjusted(true);
      }
    },
    [interactiveCamera, paused]
  );

  const handlePointerUpOrCancel = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const wasQuickTap =
        dragStartRef.current !== null &&
        !dragStartRef.current.moved &&
        activePointersRef.current.size === 1;

      activePointersRef.current.delete(e.pointerId);
      if (activePointersRef.current.size < 2) {
        pinchStartDistRef.current = null;
      }
      if (activePointersRef.current.size === 0) {
        dragStartRef.current = null;
      }

      // Double-tap smoothly toggles close-up on family vs full overview
      if (interactiveCamera && !paused && wasQuickTap) {
        const now = Date.now();
        const last = lastTapRef.current;
        if (
          last &&
          now - last.time < 290 &&
          Math.hypot(e.clientX - last.x, e.clientY - last.y) < 28
        ) {
          lastTapRef.current = null;
          setPreset(activePreset === 'overview' ? 'family' : 'overview');
        } else {
          lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
        }
      }
    },
    [interactiveCamera, paused, activePreset, setPreset]
  );

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      if (!interactiveCamera || !allowWheelZoom || paused) return;
      const delta = Math.sign(e.deltaY) * 0.075;
      offsetsRef.current.zoomMultiplier = THREE.MathUtils.clamp(
        offsetsRef.current.zoomMultiplier + delta,
        0.44,
        1.15
      );
      setIsUserAdjusted(true);
    },
    [interactiveCamera, allowWheelZoom, paused]
  );

  const visiblePlacements = useMemo(() => {
    const sourceWishes =
      replayVisibleCount != null
        ? wishes.slice(0, Math.max(0, replayVisibleCount))
        : wishes;

    return sourceWishes.flatMap((wish) =>
      wish.placements
        .filter((placement) => placement.pageIndex === activePage)
        .map((placement) => {
          const slot = ROOM_SLOTS[placement.slotIndex];
          if (!slot) return null;
          return {
            key: `${wish.id}-${placement.pageIndex}-${placement.slotIndex}`,
            wish,
            placement,
            slot,
          };
        })
        .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    );
  }, [wishes, activePage, replayVisibleCount]);

  const targetCount = visiblePlacements.length;
  const peekKey = String(activePage);
  const isIntroPeeking =
    !previewMode &&
    replayVisibleCount === null &&
    peekDismissedPage !== peekKey;

  const latestWishId = useMemo(() => {
    if (replayVisibleCount != null) {
      const visible = wishes.slice(0, Math.max(0, replayVisibleCount));
      return visible.length > 0 ? visible[visible.length - 1].id : null;
    }
    if (recentWishId && wishes.some((wish) => wish.id === recentWishId)) {
      return recentWishId;
    }
    if (wishes.length === 0) {
      return null;
    }
    let newest = wishes[0];
    let newestTime = Date.parse(newest.createdAt);
    for (let i = 1; i < wishes.length; i += 1) {
      const candidate = wishes[i];
      const candidateTime = Date.parse(candidate.createdAt);
      if (
        !Number.isNaN(candidateTime) &&
        (Number.isNaN(newestTime) || candidateTime >= newestTime)
      ) {
        newest = candidate;
        newestTime = candidateTime;
      }
    }
    return newest.id;
  }, [wishes, recentWishId, replayVisibleCount]);

  const primaryPlacementKeyByWishId = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of visiblePlacements) {
      if (!map.has(entry.wish.id)) {
        map.set(entry.wish.id, entry.key);
      }
    }
    return map;
  }, [visiblePlacements]);

  useEffect(() => {
    if (
      paused ||
      previewMode ||
      !canvasReady ||
      buildStage < 4 ||
      replayVisibleCount != null ||
      mountedCount < targetCount ||
      targetCount === 0 ||
      peekDismissedPage === peekKey
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      setPeekDismissedPage(peekKey);
    }, INTRO_BADGE_PEEK_MS);

    return () => window.clearTimeout(timer);
  }, [
    paused,
    previewMode,
    canvasReady,
    buildStage,
    replayVisibleCount,
    mountedCount,
    targetCount,
    peekDismissedPage,
    peekKey,
  ]);

  useEffect(() => {
    if (!canvasReady || paused || buildStage >= 4) {
      return;
    }

    const timer = window.setTimeout(() => {
      startTransition(() => {
        setBuildStage((prev) =>
          prev < 4 ? ((prev + 1) as 1 | 2 | 3 | 4) : 4
        );
      });
    }, 48);

    return () => window.clearTimeout(timer);
  }, [canvasReady, paused, buildStage]);

  useEffect(() => {
    if (
      !canvasReady ||
      paused ||
      buildStage < 4 ||
      replayVisibleCount != null ||
      mountedCount >= targetCount
    ) {
      return;
    }

    const batchStep = preWarmed ? 4 : 2;
    const stepMs = preWarmed ? 32 : 40;
    const timer = window.setTimeout(() => {
      startTransition(() => {
        setMountedCount((prev) => Math.min(prev + batchStep, targetCount));
      });
    }, stepMs);

    return () => window.clearTimeout(timer);
  }, [
    canvasReady,
    paused,
    buildStage,
    replayVisibleCount,
    mountedCount,
    targetCount,
    preWarmed,
  ]);

  useEffect(() => {
    const itemsReady =
      replayVisibleCount != null || mountedCount >= targetCount;
    if (!canvasReady || paused || buildStage < 4 || !itemsReady || qualityMode === 'hd') {
      return;
    }

    let cancelled = false;
    let idleId: number | undefined;

    const upgradeToHd = () => {
      if (!cancelled) {
        startTransition(() => setQualityMode('hd'));
      }
    };

    const timeoutId = window.setTimeout(() => {
      if (cancelled) return;
      if (typeof window.requestIdleCallback === 'function') {
        idleId = window.requestIdleCallback(upgradeToHd, { timeout: 360 });
      } else {
        upgradeToHd();
      }
    }, preWarmed ? 130 : 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      if (idleId !== undefined && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
      }
    };
  }, [
    canvasReady,
    paused,
    buildStage,
    mountedCount,
    targetCount,
    replayVisibleCount,
    qualityMode,
    preWarmed,
  ]);

  useEffect(() => {
    const light = dirLightRef.current;
    if (!light || qualityMode !== 'hd' || paused) {
      return;
    }
    light.shadow.autoUpdate = true;
    light.shadow.needsUpdate = true;

    if (buildStage < 4 || (replayVisibleCount == null && mountedCount < targetCount)) {
      return;
    }

    const freezeTimer = window.setTimeout(() => {
      if (dirLightRef.current) {
        dirLightRef.current.shadow.autoUpdate = false;
      }
    }, 650);

    return () => {
      window.clearTimeout(freezeTimer);
    };
  }, [
    qualityMode,
    paused,
    buildStage,
    mountedCount,
    targetCount,
    activePage,
    theme,
    cozyLevel,
    replayVisibleCount,
    wishes.length,
  ]);

  const renderedPlacements =
    buildStage < 4
      ? []
      : replayVisibleCount != null
        ? visiblePlacements
        : visiblePlacements.slice(0, mountedCount);

  if (!webglSupported) {
    return (
      <div className="flex h-full min-h-[260px] w-full flex-col items-center justify-center rounded-3xl border border-amber-200/70 bg-gradient-to-b from-[#fff8ec] to-[#f4e2c2] p-6 text-center text-[#5c261c]">
        <div className="mb-3 text-4xl">🏮</div>
        <h3 className="text-lg font-bold">Thiết bị chưa hỗ trợ hiển thị 3D WebGL</h3>
        <p className="mt-2 max-w-md text-sm text-[#7a4533]">
          Bạn vẫn có thể đọc và gửi lời chúc Tết bình thường. Hãy bật tăng tốc phần cứng
          hoặc mở trên trình duyệt hiện đại hơn để ngắm phòng khách 3D nhé!
        </p>
      </div>
    );
  }

  const isHd = qualityMode === 'hd';
  const warmGlowIntensity =
    cozyLevel === 0 ? 0.72 : cozyLevel === 1 ? 1.25 : cozyLevel === 2 ? 1.9 : 2.55;
  const ambientIntensity =
    cozyLevel === 0 ? 0.4 : cozyLevel === 1 ? 0.36 : cozyLevel === 2 ? 0.33 : 0.35;
  const keyColor = theme === 'nam' ? '#fff4d6' : theme === 'xua' ? '#ffe5be' : '#ffeed6';

  const stageClass = !canvasReady
    ? 'opacity-0 blur-[3px] scale-[1.01]'
    : isHd
      ? 'opacity-100 blur-0 scale-100'
      : 'opacity-100 blur-[1px] scale-[1.003]';

  const showStreamPill =
    !paused &&
    canvasReady &&
    replayVisibleCount == null &&
    (buildStage < 4 || mountedCount < targetCount || !isHd);

  const streamLabel =
    buildStage < 4
      ? 'Đang dựng không gian phòng khách...'
      : mountedCount < targetCount
        ? `Đang bày đồ Tết (${mountedCount}/${targetCount})...`
        : 'Đang làm nét HD...';

  return (
    <div
      className={`relative h-full w-full select-none ${
        interactiveCamera ? 'touch-none cursor-grab active:cursor-grabbing' : ''
      }`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      onPointerLeave={handlePointerUpOrCancel}
      onWheel={handleWheel}
    >
      {posterSrc && !canvasReady && (
        <Image
          src={posterSrc}
          alt=""
          fill
          sizes="100vw"
          className="pointer-events-none object-contain opacity-65 blur-[1px] transition-opacity duration-500"
          aria-hidden="true"
        />
      )}
      <div
        className={`h-full w-full transition-[opacity,filter,transform] duration-500 ease-out ${stageClass}`}
      >
        <Canvas
          frameloop={paused ? 'demand' : 'always'}
          shadows="percentage"
          dpr={isHd ? (isMobile ? [1.2, 1.65] : [1.5, 2]) : 0.8}
          camera={{ position: [12.8, 10.6, 12.8], fov: CAMERA_FOV_DEG, near: 0.5, far: 120 }}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.04,
          }}
          onCreated={({ gl, scene }) => {
            scene.environment = getStudioEnvironmentMap(gl);
            scene.environmentIntensity = 0.66;
            if (!gl.domElement.dataset.contextGuard) {
              gl.domElement.dataset.contextGuard = '1';
              gl.domElement.addEventListener(
                'webglcontextlost',
                (event) => {
                  event.preventDefault();
                },
                false
              );
            }
            setCanvasReady(true);
          }}
        >
          <MobileFriendlyCameraRig preset={activePreset} offsetsRef={offsetsRef} />
          <RoomSnapshotBridge
            placements={visiblePlacements}
            activePage={activePage}
            onSnapshotReady={onSnapshotReady}
          />

          <hemisphereLight args={['#fff5e2', '#703f28', 0.64]} />
          <ambientLight intensity={ambientIntensity} color="#fff2dc" />

          <directionalLight
            ref={dirLightRef}
            position={[8.5, 14.5, 9.5]}
            intensity={1.78}
            color={keyColor}
            castShadow={isHd}
            shadow-mapSize={isMobile ? [1024, 1024] : [2048, 2048]}
            shadow-camera-left={-6.2}
            shadow-camera-right={6.2}
            shadow-camera-top={6.2}
            shadow-camera-bottom={-6.2}
            shadow-camera-near={2}
            shadow-camera-far={34}
            shadow-bias={-0.0004}
            shadow-normalBias={0.022}
            shadow-radius={3}
          />

          <directionalLight position={[-10, 6.5, -6]} intensity={0.58} color="#cadbff" />

          <pointLight
            position={[-2.15, 3.15, 1.95]}
            intensity={warmGlowIntensity}
            distance={12}
            decay={2}
            color="#ffc96b"
          />

          {cozyLevel >= 2 && (
            <pointLight
              position={[0.15, 2.45, 0.72]}
              intensity={cozyLevel === 3 ? 1.85 : 1.25}
              distance={9.5}
              decay={2}
              color="#ffcf78"
            />
          )}

          <RoomStructure theme={theme} cozyLevel={cozyLevel} buildStage={buildStage} />

          {renderedPlacements.map(({ key, wish, placement, slot }) => {
            const isPrimaryForWish =
              primaryPlacementKeyByWishId.get(wish.id) === key;
            return (
              <TetItemMesh
                key={key}
                wish={wish}
                placement={placement}
                slot={slot}
                isSelected={selectedWishId === wish.id}
                alwaysShowBadge={isPrimaryForWish && wish.id === latestWishId}
                peekBadge={isPrimaryForWish && isIntroPeeking}
                previewMode={previewMode}
                onSelectWish={onSelectWish}
                onIntentWish={onIntentWish}
              />
            );
          })}
        </Canvas>
      </div>

      {isUserAdjusted && !paused && canvasReady && (
        <button
          type="button"
          onClick={handleResetView}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute right-3 bottom-3 z-20 inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#f5c16c]/45 bg-[#1d0b13]/82 px-2.5 py-1 text-[11px] font-semibold text-[#ffe3a3] shadow-lg backdrop-blur-md transition hover:border-[#ffd98a] hover:bg-[#2d121d]"
        >
          <span aria-hidden="true">↺</span>
          <span>Góc chuẩn</span>
        </button>
      )}

      {showStreamPill && (
        <div className="pointer-events-none absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-[#f5c16c]/35 bg-[#1d0b13]/78 px-3 py-1 text-[11px] font-medium text-[#ffe3a3] backdrop-blur-md">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#ffd98a]" />
          <span>{streamLabel}</span>
        </div>
      )}
    </div>
  );
}

export default LivingRoomCanvas;

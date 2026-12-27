'use client';

import {
  startTransition,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import Image from 'next/image';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { ROOM_SLOTS } from '@/lib/room-slots';
import { RoomStructure } from './RoomStructure';
import { TetItemMesh } from './TetItemMesh';
import { getStudioEnvironmentMap } from './textures';
import type { Room3DProps } from './types';

const CAMERA_FOV_DEG = 22;
const INTRO_BADGE_PEEK_MS = 2800;
const CAMERA_TARGET: readonly [number, number, number] = [0, 1.48, 0];
const ISO_LEN = Math.hypot(1, 0.74, 1);
const ISO_DIR: readonly [number, number, number] = [
  1 / ISO_LEN,
  0.74 / ISO_LEN,
  1 / ISO_LEN,
];

function FixedIsometricCamera() {
  const { camera, size } = useThree();

  useEffect(() => {
    const aspect = Math.max(0.45, size.width / Math.max(1, size.height));
    const fovRad = (CAMERA_FOV_DEG * Math.PI) / 180;
    const tanHalfV = Math.tan(fovRad / 2);

    const isPortraitPhone = aspect < 0.85;
    const targetY = isPortraitPhone ? 1.56 : CAMERA_TARGET[1];
    const horizontalHalfSpan = isPortraitPhone ? 5.15 : 5.65;

    const distForHeight = 3.95 / tanHalfV;
    const distForWidth = horizontalHalfSpan / (tanHalfV * aspect);
    const dist = Math.max(distForHeight, distForWidth);

    camera.position.set(
      CAMERA_TARGET[0] + ISO_DIR[0] * dist,
      targetY + ISO_DIR[1] * dist,
      CAMERA_TARGET[2] + ISO_DIR[2] * dist
    );
    camera.lookAt(CAMERA_TARGET[0], targetY, CAMERA_TARGET[2]);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);

  return null;
}


function getMobileSnapshot(): boolean {
  return typeof window !== 'undefined' && window.innerWidth < 640;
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
  previewMode = false,
  paused = false,
  posterSrc,
}: Room3DProps) {
  const webglSupported = useSyncExternalStore(
    subscribeNoop,
    getWebGLSnapshot,
    getServerSnapshot
  );
  const isMobile = useSyncExternalStore(
    subscribeNoop,
    getMobileSnapshot,
    getMobileServerSnapshot
  );

  const [canvasReady, setCanvasReady] = useState(false);
  const [buildStage, setBuildStage] = useState<1 | 2 | 3 | 4>(1);
  const [mountedCount, setMountedCount] = useState(0);
  const [qualityMode, setQualityMode] = useState<'draft' | 'hd'>('draft');
  const [peekDismissedPage, setPeekDismissedPage] = useState<string | null>(null);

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
    }, 80);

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

    const timer = window.setTimeout(() => {
      startTransition(() => {
        setMountedCount((prev) => Math.min(prev + 1, targetCount));
      });
    }, 75);

    return () => window.clearTimeout(timer);
  }, [
    canvasReady,
    paused,
    buildStage,
    replayVisibleCount,
    mountedCount,
    targetCount,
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
        idleId = window.requestIdleCallback(upgradeToHd, { timeout: 650 });
      } else {
        upgradeToHd();
      }
    }, 320);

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
  ]);

  const renderedPlacements =
    buildStage < 4
      ? []
      : replayVisibleCount != null
        ? visiblePlacements
        : visiblePlacements.slice(0, mountedCount);

  if (!webglSupported) {
    return (
      <div className="flex h-full min-h-[360px] w-full flex-col items-center justify-center rounded-3xl border border-amber-200/70 bg-gradient-to-b from-[#fff8ec] to-[#f4e2c2] p-6 text-center text-[#5c261c]">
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
    <div className="relative h-full w-full select-none">
      {posterSrc && !canvasReady && (
        <Image
          src={posterSrc}
          alt=""
          fill
          sizes="100vw"
          className="pointer-events-none scale-105 object-cover opacity-45 blur-[2px] transition-opacity duration-500"
          aria-hidden="true"
        />
      )}
      <div
        className={`h-full w-full transition-[opacity,filter,transform] duration-500 ease-out ${stageClass}`}
      >
        <Canvas
          frameloop={paused ? 'demand' : 'always'}
          shadows
          dpr={isHd ? (isMobile ? [1.25, 1.75] : [1.5, 2]) : 0.8}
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
          <FixedIsometricCamera />

          {/* Warm hemisphere fill (ceiling cream -> floor warm rosewood bounce) */}
          <hemisphereLight args={['#fff5e2', '#703f28', 0.64]} />

          {/* Ambient base light */}
          <ambientLight intensity={ambientIntensity} color="#fff2dc" />

          {/* Key directional light casting soft crisp studio shadows */}
          <directionalLight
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

          {/* Subtle cool twilight rim light from back-left to separate silhouettes */}
          <directionalLight position={[-10, 6.5, -6]} intensity={0.58} color="#cadbff" />

          {/* Cozy golden interior accent near front-left Đào/Mai tree */}
          <pointLight
            position={[-2.15, 3.15, 1.95]}
            intensity={warmGlowIntensity}
            distance={12}
            decay={2}
            color="#ffc96b"
          />

          {/* Celebratory warm bounce over center tea table at cozy levels >= 2 */}
          {cozyLevel >= 2 && (
            <pointLight
              position={[0.42, 2.35, 1.18]}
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
              />
            );
          })}
        </Canvas>
      </div>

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

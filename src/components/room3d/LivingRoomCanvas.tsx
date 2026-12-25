'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { ROOM_SLOTS } from '@/lib/room-slots';
import { RoomStructure } from './RoomStructure';
import { TetItemMesh } from './TetItemMesh';
import type { Room3DProps } from './types';

function subscribeNoop(): () => void {
  return () => {};
}

function getWebGLSnapshot(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    return gl !== null;
  } catch {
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
  onSelectWish,
  previewMode = false,
}: Room3DProps) {
  const webglSupported = useSyncExternalStore(
    subscribeNoop,
    getWebGLSnapshot,
    getServerSnapshot
  );

  const [canvasReady, setCanvasReady] = useState(false);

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

  // Progressive staged mounting: reveal items in batches of 6 every 75ms when not replaying
  // so 30-36 items never stall mobile GPUs on frame 1.
  const [mountedCount, setMountedCount] = useState(6);
  const targetCount = visiblePlacements.length;

  useEffect(() => {
    if (replayVisibleCount != null || targetCount <= 6) {
      return;
    }

    const timer = window.setInterval(() => {
      setMountedCount((prev) => {
        if (prev >= targetCount) {
          window.clearInterval(timer);
          return prev;
        }
        return Math.min(prev + 6, targetCount);
      });
    }, 75);

    return () => window.clearInterval(timer);
  }, [replayVisibleCount, targetCount]);

  const renderedPlacements =
    replayVisibleCount != null || targetCount <= 6
      ? visiblePlacements
      : visiblePlacements.slice(0, mountedCount);

  if (!webglSupported) {
    return (
      <div className="flex h-full min-h-[360px] w-full flex-col items-center justify-center rounded-3xl border border-amber-200/70 bg-gradient-to-b from-[#fff8ec] to-[#f4e2c2] p-6 text-center text-[#5c261c]">
        <div className="mb-3 text-4xl">🏮</div>
        <h3 className="text-lg font-bold">Thiết bị chưa hỗ trợ hiển thị 3D WebGL</h3>
        <p className="mt-2 max-w-md text-sm text-[#7a4533]">
          Bạn vẫn có thể đọc và gửi lời chúc Tết bình thường. Hãy bật tăng tốc phần cứng
          hoặc mở trên trình duyệt hiện đại hơn để dạo quanh phòng khách 3D nhé!
        </p>
      </div>
    );
  }

  const warmGlowIntensity =
    cozyLevel === 0 ? 0.65 : cozyLevel === 1 ? 1.15 : cozyLevel === 2 ? 1.75 : 2.35;
  const ambientIntensity =
    cozyLevel === 0 ? 0.68 : cozyLevel === 1 ? 0.62 : cozyLevel === 2 ? 0.56 : 0.58;
  const keyColor = theme === 'nam' ? '#fff4d6' : theme === 'xua' ? '#ffe4bd' : '#ffecd2';

  return (
    <div
      className={`relative h-full w-full select-none transition-opacity duration-500 ${
        canvasReady ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: [13.5, 10.8, 13.5], fov: 30, near: 0.1, far: 100 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        onCreated={() => setCanvasReady(true)}
      >
        {/* Warm hemisphere fill (ceiling cream -> floor warm wood bounce) */}
        <hemisphereLight args={['#fff5e2', '#7a4b32', 0.85]} />

        {/* Ambient base light */}
        <ambientLight intensity={ambientIntensity} color="#fff2dc" />

        {/* Key directional light from front-top-left casting soft shadows */}
        <directionalLight
          position={[8.5, 14.5, 9.5]}
          intensity={1.55}
          color={keyColor}
          castShadow
          shadow-mapSize={[512, 512]}
          shadow-camera-left={-7}
          shadow-camera-right={7}
          shadow-camera-top={7}
          shadow-camera-bottom={-7}
          shadow-camera-near={2}
          shadow-camera-far={34}
          shadow-bias={-0.0005}
        />

        {/* Subtle cool rim light from back-left to separate silhouettes */}
        <directionalLight position={[-10, 6, -6]} intensity={0.42} color="#c5d7ff" />

        {/* Cozy golden interior accent near the Đào/Mai tree & tea table */}
        <pointLight
          position={[-1.8, 3.2, -1.6]}
          intensity={warmGlowIntensity}
          distance={12}
          decay={2}
          color="#ffc96b"
        />

        {/* Celebratory warm bounce over the tea table at cozy levels >= 2 */}
        {cozyLevel >= 2 && (
          <pointLight
            position={[0.7, 2.2, 0.8]}
            intensity={cozyLevel === 3 ? 1.8 : 1.15}
            distance={8.5}
            decay={2}
            color="#ffcf78"
          />
        )}

        <RoomStructure theme={theme} cozyLevel={cozyLevel} />

        {renderedPlacements.map(({ key, wish, placement, slot }) => (
          <TetItemMesh
            key={key}
            wish={wish}
            placement={placement}
            slot={slot}
            isSelected={selectedWishId === wish.id}
            previewMode={previewMode}
            onSelectWish={onSelectWish}
          />
        ))}

        <OrbitControls
          makeDefault
          target={[0, 1.35, 0]}
          enablePan={false}
          enableDamping
          dampingFactor={0.07}
          minAzimuthAngle={0.08}
          maxAzimuthAngle={Math.PI / 2 - 0.08}
          minPolarAngle={Math.PI / 5.5}
          maxPolarAngle={Math.PI / 2.25}
          minDistance={9.5}
          maxDistance={26}
        />
      </Canvas>
    </div>
  );
}

export default LivingRoomCanvas;

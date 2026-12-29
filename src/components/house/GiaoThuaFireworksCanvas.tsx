'use client';

import {
  useEffect,
  useImperativeHandle,
  useRef,
  type Ref,
} from 'react';
import { playFireworkBurst } from '@/lib/giao-thua-sfx';
import type { HouseTheme } from '@/types/house';

export type FireworksIntensity = 'countdown' | 'celebration' | 'ambient';

export interface GiaoThuaFireworksHandle {
  triggerBurst: (xRatio?: number, yRatio?: number, grand?: boolean) => void;
}

interface GiaoThuaFireworksCanvasProps {
  theme: HouseTheme;
  intensity: FireworksIntensity;
  soundEnabled: boolean;
  ref?: Ref<GiaoThuaFireworksHandle>;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  drag: number;
  gravity: number;
  twinkle: boolean;
}

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  grand: boolean;
}

interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  spin: number;
  alpha: number;
  color: string;
}

const FIREWORK_PALETTES: readonly (readonly string[])[] = [
  ['#ffd98a', '#f5c16c', '#fff4d4', '#ff9e44'],
  ['#ff6b7a', '#ffd98a', '#ffb8c9', '#fff2d6'],
  ['#ffcf56', '#ff8c42', '#ff4d5a', '#ffe8a3'],
  ['#f7a6be', '#ffd98a', '#ffffff', '#ff7597'],
];

function getThemePetalColors(theme: HouseTheme): readonly string[] {
  if (theme === 'nam') {
    return ['#ffd166', '#ffe38c', '#f5b841'];
  }
  if (theme === 'xua') {
    return ['#f5c16c', '#e88c66', '#ffd98a'];
  }
  return ['#f7a6be', '#ffc8d7', '#ffd98a'];
}

export function GiaoThuaFireworksCanvas({
  theme,
  intensity,
  soundEnabled,
  ref,
}: GiaoThuaFireworksCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const intensityRef = useRef<FireworksIntensity>(intensity);
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  const spawnBurstRef = useRef<
    ((xRatio?: number, yRatio?: number, grand?: boolean) => void) | null
  >(null);

  useEffect(() => {
    intensityRef.current = intensity;
  }, [intensity]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useImperativeHandle(
    ref,
    () => ({
      triggerBurst(xRatio = 0.5, yRatio = 0.42, grand = true) {
        spawnBurstRef.current?.(xRatio, yRatio, grand);
      },
    }),
    []
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') {
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let isMobile = window.innerWidth < 640;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width || window.innerWidth));
      height = Math.max(1, Math.floor(rect.height || window.innerHeight));
      isMobile = width < 640;
      dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 1.75);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const petalColors = getThemePetalColors(theme);

    if (reducedMotion) {
      // Render calm static starlight & petals when user prefers reduced motion
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < 36; i += 1) {
        const px = ((i * 97) % 100) / 100 * width;
        const py = ((i * 53) % 100) / 100 * height;
        const r = 1.5 + (i % 3);
        ctx.fillStyle = petalColors[i % petalColors.length];
        ctx.globalAlpha = 0.32;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      return () => {
        window.removeEventListener('resize', resize);
      };
    }

    const sparks: Spark[] = [];
    const rockets: Rocket[] = [];
    const petals: Petal[] = [];

    const maxSparks = isMobile ? 220 : 380;
    const petalCount = isMobile ? 16 : 26;

    for (let i = 0; i < petalCount; i += 1) {
      petals.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: -10 + Math.random() * 24,
        vy: 18 + Math.random() * 26,
        size: 3.5 + Math.random() * 4.5,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 1.8,
        alpha: 0.25 + Math.random() * 0.45,
        color: petalColors[i % petalColors.length],
      });
    }

    const createBurst = (x: number, y: number, grand: boolean, playAudio = true) => {
      const palette =
        FIREWORK_PALETTES[Math.floor(Math.random() * FIREWORK_PALETTES.length)];
      const baseCount = grand
        ? isMobile
          ? 44
          : 66
        : isMobile
          ? 24
          : 36;
      const roomAvailable = Math.max(0, maxSparks - sparks.length);
      const count = Math.min(baseCount, roomAvailable);

      for (let i = 0; i < count; i += 1) {
        const angle =
          (Math.PI * 2 * i) / Math.max(1, count) + (Math.random() - 0.5) * 0.16;
        const ring = i % 3 === 0 ? 0.62 : 1;
        const speed =
          (grand ? 120 + Math.random() * 195 : 85 + Math.random() * 130) *
          ring *
          (isMobile ? 0.86 : 1);

        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: grand ? 0.95 + Math.random() * 0.65 : 0.72 + Math.random() * 0.45,
          size: grand ? 1.8 + Math.random() * 2.3 : 1.5 + Math.random() * 1.8,
          color: palette[i % palette.length],
          drag: 0.955,
          gravity: grand ? 108 : 92,
          twinkle: Math.random() > 0.45,
        });
      }

      if (playAudio && soundEnabledRef.current) {
        playFireworkBurst(grand ? 0.85 : 0.45);
      }
    };

    const launchRocket = (grand: boolean) => {
      const palette =
        FIREWORK_PALETTES[Math.floor(Math.random() * FIREWORK_PALETTES.length)];
      const x = width * (0.14 + Math.random() * 0.72);
      const targetY = height * (0.12 + Math.random() * 0.34);
      rockets.push({
        x,
        y: height + 12,
        vx: (Math.random() - 0.5) * 42,
        vy: -(height * (0.72 + Math.random() * 0.24)),
        targetY,
        color: palette[0],
        grand,
      });
    };

    spawnBurstRef.current = (xRatio = 0.5, yRatio = 0.44, grand = true) => {
      createBurst(width * xRatio, height * yRatio, grand, false);
    };

    let lastTime = performance.now();
    let launchCooldown = 0.25;
    let rafId = 0;

    const frame = (now: number) => {
      rafId = window.requestAnimationFrame(frame);
      if (document.hidden) {
        lastTime = now;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Clear cleanly (transparent overlay over cinema backdrop)
      ctx.clearRect(0, 0, width, height);

      const mode = intensityRef.current;
      launchCooldown -= dt;
      if (launchCooldown <= 0) {
        if (mode === 'celebration') {
          launchRocket(true);
          if (!isMobile && Math.random() > 0.55) {
            launchRocket(true);
          }
          launchCooldown = 0.42 + Math.random() * 0.38;
        } else if (mode === 'countdown') {
          launchRocket(false);
          launchCooldown = 1.35 + Math.random() * 0.7;
        } else {
          // Gentle distant fireworks in ambient reading mode
          launchRocket(false);
          launchCooldown = 2.6 + Math.random() * 2.2;
        }
      }

      // 1. Update & render drifting blossom petals
      for (let i = 0; i < petals.length; i += 1) {
        const p = petals[i];
        p.x += (p.vx + Math.sin(now * 0.0012 + i) * 14) * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;

        if (p.y > height + 16) {
          p.y = -12;
          p.x = Math.random() * width;
        }
        if (p.x < -16) p.x = width + 12;
        if (p.x > width + 16) p.x = -12;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.globalAlpha = mode === 'celebration' ? p.alpha * 0.65 : p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.58, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 2. Update & render ascending firework rockets
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = rockets.length - 1; i >= 0; i -= 1) {
        const r = rockets[i];
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.vy *= 0.985;

        ctx.strokeStyle = r.color;
        ctx.globalAlpha = 0.72;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - r.vx * 0.035, r.y - r.vy * 0.035);
        ctx.stroke();

        if (r.y <= r.targetY || r.vy > -85) {
          createBurst(r.x, r.y, r.grand, mode === 'celebration');
          rockets.splice(i, 1);
        }
      }

      // 3. Update & render glowing firework sparks
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }

        const prevX = s.x;
        const prevY = s.y;
        const dragStep = Math.pow(s.drag, dt * 60);
        s.vx *= dragStep;
        s.vy = s.vy * dragStep + s.gravity * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;

        const progress = s.life / s.maxLife;
        let alpha = Math.max(0, 1 - progress * progress);
        if (s.twinkle && progress > 0.45) {
          alpha *= 0.55 + 0.45 * Math.sin(now * 0.024 + i);
        }

        ctx.globalAlpha = alpha * 0.55;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.size * 0.9;
        ctx.beginPath();
        ctx.moveTo(prevX, prevY);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();

        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * (1 - progress * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      spawnBurstRef.current = null;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
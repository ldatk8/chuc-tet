'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  ArrowRight,
  Pause,
  Play,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  isGiaoThuaSfxRunning,
  playCountdownTick,
  playEmotionalNewYearSwell,
  playFireworkBurst,
  playFireworkLaunchWhistle,
  playGrandFireworkBoom,
  playSpellChime,
  setGiaoThuaSfxMuted,
  unlockGiaoThuaSfx,
} from '@/lib/giao-thua-sfx';
import {
  FINALE_SHELLS,
  GRAND_SPARKLE_BURSTS,
  MIDNIGHT_INTRO_BOOM_SEC,
  MIDNIGHT_INTRO_DEFAULT_NAME,
  MIDNIGHT_INTRO_DURATION_SEC,
  MIDNIGHT_INTRO_YEAR,
} from '@/lib/midnight-intro-timeline';
import {
  buildSkylineBuildings,
  buildSphericalBurstRays,
  buildStarfield,
  clamp01,
  createSpriteAtlas,
  drawCityBridgeAndWater,
  drawDotMatrixBlock,
  drawFireworkShell,
  sampleDotMatrixText,
  type CityBuilding,
  type SampledTextBlock,
  type WaterLight,
} from '@/lib/midnight-sky-renderer';

export interface MidnightCodeFireworksIntroProps {
  /** Signature name displayed in dot-matrix sky (default: "Lăng Đạt") */
  authorName?: string;
  /** Year displayed in sky (default: 2027) */
  year?: number;
  /** Optional starting timestamp (seconds) — e.g. 3.0 to start at rocket launch */
  startTimeSec?: number;
  /** If > Date.now(), synchronizes countdown with exact midnight timestamp */
  liveTargetUnlockMs?: number | null;
  /** Show subtle demo badge when in preview mode */
  isDemo?: boolean;
  /** Whether background Tết music is currently active (balances pad swell) */
  musicIsPlaying?: boolean;
  /** Whether firework & chime SFX are enabled */
  soundEnabled: boolean;
  onToggleSound: () => void;
  /** Called when the 18s intro finishes or user skips to open greeting cards */
  onComplete: () => void;
  /** Called when user closes the cinema modal completely */
  onClose: () => void;
  /** CTA label for skipping/entering the card stage */
  continueLabel?: string;
}

function useMediaQueryMatch(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window === 'undefined' || !window.matchMedia) {
        return () => {};
      }
      const mq = window.matchMedia(query);
      mq.addEventListener?.('change', onChange);
      return () => mq.removeEventListener?.('change', onChange);
    },
    [query]
  );

  const getSnapshot = useCallback(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return false;
    }
    return window.matchMedia(query).matches;
  }, [query]);

  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}

function getResolvedSansFont(): string {
  if (typeof window === 'undefined') {
    return 'system-ui, -apple-system, sans-serif';
  }
  return (
    window.getComputedStyle(document.body).fontFamily ||
    'system-ui, -apple-system, sans-serif'
  );
}

export function MidnightCodeFireworksIntro({
  authorName = MIDNIGHT_INTRO_DEFAULT_NAME,
  year = MIDNIGHT_INTRO_YEAR,
  startTimeSec = 0,
  liveTargetUnlockMs = null,
  isDemo = false,
  musicIsPlaying = false,
  soundEnabled,
  onToggleSound,
  onComplete,
  onClose,
  continueLabel = 'Mở thiệp',
}: MidnightCodeFireworksIntroProps) {
  const safeAuthorName = authorName.trim() || MIDNIGHT_INTRO_DEFAULT_NAME;
  const signatureSkyText = `From ${safeAuthorName}`;

  const reducedMotion = useMediaQueryMatch('(prefers-reduced-motion: reduce)');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);
  const soundEnabledRef = useRef(soundEnabled);
  const musicIsPlayingRef = useRef(musicIsPlaying);
  const pausedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);

  const [paused, setPaused] = useState(false);
  const [canSkipNow, setCanSkipNow] = useState<boolean>(
    () => !liveTargetUnlockMs || liveTargetUnlockMs <= Date.now()
  );
  const [highlightContinue, setHighlightContinue] = useState(false);
  const [audioNeedsTap, setAudioNeedsTap] = useState<boolean>(
    () => soundEnabled && !isGiaoThuaSfxRunning()
  );

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    setGiaoThuaSfxMuted(!soundEnabled);
    if (!soundEnabled) {
      return;
    }
    let active = true;
    void unlockGiaoThuaSfx().then((running) => {
      if (active) {
        setAudioNeedsTap(!running);
      }
    });
    return () => {
      active = false;
    };
  }, [soundEnabled]);

  useEffect(() => {
    musicIsPlayingRef.current = musicIsPlaying;
  }, [musicIsPlaying]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const handleStageTapUnlockAudio = useCallback(() => {
    if (!soundEnabledRef.current) return;
    void unlockGiaoThuaSfx().then((running) => {
      if (running) {
        setAudioNeedsTap(false);
      }
    });
  }, []);

  const handleSkipOrContinue = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    void unlockGiaoThuaSfx();
    onCompleteRef.current();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') {
      return;
    }
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      return;
    }

    const getSprite = createSpriteAtlas();
    const stars = buildStarfield(72, 8882027);
    const grandRaysMobile = buildSphericalBurstRays(310, 4200, 3, true);
    const grandRaysDesktop = buildSphericalBurstRays(420, 4200, 3, true);
    const sparkleRaySets = GRAND_SPARKLE_BURSTS.map((_, idx) =>
      buildSphericalBurstRays(64, 5100 + idx * 97, 3)
    );
    const finaleRaySets = FINALE_SHELLS.map((_, idx) =>
      buildSphericalBurstRays(80, 9100 + idx * 131, 3)
    );

    let width = 1;
    let height = 1;
    let dpr = 1;
    let isMobile = true;
    let horizonY = 1;
    let stageWidth = 1;
    let stageLeft = 0;

    let buildings: CityBuilding[] = [];
    let digitCache = new Map<string, SampledTextBlock>();
    let yearBlock: SampledTextBlock | null = null;
    let greetingBlock: SampledTextBlock | null = null;
    let signatureBlock: SampledTextBlock | null = null;

    const sampleCountdownDigit = (label: string): SampledTextBlock => {
      const fontFamily = getResolvedSansFont();
      const baseGrid = Math.max(3.5, Math.min(5.6, stageWidth / 82));
      return sampleDotMatrixText({
        text: label,
        fontFamily,
        fontWeight: 800,
        fontSize: Math.min(horizonY * 0.44, stageWidth * 0.48),
        centerX: width * 0.5,
        centerY: horizonY * 0.44,
        maxWidth: stageWidth * 0.74,
        gridStep: baseGrid,
        scatterRadius: Math.min(stageWidth, horizonY) * 0.16,
        seed: 300 + Number(label || 0) * 19,
      });
    };

    const rebuildSceneGeometry = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width || window.innerWidth));
      height = Math.max(1, Math.floor(rect.height || window.innerHeight));
      isMobile = width < 640;
      dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Full-screen cinema framing: 72% dramatic sky + 28% shimmering river reflection
      horizonY = Math.floor(height * 0.72);
      stageWidth = Math.min(width, Math.max(360, height * 0.84));
      stageLeft = (width - stageWidth) * 0.5;
      buildings = buildSkylineBuildings(width, horizonY, horizonY);

      const fontFamily = getResolvedSansFont();
      const centerX = width * 0.5;
      const grandCenterY = horizonY * 0.44;
      const baseGrid = Math.max(3.5, Math.min(5.6, stageWidth / 82));

      digitCache = new Map();
      digitCache.set('3', sampleCountdownDigit('3'));
      digitCache.set('2', sampleCountdownDigit('2'));
      digitCache.set('1', sampleCountdownDigit('1'));

      yearBlock = sampleDotMatrixText({
        text: String(year),
        fontFamily,
        fontWeight: 800,
        fontSize: Math.min(horizonY * 0.28, stageWidth * 0.34),
        centerX,
        centerY: horizonY * 0.37,
        maxWidth: stageWidth * 0.84,
        gridStep: Math.max(4.0, baseGrid * 1.06),
        scatterRadius: Math.min(stageWidth * 0.44, horizonY * 0.42),
        scatterCenterX: centerX,
        scatterCenterY: grandCenterY,
        seed: 2027,
        letterSpacing: Math.max(3, stageWidth * 0.016),
      });

      greetingBlock = sampleDotMatrixText({
        text: 'HAPPY NEW YEAR',
        fontFamily,
        fontWeight: 800,
        fontSize: Math.min(horizonY * 0.085, stageWidth * 0.098),
        centerX,
        centerY: horizonY * 0.56,
        maxWidth: stageWidth * 0.86,
        gridStep: Math.max(2.6, baseGrid * 0.72),
        scatterRadius: stageWidth * 0.11,
        seed: 2028,
        letterSpacing: Math.max(1.5, stageWidth * 0.007),
      });

      signatureBlock = sampleDotMatrixText({
        text: signatureSkyText,
        fontFamily,
        fontWeight: 700,
        fontSize: Math.min(horizonY * 0.072, stageWidth * 0.084),
        centerX,
        centerY: horizonY * 0.68,
        maxWidth: stageWidth * 0.64,
        gridStep: Math.max(2.25, baseGrid * 0.58),
        scatterRadius: stageWidth * 0.07,
        seed: 2029,
        letterSpacing: Math.max(0.8, stageWidth * 0.003),
      });
    };

    const getOrSampleDigit = (num: number): SampledTextBlock => {
      const key = String(num);
      const cached = digitCache.get(key);
      if (cached) return cached;
      const created = sampleCountdownDigit(key);
      digitCache.set(key, created);
      return created;
    };

    const drawStaticReducedMotion = () => {
      drawCityBridgeAndWater({
        ctx,
        width,
        height,
        horizonY,
        stageLeft,
        stageWidth,
        isMobile,
        stars,
        buildings,
        elapsedVisualSec: 1.2,
        skyFlashAlpha: 0.14,
        waterLights: [
          { x: width * 0.5, spread: stageWidth * 0.72, color: '#ffd166', alpha: 0.24 },
          { x: width * 0.5, spread: stageWidth * 0.5, color: '#38bdf8', alpha: 0.2 },
        ],
      });
      const baseDot = Math.max(1.3, Math.min(2.15, stageWidth / 215));
      drawDotMatrixBlock({
        ctx,
        getSprite,
        block: yearBlock,
        color: '#f59e0b',
        coreColor: '#fde68a',
        dotRadius: baseDot * 1.12,
        morphProgress: 1,
        dissolveAge: 0,
        dissolveDuration: 1,
        elapsedSec: 0,
      });
      drawDotMatrixBlock({
        ctx,
        getSprite,
        block: greetingBlock,
        color: '#cbd5e1',
        coreColor: '#f8fafc',
        dotRadius: baseDot * 0.84,
        morphProgress: 1,
        dissolveAge: 0,
        dissolveDuration: 1,
        elapsedSec: 0,
      });
      drawDotMatrixBlock({
        ctx,
        getSprite,
        block: signatureBlock,
        color: '#0ea5e9',
        coreColor: '#7dd3fc',
        dotRadius: baseDot * 0.78,
        morphProgress: 1,
        dissolveAge: 0,
        dissolveDuration: 1,
        revealCharCount: signatureSkyText.length,
        showCursor: false,
        elapsedSec: 0,
      });
    };

    rebuildSceneGeometry();
    const onResize = () => {
      rebuildSceneGeometry();
      if (reducedMotion) {
        drawStaticReducedMotion();
      }
    };
    window.addEventListener('resize', onResize);

    let fontsDisposed = false;
    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!fontsDisposed) {
          rebuildSceneGeometry();
          if (reducedMotion) {
            drawStaticReducedMotion();
          }
        }
      });
    }

    if (reducedMotion) {
      drawStaticReducedMotion();
      return () => {
        fontsDisposed = true;
        window.removeEventListener('resize', onResize);
      };
    }

    let timelineSec = startTimeSec;
    let liveSyncActive = Boolean(
      liveTargetUnlockMs && liveTargetUnlockMs > Date.now()
    );
    let lastLiveWholeSec = -1;
    let lastTypedCharSound = -1;
    let lastContinueHighlight = false;
    let lastCanSkip = !liveSyncActive;
    const firedEvents = new Set<string>();

    const triggerOnce = (key: string, fn: () => void) => {
      if (firedEvents.has(key)) return;
      firedEvents.add(key);
      fn();
    };

    let lastNow = performance.now();
    let rafId = 0;
    const renderFrame = (now: number) => {
      rafId = window.requestAnimationFrame(renderFrame);

      if (document.hidden || pausedRef.current) {
        lastNow = now;
        return;
      }

      const dt = Math.min(0.12, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      let liveCountdownDisplay: number | null = null;
      if (liveSyncActive && liveTargetUnlockMs) {
        const remainingMs = liveTargetUnlockMs - Date.now();
        if (remainingMs > 3000) {
          const secs = Math.ceil(remainingMs / 1000);
          liveCountdownDisplay = secs;
          timelineSec = -remainingMs / 1000;
          if (secs !== lastLiveWholeSec) {
            lastLiveWholeSec = secs;
            if (soundEnabledRef.current) {
              playCountdownTick(secs);
            }
          }
        } else if (remainingMs > 0) {
          timelineSec = 3.0 - remainingMs / 1000;
        } else {
          liveSyncActive = false;
          timelineSec = 3.0;
          if (!lastCanSkip) {
            lastCanSkip = true;
            setCanSkipNow(true);
          }
        }
      } else {
        timelineSec += dt;
      }

      const t = timelineSec;

      if (t >= 12.7 && !lastContinueHighlight) {
        lastContinueHighlight = true;
        setHighlightContinue(true);
      }

      // Synchronized emotional fireworks & chime triggers
      if (soundEnabledRef.current) {
        if (t >= 0.0 && t < 0.8) triggerOnce('tick-3', () => playCountdownTick(3));
        if (t >= 1.0 && t < 1.8) triggerOnce('tick-2', () => playCountdownTick(2));
        if (t >= 2.0 && t < 2.8) triggerOnce('tick-1', () => playCountdownTick(1));
        if (t >= 3.0 && t < 3.6) {
          triggerOnce('rocket-launch', () =>
            playFireworkLaunchWhistle(1.18, 0, 1.05)
          );
        }
        if (t >= MIDNIGHT_INTRO_BOOM_SEC && t < MIDNIGHT_INTRO_BOOM_SEC + 0.6) {
          triggerOnce('grand-boom', () =>
            playGrandFireworkBoom({
              withEmotionalSwell: true,
              swellLevel: musicIsPlayingRef.current ? 0.55 : 1.0,
            })
          );
        }
        for (let i = 0; i < GRAND_SPARKLE_BURSTS.length; i += 1) {
          const sp = GRAND_SPARKLE_BURSTS[i];
          if (t >= sp.atSec && t < sp.atSec + 0.4) {
            triggerOnce(sp.id, () =>
              playFireworkBurst(0.76, sp.pan, 'sparkle')
            );
          }
        }
        if (t >= 7.8 && t < 8.4) triggerOnce('spell-year', () => playSpellChime('year'));
        if (t >= 9.4 && t < 10.0) {
          triggerOnce('spell-greeting', () => playSpellChime('greeting'));
        }
        for (let i = 0; i < FINALE_SHELLS.length; i += 1) {
          const sh = FINALE_SHELLS[i];
          if (sh.withWhistle && t >= sh.launchSec && t < sh.launchSec + 0.35) {
            triggerOnce(`${sh.id}-launch`, () =>
              playFireworkLaunchWhistle(
                Math.max(0.4, sh.burstSec - sh.launchSec),
                sh.pan,
                0.55
              )
            );
          }
          if (t >= sh.burstSec && t < sh.burstSec + 0.4) {
            triggerOnce(`${sh.id}-boom`, () =>
              playFireworkBurst(0.84, sh.pan, sh.style)
            );
          }
        }
        if (t >= 12.65 && t < 13.3) {
          triggerOnce('spell-signature-done', () => {
            playSpellChime('signature');
            playEmotionalNewYearSwell(musicIsPlayingRef.current ? 0.45 : 0.78);
          });
        }
        if (t >= 16.25 && t < 16.8) {
          triggerOnce('spell-dissolve', () => playSpellChime('dissolve'));
        }
      }

      // Compute sky flash & dynamic water reflection light emitters
      let skyFlash = 0;
      const grandAge = t - MIDNIGHT_INTRO_BOOM_SEC;
      if (grandAge > 0 && grandAge < 1.2) {
        skyFlash = Math.max(skyFlash, Math.exp(-grandAge * 2.8));
      }
      for (let i = 0; i < FINALE_SHELLS.length; i += 1) {
        const fa = t - FINALE_SHELLS[i].burstSec;
        if (fa > 0 && fa < 0.55) {
          skyFlash = Math.max(skyFlash, Math.exp(-fa * 5.2) * 0.45);
        }
      }

      const grandCenterX = width * 0.5;
      const grandCenterY = horizonY * 0.44;
      const grandMaxR = Math.min(stageWidth * 0.47, horizonY * 0.42);
      const waterLights: WaterLight[] = [];

      if (t >= 3.0 && t < MIDNIGHT_INTRO_BOOM_SEC) {
        const u = (t - 3.0) / (MIDNIGHT_INTRO_BOOM_SEC - 3.0);
        waterLights.push({
          x: grandCenterX,
          spread: 34 + (1 - u) * 26,
          color: '#fef3c7',
          alpha: 0.4 * (1 - u * 0.4),
        });
      }
      if (grandAge > 0 && grandAge < 4.4) {
        waterLights.push({
          x: grandCenterX,
          spread: grandMaxR * 1.65,
          color: '#ffd166',
          alpha: Math.max(0, 1 - grandAge / 4.4) * 0.4,
        });
      }
      for (let i = 0; i < GRAND_SPARKLE_BURSTS.length; i += 1) {
        const sp = GRAND_SPARKLE_BURSTS[i];
        const age = t - sp.atSec;
        if (age > 0 && age < 2.2) {
          waterLights.push({
            x: stageLeft + stageWidth * sp.xRatio,
            spread: stageWidth * 0.25,
            color: sp.palette[0],
            alpha: (1 - age / 2.2) * 0.3,
          });
        }
      }
      for (let i = 0; i < FINALE_SHELLS.length; i += 1) {
        const sh = FINALE_SHELLS[i];
        const age = t - sh.burstSec;
        if (age > 0 && age < 2.3) {
          waterLights.push({
            x: stageLeft + stageWidth * sh.xRatio,
            spread: stageWidth * 0.28,
            color: sh.palette[0],
            alpha: (1 - age / 2.3) * 0.28,
          });
        }
      }
      if (t >= 7.8 && t < 17.8) {
        const textFade =
          t > 16.2
            ? clamp01(1 - (t - 16.2) / 1.6)
            : clamp01((t - 7.8) / 0.8);
        waterLights.push({
          x: grandCenterX,
          spread: stageWidth * 0.72,
          color: '#ffd166',
          alpha: textFade * 0.22,
        });
        if (t >= 10.8) {
          waterLights.push({
            x: grandCenterX,
            spread: stageWidth * 0.5,
            color: '#38bdf8',
            alpha: textFade * 0.22,
          });
        }
      }

      drawCityBridgeAndWater({
        ctx,
        width,
        height,
        horizonY,
        stageLeft,
        stageWidth,
        isMobile,
        stars,
        buildings,
        elapsedVisualSec: now * 0.001,
        skyFlashAlpha: skyFlash,
        waterLights,
      });

      const baseDot = Math.max(1.3, Math.min(2.15, stageWidth / 215));

      // PHASE A: Countdown digits
      if (liveCountdownDisplay !== null) {
        const frac = ((liveTargetUnlockMs ?? 0) - Date.now()) / 1000;
        const sub = 1 - (frac - Math.floor(frac));
        drawDotMatrixBlock({
          ctx,
          getSprite,
          block: getOrSampleDigit(liveCountdownDisplay),
          color: '#f59e0b',
          coreColor: '#fde68a',
          dotRadius: baseDot * 1.15,
          morphProgress: clamp01(sub / 0.24),
          dissolveAge: sub > 0.78 ? (sub - 0.78) * 1.4 : 0,
          dissolveDuration: 0.35,
          elapsedSec: now * 0.001,
        });
      } else if (t >= 0 && t < 3.0) {
        const digitNum = t < 1.0 ? 3 : t < 2.0 ? 2 : 1;
        const local = t - Math.floor(t);
        const isOne = digitNum === 1;
        drawDotMatrixBlock({
          ctx,
          getSprite,
          block: getOrSampleDigit(digitNum),
          color: isOne ? '#38bdf8' : '#f59e0b',
          coreColor: isOne ? '#e0f2fe' : '#fde68a',
          dotRadius: baseDot * 1.15,
          morphProgress: clamp01(local / 0.22),
          dissolveAge: local > 0.76 ? local - 0.76 : 0,
          dissolveDuration: 0.28,
          elapsedSec: now * 0.001,
        });
      }

      // PHASE B: Rocket launch (t = 3.0..4.2s)
      if (t >= 3.0 && t < MIDNIGHT_INTRO_BOOM_SEC) {
        const u = (t - 3.0) / (MIDNIGHT_INTRO_BOOM_SEC - 3.0);
        const easedY = 1 - Math.pow(1 - u, 1.85);
        const rocketY = horizonY - easedY * (horizonY - grandCenterY);
        const rocketX = grandCenterX + Math.sin(u * 10) * 0.7;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const trailSamples = 46;
        const trailSprite = getSprite('#fde68a');
        for (let s = 0; s < trailSamples; s += 1) {
          const backU = u - s * 0.014;
          if (backU < 0) break;
          const bEased = 1 - Math.pow(1 - backU, 1.85);
          const sy = horizonY - bEased * (horizonY - grandCenterY);
          const scatter = (s / trailSamples) * 3.4;
          const sx =
            grandCenterX +
            Math.sin(backU * 10) * 0.7 +
            Math.sin(s * 12.7 + now * 0.02) * scatter;
          const frac = 1 - s / trailSamples;
          const rad = (1.5 + frac * 2.4) * (isMobile ? 0.92 : 1);
          ctx.globalAlpha = frac * 0.8;
          ctx.drawImage(trailSprite, sx - rad, sy - rad, rad * 2, rad * 2);
        }

        const headSprite = getSprite('#fffbeb');
        const headR = isMobile ? 7 : 8.5;
        ctx.globalAlpha = 0.95;
        ctx.drawImage(
          headSprite,
          rocketX - headR,
          rocketY - headR,
          headR * 2,
          headR * 2
        );
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(rocketX, rocketY, 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // PHASE C: Grand golden chrysanthemum burst + 9 jewel sparkles
      if (grandAge > 0 && grandAge < 4.55) {
        drawFireworkShell({
          ctx,
          getSprite,
          horizonY,
          cx: grandCenterX,
          cy: grandCenterY,
          age: grandAge,
          duration: 4.55,
          maxR: grandMaxR,
          k: 2.2,
          gravity: Math.min(34, horizonY * 0.068),
          rays: isMobile ? grandRaysMobile : grandRaysDesktop,
          palette: ['#ffd166', '#ffaa2b', '#fff7d6'],
          baseDotRadius: isMobile ? 2.4 : 2.9,
          streakWindow: 0.25,
          isGrand: true,
        });
      }

      for (let i = 0; i < GRAND_SPARKLE_BURSTS.length; i += 1) {
        const sp = GRAND_SPARKLE_BURSTS[i];
        const age = t - sp.atSec;
        if (age > 0 && age < 2.25) {
          drawFireworkShell({
            ctx,
            getSprite,
            horizonY,
            cx: stageLeft + stageWidth * sp.xRatio,
            cy: horizonY * sp.yRatio,
            age,
            duration: 2.25,
            maxR: Math.min(stageWidth, horizonY) * sp.radiusRatio,
            k: 3.1,
            gravity: 24,
            rays: sparkleRaySets[i],
            palette: sp.palette,
            baseDotRadius: isMobile ? 2.0 : 2.35,
            streakWindow: 0.14,
          });
        }
      }

      // PHASE D: Finale shells (start = 9.0s)
      for (let i = 0; i < FINALE_SHELLS.length; i += 1) {
        const sh = FINALE_SHELLS[i];
        const targetX = stageLeft + stageWidth * sh.xRatio;
        const targetY = horizonY * sh.yRatio;

        if (t >= sh.launchSec && t < sh.burstSec) {
          const u =
            (t - sh.launchSec) / Math.max(0.05, sh.burstSec - sh.launchSec);
          const eased = 1 - Math.pow(1 - u, 1.7);
          const curY = horizonY - eased * (horizonY - targetY);
          const prevY =
            horizonY -
            (1 - Math.pow(1 - Math.max(0, u - 0.12), 1.7)) *
              (horizonY - targetY);

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = sh.palette[1] ?? '#fde68a';
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(targetX, prevY);
          ctx.lineTo(targetX, curY);
          ctx.stroke();

          const tip = getSprite(sh.palette[2] ?? '#ffffff');
          ctx.globalAlpha = 0.9;
          ctx.drawImage(tip, targetX - 5, curY - 5, 10, 10);
          ctx.restore();
        }

        const age = t - sh.burstSec;
        if (age > 0 && age < 2.35) {
          drawFireworkShell({
            ctx,
            getSprite,
            horizonY,
            cx: targetX,
            cy: targetY,
            age,
            duration: 2.35,
            maxR: Math.min(stageWidth, horizonY) * sh.radiusRatio,
            k: 2.9,
            gravity: 22,
            rays: finaleRaySets[i],
            palette: sh.palette,
            baseDotRadius: isMobile ? 2.0 : 2.35,
            streakWindow: 0.14,
          });
        }
      }

      // PHASE E: Dot-matrix text reveal & stardust dissolve
      const dissolveStart = 16.25;
      const dissolveAge = Math.max(0, t - dissolveStart);
      const dissolveDuration = 1.75;

      if (t >= 7.75) {
        const yearAge = t - 7.75;
        drawDotMatrixBlock({
          ctx,
          getSprite,
          block: yearBlock,
          color: '#f59e0b',
          coreColor: '#fde68a',
          dotRadius: baseDot * 1.12,
          morphProgress: clamp01(yearAge / 1.15),
          dissolveAge,
          dissolveDuration,
          alphaScale: clamp01(yearAge / 0.35),
          elapsedSec: now * 0.001,
        });
      }

      if (t >= 9.4) {
        const greetAge = t - 9.4;
        const greetCharReveal = Math.min(
          14,
          Math.ceil((greetAge / 0.95) * 14)
        );
        drawDotMatrixBlock({
          ctx,
          getSprite,
          block: greetingBlock,
          color: '#cbd5e1',
          coreColor: '#f8fafc',
          dotRadius: baseDot * 0.84,
          morphProgress: clamp01(greetAge / 0.72),
          dissolveAge,
          dissolveDuration,
          revealCharCount: greetCharReveal,
          alphaScale: clamp01(greetAge / 0.25),
          elapsedSec: now * 0.001,
        });
      }

      if (t >= 10.8) {
        const sigAge = t - 10.8;
        const totalChars = signatureSkyText.length;
        const typedCount = Math.min(
          totalChars,
          Math.floor((sigAge / 1.75) * totalChars) + 1
        );

        if (
          typedCount > lastTypedCharSound &&
          typedCount <= totalChars &&
          soundEnabledRef.current
        ) {
          const ch = signatureSkyText[typedCount - 1];
          lastTypedCharSound = typedCount;
          if (ch && ch.trim().length > 0) {
            playSpellChime('typeTick', typedCount);
          }
        }

        drawDotMatrixBlock({
          ctx,
          getSprite,
          block: signatureBlock,
          color: '#0ea5e9',
          coreColor: '#7dd3fc',
          dotRadius: baseDot * 0.78,
          morphProgress: 1,
          dissolveAge,
          dissolveDuration,
          revealCharCount: typedCount,
          showCursor: true,
          cursorTimeSec: sigAge,
          alphaScale: clamp01(sigAge / 0.16),
          elapsedSec: now * 0.001,
        });
      }

      if (!liveSyncActive && t >= MIDNIGHT_INTRO_DURATION_SEC) {
        if (!completedRef.current) {
          completedRef.current = true;
          onCompleteRef.current();
        }
        return;
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      fontsDisposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [
    year,
    signatureSkyText,
    startTimeSec,
    liveTargetUnlockMs,
    reducedMotion,
  ]);

  return (
    <div
      onClick={handleStageTapUnlockAudio}
      className="relative flex h-dvh w-full flex-col overflow-hidden bg-[#02050d] text-[#f1f5f9] select-none"
    >
      {/* Floating Top Controls */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-2 px-3 pt-[max(0.55rem,env(safe-area-inset-top))] sm:px-5 sm:pt-3">
        <div className="pointer-events-auto flex min-w-0 items-center gap-1.5">
          {isDemo && (
            <span className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-[#38bdf8]/35 bg-[#0a1324]/75 px-2.5 text-[11px] font-semibold text-[#7dd3fc] backdrop-blur-md">
              <Sparkles className="h-3 w-3" />
              <span>Xem thử</span>
            </span>
          )}

          {audioNeedsTap && soundEnabled && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                handleStageTapUnlockAudio();
              }}
              className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#ffd166]/50 bg-[#1a160c]/85 px-3 text-[11px] font-semibold text-[#ffd98a] backdrop-blur-md transition hover:border-[#ffd166]"
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>Bật tiếng pháo hoa</span>
            </button>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {!reducedMotion && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                setPaused((prev) => !prev);
              }}
              aria-label={
                paused
                  ? 'Tiếp tục trình diễn pháo hoa'
                  : 'Tạm dừng trình diễn pháo hoa'
              }
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-slate-500/35 bg-[#0a1324]/75 text-slate-200 backdrop-blur-md transition hover:border-[#38bdf8]/70 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
            >
              {paused ? (
                <Play className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Pause className="h-3.5 w-3.5" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onToggleSound();
            }}
            aria-label={
              soundEnabled ? 'Tắt tiếng pháo hoa' : 'Bật tiếng pháo hoa'
            }
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-slate-500/35 bg-[#0a1324]/75 text-[#ffd98a] backdrop-blur-md transition hover:border-[#ffd166]/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd166]"
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-slate-400" />
            )}
          </button>

          {canSkipNow && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                handleSkipOrContinue();
              }}
              className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border px-3 text-[11px] font-semibold backdrop-blur-md transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd98a] ${
                highlightContinue || reducedMotion
                  ? 'border-[#ffd98a]/80 bg-gradient-to-r from-[#d97706]/90 to-[#b51b22]/90 text-[#fff8eb] shadow-[0_0_20px_rgba(255,209,102,0.42)] hover:brightness-110'
                  : 'border-slate-500/35 bg-[#0a1324]/75 text-slate-200 hover:border-[#38bdf8]/65 hover:text-white'
              }`}
            >
              <span>
                {highlightContinue || reducedMotion ? continueLabel : 'Bỏ qua'}
              </span>
              <ArrowRight className="h-3 w-3" />
            </button>
          )}

          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onClose();
            }}
            aria-label="Đóng trình chiếu Giao thừa"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-slate-500/35 bg-[#0a1324]/75 text-slate-200 backdrop-blur-md transition hover:border-slate-300/70 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      <span className="sr-only">
        Trình diễn pháo hoa chào năm mới {year} — Happy New Year — From{' '}
        {safeAuthorName}
      </span>

      {/* FULL-SCREEN STAGE: Midnight Sky, Cable-Stayed Bridge, River Reflection & Fireworks */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="block h-full w-full flex-1"
      />
    </div>
  );
}

export default MidnightCodeFireworksIntro;
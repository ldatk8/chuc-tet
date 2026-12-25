/**
 * Pure Web Audio API Vietnamese pentatonic spring melody player.
 * Synthesizes a gentle plucked đàn tranh / wind-chime sound on C5-D5-E5-G5-A5-C6.
 * Gracefully no-ops in SSR or environments without Web Audio API support.
 */

const PENTATONIC_NOTES = {
  G4: 392.0,
  A4: 440.0,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  G5: 783.99,
  A5: 880.0,
  C6: 1046.5,
} as const;

type NoteKey = keyof typeof PENTATONIC_NOTES;

interface MelodyStep {
  note: NoteKey | null;
  harmony?: NoteKey;
  durationMs: number;
  velocity?: number;
}

const SPRING_MELODY: readonly MelodyStep[] = [
  // Opening gentle greeting phrase
  { note: 'C5', harmony: 'G4', durationMs: 520, velocity: 0.9 },
  { note: 'E5', durationMs: 420, velocity: 0.85 },
  { note: 'G5', durationMs: 580, velocity: 0.95 },
  { note: 'A5', durationMs: 420, velocity: 0.9 },
  { note: 'G5', harmony: 'C5', durationMs: 760, velocity: 0.82 },

  // Rising peach blossom phrase
  { note: 'E5', durationMs: 420, velocity: 0.8 },
  { note: 'D5', durationMs: 420, velocity: 0.78 },
  { note: 'E5', harmony: 'A4', durationMs: 520, velocity: 0.86 },
  { note: 'G5', durationMs: 420, velocity: 0.88 },
  { note: 'A5', durationMs: 540, velocity: 0.92 },
  { note: 'C6', harmony: 'E5', durationMs: 920, velocity: 0.95 },

  // Shimmering pause & wind-chime reply
  { note: null, durationMs: 300 },
  { note: 'A5', durationMs: 440, velocity: 0.85 },
  { note: 'G5', durationMs: 440, velocity: 0.84 },
  { note: 'E5', harmony: 'C5', durationMs: 620, velocity: 0.88 },
  { note: 'D5', durationMs: 440, velocity: 0.76 },
  { note: 'E5', durationMs: 440, velocity: 0.82 },
  { note: 'G5', durationMs: 660, velocity: 0.86 },

  // Warm reunion cadence
  { note: 'D5', harmony: 'G4', durationMs: 480, velocity: 0.8 },
  { note: 'E5', durationMs: 440, velocity: 0.82 },
  { note: 'D5', durationMs: 420, velocity: 0.74 },
  { note: 'C5', harmony: 'G4', durationMs: 980, velocity: 0.88 },
  { note: null, durationMs: 520 },
];

type AudioContextConstructor = typeof AudioContext;

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const win = window as Window & {
    webkitAudioContext?: AudioContextConstructor;
  };
  return window.AudioContext ?? win.webkitAudioContext ?? null;
}

export class TetAudioPlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timerId: ReturnType<typeof setTimeout> | null = null;
  private stepIndex = 0;
  private playing = false;
  private disposed = false;

  public isPlaying(): boolean {
    return this.playing;
  }

  public start(): void {
    if (this.disposed || this.playing) {
      return;
    }

    const Ctor = getAudioContextConstructor();
    if (!Ctor) {
      return;
    }

    try {
      if (!this.ctx) {
        const ctx = new Ctor();
        const master = ctx.createGain();
        master.gain.value = 0.14;
        master.connect(ctx.destination);
        this.ctx = ctx;
        this.masterGain = master;
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {
          // Ignore autoplay restriction errors silently.
        });
      }

      this.playing = true;
      this.scheduleNext();
    } catch {
      this.playing = false;
    }
  }

  public stop(): void {
    this.playing = false;
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  public toggle(): boolean {
    if (this.playing) {
      this.stop();
      return false;
    }
    this.start();
    return this.playing;
  }

  public dispose(): void {
    this.disposed = true;
    this.stop();
    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      this.masterGain = null;
      void ctx.close().catch(() => {
        // Ignore close errors.
      });
    }
  }

  private scheduleNext(): void {
    if (!this.playing || this.disposed) {
      return;
    }

    const step = SPRING_MELODY[this.stepIndex % SPRING_MELODY.length];
    this.stepIndex = (this.stepIndex + 1) % SPRING_MELODY.length;

    if (step.note) {
      this.pluckNote(PENTATONIC_NOTES[step.note], step.velocity ?? 0.85, 2.35);
    }
    if (step.harmony) {
      this.pluckNote(
        PENTATONIC_NOTES[step.harmony],
        (step.velocity ?? 0.85) * 0.42,
        2.85
      );
    }

    this.timerId = setTimeout(() => {
      this.scheduleNext();
    }, step.durationMs);
  }

  private pluckNote(freq: number, velocity: number, decaySec: number): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || ctx.state !== 'running') {
      return;
    }

    const now = ctx.currentTime;

    // Fundamental plucked silk string tone
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    // Subtle đàn tranh micro-vibrato settle
    osc.frequency.exponentialRampToValueAtTime(freq * 1.003, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(freq, now + 0.28);

    // Delicate wind-chime harmonic shimmer
    const overtone = ctx.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2800, now);
    filter.frequency.exponentialRampToValueAtTime(680, now + decaySec);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.5 * velocity, now + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0008, now + decaySec);

    const overtoneEnv = ctx.createGain();
    overtoneEnv.gain.setValueAtTime(0.0001, now);
    overtoneEnv.gain.linearRampToValueAtTime(0.14 * velocity, now + 0.01);
    overtoneEnv.gain.exponentialRampToValueAtTime(0.0006, now + decaySec * 0.55);

    osc.connect(filter);
    overtone.connect(overtoneEnv);
    overtoneEnv.connect(filter);
    filter.connect(env);
    env.connect(master);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + decaySec + 0.06);
    overtone.stop(now + decaySec * 0.6 + 0.06);
  }
}

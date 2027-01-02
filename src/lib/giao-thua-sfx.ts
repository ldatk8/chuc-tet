/**
 * Zero-asset Web Audio API synthesizer for New Year's Eve (Giao thừa) sound effects.
 * Crafts realistic layered fireworks (launch whistles, sub-bass booms, willow sizzles,
 * stereo crackle rain, outdoor night-sky reverb) and warm emotional chimes.
 * Runs 100% locally with minimal CPU usage and respects mute / mobile gesture rules.
 */

export type FireworkBurstStyle = 'chrysanthemum' | 'crackle' | 'sparkle';

let sharedCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let dryBus: GainNode | null = null;
let reverbSend: GainNode | null = null;
let noiseBufferCache: AudioBuffer | null = null;
let activeBurstCount = 0;
let isMuted = false;

const MAX_CONCURRENT_BURSTS = 8;

function ensureAudioGraph(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const AudioCtx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) {
    return null;
  }

  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new AudioCtx();
    noiseBufferCache = null;

    // DynamicsCompressor keeps layered booms loud, warm, and clip-free on phone speakers
    const compressor = sharedCtx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-14, sharedCtx.currentTime);
    compressor.knee.setValueAtTime(18, sharedCtx.currentTime);
    compressor.ratio.setValueAtTime(6, sharedCtx.currentTime);
    compressor.attack.setValueAtTime(0.004, sharedCtx.currentTime);
    compressor.release.setValueAtTime(0.18, sharedCtx.currentTime);

    masterGain = sharedCtx.createGain();
    masterGain.gain.setValueAtTime(isMuted ? 0 : 0.95, sharedCtx.currentTime);

    dryBus = sharedCtx.createGain();
    dryBus.gain.setValueAtTime(1, sharedCtx.currentTime);

    // Lightweight open-air night-sky stereo reverb (1.35s warm exponential decay)
    reverbSend = sharedCtx.createGain();
    reverbSend.gain.setValueAtTime(0.36, sharedCtx.currentTime);

    try {
      const convolver = sharedCtx.createConvolver();
      convolver.buffer = buildNightSkyImpulse(sharedCtx, 1.35);

      const reverbFilter = sharedCtx.createBiquadFilter();
      reverbFilter.type = 'lowpass';
      reverbFilter.frequency.setValueAtTime(2400, sharedCtx.currentTime);

      reverbSend.connect(convolver);
      convolver.connect(reverbFilter);
      reverbFilter.connect(compressor);
    } catch {
      // Fallback: dry-only routing if ConvolverNode is unavailable
    }

    dryBus.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(sharedCtx.destination);
  }

  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function buildNightSkyImpulse(ctx: AudioContext, durationSec: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const channelData = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i += 1) {
      const progress = i / length;
      const envelope =
        progress < 0.018
          ? progress / 0.018
          : Math.pow(1 - progress, 2.7);
      const white = Math.random() * 2 - 1;
      lp = lp * 0.58 + white * 0.42;
      channelData[i] = lp * envelope * 0.65;
    }
  }
  return impulse;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBufferCache && noiseBufferCache.sampleRate === ctx.sampleRate) {
    return noiseBufferCache;
  }
  const length = Math.floor(ctx.sampleRate * 2.2);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBufferCache = buffer;
  return buffer;
}

function connectWithPan(
  ctx: AudioContext,
  node: AudioNode,
  pan = 0,
  reverbAmount = 0.45
): void {
  if (!dryBus) {
    node.connect(ctx.destination);
    return;
  }

  let output: AudioNode = node;
  if (typeof ctx.createStereoPanner === 'function' && Math.abs(pan) > 0.01) {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-0.9, Math.min(0.9, pan)), ctx.currentTime);
    node.connect(panner);
    output = panner;
  }

  output.connect(dryBus);
  if (reverbSend && reverbAmount > 0) {
    if (reverbAmount >= 0.99) {
      output.connect(reverbSend);
    } else {
      const send = ctx.createGain();
      send.gain.setValueAtTime(reverbAmount, ctx.currentTime);
      output.connect(send);
      send.connect(reverbSend);
    }
  }
}

export function isGiaoThuaSfxRunning(): boolean {
  return Boolean(sharedCtx && sharedCtx.state === 'running');
}

export function setGiaoThuaSfxMuted(muted: boolean): void {
  isMuted = muted;
  if (!sharedCtx || !masterGain) {
    return;
  }
  try {
    const now = sharedCtx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(muted ? 0 : 0.95, now, 0.025);
  } catch {
    // Ignore mute scheduling errors.
  }
}

export function unlockGiaoThuaSfx(): Promise<boolean> {
  try {
    const ctx = ensureAudioGraph();
    if (!ctx) {
      return Promise.resolve(false);
    }
    if (ctx.state === 'running') {
      return Promise.resolve(true);
    }
    return ctx
      .resume()
      .then(() => ctx.state === 'running')
      .catch(() => false);
  } catch {
    return Promise.resolve(false);
  }
}

/**
 * Warm cinematic countdown chime (3 -> D5, 2 -> E5, 1 -> A5) with soft bell overtone.
 */
export function playCountdownTick(secondsRemaining: number): void {
  try {
    if (isMuted) return;
    const ctx = ensureAudioGraph();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const noteMap: Record<number, number> = {
      3: 587.33, // D5
      2: 659.25, // E5
      1: 880.0,  // A5
    };
    const baseFreq =
      noteMap[secondsRemaining] ?? (secondsRemaining <= 3 ? 783.99 : 523.25);
    const isFinalThree = secondsRemaining <= 3;

    const ratios = isFinalThree ? [1, 2, 3.01] : [1, 2];
    const gains = isFinalThree ? [0.22, 0.075, 0.025] : [0.14, 0.04];

    ratios.forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(baseFreq * ratio, now);

      const decay = idx === 0 ? (isFinalThree ? 0.85 : 0.42) : 0.34;
      gain.gain.setValueAtTime(0.0008, now);
      gain.gain.linearRampToValueAtTime(gains[idx], now + 0.009);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + decay);

      osc.connect(gain);
      connectWithPan(ctx, gain, 0, isFinalThree ? 0.72 : 0.35);
      osc.start(now);
      osc.stop(now + decay + 0.04);
    });

    if (isFinalThree) {
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(110, now);
      sub.frequency.exponentialRampToValueAtTime(62, now + 0.2);

      subGain.gain.setValueAtTime(0.001, now);
      subGain.gain.linearRampToValueAtTime(0.11, now + 0.012);
      subGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);

      sub.connect(subGain);
      connectWithPan(ctx, subGain, 0, 0.25);
      sub.start(now);
      sub.stop(now + 0.26);
    }
  } catch {
    // Ignore playback errors.
  }
}

/**
 * Ascending firework rocket whistle + pressurized propellant sizzle whoosh.
 */
export function playFireworkLaunchWhistle(
  durationSec = 1.15,
  pan = 0,
  intensity = 1
): void {
  try {
    if (isMuted) return;
    const ctx = ensureAudioGraph();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const dur = Math.max(0.35, Math.min(2.2, durationSec));

    // Layer 1: Classic rising firework whistle tone with gentle air flutter
    const whistleOsc = ctx.createOscillator();
    const whistleGain = ctx.createGain();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();

    whistleOsc.type = 'sine';
    const startFreq = 580 + Math.random() * 140;
    const peakFreq = 2150 + Math.random() * 480;
    whistleOsc.frequency.setValueAtTime(startFreq, now);
    whistleOsc.frequency.exponentialRampToValueAtTime(peakFreq, now + dur * 0.88);
    whistleOsc.frequency.exponentialRampToValueAtTime(peakFreq * 0.82, now + dur);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(22 + Math.random() * 10, now);
    lfoGain.gain.setValueAtTime(28, now);
    lfo.connect(lfoGain);
    lfoGain.connect(whistleOsc.frequency);

    whistleGain.gain.setValueAtTime(0.0008, now);
    whistleGain.gain.linearRampToValueAtTime(0.085 * intensity, now + dur * 0.16);
    whistleGain.gain.setValueAtTime(0.078 * intensity, now + dur * 0.72);
    whistleGain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    whistleOsc.connect(whistleGain);
    connectWithPan(ctx, whistleGain, pan, 0.55);
    whistleOsc.start(now);
    lfo.start(now);
    whistleOsc.stop(now + dur + 0.04);
    lfo.stop(now + dur + 0.04);

    // Layer 2: Propellant air hiss (bandpass noise sweeping upward)
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(3.2, now);
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(3600, now + dur * 0.9);

    const hissGain = ctx.createGain();
    hissGain.gain.setValueAtTime(0.0008, now);
    hissGain.gain.linearRampToValueAtTime(0.11 * intensity, now + dur * 0.12);
    hissGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(hissGain);
    connectWithPan(ctx, hissGain, pan, 0.35);
    noise.start(now);
    noise.stop(now + dur + 0.04);
  } catch {
    // Ignore playback errors.
  }
}

/**
 * Cinema-grade midnight grand firework BOOM:
 * sharp ignition crack + chest-thumping sub-bass + rolling night-sky roar +
 * 2.5s cascading golden willow crackle rain + optional warm emotional chord swell.
 */
export function playGrandFireworkBoom(options?: {
  withEmotionalSwell?: boolean;
  swellLevel?: number;
}): void {
  try {
    if (isMuted) return;
    const ctx = ensureAudioGraph();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const noiseBuf = getNoiseBuffer(ctx);

    // 1. Deep sub-bass chest thump
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(145, now);
    subOsc.frequency.exponentialRampToValueAtTime(34, now + 0.55);

    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.55, now + 0.012);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);

    subOsc.connect(subGain);
    connectWithPan(ctx, subGain, 0, 0.55);
    subOsc.start(now);
    subOsc.stop(now + 0.82);

    // 2. Explosive low-mid detonation blast + outdoor rolling rumble
    const blastNoise = ctx.createBufferSource();
    blastNoise.buffer = noiseBuf;
    const blastFilter = ctx.createBiquadFilter();
    blastFilter.type = 'lowpass';
    blastFilter.frequency.setValueAtTime(1150, now);
    blastFilter.frequency.exponentialRampToValueAtTime(135, now + 0.85);

    const blastGain = ctx.createGain();
    blastGain.gain.setValueAtTime(0.001, now);
    blastGain.gain.linearRampToValueAtTime(0.52, now + 0.014);
    blastGain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);

    blastNoise.connect(blastFilter);
    blastFilter.connect(blastGain);
    connectWithPan(ctx, blastGain, 0, 0.9);
    blastNoise.start(now);
    blastNoise.stop(now + 1.2);

    // 3. Sharp initial shell crack (adds realism on mobile phone speakers)
    const crackNoise = ctx.createBufferSource();
    crackNoise.buffer = noiseBuf;
    const crackFilter = ctx.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime(2400, now);
    crackFilter.Q.setValueAtTime(0.9, now);

    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.001, now);
    crackGain.gain.linearRampToValueAtTime(0.32, now + 0.005);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    crackNoise.connect(crackFilter);
    crackFilter.connect(crackGain);
    connectWithPan(ctx, crackGain, 0, 0.45);
    crackNoise.start(now);
    crackNoise.stop(now + 0.16);

    // 4. Golden willow sizzle wash cascading across the sky
    const sizzleNoise = ctx.createBufferSource();
    sizzleNoise.buffer = noiseBuf;
    sizzleNoise.loop = true;

    const sizzleFilter = ctx.createBiquadFilter();
    sizzleFilter.type = 'highpass';
    sizzleFilter.frequency.setValueAtTime(2800, now + 0.06);
    sizzleFilter.frequency.exponentialRampToValueAtTime(1400, now + 2.4);

    const sizzleGain = ctx.createGain();
    sizzleGain.gain.setValueAtTime(0.0005, now + 0.05);
    sizzleGain.gain.linearRampToValueAtTime(0.14, now + 0.24);
    sizzleGain.gain.exponentialRampToValueAtTime(0.0008, now + 2.55);

    sizzleNoise.connect(sizzleFilter);
    sizzleFilter.connect(sizzleGain);
    connectWithPan(ctx, sizzleGain, 0, 0.65);
    sizzleNoise.start(now + 0.05);
    sizzleNoise.stop(now + 2.6);

    // 5. Stereo golden crackle rain (18 staggered crisp sparkle pops)
    for (let i = 0; i < 18; i += 1) {
      const delay = 0.2 + i * 0.105 + Math.random() * 0.08;
      const pan = (Math.random() - 0.5) * 1.5;
      const level = (0.09 + Math.random() * 0.11) * (1 - i / 24);
      scheduleCrackleMicroPop(ctx, noiseBuf, now + delay, pan, level);
    }

    // 6. Warm emotional celebratory chord swell
    if (options?.withEmotionalSwell !== false) {
      playEmotionalNewYearSwell(options?.swellLevel ?? 1);
    }
  } catch {
    // Ignore playback errors.
  }
}

function scheduleCrackleMicroPop(
  ctx: AudioContext,
  noiseBuf: AudioBuffer,
  startTime: number,
  pan: number,
  level: number
): void {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(2400 + Math.random() * 3400, startTime);
  filter.Q.setValueAtTime(1.8 + Math.random() * 1.4, startTime);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0008, startTime);
  gain.gain.linearRampToValueAtTime(level, startTime + 0.004);
  gain.gain.exponentialRampToValueAtTime(
    0.0006,
    startTime + 0.045 + Math.random() * 0.04
  );

  src.connect(filter);
  filter.connect(gain);
  connectWithPan(ctx, gain, pan, 0.3);

  const offset = Math.random() * 1.4;
  src.start(startTime, offset, 0.1);
}

/**
 * Warm emotional major-9th cinematic string-pad & golden chime swell.
 */
export function playEmotionalNewYearSwell(level = 1): void {
  try {
    if (isMuted || level <= 0.01) return;
    const ctx = ensureAudioGraph();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime + 0.12;
    const chord = [
      { freq: 261.63, gain: 0.07, pan: -0.35, delay: 0.0 },
      { freq: 392.0, gain: 0.06, pan: 0.35, delay: 0.06 },
      { freq: 587.33, gain: 0.048, pan: -0.2, delay: 0.14 },
      { freq: 659.25, gain: 0.045, pan: 0.25, delay: 0.22 },
      { freq: 987.77, gain: 0.025, pan: 0.0, delay: 0.34 },
    ];

    chord.forEach((voice) => {
      const start = now + voice.delay;
      const osc = ctx.createOscillator();
      const oscDetune = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(voice.freq, start);
      oscDetune.type = 'sine';
      oscDetune.frequency.setValueAtTime(voice.freq * 1.003, start);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, start);
      filter.frequency.exponentialRampToValueAtTime(2600, start + 1.1);
      filter.frequency.exponentialRampToValueAtTime(1100, start + 3.4);

      gain.gain.setValueAtTime(0.0006, start);
      gain.gain.linearRampToValueAtTime(voice.gain * level, start + 0.72);
      gain.gain.exponentialRampToValueAtTime(0.0005, start + 3.6);

      osc.connect(filter);
      oscDetune.connect(filter);
      filter.connect(gain);
      connectWithPan(ctx, gain, voice.pan, 0.85);

      osc.start(start);
      oscDetune.start(start);
      osc.stop(start + 3.7);
      oscDetune.stop(start + 3.7);
    });
  } catch {
    // Ignore playback errors.
  }
}

export function playMidnightGong(): void {
  try {
    if (isMuted) return;
    const ctx = ensureAudioGraph();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const freqs = [261.63, 392.0, 587.33, 659.25];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      const peak = idx === 0 ? 0.16 : 0.065;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.03 + idx * 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.9);

      osc.connect(gain);
      connectWithPan(ctx, gain, (idx - 1.5) * 0.2, 0.75);
      osc.start(now);
      osc.stop(now + 2.0);
    });
  } catch {
    // Ignore playback errors.
  }
}

/**
 * Multi-layered stereo firework shell burst with optional crackle & reverb tail.
 */
export function playFireworkBurst(
  intensity = 0.85,
  pan = 0,
  style: FireworkBurstStyle = 'chrysanthemum'
): void {
  try {
    if (isMuted) return;
    if (activeBurstCount >= MAX_CONCURRENT_BURSTS) return;
    const ctx = ensureAudioGraph();
    if (!ctx || ctx.state !== 'running') return;

    activeBurstCount += 1;
    const now = ctx.currentTime;
    const noiseBuf = getNoiseBuffer(ctx);
    const isSparkle = style === 'sparkle';

    // 1. Punchy low thump
    const thumpOsc = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thumpOsc.type = 'sine';
    const startHz = isSparkle
      ? 190 + Math.random() * 60
      : 125 + Math.random() * 35;
    thumpOsc.frequency.setValueAtTime(startHz, now);
    thumpOsc.frequency.exponentialRampToValueAtTime(
      isSparkle ? 55 : 34,
      now + (isSparkle ? 0.14 : 0.3)
    );

    thumpGain.gain.setValueAtTime(0.001, now);
    thumpGain.gain.linearRampToValueAtTime(
      (isSparkle ? 0.16 : 0.28) * intensity,
      now + 0.01
    );
    thumpGain.gain.exponentialRampToValueAtTime(
      0.0008,
      now + (isSparkle ? 0.18 : 0.38)
    );

    thumpOsc.connect(thumpGain);
    connectWithPan(ctx, thumpGain, pan, 0.55);
    thumpOsc.start(now);
    thumpOsc.stop(now + (isSparkle ? 0.2 : 0.42));

    // 2. Filtered explosion bloom + crackle tail
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;

    const filter = ctx.createBiquadFilter();
    filter.type = isSparkle ? 'highpass' : 'bandpass';
    filter.frequency.setValueAtTime(
      isSparkle ? 1900 + Math.random() * 1400 : 880 + Math.random() * 900,
      now
    );
    filter.Q.setValueAtTime(isSparkle ? 0.8 : 0.95, now);

    const tailDuration = isSparkle ? 0.42 : 0.95;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.001, now);
    noiseGain.gain.linearRampToValueAtTime(
      (isSparkle ? 0.14 : 0.22) * intensity,
      now + 0.016
    );
    noiseGain.gain.exponentialRampToValueAtTime(0.0008, now + tailDuration);

    noise.connect(filter);
    filter.connect(noiseGain);
    connectWithPan(ctx, noiseGain, pan, isSparkle ? 0.45 : 0.78);
    noise.start(now, Math.random() * 0.8, tailDuration + 0.06);

    // 3. Secondary sparkling micro-pops
    const popCount = style === 'crackle' ? 8 : isSparkle ? 4 : 5;
    for (let i = 0; i < popCount; i += 1) {
      const delay = 0.07 + i * 0.065 + Math.random() * 0.05;
      const spreadPan = Math.max(
        -0.9,
        Math.min(0.9, pan + (Math.random() - 0.5) * 0.55)
      );
      scheduleCrackleMicroPop(
        ctx,
        noiseBuf,
        now + delay,
        spreadPan,
        (0.06 + Math.random() * 0.06) * intensity
      );
    }

    noise.onended = () => {
      activeBurstCount = Math.max(0, activeBurstCount - 1);
    };
  } catch {
    activeBurstCount = Math.max(0, activeBurstCount - 1);
  }
}

/**
 * Delicate crystalline sparkles & uplifting chimes for sky text reveals
 * (2027 -> HAPPY NEW YEAR -> From Lăng Đạt -> stardust dissolve).
 */
export function playSpellChime(
  variant: 'year' | 'greeting' | 'signature' | 'typeTick' | 'dissolve',
  step = 0
): void {
  try {
    if (isMuted) return;
    const ctx = ensureAudioGraph();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;

    if (variant === 'typeTick') {
      const scale = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0];
      const freq = scale[step % scale.length];
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(0.032, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0004, now + 0.14);

      osc.connect(gain);
      connectWithPan(ctx, gain, ((step % 5) - 2) * 0.18, 0.5);
      osc.start(now);
      osc.stop(now + 0.16);
      return;
    }

    const sequences: Record<
      'year' | 'greeting' | 'signature' | 'dissolve',
      readonly number[]
    > = {
      year: [523.25, 659.25, 783.99, 1046.5],
      greeting: [659.25, 783.99, 987.77, 1318.51],
      signature: [587.33, 783.99, 987.77, 1174.66, 1567.98],
      dissolve: [1318.51, 1174.66, 987.77, 783.99],
    };
    const notes = sequences[variant];
    const spacing = variant === 'dissolve' ? 0.085 : 0.06;

    notes.forEach((freq, idx) => {
      const start = now + idx * spacing;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      const peak = variant === 'dissolve' ? 0.042 : 0.065;
      gain.gain.setValueAtTime(0.0006, start);
      gain.gain.linearRampToValueAtTime(peak, start + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0005, start + 0.9);

      osc.connect(gain);
      connectWithPan(ctx, gain, (idx - (notes.length - 1) / 2) * 0.22, 0.8);
      osc.start(start);
      osc.stop(start + 0.95);
    });
  } catch {
    // Ignore playback errors.
  }
}

export function playEnvelopeUnseal(): void {
  try {
    if (isMuted) return;
    const ctx = ensureAudioGraph();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    // Sparkling Vietnamese pentatonic harp chime (G5 -> A5 -> C6 -> D6 -> E6)
    const notes = [783.99, 880.0, 1046.5, 1174.66, 1318.51];
    notes.forEach((freq, i) => {
      const start = now + i * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.085, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.56);

      osc.connect(gain);
      connectWithPan(ctx, gain, (i - 2) * 0.16, 0.72);
      osc.start(start);
      osc.stop(start + 0.6);
    });
  } catch {
    // Ignore playback errors.
  }
}
/**
 * Zero-asset Web Audio API synthesizer for New Year's Eve (Giao thừa) sound effects.
 * Runs completely locally with minimal CPU usage and respects mute / browser gesture rules.
 */

let sharedCtx: AudioContext | null = null;
let noiseBufferCache: AudioBuffer | null = null;
let activeBurstCount = 0;
const MAX_CONCURRENT_BURSTS = 4;

function getAudioContext(): AudioContext | null {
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
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBufferCache && noiseBufferCache.sampleRate === ctx.sampleRate) {
    return noiseBufferCache;
  }
  const length = Math.floor(ctx.sampleRate * 0.8);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBufferCache = buffer;
  return buffer;
}

export function unlockGiaoThuaSfx(): void {
  try {
    getAudioContext();
  } catch {
    // Ignore audio context init restrictions gracefully.
  }
}

export function playCountdownTick(secondsRemaining: number): void {
  try {
    const ctx = getAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const isFinalThree = secondsRemaining <= 3;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isFinalThree ? 880 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(
      isFinalThree ? 1175 : 460,
      now + 0.08
    );

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isFinalThree ? 0.14 : 0.09, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  } catch {
    // Ignore playback errors.
  }
}

export function playMidnightGong(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    // Festive pentatonic golden resonance chord (C4, G4, D5, E5)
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
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 2.0);
    });
  } catch {
    // Ignore playback errors.
  }
}

export function playFireworkBurst(intensity = 0.85): void {
  try {
    if (activeBurstCount >= MAX_CONCURRENT_BURSTS) return;
    const ctx = getAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    activeBurstCount += 1;
    const now = ctx.currentTime;

    // Soft low thump
    const thumpOsc = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thumpOsc.type = 'sine';
    thumpOsc.frequency.setValueAtTime(140 + Math.random() * 40, now);
    thumpOsc.frequency.exponentialRampToValueAtTime(38, now + 0.22);

    thumpGain.gain.setValueAtTime(0.001, now);
    thumpGain.gain.linearRampToValueAtTime(0.11 * intensity, now + 0.015);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    thumpOsc.connect(thumpGain);
    thumpGain.connect(ctx.destination);
    thumpOsc.start(now);
    thumpOsc.stop(now + 0.3);

    // Filtered crackle tail
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1200 + Math.random() * 1400, now);
    filter.Q.setValueAtTime(1.1, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.001, now);
    noiseGain.gain.linearRampToValueAtTime(0.08 * intensity, now + 0.025);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.6);

    noise.onended = () => {
      activeBurstCount = Math.max(0, activeBurstCount - 1);
    };
  } catch {
    activeBurstCount = Math.max(0, activeBurstCount - 1);
  }
}

export function playEnvelopeUnseal(): void {
  try {
    const ctx = getAudioContext();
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
      gain.gain.linearRampToValueAtTime(0.075, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.48);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.52);
    });
  } catch {
    // Ignore playback errors.
  }
}
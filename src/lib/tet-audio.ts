/**
 * Background music player powered by real audio files in `public/audio/`.
 * Features:
 * - Picks a random track from the start (currentTime = 0) on startup
 * - Plays softly by default (DEFAULT_TET_VOLUME = 0.22)
 * - Auto-advances to another random track when a song finishes
 * - Gracefully handles browser autoplay restrictions
 */

export type TetTrackId = string;

export interface TetTrackMeta {
  id: TetTrackId;
  src: string;
  filename: string;
  emoji: string;
  title: string;
  subtitle: string;
}

export const DEFAULT_TET_VOLUME = 0.22;

const KNOWN_TRACK_META: Record<
  string,
  Pick<TetTrackMeta, 'emoji' | 'title' | 'subtitle'>
> = {
  'Chuyện Cũ Bỏ Qua Remix (Đại Mèo Remix) - Chuyện Cũ Mình Bỏ Qua Qua Tết Này Cùng Cười Lên Haha Remix.mp3':
    {
      emoji: '😄',
      title: 'Chuyện Cũ Bỏ Qua (Remix)',
      subtitle: 'Đại Mèo Remix • Cười rộn ràng đón xuân',
    },
  'Tết Tết Tết Tết đến rồi... Ngày Tết Quê Em (Orinn Remix) - Trung Đức x Yang Vy - Nhạc Tết Remix 2023 - YouTube.mp3':
    {
      emoji: '🎆',
      title: 'Ngày Tết Quê Em (Remix)',
      subtitle: 'Trung Đức x Yang Vy • Orinn Remix',
    },
  'Tết Đong Đầy REMIX Nhạc Hay. - YouTube.mp3': {
    emoji: '🌸',
    title: 'Tết Đong Đầy (Remix)',
    subtitle: 'Nhạc Tết rộn ràng • Xuân sum vầy',
  },
};

export function formatTrackMetaFromFilename(filename: string): TetTrackMeta {
  const known = KNOWN_TRACK_META[filename];
  const src = `/audio/${encodeURIComponent(filename)}`;
  if (known) {
    return {
      id: filename,
      src,
      filename,
      ...known,
    };
  }

  const cleanedTitle = filename
    .replace(/\.(mp3|wav|ogg|m4a|webm)$/i, '')
    .replace(/\s*-\s*YouTube$/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    id: filename,
    src,
    filename,
    emoji: '🎵',
    title: cleanedTitle || filename,
    subtitle: 'Nhạc nền Tết sum vầy',
  };
}

export const FALLBACK_TET_AUDIO_TRACKS: readonly TetTrackMeta[] = Object.keys(
  KNOWN_TRACK_META
).map((filename) => formatTrackMetaFromFilename(filename));

export const TET_MUSIC_TRACKS: readonly TetTrackMeta[] =
  FALLBACK_TET_AUDIO_TRACKS;

export function pickRandomTrackIndex(
  length: number,
  excludeIndex?: number
): number {
  if (length <= 1) {
    return 0;
  }
  if (
    typeof excludeIndex === 'number' &&
    excludeIndex >= 0 &&
    excludeIndex < length
  ) {
    const offset = 1 + Math.floor(Math.random() * (length - 1));
    return (excludeIndex + offset) % length;
  }
  return Math.floor(Math.random() * length);
}

export interface TetAudioState {
  trackId: TetTrackId;
  isPlaying: boolean;
  volume: number;
  autoplayBlocked: boolean;
}

type AudioStateListener = (state: TetAudioState) => void;

export class TetAudioPlayer {
  private audio: HTMLAudioElement | null = null;
  private tracks: readonly TetTrackMeta[];
  private currentIndex: number;
  private volume: number;
  private playing = false;
  private autoplayBlocked = false;
  private disposed = false;
  private listeners = new Set<AudioStateListener>();
  private warmedSources = new Set<string>();

  constructor(
    tracks: readonly TetTrackMeta[] = FALLBACK_TET_AUDIO_TRACKS,
    options?: { initialIndex?: number; initialVolume?: number }
  ) {
    this.tracks = tracks.length > 0 ? tracks : FALLBACK_TET_AUDIO_TRACKS;
    const requestedIndex = options?.initialIndex;
    this.currentIndex =
      typeof requestedIndex === 'number' &&
      requestedIndex >= 0 &&
      requestedIndex < this.tracks.length
        ? requestedIndex
        : pickRandomTrackIndex(this.tracks.length);
    this.volume = clampVolume(options?.initialVolume ?? DEFAULT_TET_VOLUME);
  }

  public subscribe(listener: AudioStateListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getState(): TetAudioState {
    const track = this.tracks[this.currentIndex] ?? this.tracks[0];
    return {
      trackId: track.id,
      isPlaying: this.playing,
      volume: this.volume,
      autoplayBlocked: this.autoplayBlocked,
    };
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public getTrackId(): TetTrackId {
    return (this.tracks[this.currentIndex] ?? this.tracks[0]).id;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setTracks(nextTracks: readonly TetTrackMeta[]): void {
    if (nextTracks.length === 0) {
      return;
    }
    const currentId = this.getTrackId();
    this.tracks = nextTracks;
    const matched = nextTracks.findIndex((t) => t.id === currentId);
    this.currentIndex = matched >= 0 ? matched : 0;
    this.emit();
  }

  private ensureAudioElement(): HTMLAudioElement | null {
    if (this.disposed || typeof Audio === 'undefined') {
      return null;
    }
    if (!this.audio) {
      const audio = new Audio();
      // Default to 'none' so blocked mobile autoplay never downloads 4+ MB MP3s during LCP!
      audio.preload = 'none';
      audio.volume = this.volume;
      audio.addEventListener('ended', this.handleEnded);
      audio.addEventListener('play', this.handlePlayEvent);
      audio.addEventListener('pause', this.handlePauseEvent);
      audio.addEventListener('error', this.handleError);
      const initialTrack = this.tracks[this.currentIndex] ?? this.tracks[0];
      audio.src = initialTrack.src;
      audio.currentTime = 0;
      this.audio = audio;
    }
    return this.audio;
  }

  private handleEnded = (): void => {
    if (this.disposed) {
      return;
    }
    void this.playNextRandom();
  };

  private handlePlayEvent = (): void => {
    if (this.disposed) {
      return;
    }
    this.playing = true;
    this.autoplayBlocked = false;
    this.emit();
  };

  private handlePauseEvent = (): void => {
    if (this.disposed) {
      return;
    }
    this.playing = false;
    this.emit();
  };

  private handleError = (): void => {
    if (this.disposed) {
      return;
    }
    this.playing = false;
    this.emit();
  };

  private emit(): void {
    const snapshot = this.getState();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  private loadTrackByIndex(index: number): HTMLAudioElement | null {
    const safeIndex =
      index >= 0 && index < this.tracks.length ? index : 0;
    this.currentIndex = safeIndex;
    const audio = this.ensureAudioElement();
    if (!audio) {
      return null;
    }
    const track = this.tracks[safeIndex];
    const targetSrc = track.src;
    if (audio.getAttribute('src') !== targetSrc) {
      audio.src = targetSrc;
    }
    try {
      audio.currentTime = 0;
    } catch {
      // Audio metadata may not be loaded yet; browsers start from 0 automatically.
    }
    audio.volume = this.volume;
    return audio;
  }

  public async start(fromBeginning = false): Promise<boolean> {
    if (this.disposed) {
      return false;
    }
    const audio = this.ensureAudioElement();
    if (!audio) {
      return false;
    }
    audio.volume = this.volume;
    if (fromBeginning) {
      try {
        audio.currentTime = 0;
      } catch {
        // Ignore if not seekable yet.
      }
    }
    try {
      await audio.play();
      audio.preload = 'auto';
      this.playing = true;
      this.autoplayBlocked = false;
      this.emit();
      return true;
    } catch (error) {
      const name =
        error instanceof DOMException || error instanceof Error
          ? error.name
          : '';
      if (name === 'NotAllowedError') {
        this.autoplayBlocked = true;
      }
      this.playing = false;
      this.emit();
      return false;
    }
  }

  public stop(): void {
    if (this.audio) {
      this.audio.pause();
    }
    this.playing = false;
    this.autoplayBlocked = false;
    this.emit();
  }

  public async toggle(): Promise<boolean> {
    if (this.playing) {
      this.stop();
      return false;
    }
    return this.start(false);
  }

  public async selectTrack(
    nextTrackId: TetTrackId,
    autoStart = true
  ): Promise<boolean> {
    const nextIndex = this.tracks.findIndex((t) => t.id === nextTrackId);
    if (nextIndex < 0) {
      return this.playing;
    }
    this.loadTrackByIndex(nextIndex);
    this.emit();
    if (autoStart) {
      return this.start(true);
    }
    return this.playing;
  }

  public async playNextRandom(): Promise<boolean> {
    const nextIndex = pickRandomTrackIndex(
      this.tracks.length,
      this.currentIndex
    );
    this.loadTrackByIndex(nextIndex);
    this.emit();
    return this.start(true);
  }

  /**
   * Gently warms MP3 header/metadata (~16-32 KB) during idle time or menu hover
   * without downloading the full multi-MB audio stream ahead of user interaction.
   */
  public warmMetadata(trackId?: TetTrackId): void {
    if (this.disposed || typeof Audio === 'undefined') {
      return;
    }
    const targetTrack = trackId
      ? this.tracks.find((t) => t.id === trackId)
      : (this.tracks[this.currentIndex] ?? this.tracks[0]);
    if (!targetTrack) {
      return;
    }

    const currentTrack = this.tracks[this.currentIndex] ?? this.tracks[0];
    if (targetTrack.id === currentTrack.id) {
      const audio = this.ensureAudioElement();
      if (audio && audio.preload === 'none') {
        audio.preload = 'metadata';
        audio.load();
      }
      this.warmedSources.add(targetTrack.src);
      return;
    }

    if (this.warmedSources.has(targetTrack.src)) {
      return;
    }
    this.warmedSources.add(targetTrack.src);
    try {
      const probe = new Audio();
      probe.preload = 'metadata';
      probe.volume = 0;
      probe.src = targetTrack.src;
    } catch {
      // Ignore probe errors in restricted environments.
    }
  }

  public setVolume(nextVolume: number): void {
    this.volume = clampVolume(nextVolume);
    if (this.audio) {
      this.audio.volume = this.volume;
    }
    this.emit();
  }

  public dispose(): void {
    this.disposed = true;
    this.listeners.clear();
    if (this.audio) {
      const audio = this.audio;
      this.audio = null;
      audio.removeEventListener('ended', this.handleEnded);
      audio.removeEventListener('play', this.handlePlayEvent);
      audio.removeEventListener('pause', this.handlePauseEvent);
      audio.removeEventListener('error', this.handleError);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    this.playing = false;
  }
}

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_TET_VOLUME;
  }
  return Math.max(0, Math.min(1, value));
}

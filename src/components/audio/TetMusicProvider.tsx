'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DEFAULT_TET_VOLUME,
  FALLBACK_TET_AUDIO_TRACKS,
  TetAudioPlayer,
  type TetAudioState,
  type TetTrackId,
  type TetTrackMeta,
} from '@/lib/tet-audio';

interface TetMusicContextValue {
  tracks: readonly TetTrackMeta[];
  currentTrack: TetTrackMeta;
  isPlaying: boolean;
  volume: number;
  toggle: () => void;
  selectTrack: (trackId: TetTrackId) => void;
  playNextRandom: () => void;
  setVolume: (nextVolume: number) => void;
}

const TetMusicContext = createContext<TetMusicContextValue | null>(null);

interface TetMusicProviderProps {
  tracks?: readonly TetTrackMeta[];
  children: React.ReactNode;
}

export function TetMusicProvider({
  tracks = FALLBACK_TET_AUDIO_TRACKS,
  children,
}: TetMusicProviderProps) {
  const safeTracks =
    tracks.length > 0 ? tracks : FALLBACK_TET_AUDIO_TRACKS;

  const playerRef = useRef<TetAudioPlayer | null>(null);
  const tracksRef = useRef<readonly TetTrackMeta[]>(safeTracks);
  const userPausedRef = useRef(false);

  // Start with deterministic values during SSR/hydration; randomize in effect.
  const [audioState, setAudioState] = useState<TetAudioState>(() => ({
    trackId: safeTracks[0].id,
    isPlaying: false,
    volume: DEFAULT_TET_VOLUME,
    autoplayBlocked: false,
  }));

  useEffect(() => {
    tracksRef.current = safeTracks;
    playerRef.current?.setTracks(safeTracks);
  }, [safeTracks]);

  useEffect(() => {
    const player = new TetAudioPlayer(tracksRef.current, {
      initialVolume: DEFAULT_TET_VOLUME,
    });
    playerRef.current = player;

    const unsubscribe = player.subscribe((nextState) => {
      setAudioState(nextState);
    });

    // Defer state sync to client effect to keep hydration deterministic.
    const initialSyncId = window.setTimeout(() => {
      setAudioState(player.getState());
    }, 0);

    let listenersActive = false;

    function detachUnlockListeners() {
      if (!listenersActive) {
        return;
      }
      listenersActive = false;
      window.removeEventListener('pointerdown', handleFirstInteraction, true);
      window.removeEventListener('touchstart', handleFirstInteraction, true);
      window.removeEventListener('keydown', handleFirstInteraction, true);
    }

    function handleFirstInteraction(event: Event) {
      if (userPausedRef.current || player.isPlaying()) {
        detachUnlockListeners();
        return;
      }
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest('[data-tet-music-control="true"]')
      ) {
        // Let the music control handle its own click without double-toggling.
        return;
      }
      detachUnlockListeners();
      void player.start(true);
    }

    function attachUnlockListeners() {
      if (listenersActive || userPausedRef.current) {
        return;
      }
      listenersActive = true;
      window.addEventListener('pointerdown', handleFirstInteraction, {
        capture: true,
        passive: true,
      });
      window.addEventListener('touchstart', handleFirstInteraction, {
        capture: true,
        passive: true,
      });
      window.addEventListener('keydown', handleFirstInteraction, {
        capture: true,
        passive: true,
      });
    }

    // Attempt soft autoplay from the beginning of a random track.
    void player.start(true).then((started) => {
      if (!started && !userPausedRef.current) {
        attachUnlockListeners();
      }
    });

    return () => {
      window.clearTimeout(initialSyncId);
      detachUnlockListeners();
      unsubscribe();
      player.dispose();
      playerRef.current = null;
    };
  }, []);

  const toggle = useCallback(() => {
    const player = playerRef.current;
    if (!player) {
      return;
    }
    if (player.isPlaying()) {
      userPausedRef.current = true;
      player.stop();
    } else {
      userPausedRef.current = false;
      void player.start(false);
    }
  }, []);

  const selectTrack = useCallback((trackId: TetTrackId) => {
    const player = playerRef.current;
    if (!player) {
      return;
    }
    userPausedRef.current = false;
    void player.selectTrack(trackId, true);
  }, []);

  const playNextRandom = useCallback(() => {
    const player = playerRef.current;
    if (!player) {
      return;
    }
    userPausedRef.current = false;
    void player.playNextRandom();
  }, []);

  const setVolume = useCallback((nextVolume: number) => {
    playerRef.current?.setVolume(nextVolume);
  }, []);

  const currentTrack = useMemo(
    () =>
      safeTracks.find((track) => track.id === audioState.trackId) ??
      safeTracks[0],
    [safeTracks, audioState.trackId]
  );

  const value = useMemo<TetMusicContextValue>(
    () => ({
      tracks: safeTracks,
      currentTrack,
      isPlaying: audioState.isPlaying,
      volume: audioState.volume,
      toggle,
      selectTrack,
      playNextRandom,
      setVolume,
    }),
    [
      safeTracks,
      currentTrack,
      audioState.isPlaying,
      audioState.volume,
      toggle,
      selectTrack,
      playNextRandom,
      setVolume,
    ]
  );

  return (
    <TetMusicContext.Provider value={value}>
      {children}
    </TetMusicContext.Provider>
  );
}

export function useTetMusic(): TetMusicContextValue {
  const ctx = useContext(TetMusicContext);
  if (!ctx) {
    throw new Error('useTetMusic must be used within TetMusicProvider');
  }
  return ctx;
}

'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Music,
  Play,
  Shuffle,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useTetMusic } from './TetMusicProvider';

export function TetMusicControl() {
  const {
    tracks,
    currentTrack,
    isPlaying,
    volume,
    toggle,
    selectTrack,
    playNextRandom,
    setVolume,
    warmTrack,
  } = useTetMusic();

  const volumeInputId = useId();
  const [menuOpen, setMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    return () => setMenuOpen(false);
  }, []);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  return (
    <div
      ref={containerRef}
      data-tet-music-control="true"
      className="relative"
    >
      <div
        className={`tet-glass inline-flex items-center overflow-hidden rounded-full transition ${
          isPlaying
            ? 'border-[#f5c16c]/75 text-[#ffd98a]'
            : 'text-[#f3dfe3]'
        }`}
      >
        <button
          type="button"
          onPointerEnter={() => warmTrack()}
          onTouchStart={() => warmTrack()}
          onClick={toggle}
          aria-pressed={isPlaying}
          aria-label={isPlaying ? 'Tạm dừng nhạc nền' : 'Phát nhạc nền Tết'}
          className="inline-flex cursor-pointer items-center gap-1.5 py-2 pl-3 pr-2 text-xs font-medium transition hover:bg-white/5"
        >
          {isPlaying ? (
            <span
              aria-hidden="true"
              className="inline-flex h-3.5 items-end gap-[2px]"
            >
              <span
                className="animate-eq-bar h-3 w-[2.5px] rounded-full bg-[#ffd98a]"
                style={{ animationDelay: '0s' }}
              />
              <span
                className="animate-eq-bar h-3.5 w-[2.5px] rounded-full bg-[#ffd98a]"
                style={{ animationDelay: '0.2s' }}
              />
              <span
                className="animate-eq-bar h-2.5 w-[2.5px] rounded-full bg-[#ffd98a]"
                style={{ animationDelay: '0.4s' }}
              />
            </span>
          ) : (
            <VolumeX className="h-3.5 w-3.5 text-[#d8bfc4]" />
          )}
          <span className="hidden max-w-[128px] truncate sm:inline">
            {isPlaying
              ? `${currentTrack.emoji} ${currentTrack.title}`
              : 'Nhạc Xuân'}
          </span>
        </button>

        <button
          type="button"
          onPointerEnter={() => warmTrack()}
          onTouchStart={() => warmTrack()}
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label="Chọn bài nhạc Tết"
          aria-expanded={menuOpen}
          className="flex cursor-pointer items-center border-l border-[#f5c16c]/20 py-2 pl-1.5 pr-2.5 text-[#ffd98a] transition hover:bg-white/5"
        >
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${
              menuOpen ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>

      {menuOpen && (
        <div
          role="menu"
          aria-label="Chọn bài nhạc Tết"
          className="animate-fade-up fixed inset-x-3 top-[max(4.1rem,calc(env(safe-area-inset-top)+3.6rem))] z-50 mx-auto w-auto max-w-sm rounded-2xl border border-[#f5c16c]/40 bg-[#1d0b14]/95 p-2.5 shadow-[0_24px_60px_rgba(0,0,0,0.72)] backdrop-blur-xl sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mx-0 sm:mt-2 sm:w-72 sm:max-w-none"
        >
          <div className="mb-1.5 flex items-center justify-between gap-2 px-2 py-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#ffd98a] uppercase">
              <Music className="h-3.5 w-3.5" />
              <span>Nhạc nền đón xuân</span>
            </span>

            {tracks.length > 1 && (
              <button
                type="button"
                onClick={playNextRandom}
                title="Đổi ngẫu nhiên bài khác"
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#f5c16c]/30 bg-[#2a111a]/80 px-2 py-0.5 text-[10px] font-semibold text-[#ffe3a3] transition hover:border-[#f5c16c]/65"
              >
                <Shuffle className="h-3 w-3" />
                <span>Ngẫu nhiên</span>
              </button>
            )}
          </div>

          <div className="space-y-1">
            {tracks.map((track) => {
              const active = track.id === currentTrack.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  role="menuitem"
                  onPointerEnter={() => warmTrack(track.id)}
                  onTouchStart={() => warmTrack(track.id)}
                  onFocus={() => warmTrack(track.id)}
                  onClick={() => {
                    selectTrack(track.id);
                    setMenuOpen(false);
                  }}
                  className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
                    active
                      ? 'border border-[#f5c16c]/50 bg-[#f5c16c]/16 text-[#fff8eb]'
                      : 'border border-transparent text-[#e5cdd2] hover:bg-white/5'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2a111a]/90 text-base"
                  >
                    {track.emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold">
                      {track.title}
                    </span>
                    <span className="block truncate text-[10px] text-[#cbb0b6]">
                      {track.subtitle}
                    </span>
                  </span>
                  {active && isPlaying ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#ffd98a]" />
                  ) : (
                    <Play className="h-3 w-3 shrink-0 text-[#d8bfc4]" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex items-center gap-2 border-t border-[#f5c16c]/15 px-2 pt-2.5 pb-1">
            <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#ffd98a]" />
            <label htmlFor={volumeInputId} className="sr-only">
              Âm lượng nhạc nền
            </label>
            <input
              id={volumeInputId}
              type="range"
              min={0}
              max={100}
              value={Math.round(volume * 100)}
              onChange={(event) =>
                setVolume(Number(event.target.value) / 100)
              }
              className="h-1.5 w-full cursor-pointer accent-[#ffd98a]"
            />
            <span className="w-8 shrink-0 text-right font-mono text-[10px] text-[#d8bfc4]">
              {Math.round(volume * 100)}%
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

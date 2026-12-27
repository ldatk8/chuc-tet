import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { cacheLife } from 'next/cache';
import {
  FALLBACK_TET_AUDIO_TRACKS,
  formatTrackMetaFromFilename,
  type TetTrackMeta,
} from '@/lib/tet-audio';

const AUDIO_DIR = path.join(process.cwd(), 'public', 'audio');
const AUDIO_EXT_REGEX = /\.(mp3|wav|ogg|m4a|webm)$/i;

/**
 * Dynamically discovers audio files placed inside `public/audio/`.
 * Falls back to the known playlist if the directory cannot be read at runtime.
 */
export async function getPublicAudioTracks(): Promise<TetTrackMeta[]> {
  'use cache';
  cacheLife('hours');

  try {
    const entries = await readdir(AUDIO_DIR, { withFileTypes: true });
    const files = entries
      .filter((entry) => entry.isFile() && AUDIO_EXT_REGEX.test(entry.name))
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b, 'vi'));

    if (files.length === 0) {
      return [...FALLBACK_TET_AUDIO_TRACKS];
    }

    return files.map((filename) => formatTrackMetaFromFilename(filename));
  } catch {
    return [...FALLBACK_TET_AUDIO_TRACKS];
  }
}

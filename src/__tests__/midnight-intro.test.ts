import { describe, expect, it } from 'vitest';
import {
  buildMidnightCodeLines,
  FINALE_SHELLS,
  GRAND_SPARKLE_BURSTS,
  MIDNIGHT_INTRO_BOOM_SEC,
  MIDNIGHT_INTRO_DEFAULT_NAME,
  MIDNIGHT_INTRO_DURATION_SEC,
  resolveActiveCodeLine,
} from '@/lib/midnight-intro-timeline';

describe('midnight-intro-timeline', () => {
  it('renders 31 lines of Python code with default author "Lăng Đạt" and year 2027', () => {
    const lines = buildMidnightCodeLines();
    expect(lines).toHaveLength(31);
    expect(MIDNIGHT_INTRO_DEFAULT_NAME).toBe('Lăng Đạt');

    const line4 = lines[3].tokens.map((t) => t.text).join('');
    const line5 = lines[4].tokens.map((t) => t.text).join('');
    const line24 = lines[23].tokens.map((t) => t.text).join('');
    const line31 = lines[30].tokens.map((t) => t.text).join('');

    expect(line4).toBe('YEAR = 2027');
    expect(line5).toBe('NAME = "Lăng Đạt"');
    expect(line24).toContain('sky.spell("From " + NAME, at=10.8)');
    expect(line31).toBe('render(midnight, seconds=18, fps=30)');
  });

  it('falls back to "Lăng Đạt" if author name is blank', () => {
    const lines = buildMidnightCodeLines('   ', 2027);
    const line5 = lines[4].tokens.map((t) => t.text).join('');
    expect(line5).toBe('NAME = "Lăng Đạt"');
  });

  it('highlights monotonically advancing Python code lines across the 18s show', () => {
    expect(resolveActiveCodeLine(-5)).toBe(12);
    expect(resolveActiveCodeLine(0.2)).toBe(4);
    expect(resolveActiveCodeLine(1.0)).toBe(9);
    expect(resolveActiveCodeLine(2.5)).toBe(12);
    expect(resolveActiveCodeLine(3.5)).toBe(14);
    expect(resolveActiveCodeLine(MIDNIGHT_INTRO_BOOM_SEC + 0.1)).toBe(17);
    expect(resolveActiveCodeLine(5.0)).toBe(19);
    expect(resolveActiveCodeLine(6.2)).toBe(20);
    expect(resolveActiveCodeLine(8.2)).toBe(22);
    expect(resolveActiveCodeLine(9.8)).toBe(23);
    expect(resolveActiveCodeLine(11.5)).toBe(24);
    expect(resolveActiveCodeLine(13.5)).toBe(27);
    expect(resolveActiveCodeLine(15.3)).toBe(29);
    expect(resolveActiveCodeLine(17.0)).toBe(31);
  });

  it('schedules 9 sparkle bursts after BOOM and finale shells within the 18s window', () => {
    expect(GRAND_SPARKLE_BURSTS).toHaveLength(9);
    for (const sp of GRAND_SPARKLE_BURSTS) {
      expect(sp.atSec).toBeGreaterThanOrEqual(MIDNIGHT_INTRO_BOOM_SEC + 0.7);
      expect(sp.pan).toBeGreaterThanOrEqual(-1);
      expect(sp.pan).toBeLessThanOrEqual(1);
    }

    expect(FINALE_SHELLS.length).toBeGreaterThanOrEqual(10);
    for (const sh of FINALE_SHELLS) {
      expect(sh.launchSec).toBeLessThan(sh.burstSec);
      expect(sh.burstSec).toBeGreaterThanOrEqual(9.0);
      expect(sh.burstSec).toBeLessThan(MIDNIGHT_INTRO_DURATION_SEC);
    }
  });
});
/**
 * Pure choreography & code-editor timeline specification for the
 * Midnight Fireworks & Live Code Intro played right before opening Tết cards.
 */

export const MIDNIGHT_INTRO_YEAR = 2027;
export const MIDNIGHT_INTRO_DEFAULT_NAME = 'Lăng Đạt';
export const MIDNIGHT_INTRO_BOOM_SEC = 4.2;
export const MIDNIGHT_INTRO_DURATION_SEC = 18.0;

export type CodeTokenType =
  | 'keyword'
  | 'constant'
  | 'string'
  | 'number'
  | 'plain';

export interface CodeToken {
  type: CodeTokenType;
  text: string;
}

export interface CodeLine {
  lineNumber: number;
  tokens: readonly CodeToken[];
}

export interface SparkleBurstSpec {
  id: string;
  atSec: number;
  xRatio: number;
  yRatio: number;
  radiusRatio: number;
  palette: readonly string[];
  pan: number;
}

export interface FinaleShellSpec {
  id: string;
  launchSec: number;
  burstSec: number;
  xRatio: number;
  yRatio: number;
  radiusRatio: number;
  palette: readonly string[];
  pan: number;
  withWhistle: boolean;
  style: 'chrysanthemum' | 'crackle';
}

export function buildMidnightCodeLines(
  authorName: string = MIDNIGHT_INTRO_DEFAULT_NAME,
  year: number = MIDNIGHT_INTRO_YEAR
): readonly CodeLine[] {
  const safeName = authorName.trim() || MIDNIGHT_INTRO_DEFAULT_NAME;

  return [
    {
      lineNumber: 1,
      tokens: [
        { type: 'keyword', text: 'import' },
        { type: 'plain', text: ' math' },
      ],
    },
    {
      lineNumber: 2,
      tokens: [
        { type: 'keyword', text: 'from' },
        { type: 'plain', text: ' fireworks ' },
        { type: 'keyword', text: 'import' },
        { type: 'plain', text: ' ' },
        { type: 'constant', text: 'GOLD' },
        { type: 'plain', text: ', render' },
      ],
    },
    { lineNumber: 3, tokens: [] },
    {
      lineNumber: 4,
      tokens: [
        { type: 'constant', text: 'YEAR' },
        { type: 'plain', text: ' = ' },
        { type: 'number', text: String(year) },
      ],
    },
    {
      lineNumber: 5,
      tokens: [
        { type: 'constant', text: 'NAME' },
        { type: 'plain', text: ' = ' },
        { type: 'string', text: `"${safeName}"` },
      ],
    },
    {
      lineNumber: 6,
      tokens: [
        { type: 'constant', text: 'BOOM' },
        { type: 'plain', text: ' = ' },
        { type: 'number', text: '4.2' },
      ],
    },
    { lineNumber: 7, tokens: [] },
    {
      lineNumber: 8,
      tokens: [
        { type: 'keyword', text: 'def' },
        { type: 'plain', text: ' midnight(sky, t):' },
      ],
    },
    {
      lineNumber: 9,
      tokens: [{ type: 'plain', text: '    sky.draw_city()' }],
    },
    { lineNumber: 10, tokens: [] },
    {
      lineNumber: 11,
      tokens: [
        { type: 'plain', text: '    ' },
        { type: 'keyword', text: 'for' },
        { type: 'plain', text: ' n ' },
        { type: 'keyword', text: 'in' },
        { type: 'plain', text: ' (' },
        { type: 'number', text: '3' },
        { type: 'plain', text: ', ' },
        { type: 'number', text: '2' },
        { type: 'plain', text: ', ' },
        { type: 'number', text: '1' },
        { type: 'plain', text: '):' },
      ],
    },
    {
      lineNumber: 12,
      tokens: [
        { type: 'plain', text: '        sky.count(n, at=' },
        { type: 'number', text: '3' },
        { type: 'plain', text: ' - n)' },
      ],
    },
    { lineNumber: 13, tokens: [] },
    {
      lineNumber: 14,
      tokens: [
        { type: 'plain', text: '    sky.rocket(launch=' },
        { type: 'number', text: '3.0' },
        { type: 'plain', text: ', boom=' },
        { type: 'constant', text: 'BOOM' },
        { type: 'plain', text: ')' },
      ],
    },
    { lineNumber: 15, tokens: [] },
    {
      lineNumber: 16,
      tokens: [
        { type: 'plain', text: '    age = t - ' },
        { type: 'constant', text: 'BOOM' },
      ],
    },
    {
      lineNumber: 17,
      tokens: [
        { type: 'plain', text: '    ' },
        { type: 'keyword', text: 'if' },
        { type: 'plain', text: ' age > ' },
        { type: 'number', text: '0' },
        { type: 'plain', text: ':' },
      ],
    },
    {
      lineNumber: 18,
      tokens: [
        { type: 'plain', text: '        r = ' },
        { type: 'number', text: '340' },
        { type: 'plain', text: ' * (' },
        { type: 'number', text: '1' },
        { type: 'plain', text: ' - math.exp(' },
        { type: 'number', text: '-2.2' },
        { type: 'plain', text: ' * age))' },
      ],
    },
    {
      lineNumber: 19,
      tokens: [
        { type: 'plain', text: '        sky.burst(radius=r, color=' },
        { type: 'constant', text: 'GOLD' },
        { type: 'plain', text: ')' },
      ],
    },
    {
      lineNumber: 20,
      tokens: [
        { type: 'plain', text: '        sky.sparkle(count=' },
        { type: 'number', text: '9' },
        { type: 'plain', text: ', at=' },
        { type: 'constant', text: 'BOOM' },
        { type: 'plain', text: ' + ' },
        { type: 'number', text: '0.7' },
        { type: 'plain', text: ')' },
      ],
    },
    { lineNumber: 21, tokens: [] },
    {
      lineNumber: 22,
      tokens: [
        { type: 'plain', text: '    sky.spell(' },
        { type: 'constant', text: 'YEAR' },
        { type: 'plain', text: ', at=' },
        { type: 'number', text: '7.8' },
        { type: 'plain', text: ')' },
      ],
    },
    {
      lineNumber: 23,
      tokens: [
        { type: 'plain', text: '    sky.spell(' },
        { type: 'string', text: '"HAPPY NEW YEAR"' },
        { type: 'plain', text: ', at=' },
        { type: 'number', text: '9.4' },
        { type: 'plain', text: ')' },
      ],
    },
    {
      lineNumber: 24,
      tokens: [
        { type: 'plain', text: '    sky.spell(' },
        { type: 'string', text: '"From "' },
        { type: 'plain', text: ' + ' },
        { type: 'constant', text: 'NAME' },
        { type: 'plain', text: ', at=' },
        { type: 'number', text: '10.8' },
        { type: 'plain', text: ')' },
      ],
    },
    { lineNumber: 25, tokens: [] },
    {
      lineNumber: 26,
      tokens: [
        { type: 'plain', text: '    ' },
        { type: 'keyword', text: 'for' },
        { type: 'plain', text: ' shell ' },
        { type: 'keyword', text: 'in' },
        { type: 'plain', text: ' sky.finale(start=' },
        { type: 'number', text: '9.0' },
        { type: 'plain', text: '):' },
      ],
    },
    {
      lineNumber: 27,
      tokens: [{ type: 'plain', text: '        shell.explode()' }],
    },
    { lineNumber: 28, tokens: [] },
    {
      lineNumber: 29,
      tokens: [
        { type: 'plain', text: '    ' },
        { type: 'keyword', text: 'return' },
        { type: 'plain', text: ' sky.reflect_in_water()' },
      ],
    },
    { lineNumber: 30, tokens: [] },
    {
      lineNumber: 31,
      tokens: [
        { type: 'plain', text: 'render(midnight, seconds=' },
        { type: 'number', text: '18' },
        { type: 'plain', text: ', fps=' },
        { type: 'number', text: '30' },
        { type: 'plain', text: ')' },
      ],
    },
  ];
}

/**
 * Returns the 1-based highlighted Python code line corresponding to timeline time `tSec`.
 */
export function resolveActiveCodeLine(tSec: number): number {
  if (tSec < 0) return 12; // Live pre-countdown (> 3s remaining)
  if (tSec < 0.75) return 4;
  if (tSec < 1.35) return 9;
  if (tSec < 2.05) return 11;
  if (tSec < 3.0) return 12;
  if (tSec < 4.15) return 14;
  if (tSec < 4.65) return 17;
  if (tSec < 5.7) return 19;
  if (tSec < 7.7) return 20;
  if (tSec < 9.3) return 22;
  if (tSec < 10.75) return 23;
  if (tSec < 12.75) return 24;
  if (tSec < 14.9) return 27;
  if (tSec < 16.05) return 29;
  return 31;
}

/**
 * 9 jewel-toned sparkle bursts popping inside the grand golden willow canopy (t = 4.9..6.5s).
 */
export const GRAND_SPARKLE_BURSTS: readonly SparkleBurstSpec[] = [
  {
    id: 'sp-1',
    atSec: 4.9,
    xRatio: 0.39,
    yRatio: 0.44,
    radiusRatio: 0.145,
    palette: ['#38bdf8', '#67e8f9', '#e0f2fe'],
    pan: -0.35,
  },
  {
    id: 'sp-2',
    atSec: 5.08,
    xRatio: 0.59,
    yRatio: 0.36,
    radiusRatio: 0.14,
    palette: ['#fb7185', '#f472b6', '#ffe4e6'],
    pan: 0.35,
  },
  {
    id: 'sp-3',
    atSec: 5.26,
    xRatio: 0.51,
    yRatio: 0.24,
    radiusRatio: 0.155,
    palette: ['#4ade80', '#86efac', '#dcfce7'],
    pan: 0.05,
  },
  {
    id: 'sp-4',
    atSec: 5.44,
    xRatio: 0.35,
    yRatio: 0.33,
    radiusRatio: 0.11,
    palette: ['#fde047', '#fef08a', '#ffffff'],
    pan: -0.45,
  },
  {
    id: 'sp-5',
    atSec: 5.62,
    xRatio: 0.57,
    yRatio: 0.44,
    radiusRatio: 0.14,
    palette: ['#c084fc', '#e879f9', '#fae8ff'],
    pan: 0.3,
  },
  {
    id: 'sp-6',
    atSec: 5.84,
    xRatio: 0.68,
    yRatio: 0.38,
    radiusRatio: 0.12,
    palette: ['#2dd4bf', '#5eead4', '#ccfbf1'],
    pan: 0.55,
  },
  {
    id: 'sp-7',
    atSec: 6.06,
    xRatio: 0.44,
    yRatio: 0.30,
    radiusRatio: 0.115,
    palette: ['#fb923c', '#fdba74', '#ffedd5'],
    pan: -0.18,
  },
  {
    id: 'sp-8',
    atSec: 6.28,
    xRatio: 0.32,
    yRatio: 0.47,
    radiusRatio: 0.115,
    palette: ['#a78bfa', '#c4b5fd', '#ede9fe'],
    pan: -0.52,
  },
  {
    id: 'sp-9',
    atSec: 6.52,
    xRatio: 0.63,
    yRatio: 0.27,
    radiusRatio: 0.125,
    palette: ['#facc15', '#fde68a', '#fffbeb'],
    pan: 0.42,
  },
];

/**
 * 12 celebratory finale fireworks bursting around 2027 / HAPPY NEW YEAR / From Lăng Đạt.
 */
export const FINALE_SHELLS: readonly FinaleShellSpec[] = [
  {
    id: 'fin-1',
    launchSec: 8.45,
    burstSec: 9.0,
    xRatio: 0.19,
    yRatio: 0.16,
    radiusRatio: 0.13,
    palette: ['#2dd4bf', '#67e8f9', '#ecfeff'],
    pan: -0.62,
    withWhistle: true,
    style: 'chrysanthemum',
  },
  {
    id: 'fin-2',
    launchSec: 9.1,
    burstSec: 9.65,
    xRatio: 0.82,
    yRatio: 0.15,
    radiusRatio: 0.125,
    palette: ['#fb7185', '#f472b6', '#fff1f2'],
    pan: 0.65,
    withWhistle: false,
    style: 'crackle',
  },
  {
    id: 'fin-3',
    launchSec: 9.75,
    burstSec: 10.25,
    xRatio: 0.54,
    yRatio: 0.13,
    radiusRatio: 0.135,
    palette: ['#c084fc', '#e879f9', '#f5d0fe'],
    pan: 0.12,
    withWhistle: true,
    style: 'chrysanthemum',
  },
  {
    id: 'fin-4',
    launchSec: 10.35,
    burstSec: 10.85,
    xRatio: 0.31,
    yRatio: 0.14,
    radiusRatio: 0.125,
    palette: ['#facc15', '#fde047', '#fef9c3'],
    pan: -0.38,
    withWhistle: false,
    style: 'crackle',
  },
  {
    id: 'fin-5',
    launchSec: 10.85,
    burstSec: 11.35,
    xRatio: 0.11,
    yRatio: 0.60,
    radiusRatio: 0.115,
    palette: ['#4ade80', '#86efac', '#dcfce7'],
    pan: -0.78,
    withWhistle: false,
    style: 'chrysanthemum',
  },
  {
    id: 'fin-6',
    launchSec: 11.2,
    burstSec: 11.72,
    xRatio: 0.89,
    yRatio: 0.58,
    radiusRatio: 0.12,
    palette: ['#e879f9', '#c084fc', '#fae8ff'],
    pan: 0.78,
    withWhistle: true,
    style: 'crackle',
  },
  {
    id: 'fin-7',
    launchSec: 11.85,
    burstSec: 12.35,
    xRatio: 0.12,
    yRatio: 0.18,
    radiusRatio: 0.115,
    palette: ['#fb7185', '#fda4af', '#ffe4e6'],
    pan: -0.75,
    withWhistle: false,
    style: 'chrysanthemum',
  },
  {
    id: 'fin-8',
    launchSec: 12.25,
    burstSec: 12.8,
    xRatio: 0.70,
    yRatio: 0.15,
    radiusRatio: 0.135,
    palette: ['#60a5fa', '#93c5fd', '#eff6ff'],
    pan: 0.44,
    withWhistle: true,
    style: 'crackle',
  },
  {
    id: 'fin-9',
    launchSec: 12.95,
    burstSec: 13.48,
    xRatio: 0.37,
    yRatio: 0.16,
    radiusRatio: 0.135,
    palette: ['#fb923c', '#fcd34d', '#fef3c7'],
    pan: -0.26,
    withWhistle: false,
    style: 'chrysanthemum',
  },
  {
    id: 'fin-10',
    launchSec: 13.6,
    burstSec: 14.12,
    xRatio: 0.16,
    yRatio: 0.58,
    radiusRatio: 0.12,
    palette: ['#38bdf8', '#7dd3fc', '#e0f2fe'],
    pan: -0.68,
    withWhistle: false,
    style: 'crackle',
  },
  {
    id: 'fin-11',
    launchSec: 14.05,
    burstSec: 14.58,
    xRatio: 0.85,
    yRatio: 0.57,
    radiusRatio: 0.125,
    palette: ['#2dd4bf', '#38bdf8', '#f0fdfa'],
    pan: 0.72,
    withWhistle: true,
    style: 'chrysanthemum',
  },
  {
    id: 'fin-12',
    launchSec: 14.65,
    burstSec: 15.2,
    xRatio: 0.62,
    yRatio: 0.15,
    radiusRatio: 0.14,
    palette: ['#fb7185', '#facc15', '#fffbeb'],
    pan: 0.25,
    withWhistle: false,
    style: 'crackle',
  },
];
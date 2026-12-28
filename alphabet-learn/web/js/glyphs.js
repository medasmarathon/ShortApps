// Letterforms as handwriting strokes, in the order and direction a child is taught to write them.
// Units: cap height 0, x-height 40, baseline 100, descender 136. `w` is the advance width.
// `eye` is the point between the eyes when the letter comes alive as a Wobblet.
const g = (w, eye, ...strokes) => ({ w, eye, strokes });

export const GLYPHS = {
  A: g(80, [40, 14], 'M40 0 L4 100', 'M40 0 L76 100', 'M17 64 H63'),
  B: g(66, [22, 24], 'M6 0 V100', 'M6 0 H32 A24 24 0 0 1 32 48 H6', 'M6 48 H34 A26 26 0 0 1 34 100 H6'),
  C: g(80, [40, 3], 'M74.6 17.9 A40 50 0 1 0 74.6 82.1'),
  D: g(74, [22, 24], 'M6 0 V100', 'M6 0 H24 C86 0 86 100 24 100 H6'),
  E: g(60, [22, 2], 'M6 0 V100', 'M6 0 H54', 'M6 49 H46', 'M6 100 H54'),
  F: g(60, [22, 2], 'M6 0 V100', 'M6 0 H54', 'M6 49 H46'),
  G: g(88, [40, 3], 'M74.6 17.9 A40 50 0 1 0 84 54 H54'),
  H: g(70, [35, 50], 'M6 0 V100', 'M64 0 V100', 'M6 50 H64'),
  I: g(44, [22, 14], 'M22 0 V100', 'M4 0 H40', 'M4 100 H40'),
  J: g(54, [44, 14], 'M46 0 V68 C46 111 4 111 4 72'),
  K: g(68, [10, 20], 'M6 0 V100', 'M60 0 L6 58', 'M24 40 L62 100'),
  L: g(58, [10, 20], 'M6 0 V100 H52'),
  M: g(88, [44, 52], 'M6 0 V100', 'M6 0 L44 66 L82 0 V100'),
  N: g(74, [12, 18], 'M6 0 V100', 'M6 0 L68 100 V0'),
  O: g(88, [44, 4], 'M44 0 A40 50 0 1 0 44 100 A40 50 0 1 0 44 0'),
  P: g(66, [24, 4], 'M6 0 V100', 'M6 0 H32 A27 27 0 0 1 32 54 H6'),
  Q: g(90, [44, 4], 'M44 0 A40 50 0 1 0 44 100 A40 50 0 1 0 44 0', 'M54 70 L86 104'),
  R: g(66, [24, 4], 'M6 0 V100', 'M6 0 H32 A27 27 0 0 1 32 54 H6', 'M28 54 L60 100'),
  S: g(66, [32, 4], 'M58 16 C50 -6 6 -6 6 24 C6 52 60 44 60 74 C60 108 10 106 4 80'),
  T: g(72, [36, 4], 'M36 0 V100', 'M4 0 H68'),
  U: g(70, [35, 92], 'M6 0 V62 C6 113 64 113 64 62 V0'),
  V: g(76, [38, 78], 'M4 0 L38 100 L72 0'),
  W: g(104, [52, 30], 'M4 0 L28 100 L52 20 L76 100 L100 0'),
  X: g(70, [35, 48], 'M6 0 L64 100', 'M64 0 L6 100'),
  Y: g(72, [36, 52], 'M4 0 L36 50', 'M68 0 L36 50 V100'),
  Z: g(66, [32, 2], 'M6 0 H60 L6 100 H62'),

  a: g(62, [32, 43], 'M51.6 55 A25 30 0 1 0 51.6 85', 'M55 40 V100'),
  b: g(62, [32, 43], 'M6 0 V100', 'M9.4 55 A25 30 0 1 1 9.4 85'),
  c: g(56, [30, 43], 'M51 52 A25 30 0 1 0 51 88'),
  d: g(62, [30, 43], 'M51.6 55 A25 30 0 1 0 51.6 85', 'M55 0 V100'),
  e: g(60, [31, 43], 'M8 70 H56 A25 30 0 1 0 50 89.5'),
  f: g(46, [24, 4], 'M42 8 C34 -6 18 -2 18 20 V100', 'M2 42 H36'),
  g: g(62, [32, 43], 'M51.6 55 A25 30 0 1 0 51.6 85', 'M55 40 V112 C55 144 12 144 8 122'),
  h: g(58, [10, 22], 'M6 0 V100', 'M6 64 C10 32 52 30 52 62 V100'),
  i: g(16, [8, 54], 'M8 42 V100', 'M8 12 V12.5'),
  j: g(32, [23, 54], 'M24 42 V114 C24 142 6 142 2 126', 'M24 12 V12.5'),
  k: g(52, [10, 22], 'M6 0 V100', 'M46 42 L6 74', 'M22 62 L48 100'),
  l: g(16, [8, 20], 'M8 0 V100'),
  m: g(88, [44, 48], 'M6 40 V100', 'M6 62 C10 32 44 32 44 62 V100', 'M44 62 C48 32 82 32 82 62 V100'),
  n: g(58, [28, 44], 'M6 40 V100', 'M6 62 C10 32 52 32 52 62 V100'),
  o: g(62, [31, 43], 'M31 40 A25 30 0 1 0 31 100 A25 30 0 1 0 31 40'),
  p: g(62, [32, 43], 'M6 40 V136', 'M9.4 55 A25 30 0 1 1 9.4 85'),
  q: g(62, [30, 43], 'M51.6 55 A25 30 0 1 0 51.6 85', 'M55 40 V136'),
  r: g(44, [12, 50], 'M6 40 V100', 'M6 64 C10 42 26 36 40 44'),
  s: g(50, [25, 43], 'M43 50 C38 36 6 36 6 54 C6 72 45 66 45 84 C45 104 10 104 4 90'),
  t: g(44, [20, 26], 'M20 10 V84 C20 102 32 102 40 96', 'M4 42 H38'),
  u: g(58, [28, 92], 'M6 40 V74 C6 108 52 108 52 74 V40', 'M52 40 V100'),
  v: g(56, [28, 84], 'M4 40 L28 100 L52 40'),
  w: g(80, [40, 56], 'M4 40 L22 100 L40 50 L58 100 L76 40'),
  x: g(52, [26, 69], 'M6 40 L46 100', 'M46 40 L6 100'),
  y: g(56, [29, 84], 'M4 40 L30 98', 'M52 40 L16 135'),
  z: g(50, [25, 42], 'M6 40 H44 L6 100 H46'),
};

const SVG_NS = 'http://www.w3.org/2000/svg';
const cache = {};

/** Points along every stroke, `step` units apart: [[{x,y},…],…]. Used by tracing, puzzles, recognition. */
export function sampleStrokes(ch, step) {
  const every = step || 2;
  const key = ch + every;
  if (cache[key]) return cache[key];
  const path = document.createElementNS(SVG_NS, 'path');
  cache[key] = GLYPHS[ch].strokes.map((d) => {
    path.setAttribute('d', d);
    const len = path.getTotalLength();
    const n = Math.max(1, Math.round(len / every));
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const p = path.getPointAtLength((len * i) / n);
      pts.push({ x: p.x, y: p.y });
    }
    return pts;
  });
  return cache[key];
}

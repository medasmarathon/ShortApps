// Recognises a finger-drawn letter by comparing it, as a cloud of points, with our own letterforms
// (the $P idea: stroke order, direction and count do not matter — ideal for toddlers).
import { GLYPHS, sampleStrokes } from './glyphs.js';

const N = 40;

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function resample(strokes) {
  let total = 0;
  strokes.forEach((s) => { for (let i = 1; i < s.length; i++) total += dist(s[i - 1], s[i]); });
  if (total < 1) return null;
  const step = total / (N - 1);
  const out = [];
  let need = 0;
  strokes.forEach((s) => {
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1], b = s[i], d = dist(a, b);
      if (!d) continue;
      let at = need;
      while (at <= d) {
        out.push({ x: a.x + ((b.x - a.x) * at) / d, y: a.y + ((b.y - a.y) * at) / d });
        at += step;
      }
      need = at - d;
    }
  });
  const last = strokes[strokes.length - 1];
  while (out.length < N) out.push(last[last.length - 1]);
  return out.slice(0, N);
}

/** Centre and scale, keeping proportions (so I, l and O stay different). */
function normalise(pts) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, cx = 0, cy = 0;
  pts.forEach((p) => {
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    cx += p.x / pts.length; cy += p.y / pts.length;
  });
  const s = Math.max(x1 - x0, y1 - y0) || 1;
  return pts.map((p) => ({ x: (p.x - cx) / s, y: (p.y - cy) / s }));
}

function cloud(a, b, start) {
  const used = new Array(N).fill(false);
  let sum = 0, i = start;
  do {
    let best = 1e9, k = -1;
    for (let j = 0; j < N; j++) {
      if (used[j]) continue;
      const d = dist(a[i], b[j]);
      if (d < best) { best = d; k = j; }
    }
    used[k] = true;
    sum += best * (1 - ((i - start + N) % N) / N);
    i = (i + 1) % N;
  } while (i !== start);
  return sum;
}

function match(a, b) {
  let best = 1e9;
  for (let s = 0; s < N; s += 6) best = Math.min(best, cloud(a, b, s), cloud(b, a, s));
  return best / (N / 2);
}

let templates = null;
function build() {
  templates = Object.keys(GLYPHS).map((ch) => ({ ch, letter: ch.toUpperCase(), pts: normalise(resample(sampleStrokes(ch, 2))) }));
  // Many people write I as one line, and J with a hat.
  templates.push({ letter: 'I', pts: normalise(resample([[{ x: 0, y: 0 }, { x: 0, y: 100 }]])) });
  const hat = [{ x: 20, y: 0 }, { x: 70, y: 0 }];
  templates.push({ letter: 'J', pts: normalise(resample([hat].concat(sampleStrokes('J', 2)))) });
}

export const inkOf = (s) => s.reduce((sum, p, i) => (i ? sum + dist(s[i - 1], p) : 0), 0);

/** strokes: [[{x,y},…],…] in any units. Returns letters best-first: [{letter, score}], lower is closer. */
export function recognize(strokes, shown) {
  if (!templates) build();
  const real = strokes.filter((s) => s.length > 1);
  const raw = real.length ? resample(real) : null;
  if (!raw) return [];
  const pts = normalise(raw);
  const best = {};
  templates.forEach((t) => {
    if (t.ch === 'l' && shown === 'L') return; // the first line of a big L is not a small l
    const d = match(pts, t.pts);
    if (best[t.letter] === undefined || d < best[t.letter]) best[t.letter] = d;
  });
  return Object.keys(best).map((letter) => ({ letter, score: best[letter] })).sort((a, b) => a.score - b.score);
}

/** What the letter looks like on the way: some of its lines, or its first lines and a piece of the next. */
const parts = {};
function partsOf(ch) {
  if (parts[ch]) return parts[ch];
  const lines = sampleStrokes(ch, 2).filter((s) => inkOf(s) > 5); // not the dot of i and j
  const some = [];
  for (let bits = 1; bits < (1 << lines.length) - 1; bits++) some.push(lines.filter((_, i) => bits & (1 << i)));
  lines.forEach((s, i) => [0.35, 0.5, 0.65].forEach((f) => some.push(lines.slice(0, i).concat([s.slice(0, Math.ceil(s.length * f))]))));
  parts[ch] = { count: lines.length, list: some.map((x) => normalise(resample(x))) };
  return parts[ch];
}

/**
 * Judge a drawing made while the letter `ch` is shown: is it that letter ('yes'), only a part of it so far ('part'),
 * or something else ('no')? A part that already resembles this letter most is also `near`.
 * Finished letters from wobbly hands score below 0.1, scribbles above.
 */
export function judge(strokes, ch, tries) {
  const ranked = recognize(strokes, ch);
  if (!ranked.length) return { is: 'part', ranked };
  const mine = ranked.filter((r) => r.letter === ch.toUpperCase())[0];
  const p = partsOf(ch), pts = normalise(resample(strokes.filter((s) => s.length > 1)));
  const part = p.list.reduce((low, t) => Math.min(low, match(pts, t)), 1e9);
  const place = ranked.indexOf(mine);
  // With all lines there, only a clear difference counts as unfinished; with fewer, doubt means wait.
  const sure = strokes.length >= p.count ? 1.6 : 0.9;
  if (part < 0.1 && part * sure + 0.004 < mine.score) return { is: 'part', near: place === 0 && mine.score < 0.08, ranked };
  const lenient = 1.18 + tries * 0.12; // each try, we meet the child further along
  const close = place === 0 || (place < 4 && mine.score < ranked[0].score * lenient) || (tries > 1 && place < 7);
  return { is: close && mine.score < 0.105 ? 'yes' : 'no', ranked };
}

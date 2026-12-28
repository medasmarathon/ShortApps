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
  templates = Object.keys(GLYPHS).map((ch) => ({ letter: ch.toUpperCase(), pts: normalise(resample(sampleStrokes(ch, 2))) }));
  // Many people write I as one line, and J with a hat.
  templates.push({ letter: 'I', pts: normalise(resample([[{ x: 0, y: 0 }, { x: 0, y: 100 }]])) });
  const hat = [{ x: 20, y: 0 }, { x: 70, y: 0 }];
  templates.push({ letter: 'J', pts: normalise(resample([hat].concat(sampleStrokes('J', 2)))) });
}

/** strokes: [[{x,y},…],…] in any units. Returns letters best-first: [{letter, score}], lower is closer. */
export function recognize(strokes) {
  if (!templates) build();
  const real = strokes.filter((s) => s.length > 1);
  const raw = real.length ? resample(real) : null;
  if (!raw) return [];
  const pts = normalise(raw);
  const best = {};
  templates.forEach((t) => {
    const d = match(pts, t.pts);
    if (best[t.letter] === undefined || d < best[t.letter]) best[t.letter] = d;
  });
  return Object.keys(best).map((letter) => ({ letter, score: best[letter] })).sort((a, b) => a.score - b.score);
}

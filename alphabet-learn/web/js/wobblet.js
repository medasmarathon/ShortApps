// Draws letters as SVG: plain ("block"), or alive with eyes, mouth and feet (a "Wobblet").
import { GLYPHS } from './glyphs.js';

const HUES = [
  { fill: '#ff5148', deep: '#c22d33' }, // tomato
  { fill: '#ff8a1f', deep: '#c95a06' }, // tangerine
  { fill: '#ffc61a', deep: '#d18a00' }, // yolk
  { fill: '#43b649', deep: '#237a35' }, // frog
  { fill: '#1599e0', deep: '#0b64a3' }, // pool
  { fill: '#8a55e8', deep: '#5a2fb0' }, // plum
  { fill: '#ff6cab', deep: '#cc3a7d' }, // bubblegum
];

/** A letter keeps the same colour everywhere so the child can recognise its friend. */
export const hueOf = (ch) => HUES[(ch.toUpperCase().charCodeAt(0) - 65) % HUES.length];

// Where the feet go, for letters whose strokes do not simply rest on a wide base.
const LEGS = {
  A: [4, 76], F: [1, 11], H: [6, 64], K: [6, 60], M: [6, 82], N: [6, 68], P: [1, 11], R: [6, 60],
  T: [31, 41], V: [33, 43], W: [28, 76], X: [6, 64], Y: [31, 41], h: [6, 52], k: [6, 48], m: [6, 82],
  n: [6, 52], r: [1, 11], x: [6, 46], v: [23, 33], w: [22, 58], f: [13, 23], i: [3, 13], l: [3, 13], t: [19, 31],
};

const PAD = 14;
const TOP = -14;

/** Vertical extent. Lowercase shares the capital's box unless `tight`, so sizes stay honest in words. */
function box(ch, tight) {
  const g = GLYPHS[ch];
  const desc = 'gjpqy'.indexOf(ch) >= 0;
  const tall = ch < 'a' || 'bdfhklijt'.indexOf(ch) >= 0;
  const y = tight && !tall ? 22 : TOP;
  const bottom = desc ? 154 : 118;
  return { x: -PAD, y, w: g.w + PAD * 2, h: bottom - y };
}

const paths = (ch, attrs) => GLYPHS[ch].strokes.map((d) => `<path d="${d}" ${attrs}/>`).join('');

/**
 * opts: face  – add eyes and a mouth       feet – add legs (capital letters mostly)
 *       tight – crop short lowercase       color – {fill, deep} override
 *       cls   – extra class on the svg     sleepy – closed eyes
 */
export function letterSVG(ch, opts) {
  const o = opts || {};
  const c = o.color || hueOf(ch);
  const b = box(ch, o.tight);
  const line = 'fill="none" stroke-linecap="round" stroke-linejoin="round"';
  let extra = '';
  let h = b.h;
  if (o.feet && !('gjpqy'.indexOf(ch) >= 0)) {
    const w = GLYPHS[ch].w;
    const [left, right] = LEGS[ch] || [w * 0.28, w * 0.72];
    const leg = (x, dir) => `<g class="wob-leg"><path d="M${x} 104 V120 h${7 * dir}" ${line} stroke="${c.deep}" stroke-width="6"/></g>`;
    extra = leg(left, -1) + leg(right, 1);
    h += 10;
  }
  let face = '';
  if (o.face) {
    const [ex, ey] = GLYPHS[ch].eye;
    const k = ch < 'a' ? 1 : 0.84; // smaller eyes keep the holes of a, e and g visible
    const n = (v) => +(v * k).toFixed(2);
    const eye = (x) => (o.sleepy
      ? `<path d="M${x - n(6)} ${ey} q${n(6)} ${n(7)} ${n(12)} 0" ${line} stroke="#2a1a4a" stroke-width="3.4"/>`
      : `<g class="wob-eye"><circle cx="${x}" cy="${ey}" r="${n(9.5)}" fill="#fff"/><g class="wob-pupil"><circle cx="${x}" cy="${ey + 1}" r="${n(5.4)}" fill="#2a1a4a"/><circle cx="${x + 1.8}" cy="${ey - 1.2}" r="${n(1.8)}" fill="#fff"/></g></g>`);
    face = `<g class="wob-face">${eye(ex - n(9.5))}${eye(ex + n(9.5))}<path class="wob-mouth" d="M${ex - n(5)} ${ey + n(13)} q${n(5)} ${n(7)} ${n(10)} 0" ${line} stroke="#2a1a4a" stroke-width="${n(3.2)}"/></g>`;
  }
  return `<svg class="wob ${o.cls || ''}" viewBox="${b.x} ${b.y} ${b.w} ${h}" style="--ar:${b.w / h}" aria-hidden="true">`
    + `${extra}<g transform="translate(0 4)">${paths(ch, `${line} stroke="${c.deep}" stroke-width="21"`)}</g>`
    + `<g class="wob-body">${paths(ch, `${line} stroke="${c.fill}" stroke-width="19"`)}</g>`
    + `${face}</svg>`;
}

/** A whole word set in the same letterforms. Each letter gets data-i / data-ch so games can address it. */
export function wordHTML(word, opts) {
  const o = opts || {};
  const spans = word.split('').map((ch, i) => {
    const color = o.color ? o.color(ch, i) : undefined;
    return `<span class="wl" data-i="${i}" data-ch="${ch}" style="--w:${(GLYPHS[ch].w + PAD * 2) / 100}">${letterSVG(ch, { color, face: o.face && o.face(ch, i) })}</span>`;
  });
  return `<span class="word" role="img" aria-label="${word}">${spans.join('')}</span>`;
}

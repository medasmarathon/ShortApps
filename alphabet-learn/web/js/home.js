// The home meadow: sixteen places to visit, each an object you can recognise without reading.
import { GLYPHS } from './glyphs.js';
import { hueOf, letterSVG } from './wobblet.js';
import { LETTERS } from './words.js';
import { petalCount } from './store.js';

/** A small letter for use inside a drawing. (x, y) is the top-left of its cap box, h its cap height. */
export function mini(ch, x, y, h, opts) {
  const o = opts || {};
  const c = o.color || hueOf(ch);
  const s = h / 100;
  const line = 'fill="none" stroke-linecap="round" stroke-linejoin="round"';
  const [ex, ey] = GLYPHS[ch].eye;
  const face = o.face ? [-8, 8].map((d) => `<circle cx="${ex + d}" cy="${ey}" r="8" fill="#fff"/><circle cx="${ex + d}" cy="${ey + 1}" r="4.4" fill="#2a1a4a"/>`).join('') : '';
  return `<g transform="translate(${x} ${y}) rotate(${o.rot || 0}) scale(${s})">${GLYPHS[ch].strokes.map((d) => `<path d="${d}" ${line} stroke="${c.fill}" stroke-width="${o.weight || 20}"/>`).join('')}${face}</g>`;
}

const white = { fill: '#fff', deep: '#ddd' };
const art = (body) => `<svg viewBox="0 0 120 120" aria-hidden="true">${body}</svg>`;

export const ladybug = '<g><g stroke="#2a1a4a" stroke-width="3" stroke-linecap="round"><path d="M-9 -12 L-13 -18 M0 -13 V-20 M9 -12 L13 -18 M-9 12 L-13 18 M0 13 V20 M9 12 L13 18"/></g><circle cx="13" r="9" fill="#2a1a4a"/><path d="M19 -5 q6 -3 8 -8 M19 5 q6 3 8 8" fill="none" stroke="#2a1a4a" stroke-width="2.6" stroke-linecap="round"/><circle cx="16" cy="-4" r="3" fill="#fff"/><circle cx="16" cy="4" r="3" fill="#fff"/><ellipse rx="17" ry="14.5" cx="-3" fill="#ff5148"/><path d="M-20 0 H14" stroke="#2a1a4a" stroke-width="2.6"/><g fill="#2a1a4a"><circle cx="-9" cy="-7" r="3.2"/><circle cx="3" cy="-7" r="3.2"/><circle cx="-9" cy="7" r="3.2"/><circle cx="3" cy="7" r="3.2"/></g></g>';

export const engine = (body, trim) => `<path d="M14 34 H52 V84 H14Z" fill="${body}"/><rect x="21" y="42" width="22" height="20" rx="4" fill="#d8f3ff"/><path d="M8 26 H58 V36 H8Z" fill="${trim}"/><rect x="50" y="52" width="50" height="32" rx="12" fill="${body}"/><path d="M80 52 L77 32 H95 L92 52Z" fill="${trim}"/><path d="M98 84 L112 96 H84Z" fill="${trim}"/><rect x="10" y="82" width="92" height="9" rx="4" fill="#2a1a4a"/><circle cx="28" cy="94" r="13" fill="#2a1a4a"/><circle cx="28" cy="94" r="5" fill="#ffe27a"/><circle cx="60" cy="97" r="10" fill="#2a1a4a"/><circle cx="60" cy="97" r="4" fill="#ffe27a"/><circle cx="84" cy="97" r="10" fill="#2a1a4a"/><circle cx="84" cy="97" r="4" fill="#ffe27a"/><circle cx="78" cy="66" r="4.4" fill="#2a1a4a"/><circle cx="92" cy="66" r="4.4" fill="#2a1a4a"/><path d="M80 74 q5 5 10 0" fill="none" stroke="#2a1a4a" stroke-width="3" stroke-linecap="round"/>`;

export const monster = (open) => `<g><path d="M30 26 L20 6 L44 20Z M90 26 L100 6 L76 20Z" fill="#ffc61a"/><path d="M12 112 V56 C12 6 108 6 108 56 V112 q-8 8 -16 0 t-16 0 t-16 0 t-16 0 t-16 0 t-16 0Z" fill="#8a55e8"/><circle cx="42" cy="38" r="13" fill="#fff"/><circle cx="78" cy="38" r="13" fill="#fff"/><g class="wob-pupil"><circle cx="42" cy="40" r="6.5" fill="#2a1a4a"/><circle cx="78" cy="40" r="6.5" fill="#2a1a4a"/></g><g class="mouth">${open ? '<ellipse cx="60" cy="72" rx="30" ry="17" fill="#3d1a4f"/><path d="M40 82 q20 -14 40 0 q-20 12 -40 0" fill="#ff6cab"/><path d="M38 60 l6 9 6 -11Z M82 60 l-6 9 -6 -11Z" fill="#fff"/>' : ''}</g></g>`;

const PLACES = {
  meet: ['Meet the letters', art(`<path d="M12 56 L60 14 L108 56Z" fill="#ff5148"/><rect x="22" y="54" width="76" height="56" fill="#fff3d6"/><path d="M42 110 V78 a18 18 0 0 1 36 0 V110Z" fill="#2a1a4a"/>${mini('A', 46, 74, 34, { face: true })}<rect x="80" y="18" width="12" height="22" fill="#c22d33"/>`)],
  trace: ['Ladybug road', art(`<path d="M22 104 V22 H58 a22 22 0 0 1 0 44 H24 M58 66 L92 104" fill="none" stroke="#c98d4e" stroke-width="25" stroke-linecap="round" stroke-linejoin="round"/><path d="M22 104 V22 H58 a22 22 0 0 1 0 44 H24 M58 66 L92 104" fill="none" stroke="#fff" stroke-width="3.5" stroke-dasharray="7 8" stroke-linecap="round" stroke-linejoin="round"/><g transform="translate(78 44) rotate(80) scale(1.15)">${ladybug}</g>`)],
  sketch: ['Magic drawing', art(`<circle cx="60" cy="60" r="52" fill="#251f5c"/><path d="M28 76 C32 26 58 26 58 58 S84 96 92 52" fill="none" stroke="#ff6cab" stroke-width="9" stroke-linecap="round"/><path d="M28 87 C36 38 50 40 50 64 S84 112 98 62" fill="none" stroke="#ffc61a" stroke-width="7" stroke-linecap="round"/><g transform="translate(92 48) rotate(38)"><path d="M0 0 L-9 -17 H9Z" fill="#ffe7c2"/><path d="M0 0 L-4 -8 H4Z" fill="#ff6cab"/><rect x="-9" y="-52" width="18" height="36" fill="#43b649"/><rect x="-9" y="-60" width="18" height="10" rx="4" fill="#237a35"/></g>`)],
  pop: ['Bubble pop', art([['B', 40, 44, 32, 30, 27, 33], ['C', 88, 74, 26, 78, 61, 26], ['E', 38, 98, 18, 32, 90, 17]].map(([ch, x, y, r, lx, ly, h]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#dff7ff" fill-opacity=".82" stroke="#fff" stroke-width="3"/>${mini(ch, lx, ly, h)}<path d="M${x - r * 0.62} ${y - r * 0.3} a${r * 0.7} ${r * 0.7} 0 0 1 ${r * 0.4} ${-r * 0.42}" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`).join(''))],
  tree: ['Shake the tree', art(`<path d="M50 112 L54 66 H68 L72 112Z" fill="#9a5b2c"/><path d="M60 6 a27 27 0 0 1 30 19 a24 24 0 0 1 8 44 a24 24 0 0 1 -38 9 a24 24 0 0 1 -38 -9 a24 24 0 0 1 8 -44 a27 27 0 0 1 30 -19Z" fill="#2f9e44"/>${[['A', 34, 28], ['D', 66, 22], ['F', 50, 52], ['G', 80, 50]].map(([c, x, y]) => `<circle cx="${x + 4}" cy="${y + 7}" r="13" fill="#ff5148"/>${mini(c, x - 1.5, y + 1, 12, { color: white, weight: 22 })}`).join('')}`)],
  fog: ['Foggy window', art(`<rect x="12" y="12" width="96" height="96" rx="8" fill="#fff"/><rect x="20" y="20" width="80" height="80" fill="#bfe3f5"/><path d="M28 74 C40 24 60 90 70 44 S92 52 92 40" fill="none" stroke="#1599e0" stroke-width="22" stroke-linecap="round"/><g transform="translate(43 38) scale(.36)"><circle cx="0" cy="34" r="17" fill="#fff"/><circle cx="40" cy="34" r="17" fill="#fff"/><circle cx="3" cy="36" r="9" fill="#2a1a4a"/><circle cx="43" cy="36" r="9" fill="#2a1a4a"/></g><path d="M8 104 H112 V114 H8Z" fill="#ffe27a"/>`)],
  match: ['Mama and baby', art(`<ellipse cx="60" cy="102" rx="52" ry="14" fill="#c98d4e"/><path d="M8 98 q52 26 104 0" fill="none" stroke="#9a5b2c" stroke-width="6" stroke-linecap="round"/>${mini('G', 14, 18, 74, { face: true })}${mini('g', 76, 42, 48, { face: true })}`)],
  build: ['Letter builder', art(`<path d="M36 104 L60 26 L84 104 M45 76 H75" fill="none" stroke="#fff" stroke-width="22" stroke-linecap="round" stroke-dasharray="1 30" opacity="0"/><g fill="none" stroke-linecap="round"><path d="M22 104 L46 26" stroke="#1599e0" stroke-width="20"/><path d="M98 104 L74 26" stroke="#ff8a1f" stroke-width="20"/><path d="M46 88 H74" stroke="#ffc61a" stroke-width="18"/></g><path d="M60 8 V20 M48 12 l5 9 M72 12 l-5 9" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`)],
  feed: ['Feed the monster', art(monster(true))],
  hunt: ['Letter detective', art(`<path d="M80 80 L106 106" stroke="#9a5b2c" stroke-width="16" stroke-linecap="round"/><circle cx="52" cy="52" r="42" fill="#fff"/><circle cx="52" cy="52" r="42" fill="#dff7ff" stroke="#ffc61a" stroke-width="10"/>${mini('a', 35, -2, 78, { face: true })}`)],
  train: ['ABC train', art(engine('#ff8a1f', '#c22d33'))],
  maze: ['Letter maze', art(`<rect x="8" y="10" width="104" height="102" rx="20" fill="#2f8a3a"/><path d="M26 96 V30 H58 V62 H94 V30 M58 62 V94 H94" fill="none" stroke="#ffe9b8" stroke-width="19" stroke-linecap="round" stroke-linejoin="round"/>${mini('a', 17, 66, 30, { face: true })}${mini('A', 82, 18, 30, { face: true })}`)],
  sling: ['Slingshot', art(`<path d="M44 114 V84 M20 46 Q22 82 44 84 Q66 82 68 46" fill="none" stroke="#6b3f1d" stroke-width="13" stroke-linecap="round"/><path d="M20 48 L32 76 L68 48" fill="none" stroke="#ff5148" stroke-width="6" stroke-linejoin="round"/><circle cx="33" cy="74" r="14" fill="#fff"/>${mini('B', 27, 65, 18)}<path d="M50 56 L58 44 M64 36 L72 28" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M94 54 V74" stroke="#fff" stroke-width="3"/><ellipse cx="94" cy="30" rx="20" ry="24" fill="#8a55e8"/>${mini('B', 86, 17, 26, { color: white })}`)],
  pipes: ['Water the flowers', art(`<g fill="none" stroke-linejoin="round"><path d="M10 28 H60 V66" stroke="#5c6b86" stroke-width="26"/><path d="M10 28 H60 V66" stroke="#3db8f5" stroke-width="15"/></g><path d="M44 62 H76 V74 H44Z" fill="#5c6b86"/><circle cx="60" cy="84" r="5" fill="#3db8f5"/><g transform="translate(60 0)">${[0, 72, 144, 216, 288].map((a) => `<ellipse transform="rotate(${a} 32 66)" cx="32" cy="52" rx="9" ry="13" fill="#ff6cab"/>`).join('')}<circle cx="32" cy="66" r="9" fill="#ffd84a"/><path d="M32 78 V94" stroke="#2f8a3a" stroke-width="6"/></g><path d="M44 92 H112 L104 116 H52Z" fill="#d9622b"/>`)],
  potion: ['Magic potion', art(`<path d="M34 104 L28 115 M86 104 L92 115" stroke="#17102e" stroke-width="9" stroke-linecap="round"/><path d="M14 54 C4 84 22 110 60 110 S116 84 106 54Z" fill="#2a1a4a"/><ellipse cx="60" cy="54" rx="51" ry="16" fill="#4a3680"/><ellipse cx="60" cy="54" rx="42" ry="11" fill="#43b649"/><circle cx="38" cy="36" r="8" fill="#8fe388"/><circle cx="50" cy="16" r="5" fill="#8fe388"/><path d="M74 54 L98 8" stroke="#c98d4e" stroke-width="9" stroke-linecap="round"/>${mini('C', 46, 68, 30, { color: white })}`)],
  sing: ['Sing the ABC', art(`${['#ff5148', '#ff8a1f', '#ffc61a', '#43b649', '#1599e0', '#8a55e8'].map((c, i) => `<rect x="${8 + i * 18}" y="${22 + i * 5}" width="15" height="${84 - i * 10}" rx="5" fill="${c}"/><circle cx="${15.5 + i * 18}" cy="${31 + i * 5}" r="2.6" fill="#fff"/>`).join('')}<path d="M66 34 L100 4" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cx="64" cy="37" r="10" fill="#ff6cab"/>`)],
};

export function homeHTML() {
  const bloomed = LETTERS.filter((L) => petalCount(L) >= 3).slice(-9);
  return `<div class="home">
    <header>
      <div class="title" role="img" aria-label="Wobblets A B C">${['A', 'B', 'C'].map((c) => letterSVG(c, { face: true, feet: true })).join('')}</div>
      <button class="big-play" data-go="mix" aria-label="Surprise adventure"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M36 24 L78 50 L36 76Z" fill="#fff" stroke="#fff" stroke-width="10" stroke-linejoin="round"/></svg></button>
    </header>
    <nav>${Object.keys(PLACES).map((id) => `<button class="place" data-go="${id}" aria-label="${PLACES[id][0]}">${PLACES[id][1]}</button>`).join('')}</nav>
    <div class="garden">${bloomed.map((L) => letterSVG(L, { face: true, feet: true })).join('')}</div>
    <button id="grownups" aria-label="Grown-ups: press and hold"><svg viewBox="0 0 48 48" aria-hidden="true"><circle class="ring" cx="24" cy="24" r="21"/><g fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"><path d="M12 17 H36 M12 31 H36"/></g><circle cx="19" cy="17" r="5" fill="#fff"/><circle cx="30" cy="31" r="5" fill="#fff"/></svg></button>
  </div>`;
}

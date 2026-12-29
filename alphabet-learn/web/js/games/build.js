// A letter puzzle: drag the pieces (its real strokes) onto the plan.
import { GLYPHS, sampleStrokes } from '../glyphs.js';
import { letterSVG } from '../wobblet.js';
import { el, near, play, rand, shuffle, burst } from '../ui.js';
import { sfx } from '../audio.js';
import { say, nameOf, buzz } from '../voice.js';

const COLORS = [['#ff5148', '#c22d33'], ['#ffc61a', '#d18a00'], ['#43b649', '#237a35'], ['#ff8a1f', '#c95a06']];

/** One-stroke letters (C, S, O…) are sawn into three so there is always something to build. */
function piecesOf(ch) {
  const samples = sampleStrokes(ch, 2);
  let lists = samples;
  if (samples.length === 1) {
    const p = samples[0], n = p.length - 1;
    lists = [0, 1, 2].map((i) => p.slice(Math.round((n * i) / 3), Math.round((n * (i + 1)) / 3) + 1));
  }
  return lists.map((pts) => {
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const box = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    return { d: `M${pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L')}`, box };
  });
}

export default {
  tune: 'joy',
  play(stage, ctx) {
    const { W, H, u, top, wide } = stage;
    const ch = ctx.ch, G = GLYPHS[ch];
    const pieces = piecesOf(ch);
    const desc = 'gjpqy'.indexOf(ch) >= 0;
    const tall = desc ? 136 : 100;
    const areaW = wide ? W * 0.46 : W * 0.86, areaH = wide ? H - top - u * 6 : (H - top) * 0.62;
    const k = Math.min(areaW / (G.w + 34), areaH / (tall + 34));
    const ox = (wide ? W * 0.33 : W * 0.5) - (G.w * k) / 2;
    const oy = top + (areaH - tall * k) / 2 + u;
    const line = 'fill="none" stroke-linecap="round" stroke-linejoin="round"';
    const plan = el(`<svg class="plan" style="left:${ox - 20 * k}px;top:${oy - 20 * k}px;width:${(G.w + 40) * k}px;height:${(tall + 40) * k}px" viewBox="-20 -20 ${G.w + 40} ${tall + 40}">
      ${G.strokes.map((d) => `<path d="${d}" ${line} stroke="#fff" stroke-width="27"/>`).join('')}${G.strokes.map((d) => `<path d="${d}" ${line} stroke="#1d4f9e" stroke-width="22"/>`).join('')}</svg>`, stage.root);

    let placed = 0;
    const order = shuffle(pieces.map((_, i) => i));
    const nodes = pieces.map((p, i) => {
      const w = p.box.x1 - p.box.x0 + 26, h = p.box.y1 - p.box.y0 + 26;
      const cx = (p.box.x0 + p.box.x1) / 2, cy = (p.box.y0 + p.box.y1) / 2;
      const [fill, deep] = COLORS[i % COLORS.length];
      const slot = order[i];
      // Waiting spots: along the bottom in portrait, down the right side in landscape.
      const sx = wide ? W * (0.68 + (slot % 2) * 0.17) : (W * (slot + 0.5)) / pieces.length;
      const rows = Math.ceil(pieces.length / 2);
      const sy = wide ? top + (H - top) * ((Math.floor(slot / 2) + 0.5) / rows) : top + (H - top) * 0.82;
      // Waiting pieces shrink to fit their spot and grow to full size when picked up.
      const cellW = wide ? W * 0.155 : (W / pieces.length) * 0.86, cellH = wide ? ((H - top) / rows) * 0.86 : (H - top) * 0.3;
      const rest = Math.min(1, cellW / (w * k), cellH / (h * k));
      const node = stage.thing(`<svg viewBox="${p.box.x0 - 13} ${p.box.y0 - 13} ${w} ${h}"><path d="${p.d}" ${line} stroke="${deep}" stroke-width="22" transform="translate(0 2.4)"/><path d="${p.d}" ${line} stroke="${fill}" stroke-width="20"/></svg>`,
        { x: sx, y: sy, size: w * k, h: h * k, cls: 'piece' });
      node.goal = { x: ox + cx * k, y: oy + cy * k };
      node.home = { x: sx, y: sy };
      // Twin pieces (the two posts of H, say) may be swapped: any free goal of the same shape will do.
      node.sig = `${Math.round(w / 6)}x${Math.round(h / 6)}:${p.d.length > 60 ? i : Math.sign(p.box.x1 - p.box.x0)}`;
      node.spot = i;
      const settle = () => { node.inner.style.transform = `scale(${rest}) rotate(${rand(-7, 7)}deg)`; };
      settle();
      stage.drag(node, {
        start() { sfx('tap'); node.inner.style.transform = ''; },
        drop() {
          const mate = nodes.filter((n) => !n.locked && n.sig === node.sig && samePath(n, node) && near(node, n.goal, Math.max(u * 11, 15 * k)))
            .sort((a, b) => Math.hypot(a.goal.x - node.x, a.goal.y - node.y) - Math.hypot(b.goal.x - node.x, b.goal.y - node.y))[0];
          if (mate) { const t = mate.goal; mate.goal = node.goal; node.goal = t; snap(node); return; }
          if (near(node, node.goal, Math.max(u * 11, 15 * k))) { snap(node); return; }
          settle();
          stage.move(node, node.home.x, node.home.y, 400);
        },
      });
      return node;
    });
    const straight = (n) => pieces[n.spot].box;
    const samePath = (a, b) => {
      const p = straight(a), q = straight(b);
      const post = (r) => r.x1 - r.x0 < 1 || r.y1 - r.y0 < 1; // only plain straight posts and bars
      return a === b || (post(p) && post(q));
    };

    function snap(node) {
      node.locked = true;
      placed += 1;
      stage.move(node, node.goal.x, node.goal.y, 180);
      sfx('snap'); sfx('ding', placed * 2); buzz();
      burst(node.goal.x, node.goal.y, 10);
      if (placed < nodes.length) { say(placed === nodes.length - 1 ? 'One more piece!' : 'Click!'); return; }
      stage.later(350, () => {
        nodes.forEach((n) => { n.style.opacity = 0; });
        plan.style.opacity = 0;
        const alive = el(`<div class="alive pop-in" style="left:${ox - 14 * k}px;top:${oy - 14 * k}px;width:${(G.w + 28) * k}px">${letterSVG(ch, { face: true })}</div>`, stage.root);
        play(alive.firstElementChild, 'jump');
        ctx.win(`You built ${nameOf(ctx.L)}!`);
      });
    }

    ctx.ask(`Uh oh! The letter ${nameOf(ctx.L)} fell apart. Put it back together!`, letterSVG(ch, { face: true }));
    return {
      hint() {
        const n = nodes.filter((x) => !x.locked)[0];
        if (!n) return;
        sfx('tap');
        const ghost = stage.thing(n.inner.innerHTML, { x: n.x, y: n.y, size: n.offsetWidth, h: n.offsetHeight, cls: 'piece ghosted' });
        stage.later(60, () => stage.move(ghost, n.goal.x, n.goal.y, 1100));
        stage.later(1500, () => ghost.remove());
      },
    };
  },
};

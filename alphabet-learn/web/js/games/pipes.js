// Turn the pipes until the water runs from the tap to the flower with the letter.
import { letterSVG } from '../wobblet.js';
import { decoys, pick, play, shuffle, burst } from '../ui.js';
import { openLetters, petalsOf } from '../store.js';
import { sfx } from '../audio.js';
import { say, nameOf, buzz } from '../voice.js';

// Sides: 0 up, 1 right, 2 down, 3 left. A straight pipe joins 0 and 2, a bend 0 and 1; each tap turns it by one.
const PIPE = { straight: 'M50 -2 V102', bend: 'M50 -2 V26 Q50 50 74 50 H102' };
const TAP = '<svg viewBox="0 0 100 100"><path d="M8 34 H52 a24 24 0 0 1 24 24 V84 H50 V62 H8Z" fill="#ff8a1f"/><path d="M34 36 V16 M16 14 H52" stroke="#c22d33" stroke-width="11" stroke-linecap="round"/><path d="M46 82 H80 V96 H46Z" fill="#d96b0a"/></svg>';
const SIDE_TAP = '<svg viewBox="0 0 100 100"><path d="M4 30 H78 V70 H4Z" fill="#ff8a1f"/><path d="M40 32 V12 M20 10 H60" stroke="#c22d33" stroke-width="11" stroke-linecap="round"/><path d="M76 24 H98 V76 H76Z" fill="#d96b0a"/></svg>';
const flower = (petal) => `<svg class="blossom" viewBox="0 0 100 100"><path d="M50 98 V50" stroke="#2f8a3a" stroke-width="8"/><path d="M50 84 q-26 2 -28 -18 q24 -2 28 18 q4 -20 28 -18 q-2 20 -28 18" fill="#43b649"/><g class="head">${[0, 60, 120, 180, 240, 300].map((a) => `<ellipse transform="rotate(${a} 50 36)" cx="50" cy="17" rx="11" ry="17" fill="${petal}"/>`).join('')}<circle cx="50" cy="36" r="13" fill="#ffd84a"/></g></svg>`;

export default {
  tune: 'row',
  play(stage, ctx) {
    const { W, H, u, top, wide } = stage;
    const L = ctx.L, N = nameOf(L), small = ctx.ch !== L;
    const again = !!petalsOf(L).pipes;
    // Water runs down on a tall screen and to the right on a wide one, always towards three flowers.
    const long = wide ? (again ? 5 : 4) : (again ? 4 : 3);
    const cols = wide ? long : 3, rows = wide ? 3 : long;
    const cell = wide ? Math.min((H - top - u * 4) / 3, (W * 0.94) / (cols + 2)) : Math.min((W * 0.9) / 3, (H - top - u * 4) / (rows + 1.9));
    const x0 = wide ? (W - cell * (cols + 2)) / 2 + cell * 0.9 : (W - cell * 3) / 2;
    const y0 = wide ? top + (H - top - cell * 3) / 2 : top + (H - top - cell * (rows + 1.9)) / 2 + cell * 0.75;
    const into = wide ? 3 : 0, out = wide ? 1 : 2; // sides where water enters the first pipe and leaves the last
    const beside = (c, side) => {
      const x = (c % cols) + [0, 1, 0, -1][side], y = Math.floor(c / cols) + [-1, 0, 1, 0][side];
      return x < 0 || y < 0 || x >= cols || y >= rows ? -1 : y * cols + x;
    };
    const lane = (i, last) => (wide ? i * cols + (last ? cols - 1 : 0) : (last ? (rows - 1) * cols : 0) + i);

    const names = shuffle([L].concat(decoys(L, 2, openLetters())));
    const mine = names.indexOf(L), first = Math.floor(Math.random() * 3);

    /** One way from tap to flower with at least one bend: [{c, sides}], found by wandering about at random. */
    function wander(c, from, seen) {
      const sides = shuffle([0, 1, 2, 3].filter((s) => s !== from));
      for (let i = 0; i < sides.length; i++) {
        const s = sides[i];
        if (c === lane(mine, true) && s === out) { if (seen.length > long) return [{ c, sides: [from, s] }]; continue; }
        const n = beside(c, s);
        if (n < 0 || seen.indexOf(n) >= 0) continue;
        const rest = wander(n, (s + 2) % 4, seen.concat(n));
        if (rest) return [{ c, sides: [from, s] }].concat(rest);
      }
      return null;
    }
    let way = null;
    for (let i = 0; i < 60; i++) {
      way = wander(lane(first), into, [lane(first)]);
      if (way && way.length <= long + (again ? 4 : 2)) break;
    }

    const same = (a, b) => a.indexOf(b[0]) >= 0 && a.indexOf(b[1]) >= 0;
    const tiles = Array.from({ length: cols * rows }, (_, c) => {
      const step = way.filter((w) => w.c === c)[0];
      const kind = step ? (Math.abs(step.sides[0] - step.sides[1]) === 2 ? 'straight' : 'bend') : pick(['straight', 'bend', 'bend']);
      const t = stage.thing(`<div class="pipe"><svg viewBox="0 0 100 100"><path d="${PIPE[kind]}" stroke="#5c6b86" stroke-width="42"/><path class="water" d="${PIPE[kind]}" stroke-width="28"/></svg></div>`,
        { x: x0 + ((c % cols) + 0.5) * cell, y: y0 + (Math.floor(c / cols) + 0.5) * cell, size: cell * 0.98 });
      t.turned = Math.floor(Math.random() * 4);
      t.sides = () => (kind === 'bend' ? [t.turned % 4, (t.turned + 1) % 4] : [t.turned % 4, (t.turned + 2) % 4]);
      t.goal = step ? step.sides : null;
      /** Taps still needed to match the way we have in mind. */
      t.need = () => { for (let k = 0; t.goal && k < 4; k++) { const s = t.sides().map((x) => (x + k) % 4); if (same(s, t.goal)) return k; } return 0; };
      t.art = t.querySelector('svg');
      return t;
    });
    const onWay = way.map((w) => tiles[w.c]);
    // The first time some pipes already fit. There is always something left to do.
    onWay.forEach((t, i) => { if (!again && i % 2) t.turned += t.need(); });
    if (onWay.every((t) => !t.need())) onWay[0].turned += 1;
    if (onWay.filter((t) => t.need()).length < 2) onWay[onWay.length - 1].turned += onWay[onWay.length - 1].need() ? 0 : 1;
    const show = (t) => { t.art.style.transform = `rotate(${t.turned * 90}deg)`; };
    tiles.forEach(show);

    const edge = (i, last, off) => (wide ? { x: x0 + (last ? cols * cell + off : -off), y: y0 + (i + 0.5) * cell } : { x: x0 + (i + 0.5) * cell, y: y0 + (last ? rows * cell + off : -off) });
    const spout = edge(first, false, cell * 0.4);
    stage.thing(wide ? SIDE_TAP : TAP, { x: spout.x - (wide ? 0 : cell * 0.1), y: spout.y, size: cell * 0.8, cls: 'still' });
    const pots = names.map((x, i) => {
      const p = edge(i, true, cell * (wide ? 0.55 : 0.56));
      const node = stage.thing(`<div class="pot">${flower(['#ff6cab', '#8a55e8', '#ff8a1f'][i])}<div class="clay">${letterSVG(small ? x.toLowerCase() : x, { tight: true, color: { fill: '#fff', deep: '#8c3b1c' } })}</div></div>`, { x: p.x, y: p.y, size: cell * 1.02 });
      node.L = x;
      stage.tap(node, () => { say(`${nameOf(x)}!`); play(node.inner, 'jump'); });
      return node;
    });

    let over = false, wetNow = 0;
    /** Lets the water run as far as the pipes are joined. Returns the flower it reaches. */
    function run() {
      let c = lane(first), from = into, reached = null;
      const wet = [];
      while (c >= 0) {
        const s = tiles[c].sides(), i = s.indexOf(from);
        if (i < 0) break;
        wet.push(tiles[c]);
        const to = s[1 - i], n = beside(c, to);
        if (n < 0) { if (to === out) reached = pots[wide ? Math.floor(c / cols) : c % cols]; break; }
        c = n; from = (to + 2) % 4;
      }
      tiles.forEach((t) => t.classList.toggle('wet', wet.indexOf(t) >= 0));
      if (wet.length > wetNow) sfx('splash');
      wetNow = wet.length;
      return { reached, wet };
    }

    tiles.forEach((t) => stage.tap(t, () => {
      if (over) return;
      t.turned += 1;
      show(t);
      sfx('tap'); buzz(6);
      const { reached, wet } = run();
      if (!reached) return;
      if (reached.L !== L) {
        sfx('nope');
        play(reached.inner, 'shake');
        say(`That's ${nameOf(reached.L)}. Send the water to ${N}!`);
        return;
      }
      over = true;
      buzz(25);
      wet.forEach((w, i) => stage.later(150 + i * 90, () => { sfx('ding', i); play(w.inner, 'squash'); }));
      stage.later(250 + wet.length * 90, () => {
        reached.classList.add('open');
        sfx('sparkle');
        burst(reached.x, reached.y - cell * 0.3, 20);
        stage.later(700, () => ctx.win(`You watered ${N}!`));
      });
    }));
    // Never start with the water already there by luck.
    for (let i = 0; i < 4 && run().reached; i++) { tiles[lane(first)].turned += 1; show(tiles[lane(first)]); }

    ctx.ask(`${N} is thirsty! Turn the pipes to bring the water to ${N}!`, letterSVG(ctx.ch, { face: true }));
    return {
      hint() {
        const t = onWay.filter((x) => x.need())[0];
        if (t && !over) play(t.inner, 'nudge');
        play(pots[mine].inner, 'nudge');
      },
    };
  },
};

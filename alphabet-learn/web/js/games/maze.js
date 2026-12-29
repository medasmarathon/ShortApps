// Lead the baby letter through the garden maze to its own mama. Old friends must fetch a key first.
import { letterSVG } from '../wobblet.js';
import { decoys, el, play, shuffle, burst } from '../ui.js';
import { openLetters, petalsOf } from '../store.js';
import { sfx } from '../audio.js';
import { say, nameOf, buzz } from '../voice.js';

const KEY = '<svg viewBox="0 0 60 60"><g fill="none" stroke="#c98a00" stroke-width="13" stroke-linecap="round"><circle cx="20" cy="30" r="11"/><path d="M31 30 H52 M44 30 V40"/></g><g fill="none" stroke="#ffd84a" stroke-width="7" stroke-linecap="round"><circle cx="20" cy="30" r="11"/><path d="M31 30 H52 M44 30 V40"/></g></svg>';
const GATE = '<svg viewBox="0 0 100 100"><path d="M8 96 V38 a42 34 0 0 1 84 0 V96" fill="none" stroke="#6b3f1d" stroke-width="10" stroke-linecap="round"/><path d="M28 94 V20 M50 94 V10 M72 94 V20 M10 62 H90" stroke="#9a5b2c" stroke-width="8" stroke-linecap="round"/><circle cx="50" cy="62" r="13" fill="#ffc61a"/><path d="M50 58 V67" stroke="#2a1a4a" stroke-width="6" stroke-linecap="round"/></svg>';

/** A maze with exactly one way between any two cells: for every cell, the cells it is joined to. */
function dig(cols, rows, start) {
  const open = Array.from({ length: cols * rows }, () => []);
  const seen = new Set([start]), trail = [start];
  while (trail.length) {
    const c = trail[trail.length - 1], x = c % cols;
    const next = shuffle([x > 0 ? c - 1 : -1, x < cols - 1 ? c + 1 : -1, c - cols, c + cols])
      .filter((n) => n >= 0 && n < open.length && !seen.has(n))[0];
    if (next === undefined) { trail.pop(); continue; }
    open[c].push(next); open[next].push(c);
    seen.add(next); trail.push(next);
  }
  return open;
}

/** The cells to walk through from a to b, without a itself. */
function route(open, a, b) {
  const from = { [a]: a }, todo = [a];
  while (todo.length && from[b] === undefined) {
    const c = todo.shift();
    open[c].forEach((n) => { if (from[n] === undefined) { from[n] = c; todo.push(n); } });
  }
  const way = [];
  for (let c = b; c !== a; c = from[c]) way.unshift(c);
  return way;
}

export default {
  tune: 'jacques',
  play(stage, ctx) {
    const { W, H, u, top, wide } = stage;
    const L = ctx.L, N = nameOf(L);
    const locked = !!petalsOf(L).maze; // been here before: bigger, and with a key
    const cols = wide ? (locked ? 7 : 6) : (locked ? 5 : 4), rows = wide ? (locked ? 4 : 3) : (locked ? 6 : 5);
    const cell = Math.min((W - u * 4) / cols, (H - top - u * 5) / rows);
    const x0 = (W - cell * cols) / 2, y0 = top + (H - top - cell * rows) / 2;
    const X = (c) => x0 + ((c % cols) + 0.5) * cell, Y = (c) => y0 + (Math.floor(c / cols) + 0.5) * cell;

    // Everybody waits at the end of a path, so nobody stands in the way.
    const start = (rows - 1) * cols, people = locked ? 4 : 3;
    let open, ends = [];
    for (let i = 0; i < 400 && ends.length < people; i++) {
      open = dig(cols, rows, start);
      ends = open.map((_, c) => c).filter((c) => c !== start && open[c].length === 1);
    }
    const far = (c) => route(open, start, c).length;
    ends.sort((a, b) => far(b) - far(a));
    const goal = ends[0], rest = shuffle(ends.slice(1));
    const keyAt = locked ? rest.pop() : -1;
    const homes = { [goal]: L };
    decoys(L, 2, openLetters()).forEach((x, i) => { homes[rest[i]] = x; });

    let lanes = '';
    open.forEach((list, c) => list.forEach((n) => { if (n > c) lanes += `M${X(c)} ${Y(c)} L${X(n)} ${Y(n)} `; }));
    const lane = (color, w) => `<path d="${lanes}" fill="none" stroke="${color}" stroke-width="${cell * w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const pad = u * 1.4;
    const garden = el(`<svg class="maze" viewBox="0 0 ${W} ${H}"><rect x="${x0 - pad}" y="${y0 - pad}" width="${cell * cols + pad * 2}" height="${cell * rows + pad * 2}" rx="${u * 6}" fill="#2f8a3a"/>
      <g transform="translate(0 ${-cell * 0.035})">${lane('#1f6b2b', 0.8)}</g>${lane('#ffe9b8', 0.76)}
      ${open.map((_, c) => `<circle class="step" cx="${X(c)}" cy="${Y(c)}" r="${cell * 0.09}"/>`).join('')}</svg>`, stage.root);
    const steps = garden.querySelectorAll('.step');

    const mamas = {};
    Object.keys(homes).forEach((c) => {
      mamas[c] = stage.thing(letterSVG(homes[c], { face: true }), { x: X(c), y: Y(c), size: cell * 0.72, cls: 'walker' });
    });
    const gate = locked ? stage.thing(GATE, { x: X(goal), y: Y(goal), size: cell * 0.86, cls: 'walker' }) : null;
    const key = locked ? stage.thing(KEY, { x: X(keyAt), y: Y(keyAt), size: cell * 0.6, cls: 'walker' }) : null;
    const baby = stage.thing(letterSVG(L.toLowerCase(), { face: true, tight: true }), { x: X(start), y: Y(start), size: cell * 0.56, cls: 'walker' });

    let at = start, hasKey = !locked, over = false, finger = null, last = null, bumped = 0, count = 0;
    const todo = [];

    function arrive(c) {
      steps[c].classList.add('walked');
      count += 1;
      sfx('ding', count);
      if (c === keyAt && !hasKey) {
        hasKey = true;
        key.remove();
        gate.classList.add('fade-out');
        sfx('sparkle'); buzz(20);
        burst(X(c), Y(c), 16, { color: '#ffd84a' });
        say(`You have the key! Now go to big ${N}!`);
      } else if (c === goal) {
        if (!hasKey) { sfx('nope'); play(gate.inner, 'shake'); say('The gate is locked. Find the key!'); return; }
        over = true;
        sfx('giggle'); buzz(20);
        play(baby.inner, 'jump'); play(mamas[c].inner, 'jump');
        burst(X(c), Y(c), 18);
        stage.later(500, () => ctx.win(`Little ${N} found big ${N}!`));
      } else if (mamas[c]) {
        sfx('nope');
        play(mamas[c].inner, 'shake');
        say(`That's big ${nameOf(homes[c])}. Find big ${N}!`);
      }
    }

    /** The baby follows the finger from cell to cell, but never through a hedge. */
    function lead(p) {
      const cx = Math.floor((p.x - x0) / cell), cy = Math.floor((p.y - y0) / cell);
      if (over || cx < 0 || cy < 0 || cx >= cols || cy >= rows) return;
      const to = cy * cols + cx;
      if (to === at) return;
      const way = route(open, at, to);
      if (way.length <= 2) { way.forEach((c) => todo.push(c)); at = to; return; }
      const beside = Math.abs((at % cols) - cx) + Math.abs(Math.floor(at / cols) - cy) === 1;
      if (beside && Date.now() - bumped > 900) { bumped = Date.now(); sfx('thud'); if (!todo.length) play(baby.inner, 'shake'); }
    }

    const point = (e) => ({ x: e.clientX, y: e.clientY });
    stage.on(garden, 'pointerdown', (e) => {
      e.preventDefault();
      if (finger !== null) return;
      finger = e.pointerId;
      try { garden.setPointerCapture(finger); } catch (err) { /* synthetic */ }
      last = point(e);
      lead(last);
    });
    stage.on(garden, 'pointermove', (e) => {
      if (e.pointerId !== finger) return;
      // A quick finger skips cells between two events, so walk along its line.
      const p = point(e), n = Math.ceil(Math.hypot(p.x - last.x, p.y - last.y) / (cell / 3)) || 1;
      for (let i = 1; i <= n; i++) lead({ x: last.x + ((p.x - last.x) * i) / n, y: last.y + ((p.y - last.y) * i) / n });
      last = p;
    });
    ['pointerup', 'pointercancel'].forEach((t) => stage.on(garden, t, (e) => { if (e.pointerId === finger) finger = null; }));

    stage.frames((dt) => {
      let go = cell * (7 + todo.length * 2) * dt;
      while (todo.length && go > 0 && !over) {
        const dx = X(todo[0]) - baby.x, dy = Y(todo[0]) - baby.y, d = Math.hypot(dx, dy);
        if (d > go) { stage.move(baby, baby.x + (dx / d) * go, baby.y + (dy / d) * go); return; }
        go -= d;
        stage.move(baby, X(todo[0]), Y(todo[0]));
        arrive(todo.shift());
      }
    });

    /** Where to go from here, as points on the screen: to the key first, then to mama. */
    garden.way = () => route(open, at, hasKey ? goal : keyAt).map((c) => ({ x: X(c), y: Y(c), c }));
    ctx.ask(locked ? `Little ${N} is lost! Find the key, then find big ${N}!` : `Little ${N} is lost! Show the way to big ${N}!`,
      `${letterSVG(L.toLowerCase(), { face: true, tight: true })}${letterSVG(L)}`);
    return {
      hint() {
        play(baby.inner, 'nudge');
        garden.way().slice(0, 5).forEach((p, i) => stage.later(i * 220, () => play(steps[p.c], 'lit')));
      },
    };
  },
};

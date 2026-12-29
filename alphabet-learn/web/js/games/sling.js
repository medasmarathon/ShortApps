// Pull the sling back, aim along the dots, let go: pop every balloon with the letter.
import { letterSVG } from '../wobblet.js';
import { decoys, el, pick, play, shuffle, burst } from '../ui.js';
import { openLetters, petalsOf } from '../store.js';
import { sfx } from '../audio.js';
import { say, nameOf, buzz } from '../voice.js';

const STEP = 1 / 60;
const COLORS = ['#ff5148', '#ff8a1f', '#43b649', '#1599e0', '#8a55e8', '#e8488f'];
const WHITE = { fill: '#fff', deep: 'rgba(42,26,74,.35)' };

export default {
  tune: 'london',
  play(stage, ctx) {
    const { W, H, u, top, wide } = stage;
    const L = ctx.L, N = nameOf(L), small = ctx.ch !== L;
    const home = wide ? { x: W * 0.2, y: top + (H - top) * 0.55 } : { x: W / 2, y: H - u * 36 };
    const R = u * 8.5, longest = u * 26;
    const big = Math.max(H, W * 0.8), gravity = big * 0.6, fastest = big * 1.35;

    // ------------------------------------------------ balloons, placed so that each right one can be hit
    const size = wide ? Math.min(W * 0.13, (H - top) * 0.36) : Math.min(W * 0.26, (H - top) * 0.19);
    const spots = Array.from({ length: 6 }, (_, i) => ({
      x: W * (wide ? 0.5 + (i % 3) * 0.2 : (1 + (i % 3) * 2) / 6), y: top + size * (0.68 + Math.floor(i / 3) * 1.36),
    }));
    const others = decoys(L, 3, openLetters());
    const lay = (list) => list.map((x, k) => ({ L: x, x: spots[k].x, y: spots[k].y }));
    /** Can the right ones be popped one after another, without a wrong one in the way? */
    const solvable = (all) => {
      const right = all.filter((b) => b.L === L);
      if (!right.length) return true;
      const shot = aimAt(right, all, u * 5); // small hands need an easy shot, not a perfect one
      return !!shot && solvable(all.filter((b) => b !== shot.target));
    };
    let plan = lay(others.concat(L, L, L)); // the front row, which is always open
    for (let i = 0; i < 20; i++) {
      const wild = lay(shuffle([L, L, L].concat(others)));
      if (solvable(wild)) { plan = wild; break; }
    }
    const balloons = plan.map((b, i) => {
      const node = stage.thing(`<div class="balloon" style="--c:${pick(COLORS)}"><svg viewBox="0 0 100 130"><path d="M50 108 q-9 10 0 20" fill="none" stroke="#fff" stroke-width="3"/><path d="M42 112 L50 100 L58 112Z" fill="var(--c)"/><ellipse cx="50" cy="52" rx="46" ry="52" fill="var(--c)"/><ellipse cx="32" cy="26" rx="9" ry="14" transform="rotate(28 32 26)" fill="#fff" fill-opacity=".55"/></svg>${letterSVG(small ? b.L.toLowerCase() : b.L, { tight: true, color: WHITE })}</div>`, { x: b.x, y: b.y, size, cls: 'floating' });
      node.L = b.L; node.home = b; node.phase = i * 1.3;
      return node;
    });
    const live = () => balloons.filter((b) => !b.gone);

    // ------------------------------------------------ sling, band, dots, ball
    const tip = (side) => `${home.x + side * R * 1.25} ${home.y - R * 0.4}`;
    const art = el(`<svg class="sling" viewBox="0 0 ${W} ${H}">
      <g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M${home.x} ${home.y + R * 4} V${home.y + R * 1.9} M${tip(-1)} Q${home.x - R * 1.1} ${home.y + R * 1.7} ${home.x} ${home.y + R * 1.9} Q${home.x + R * 1.1} ${home.y + R * 1.7} ${tip(1)}" stroke="#6b3f1d" stroke-width="${u * 5}"/>
      <path class="band" stroke="#ff5148" stroke-width="${u * 1.8}"/></g>
      ${Array.from({ length: 22 }, (_, i) => `<circle class="aim" r="${u * (1.5 - i * 0.035)}"/>`).join('')}</svg>`, stage.root);
    const band = art.querySelector('.band'), dots = art.querySelectorAll('.aim');
    const ball = stage.thing(`<div class="shot">${letterSVG(ctx.ch, { face: true, tight: true })}</div>`, { x: home.x, y: home.y, size: R * 2, cls: 'ball' });
    const shown = petalsOf(L).sling ? 9 : 22; // later, less of the path is given away

    function speed(p) { return { vx: ((home.x - p.x) / longest) * fastest, vy: ((home.y - p.y) / longest) * fastest }; }
    /** Off the screen for good. A little above it is fine: what goes up comes down. */
    function gone(x, y, vy) { return (y > H + R && vy > 0) || y < -H * 0.25 || x < -R || x > W + R; }
    /** Steps through a flight from p. `each(x, y, step)` returns false to end it. */
    function fly(p, each) {
      const v = speed(p);
      let x = p.x, y = p.y;
      for (let i = 0; i < 240; i++) {
        v.vy += gravity * STEP; x += v.vx * STEP; y += v.vy * STEP;
        if (each(x, y, i) === false || gone(x, y, v.vy)) return;
      }
    }
    /** How near counts as a hit. Right ones are easy to hit, wrong ones forgive a brush. */
    function reach(b) { return R * 0.8 + size * 0.42 - (b.L === L ? 0 : u * 3); }
    /** The balloon touched at x, y, a right one if there is a choice. `room` keeps that much more away from wrong ones. */
    function touching(all, x, y, room) {
      const near = all.filter((b) => Math.hypot(b.x - x, b.y - y) < reach(b) + (b.L === L ? 0 : room));
      return near.filter((b) => b.L === L)[0] || near[0];
    }
    /** The pull that hits one of `wanted` most squarely, before touching anything else. */
    function aimAt(wanted, all, room) {
      let best = null, bestD = reach(wanted[0]) * 0.7;
      for (let turn = 8; turn <= 172; turn += 3) {
        for (let power = 0.55; power <= 1; power += 0.09) {
          const a = (turn * Math.PI) / 180, p = { x: home.x - Math.cos(a) * longest * power, y: home.y + Math.sin(a) * longest * power };
          let target = null, d = 1e9;
          fly(p, (x, y) => {
            if (!target) target = touching(all, x, y, room);
            if (!target) return true;
            const now = Math.hypot(target.x - x, target.y - y);
            if (now > d) return false;
            d = now;
            return true;
          });
          if (target && wanted.indexOf(target) >= 0 && d < bestD) { bestD = d; best = { x: p.x, y: p.y, target }; }
        }
      }
      return best;
    }

    function stretch() { band.setAttribute('d', `M${tip(-1)} L${ball.flying ? '' : `${ball.x} ${ball.y + R * 0.5} L`}${tip(1)}`); }
    function preview(p, n) {
      const pts = [];
      if (p) fly(p, (x, y, i) => { if (i % 5 === 4) pts.push([x, y]); return pts.length < n; });
      dots.forEach((d, i) => {
        d.style.opacity = pts[i] ? 1 : 0;
        if (pts[i]) { d.setAttribute('cx', pts[i][0]); d.setAttribute('cy', pts[i][1]); }
      });
    }

    let v = null, spent = false, hits = 0, over = false, saved = 0;
    const pulled = () => Math.hypot(ball.x - home.x, ball.y - home.y);
    function reload() {
      if (!v) return;
      v = null; ball.flying = false; ball.locked = false; spent = false;
      ball.inner.style.transform = '';
      if (over) { ball.remove(); return; }
      stage.move(ball, home.x, home.y);
      play(ball.inner, 'pop-in');
      stretch();
    }

    stage.drag(ball, {
      start() { sfx('tap'); },
      move() {
        const d = pulled(), k = Math.min(1, longest / (d || 1));
        stage.move(ball, home.x + (ball.x - home.x) * k, home.y + (ball.y - home.y) * k);
        stretch();
        preview(pulled() > longest * 0.25 ? ball : null, shown);
        if (Math.floor(pulled() / (u * 4)) !== Math.floor(saved / (u * 4))) { sfx('squeak'); buzz(6); }
        saved = pulled();
      },
      drop() {
        preview(null);
        if (pulled() <= longest * 0.25) { stage.move(ball, home.x, home.y, 250); stage.later(10, stretch); stretch(); return; }
        v = speed(ball);
        ball.locked = true; ball.flying = true;
        ball.inner.classList.remove('pop-in');
        stretch();
        sfx('boing'); sfx('whoosh');
      },
    });

    function touch(b) {
      if (b.L === L) {
        b.gone = true;
        hits += 1;
        sfx('pop'); sfx('ding', hits * 2); buzz(20);
        burst(b.x, b.y, 22, { speed: 9 });
        b.remove();
        if (hits === 3) { over = true; ctx.win(`You popped every ${N}!`); } else say(`${N}! ${hits === 2 ? 'One more!' : 'Again!'}`);
      } else {
        sfx('nope');
        play(b.inner, 'shake');
        say(`That's ${nameOf(b.L)}. Aim at ${N}!`);
      }
      spent = true; // the ball drops back, one balloon a shot
      v.vx *= -0.25; v.vy = Math.abs(v.vy) * 0.2;
      stage.later(600, reload);
    }

    let owed = 0;
    stage.frames((dt, t) => {
      live().forEach((b) => stage.move(b, b.home.x + Math.sin(t * 0.8 + b.phase) * u * 0.8, b.home.y + Math.cos(t + b.phase) * u * 0.8));
      if (!v) return;
      owed += dt;
      while (owed >= STEP) {
        owed -= STEP;
        v.vy += gravity * STEP;
        stage.move(ball, ball.x + v.vx * STEP, ball.y + v.vy * STEP);
        if (!spent) { const b = touching(live(), ball.x, ball.y, 0); if (b) touch(b); }
      }
      ball.inner.style.transform = `rotate(${t * 500}deg)`;
      if (gone(ball.x, ball.y, v.vy)) reload();
    });
    stretch();

    /** Where to pull the ball to hit a right balloon now. */
    ball.aim = () => { const all = live(); const right = all.filter((b) => b.L === L); return right.length ? aimAt(right, all, u * 4) || aimAt(right, all, 0) : null; };
    ctx.ask(`Pull back, aim, and let go! Pop the balloons with ${N}!`, letterSVG(ctx.ch, { face: true }));
    return {
      hint() {
        if (v || over || ball.classList.contains('held')) return;
        const p = ball.aim();
        if (!p) return;
        stage.move(ball, p.x, p.y, 700);
        ball.locked = true;
        preview(p, 22);
        stage.later(1500, () => { preview(null); ball.locked = false; stage.move(ball, home.x, home.y, 300); });
      },
    };
  },
};

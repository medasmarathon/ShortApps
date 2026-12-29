// Pop only the asked-for bubbles. Every finger works at once.
import { letterSVG } from '../wobblet.js';
import { decoys, pick, play, rand, shuffle, burst } from '../ui.js';
import { openLetters } from '../store.js';
import { sfx } from '../audio.js';
import { say, nameOf, buzz } from '../voice.js';

const GOAL = 5;

export default {
  tune: 'row',
  play(stage, ctx) {
    const { W, H, u } = stage;
    const L = ctx.L;
    const others = decoys(L, 4, openLetters());
    const count = Math.round(Math.min(12, 6 + (W * H) / 180000));
    let popped = 0;
    const small = ctx.ch !== L;
    const bubbles = [];

    const order = shuffle(Array.from({ length: count }, (_, i) => i));

    const cols = Math.max(3, Math.floor(W / (u * 32)));
    const roomiest = () => {
      const lowest = Array.from({ length: cols }, () => 0);
      bubbles.forEach((b) => { if (!b.gone) lowest[b.col] = Math.max(lowest[b.col], b.py); });
      return lowest.indexOf(Math.min(...lowest));
    };

    const spawn = (i, low) => {
      if (popped >= GOAL) return; // the round is won: nothing new rises
      const showing = bubbles.filter((b) => !b.gone && b.L === L).length;
      const which = (low ? showing < 3 : order[i] % 5 < 2) ? L : (low && Math.random() < 0.25 ? L : pick(others));
      const size = rand(u * 23, u * 30);
      const b = stage.thing(`<div class="bubble">${letterSVG(small ? which.toLowerCase() : which, { tight: true })}</div>`, { x: 0, y: 0, size });
      b.L = which; b.size = size;
      if (which === L) b.style.zIndex = 2; // never hide a right answer behind a wrong one
      // New bubbles rise in whichever column has the most room at the bottom.
      b.col = low ? roomiest() : order[i] % cols;
      b.home = (b.col + 0.5) * (W / cols) + rand(-u * 2, u * 2);
      b.py = low ? H + size * 0.6 : H * (0.32 + (0.95 * order[i]) / count);
      b.v = rand(H * 0.075, H * 0.095);
      b.phase = rand(0, 6);
      stage.tap(b, () => hit(b));
      bubbles[i] = b;
    };

    function burstOut(b) {
      if (b.gone) return;
      b.gone = true;
      sfx('pop');
      burst(b.x, b.y, 16, { round: true, color: '#e6fbff', speed: 7 });
      b.remove();
    }

    function hit(b) {
      if (b.gone || popped >= GOAL) return;
      if (b.L !== L) {
        play(b.inner, 'shake');
        sfx('nope');
        say(`That's ${nameOf(b.L)}. Find ${nameOf(L)}!`);
        return;
      }
      popped += 1;
      burstOut(b);
      sfx('ding', popped);
      buzz();
      const i = bubbles.indexOf(b);
      if (popped >= GOAL) {
        // The last one sets off all that are left, so that "every" is true when we say it.
        const left = bubbles.filter((x) => !x.gone && x.L === L);
        left.forEach((x, n) => stage.later(((n + 1) * 400) / left.length, () => burstOut(x)));
        ctx.win(`You popped every ${nameOf(L)}!`);
        return;
      }
      say(`${nameOf(L)}!`);
      stage.later(500, () => spawn(i, true));
    }

    for (let i = 0; i < count; i++) spawn(i, false);
    stage.frames((dt, t) => {
      bubbles.forEach((b, i) => {
        if (b.gone) return;
        b.py -= b.v * dt;
        if (b.py < -b.size) { b.gone = true; b.remove(); spawn(i, true); return; }
        stage.move(b, b.home + Math.sin(t * 0.9 + b.phase) * u * 3, b.py);
      });
    });
    ctx.ask(`Pop the bubbles with ${nameOf(L)}!`, letterSVG(ctx.ch, { face: true }));
    return { hint() { bubbles.filter((b) => !b.gone && b.L === L).forEach((b) => play(b.inner, 'nudge')); } };
  },
};

// Bring each little letter home to its mama.
import { letterSVG } from '../wobblet.js';
import { decoys, near, play, shuffle, burst } from '../ui.js';
import { openLetters } from '../store.js';
import { sfx } from '../audio.js';
import { say, nameOf, buzz } from '../voice.js';

export default {
  tune: 'london',
  play(stage, ctx) {
    const { W, H, u, top, wide } = stage;
    const L = ctx.L;
    const set = shuffle([L].concat(decoys(L, 2, openLetters())));
    const size = Math.min(W / 3, (H - top) * (wide ? 0.44 : 0.34));
    const y1 = wide ? top + size * 0.6 : top + (H - top) * 0.27, y2 = wide ? H - size * 0.52 : top + (H - top) * 0.76;
    const at = (i) => W * (0.175 + i * 0.325);
    let home = 0;
    const mamas = set.map((x, i) => {
      const m = stage.thing(`<div class="mama">${letterSVG(x, { face: true, feet: true })}</div>`, { x: at(i), y: y1, size });
      m.L = x;
      m.inner.style.animationDelay = `${i * 0.2}s`;
      m.inner.classList.add('sway');
      stage.tap(m, () => { say(`Big ${nameOf(x)}!`); sfx('boing'); play(m.querySelector('.wob'), 'jump'); });
      return m;
    });
    const babies = shuffle(set).map((x, i) => {
      const b = stage.thing(`<div class="baby">${letterSVG(x.toLowerCase(), { face: true })}</div>`, { x: at(i), y: y2, size: size * 0.95 });
      b.L = x;
      b.home = { x: at(i), y: y2 };
      stage.drag(b, {
        start() { sfx('giggle'); say(`Little ${nameOf(x)}!`); },
        move() { mamas.forEach((m) => m.classList.toggle('open-arms', near(b, m, size * 0.6))); },
        drop() {
          mamas.forEach((m) => m.classList.remove('open-arms'));
          const m = mamas.filter((n) => near(b, n, size * 0.62)).sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y))[0];
          if (!m) { stage.move(b, b.home.x, b.home.y, 450); return; }
          if (m.L !== x) {
            sfx('nope');
            play(m.inner.querySelector('.wob'), 'shake');
            say(`That is big ${nameOf(m.L)}. Where is big ${nameOf(x)}?`);
            stage.move(b, b.home.x, b.home.y, 500);
            return;
          }
          b.locked = true; m.fed = true;
          home += 1;
          stage.move(b, m.x + size * 0.12, m.y + size * 0.62, 300);
          b.inner.classList.add('hug');
          sfx('snap'); sfx('ding', home * 2); buzz();
          burst(m.x, m.y, 14, { color: '#ff3d7f', round: true });
          if (home === set.length) ctx.win(`Big ${nameOf(L)} and little ${nameOf(L)}!`);
          else say(`Big ${nameOf(x)}, little ${nameOf(x)}!`);
        },
      });
      return b;
    });
    ctx.ask('Take each baby letter to its mama!', `${letterSVG(L)}${letterSVG(L.toLowerCase(), { tight: true })}`);
    return {
      hint() {
        const b = babies.filter((n) => !n.locked)[0];
        if (!b) return;
        play(b.inner, 'nudge');
        mamas.filter((m) => m.L === b.L).forEach((m) => play(m.querySelector('.wob'), 'jump'));
      },
    };
  },
};

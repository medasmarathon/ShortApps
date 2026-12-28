// The monster only eats things that begin with its letter.
import { letterSVG } from '../wobblet.js';
import { ALL_WORDS, has, isWordOf, picUrl, wordsOf } from '../words.js';
import { monster } from '../home.js';
import { near, play, sample, shuffle, burst } from '../ui.js';
import { sfx } from '../audio.js';
import { say, nameOf, buzz } from '../voice.js';

export default {
  tune: 'joy',
  play(stage, ctx) {
    const { W, H, u, top, wide } = stage;
    const L = ctx.L, N = nameOf(L);
    const verb = L === 'X' ? 'has' : 'starts with';
    const size = Math.min(wide ? W * 0.36 : W * 0.66, (H - top) * (wide ? 0.86 : 0.5));
    const m = stage.thing(`<svg class="monster" viewBox="0 0 120 122">${monster(true)}</svg><div class="belly">${letterSVG(ctx.ch, { tight: true, color: { fill: '#fff', deep: '#5a2fb0' } })}</div>`,
      { x: wide ? W * 0.27 : W / 2, y: top + (H - top) * (wide ? 0.5 : 0.29), size });
    const mouth = { x: m.x, y: m.y + size * 0.1 };
    const good = sample(wordsOf(L), 2);
    const bad = sample(ALL_WORDS.filter((w) => !has(w, L) && !isWordOf(w, L)), 4 - good.length);
    let eaten = 0;
    const s = wide ? Math.min(W * 0.2, (H - top) * 0.42) : Math.min(W * 0.36, (H - top) * 0.21);
    const foods = shuffle(good.concat(bad)).map((word, i) => {
      const x = wide ? W * (0.62 + (i % 2) * 0.23) : W * (0.29 + (i % 2) * 0.42);
      const y = wide ? top + (H - top) * (0.27 + Math.floor(i / 2) * 0.46) : top + (H - top) * (0.68 + Math.floor(i / 2) * 0.21);
      const f = stage.thing(`<div class="food"><img src="${picUrl(word)}" alt="${word}"></div>`, { x, y, size: s });
      f.word = word;
      stage.drag(f, {
        start() { sfx('tap'); say(`${word}!`); play(f.inner, 'jump'); },
        move() { m.classList.toggle('hungry', near(f, mouth, size * 0.55)); },
        drop() {
          m.classList.remove('hungry');
          if (!near(f, mouth, size * 0.5)) { stage.move(f, x, y, 450); return; }
          if (good.indexOf(word) >= 0) {
            f.locked = true;
            eaten += 1;
            stage.move(f, mouth.x, mouth.y, 160);
            f.inner.classList.add('eaten');
            play(m.inner, 'chew');
            sfx('munch'); buzz(25);
            burst(mouth.x, mouth.y, 12);
            stage.later(320, () => f.remove());
            if (eaten === good.length) stage.later(650, () => ctx.win(`Yum! ${word} ${verb} ${N}!`));
            else stage.later(200, () => say(`Yum! ${word} ${verb} ${N}!`));
            return;
          }
          sfx('boing');
          play(m.inner, 'shake');
          say(L === 'X' ? `Hmm. ${word} has no ${N}.` : `Hmm. ${word} starts with ${nameOf(word[0])}.`);
          stage.move(f, x, y, 550);
        },
      });
      return f;
    });
    stage.tap(m, () => { sfx('giggle'); play(m.inner, 'chew'); say(`I eat ${N}!`); });
    ctx.ask(`I'm hungry! What ${verb} ${N}?`, letterSVG(ctx.ch, { face: true }));
    return { hint() { foods.filter((f) => !f.locked && good.indexOf(f.word) >= 0).slice(0, 1).forEach((f) => play(f.inner, 'nudge')); } };
  },
};

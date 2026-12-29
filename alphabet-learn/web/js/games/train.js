// Load the train: put letters in alphabet order, or spell a short word.
import { letterSVG, hueOf } from '../wobblet.js';
import { LETTERS, picUrl, wordsOf } from '../words.js';
import { engine } from '../home.js';
import { decoys, el, near, pick, play, sample, shuffle } from '../ui.js';
import { petalsOf } from '../store.js';
import { sfx } from '../audio.js';
import { say, nameOf, buzz } from '../voice.js';

let turn = 0;
const GHOST = { fill: 'rgba(42,26,74,.28)', deep: 'rgba(0,0,0,0)' };

export default {
  tune: 'mary',
  play(stage, ctx) {
    turn += 1;
    const { W, H, u, top, wide } = stage;
    const L = ctx.L;
    const spellable = wordsOf(L).filter((w) => w.length <= 4 && (L === 'X' || w[0] === L.toLowerCase()));
    const spelling = turn % 2 === 0 && spellable.length > 0;

    let cars, blanks, word;
    if (spelling) {
      word = pick(spellable);
      cars = word.split('');
      blanks = cars.map((_, i) => i);
    } else {
      const n = wide ? 4 : 3, i = LETTERS.indexOf(L);
      const from = Math.max(0, Math.min(26 - n, i - 1 - Math.floor(Math.random() * 2)));
      const small = ctx.ch !== L;
      cars = LETTERS.slice(from, from + n).map((x) => (small ? x.toLowerCase() : x));
      const mine = i - from;
      // One gap at first; two once this letter has ridden the train before.
      blanks = [mine];
      if (petalsOf(L).train) blanks.push(pick(cars.map((_, k) => k).filter((k) => k !== mine)));
      blanks.sort();
    }

    const units = cars.length + 1.25;
    const cw = Math.min(W * 0.96 / units, u * 34);
    const y = top + (H - top) * (wide ? 0.32 : 0.36);
    const total = cw * units, x0 = (W - total) / 2;
    const track = el(`<div class="track" style="top:${y + cw * 0.56}px"></div>`, stage.root);
    const line = el('<div class="train"></div>', stage.root);
    const carNodes = cars.map((c, i) => {
      const blank = blanks.indexOf(i) >= 0;
      const node = el(`<div class="car" style="left:${x0 + i * cw}px;top:${y - cw * 0.5}px;width:${cw}px;height:${cw * 1.12}px">
        <svg class="wagon" viewBox="0 0 100 112"><rect x="4" y="6" width="92" height="82" rx="14" fill="${hueOf(blank ? 'E' : c).fill}"/><rect x="13" y="15" width="74" height="64" rx="8" fill="#fff6e0"/><rect x="0" y="84" width="100" height="8" rx="4" fill="#2a1a4a"/><circle cx="27" cy="98" r="12" fill="#2a1a4a"/><circle cx="27" cy="98" r="4.5" fill="#ffe27a"/><circle cx="73" cy="98" r="12" fill="#2a1a4a"/><circle cx="73" cy="98" r="4.5" fill="#ffe27a"/></svg>
        <div class="load">${blank ? (spelling ? letterSVG(c, { color: GHOST }) : '<div class="q">?</div>') : letterSVG(c)}</div></div>`, line);
      return { ch: c, i, blank, node, x: x0 + (i + 0.5) * cw, y: y - cw * 0.06 };
    });
    el(`<div class="car" style="left:${x0 + cars.length * cw}px;top:${y - cw * 0.66}px;width:${cw * 1.25}px;height:${cw * 1.28}px"><svg viewBox="0 20 120 92">${engine('#ff5148', '#c22d33')}</svg></div>`, line);
    if (spelling) {
      const p = el(`<div class="cargo-pic" style="left:${W / 2}px;top:${y + cw * 0.75}px;width:${u * (wide ? 20 : 34)}px"><img src="${picUrl(word)}" alt=""></div>`, stage.root);
      stage.tap(p, () => { say(word); play(p.firstElementChild, 'jump'); });
    }

    const need = blanks.map((i) => cars[i]);
    const small = cars[0] >= 'a';
    const extra = decoys(need[0].toUpperCase(), 8).filter((x) => need.indexOf(x) < 0 && need.indexOf(x.toLowerCase()) < 0 && cars.indexOf(x) < 0 && cars.indexOf(x.toLowerCase()) < 0)
      .slice(0, spelling ? 1 : 3 - need.length).map((x) => (small ? x.toLowerCase() : x));
    const crates = shuffle(need.concat(extra));
    const size = Math.min(W / (crates.length + 0.7), u * 27);
    let filled = 0, over = false;
    const nodes = crates.map((ch, i) => {
      const hx = W / 2 + (i - (crates.length - 1) / 2) * size * 1.12, hy = H - size * (wide ? 0.6 : 0.95);
      const c = stage.thing(`<div class="tile">${letterSVG(ch)}</div>`, { x: hx, y: hy, size });
      c.ch = ch;
      stage.drag(c, {
        start() { sfx('tap'); say(nameOf(ch)); },
        drop() {
          if (over) return;
          const open = carNodes.filter((k) => k.blank && near(c, k, cw * 0.75)).sort((a, b) => Math.abs(a.x - c.x) - Math.abs(b.x - c.x))[0];
          if (!open) { stage.move(c, hx, hy, 420); return; }
          if (open.ch !== ch) {
            sfx('nope');
            play(open.node, 'shake');
            say(spelling ? `Oops, that's ${nameOf(ch)}. ${word}.` : `Not ${nameOf(ch)}. ${sing(open.i)}`);
            stage.move(c, hx, hy, 480);
            return;
          }
          open.blank = false;
          c.locked = true;
          c.remove();
          open.node.querySelector('.load').innerHTML = letterSVG(ch);
          play(open.node, 'squash');
          filled += 1;
          sfx('snap'); sfx('ding', filled * 2); buzz();
          if (filled === blanks.length) depart(); else say(nameOf(ch));
        },
      });
      return c;
    });

    /** "A, B, … What comes next?" up to the empty car. */
    function sing(i) {
      const before = cars.slice(0, i).map(nameOf).join(', ');
      return before ? `${before}. What comes next?` : `What comes before ${nameOf(cars[1])}?`;
    }

    function depart() {
      over = true;
      nodes.forEach((n) => { if (!n.locked) n.classList.add('fade-out'); });
      const read = cars.map(nameOf).join(', ');
      say(spelling ? `${read}. ${word}!` : `${read}!`);
      carNodes.forEach((k, i) => stage.later(i * 380, () => { play(k.node.querySelector('.load'), 'jump'); sfx('ding', i); }));
      stage.later(cars.length * 380 + 300, () => { sfx('toot'); });
      stage.later(cars.length * 380 + 1000, () => { sfx('chug'); line.classList.add('leaving'); });
      stage.later(cars.length * 380 + 1900, () => ctx.win(spelling ? `You spelled ${word}!` : 'All aboard!'));
    }

    if (spelling) ctx.ask(`Let's spell ${word}! Put the letters on the train.`, `<img src="${picUrl(word)}" alt="">`);
    else ctx.ask(`Which letters are missing? ${sing(blanks[0])}`, '<div class="q">?</div>');
    return {
      hint() {
        const open = carNodes.filter((k) => k.blank)[0];
        if (!open) return;
        play(open.node, 'nudge');
        nodes.filter((n) => !n.locked && n.ch === open.ch).slice(0, 1).forEach((n) => play(n.inner, 'nudge'));
      },
    };
  },
};

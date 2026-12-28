// Letters live inside words. Two cases for the detective, taken in turn:
//   find  – touch every "a" in  b a n a n a
//   which – which of these words has an "a" in it?
import { hueOf, letterSVG, wordHTML } from '../wobblet.js';
import { ALL_WORDS, has, picUrl, wordsOf } from '../words.js';
import { el, pick, play, sample, shuffle, burst } from '../ui.js';
import { sfx } from '../audio.js';
import { say, nameOf, buzz } from '../voice.js';

const INK = { fill: '#3b2a63', deep: '#241742' };
let turn = 0;

/** Often one of the letter's own words (apple), sometimes one that hides it further in (banana). */
function wordWith(L, longest) {
  const fits = (w) => has(w, L) && w.length <= longest;
  const own = wordsOf(L).filter(fits);
  return pick(own.length && Math.random() < 0.55 ? own : ALL_WORDS.filter(fits));
}

/** Scale a word so it fits the given width. */
function fit(box, width, height) {
  const w = box.querySelector('.word');
  box.style.setProperty('--h', `${height}px`);
  const real = w.scrollWidth;
  if (real > width) box.style.setProperty('--h', `${(height * width) / real}px`);
}

export default {
  tune: 'london',
  play(stage, ctx) {
    turn += 1;
    return turn % 2 ? find(stage, ctx) : which(stage, ctx);
  },
};

function find(stage, ctx) {
  const { W, H, u, top, wide } = stage;
  const L = ctx.L, l = L.toLowerCase(), N = nameOf(L);
  const word = wordWith(L, 9);
  const box = el(`<div class="case" style="top:${top}px"><div class="case-pic"><img src="${picUrl(word)}" alt=""></div><div class="case-word">${wordHTML(word, { color: () => INK })}</div></div>`, stage.root);
  const wordBox = box.querySelector('.case-word');
  fit(wordBox, W * (wide ? 0.5 : 0.86), u * (wide ? 40 : 44));
  let left = word.split('').filter((c) => c === l).length;
  stage.tap(box.querySelector('.case-pic'), () => { play(box.querySelector('img'), 'jump'); say(word); });
  box.querySelectorAll('.wl').forEach((n) => stage.tap(n, () => {
    if (n.found) return;
    if (n.dataset.ch !== l) { sfx('nope'); play(n, 'shake'); say(`That's ${nameOf(n.dataset.ch)}.`); return; }
    n.found = true;
    left -= 1;
    n.innerHTML = letterSVG(l, { color: hueOf(l), face: true });
    play(n, 'jump');
    const r = n.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, 12, { color: hueOf(l).fill });
    sfx('ding', 4 - left); buzz();
    if (left) say(`${N}! Can you find another ${N}?`);
    else stage.later(300, () => ctx.win(`${word} has ${N}!`));
  }));
  ctx.ask(`${word}. Where is ${N} in ${word}?`, letterSVG(l, { face: true, tight: true }));
  return { hint() { box.querySelectorAll(`.wl[data-ch="${l}"]`).forEach((n) => { if (!n.found) play(n, 'nudge'); }); } };
}

function which(stage, ctx) {
  const { W, H, u, top, wide } = stage;
  const L = ctx.L, l = L.toLowerCase(), N = nameOf(L);
  const short = (w) => w.length <= 7;
  const right = wordWith(L, 7);
  const wrong = sample(ALL_WORDS.filter((w) => !has(w, L) && short(w)), 2);
  let over = false;
  const wrap = el(`<div class="cards" style="top:${top}px"></div>`, stage.root);
  const cards = shuffle([right].concat(wrong)).map((word) => {
    const c = el(`<button class="card" aria-label="${word}"><img src="${picUrl(word)}" alt=""><div class="card-word">${wordHTML(word, { color: () => INK })}</div></button>`, wrap);
    fit(c.querySelector('.card-word'), wide ? W * 0.24 : W * 0.5, u * (wide ? 20 : 21));
    c.word = word;
    stage.tap(c, () => {
      if (over) return;
      if (word !== right) {
        sfx('nope'); play(c, 'shake');
        say(`${word}. No ${N} in ${word}. Try another!`);
        return;
      }
      over = true;
      c.classList.add('right');
      c.querySelectorAll(`.wl[data-ch="${l}"]`).forEach((n) => {
        n.innerHTML = letterSVG(l, { color: hueOf(l), face: true });
        play(n, 'jump');
      });
      const r = c.getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + r.height / 2, 18);
      sfx('snap'); buzz();
      stage.later(500, () => ctx.win(`${word} has ${N}!`));
    });
    return c;
  });
  ctx.ask(`Which word has ${N}?`, letterSVG(l, { face: true, tight: true }));
  return { hint() { cards.filter((c) => c.word === right).forEach((c) => c.querySelectorAll(`.wl[data-ch="${l}"]`).forEach((n) => play(n, 'nudge'))); } };
}

// Free play: poke, fling and swipe through all 26 letters and their picture words.
import { letterSVG, wordHTML, hueOf } from '../wobblet.js';
import { LETTERS, wordsOf, picUrl, has } from '../words.js';
import { el, play, burst, flowerSVG, sample } from '../ui.js';
import { sfx } from '../audio.js';
import { say, nameOf, buzz } from '../voice.js';

export default {
  free: true,
  tune: 'jacques',
  play(stage, ctx) {
    const { W, H, u, wide } = stage;
    let L = ctx.L;
    const page = el('<div class="meet"></div>', stage.root);
    const strip = el(`<div class="strip scrolls">${LETTERS.map((x) => `<button data-l="${x}" aria-label="${x}">${letterSVG(x)}</button>`).join('')}</div>`, stage.root);
    let big, items = [], startX = 0;

    const intro = () => say(L === 'X' ? `${nameOf(L)}! ${nameOf(L)} is in ${items.words[0]}.` : `${nameOf(L)}! ${nameOf(L)} is for ${items.words[0]}.`);

    function show(next, dir) {
      L = next;
      page.innerHTML = '';
      strip.querySelectorAll('button').forEach((b) => {
        const on = b.dataset.l === L;
        b.classList.toggle('on', on);
        if (on) strip.scrollTo({ left: b.offsetLeft - strip.clientWidth / 2 + b.clientWidth / 2, behavior: 'smooth' });
      });
      big = el(`<div class="duo ${dir > 0 ? 'from-right' : dir < 0 ? 'from-left' : 'pop-in'}">${letterSVG(L, { face: true, feet: true })}${letterSVG(L.toLowerCase(), { face: true, feet: true })}</div>`, page);
      el(`<div class="mini-flower">${flowerSVG(L)}</div>`, page);
      const words = sample(wordsOf(L), 3);
      const row = el('<div class="pics"></div>', page);
      const label = el('<div class="label"></div>', page);
      items = words.map((word) => {
        const b = el(`<button class="pic" aria-label="${word}"><img src="${picUrl(word)}" alt=""></button>`, row);
        b.onclick = () => tell(word, b);
        return b;
      });
      items.words = words;

      function tell(word, node) {
        play(node, 'jump');
        sfx('boing');
        const target = L.toLowerCase();
        label.innerHTML = wordHTML(word, { color: (c) => (c === target ? hueOf(L) : { fill: '#4a3a1c', deep: '#2f240f' }), face: (c) => c === target });
        play(label, 'pop-in');
        say(L === 'X' ? `${word}! ${word} has ${nameOf(L)}.` : `${word}! ${word} starts with ${nameOf(L)}.`);
      }

      big.querySelectorAll('.wob').forEach((w) => poke(w));
      intro();
    }

    /** Letters stretch towards the finger and spring back. */
    function poke(w) {
      let from = null;
      w.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        from = { x: e.clientX, y: e.clientY };
        w.style.transition = 'none';
        try { w.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ }
        sfx('giggle');
        buzz();
        play(w, 'jump');
      });
      w.addEventListener('pointermove', (e) => {
        if (!from) return;
        const dx = e.clientX - from.x, dy = e.clientY - from.y;
        const d = Math.hypot(dx, dy);
        if (d < 8) return;
        w.classList.remove('jump');
        w.style.transform = `translate(${dx * 0.7}px,${dy * 0.7}px) rotate(${dx * 0.08}deg) scale(${1 + Math.min(0.25, d / 900)},${1 - Math.min(0.15, d / 1500)})`;
      });
      const up = (e) => {
        if (!from) return;
        const d = Math.hypot(e.clientX - from.x, e.clientY - from.y);
        from = null;
        w.style.transition = 'transform .7s cubic-bezier(.2,2.6,.4,.8)';
        w.style.transform = '';
        if (d > 40) { sfx('boing'); burst(e.clientX, e.clientY, 10); } else say(`${nameOf(L)}!`);
      };
      w.addEventListener('pointerup', up);
      w.addEventListener('pointercancel', up);
    }

    const step = (d) => { sfx('whoosh'); show(LETTERS[(LETTERS.indexOf(L) + d + 26) % 26], d); };
    stage.on(page, 'pointerdown', (e) => { startX = e.clientX; });
    stage.on(page, 'pointerup', (e) => {
      const dx = e.clientX - startX;
      if (startX && Math.abs(dx) > 60) step(dx < 0 ? 1 : -1);
      startX = 0;
    });
    // Eyes follow the finger.
    stage.on(window, 'pointermove', (e) => {
      const r = big.getBoundingClientRect();
      const a = Math.atan2(e.clientY - (r.top + r.height * 0.3), e.clientX - (r.left + r.width / 2));
      big.querySelectorAll('.wob-pupil').forEach((p) => { p.style.transform = `translate(${Math.cos(a) * 3}px,${Math.sin(a) * 3}px)`; });
    });
    strip.querySelectorAll('button').forEach((b) => { b.onclick = () => { sfx('tap'); show(b.dataset.l, 0); }; });
    const prev = el('<button class="side prev" aria-label="Letter before"><svg viewBox="0 0 48 48"><path d="M30 10 L16 24 L30 38" /></svg></button>', stage.root);
    const next = el('<button class="side next" aria-label="Next letter"><svg viewBox="0 0 48 48"><path d="M18 10 L32 24 L18 38" /></svg></button>', stage.root);
    prev.onclick = () => step(-1);
    next.onclick = () => step(1);
    show(L, 0);
    return { hint() { play(big, 'nudge'); intro(); } };
  },
};

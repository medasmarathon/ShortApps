// Cook a word: put its letters into the pot in the right order, then stir round and round until it pops out.
import { letterSVG } from '../wobblet.js';
import { has, picUrl, wordsOf } from '../words.js';
import { decoys, el, near, pick, play, shuffle, burst } from '../ui.js';
import { petalsOf } from '../store.js';
import { sfx } from '../audio.js';
import { say, nameOf, buzz } from '../voice.js';

const GHOST = { fill: 'rgba(42,26,74,.22)', deep: 'rgba(0,0,0,0)' };
const BREWS = ['#43b649', '#1599e0', '#ff6cab', '#ff8a1f', '#8a55e8', '#ffc61a'];
const TURNS = 3;
const POT = '<svg class="cauldron" viewBox="0 0 120 120"><path d="M30 104 L24 116 M90 104 L96 116" stroke="#17102e" stroke-width="9" stroke-linecap="round"/><path d="M14 38 C2 74 18 110 60 110 S118 74 106 38Z" fill="#2a1a4a"/><path d="M22 62 C22 84 34 98 48 102" fill="none" stroke="#5a4490" stroke-width="6" stroke-linecap="round"/><ellipse cx="60" cy="38" rx="52" ry="19" fill="#4a3680"/><ellipse class="brew" cx="60" cy="38" rx="43" ry="13.5"/><g class="froth" fill="#fff" fill-opacity=".6"><circle cx="42" cy="36" r="4"/><circle cx="70" cy="42" r="5"/><circle cx="82" cy="35" r="3"/></g></svg>';
const SPOON = '<svg viewBox="0 0 40 120"><path d="M20 6 V92" stroke="#c98d4e" stroke-width="10" stroke-linecap="round"/><ellipse cx="20" cy="102" rx="14" ry="16" fill="#9a5b2c"/></svg>';
const flask = (ch, color) => `<div class="flask"><svg viewBox="0 0 100 120"><path d="M36 10 H64 V38 L92 92 a14 14 0 0 1 -12 22 H20 a14 14 0 0 1 -12 -22 L36 38Z" fill="#fff" fill-opacity=".9"/><path d="M27 58 H73 L88 94 a10 10 0 0 1 -9 15 H21 a10 10 0 0 1 -9 -15Z" fill="${color}"/><rect x="30" y="4" width="40" height="12" rx="5" fill="#c98d4e"/></svg>${letterSVG(ch, { tight: true, color: { fill: '#fff', deep: 'rgba(42,26,74,.55)' } })}</div>`;

export default {
  tune: 'joy',
  play(stage, ctx) {
    const { W, H, u, top, wide } = stage;
    const L = ctx.L;
    const short = wordsOf(L).filter((w) => w.length <= 5);
    const word = pick(short.length ? short : wordsOf(L)), letters = word.split('');
    // Never more than three letters to add at first, four later; the rest of a long word is in already.
    const own = word.indexOf(L.toLowerCase());
    const blanks = [own].concat(shuffle(letters.map((_, i) => i).filter((i) => i !== own)).slice(0, petalsOf(L).potion ? 3 : 2)).sort((a, b) => a - b);

    const area = H - top;
    const ps = wide ? Math.min(W * 0.32, area * 0.7) : Math.min(W * 0.62, area * 0.38);
    const pot = stage.thing(POT, { x: wide ? W * 0.34 : W / 2, y: top + area * (wide ? 0.63 : 0.48), size: ps, cls: 'potion-pot' });
    const mouth = { x: pot.x, y: pot.y - ps * 0.18 };
    const brew = pot.querySelector('.brew');
    brew.style.fill = '#6f86c9';

    const card = el(`<div class="recipe" style="left:${pot.x}px;top:${top + u * (wide ? 0 : 3)}px;height:${u * (wide ? 15 : 19)}px">${letters.map((ch) => `<span>${letterSVG(ch)}</span>`).join('')}</div>`, stage.root);
    const slots = Array.from(card.children);
    let step = 0, stirring = false, over = false;
    const showCard = () => slots.forEach((s, i) => {
      const k = blanks.indexOf(i);
      s.innerHTML = letterSVG(letters[i], k >= step ? { color: GHOST } : {});
      s.classList.toggle('next', k === step);
    });
    showCard();

    const extra = decoys(L, 25).map((x) => x.toLowerCase()).filter((x) => !has(word, x)).slice(0, 1);
    const wares = shuffle(blanks.map((i) => letters[i]).concat(extra));
    const n = wares.length;
    const size = wide ? Math.min(W * 0.15, (area / Math.ceil(n / 2)) * 0.86) : Math.min(W / (n + 0.4), u * 27);
    const bottles = wares.map((ch, i) => {
      const x = wide ? W * (0.68 + (i % 2) * 0.19) : W / 2 + (i - (n - 1) / 2) * size * 1.06;
      const y = wide ? top + area * ((Math.floor(i / 2) + 0.5) / Math.ceil(n / 2)) : H - size * 0.85;
      const color = BREWS[i % BREWS.length];
      const b = stage.thing(flask(ch, color), { x, y, size });
      b.ch = ch;
      stage.drag(b, {
        start() { sfx('tap'); say(nameOf(ch)); },
        drop() {
          if (step >= blanks.length || !near(b, mouth, ps * 0.6)) { stage.move(b, x, y, 420); return; }
          const want = letters[blanks[step]];
          if (ch !== want) {
            sfx('nope');
            play(pot.inner, 'shake');
            say(`Oops, that's ${nameOf(ch)}. Now we need ${nameOf(want)}.`);
            stage.move(b, x, y, 500);
            return;
          }
          b.locked = true;
          stage.move(b, mouth.x, mouth.y - ps * 0.1, 160);
          b.inner.classList.add('eaten');
          stage.later(320, () => b.remove());
          step += 1;
          brew.style.fill = color;
          sfx('splash'); sfx('ding', step * 2); buzz(20);
          burst(mouth.x, mouth.y, 14, { color, round: true });
          play(pot.inner, 'squash');
          showCard();
          if (step < blanks.length) say(`${nameOf(ch)}! Now ${nameOf(letters[blanks[step]])}.`);
          else stage.later(450, stir);
        },
      });
      return b;
    });

    // ------------------------------------------------ then round and round
    let spoon = null, angle = -0.6;
    const place = () => {
      const s = ps * 0.72;
      stage.move(spoon, mouth.x + Math.cos(angle) * ps * 0.24, mouth.y + Math.sin(angle) * ps * 0.07 - s * 0.36);
    };
    function stir() {
      stirring = true;
      bottles.forEach((b) => { if (!b.locked) { b.locked = true; b.classList.add('fade-out'); } });
      spoon = stage.thing(SPOON, { x: 0, y: 0, size: ps * 0.24, h: ps * 0.72, cls: 'spoon' });
      place();
      play(spoon.inner, 'pop-in');
      const pad = el('<div class="stir-pad"></div>', stage.root);
      const live = {};
      let done = 0, told = 0;
      const angleOf = (e) => Math.atan2((e.clientY - mouth.y) * 1.6, e.clientX - mouth.x); // the pot is seen from the side
      stage.on(pad, 'pointerdown', (e) => {
        e.preventDefault();
        try { pad.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ }
        live[e.pointerId] = { a: angleOf(e) };
      });
      stage.on(pad, 'pointermove', (e) => {
        const f = live[e.pointerId];
        if (!f || over) return;
        const a = angleOf(e);
        let d = a - f.a;
        if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2;
        f.a = a;
        if (Math.abs(d) > 1.6) return; // straight across the middle is not stirring
        angle = a;
        place();
        done += Math.abs(d) / (Math.PI * 2);
        const now = Math.floor(done * 3);
        if (now === told) return;
        told = now;
        brew.style.fill = BREWS[now % BREWS.length];
        sfx(now % 2 ? 'squeak' : 'splash'); sfx('ding', now); buzz(8);
        burst(mouth.x + Math.cos(a) * ps * 0.25, mouth.y, 4 + now, { color: BREWS[(now + 1) % BREWS.length], round: true, speed: 4 + now * 0.5 });
        if (done >= TURNS) finish();
      });
      ['pointerup', 'pointercancel'].forEach((t) => stage.on(pad, t, (e) => { delete live[e.pointerId]; }));
      say('Now stir! Round and round and round!');
    }

    function finish() {
      over = true;
      spoon.classList.add('fade-out');
      sfx('whoosh'); sfx('sparkle'); buzz(30);
      play(pot.inner, 'squash');
      burst(mouth.x, mouth.y, 34, { speed: 12, up: 5 });
      const made = stage.thing(`<img src="${picUrl(word)}" alt="${word}">`, { x: mouth.x, y: mouth.y, size: ps * 0.62, cls: 'made' });
      play(made.inner, 'pop-in');
      stage.later(40, () => stage.move(made, mouth.x, mouth.y - ps * 0.3, 700));
      stage.later(1100, () => ctx.win(`You made ${word}!`));
    }

    const firstCh = letters[blanks[0]];
    ctx.ask(`Let's cook ${word}! First, put in ${nameOf(firstCh)}.`, `<img src="${picUrl(word)}" alt="">`);
    return {
      hint() {
        if (over) return;
        if (!stirring) {
          const want = letters[blanks[step]];
          if (want) say(`Now we need ${nameOf(want)}.`);
          bottles.filter((b) => !b.locked && b.ch === want).slice(0, 1).forEach((b) => play(b.inner, 'nudge'));
          return;
        }
        say('Stir! Round and round!');
        const from = angle, t0 = Date.now();
        stage.frames(() => {
          const k = (Date.now() - t0) / 1400;
          if (over || k > 1) return false;
          angle = from + k * Math.PI * 2;
          place();
          return true;
        });
      },
    };
  },
};

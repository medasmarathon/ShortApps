// A letter is fast asleep. Say what is in the picture to wake it up. Every try is a good try.
import { letterSVG } from '../wobblet.js';
import { picUrl, wordsOf } from '../words.js';
import { el, play, sample, burst } from '../ui.js';
import { sfx } from '../audio.js';
import { hush, nameOf, say, sayThen } from '../voice.js';
import { listen, matches, stopListening } from '../listen.js';

const MIC = '<svg viewBox="0 0 60 60" aria-hidden="true"><rect x="22" y="8" width="16" height="28" rx="8" fill="currentColor"/><path d="M14 28 a16 16 0 0 0 32 0 M30 44 V53 M21 53 H39" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>';

export default {
  tune: null, // music would drown a small voice
  play(stage, ctx) {
    const { W, H, u, top, wide } = stage;
    const L = ctx.L, N = nameOf(L), area = H - top;
    const words = sample(wordsOf(L), 2);
    const picSize = wide ? Math.min(W * 0.28, area * 0.78) : Math.min(W * 0.56, area * 0.34);
    const bedSize = wide ? Math.min(W * 0.26, area * 0.8) : Math.min(W * 0.54, area * 0.34);
    const pic = stage.thing('<div class="photo"></div>', { x: W * (wide ? 0.22 : 0.5), y: top + area * (wide ? 0.5 : 0.22), size: picSize });
    const bed = stage.thing(`<div class="asleep">${letterSVG(ctx.ch, { face: true, sleepy: true })}<i>z</i><i>z</i><i>z</i></div>`, { x: W * (wide ? 0.55 : 0.5), y: top + area * (wide ? 0.5 : 0.6), size: bedSize });
    const mic = stage.thing(`<div class="mic"><div class="ring"></div><button aria-label="Speak again">${MIC}</button></div>`, { x: W * (wide ? 0.84 : 0.5), y: wide ? top + area * 0.5 : H - u * 15, size: u * (wide ? 34 : 22) });
    const ring = mic.querySelector('.ring');

    let k = 0, word = '', state = 'talk', tries = 0, silent = 0, deaf = false;
    const set = (s) => { state = s; mic.className = `thing mic-${s}`; ring.style.transform = ''; };

    /** Say something, and only then listen, so that the app never hears itself. */
    function tell(text, then) {
      stopListening();
      set('talk');
      sayThen(text, () => { if (!stage.dead) (then || hear)(); });
    }

    function hear() {
      if (deaf) { copy(); return; }
      set('hear');
      let heard = false;
      listen(word, {
        loud(level) { ring.style.transform = `scale(${1 + Math.min(1, level) * 0.55})`; },
        spoke() { heard = true; },
        text(guesses) { heard = true; if (matches(guesses, word)) right(); },
        end(why) {
          if (stage.dead || state !== 'hear') return;
          if (why === 'blocked' || why === 'broken') { deaf = true; copy(); return; }
          if (heard) again(); else nothing();
        },
      });
    }

    /** Something was said, but not the word: never "wrong", just once more together. The third try always counts. */
    function again() {
      tries += 1;
      if (tries >= 3) right();
      else if (tries === 1) tell(`I heard you! Listen: ${word}. Can you say ${word}?`);
      else tell(`So close! Once more: ${word}!`);
    }
    function nothing() {
      silent += 1;
      if (silent === 1) tell("I'm listening! What is this?");
      else if (silent === 2) tell(`Say it with me: ${word}!`);
      else set('rest'); // the microphone waits for a tap
    }
    /** This phone cannot recognise speech right now: the child simply says it after us. */
    function copy() {
      tell(`Say it with me: ${word}!`, () => { set('hear'); stage.later(2800, () => { if (state === 'hear') right(); }); });
    }

    function right() {
      if (state === 'done') return;
      stopListening();
      set('done');
      sfx('sparkle'); sfx('ding', k * 3);
      burst(pic.x, pic.y, 22);
      play(pic.inner, 'jump');
      k += 1;
      if (k < words.length) {
        play(bed.inner, 'shake');
        bed.classList.add('stirring');
        say(`Yes! ${word}! ${N} is waking up!`);
        stage.later(2900, show);
        return;
      }
      bed.inner.innerHTML = letterSVG(ctx.ch, { face: true });
      sfx('giggle');
      play(bed.inner, 'jump');
      burst(bed.x, bed.y, 26, { speed: 10 });
      stage.later(700, () => ctx.win(`${word}! You woke ${N} up!`));
    }

    function show() {
      word = words[k]; tries = 0; silent = 0;
      pic.firstElementChild.firstElementChild.innerHTML = `<img src="${picUrl(word)}" alt="">`;
      play(pic.inner, 'pop-in');
      tell(k ? 'And what is this?' : `Shh! ${N} is sleeping. Say the word to wake ${N} up! What is this?`);
    }

    const ask = () => { if (state !== 'done') tell('What is this?'); };
    stage.tap(mic, () => { if (state === 'rest') { silent = 0; sfx('tap'); ask(); } });
    stage.tap(pic, () => { if (state !== 'done') { sfx('tap'); play(pic.inner, 'jump'); silent = 0; tell(`${word}!`); } });
    stage.tap(bed, () => { sfx('squeak'); play(bed.inner, 'nudge'); });
    stage.offs.push(() => { stopListening(); hush(); });

    ctx.ask('', letterSVG(ctx.ch, { face: true, sleepy: true }));
    show();
    return {
      again: ask, // the sign was touched, or the app came back to the screen
      busy: () => state !== 'rest',
      hint() { play(mic.inner, 'nudge'); },
    };
  },
};

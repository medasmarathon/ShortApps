// The ABC song as a xylophone. Each key holds its own note of the song, so touching A, B, C…
// in order plays the tune. Slide a finger, use many fingers, or press play and sing along.
import { letterSVG, hueOf } from '../wobblet.js';
import { LETTERS } from '../words.js';
import { el, play, burst } from '../ui.js';
import { ABC_NOTES, playMusic, pluck, sfx, stopMusic } from '../audio.js';
import { hush, nameOf, say } from '../voice.js';

// Which letter lights up on each melody note ("W" is three notes, "and" is none).
const CUES = 'A B C D E F G H I J K L M N O P Q R S T U V W W W X Y - Z'.split(' ');

export default {
  free: true,
  tune: 'abc',
  play(stage) {
    const { W, H, u, top, wide } = stage;
    stopMusic();
    const cols = wide ? 9 : 5;
    const board = el(`<div class="xylo" style="top:${top + u * 2}px;grid-template-columns:repeat(${cols},1fr)">${LETTERS.map((L) => `<button class="key" data-l="${L}" aria-label="${L}" style="background:${hueOf(L).fill};box-shadow:0 calc(var(--u)*1.2) 0 ${hueOf(L).deep}">${letterSVG(L, { color: { fill: '#fff', deep: 'rgba(0,0,0,.18)' } })}</button>`).join('')}<button class="key go" aria-label="Play the song"></button></div>`, stage.root);
    const keys = {};
    board.querySelectorAll('[data-l]').forEach((k) => { keys[k.dataset.l] = k; });
    const go = board.querySelector('.go');
    const icon = (on) => { go.innerHTML = on ? '<svg viewBox="0 0 100 100"><path d="M34 26 V74 M66 26 V74" stroke="#5b1a5e" stroke-width="16" stroke-linecap="round"/></svg>' : '<svg viewBox="0 0 100 100"><path d="M36 26 L76 50 L36 74Z" fill="#5b1a5e" stroke="#5b1a5e" stroke-width="10" stroke-linejoin="round"/></svg>'; };
    let singing = false;

    function light(L, strong) {
      const k = keys[L];
      if (!k) return;
      play(k, 'strike');
      if (strong) { const r = k.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height * 0.3, 5, { size: 9, speed: 5 }); }
    }

    function start() {
      singing = true;
      icon(true);
      hush();
      playMusic('abc', {
        onNote(i) {
          const L = CUES[i];
          if (!L) board.classList.add('finale'); // "Now I know my ABCs…"
          else if (L !== CUES[i - 1]) light(L, true);
        },
        onEnd() { stop(); sfx('tada'); say('Now you know your A B Cs!'); },
      });
    }
    function stop() {
      singing = false;
      icon(false);
      board.classList.remove('finale');
      stopMusic();
    }

    const under = {};
    const touch = (e) => {
      const hit = document.elementFromPoint(e.clientX, e.clientY);
      const k = hit && hit.closest('.key');
      const L = k && k.dataset.l;
      if (!L) { under[e.pointerId] = null; return; }
      if (under[e.pointerId] === L) return;
      const slid = !!under[e.pointerId];
      under[e.pointerId] = L;
      pluck(ABC_NOTES[L].midi);
      light(L, false);
      if (!singing && !slid) say(`${nameOf(L)}!`);
    };
    stage.on(board, 'pointerdown', (e) => {
      if (e.target.closest('.go')) return;
      e.preventDefault();
      under[e.pointerId] = null;
      if (e.target.hasPointerCapture && e.target.hasPointerCapture(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
      touch(e);
    });
    stage.on(board, 'pointermove', (e) => { if (e.pointerId in under) touch(e); });
    ['pointerup', 'pointercancel'].forEach((t) => stage.on(window, t, (e) => { delete under[e.pointerId]; }));
    go.onclick = () => (singing ? stop() : start());
    icon(false);
    stage.later(500, start);
    return { hint() { if (!singing) play(go, 'nudge'); } };
  },
};

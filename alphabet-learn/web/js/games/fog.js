// Someone is hiding behind the foggy glass. Wipe it clean with a finger, then say who it was.
import { letterSVG } from '../wobblet.js';
import { picUrl, wordsOf } from '../words.js';
import { decoys, el, pick, play, shuffle, burst } from '../ui.js';
import { openLetters } from '../store.js';
import { sfx } from '../audio.js';
import { say, nameOf, buzz } from '../voice.js';

export default {
  tune: 'twinkle',
  play(stage, ctx) {
    const { W, H, u, top, wide } = stage;
    const L = ctx.L, low = ctx.ch !== L;
    const tray = wide ? 0 : u * 34;
    const s = Math.min(W * (wide ? 0.55 : 0.9), H - top - tray - u * 8);
    const left = wide ? Math.max(u * 4, W * 0.36 - s / 2) : (W - s) / 2;
    const y = top + (H - top - tray - s) / 2;
    const centred = wide ? `translateX(${W / 2 - left - s / 2}px)` : `translateY(${tray / 2}px)`; // until the choices need room
    const word = pick(wordsOf(L));
    const win = el(`<div class="window" style="width:${s}px;height:${s}px;left:${left}px;top:${y}px;transform:${centred}">
      <div class="outside">${letterSVG(ctx.ch, { face: true })}<img src="${picUrl(word)}" alt=""></div><canvas></canvas><div class="sill"></div></div>`, stage.root);
    const canvas = win.querySelector('canvas'), g = canvas.getContext('2d');
    const px = Math.round(s - u * 7);
    canvas.width = px; canvas.height = px;
    const fog = g.createLinearGradient(0, 0, px, px);
    fog.addColorStop(0, '#dcebf5'); fog.addColorStop(0.5, '#c3d9ea'); fog.addColorStop(1, '#d6e8f3');
    g.fillStyle = fog;
    g.fillRect(0, 0, px, px);
    g.fillStyle = 'rgba(255,255,255,.35)';
    for (let i = 0; i < 90; i++) { g.beginPath(); g.arc(Math.random() * px, Math.random() * px, Math.random() * px * 0.045 + 2, 0, 7); g.fill(); }
    // From here on we only erase.
    g.globalCompositeOperation = 'destination-out';
    g.lineCap = 'round';
    g.lineWidth = px * 0.2;

    // Coverage is tracked on a coarse grid, much cheaper than reading pixels back.
    const N = 12, grid = new Set();
    const live = {};
    let clear = false, squeak = 0;
    const local = (e) => { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * px, y: ((e.clientY - r.top) / r.height) * px }; };
    function wipe(a, b) {
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x + 0.1, b.y); g.stroke();
      const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (px / N / 2)) || 1;
      for (let i = 0; i <= steps; i++) {
        const cx = ((a.x + ((b.x - a.x) * i) / steps) / px) * N, cy = ((a.y + ((b.y - a.y) * i) / steps) / px) * N;
        for (let gx = Math.floor(cx - 1.1); gx <= cx + 1.1; gx++) for (let gy = Math.floor(cy - 1.1); gy <= cy + 1.1; gy++) if (gx >= 0 && gy >= 0 && gx < N && gy < N) grid.add(gy * N + gx);
      }
      squeak += Math.hypot(b.x - a.x, b.y - a.y);
      if (squeak > px * 0.35) { squeak = 0; sfx('squeak'); }
      if (!clear && grid.size > N * N * 0.62) reveal();
    }
    stage.on(canvas, 'pointerdown', (e) => {
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ }
      live[e.pointerId] = local(e);
      wipe(live[e.pointerId], live[e.pointerId]);
    });
    stage.on(canvas, 'pointermove', (e) => {
      if (!live[e.pointerId]) return;
      const p = local(e);
      wipe(live[e.pointerId], p);
      live[e.pointerId] = p;
    });
    ['pointerup', 'pointercancel'].forEach((t) => stage.on(canvas, t, (e) => { delete live[e.pointerId]; }));

    let choices = [];
    function reveal() {
      clear = true;
      win.style.transform = 'none';
      canvas.classList.add('fade-out');
      canvas.style.pointerEvents = 'none';
      sfx('sparkle');
      play(win.querySelector('.wob'), 'jump');
      ctx.ask('Who was hiding? Touch the same letter!', '<div class="q">?</div>');
      choices = shuffle([L].concat(decoys(L, 2, openLetters()))).map((x, i) => {
        // Shown in the other case would be a different skill (see match); here shapes are the same.
        const node = stage.thing(`<div class="tile">${letterSVG(low ? x.toLowerCase() : x)}</div>`, {
          x: wide ? W * 0.82 : W * (0.2 + i * 0.3), y: wide ? top + (H - top) * (0.17 + i * 0.32) : H - u * 19, size: u * (wide ? 24 : 26),
        });
        node.inner.classList.add('pop-in');
        node.L = x;
        stage.tap(node, () => {
          if (x === L) {
            sfx('snap'); buzz();
            burst(node.x, node.y, 16);
            play(node.inner, 'jump');
            ctx.win(L === 'X' ? `It's ${nameOf(L)}, from ${word}!` : `It's ${nameOf(L)}, for ${word}!`);
          } else {
            sfx('nope');
            play(node.inner, 'shake');
            say(`That's ${nameOf(x)}. Look in the window!`);
          }
        });
        return node;
      });
    }

    ctx.ask('Somebody is hiding! Wipe the window with your finger.', '<div class="q">?</div>');
    stage.later(900, () => { if (!grid.size) hintWipe(); });
    function hintWipe() {
      const hand = el('<div class="hand"></div>', win);
      stage.later(2300, () => hand.remove());
    }
    return {
      hint() {
        if (!clear) hintWipe();
        else choices.filter((c) => c.L === L).forEach((c) => play(c.inner, 'nudge'));
      },
    };
  },
};

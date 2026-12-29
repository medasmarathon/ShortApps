// Draw the letter freehand on the night sky. The app recognises it, whatever the stroke order.
import { GLYPHS } from '../glyphs.js';
import { letterSVG } from '../wobblet.js';
import { inkOf, judge } from '../recognize.js';
import { el, burst } from '../ui.js';
import { sfx } from '../audio.js';
import { say, nameOf } from '../voice.js';

export default {
  tune: 'twinkle',
  play(stage, ctx) {
    const { W, H, u, top } = stage;
    const L = ctx.L;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const size = Math.min(W * 0.86, H - top - u * 6);
    const guide = el(`<div class="sky-guide" style="height:${size}px;top:${top + (H - top - size) / 2}px">${letterSVG(ctx.ch, { color: { fill: '#4a429a', deep: '#3a3384' } })}</div>`, stage.root);
    const canvas = el('<canvas class="sky-pad" aria-label="Drawing pad"></canvas>', stage.root);
    canvas.width = W * ratio; canvas.height = H * ratio;
    const g = canvas.getContext('2d');
    g.scale(ratio, ratio);
    g.lineCap = 'round'; g.lineJoin = 'round';

    let strokes = [], live = {}, hue = 0, tries = 0, locked = false, timer = 0, inked = 0, again = null;
    const width = Math.max(16, u * 5);

    const dab = (a, b) => {
      hue = (hue + 2.2) % 360;
      g.strokeStyle = `hsl(${hue},95%,66%)`;
      g.shadowColor = `hsl(${hue},100%,60%)`;
      g.shadowBlur = 14;
      g.lineWidth = width;
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    };

    stage.on(canvas, 'pointerdown', (e) => {
      if (again) again(); // an eager child does not wait for the old drawing to float away
      if (locked) return;
      e.preventDefault();
      clearTimeout(timer);
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ }
      const p = { x: e.clientX, y: e.clientY };
      live[e.pointerId] = [p];
      live[e.pointerId].hue = hue;
      strokes.push(live[e.pointerId]);
      dab(p, { x: p.x + 0.1, y: p.y });
      guide.classList.add('faded');
    });
    stage.on(canvas, 'pointermove', (e) => {
      const s = live[e.pointerId];
      if (!s || locked) return;
      const all = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      (all.length ? all : [e]).forEach((x) => {
        const p = { x: x.clientX, y: x.clientY }, q = s[s.length - 1];
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d < 2) return;
        s.push(p);
        dab(q, p);
        inked += d;
        if (inked > 60) { inked = 0; burst(p.x, p.y, 2, { size: 8, speed: 3, g: 0.04, round: true }); if (Math.random() < 0.35) sfx('ding', Math.floor(Math.random() * 8)); }
      });
    });
    const lift = (e) => {
      const s = live[e.pointerId];
      if (!s) return;
      delete live[e.pointerId];
      if (locked) return;
      if (!onLetter(s)) { // a resting palm or a line in the sky is not part of the drawing
        strokes = strokes.filter((x) => x !== s);
        redraw();
        showWay();
      }
      clearTimeout(timer);
      timer = stage.later(1000, look);
    };
    stage.on(canvas, 'pointerup', lift);
    stage.on(canvas, 'pointercancel', lift);

    const wipe = () => { strokes = []; live = {}; g.clearRect(0, 0, W, H); };
    const showWay = () => { guide.classList.remove('faded'); guide.classList.add('bright'); };

    /** Is at least half of this line on, or close around, the big letter? */
    function onLetter(s) {
      const r = guide.firstElementChild.getBoundingClientRect(), pad = size * 0.1;
      const on = s.filter((p) => p.x > r.left - pad && p.x < r.right + pad && p.y > r.top - pad && p.y < r.bottom + pad);
      return on.length * 2 >= s.length;
    }

    function redraw() {
      const now = hue;
      g.clearRect(0, 0, W, H);
      strokes.forEach((s) => {
        hue = s.hue;
        dab(s[0], { x: s[0].x + 0.1, y: s[0].y });
        for (let i = 1; i < s.length; i++) dab(s[i - 1], s[i]);
      });
      hue = now;
    }

    function extent(lines) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      lines.forEach((s) => s.forEach((p) => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }));
      return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, big: Math.max(x1 - x0, y1 - y0) };
    }

    /** The hand has rested for a second. An unfinished letter waits: showing the way is all we do. */
    function look() {
      if (locked || Object.keys(live).length) return;
      const lines = strokes.filter((s) => inkOf(s) > u * 6); // dots never decide anything
      if (!lines.length) return;
      const box = extent(lines);
      const seen = box.big < size * 0.25 ? { is: 'part' } : judge(lines, ctx.ch, tries);
      if (seen.is === 'part') {
        timer = stage.later(2500, () => {
          showWay();
          if (seen.near) timer = stage.later(4000, () => hit(box)); // perhaps drawn in one go, and the child is waiting for us
        });
      }
      if (seen.is === 'no') timer = stage.later(1600, () => miss(seen.ranked, box));
      if (seen.is === 'yes') timer = stage.later(strokes.length < GLYPHS[ctx.ch].strokes.length ? 900 : 0, () => hit(box)); // maybe a dot is still coming
    }

    function hit(box) {
      locked = true;
      reveal(ctx.ch, box, true);
      stage.later(900, () => ctx.win(`You drew ${nameOf(L)}!`));
    }

    function miss(ranked, box) {
      tries += 1;
      locked = true;
      if (ranked[0].score < 0.08) {
        reveal(ranked[0].letter, box, false);
        sfx('boing');
        say(`Oh! That looks like ${nameOf(ranked[0].letter)}! Now try ${nameOf(L)}.`);
      } else {
        sfx('whoosh');
        say(`Pretty! Let's draw ${nameOf(L)}. Follow the big letter.`);
      }
      canvas.classList.add('float-off');
      again = () => {
        again = null;
        clearTimeout(timer);
        wipe();
        canvas.classList.remove('float-off');
        showWay();
        locked = false;
      };
      timer = stage.later(1500, again);
    }

    /** The drawing turns into a living letter, right where it was drawn. */
    function reveal(ch, box, stay) {
      const h = Math.max(box.big * 1.25, u * 34);
      const node = stage.thing(letterSVG(ch, { face: true }), { x: box.x, y: box.y, size: h, cls: 'born' });
      if (stay) { canvas.classList.add('fade-out'); guide.style.opacity = 0; sfx('sparkle'); burst(box.x, box.y, 26, { speed: 11 }); }
      else {
        stage.later(1300, () => node.classList.add('fade-out'));
        stage.later(2000, () => node.remove());
      }
    }

    ctx.ask(`Draw the letter ${nameOf(L)} with your finger!`, letterSVG(ctx.ch, { face: true }));
    return { hint: showWay };
  },
};
